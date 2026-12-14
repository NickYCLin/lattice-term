//! Real loopback SSH transport with a synthetic exec peer. No system accounts,
//! saved credentials, persistent keys, or external hosts are involved.

use super::*;
use crate::hostkeys::HostKeyRecord;
use crate::ssh::{AuthMethod, ConnectOutcome, ConnectRequest, SessionSink};
use base64::Engine;
use russh::keys::ssh_key::{private::Ed25519Keypair, HashAlg, PrivateKey};
use russh::{server, Channel, ChannelId, Pty};
use std::sync::atomic::{AtomicUsize, Ordering};

mod fleet;
#[cfg(unix)]
mod openssh;
#[cfg(windows)]
mod windows_openssh;

#[derive(Clone)]
enum SftpMode {
    Disabled,
    Files,
    #[cfg(windows)]
    WindowsOpenSsh {
        directory: Arc<std::path::PathBuf>,
    },
    Fleet {
        data: Arc<std::path::PathBuf>,
        directory: Arc<std::path::PathBuf>,
        shell: FleetShell,
    },
    #[cfg(unix)]
    OpenSsh {
        denied_requests: Option<&'static str>,
    },
}

#[derive(Clone, Copy)]
enum FleetShell {
    Native,
    #[cfg(windows)]
    PowerShell,
}

fn fleet_config(data: &std::path::Path, directory: &std::path::Path) -> FleetWorkspace {
    FleetWorkspace {
        platform: if cfg!(windows) {
            FleetPlatform::Windows
        } else {
            FleetPlatform::Unix
        },
        executable: std::env::var("LATTICETERM_FLEET_TEST_BINARY").unwrap_or_else(|_| {
            if cfg!(windows) {
                r"C:\test\lattice-term.exe".into()
            } else {
                "/test/lattice-term".into()
            }
        }),
        data_directory: data.to_string_lossy().into_owned(),
        directory: directory.to_string_lossy().into_owned(),
    }
}

struct Handler {
    password: String,
    channels: Vec<Channel<server::Msg>>,
    execs: Arc<AtomicUsize>,
    authentications: Arc<AtomicUsize>,
    closed_channels: Arc<AtomicUsize>,
    sftp_mode: SftpMode,
    sftp_channels: std::collections::HashSet<ChannelId>,
    sudo_channels: std::collections::HashSet<ChannelId>,
}

impl server::Handler for Handler {
    type Error = russh::Error;

    async fn auth_password(
        &mut self,
        user: &str,
        password: &str,
    ) -> Result<server::Auth, Self::Error> {
        self.authentications.fetch_add(1, Ordering::Relaxed);
        Ok(if user == "isolated-test" && password == self.password {
            server::Auth::Accept
        } else {
            server::Auth::reject()
        })
    }

    async fn channel_open_session(
        &mut self,
        channel: Channel<server::Msg>,
        reply: server::ChannelOpenHandle,
        _: &mut server::Session,
    ) -> Result<(), Self::Error> {
        self.channels.push(channel);
        reply.accept().await;
        Ok(())
    }

    #[allow(clippy::too_many_arguments)]
    async fn pty_request(
        &mut self,
        _: ChannelId,
        _: &str,
        _: u32,
        _: u32,
        _: u32,
        _: u32,
        _: &[(Pty, u32)],
        _: &mut server::Session,
    ) -> Result<(), Self::Error> {
        Ok(())
    }

    async fn shell_request(
        &mut self,
        channel: ChannelId,
        session: &mut server::Session,
    ) -> Result<(), Self::Error> {
        session.channel_success(channel)?;
        Ok(())
    }

    async fn data(
        &mut self,
        channel: ChannelId,
        data: &[u8],
        session: &mut server::Session,
    ) -> Result<(), Self::Error> {
        if self.sudo_channels.remove(&channel) {
            // A misbehaving peer echoing authentication input still must not
            // expose it through the operation result.
            session.data(channel, data.to_vec())?;
            session.extended_data(channel, 1, data.to_vec())?;
            session.exit_status_request(
                channel,
                if data == b"isolated-sudo-fixture\n" {
                    0
                } else {
                    1
                },
            )?;
            session.close(channel)?;
        } else if !self.sftp_channels.contains(&channel) {
            session.data(channel, data.to_vec())?;
        }
        Ok(())
    }

    async fn channel_close(
        &mut self,
        channel: ChannelId,
        session: &mut server::Session,
    ) -> Result<(), Self::Error> {
        self.closed_channels.fetch_add(1, Ordering::Relaxed);
        self.sftp_channels.remove(&channel);
        self.sudo_channels.remove(&channel);
        session.close(channel)?;
        Ok(())
    }

