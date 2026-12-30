use futures_util::{SinkExt, StreamExt};
use serde_json::{json, Value};
use std::time::Duration;
use tokio::{net::TcpStream, sync::Mutex, time::timeout};
use tokio_tungstenite::{client_async, tungstenite::Message, WebSocketStream};

trait BrowserStream: tokio::io::AsyncRead + tokio::io::AsyncWrite + Unpin + Send {}
impl<Stream: tokio::io::AsyncRead + tokio::io::AsyncWrite + Unpin + Send> BrowserStream for Stream {}

struct Connection {
    socket: WebSocketStream<Box<dyn BrowserStream>>,
    sequence: u64,
}
pub(super) struct Peer {
    connection: Mutex<Connection>,
    session: Option<String>,
    #[cfg(windows)]
    _guest: Option<tokio::process::Child>,
    _gateway: Option<crate::jump::Gateway>,
}

fn profile_endpoint(product: &str) -> Result<String, String> {
    let (chrome, edge) = match std::env::consts::OS {
        "windows" => ("Google/Chrome/User Data", "Microsoft/Edge/User Data"),
        "macos" => ("Google/Chrome", "Microsoft Edge"),
        "linux" => ("google-chrome", "microsoft-edge"),
        _ => return Err("此平台不支援自動連線。".into()),
    };
    let folder = match product {
        "chrome" => chrome,
        "edge" => edge,
        _ => return Err("不支援這個瀏覽器。".into()),
    };
    let root = if cfg!(target_os = "linux") {
        dirs::config_dir()
    } else {
        dirs::data_local_dir()
    }
    .ok_or("找不到瀏覽器設定目錄。")?;
    let path = root.join(folder).join("DevToolsActivePort");
    let contents = std::fs::read_to_string(path)
        .map_err(|_| "請先在瀏覽器允許遠端偵錯，或改用指定連接埠。")?;
    parse_endpoint(&contents)
}
fn parse_endpoint(contents: &str) -> Result<String, String> {
    let mut lines = contents.lines();
    let port = lines
        .next()
        .and_then(|line| line.parse::<u16>().ok())
        .filter(|port| *port >= 1024)
        .ok_or("無效的偵錯連接埠。")?;
    let path = lines.next().unwrap_or("");
    if path != "/devtools/browser"
        && !path.strip_prefix("/devtools/browser/").is_some_and(|id| {
            !id.is_empty()
                && id.len() <= 80
                && id
                    .bytes()
                    .all(|byte| byte.is_ascii_hexdigit() || byte == b'-')
        })
    {
        return Err("無效的瀏覽器連線。".into());
    }
    Ok(format!("ws://127.0.0.1:{port}{path}"))
}
async fn ssh_version(stream: impl BrowserStream) -> Result<Vec<u8>, String> {
    use http_body_util::{BodyExt, Empty, Limited};
    use hyper::body::Bytes;
    let (mut sender, connection) =
        hyper::client::conn::http1::handshake(hyper_util::rt::TokioIo::new(stream))
            .await
            .map_err(|_| "無法建立偵錯連線。")?;
    let request = hyper::Request::get("/json/version")
        .header("Host", "127.0.0.1:9222")
        .body(Empty::<Bytes>::new())
        .map_err(|_| "無效的偵錯請求。")?;
    let exchange = async {
        let response = sender
            .send_request(request)
            .await
            .map_err(|_| "遠端未回應偵錯請求。")?;
        if !response.status().is_success() {
            return Err("遠端未啟用瀏覽器偵錯。".into());
        }
        Limited::new(response.into_body(), 256 * 1024)
            .collect()
            .await
            .map(|body| body.to_bytes().to_vec())
            .map_err(|_| "無效或過大的偵錯回應。".into())
    };
    tokio::pin!(exchange);
    tokio::select! {
        result = &mut exchange => result,
        _ = connection => exchange.await,
    }
}

