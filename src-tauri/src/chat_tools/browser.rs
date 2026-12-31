//! One isolated Chromium profile per conversation, shared by the viewer and MCP.
#[cfg(desktop)]
pub(crate) mod files;
pub mod history;
mod input;
mod peer;
pub mod routes;
use futures_util::{SinkExt, StreamExt};
use serde_json::{json, Value};
use std::{
    collections::HashMap,
    path::PathBuf,
    process::{Child, Command, Stdio},
    sync::{Arc, OnceLock},
    time::{Duration, Instant},
};
use tokio::sync::Mutex;

const STARTUP_TIMEOUT: Duration = Duration::from_secs(10);
const DISCOVERY_TIMEOUT: Duration = STARTUP_TIMEOUT
    .saturating_mul(2)
    .saturating_add(Duration::from_secs(10));

struct CdpEndpoint {
    port: u16,
    task: tokio::task::AbortHandle,
}
static CDP_ENDPOINTS: OnceLock<Mutex<HashMap<String, CdpEndpoint>>> = OnceLock::new();
fn cdp_endpoints() -> &'static Mutex<HashMap<String, CdpEndpoint>> {
    CDP_ENDPOINTS.get_or_init(Mutex::default)
}
struct Browser {
    child: Child,
    _profile: tempfile::TempDir,
    port: u16,
}
impl Drop for Browser {
    fn drop(&mut self) {
        let _ = self.child.kill();
        let _ = self.child.wait();
    }
}
type BrowserSlot = Arc<Mutex<Option<Browser>>>;
static BROWSERS: OnceLock<Mutex<HashMap<String, BrowserSlot>>> = OnceLock::new();
fn registry() -> &'static Mutex<HashMap<String, BrowserSlot>> {
    BROWSERS.get_or_init(Mutex::default)
}

// Reserve capacity before launching, but never wait for Chromium under the map lock.
async fn reserve(id: &str) -> Result<BrowserSlot, String> {
    super::checked_id(id)?;
    let mut browsers = registry().lock().await;
    if let Some(slot) = browsers.get(id) {
        return Ok(slot.clone());
    }
    if browsers.len() >= 16 {
        // A cancelled or failed launch can leave an idle empty slot.
        browsers.retain(|_, slot| {
            Arc::strong_count(slot) > 1 || !slot.try_lock().is_ok_and(|b| b.is_none())
        });
        if browsers.len() >= 16 {
            return Err("請先關閉不再使用的對話瀏覽器。".into());
        }
    }
    Ok(browsers.entry(id.into()).or_default().clone())
}

async fn existing(id: &str) -> Option<BrowserSlot> {
    registry().lock().await.get(id).cloned()
}

async fn lock_slot(
    id: &str,
    slot: &BrowserSlot,
) -> Result<tokio::sync::OwnedMutexGuard<Option<Browser>>, String> {
    let guard = slot.clone().lock_owned().await;
    if !existing(id)
        .await
        .is_some_and(|current| Arc::ptr_eq(&current, slot))
    {
        return Err("瀏覽器已關閉。".into());
    }
    Ok(guard)
}

fn executable() -> Result<PathBuf, String> {
    for name in [
        "google-chrome-stable",
        "google-chrome",
        "chromium",
        "chromium-browser",
        "msedge",
        "chrome",
    ] {
        if let Some(path) = crate::agent::find_executable(name) {
            return Ok(path);
        }
    }
    let mut paths = vec![
        PathBuf::from("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"),
        PathBuf::from("/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge"),
    ];
    for variable in ["PROGRAMFILES", "PROGRAMFILES(X86)", "LOCALAPPDATA"] {
        if let Some(root) = std::env::var_os(variable) {
            for suffix in [
                "Google/Chrome/Application/chrome.exe",
                "Microsoft/Edge/Application/msedge.exe",
            ] {
                paths.push(PathBuf::from(&root).join(suffix));
            }
        }
    }
    paths
        .into_iter()
        .find(|path| path.is_file())
        .ok_or("找不到 Chrome 或 Edge，請先安裝其中一種瀏覽器。".into())
}
fn launch() -> Result<Browser, String> {
    retry_startup_timeout(launch_once)
}

fn retry_startup_timeout<T>(
    mut attempt: impl FnMut() -> Result<Option<T>, String>,
) -> Result<T, String> {
    if let Some(browser) = attempt()? {
        return Ok(browser);
    }
    attempt()?.ok_or_else(|| "瀏覽器啟動逾時。".into())
}