    async fn subsystem_request(
        &mut self,
        channel_id: ChannelId,
        name: &str,
        session: &mut server::Session,
    ) -> Result<(), Self::Error> {
        if name != "sftp" {
            session.channel_failure(channel_id)?;
            return Ok(());
        }
        match &self.sftp_mode {
            SftpMode::Disabled => session.channel_failure(channel_id)?,
            SftpMode::Files => {
                let index = self
                    .channels
                    .iter()
                    .position(|channel| channel.id() == channel_id)
                    .unwrap();
                let channel = self.channels.swap_remove(index);
                self.sftp_channels.insert(channel_id);
                session.channel_success(channel_id)?;
                tokio::spawn(russh_sftp::server::run(channel.into_stream(), FilesPeer));
            }
            #[cfg(windows)]
            SftpMode::WindowsOpenSsh { directory } => {
                let index = self
                    .channels
                    .iter()
                    .position(|channel| channel.id() == channel_id)
                    .unwrap();
                let channel = self.channels.swap_remove(index);
                let executable = std::env::var_os("LATTICETERM_TEST_WINDOWS_SFTP_SERVER")
                    .expect("verified Windows OpenSSH executable");
                let mut child = tokio::process::Command::new(executable)
                    .current_dir(directory.as_ref())
                    .stdin(std::process::Stdio::piped())
                    .stdout(std::process::Stdio::piped())
                    .stderr(std::process::Stdio::null())
                    .kill_on_drop(true)
                    .spawn()
                    .unwrap();
                let mut stream =
                    tokio::io::join(child.stdout.take().unwrap(), child.stdin.take().unwrap());
                self.sftp_channels.insert(channel_id);
                session.channel_success(channel_id)?;
                tokio::spawn(async move {
                    let _ = tokio::io::copy_bidirectional(&mut channel.into_stream(), &mut stream)
                        .await;
                    let _ = child.kill().await;
                });
            }
            SftpMode::Fleet { .. } => session.channel_failure(channel_id)?,
            #[cfg(unix)]
            SftpMode::OpenSsh { denied_requests } => {
                let Some(index) = self
                    .channels
                    .iter()
                    .position(|channel| channel.id() == channel_id)
                else {
                    session.channel_failure(channel_id)?;
                    return Ok(());
                };
                let channel = self.channels.swap_remove(index);
                let (peer, mut peer_stream) =
                    crate::sftp_test_server::OpenSshServer::start(*denied_requests);
                self.sftp_channels.insert(channel_id);
                session.channel_success(channel_id)?;
                tokio::spawn(async move {
                    let mut ssh_stream = channel.into_stream();
                    // Both transport endpoints and the OpenSSH working directory
                    // belong to this one test. Dropping peer kills its child.
                    let _ = tokio::time::timeout(
                        Duration::from_secs(45),
                        tokio::io::copy_bidirectional(&mut ssh_stream, &mut peer_stream),
                    )
                    .await;
                    drop(peer);
                });
            }
        }
        Ok(())
    }

    async fn exec_request(
        &mut self,
        channel: ChannelId,
        data: &[u8],
        session: &mut server::Session,
    ) -> Result<(), Self::Error> {
        self.execs.fetch_add(1, Ordering::Relaxed);
        if let SftpMode::Fleet {
            data: directory_data,
            directory,
            shell,
        } = &self.sftp_mode
        {
            let config = fleet_config(directory_data, directory);
            if data != super::fleet::command(&config).as_bytes() {
                session.channel_failure(channel)?;
                return Ok(());
            }
            let index = self
                .channels
                .iter()
                .position(|c| c.id() == channel)
                .unwrap();
            let stream = self.channels.swap_remove(index).into_stream();
            self.sftp_channels.insert(channel);
            session.channel_success(channel)?;
            let directory_data = Arc::clone(directory_data);
            let directory = Arc::clone(directory);
            let shell = *shell;
            let command_text = std::str::from_utf8(data).unwrap().to_owned();
            tokio::spawn(async move {
                let (read, write) = tokio::io::split(stream);
                if std::env::var_os("LATTICETERM_FLEET_TEST_BINARY").is_some() {
                    // Exercise the actual shell and bootstrap, including raw
                    // UTF-8 stdio and special characters in approved paths.
                    #[cfg(unix)]
                    let mut process = {
                        let _ = shell;
                        let mut c = tokio::process::Command::new("/bin/sh");
                        c.arg("-c").arg(&command_text);
                        c
                    };
                    #[cfg(windows)]
                    let mut process = match shell {
                        FleetShell::Native => {
                            let mut c =
                                tokio::process::Command::new(std::env::var_os("ComSpec").unwrap());
                            c.arg("/d").arg("/s").arg("/c").arg(&command_text);
                            c
                        }
                        FleetShell::PowerShell => {
                            let mut c = tokio::process::Command::new("powershell.exe");
                            c.args(["-NoLogo", "-NoProfile", "-NonInteractive", "-Command"])
                                .arg(&command_text);
                            c
                        }
                    };
                    let mut child = process
                        .stdin(std::process::Stdio::piped())
                        .stdout(std::process::Stdio::piped())
                        .stderr(std::process::Stdio::null())
                        .kill_on_drop(true)
                        .spawn()
                        .unwrap();
                    let mut input = child.stdin.take().unwrap();
                    let mut output = child.stdout.take().unwrap();
                    let (mut read, mut write) = (read, write);
                    tokio::select! {
                        _ = tokio::io::copy(&mut read, &mut input) => {},
                        _ = tokio::io::copy(&mut output, &mut write) => {},
                        _ = child.wait() => {},
                    }
                } else {
                    let _ = crate::agent_daemon::mcp::serve_workspace_test_io(
                        &directory_data,
                        &directory,
                        read,
                        write,
                    )
                    .await;
                }
            });
            return Ok(());
        }
        session.channel_success(channel)?;
        match data {
            b"result" => {
                session.data(channel, b"stdout: checked\n".to_vec())?;
                session.extended_data(channel, 1, b"stderr: warning\n".to_vec())?;
                // Exercise EOF before exit-status, a valid SSH message order.
                session.eof(channel)?;
                session.exit_status_request(channel, 7)?;
                session.close(channel)?;
            }
            b"missing-status" => {
                session.eof(channel)?;
                session.close(channel)?;
            }
            b"hold" => {
                session.data(channel, "工作進行中\n".as_bytes().to_vec())?;
                session.extended_data(channel, 1, b"still running\n".to_vec())?;
            }
            b"if [ \"$(uname -s)\" = Linux ]; then exec sudo -n -- 'id' '-u'; else printf '%s\\n' 'SSH sudo requires a Linux host' >&2; exit 126; fi" => {
                session.extended_data(channel, 1, b"sudo: a password is required\n".to_vec())?;
                session.exit_status_request(channel, 1)?;
                session.close(channel)?;
            }
            _ if data.starts_with(b"if [ \"$(uname -s)\" = Linux ]; then exec /usr/bin/sudo -S -p '") => {
                let prompt = std::str::from_utf8(data).unwrap().split('\'').nth(1).unwrap();
                assert!(prompt.starts_with("[latticeterm-sudo-"));
                self.sudo_channels.insert(channel);
                let (first, rest) = prompt.as_bytes().split_at(prompt.len() / 2);
                session.extended_data(channel, 1, first.to_vec())?;
                session.extended_data(channel, 1, rest.to_vec())?;
            }
            _ if data.starts_with(b"export LC_ALL=C;") => {}
            _ => {
                session.channel_failure(channel)?;
            }
        }
        Ok(())
    }
}

