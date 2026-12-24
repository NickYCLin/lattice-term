//! Noninteractive channels only: never paste shell commands into a user's PTY.

use super::{cancelled, valid_command, ExecPlan, ServiceError};
use crate::ssh::{ChannelCloseGuard, TrustingHandler};
use russh::{client, ChannelMsg};
use serde_json::{json, Value};
use std::sync::Arc;
use std::time::Duration;
use tokio::sync::watch;
use zeroize::Zeroizing;

const OUTPUT_LIMIT: usize = 32 * 1024;

fn channel_unavailable() -> ServiceError {
    ServiceError::new(
        "needs_user_action",
        "The SSH connection is authenticated but cannot open a command channel. Reconnect this SSH session in LatticeTerm, then call list_authorized_connections for its current targetId.",
    )
}

pub(super) fn sudo_command(argv: &[String]) -> Result<String, ServiceError> {
    sudo_command_line(argv, "sudo -n")
}

fn sudo_command_line(argv: &[String], sudo: &str) -> Result<String, ServiceError> {
    let program = argv.first().ok_or_else(ServiceError::invalid)?;
    if program.trim().is_empty()
        || program.starts_with('-')
        || program.contains('=')
        || argv.len() > 128
        || argv.iter().map(String::len).sum::<usize>() > super::MAX_COMMAND_BYTES
    {
        return Err(ServiceError::invalid());
    }
    // SSH exec accepts a shell line. Quote each argument to preserve argv
    // exactly and keep shell expansion outside the elevated execution.
    let mut command = format!("if [ \"$(uname -s)\" = Linux ]; then exec {sudo} --");
    for arg in argv {
        command.push_str(" '");
        command.push_str(&arg.replace('\'', "'\\''"));
        command.push('\'');
    }
    command.push_str("; else printf '%s\\n' 'SSH sudo requires a Linux host' >&2; exit 126; fi");
    valid_command(&command)?;
    Ok(command)
}

pub(super) struct SudoInput {
    pub password: Zeroizing<Vec<u8>>,
    pub expected_user: Option<String>,
}

pub(super) struct SudoAuthentication {
    remote_prompt: String,
    expected_prompt: String,
    password: Option<Zeroizing<Vec<u8>>>,
    tail: Vec<u8>,
}

impl SudoAuthentication {
    pub(super) fn new(input: SudoInput) -> Result<Self, ServiceError> {
        let nonce = super::opaque_id()?;
        let prefix = format!("[latticeterm-sudo-{nonce}");
        let (remote_prompt, expected_prompt) = match input.expected_user {
            // sudo expands %p to the account whose password it is asking for.
            Some(user) => (
                format!("{prefix}:%p:{nonce}]"),
                format!("{prefix}:{user}:{nonce}]"),
            ),
            None => (format!("{prefix}]"), format!("{prefix}]")),
        };
        Ok(Self {
            remote_prompt,
            expected_prompt,
            password: Some(input.password),
            tail: Vec::new(),
        })
    }

    pub(super) fn command(&self, argv: &[String]) -> Result<String, ServiceError> {
        sudo_command_line(
            argv,
            &format!("/usr/bin/sudo -S -p '{}'", self.remote_prompt),
        )
    }

    fn challenge(&mut self, bytes: &[u8]) -> Option<Zeroizing<Vec<u8>>> {
        self.password.as_ref()?;
        let prompt = self.expected_prompt.as_bytes();
        self.tail.extend_from_slice(bytes);
        if self
            .tail
            .windows(prompt.len())
            .any(|window| window == prompt)
        {
            self.tail.clear();
            return self.password.take();
        }
        self.tail
            .drain(..self.tail.len().saturating_sub(prompt.len() - 1));
        None
    }
}

#[derive(Default)]
struct Output {
    stdout: Vec<u8>,
    stderr: Vec<u8>,
    stdout_truncated: bool,
    stderr_truncated: bool,
    exit_status: Option<u32>,
    exit_signal: Option<&'static str>,
}

impl Output {
    fn data(&mut self, bytes: &[u8], stderr: bool) {
        let remaining = OUTPUT_LIMIT.saturating_sub(self.stdout.len() + self.stderr.len());
        let take = bytes.len().min(remaining);
        if stderr {
            self.stderr.extend_from_slice(&bytes[..take]);
            self.stderr_truncated |= take != bytes.len();
        } else {
            self.stdout.extend_from_slice(&bytes[..take]);
            self.stdout_truncated |= take != bytes.len();
        }
    }

    fn result(&self, id: &str, state: &str) -> Value {
        json!({
            "operationId": id,
            "state": state,
            "stdout": snapshot_text(&self.stdout, state == "running"),
            "stderr": snapshot_text(&self.stderr, state == "running"),
            "stdoutTruncated": self.stdout_truncated,
            "stderrTruncated": self.stderr_truncated,
            "exitStatus": self.exit_status,
            "exitSignal": self.exit_signal,
            "remoteCommandExitReported": state == "exited",
            "remoteProcessTerminationConfirmed": false,
        })
    }