fn launch_once() -> Result<Option<Browser>, String> {
    let profile = tempfile::Builder::new()
        .prefix("latticeterm-chat-browser-")
        .tempdir()
        .map_err(|e| e.to_string())?;
    let mut command = Command::new(executable()?);
    command
        .args([
            "--headless=new",
            "--enable-automation",
            "--remote-debugging-port=0",
            "--remote-debugging-address=127.0.0.1",
            "--no-first-run",
            "--no-default-browser-check",
            "--disable-sync",
            "--disable-extensions",
            "--window-size=1280,800",
        ])
        .arg(format!("--user-data-dir={}", profile.path().display()))
        .arg("about:blank")
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null());
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        command.creation_flags(0x08000000);
    }
    let child = command.spawn().map_err(|e| e.to_string())?;
    let mut browser = Browser {
        child,
        _profile: profile,
        port: 0,
    };
    let start = Instant::now();
    loop {
        if let Ok(contents) =
            std::fs::read_to_string(browser._profile.path().join("DevToolsActivePort"))
        {
            if let Some(port) = contents
                .lines()
                .next()
                .and_then(|port| port.parse::<u16>().ok())
                .filter(|port| *port > 0)
            {
                browser.port = port;
                return Ok(Some(browser));
            }
        }
        if browser
            .child
            .try_wait()
            .map_err(|e| e.to_string())?
            .is_some()
        {
            return Err("瀏覽器未能啟動；請檢查本機 Chrome／Edge。".into());
        }
        let remaining = STARTUP_TIMEOUT.saturating_sub(start.elapsed());
        if remaining.is_zero() {
            return Ok(None);
        }
        std::thread::sleep(remaining.min(Duration::from_millis(50)));
    }
}
async fn ensure(browser: &mut Option<Browser>) -> Result<u16, String> {
    if let Some(running) = browser {
        if running
            .child
            .try_wait()
            .map_err(|e| e.to_string())?
            .is_none()
        {
            return Ok(running.port);
        }
        *browser = None;
    }
    let started = tokio::task::spawn_blocking(launch)
        .await
        .map_err(|e| e.to_string())??;
    Ok(browser.insert(started).port)
}
/// Playwright connects only when a browser tool is called. This lightweight
/// discovery endpoint starts Chromium on its first /json/version request.
pub async fn endpoint(id: &str) -> Result<String, String> {
    super::checked_id(id)?;
    if routes::status(id).await["available"]
        .as_array()
        .is_some_and(|items| items.len() > 1)
    {
        return Err("已啟用多目標模式，請使用原生瀏覽器工具。".into());
    }
    let mut endpoints = cdp_endpoints().lock().await;
    if let Some(endpoint) = endpoints.get(id) {
        return Ok(format!("http://127.0.0.1:{}", endpoint.port));
    }
    if endpoints.len() >= 32 {
        return Err("瀏覽器連線已達上限。".into());
    }
    let listener = tokio::net::TcpListener::bind("127.0.0.1:0")
        .await
        .map_err(|e| e.to_string())?;
    let port = listener.local_addr().map_err(|e| e.to_string())?.port();
    let thread_id = id.to_string();
    let task = tokio::spawn(async move {
        let slots = std::sync::Arc::new(tokio::sync::Semaphore::new(2));
        loop {
            let Ok((stream, address)) = listener.accept().await else {
                break;
            };
            if !address.ip().is_loopback() {
                continue;
            }
            let Ok(permit) = slots.clone().try_acquire_owned() else {
                continue;
            };
            let id = thread_id.clone();
            tokio::spawn(async move {
                let _permit = permit;
                let _ = tokio::time::timeout(DISCOVERY_TIMEOUT, serve_discovery(stream, &id, port))
                    .await;
            });
        }
    });
    endpoints.insert(
        id.into(),
        CdpEndpoint {
            port,
            task: task.abort_handle(),
        },
    );
    Ok(format!("http://127.0.0.1:{port}"))
}
async fn serve_discovery(
    mut stream: tokio::net::TcpStream,
    id: &str,
    port: u16,
) -> Result<(), String> {
    use tokio::io::{AsyncReadExt, AsyncWriteExt};
    let mut header = Vec::new();
    loop {
        let mut byte = [0];
        stream
            .read_exact(&mut byte)
            .await
            .map_err(|e| e.to_string())?;
        header.push(byte[0]);
        if header.len() > 8192 {
            return Err("header limit".into());
        }
        if header.ends_with(b"\r\n\r\n") {
            break;
        }
    }
    let header = String::from_utf8(header).map_err(|e| e.to_string())?;
    if !(header.starts_with("GET /json/version HTTP/1.1\r\n")
        || header.starts_with("GET /json/version/ HTTP/1.1\r\n"))
        || header
            .lines()
            .any(|line| line.to_ascii_lowercase().starts_with("origin:"))
    {
        return Err("invalid discovery request".into());
    }
    let result = async {
        // Closing an endpoint must not race a late Chromium launch.
        let slot = {
            let endpoints = cdp_endpoints().lock().await;
            if !endpoints
                .get(id)
                .is_some_and(|endpoint| endpoint.port == port)
            {
                return Err("closed endpoint".to_string());
            }
            reserve(id).await?
        };
        let browser_port = {
            let mut browser = lock_slot(id, &slot).await?;
            ensure(&mut browser).await?
        };
        let client = reqwest::Client::builder()
            .no_proxy()
            .timeout(Duration::from_secs(5))
            .build()
            .map_err(|e| e.to_string())?;
        let mut response = client
            .get(format!("http://127.0.0.1:{browser_port}/json/version"))
            .send()
            .await
            .map_err(|e| e.to_string())?;
        let mut body = Vec::new();
        while let Some(chunk) = response.chunk().await.map_err(|e| e.to_string())? {
            if body.len() + chunk.len() > 65536 {
                return Err("discovery limit".into());
            }
            body.extend_from_slice(&chunk);
        }
        Ok::<_, String>(body)
    }
    .await;
    let (status, body) = match result {
        Ok(body) => ("200 OK", body),
        Err(_) => (
            "503 Service Unavailable",
            b"{\"error\":\"Browser unavailable; install Chrome or Edge.\"}".to_vec(),
        ),
    };
    if !cdp_endpoints()
        .lock()
        .await
        .get(id)
        .is_some_and(|endpoint| endpoint.port == port)
    {
        return Err("closed endpoint".into());
    }
    stream.write_all(format!("HTTP/1.1 {status}\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n", body.len()).as_bytes()).await.map_err(|e| e.to_string())?;
    stream.write_all(&body).await.map_err(|e| e.to_string())?;
    Ok(())
}
pub async fn close(id: &str) {
    routes::disconnect(id).await;
    if let Some(endpoint) = cdp_endpoints().lock().await.remove(id) {
        endpoint.task.abort();
    }
    let removed = registry().lock().await.remove(id);
    if let Some(slot) = removed {
        slot.lock().await.take();
    }
}
pub async fn close_all() {
    history::clear_all();
    routes::clear().await;
    for (_, endpoint) in cdp_endpoints().lock().await.drain() {
        endpoint.task.abort();
    }
    let removed = std::mem::take(&mut *registry().lock().await);
    for slot in removed.into_values() {
        slot.lock().await.take();
    }
}
fn browser_client() -> Result<reqwest::Client, String> {
    reqwest::Client::builder()
        .no_proxy()
        .redirect(reqwest::redirect::Policy::none())
        .timeout(Duration::from_secs(5))
        .build()
        .map_err(|e| e.to_string())
}
async fn discovery(port: u16, resource: &str) -> Result<Vec<u8>, String> {
    let client = browser_client()?;
    let mut response = client
        .get(format!("http://127.0.0.1:{port}/json/{resource}"))
        .send()
        .await
        .map_err(|e| e.to_string())?;
    if response
        .content_length()
        .is_some_and(|size| size > 256 * 1024)
    {
        return Err("瀏覽器資料超過限制。".into());
    }
    let mut bytes = Vec::new();
    while let Some(chunk) = response.chunk().await.map_err(|error| error.to_string())? {
        if bytes.len() + chunk.len() > 256 * 1024 {
            return Err("瀏覽器資料超過限制。".into());
        }
        bytes.extend_from_slice(&chunk);
    }
    Ok(bytes)
}
async fn targets(port: u16) -> Result<Vec<Value>, String> {
    let bytes = discovery(port, "list").await?;
    let pages: Vec<Value> = serde_json::from_slice(&bytes).map_err(|e| e.to_string())?;
    Ok(pages
        .into_iter()
        .filter(|page| page["type"] == "page")
        .collect())
}
fn selected_page(pages: &[Value], id: Option<&str>) -> Result<Value, String> {
    let page = match id {
        Some(id) => pages.iter().find(|page| page["id"] == id),
        None => pages.first(),
    };
    page.cloned().ok_or("瀏覽器沒有可用分頁。".into())
}
pub async fn preview(id: &str) -> Result<Value, String> {
    let status = routes::status(id).await;
    if status["active"] != "embedded" {
        return match routes::run(
            id,
            "screenshot",
            &json!({"mode":status["active"],"tabId":status["tabId"]}),
        )
        .await
        {
            Ok(Some(mut frame)) => {
                frame["route"] = status;
                Ok(frame)
            }
            _ => Ok(
                json!({"image":null,"tabs":[],"route":status,"disconnected":true,"notice":"分享的分頁無法連線，請重新選擇。"}),
            ),
        };
    }
    let Some(slot) = existing(id).await else {
        return Ok(json!({"image":null,"tabs":[],"route":status}));
    };
    let guard = lock_slot(id, &slot).await?;
    let Some(browser) = guard.as_ref() else {
        return Ok(json!({"image":null,"tabs":[],"route":status}));
    };
    let mut frame = browser_action(Target::Embedded(browser.port), "screenshot", json!({})).await?;
    frame["route"] = status;
    Ok(frame)
}
async fn tab_action(
    port: u16,
    action: &str,
    args: &Value,
    pages: &[Value],
) -> Result<Value, String> {
    let base = format!("http://127.0.0.1:{port}");
    if action == "new_tab" {
        let page: Value = browser_client()?
            .put(format!("{base}/json/new?about:blank"))
            .send()
            .await
            .map_err(|e| e.to_string())?
            .error_for_status()
            .map_err(|e| e.to_string())?
            .json()
            .await
            .map_err(|e| e.to_string())?;
        cdp(port, &page, "Page.bringToFront", json!({})).await?;
        return Ok(page);
    }
    let tab_id = args["tabId"]
        .as_str()
        .filter(|id| !id.is_empty() && id.bytes().all(|byte| byte.is_ascii_hexdigit()))
        .ok_or("缺少有效的分頁識別碼。")?;
    let page = selected_page(pages, Some(tab_id))?;
    if action == "activate_tab" {
        cdp(port, &page, "Page.bringToFront", json!({})).await?;
        return Ok(page);
    }
    if pages.len() < 2 {
        return Err("最後一個分頁請使用關閉瀏覽器。".into());
    }
    browser_client()?
        .get(format!("{base}/json/close/{tab_id}"))
        .send()
        .await
        .map_err(|e| e.to_string())?
        .error_for_status()
        .map_err(|e| e.to_string())?;
    let next = pages
        .iter()
        .find(|page| page["id"] != tab_id)
        .ok_or("瀏覽器沒有可用分頁。")?;
    cdp(port, next, "Page.bringToFront", json!({})).await?;
    for _ in 0..10 {
        if targets(port).await?.iter().all(|tab| tab["id"] != tab_id) {
            break;
        }
        tokio::time::sleep(Duration::from_millis(25)).await;
    }
    Ok(next.clone())
}
async fn cdp(port: u16, target: &Value, method: &str, params: Value) -> Result<Value, String> {
    let address = target["webSocketDebuggerUrl"]
        .as_str()
        .ok_or("瀏覽器未提供除錯連線。")?;
    let parsed = reqwest::Url::parse(address).map_err(|e| e.to_string())?;
    if parsed.scheme() != "ws"
        || parsed.host_str() != Some("127.0.0.1")
        || parsed.port() != Some(port)
        || !parsed.path().starts_with("/devtools/page/")
    {
        return Err("瀏覽器除錯連線不符合本機範圍。".into());
    }
    tokio::time::timeout(Duration::from_secs(8), async {
        let (mut socket, _) = tokio_tungstenite::connect_async(address)
            .await
            .map_err(|e| e.to_string())?;
        socket
            .send(tokio_tungstenite::tungstenite::Message::Text(
                json!({"id":1,"method":method,"params":params})
                    .to_string()
                    .into(),
            ))
            .await
            .map_err(|e| e.to_string())?;
        while let Some(message) = socket.next().await {
            let message = message.map_err(|e| e.to_string())?;
            if message.len() > 24 * 1024 * 1024 {
                return Err("瀏覽器回應超過限制。".into());
            }
            if let Ok(text) = message.to_text() {
                let value: Value = serde_json::from_str(text).map_err(|e| e.to_string())?;
                if value["id"] == 1 {
                    if value.get("error").is_some() {
                        return Err(format!(
                            "{method}: {}",
                            value["error"]["message"]
                                .as_str()
                                .unwrap_or("瀏覽器拒絕這個操作。")
                                .chars()
                                .take(240)
                                .collect::<String>()
                        ));
                    }
                    let _ = socket.close(None).await;
                    return Ok(value["result"].clone());
                }
            }
        }
        Err("瀏覽器連線已結束。".into())
    })
    .await
    .map_err(|_| "瀏覽器操作逾時。".to_string())?
}
fn coordinate(args: &Value, name: &str, limit: u64) -> Result<f64, String> {
    args[name]
        .as_f64()
        .filter(|n| n.is_finite() && *n >= 0.0 && *n < limit as f64)
        .ok_or_else(|| format!("{name} 超出瀏覽器畫面。"))
}
pub async fn action(id: &str, action: &str, args: Value) -> Result<Value, String> {
    if let Some(frame) = routes::run(id, action, &args).await? {
        return Ok(frame);
    }
    if args["mode"].as_str().is_some_and(|mode| mode != "embedded") {
        return Err("連線已中斷。".into());
    }
    let input = args["inputOnly"] == true;
    if input
        && (!matches!(
            action,
            "click" | "move" | "drag" | "type" | "key" | "scroll"
        ) || !args["tabId"].is_string())
    {
        return Err("瀏覽器輸入必須指定分頁及有效操作。".into());
    }
    let slot = if input {
        existing(id).await.ok_or("瀏覽器已關閉。")?
    } else {
        reserve(id).await?
    };
    let mut browser = lock_slot(id, &slot).await?;
    let port = if input {
        browser.as_ref().ok_or("瀏覽器已關閉。")?.port
    } else {
        ensure(&mut browser).await?
    };
    browser_action(Target::Embedded(port), action, args).await
}