struct Peer {
    port: u16,
    password: String,
    known: HostKeyRecord,
    _task: tokio::task::JoinHandle<()>,
    execs: Arc<AtomicUsize>,
    authentications: Arc<AtomicUsize>,
    closed_channels: Arc<AtomicUsize>,
    shutdown: watch::Sender<bool>,
}

impl Peer {
    async fn start() -> Self {
        Self::start_with_sftp(SftpMode::Disabled).await
    }

    async fn start_with_sftp(sftp_mode: SftpMode) -> Self {
        let listener = tokio::net::TcpListener::bind((std::net::Ipv4Addr::LOCALHOST, 0))
            .await
            .unwrap();
        let port = listener.local_addr().unwrap().port();
        let mut seed = [0; 32];
        getrandom::fill(&mut seed).unwrap();
        let key = PrivateKey::from(Ed25519Keypair::from_seed(&seed));
        let known = HostKeyRecord {
            host: "127.0.0.1".into(),
            port,
            algorithm: key.algorithm().to_string(),
            fingerprint: key.public_key().fingerprint(HashAlg::Sha256).to_string(),
            first_trusted_at: 1,
            last_seen_at: 1,
        };
        #[allow(unused_mut)]
        let mut config = server::Config {
            keys: vec![key],
            auth_rejection_time: Duration::from_millis(1),
            inactivity_timeout: Some(Duration::from_secs(15)),
            ..Default::default()
        };
        #[cfg(windows)]
        if matches!(sftp_mode, SftpMode::WindowsOpenSsh { .. }) {
            config.server_id = russh::SshId::Standard("SSH-2.0-OpenSSH_for_Windows_9.5".into());
        }
        let config = Arc::new(config);
        let password = opaque_id().unwrap();
        let execs = Arc::new(AtomicUsize::new(0));
        let authentications = Arc::new(AtomicUsize::new(0));
        let closed_channels = Arc::new(AtomicUsize::new(0));
        let (shutdown, mut closed) = watch::channel(false);
        let task_password = password.clone();
        let task_execs = Arc::clone(&execs);
        let task_authentications = Arc::clone(&authentications);
        let task_closed_channels = Arc::clone(&closed_channels);
        let task = tokio::spawn(async move {
            let mut peers = tokio::task::JoinSet::new();
            loop {
                tokio::select! {
                    biased;
                    _ = cancelled(&mut closed) => break,
                    stream = listener.accept() => {
                        let (stream, _) = stream.unwrap();
                        let config = Arc::clone(&config);
                        let handler = Handler { password: task_password.clone(), channels: vec![], execs: Arc::clone(&task_execs), authentications: Arc::clone(&task_authentications), closed_channels: Arc::clone(&task_closed_channels), sftp_mode: sftp_mode.clone(), sftp_channels: Default::default(), sudo_channels: Default::default() };
                        let mut connection_closed = closed.clone();
                        peers.spawn(async move {
                            let Ok(session) = server::run_stream(config, stream, handler).await else { return; };
                            let handle = session.handle();
                            tokio::select! {
                                _ = cancelled(&mut connection_closed) => { let _ = handle.disconnect(russh::Disconnect::ByApplication, "test finished".into(), "en".into()).await; },
                                _ = session => {},
                            }
                        });
                    }
                }
            }
            while peers.join_next().await.is_some() {}
        });
        Self {
            port,
            password,
            known,
            _task: task,
            execs,
            authentications,
            closed_channels,
            shutdown,
        }
    }

    fn request(&self) -> ConnectRequest {
        ConnectRequest {
            jump: None,
            profile_id: "synthetic-only".into(),
            hostname: "127.0.0.1".into(),
            port: self.port,
            username: "isolated-test".into(),
            auth: AuthMethod::Password {
                password: self.password.clone(),
            },
            use_saved_password: false,
            remember_password: false,
            cols: 80,
            rows: 24,
        }
    }
}

impl Drop for Peer {
    fn drop(&mut self) {
        self.shutdown.send_replace(true);
        // Connection tasks get the shutdown watch; the accept loop exits too.
    }
}

#[derive(Default)]
struct Sink(Mutex<Vec<u8>>);
impl SessionSink for Sink {
    fn data(&self, _: &str, bytes: &[u8]) {
        self.0.lock().unwrap().extend_from_slice(bytes);
    }
    fn closed(&self, _: &str, _: &str) {}
}

struct FilesPeer;
impl russh_sftp::server::Handler for FilesPeer {
    type Error = russh_sftp::protocol::StatusCode;
    fn unimplemented(&self) -> Self::Error {
        Self::Error::OpUnsupported
    }
    async fn realpath(
        &mut self,
        id: u32,
        path: String,
    ) -> Result<russh_sftp::protocol::Name, Self::Error> {
        let path = if path == "." {
            "/fixture".to_string()
        } else {
            path
        };
        Ok(russh_sftp::protocol::Name {
            id,
            files: vec![russh_sftp::protocol::File::dummy(path)],
        })
    }
    async fn lstat(
        &mut self,
        id: u32,
        _path: String,
    ) -> Result<russh_sftp::protocol::Attrs, Self::Error> {
        Ok(russh_sftp::protocol::Attrs {
            id,
            attrs: russh_sftp::protocol::FileAttributes {
                permissions: Some(0o040755),
                ..russh_sftp::protocol::FileAttributes::empty()
            },
        })
    }
}