    fn end_state(&self) -> &'static str {
        if self.exit_status.is_some() || self.exit_signal.is_some() {
            "exited"
        } else {
            "unknown"
        }
    }
}

fn snapshot_text(bytes: &[u8], running: bool) -> String {
    // A live snapshot can end between SSH packets in the middle of a character.
    // Hold that suffix until its remaining bytes arrive; malformed bytes still
    // use the existing replacement-character behavior.
    if running {
        for tail in 1..=3.min(bytes.len()) {
            if std::str::from_utf8(&bytes[bytes.len() - tail..])
                .is_err_and(|error| error.valid_up_to() == 0 && error.error_len().is_none())
            {
                return String::from_utf8_lossy(&bytes[..bytes.len() - tail]).into_owned();
            }
        }
    }
    String::from_utf8_lossy(bytes).into_owned()
}

pub(super) async fn execute(
    handle: Arc<client::Handle<TrustingHandler>>,
    plan: &ExecPlan,
    mut authentication: Option<SudoAuthentication>,
    operation_id: &str,
    mut revoked: watch::Receiver<bool>,
    mut cancel: watch::Receiver<bool>,
    publish: impl Fn(Value),
) -> Result<Value, ServiceError> {
    let deadline = tokio::time::Instant::now() + Duration::from_millis(u64::from(plan.timeout_ms));
    let mut output = Output::default();
    let channel = tokio::select! {
        biased;
        _ = cancelled(&mut revoked) => return Err(ServiceError::denied()),
        _ = cancelled(&mut cancel) => return Ok(output.result(operation_id, "cancelled")),
        _ = tokio::time::sleep_until(deadline) => return Ok(output.result(operation_id, "timedOut")),
        channel = handle.channel_open_session() => channel.map_err(|_| channel_unavailable())?,
    };
    let (mut reader, writer) = channel.split();
    let closing = ChannelCloseGuard::new(writer);
    let writer = closing.writer();
    tokio::select! {
        biased;
        _ = cancelled(&mut revoked) => return Err(ServiceError::denied()),
        _ = cancelled(&mut cancel) => return Ok(output.result(operation_id, "cancelled")),
        _ = tokio::time::sleep_until(deadline) => return Ok(output.result(operation_id, "timedOut")),
        sent = writer.exec(true, plan.command.clone()) => sent.map_err(|_| ServiceError::new("unknown_outcome", "The exec request could not be confirmed; inspect its status before retrying."))?,
    }
    let mut updates = tokio::time::interval(Duration::from_millis(250));
    updates.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Skip);
    let mut dirty = true;
    let state = loop {
        tokio::select! {
            biased;
            _ = cancelled(&mut revoked) => return Err(ServiceError::denied()),
            _ = cancelled(&mut cancel) => break "cancelled",
            _ = tokio::time::sleep_until(deadline) => break "timedOut",
            _ = updates.tick() => {
                if dirty {
                    publish(output.result(operation_id, "running"));
                    dirty = false;
                }
            },
            message = reader.wait() => match message {
                Some(ChannelMsg::Data { data }) if authentication.is_none() => {
                    output.data(&data, false);
                    dirty = true;
                },
                Some(ChannelMsg::ExtendedData { data, ext: 1 }) => {
                    if let Some(auth) = authentication.as_mut() {
                        // Authentication traffic stays out of MCP snapshots and logs.
                        if let Some(password) = auth.challenge(&data) {
                            tokio::select! {
                                biased;
                                _ = cancelled(&mut revoked) => return Err(ServiceError::denied()),
                                _ = cancelled(&mut cancel) => break "cancelled",
                                _ = tokio::time::sleep_until(deadline) => break "timedOut",
                                sent = async {
                                    writer.data(password.as_slice()).await?;
                                    // Only one attempt, even if sudo prompts again.
                                    let _ = writer.eof().await;
                                    Ok::<(), russh::Error>(())
                                } => {
                                    if sent.is_err() { break "unknown"; }
                                }
                            }
                        }
                    } else {
                        output.data(&data, true);
                        dirty = true;
                    }
                },
                Some(ChannelMsg::ExitStatus { exit_status }) => output.exit_status = Some(exit_status),
                Some(ChannelMsg::ExitSignal { signal_name, .. }) => output.exit_signal = Some(signal_label(&signal_name)),
                // EOF is not an exit status. Servers can send the status later.
                Some(ChannelMsg::Eof) => {},
                Some(ChannelMsg::Close) | None => break output.end_state(),
                Some(ChannelMsg::Failure | ChannelMsg::OpenFailure(_)) => break "rejected",
                Some(_) => {},
            }
        }
    };
    // Dropping the guard closes this channel, never the SSH transport.
    Ok(output.result(operation_id, state))
}