fn http_url(args: &Value) -> Result<&str, String> {
    let url = args["url"]
        .as_str()
        .filter(|url| url.len() <= 4096)
        .ok_or("缺少網址。")?;
    let parsed = reqwest::Url::parse(url).map_err(|_| "網址無效。")?;
    if !["http", "https"].contains(&parsed.scheme())
        || !parsed.username().is_empty()
        || parsed.password().is_some()
    {
        return Err("瀏覽器只接受 HTTP／HTTPS 網址。".into());
    }
    Ok(url)
}
#[cfg_attr(test, derive(Clone, Copy))]
enum Target<'a> {
    Embedded(u16),
    Shared(&'a peer::Peer, &'a str),
}
impl Target<'_> {
    async fn pages(&self, wait_for_navigation: bool) -> Result<Vec<Value>, String> {
        match self {
            Self::Embedded(port) => targets(*port).await,
            Self::Shared(peer, tab) => {
                let mut page = selected_page(&peer.pages().await?, Some(tab))?;
                if wait_for_navigation && page["url"] == "" {
                    page = tokio::time::timeout(Duration::from_secs(2), async {
                        loop {
                            tokio::time::sleep(Duration::from_millis(50)).await;
                            let current = selected_page(&peer.pages().await?, Some(tab))?;
                            if current["url"] != "" {
                                return Ok::<_, String>(current);
                            }
                        }
                    })
                    .await
                    .map_err(|_| "分頁仍在載入，請重新確認畫面。")??;
                }
                if !routes::shareable(&page) {
                    return Err("此分頁無法分享。".into());
                }
                Ok(vec![page])
            }
        }
    }
    async fn send(&self, page: &Value, method: &str, params: Value) -> Result<Value, String> {
        match self {
            Self::Embedded(port) => cdp(*port, page, method, params).await,
            Self::Shared(peer, _) => peer.send(method, params).await,
        }
    }
}
async fn browser_action(target: Target<'_>, action: &str, args: Value) -> Result<Value, String> {
    let pages = target.pages(false).await?;
    if action == "screenshot" && pages.is_empty() {
        return Ok(json!({"image":null,"tabs":[]}));
    }
    let action = if action == "open" && pages.is_empty() {
        "new_tab"
    } else {
        action
    };
    let page = if matches!(action, "new_tab" | "activate_tab" | "close_tab") {
        let Target::Embedded(port) = target else {
            return Err("只允許操作分享的分頁。".into());
        };
        tab_action(port, action, &args, &pages).await?
    } else {
        selected_page(&pages, args["tabId"].as_str())?
    };
    let send = |method: &'static str, params| target.send(&page, method, params);
    let metrics = send("Page.getLayoutMetrics", json!({})).await?;
    let width = metrics["cssVisualViewport"]["clientWidth"]
        .as_u64()
        .filter(|value| *value > 0 && *value <= 8192)
        .ok_or("瀏覽器未回報畫面寬度。")?;
    let height = metrics["cssVisualViewport"]["clientHeight"]
        .as_u64()
        .filter(|value| *value > 0 && *value <= 8192)
        .ok_or("瀏覽器未回報畫面高度。")?;
    match action {
        "navigate" => {
            let url = http_url(&args)?;
            send("Page.navigate", json!({"url":url})).await?;
        }
        "foreground" => {
            send("Page.bringToFront", json!({})).await?;
        }
        "reload" => {
            send("Page.reload", json!({})).await?;
        }
        "back" | "forward" => {
            let history = send("Page.getNavigationHistory", json!({})).await?;
            let index = history["currentIndex"].as_i64().unwrap_or(0)
                + if action == "back" { -1 } else { 1 };
            let entry = history["entries"]
                .as_array()
                .and_then(|entries| {
                    usize::try_from(index)
                        .ok()
                        .and_then(|index| entries.get(index))
                })
                .ok_or("沒有可切換的瀏覽紀錄。")?;
            send(
                "Page.navigateToHistoryEntry",
                json!({"entryId":entry["id"]}),
            )
            .await?;
        }
        "click" | "move" | "drag" | "key" => {
            let (method, events) = if action == "key" {
                ("Input.dispatchKeyEvent", input::keys(&args)?)
            } else {
                (
                    "Input.dispatchMouseEvent",
                    input::mouse(action, &args, width, height)?,
                )
            };
            let mut failure = None;
            for event in events {
                if failure.is_some()
                    && !matches!(event["type"].as_str(), Some("keyUp" | "mouseReleased"))
                {
                    continue;
                }
                if let Err(error) = send(method, event).await {
                    failure.get_or_insert(error);
                }
            }
            if let Some(error) = failure {
                return Err(error);
            }
        }
        "type" => {
            let text = args["text"]
                .as_str()
                .filter(|text| text.len() <= 16000)
                .ok_or("輸入文字超過限制。")?;
            send("Input.insertText", json!({"text":text})).await?;
        }
        "scroll" => {
            let delta = args["delta"]
                .as_f64()
                .filter(|delta| delta.is_finite() && delta.abs() <= 2400.0)
                .ok_or("捲動量超過限制。")?;
            let delta_x = if args["deltaX"].is_null() {
                0.0
            } else {
                args["deltaX"]
                    .as_f64()
                    .filter(|delta| delta.is_finite() && delta.abs() <= 2400.0)
                    .ok_or("捲動量超過限制。")?
            };
            let (x, y) = if args["x"].is_null() && args["y"].is_null() {
                (width as f64 / 2.0, height as f64 / 2.0)
            } else {
                (
                    coordinate(&args, "x", width)?,
                    coordinate(&args, "y", height)?,
                )
            };
            send(
                "Input.dispatchMouseEvent",
                json!({"type":"mouseWheel","modifiers":input::pointer_modifiers(&args),"x":x,"y":y,"deltaX":delta_x,"deltaY":delta}),
            )
            .await?;
        }
        "snapshot" => {
            return send(
                "Runtime.evaluate",
                json!({"expression":include_str!("browser/snapshot.js"),"returnByValue":true}),
            )
            .await;
        }
        "screenshot" | "new_tab" | "activate_tab" | "close_tab" | "open" => {}
        _ => return Err("未知的瀏覽器操作。".into()),
    }
    if args["inputOnly"] == true {
        return Ok(Value::Null);
    }
    // Navigation may detach the page briefly after an acknowledged action.
    // Retry only the read; never repeat a click, key, text input or navigation.
    let mut image = Value::Null;
    let mut current = page.clone();
    for _ in 0..20 {
        current = selected_page(&target.pages(true).await?, page["id"].as_str())?;
        match target
            .send(
                &current,
                "Page.captureScreenshot",
                json!({"format":"jpeg","quality":70,"captureBeyondViewport":false}),
            )
            .await
        {
            Ok(value) => {
                image = value["data"].clone();
                break;
            }
            Err(error) if error.contains("Not attached to an active page") => {
                tokio::time::sleep(Duration::from_millis(50)).await;
            }
            Err(error) => return Err(error),
        }
    }
    let notice = image
        .is_null()
        .then_some("操作已送出，瀏覽器畫面尚未就緒；請重新擷取，不要重複執行剛才的操作。");
    let tabs: Vec<Value> = target
        .pages(true)
        .await?
        .into_iter()
        .map(|tab| json!({"id":tab["id"],"url":tab["url"],"title":tab["title"]}))
        .collect();
    Ok(
        json!({"image":image,"url":current["url"],"title":current["title"],"tabId":current["id"],"tabs":tabs,"width":width,"height":height,"notice":notice}),
    )
}