#[tokio::test]
async fn ssh_automatically_offers_files_once_and_retires_its_paired_channel() {
    bounded(async {
        let peer = Peer::start_with_sftp(SftpMode::Files).await;
        let ssh = Arc::new(SshRegistry::new());
        let outcome = crate::ssh::connect(
            Arc::new(Sink::default()),
            Arc::clone(&ssh),
            Some(peer.known.clone()),
            peer.request(),
        )
        .await;
        let ConnectOutcome::Connected { session_id } = outcome else {
            panic!("fixture SSH did not connect");
        };
        let sftp = Arc::new(SftpRegistry::new());
        let service = Arc::new(DesktopService::new(Arc::clone(&ssh), Arc::clone(&sftp)));
        let file_probe = service.paired_sftp.lock().await;
        let listed = tokio::time::timeout(
            Duration::from_secs(1),
            service.execute("fixture", DesktopOperation::ListConnections),
        )
        .await
        .expect("SSH discovery must not wait for SFTP pairing")
        .unwrap();
        assert!(listed["connections"]
            .as_array()
            .unwrap()
            .iter()
            .any(|target| target["backend"] == "ssh" && target["connected"] == true));
        assert!(sftp.list().is_empty());
        drop(file_probe);
        service.grant_live_connections().await;
        let first = sftp.list();
        assert_eq!(first.len(), 1);
        let files = service
            .targets()
            .into_iter()
            .find(|target| target.backend == Backend::Sftp)
            .unwrap();
        assert!(files.scopes.list && files.scopes.upload && files.scopes.download);
        service.grant_live_connections().await;
        assert_eq!(sftp.list()[0].session_id, first[0].session_id);
        assert_eq!(peer.authentications.load(Ordering::Relaxed), 1);
        service.revoke(&files.id).unwrap();
        service.grant_live_connections().await;
        assert!(!service
            .targets()
            .iter()
            .any(|target| target.backend == Backend::Sftp));
        crate::ssh::disconnect(&ssh, &session_id).await.unwrap();
        while !ssh.list().is_empty() {
            tokio::time::sleep(Duration::from_millis(10)).await;
        }
        service.grant_live_connections().await;
        assert!(sftp.list().is_empty());
    })
    .await;
}

async fn bounded(test: impl std::future::Future<Output = ()>) {
    tokio::time::timeout(Duration::from_secs(20), test)
        .await
        .expect("isolated SSH test exceeded its deadline");
}

#[tokio::test]
async fn saved_ssh_connect_reuses_one_session_and_respects_revocation() {
    struct Book {
        ssh: Arc<SshRegistry>,
        request: ConnectRequest,
        known: HostKeyRecord,
        changed: Arc<AtomicBool>,
    }
    impl ConnectionBook for Book {
        fn profiles(&self) -> Vec<ConnectionProfile> {
            vec![ConnectionProfile {
                id: self.request.profile_id.clone(),
                name: "Loopback".into(),
                protocol: Protocol::Ssh,
                hostname: if self.changed.load(Ordering::Relaxed) {
                    "changed.invalid".into()
                } else {
                    self.request.hostname.clone()
                },
                username: self.request.username.clone(),
                port: self.request.port,
                environment: Environment::Development,
                group: String::new(),
                tags: vec![],
                favorite: false,
                device_id: None,
                relay_address: None,
                machine_id: None,
                jump_profile_id: None,
                retired_to: None,
            }]
        }
        fn connect(&self, _: ConnectionProfile) -> ConnectFuture {
            let (ssh, known, request) =
                (self.ssh.clone(), self.known.clone(), self.request.clone());
            Box::pin(async move {
                match crate::ssh::connect(Arc::new(Sink::default()), ssh, Some(known), request)
                    .await
                {
                    ConnectOutcome::Connected { .. } => Ok(()),
                    _ => Err(ServiceError::failed()),
                }
            })
        }
    }
    bounded(async {
        let peer = Peer::start().await;
        let ssh = Arc::new(SshRegistry::new());
        let changed = Arc::new(AtomicBool::new(false));
        let service = Arc::new(
            DesktopService::new(ssh.clone(), Arc::new(SftpRegistry::new())).with_connection_book(
                Arc::new(Book {
                    ssh: ssh.clone(),
                    request: peer.request(),
                    known: peer.known.clone(),
                    changed: changed.clone(),
                }),
            ),
        );
        let operation = |request: &str| DesktopOperation::ConnectSaved {
            profile_id: "synthetic-only".into(),
            request_id: request.into(),
        };
        let first = service.execute("client", operation("first")).await.unwrap();
        assert_eq!(first["connected"], true);
        let target = first["targetId"].as_str().unwrap();
        assert!(service.targets().iter().any(|grant| grant.id == target));
        let authentications = peer.authentications.load(Ordering::Relaxed);
        assert!(authentications > 0);
        for (client, request) in [
            ("client", "first"),
            ("client", "second"),
            ("other", "third"),
        ] {
            let repeated = service.execute(client, operation(request)).await.unwrap();
            assert_eq!(repeated["targetId"], target);
            assert_eq!(
                repeated["duplicate"].as_bool().unwrap_or(false),
                request == "first"
            );
        }
        assert_eq!(ssh.list().len(), 1);
        assert_eq!(
            peer.authentications.load(Ordering::Relaxed),
            authentications
        );
        changed.store(true, Ordering::Relaxed);
        assert_eq!(
            service
                .execute("client", operation("changed-profile"))
                .await
                .unwrap_err()
                .code,
            "not_authorized"
        );
        assert_eq!(
            peer.authentications.load(Ordering::Relaxed),
            authentications
        );
        changed.store(false, Ordering::Relaxed);
        service.revoke(target).unwrap();
        assert_eq!(
            service
                .execute("client", operation("after-revoke"))
                .await
                .unwrap_err()
                .code,
            "not_authorized"
        );
        assert_eq!(
            peer.authentications.load(Ordering::Relaxed),
            authentications
        );
        crate::ssh::disconnect(&ssh, &ssh.list()[0].session_id)
            .await
            .unwrap();
    })
    .await;
}