impl Peer {
    pub(super) async fn connect(
        app: Option<&tauri::AppHandle>,
        args: &Value,
    ) -> Result<Self, String> {
        let gateway = if !args["profileId"].is_null() {
            if args["mode"] != "remote" || !args["port"].is_null() || !args["product"].is_null() {
                return Err("SSH 主機不可與其他連線方式混用。".into());
            }
            let profile = args["profileId"]
                .as_str()
                .filter(|value| !value.trim().is_empty())
                .ok_or("請選擇 SSH 主機。")?;
            Some(crate::jump::saved_direct(app.ok_or("需要桌面授權。")?, profile).await?)
        } else {
            None
        };
        Self::connect_transport(args, gateway).await
    }
    async fn connect_transport(
        args: &Value,
        gateway: Option<crate::jump::Gateway>,
    ) -> Result<Self, String> {
        let (address, port) =
            if let Some(product) = args["product"].as_str().filter(|_| args["mode"] == "local") {
                let address = profile_endpoint(product)?;
                let port = reqwest::Url::parse(&address)
                    .ok()
                    .and_then(|parsed| parsed.port())
                    .ok_or("無效的連接埠。")?;
                (address, port)
            } else {
                let (port, bytes) = if let Some(host) = &gateway {
                    let stream = host.stream("127.0.0.1", 9222).await?;
                    (
                        9222,
                        timeout(Duration::from_secs(10), ssh_version(stream))
                            .await
                            .map_err(|_| "遠端偵錯連線逾時。")??,
                    )
                } else {
                    let port = super::routes::port(args)?;
                    (port, super::discovery(port, "version").await?)
                };
                let info: Value =
                    serde_json::from_slice(&bytes).map_err(|_| "此連接埠不是瀏覽器 CDP。")?;
                let address = reqwest::Url::parse(
                    info["webSocketDebuggerUrl"]
                        .as_str()
                        .ok_or("沒有瀏覽器連線。")?,
                )
                .map_err(|_| "錯誤的瀏覽器位址。")?;
                (
                    parse_endpoint(&format!("{port}\n{}", address.path()))?,
                    port,
                )
            };
        let stream: Box<dyn BrowserStream> = if let Some(host) = &gateway {
            Box::new(host.stream("127.0.0.1", port).await?)
        } else {
            Box::new(
                TcpStream::connect(("127.0.0.1", port))
                    .await
                    .map_err(|_| "無法連接瀏覽器。")?,
            )
        };
        let (socket, _) = timeout(Duration::from_secs(45), client_async(address, stream))
            .await
            .map_err(|_| "等待瀏覽器核准逾時。")?
            .map_err(|_| "無法連接，請確認瀏覽器已允許遠端偵錯。")?;
        Ok(Self {
            connection: Mutex::new(Connection {
                socket,
                sequence: 0,
            }),
            session: None,
            #[cfg(windows)]
            _guest: None,
            _gateway: gateway,
        })
    }
    #[cfg(windows)]
    pub(super) async fn sandbox() -> Result<(Self, String), String> {
        use std::process::Stdio;
        use tokio::io::{AsyncBufReadExt, AsyncReadExt, BufReader};
        let mut command = super::super::sandbox::edge_command().await?;
        let mut child = command
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .spawn()
            .map_err(|error| error.to_string())?;
        let input = child.stdin.take().ok_or("無法寫入沙盒。")?;
        let output = child.stdout.take().ok_or("無法讀取沙盒。")?;
        let mut response = BufReader::new(output).take(160);
        let mut endpoint = String::new();
        for _ in 0..2 {
            response
                .read_line(&mut endpoint)
                .await
                .map_err(|_| "無法讀取沙盒 Edge 連線。")?;
        }
        let address = parse_endpoint(&endpoint)?;
        let stream: Box<dyn BrowserStream> =
            Box::new(tokio::io::join(response.into_inner(), input));
        let (socket, _) = client_async(address, stream)
            .await
            .map_err(|_| "無法連接沙盒 Edge。")?;
        let mut peer = Self {
            connection: Mutex::new(Connection {
                socket,
                sequence: 0,
            }),
            session: None,
            _gateway: None,
            _guest: Some(child),
        };
        let result = peer
            .call("Target.createTarget", json!({"url":"about:blank"}), None)
            .await?;
        let tab = result["targetId"]
            .as_str()
            .ok_or("無法建立沙盒分頁。")?
            .to_owned();
        peer.attach(&tab).await?;
        Ok((peer, tab))
    }
    async fn call(
        &self,
        method: &str,
        params: Value,
        session: Option<&str>,
    ) -> Result<Value, String> {
        let mut connection = self.connection.lock().await;
        connection.sequence += 1;
        let id = connection.sequence;
        let mut request = json!({"id":id,"method":method,"params":params});
        if let Some(session) = session {
            request["sessionId"] = json!(session);
        }
        timeout(Duration::from_secs(10), async {
            connection
                .socket
                .send(Message::Text(request.to_string().into()))
                .await
                .map_err(|_| "已中斷瀏覽器連線。")?;
            while let Some(Ok(message)) = connection.socket.next().await {
                if message.len() > 24 * 1024 * 1024 {
                    return Err("瀏覽器回應過大。".to_owned());
                }
                if !message.is_text() {
                    continue;
                }
                let response: Value = serde_json::from_slice(&message.into_data())
                    .map_err(|_| "無效的瀏覽器回應。")?;
                if response["id"] == id && response["sessionId"].as_str() == session {
                    return response
                        .get("result")
                        .cloned()
                        .ok_or_else(|| format!("瀏覽器無法完成 {method}，請確認分頁仍可用。"));
                }
            }
            Err("已中斷瀏覽器連線。".into())
        })
        .await
        .map_err(|_| "瀏覽器回應逾時，請先確認操作結果。".to_owned())?
    }
    pub(super) async fn pages(&self) -> Result<Vec<Value>, String> {
        let result = self.call("Target.getTargets", json!({}), None).await?;
        Ok(result["targetInfos"]
            .as_array()
            .ok_or("找不到分頁。")?
            .iter()
            .filter(|page| page["type"] == "page")
            .map(|page| json!({"id":page["targetId"],"url":page["url"],"title":page["title"]}))
            .collect())
    }
    pub(super) async fn attach(&mut self, tab: &str) -> Result<(), String> {
        let result = self
            .call(
                "Target.attachToTarget",
                json!({"targetId":tab,"flatten":true}),
                None,
            )
            .await?;
        self.session = Some(result["sessionId"].as_str().ok_or("無法連接分頁。")?.into());
        Ok(())
    }
    pub(super) async fn send(&self, method: &str, params: Value) -> Result<Value, String> {
        let session = self.session.as_deref().ok_or("尚未分享分頁。")?;
        self.call(method, params, Some(session)).await
    }
}