#[cfg(test)]
async fn fixture_server() -> (u16, tokio::task::JoinHandle<()>) {
    use tokio::io::{AsyncReadExt, AsyncWriteExt};
    let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
    let port = listener.local_addr().unwrap().port();
    let server = tokio::spawn(async move {
        loop {
            let (mut stream, _) = listener.accept().await.unwrap();
            tokio::spawn(async move {
                let mut data = [0; 4096];
                let _ = stream.read(&mut data).await;
                let body = "<title>Scoped browser fixture</title><input autofocus aria-label='test input'><button onclick='this.textContent=\"clicked\"'>Click</button>";
                let _ = stream.write_all(format!("HTTP/1.1 200 OK\r\nContent-Type: text/html\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",body.len()).as_bytes()).await;
            });
        }
    });
    (port, server)
}

#[cfg(test)]
async fn verify_inputs(target: Target<'_>, tab: &str) -> Result<(), String> {
    let page = selected_page(&target.pages(false).await?, Some(tab))?;
    let setup = r#"document.body.replaceChildren();
            document.body.style.height='3000px';
            const field = document.createElement('input');
            field.style.cssText='position:fixed;left:0;top:0;width:200px;height:60px';
            field.onkeyup = event => { if (event.code === 'KeyB') field.dataset.key = event.key; };
            field.ondblclick = () => field.dataset.double = 'yes';
            field.onmousemove = event => { if (event.buttons === 1 && event.shiftKey) field.dataset.drag = 'yes'; };
            field.onkeydown = event => { document.title = event.key; if (event.ctrlKey && event.code === 'KeyA') field.dataset.chord = 'yes'; };
            document.body.append(field,document.createElement('canvas'));"#;
    target
        .send(&page, "Runtime.evaluate", json!({"expression":setup}))
        .await?;
    browser_action(
        target,
        "drag",
        json!({"x":8,"y":20,"toX":90,"toY":20,"shift":true,"inputOnly":true}),
    )
    .await?;
    let dom = browser_action(target, "snapshot", json!({})).await?;
    assert!(
        dom["result"]["value"].as_str().unwrap().contains("CANVAS")
            && dom["result"]["value"].as_str().unwrap().contains("INPUT"),
        "{dom}"
    );
    browser_action(
        target,
        "click",
        json!({"x":50,"y":30,"count":2,"inputOnly":true}),
    )
    .await?;
    browser_action(
        target,
        "type",
        json!({"text":"forwarded-input","inputOnly":true}),
    )
    .await?;
    browser_action(
        target,
        "key",
        json!({"key":"a","ctrl":true,"inputOnly":true}),
    )
    .await?;
    browser_action(target, "key", json!({"key":"End","inputOnly":true})).await?;
    browser_action(target, "key", json!({"key":"b","inputOnly":true})).await?;
    browser_action(target, "key", json!({"key":"?","inputOnly":true})).await?;
    browser_action(target, "key", json!({"key":"Enter","inputOnly":true})).await?;
    browser_action(target, "scroll", json!({"delta":360,"inputOnly":true})).await?;
    let mut state = serde_json::Value::Null;
    for _ in 0..20 {
        let expression = "[document.activeElement.tagName, document.querySelector('input').value,document.title,scrollY,field.dataset.key,field.dataset.double,field.dataset.drag,field.dataset.chord]";
        let response = target
            .send(
                &page,
                "Runtime.evaluate",
                json!({"expression":expression,"returnByValue":true}),
            )
            .await?;
        state = response["result"]["value"].clone();
        if state[3].as_f64().unwrap_or_default() > 0.0 {
            break;
        }
        tokio::time::sleep(std::time::Duration::from_millis(100)).await;
    }
    assert_eq!(state[0], "INPUT", "{state}");
    assert_eq!(state[1], "forwarded-inputb?", "{state}");
    assert_eq!(state[4], "b", "{state}");
    assert_eq!(state[5], "yes", "{state}");
    assert_eq!(state[6], "yes", "{state}");
    assert_eq!(state[7], "yes", "{state}");
    assert_eq!(state[2], "Enter", "{state}");
    assert!(state[3].as_f64().unwrap() > 0.0, "{state}");
    let frame = browser_action(target, "screenshot", json!({})).await?;
    assert_eq!(frame["tabId"], tab);
    verify_canvas(target, &page, tab).await
}