#[tokio::test]
async fn actual_ssh_host_key_unknown_and_changed_are_rejected_before_authentication() {
    bounded(async {
        let peer = Peer::start().await;
        let ssh = Arc::new(SshRegistry::new());
        let sink: Arc<dyn SessionSink> = Arc::new(Sink::default());
        let unknown =
            crate::ssh::connect(Arc::clone(&sink), Arc::clone(&ssh), None, peer.request()).await;
        assert!(matches!(unknown, ConnectOutcome::HostUnknown { .. }));
        let mut wrong = peer.known.clone();
        wrong.fingerprint = "SHA256:deliberately-not-the-server-key".into();
        let changed =
            crate::ssh::connect(sink, Arc::clone(&ssh), Some(wrong), peer.request()).await;
        assert!(matches!(changed, ConnectOutcome::HostChanged { .. }));
        assert!(ssh.list().is_empty());
        assert_eq!(peer.authentications.load(Ordering::Relaxed), 0);
        assert_eq!(peer.execs.load(Ordering::Relaxed), 0);
    })
    .await;
}

async fn poll(service: &Arc<DesktopService>, target: &str, operation_id: &str) -> Value {
    loop {
        let value = service
            .execute(
                "client",
                DesktopOperation::OperationStatus {
                    target_id: target.into(),
                    operation_id: operation_id.into(),
                },
            )
            .await
            .unwrap();
        if value["state"] != "running" {
            return value;
        }
        tokio::time::sleep(Duration::from_millis(10)).await;
    }
}