fn signal_label(signal: &russh::Sig) -> &'static str {
    use russh::Sig;
    match signal {
        Sig::ABRT => "ABRT",
        Sig::ALRM => "ALRM",
        Sig::FPE => "FPE",
        Sig::HUP => "HUP",
        Sig::ILL => "ILL",
        Sig::INT => "INT",
        Sig::KILL => "KILL",
        Sig::PIPE => "PIPE",
        Sig::QUIT => "QUIT",
        Sig::SEGV => "SEGV",
        Sig::TERM => "TERM",
        Sig::USR1 => "USR1",
        // A server-controlled custom signal can contain arbitrary data.
        Sig::Custom(_) => "OTHER",
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn channel_failures_explain_that_reconnection_is_required() {
        let error = channel_unavailable();
        assert_eq!(error.code, "needs_user_action");
        assert!(error.message.contains("authenticated"));
        assert!(error.message.contains("list_authorized_connections"));
    }

    #[test]
    fn saved_password_requires_the_matching_sudo_account() {
        let mut auth = SudoAuthentication::new(SudoInput {
            password: Zeroizing::new(b"fixture\n".to_vec()),
            expected_user: Some("operator".into()),
        })
        .unwrap();
        let other = auth.remote_prompt.replace("%p", "root");
        assert!(auth.challenge(other.as_bytes()).is_none());
        let expected = auth.remote_prompt.replace("%p", "operator");
        let (first, second) = expected.as_bytes().split_at(expected.len() / 2);
        assert!(auth.challenge(first).is_none());
        assert_eq!(auth.challenge(second).unwrap().as_slice(), b"fixture\n");
        assert!(auth.challenge(expected.as_bytes()).is_none());
    }

    #[test]
    fn sudo_preserves_literal_arguments_and_rejects_invalid_input() {
        let argv = ["printf", "%s", "a'b; $(echo unexpected)", ""].map(str::to_owned);
        let command = sudo_command(&argv).unwrap();
        assert!(command.contains("exec sudo -n -- 'printf' '%s' 'a'\\''b; $(echo unexpected)' '';"));
        for program in ["", " ", "-S", "NAME=value", "echo\nid"] {
            assert!(sudo_command(&[program.into()]).is_err());
        }
        assert!(sudo_command(&[]).is_err());
        assert!(sudo_command(&["x".repeat(super::super::MAX_COMMAND_BYTES)]).is_err());
    }

    #[cfg(unix)]
    #[test]
    fn sudo_shell_checks_the_host_and_preserves_argv() {
        use std::os::unix::fs::PermissionsExt;
        use std::{fs, process::Command};

        let directory = tempfile::tempdir().unwrap();
        for (name, script) in [
            ("uname", "#!/bin/sh\nprintf '%s\\n' \"$TEST_HOST_SYSTEM\"\n"),
            ("sudo", "#!/bin/sh\nprintf '<%s>\\n' \"$@\"\n"),
        ] {
            let path = directory.path().join(name);
            fs::write(&path, script).unwrap();
            fs::set_permissions(path, fs::Permissions::from_mode(0o700)).unwrap();
        }
        let argv = ["id", "a'b; $(echo unexpected)", ""].map(str::to_owned);
        let command = sudo_command(&argv).unwrap();
        let run = |system| {
            Command::new("/bin/sh")
                .arg("-c")
                .arg(&command)
                .env("PATH", directory.path())
                .env("TEST_HOST_SYSTEM", system)
                .output()
                .unwrap()
        };
        let linux = run("Linux");
        assert!(linux.status.success());
        assert_eq!(
            linux.stdout,
            b"<-n>\n<-->\n<id>\n<a'b; $(echo unexpected)>\n<>\n"
        );
        let other = run("FreeBSD");
        assert_eq!(other.status.code(), Some(126));
        assert!(other.stdout.is_empty());
        assert_eq!(other.stderr, b"SSH sudo requires a Linux host\n");
    }

    #[test]
    fn live_snapshots_hold_split_utf8_without_hiding_malformed_bytes() {
        for text in ["é", "中", "🙂"] {
            for cut in 1..text.len() {
                assert_eq!(snapshot_text(&text.as_bytes()[..cut], true), "");
            }
            assert_eq!(snapshot_text(text.as_bytes(), true), text);
        }
        assert_eq!(snapshot_text(&[b'a', 0xff, 0xe4], true), "a�");
        assert_eq!(snapshot_text(&[0xe4], false), "�");
    }

    #[test]
    fn stdout_and_stderr_are_separate_but_share_one_memory_budget() {
        let mut output = Output::default();
        output.data(b"ok", false);
        output.data(b"warning", true);
        output.data(&vec![b'x'; OUTPUT_LIMIT], false);
        output.data(b"more", true);
        assert_eq!(output.stdout.len() + output.stderr.len(), OUTPUT_LIMIT);
        assert!(output.stdout_truncated && output.stderr_truncated);
        let result = output.result("operation", "timedOut");
        assert_eq!(result["stderr"], "warning");
        assert_eq!(result["remoteProcessTerminationConfirmed"], false);
        assert!(result["exitStatus"].is_null());
    }

    #[test]
    fn close_without_exit_status_is_unknown_not_success() {
        let mut output = Output::default();
        assert_eq!(output.end_state(), "unknown");
        output.exit_status = Some(7);
        let result = output.result("operation", output.end_state());
        assert_eq!(result["state"], "exited");
        assert_eq!(result["exitStatus"], 7);
        assert_eq!(
            signal_label(&russh::Sig::Custom("untrusted private data".into())),
            "OTHER"
        );
    }
}