#[cfg(test)]
async fn verify_canvas(target: Target<'_>, page: &Value, tab: &str) -> Result<(), String> {
    use base64::Engine;
    use zune_jpeg::zune_core::{colorspace::ColorSpace, options::DecoderOptions};

    let probe = r#"(() => {
        const surface = document.querySelector('canvas');
        surface.tabIndex = 0;
        surface.style.cssText = 'position:fixed;left:-100px;top:0;width:300px;height:100px;z-index:10';
        surface.focus();
        const overlay = document.createElement('div');
        overlay.style.cssText = 'position:fixed;left:0;top:0;width:200px;height:100px;z-index:11';
        document.body.append(overlay);
    })()"#;
    target
        .send(page, "Runtime.evaluate", json!({"expression":probe}))
        .await?;
    for covered in [true, false] {
        if !covered {
            target
                .send(
                    page,
                    "Runtime.evaluate",
                    json!({"expression":"document.body.lastElementChild.remove()"}),
                )
                .await?;
        }
        let snapshot = browser_action(target, "snapshot", json!({"tabId":tab})).await?;
        let data: Value =
            serde_json::from_str(snapshot["result"]["value"].as_str().unwrap()).unwrap();
        let surface = &data["surfaces"][0];
        assert_eq!(surface["active"], true);
        assert_eq!(surface["viewportCenter"], json!({"x":100,"y":50}));
        assert_eq!(surface["centerHit"], !covered);
    }
    let setup = r#"(() => {
        const surface = document.querySelector('canvas');
        surface.tabIndex = 0;
        surface.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;z-index:10';
        const context = surface.getContext('2d');
        const paint = color => {
            context.fillStyle = color;
            context.fillRect(0, 0, surface.width, surface.height);
        };
        paint('black');
        surface.onmousemove = event => {
            if (event.isTrusted && event.buttons === 1 && event.shiftKey && event.clientX === 100) {
                surface.dataset.dragged = 'yes';
            }
        };
        surface.onmouseup = event => {
            if (event.isTrusted && !event.buttons && surface.dataset.dragged) surface.dataset.released = 'yes';
        };
        surface.onkeydown = event => {
            if (event.isTrusted && event.ctrlKey && event.code === 'ArrowRight') surface.dataset.chord = 'yes';
        };
        surface.onkeyup = event => {
            if (event.isTrusted && event.key === 'Control' && !event.ctrlKey &&
                surface.dataset.released && surface.dataset.chord) paint('white');
        };
    })()"#;
    target
        .send(page, "Runtime.evaluate", json!({"expression":setup}))
        .await?;
    for bright in [false, true] {
        if bright {
            browser_action(
                target,
                "drag",
                json!({"tabId":tab,"inputOnly":true,"x":20,"y":20,"toX":100,"toY":40,"shift":true}),
            )
            .await?;
            browser_action(
                target,
                "key",
                json!({"tabId":tab,"inputOnly":true,"key":"ArrowRight","ctrl":true}),
            )
            .await?;
        }
        let frame = browser_action(target, "screenshot", json!({"tabId":tab})).await?;
        assert_eq!(frame["tabId"], tab);
        let bytes = base64::engine::general_purpose::STANDARD
            .decode(frame["image"].as_str().unwrap())
            .unwrap();
        let options = DecoderOptions::default().jpeg_set_out_colorspace(ColorSpace::Luma);
        let pixels = zune_jpeg::JpegDecoder::new_with_options(std::io::Cursor::new(bytes), options)
            .decode()
            .unwrap();
        let matching = pixels
            .iter()
            .filter(|&&pixel| if bright { pixel > 240 } else { pixel < 15 })
            .count();
        assert!(
            matching > pixels.len() * 9 / 10,
            "bright={bright}, matching={matching}/{}",
            pixels.len()
        );
    }
    target
        .send(
            page,
            "Runtime.evaluate",
            json!({"expression":"document.querySelector('canvas').remove(); field.focus()"}),
        )
        .await?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[tokio::test]
    async fn independent_browser_slots_reject_stale_requests_after_close() {
        let a = "test-browser-slot-a";
        let b = "test-browser-slot-b";
        let first = reserve(a).await.unwrap();
        let held = lock_slot(a, &first).await.unwrap();
        assert!(Arc::ptr_eq(&first, &reserve(a).await.unwrap()));
        assert!(first.try_lock().is_err());
        tokio::time::timeout(Duration::from_secs(2), async {
            let second = reserve(b).await.unwrap();
            drop(lock_slot(b, &second).await.unwrap());
            close(b).await;
        })
        .await
        .unwrap();
        drop(held);
        close(a).await;
        let replacement = reserve(a).await.unwrap();
        assert!(lock_slot(a, &first).await.is_err());
        assert!(lock_slot(a, &replacement).await.is_ok());
        close(a).await;
    }

    #[test]
    fn retry_only_once_on_startup_timeout() {
        let mut attempts = [Ok(None), Ok(Some(42))].into_iter();
        assert_eq!(retry_startup_timeout(|| attempts.next().unwrap()), Ok(42));
        let mut attempts = [Ok(None), Ok(None)].into_iter();
        assert!(retry_startup_timeout::<u16>(|| attempts.next().unwrap()).is_err());
        let mut attempts = [Err("spawn failed".to_owned())].into_iter();
        assert_eq!(
            retry_startup_timeout::<u16>(|| attempts.next().unwrap()),
            Err("spawn failed".to_owned())
        );
    }

    #[tokio::test]
    async fn preview_input_requires_tab_and_supported_action() {
        let id = "test-browser-invalid-preview-input";
        for (kind, args) in [
            ("type", json!({"inputOnly":true,"text":"test"})),
            ("navigate", json!({"inputOnly":true,"tabId":"A"})),
        ] {
            assert_eq!(
                action(id, kind, args).await.unwrap_err(),
                "瀏覽器輸入必須指定分頁及有效操作。"
            );
        }
        assert!(!registry().lock().await.contains_key(id));
    }

    #[tokio::test]
    async fn preview_input_does_not_start_closed_browser() {
        let id = "test-browser-input-without-session";
        assert!(action(
            id,
            "type",
            json!({"inputOnly":true,"tabId":"A","text":"test"})
        )
        .await
        .is_err());
        assert!(!registry().lock().await.contains_key(id));
    }

    #[tokio::test]
    #[ignore = "Requires local Chrome; uses only a synthetic loopback page"]
    async fn embedded_browser_navigates_types_and_shares_its_actual_frame() {
        crate::install_rustls_crypto_provider();
        let (port, server) = fixture_server().await;
        let id = "test-browser-scoped";
        let operation = async {
            let discovery = endpoint(id).await?;
            assert!(!registry().lock().await.contains_key(id));
            let version: Value = reqwest::Client::builder()
                .no_proxy()
                .timeout(DISCOVERY_TIMEOUT)
                .build()
                .unwrap()
                .get(format!("{discovery}/json/version/"))
                .send()
                .await
                .map_err(|e| e.to_string())?
                .json()
                .await
                .map_err(|e| e.to_string())?;
            if !version["webSocketDebuggerUrl"]
                .as_str()
                .unwrap_or("")
                .starts_with("ws://127.0.0.1:")
            {
                let slot = reserve(id).await?;
                let mut browser = lock_slot(id, &slot).await?;
                ensure(&mut browser).await?;
                return Err(format!("Unexpected browser discovery response: {version}"));
            }
            action(
                id,
                "navigate",
                json!({"url":format!("http://127.0.0.1:{port}")}),
            )
            .await?;
            let mut ready = false;
            for _ in 0..20 {
                let result = action(id, "snapshot", json!({})).await?;
                if result["result"]["value"]
                    .as_str()
                    .unwrap_or("")
                    .contains("test input")
                {
                    ready = true;
                    break;
                }
                tokio::time::sleep(Duration::from_millis(50)).await;
            }
            assert!(ready);
            let frame = action(id, "type", json!({"text":"native browser input"})).await?;
            assert!((1200..=1280).contains(&frame["width"].as_u64().unwrap()));
            assert!(frame["height"].as_u64().unwrap() >= 500);
            assert!(frame["image"].as_str().unwrap().starts_with("/9j/"));
            assert!(action(id, "navigate", json!({"url":"file:///etc/passwd"}))
                .await
                .is_err());
            assert!(action(id, "click", json!({"x":2000,"y":0})).await.is_err());
            assert!(action(
                id,
                "scroll",
                json!({"tabId":frame["tabId"],"inputOnly":true,"x":5,"y":5,"delta":50,"deltaX":10})
            )
            .await?
            .is_null());
            assert!(action(
                id,
                "scroll",
                json!({"tabId":frame["tabId"],"inputOnly":true,"x":5000,"y":5,"delta":50})
            )
            .await
            .is_err());
            assert_eq!(frame["tabs"].as_array().unwrap().len(), 1);
            let new_tab = action(id, "new_tab", json!({})).await?;
            assert_ne!(frame["tabId"], new_tab["tabId"]);
            assert_eq!(new_tab["tabs"].as_array().unwrap().len(), 2);
            let switched = action(id, "activate_tab", json!({"tabId": frame["tabId"]})).await?;
            assert_eq!(switched["tabId"], frame["tabId"]);
            assert_eq!(preview(id).await?["tabId"], frame["tabId"]);
            let closed = action(id, "close_tab", json!({"tabId": new_tab["tabId"]})).await?;
            assert_eq!(closed["tabId"], frame["tabId"]);
            assert_eq!(closed["tabs"].as_array().unwrap().len(), 1);
            assert!(
                action(id, "click", json!({"tabId":new_tab["tabId"],"x":1,"y":1}))
                    .await
                    .is_err()
            );
            let slot = existing(id).await.unwrap();
            let guard = lock_slot(id, &slot).await?;
            let browser = guard.as_ref().unwrap();
            let page = selected_page(&targets(browser.port).await?, frame["tabId"].as_str())?;
            let value = cdp(
                browser.port,
                &page,
                "Runtime.evaluate",
                json!({"expression":"document.querySelector('input').value","returnByValue":true}),
            )
            .await?;
            assert_eq!(value["result"]["value"], "native browser input");
            verify_inputs(
                Target::Embedded(browser.port),
                frame["tabId"].as_str().unwrap(),
            )
            .await
        }
        .await;
        close(id).await;
        server.abort();
        operation.unwrap();
    }
}