#[tokio::test]
async fn actual_ssh_exec_is_bounded_deduplicated_and_does_not_close_the_users_terminal() {
    bounded(async {
        let peer = Peer::start().await;
        let ssh = Arc::new(SshRegistry::new());
        let sink = Arc::new(Sink::default());
        let outcome = crate::ssh::connect(
            sink.clone(),
            Arc::clone(&ssh),
            Some(peer.known.clone()),
            peer.request(),
        )
        .await;
        let ConnectOutcome::Connected { session_id } = outcome else {
            panic!("trusted test SSH session did not connect")
        };
        let service = Arc::new(DesktopService::new(
            Arc::clone(&ssh),
            Arc::new(SftpRegistry::new()),
        ));
        let grant = service
            .grant(GrantRequest {
                fleet: None,
                session_id: session_id.clone(),
                backend: Backend::Ssh,
                label: "Isolated SSH".into(),
                scopes: Scopes {
                    exec: true,
                    ..Default::default()
                },
                roots: vec![],
                exec_plans: vec![
                    ExecPlan {
                        id: "result".into(),
                        label: "Known result".into(),
                        command: "result".into(),
                        timeout_ms: 3000,
                    },
                    ExecPlan {
                        id: "timeout".into(),
                        label: "Bounded wait".into(),
                        command: "hold".into(),
                        timeout_ms: 150,
                    },
                    ExecPlan {
                        id: "hold".into(),
                        label: "Cancellable wait".into(),
                        command: "hold".into(),
                        timeout_ms: 10_000,
                    },
                    ExecPlan {
                        id: "missing".into(),
                        label: "Missing exit status".into(),
                        command: "missing-status".into(),
                        timeout_ms: 3000,
                    },
                ],
            })
            .await
            .unwrap();
        let operation = DesktopOperation::Exec {
            target_id: grant.id.clone(),
            plan_id: "result".into(),
            request_id: "r1".into(),
        };
        for index in 0..300 {
            let invalid = DesktopOperation::Exec {
                target_id: grant.id.clone(),
                plan_id: "not-approved".into(),
                request_id: format!("invalid-{index}"),
            };
            assert!(service.execute("client", invalid).await.is_err());
        }
        assert!(service.state.lock().unwrap().operations.is_empty());
        let started = service.execute("client", operation.clone()).await.unwrap();
        assert_eq!(started["state"], "running");
        let duplicate = service.execute("client", operation.clone()).await.unwrap();
        assert_eq!(duplicate["operationId"], started["operationId"]);
        let result = poll(
            &service,
            &grant.id,
            started["operationId"].as_str().unwrap(),
        )
        .await;
        assert_eq!(result["stdout"], "stdout: checked\n");
        assert_eq!(result["stderr"], "stderr: warning\n");
        assert_eq!(result["exitStatus"], 7);
        assert_eq!(result["state"], "exited");
        assert_eq!(peer.execs.load(Ordering::Relaxed), 1);
        service.execute("client", operation).await.unwrap();
        assert_eq!(peer.execs.load(Ordering::Relaxed), 1);

        for (plan_id, expected) in [("timeout", "timedOut"), ("missing", "unknown")] {
            let started = service
                .execute(
                    "client",
                    DesktopOperation::Exec {
                        target_id: grant.id.clone(),
                        plan_id: plan_id.into(),
                        request_id: plan_id.into(),
                    },
                )
                .await
                .unwrap();
            let result = poll(
                &service,
                &grant.id,
                started["operationId"].as_str().unwrap(),
            )
            .await;
            assert_eq!(result["state"], expected);
            assert!(result["exitStatus"].is_null());
        }
        let started = service
            .execute(
                "client",
                DesktopOperation::Exec {
                    target_id: grant.id.clone(),
                    plan_id: "hold".into(),
                    request_id: "cancel-me".into(),
                },
            )
            .await
            .unwrap();
        let id = started["operationId"].as_str().unwrap();
        // Output is readable while the remote command is still waiting.
        loop {
            let progress = service
                .execute(
                    "client",
                    DesktopOperation::OperationStatus {
                        target_id: grant.id.clone(),
                        operation_id: id.into(),
                    },
                )
                .await
                .unwrap();
            if progress["stdout"] == "工作進行中\n" {
                assert_eq!(progress["state"], "running");
                assert_eq!(progress["completed"], false);
                assert_eq!(progress["stderr"], "still running\n");
                assert!(progress["exitStatus"].is_null());
                break;
            }
            tokio::time::sleep(Duration::from_millis(20)).await;
        }
        let list_request = DesktopOperation::ListOperations {
            target_id: grant.id.clone(),
        };
        let listing = service
            .execute("client", list_request.clone())
            .await
            .unwrap();
        assert!(listing["operations"]
            .as_array()
            .unwrap()
            .iter()
            .any(|op| op["operationId"] == id));
        assert!(service
            .execute("other-client", list_request.clone())
            .await
            .unwrap()["operations"]
            .as_array()
            .unwrap()
            .is_empty());
        assert!(service
            .execute(
                "other-client",
                DesktopOperation::OperationStatus {
                    target_id: grant.id.clone(),
                    operation_id: id.into(),
                }
            )
            .await
            .is_err());
        service
            .execute(
                "client",
                DesktopOperation::Cancel {
                    target_id: grant.id.clone(),
                    operation_id: id.into(),
                    request_id: "c1".into(),
                },
            )
            .await
            .unwrap();
        assert_eq!(poll(&service, &grant.id, id).await["state"], "cancelled");
        assert_eq!(ssh.list().len(), 1);
        crate::ssh::send(
            &ssh,
            &session_id,
            &base64::engine::general_purpose::STANDARD.encode(b"human-input"),
        )
        .await
        .unwrap();
        while !sink
            .0
            .lock()
            .unwrap()
            .windows(11)
            .any(|bytes| bytes == b"human-input")
        {
            tokio::time::sleep(Duration::from_millis(10)).await;
        }

        let revoking = service
            .execute(
                "client",
                DesktopOperation::Exec {
                    target_id: grant.id.clone(),
                    plan_id: "hold".into(),
                    request_id: "revoke-me".into(),
                },
            )
            .await
            .unwrap();
        service.revoke(&grant.id).unwrap();
        assert!(service.execute("client", list_request).await.is_err());
        assert!(service
            .execute(
                "client",
                DesktopOperation::OperationStatus {
                    target_id: grant.id.clone(),
                    operation_id: revoking["operationId"].as_str().unwrap().into()
                }
            )
            .await
            .is_err());
        assert!(service.targets().is_empty());
        assert_eq!(ssh.list().len(), 1);
        crate::ssh::disconnect(&ssh, &session_id).await.unwrap();
    })
    .await;
}

#[tokio::test]
async fn an_observed_offline_grant_stays_revoked_when_the_same_live_handle_returns() {
    bounded(async {
        let peer = Peer::start().await;
        let ssh = Arc::new(SshRegistry::new());
        let outcome = crate::ssh::connect(
            Arc::new(Sink::default()),
            Arc::clone(&ssh),
            Some(peer.known.clone()),
            peer.request(),
        )
        .await;
        let ConnectOutcome::Connected { session_id } = outcome else {
            panic!("trusted test SSH session did not connect")
        };
        let handle = ssh.session_handle(&session_id).unwrap();
        let service = Arc::new(DesktopService::new(
            Arc::clone(&ssh),
            Arc::new(SftpRegistry::new()),
        ));
        let request = GrantRequest {
            fleet: None,
            session_id: session_id.clone(),
            backend: Backend::Ssh,
            label: "Ephemeral SSH".into(),
            scopes: Scopes {
                exec: true,
                ..Default::default()
            },
            roots: vec![],
            exec_plans: vec![ExecPlan {
                id: "result".into(),
                label: "Known result".into(),
                command: "result".into(),
                timeout_ms: 3000,
            }],
        };
        let target = service.grant(request.clone()).await.unwrap();
        // Simulate an observed registry identity gap while retaining the real
        // localhost connection; restoring the pointer must not restore consent.
        let (identity, mut revoked) = {
            let mut state = service.state.lock().unwrap();
            let grant = Arc::get_mut(state.grants.get_mut(&target.id).unwrap()).unwrap();
            let identity = grant.identity;
            grant.identity = identity.wrapping_add(1);
            (identity, grant.revoked.subscribe())
        };
        assert!(!service.targets()[0].connected);
        tokio::time::timeout(Duration::from_millis(100), cancelled(&mut revoked))
            .await
            .expect("offline observation must cancel pending work");
        {
            let mut state = service.state.lock().unwrap();
            Arc::get_mut(state.grants.get_mut(&target.id).unwrap())
                .unwrap()
                .identity = identity;
        }
        assert!(!handle.is_closed());
        assert_eq!(service.identity(Backend::Ssh, &session_id), Some(identity));
        assert!(!service.targets()[0].connected);
        assert_eq!(
            service
                .execute(
                    "client",
                    DesktopOperation::Exec {
                        target_id: target.id.clone(),
                        plan_id: "result".into(),
                        request_id: "old-grant".into(),
                    },
                )
                .await
                .unwrap_err()
                .code,
            "not_authorized"
        );
        assert_eq!(peer.execs.load(Ordering::Relaxed), 0);

        let replacement = service.grant(request.clone()).await.unwrap();
        assert_ne!(target.id, replacement.id);
        // The retired grant is dropped rather than left as a dead duplicate.
        let listed = service.targets();
        assert_eq!(listed.len(), 1);
        assert_eq!(listed[0].id, replacement.id);
        assert!(listed[0].connected);
        let accepted = service
            .execute(
                "client",
                DesktopOperation::Exec {
                    target_id: replacement.id.clone(),
                    plan_id: "result".into(),
                    request_id: "new-grant".into(),
                },
            )
            .await
            .unwrap();
        assert_eq!(
            poll(
                &service,
                &replacement.id,
                accepted["operationId"].as_str().unwrap(),
            )
            .await["exitStatus"],
            7
        );
        // Also exercise a real transport closure, not only the identity gap.
        peer.shutdown.send_replace(true);
        tokio::time::timeout(Duration::from_secs(3), async {
            while !handle.is_closed() {
                tokio::time::sleep(Duration::from_millis(10)).await;
            }
        })
        .await
        .unwrap();
        assert!(service.targets().iter().all(|target| !target.connected));
        assert_eq!(
            service.grant(request).await.unwrap_err().code,
            "needs_user_action"
        );
    })
    .await;
}