#[cfg(test)]
mod tests {
    #[tokio::test]
    async fn forwarded_discovery_reads_only_version_and_rejects_redirects() {
        use tokio::io::{AsyncReadExt, AsyncWriteExt};
        for status in ["200 OK", "302 Found"] {
            let (client, mut server) = tokio::io::duplex(1024);
            let handler = async move {
                let mut request = [0; 512];
                let size = server.read(&mut request).await.unwrap();
                let headers = String::from_utf8_lossy(&request[..size]).to_lowercase();
                assert!(headers.starts_with("get /json/version http/1.1\r\n"));
                assert!(headers.contains("host: 127.0.0.1:9222"));
                server.write_all(format!("HTTP/1.1 {status}\r\nConnection: close\r\nContent-Length: 2\r\n\r\n{{}}").as_bytes()).await.unwrap();
            };
            let (response, ()) = tokio::join!(super::ssh_version(client), handler);
            assert_eq!(response.is_ok(), status == "200 OK");
        }
    }

    #[tokio::test]
    #[ignore = "Requires Chrome or Edge; uses isolated SSH and browser fixtures"]
    async fn direct_ssh_browser() -> Result<(), String> {
        use super::super::{browser_action, launch, Target};
        use serde_json::json;
        crate::install_rustls_crypto_provider();
        let browser = tokio::task::spawn_blocking(launch).await.unwrap()?;
        let (server, gateway) = crate::database::loopback_gateway(9222, browser.port).await?;
        let mut peer =
            super::Peer::connect_transport(&json!({"mode":"remote"}), Some(gateway)).await?;
        let created = peer
            .call("Target.createTarget", json!({"url":"about:blank"}), None)
            .await?;
        let tab = created["targetId"].as_str().unwrap();
        peer.attach(tab).await?;
        let target = || Target::Shared(&peer, tab);
        let setup = r#"document.body.style.height='3000px';
            const field = document.createElement('input');
            field.style.cssText='position:fixed;left:0;top:0;width:200px;height:60px';
            field.onkeydown = event => document.title = event.key;
            document.body.append(field);"#;
        peer.send("Runtime.evaluate", json!({"expression":setup}))
            .await?;
        let dom = browser_action(target(), "snapshot", json!({})).await?;
        assert!(
            dom["result"]["value"].as_str().unwrap().contains("INPUT"),
            "{dom}"
        );
        browser_action(target(), "click", json!({"x":50,"y":30,"inputOnly":true})).await?;
        browser_action(
            target(),
            "type",
            json!({"text":"forwarded-input","inputOnly":true}),
        )
        .await?;
        browser_action(target(), "key", json!({"key":"Enter","inputOnly":true})).await?;
        browser_action(target(), "scroll", json!({"delta":360,"inputOnly":true})).await?;
        let mut state = serde_json::Value::Null;
        for _ in 0..20 {
            let response = peer.send("Runtime.evaluate",json!({"expression":"[document.activeElement.tagName, document.querySelector('input').value,document.title,scrollY]","returnByValue":true})).await?;
            state = response["result"]["value"].clone();
            if state[3].as_f64().unwrap_or_default() > 0.0 {
                break;
            }
            tokio::time::sleep(std::time::Duration::from_millis(100)).await;
        }
        assert_eq!(state[0], "INPUT", "{state}");
        assert_eq!(state[1], "forwarded-input", "{state}");
        assert_eq!(state[2], "Enter", "{state}");
        assert!(state[3].as_f64().unwrap() > 0.0, "{state}");
        let frame = browser_action(target(), "screenshot", json!({})).await?;
        assert_eq!(frame["tabId"], tab);
        assert!(!frame["image"].as_str().unwrap().is_empty());
        drop(server);
        assert!(peer.pages().await.is_err());
        Ok(())
    }

    #[test]
    fn endpoints_stay_on_loopback() {
        assert_eq!(
            super::parse_endpoint("9222\r\n/devtools/browser/AB-CD").unwrap(),
            "ws://127.0.0.1:9222/devtools/browser/AB-CD"
        );
        assert!(super::parse_endpoint("9222\n/devtools/browser").is_ok());
        for path in [
            "80\n/devtools/browser/12",
            "9222\n//example.org",
            "9222\n/devtools/browser/../test",
        ] {
            assert!(super::parse_endpoint(path).is_err());
        }
    }
}
