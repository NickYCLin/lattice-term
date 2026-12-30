use futures_util::{SinkExt, StreamExt};
use serde_json::{json, Value};
use std::time::Duration;
use tokio::{net::TcpStream, sync::Mutex, time::timeout};
use tokio_tungstenite::{connect_async, tungstenite::Message, MaybeTlsStream, WebSocketStream};

struct Connection {
    socket: WebSocketStream<MaybeTlsStream<TcpStream>>,
    sequence: u64,
}
pub(super) struct Peer {
    connection: Mutex<Connection>,
    session: Option<String>,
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
impl Peer {
    pub(super) async fn connect(args: &Value) -> Result<Self, String> {
        if let Some(product) = args["product"].as_str().filter(|_| args["mode"] == "local") {
            return Self::open(profile_endpoint(product)?).await;
        }
        let port = super::routes::port(args)?;
        let info: Value = serde_json::from_slice(&super::discovery(port, "version").await?)
            .map_err(|_| "此連接埠不是瀏覽器 CDP。")?;
        let address = reqwest::Url::parse(
            info["webSocketDebuggerUrl"]
                .as_str()
                .ok_or("沒有瀏覽器連線。")?,
        )
        .map_err(|_| "錯誤的瀏覽器位址。")?;
        Self::open(parse_endpoint(&format!("{port}\n{}", address.path()))?).await
    }
    pub(super) async fn open(address: String) -> Result<Self, String> {
        let (socket, _) = timeout(Duration::from_secs(45), connect_async(address))
            .await
            .map_err(|_| "等待瀏覽器核准逾時。")?
            .map_err(|_| "無法連接，請確認瀏覽器已允許遠端偵錯。")?;
        Ok(Self {
            connection: Mutex::new(Connection {
                socket,
                sequence: 0,
            }),
            session: None,
        })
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