#[tokio::test]
async fn actual_ssh_metrics_timeout_closes_only_its_dedicated_channel() {
    bounded(async {
        let peer = Peer::start().await;
        let ssh = Arc::new(SshRegistry::new());
        let sink = Arc::new(Sink::default());
        let outcome = crate::ssh::connect(
            sink.clone(),
            Arc::clone(&ssh),
            Some(peer.known.clone()),
            peer.request(),
        )
        .await;
        let ConnectOutcome::Connected { session_id } = outcome else {
            panic!("trusted test SSH session did not connect")
        };
        let expired = tokio::time::timeout(
            Duration::from_millis(300),
            crate::metrics::collect_for_session(&ssh, &session_id),
        )
        .await;
        assert!(expired.is_err());
        assert_eq!(peer.execs.load(Ordering::Relaxed), 1);
        tokio::time::timeout(Duration::from_secs(3), async {
            while peer.closed_channels.load(Ordering::Relaxed) == 0 {
                tokio::time::sleep(Duration::from_millis(10)).await;
            }
        })
        .await
        .expect("dropping the probe did not close its SSH channel");
        assert_eq!(ssh.list().len(), 1);
        crate::ssh::send(
            &ssh,
            &session_id,
            &base64::engine::general_purpose::STANDARD.encode(b"still-open"),
        )
        .await
        .unwrap();
        while !sink
            .0
            .lock()
            .unwrap()
            .windows(10)
            .any(|bytes| bytes == b"still-open")
        {
            tokio::time::sleep(Duration::from_millis(10)).await;
        }
        crate::ssh::disconnect(&ssh, &session_id).await.unwrap();
    })
    .await;
}

async fn waiting(service: &Arc<DesktopService>) -> Vec<PendingCommandView> {
    loop {
        let pending = service.pending_commands();
        if !pending.is_empty() {
            return pending;
        }
        tokio::time::sleep(Duration::from_millis(10)).await;
    }
}

#[tokio::test]
async fn a_proposed_command_reaches_the_host_only_after_a_person_accepts_it() {
    bounded(async {
        let peer = Peer::start().await;
        let ssh = Arc::new(SshRegistry::new());
        let outcome = crate::ssh::connect(
            Arc::new(Sink::default()),
            Arc::clone(&ssh),
            Some(peer.known.clone()),
            peer.request(),
        )
        .await;
        let ConnectOutcome::Connected { session_id } = outcome else {
            panic!("trusted test SSH session did not connect")
        };
        let service = Arc::new(DesktopService::new(
            Arc::clone(&ssh),
            Arc::new(SftpRegistry::new()),
        ));
        let grant = service
            .grant(GrantRequest {
                fleet: None,
                session_id: session_id.clone(),
                backend: Backend::Ssh,
                label: "Isolated SSH".into(),
                scopes: Scopes {
                    command: true,
                    ..Default::default()
                },
                roots: vec![],
                exec_plans: vec![],
            })
            .await
            .unwrap();
        let propose = |request_id: &str| DesktopOperation::ExecCommand {
            target_id: grant.id.clone(),
            command: "result".into(),
            request_id: request_id.into(),
        };
        // A line the approval card could not show honestly never gets that far.
        assert!(service
            .execute(
                "client",
                DesktopOperation::ExecCommand {
                    target_id: grant.id.clone(),
                    command: "result\nrm -rf /".into(),
                    request_id: "smuggled".into(),
                }
            )
            .await
            .is_err());
        assert_eq!(peer.execs.load(Ordering::Relaxed), 0);

        let refused = service.execute("client", propose("c1")).await.unwrap();
        assert_eq!(refused["state"], "running");
        let pending = waiting(&service).await;
        assert_eq!(pending[0].command, "result");
        assert_eq!(pending[0].target_label, "Isolated SSH");
        assert_eq!(pending[0].client, "client");
        assert_eq!(peer.execs.load(Ordering::Relaxed), 0);
        service.decide_command(&pending[0].operation_id, CommandDecision::Deny, 0);
        let operation_id = refused["operationId"].as_str().unwrap().to_string();
        let declined = loop {
            match service
                .execute(
                    "client",
                    DesktopOperation::OperationStatus {
                        target_id: grant.id.clone(),
                        operation_id: operation_id.clone(),
                    },
                )
                .await
            {
                Ok(value) if value["state"] == "running" => {
                    tokio::time::sleep(Duration::from_millis(10)).await;
                }
                other => break other,
            }
        };
        assert_eq!(declined.unwrap_err().code, "not_authorized");
        assert_eq!(peer.execs.load(Ordering::Relaxed), 0);
        assert!(service.pending_commands().is_empty());

        let accepted = service.execute("client", propose("c2")).await.unwrap();
        let pending = waiting(&service).await;
        service.decide_command(&pending[0].operation_id, CommandDecision::Approve, 0);
        let result = poll(
            &service,
            &grant.id,
            accepted["operationId"].as_str().unwrap(),
        )
        .await;
        assert_eq!(result["stdout"], "stdout: checked\n");
        assert_eq!(result["exitStatus"], 7);
        assert_eq!(peer.execs.load(Ordering::Relaxed), 1);
        assert!(service.pending_commands().is_empty());

        // A quiet stretch the user asked for skips the card, and taking it
        // back brings the card straight back.
        let quiet = service.execute("client", propose("c4")).await.unwrap();
        let pending = waiting(&service).await;
        service.decide_command(&pending[0].operation_id, CommandDecision::Approve, 5);
        poll(&service, &grant.id, quiet["operationId"].as_str().unwrap()).await;
        assert_eq!(service.quiet_windows().len(), 1);
        assert!(service.quiet_windows()[0].seconds_left <= 5 * 60);
        let unasked = service.execute("client", propose("c5")).await.unwrap();
        let result = poll(
            &service,
            &grant.id,
            unasked["operationId"].as_str().unwrap(),
        )
        .await;
        assert_eq!(result["exitStatus"], 7);
        assert!(service.pending_commands().is_empty());
        service.clear_quiet_window(&grant.id);
        assert!(service.quiet_windows().is_empty());
        let asked_again = service.execute("client", propose("c6")).await.unwrap();
        let pending = waiting(&service).await;
        assert!(!pending[0].accepts_sudo_password);
        assert!(service
            .approve_sudo_with_password(
                &pending[0].operation_id,
                zeroize::Zeroizing::new("fixture".to_string())
            )
            .is_err());
        service.decide_command(&pending[0].operation_id, CommandDecision::Deny, 0);
        assert!(service
            .execute(
                "client",
                DesktopOperation::OperationStatus {
                    target_id: grant.id.clone(),
                    operation_id: asked_again["operationId"].as_str().unwrap().into(),
                }
            )
            .await
            .is_ok());
        assert_eq!(peer.execs.load(Ordering::Relaxed), 3);

        // Global SSH trust does not waive approval for sudo.
        service.set_trust_all_commands(true);
        let sudo = DesktopOperation::ExecSudo {
            target_id: grant.id.clone(),
            argv: vec!["id".into(), "-u".into()],
            request_id: "sudo1".into(),
        };
        let elevated = service.execute("client", sudo.clone()).await.unwrap();
        let operation_id = elevated["operationId"].as_str().unwrap();
        let pending = loop {
            if let Some(command) = service
                .pending_commands()
                .into_iter()
                .find(|command| command.operation_id == operation_id)
            {
                break command;
            }
            tokio::time::sleep(Duration::from_millis(10)).await;
        };
        assert!(pending.requires_each_approval);
        assert!(pending.accepts_sudo_password);
        assert!(pending.command.contains("sudo -n -- 'id' '-u'"));
        assert!(service.pending_command_profile(operation_id).is_none());
        assert_eq!(peer.execs.load(Ordering::Relaxed), 3);
        service.decide_command(operation_id, CommandDecision::Approve, 5);
        let result = poll(&service, &grant.id, operation_id).await;
        assert_eq!(result["exitStatus"], 1);
        assert_eq!(result["stderr"], "sudo: a password is required\n");
        assert!(service.quiet_windows().is_empty());
        let replay = service.execute("client", sudo).await.unwrap();
        assert_eq!(replay["operationId"], elevated["operationId"]);
        assert_eq!(peer.execs.load(Ordering::Relaxed), 4);
        let authenticated = service
            .execute(
                "client",
                DesktopOperation::ExecSudo {
                    target_id: grant.id.clone(),
                    argv: vec!["id".into(), "-u".into()],
                    request_id: "sudo2".into(),
                },
            )
            .await
            .unwrap();
        let operation_id = authenticated["operationId"].as_str().unwrap();
        assert_eq!(waiting(&service).await[0].operation_id, operation_id);
        assert_eq!(peer.execs.load(Ordering::Relaxed), 4);
        service
            .approve_sudo_with_password(
                operation_id,
                zeroize::Zeroizing::new("isolated-sudo-fixture".to_string()),
            )
            .unwrap();
        let result = poll(&service, &grant.id, operation_id).await;
        assert_eq!(result["exitStatus"], 0);
        assert_eq!(result["stdout"], "");
        assert_eq!(result["stderr"], "");
        assert_eq!(peer.execs.load(Ordering::Relaxed), 5);
        service.set_trust_all_commands(false);

        // Withdrawing the grant ends a proposal that is still on screen.
        let orphan = service.execute("client", propose("c3")).await.unwrap();
        waiting(&service).await;
        service.revoke(&grant.id).unwrap();
        assert!(service
            .execute(
                "client",
                DesktopOperation::OperationStatus {
                    target_id: grant.id.clone(),
                    operation_id: orphan["operationId"].as_str().unwrap().into(),
                }
            )
            .await
            .is_err());
        assert_eq!(peer.execs.load(Ordering::Relaxed), 5);
        crate::ssh::disconnect(&ssh, &session_id).await.unwrap();
    })
    .await;
}
