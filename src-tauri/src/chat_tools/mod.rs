//! Conversation-scoped native tools. MCP stdio proxies to an ephemeral loopback
//! listener with a random capability path. No listener accepts browser Origins.
pub mod browser;
pub mod computer;
pub mod images;
#[cfg(windows)]
pub(crate) mod sandbox;
use serde_json::{json, Value};
use std::{
    collections::HashMap,
    path::PathBuf,
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc, OnceLock,
    },
    time::Duration,
};
use tokio::{
    io::{AsyncBufReadExt, AsyncReadExt, AsyncWriteExt, BufReader},
    net::{TcpListener, TcpStream},
    sync::{Mutex, Semaphore},
};
const EXTERNAL_ENV: &str = "LATTICETERM_BROWSER_URL";
const EXTERNAL_PREFIX: &str = "external:";
const ENV: &str = "LATTICETERM_CHAT_TOOLS_URL";
static DATA_ROOT: OnceLock<PathBuf> = OnceLock::new();
pub fn set_data_root(path: PathBuf) {
    let _ = DATA_ROOT.set(path);
}
const MAX_REQUEST: usize = 64 * 1024;
// A cold Windows Sandbox can take several minutes before the guest logs on.
const TOOL_TIMEOUT_SECS: u64 = if cfg!(windows) { 420 } else { 190 };
struct Endpoint {
    url: String,
    directory: PathBuf,
    browser: tokio::sync::watch::Sender<bool>,
    active: Arc<AtomicBool>,
    ready: Arc<AtomicBool>,
    task: tokio::task::AbortHandle,
}
static ENDPOINTS: OnceLock<Mutex<HashMap<String, Endpoint>>> = OnceLock::new();
fn endpoints() -> &'static Mutex<HashMap<String, Endpoint>> {
    ENDPOINTS.get_or_init(Mutex::default)
}
pub(crate) fn checked_id(id: &str) -> Result<(), String> {
    if !id.is_empty()
        && id.len() <= 256
        && id
            .bytes()
            .all(|c| c.is_ascii_alphanumeric() || c == b'-' || c == b'_')
    {
        Ok(())
    } else {
        Err("對話識別碼無效。".into())
    }
}
pub async fn ensure(id: &str, directory: PathBuf, browser_enabled: bool) -> Result<String, String> {
    checked_id(id)?;
    listen(id, directory, browser_enabled, false).await
}

pub(crate) async fn external_config(id: &str) -> Result<String, String> {
    checked_id(id)?;
    let executable = std::env::current_exe().map_err(|error| error.to_string())?;
    let executable = executable.to_str().ok_or("無法取得執行檔路徑。")?;
    let key = format!("{EXTERNAL_PREFIX}{id}");
    let url = listen(&key, PathBuf::new(), true, true).await?;
    Ok(json!({"mcpServers":{"latticeterm_browser":{
        "command":executable,"args":["--mcp-browser"],"env":{(EXTERNAL_ENV):url}
    }}})
    .to_string())
}

pub(crate) async fn external_active(id: &str) -> bool {
    endpoints()
        .lock()
        .await
        .contains_key(&format!("{EXTERNAL_PREFIX}{id}"))
}

pub(crate) async fn revoke_external(id: &str) {
    if let Some(endpoint) = endpoints()
        .lock()
        .await
        .remove(&format!("{EXTERNAL_PREFIX}{id}"))
    {
        endpoint.active.store(false, Ordering::SeqCst);
        endpoint.task.abort();
    }
}

async fn listen(
    id: &str,
    directory: PathBuf,
    browser_enabled: bool,
    external: bool,
) -> Result<String, String> {
    let mut endpoints = endpoints().lock().await;
    if let Some(endpoint) = endpoints.get(id) {
        if !external && endpoint.directory == directory {
            update_browser(&endpoint.browser, browser_enabled);
            return Ok(endpoint.url.clone());
        }
    }
    if let Some(old) = endpoints.remove(id) {
        old.active.store(false, Ordering::SeqCst);
        old.task.abort();
    }
    if endpoints.len() >= 32 {
        return Err("對話工具連線已達上限。".into());
    }
    let listener = TcpListener::bind("127.0.0.1:0")
        .await
        .map_err(|e| e.to_string())?;
    let mut random = [0u8; 32];
    getrandom::fill(&mut random).map_err(|e| e.to_string())?;
    let token: String = random.iter().map(|byte| format!("{byte:02x}")).collect();
    let url = format!(
        "http://127.0.0.1:{}/{}",
        listener.local_addr().map_err(|e| e.to_string())?.port(),
        token
    );
    let thread = id.to_string();
    let capability = token.clone();
    let browser = tokio::sync::watch::channel(browser_enabled).0;
    let active = Arc::new(AtomicBool::new(true));
    let ready = Arc::new(AtomicBool::new(false));
    let browser_state = browser.clone();
    let active_state = active.clone();
    let task = tokio::spawn(async move {
        let slots = Arc::new(Semaphore::new(4));
        let mut requests = tokio::task::JoinSet::new();
        let expiry = tokio::time::sleep(Duration::from_secs(1800));
        tokio::pin!(expiry);
        loop {
            let accepted = tokio::select! {
                biased;
                _ = &mut expiry, if external => {
                    expire_external(&thread, &capability).await;
                    break;
                }
                _ = requests.join_next(), if !requests.is_empty() => continue,
                result = listener.accept() => result,
            };
            let Ok((stream, address)) = accepted else {
                break;
            };
            if !address.ip().is_loopback() {
                continue;
            }
            let Ok(permit) = slots.clone().try_acquire_owned() else {
                continue;
            };
            let id = thread.clone();
            let token = capability.clone();
            let browser = browser_state.clone();
            let active = active_state.clone();
            requests.spawn(async move {
                let _permit = permit;
                let _ = tokio::time::timeout(
                    Duration::from_secs(TOOL_TIMEOUT_SECS + 5),
                    connection(stream, &id, &browser, &active, &token),
                )
                .await;
            });
        }
    });
    endpoints.insert(
        id.into(),
        Endpoint {
            url: url.clone(),
            directory,
            browser,
            active,
            ready,
            task: task.abort_handle(),
        },
    );
    Ok(url)
}
async fn expire_external(key: &str, token: &str) {
    let mut entries = endpoints().lock().await;
    if entries
        .get(key)
        .is_some_and(|entry| entry.url.ends_with(token))
    {
        entries.remove(key);
    }
}

pub async fn close(id: &str) {
    revoke_external(id).await;
    if let Some(endpoint) = endpoints().lock().await.remove(id) {
        endpoint.active.store(false, Ordering::SeqCst);
        endpoint.task.abort();
    }
    let _ = computer::enable(id, false).await;
    let _ = images::configure(id, None).await;
    browser::close(id).await;
    browser::history::clear(id);
}
pub async fn close_all() {
    computer::shutdown().await;
    for (_, endpoint) in endpoints().lock().await.drain() {
        endpoint.active.store(false, Ordering::SeqCst);
        endpoint.task.abort();
    }
    browser::close_all().await;
}
async fn connection(
    stream: TcpStream,
    id: &str,
    browser_enabled: &tokio::sync::watch::Sender<bool>,
    active: &AtomicBool,
    token: &str,
) -> Result<(), String> {
    let mut reader = BufReader::new(stream);
    let mut head = String::new();
    loop {
        let mut line = String::new();
        let size = tokio::time::timeout(
            Duration::from_secs(3),
            (&mut reader).take(8193).read_line(&mut line),
        )
        .await
        .map_err(|_| "timeout")?
        .map_err(|e| e.to_string())?;
        if size == 0 || head.len() + size > 8192 {
            return Err("header limit".into());
        }
        head.push_str(&line);
        if line == "\r\n" {
            break;
        }
    }
    if !head.starts_with(&format!("POST /{token} HTTP/1.1\r\n"))
        || head.lines().any(|line| {
            line.to_ascii_lowercase().starts_with("origin:")
                || line.to_ascii_lowercase().starts_with("transfer-encoding:")
        })
    {
        return Err("unauthorized".into());
    }
    let lengths: Vec<usize> = head
        .lines()
        .filter_map(|line| {
            line.split_once(':')
                .filter(|(name, _)| name.eq_ignore_ascii_case("content-length"))
                .and_then(|(_, value)| value.trim().parse().ok())
        })
        .collect();
    if lengths.len() != 1 || lengths[0] > MAX_REQUEST {
        return Err("request limit".into());
    }
    let mut bytes = vec![0; lengths[0]];
    tokio::time::timeout(Duration::from_secs(3), reader.read_exact(&mut bytes))
        .await
        .map_err(|_| "timeout")?
        .map_err(|e| e.to_string())?;
    let request: Value = serde_json::from_slice(&bytes).map_err(|e| e.to_string())?;
    // Recheck that a replaced listener did not retain access via a queued connection.
    if !endpoints()
        .lock()
        .await
        .get(id)
        .is_some_and(|endpoint| endpoint.url.ends_with(token))
    {
        return Err("revoked".into());
    }
    if !active.load(Ordering::SeqCst) {
        return Err("Tool access was revoked.".into());
    }
    let discovery = request["method"] == "tools/list";
    let result = dispatch(id, browser_enabled, request).await;
    if discovery && result.is_ok() {
        if let Some(endpoint) = endpoints().lock().await.get(id) {
            if endpoint.active.load(Ordering::SeqCst) && endpoint.url.ends_with(token) {
                endpoint.ready.store(true, Ordering::SeqCst);
            }
        }
    }
    let value = match result {
        Ok(value) => json!({"result":value}),
        Err(error) => json!({"error":error}),
    };
    let body = value.to_string();
    let mut stream = reader.into_inner();
    stream.write_all(format!("HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}", body.len()).as_bytes()).await.map_err(|e| e.to_string())?;
    Ok(())
}
fn tool(name: &str, description: &str, properties: Value, required: &[&str]) -> Value {
    json!({"name":name,"description":description,"inputSchema":{"type":"object","properties":properties,"required":required,"additionalProperties":false}})
}
async fn dispatch(
    id: &str,
    browser_enabled: &tokio::sync::watch::Sender<bool>,
    request: Value,
) -> Result<Value, String> {
    let external = id.strip_prefix(EXTERNAL_PREFIX);
    let id = external.unwrap_or(id);
    if request["method"] == "tools/list" {
        let mut tools = Vec::new();
        let (targets_description, modes) = if external.is_some() {
            (
                "List the embedded browser and shared local or remote tabs.",
                json!(["embedded", "local", "remote"]),
            )
        } else {
            ("Check this first for an existing Chrome, Edge or WebRDP tab. Only shared tabs are listed. Use browser_select for the requested tab, then browser_screenshot and browser input, not computer tools.", json!(["embedded", "local", "remote", "sandbox"]))
        };
        {
            for (name, description, mut properties, required) in [
                (
                    "browser_targets", targets_description, json!({}), vec![],
                ),
                (
                    "browser_select", "Switch to a user-authorized mode. Use tabId from browser_targets for shared tabs; required when multiple tabs match. Read the new screen before input. Never change mode unless requested.",json!({"mode":{"type":"string","enum":modes},"tabId":{"type":"string"}}),vec!["mode"],
                ),
                (
                    "browser_navigate",
                    "Navigate the selected browser (HTTP/HTTPS only).",
                    json!({"url":{"type":"string"}}),
                    vec!["url"],
                ),
                (
                    "browser_screenshot",
                    "Capture the selected browser viewport.",
                    json!({}),
                    vec![],
                ),
                (
                    "browser_snapshot",
                    "Read text, focus and viewport CSS coordinates. For authorized remote desktop tabs (WebRDP or Chrome Remote Desktop), compare surfaces with a screenshot before input. active identifies the focused element; centerHit tests only the clipped box center, not session health. Verify results by screenshot; never blindly retry input.",
                    json!({}),
                    vec![],
                ),
                (
                    "browser_click",
                    "Click viewport coordinates. Use count 2 for double click.",
                    json!({"x":{"type":"number"},"y":{"type":"number"},"button":{"type":"string","enum":["left","right","middle"]},"count":{"type":"integer","enum":[1,2]}}),
                    vec!["x", "y"],
                ),
                (
                    "browser_move",
                    "Hover at viewport coordinates.",
                    json!({"x":{"type":"number"},"y":{"type":"number"}}),
                    vec!["x", "y"],
                ),
                (
                    "browser_drag",
                    "Drag from x,y to toX,toY within the viewport and release.",
                    json!({"x":{"type":"number"},"y":{"type":"number"},"button":{"type":"string","enum":["left","right","middle"]},"toX":{"type":"number"},"toY":{"type":"number"}}),
                    vec!["x", "y", "toX", "toY"],
                ),
                (
                    "browser_type",
                    "Insert text into the focused browser field.",
                    json!({"text":{"type":"string"}}),
                    vec!["text"],
                ),
                (
                    "browser_key",
                    "Press a printable ASCII character (US layout), F1-F12, Space, Enter, Tab, Escape, Backspace, Insert, Delete, Home, End, PageUp, PageDown or Arrow key. Use for canvases instead of browser_type. Optional ctrl, alt, shift.",
                    json!({"key":{"type":"string"},"ctrl":{"type":"boolean"},"alt":{"type":"boolean"},"shift":{"type":"boolean"}}),
                    vec!["key"],
                ),
                (
                    "browser_scroll",
                    "Scroll up to 2400 pixels per axis, optionally at x,y. Use delta 0 for horizontal only.",
                    json!({"delta":{"type":"number"},"deltaX":{"type":"number"},"x":{"type":"number"},"y":{"type":"number"}}),
                    vec!["delta"],
                ),
            ] {
                if matches!(name, "browser_click" | "browser_drag" | "browser_move" | "browser_scroll") {
                    for modifier in ["ctrl", "alt", "shift"] {
                        properties[modifier] = json!({"type":"boolean"});
                    }
                }
                tools.push(tool(name, description, properties, &required));
            }
        }
        if external.is_some() {
            return Ok(json!({"tools":tools}));
        }
        #[cfg(desktop)]
        for (name,description) in [
            ("browser_upload","Ask the user to pick a file for an empty file input. The site may upload immediately. Only on explicit request. Use mode from browser_targets, tabId from browser_screenshot, and zero-based elements index from browser_snapshot. Never pass a path or retry automatically."),
            ("browser_download","Ask the user to save a same-origin HTTP(S) anchor to a new file. No redirects. Only on explicit request. Use mode from browser_targets, tabId from browser_screenshot and zero-based elements index from browser_snapshot. Never pass a path or retry automatically.")
        ] {
            tools.push(tool(name,description,json!({"mode":{"type":"string","enum":modes},"tabId":{"type":"string"},"index":{"type":"integer","minimum":0,"maximum":199}}), &["mode","tabId","index"]));
        }
        // Advertise stable tool names; permissions are checked again per call.
        tools.push(tool("computer_screenshot", if cfg!(windows) { "Capture the isolated Windows Sandbox desktop. For existing Chrome, Edge or WebRDP tabs use browser_targets instead. A sandbox screenshot says nothing about host sign-in or connections." } else { "Capture the primary desktop only after the user enabled computer control in this conversation." }, json!({}), &[]));
        for (name, properties, required) in [
            (
                "computer_click",
                json!({"x":{"type":"integer"},"y":{"type":"integer"},"fingerprint":{"type":"string"}}),
                vec!["x", "y", "fingerprint"],
            ),
            (
                "computer_type",
                json!({"text":{"type":"string"},"fingerprint":{"type":"string"}}),
                vec!["text", "fingerprint"],
            ),
            (
                "computer_key",
                json!({"key":{"type":"string"},"fingerprint":{"type":"string"}}),
                vec!["key", "fingerprint"],
            ),
            (
                "computer_scroll",
                json!({"units":{"type":"integer"},"fingerprint":{"type":"string"}}),
                vec!["units", "fingerprint"],
            ),
        ] {
            tools.push(tool(name, "Act only on the desktop returned by computer_screenshot. Requires access and a fresh, unchanged screenshot fingerprint. Every input consumes the receipt.", properties, &required));
        }
        tools.push(tool("generate_image", "Generate one image using the image service explicitly selected by the user in this conversation. This can incur the service's charges; only call when the user requests image generation. No source can be selected by the tool itself.", json!({"prompt":{"type":"string"}}), &["prompt"]));
        return Ok(json!({"tools":tools}));
    }
    if request["method"] != "tools/call" {
        return Err("Unsupported method".into());
    }
    let name = request["params"]["name"].as_str().ok_or("Missing tool")?;
    let mut args = request["params"]
        .get("arguments")
        .cloned()
        .unwrap_or(json!({}));
    if external.is_some() {
        if !matches!(
            name,
            "browser_targets"
                | "browser_select"
                | "browser_navigate"
                | "browser_screenshot"
                | "browser_snapshot"
                | "browser_click"
                | "browser_move"
                | "browser_drag"
                | "browser_type"
                | "browser_key"
                | "browser_scroll"
        ) || !args.is_object()
        {
            return Err("External access is limited to browser tools.".into());
        }
        if name == "browser_select" {
            if !matches!(args["mode"].as_str(), Some("embedded" | "local" | "remote")) {
                return Err("Unsupported external browser mode.".into());
            }
        } else if name != "browser_targets" {
            let target = browser::routes::status(id).await;
            if !matches!(
                target["active"].as_str(),
                Some("embedded" | "local" | "remote")
            ) {
                return Err("Select an authorized browser tab first.".into());
            }
            if (args["mode"].is_string() && args["mode"] != target["active"])
                || (args["tabId"].is_string() && args["tabId"] != target["tabId"])
            {
                return Err("Browser target changed. Check browser_targets first.".into());
            }
            args["mode"] = target["active"].clone();
            args["tabId"] = target["tabId"].clone();
        }
    }
    let value = if let Some(action) = name.strip_prefix("browser_") {
        let permission = browser_enabled.subscribe();
        if !*permission.borrow() {
            return Err("這個對話未啟用瀏覽器工具。請在「對話工具 → LatticeTerm Browser」允許助理操作瀏覽器。既有分頁需另行分享，不要改用沙盒。".into());
        }
        let mut result = match action {
            #[cfg(desktop)]
            "upload" | "download" if external.is_none() => {
                let mut revoked = permission.clone();
                tokio::select! {
                    biased;
                    _=revoked.changed()=>Err("瀏覽器授權已變更。".into()),
                    result=browser::files::run(id,action,args,permission)=>result,
                }
            }
            "targets" => {
                let mut status = browser::routes::status(id).await;
                if !status["available"]
                    .as_array()
                    .is_some_and(|modes| modes.iter().any(|mode| mode == "local"))
                {
                    status["localHint"] = json!("尚未分享本機分頁。若要操作既有 Chrome、Edge 或 WebRDP，請使用者在此對話的 LatticeTerm Browser → 本機 選 Chrome 或 Edge。只有一個可用分頁時會自動連接；有多個時請點選目標分頁。然後重新查詢 browser_targets。不要從沙盒推斷登入狀態，也不需要另開 SSH。");
                }
                Ok(status)
            }
            "select" => browser::routes::select(id, &args).await,
            "navigate" | "screenshot" | "snapshot" | "click" | "move" | "drag" | "type" | "key"
            | "scroll" => browser::action(id, action, args).await,
            _ => return Err("Unknown browser tool".into()),
        };
        if external.is_some() && matches!(action, "targets" | "select") {
            if let Ok(status) = &mut result {
                if let Some(modes) = status["available"].as_array_mut() {
                    modes.retain(|mode| mode != "sandbox");
                }
                if status["active"] == "sandbox" {
                    status["active"] = Value::Null;
                    status["tabId"] = Value::Null;
                }
            }
        }
        browser::history::record(id, action, true, result.is_ok());
        result?
    } else if let Some(action) = name.strip_prefix("computer_") {
        computer::action(
            id,
            if action == "screenshot" {
                "capture"
            } else {
                action
            },
            args,
        )
        .await?
    } else if name == "generate_image" {
        {
            let data = DATA_ROOT.get().ok_or("圖片儲存位置尚未就緒。")?;
            let directory = crate::agent_chat::general_chat_directory(data, id)?;
            let mut result = images::generate(id, &directory, args).await?;
            if let Some(path) = result["path"].as_str() {
                if let Some(url) = crate::chat_images::preview(
                    &directory.to_string_lossy(),
                    Some(&directory),
                    path,
                )? {
                    if let Some((head, data)) = url.split_once(",") {
                        result["image"] = json!(data);
                        result["mimeType"] =
                            json!(head.trim_start_matches("data:").trim_end_matches(";base64"));
                    }
                }
            }
            result
        }
    } else {
        return Err("Unknown tool".into());
    };
    let mut content = vec![
        json!({"type":"text","text":value.as_object().map(|object| { let mut object = object.clone(); object.remove("image"); Value::Object(object).to_string() }).unwrap_or_else(|| value.to_string())}),
    ];
    if let Some(data) = value["image"].as_str() {
        content.push(json!({"type":"image","mimeType":value["mimeType"].as_str().unwrap_or("image/jpeg"),"data":data}));
    }
    Ok(json!({"content":content,"isError":false}))
}
pub fn run_cli(arguments: &[std::ffi::OsString]) -> Option<i32> {
    let (variable, name) = match arguments.first().and_then(|arg| arg.to_str()) {
        Some("--mcp-chat-tools") => (ENV, "latticeterm-chat-tools"),
        Some("--mcp-browser") => (EXTERNAL_ENV, "latticeterm-browser"),
        _ => return None,
    };
    crate::install_rustls_crypto_provider();
    Some(match tokio::runtime::Runtime::new() {
        Ok(runtime) => runtime.block_on(stdio(variable, name)),
        Err(_) => 1,
    })
}
async fn stdio(variable: &str, name: &str) -> i32 {
    let Ok(url) = std::env::var(variable) else {
        return 1;
    };
    let Ok(parsed) = reqwest::Url::parse(&url) else {
        return 1;
    };
    if parsed.scheme() != "http"
        || parsed.host_str() != Some("127.0.0.1")
        || parsed.port().is_none()
        || parsed.path().len() != 65
        || !parsed.path()[1..]
            .bytes()
            .all(|byte| byte.is_ascii_hexdigit())
        || parsed.query().is_some()
        || parsed.fragment().is_some()
        || !parsed.username().is_empty()
        || parsed.password().is_some()
    {
        return 1;
    }
    let Ok(client) = reqwest::Client::builder()
        .no_proxy()
        .redirect(reqwest::redirect::Policy::none())
        .timeout(Duration::from_secs(TOOL_TIMEOUT_SECS))
        .build()
    else {
        return 1;
    };
    let mut input = BufReader::new(tokio::io::stdin());
    let mut output = tokio::io::stdout();
    loop {
        let mut bytes = Vec::new();
        let size = match (&mut input)
            .take((MAX_REQUEST + 1) as u64)
            .read_until(b'\n', &mut bytes)
            .await
        {
            Ok(size) => size,
            Err(_) => return 1,
        };
        if size == 0 {
            return 0;
        }
        if size > MAX_REQUEST {
            return 1;
        }
        let Ok(request) = serde_json::from_slice::<Value>(&bytes) else {
            return 1;
        };
        let Some(id) = request.get("id") else {
            continue;
        };
        let result = match request["method"].as_str() {
            Some("initialize") => Ok(json!({"protocolVersion":request["params"]["protocolVersion"].as_str().filter(|version| matches!(*version, "2024-11-05" | "2025-03-26" | "2025-06-18" | "2025-11-25")).unwrap_or("2025-11-25"),"capabilities":{"tools":{}},"serverInfo":{"name":name,"version":env!("CARGO_PKG_VERSION")}})),
            Some("ping") => Ok(json!({})),
            Some("tools/list" | "tools/call") => match client.post(&url).json(&request).send().await { Ok(response) => match response.json::<Value>().await { Ok(value) if value.get("result").is_some() => Ok(value["result"].clone()), Ok(value) => Err(value["error"].as_str().unwrap_or("Tool request failed").to_string()), Err(_) => Err("Tool response unavailable".into()) }, Err(_) => Err("Tool connection unavailable; the outcome may be unknown. Inspect before retrying.".into()) },
            _ => Err("Unsupported method".into()),
        };
        let response = match result {
            Ok(result) => json!({"jsonrpc":"2.0","id":id,"result":result}),
            Err(error) => {
                json!({"jsonrpc":"2.0","id":id,"result":{"content":[{"type":"text","text":error}],"isError":true}})
            }
        };
        if output
            .write_all(format!("{response}\n").as_bytes())
            .await
            .is_err()
            || output.flush().await.is_err()
        {
            return 1;
        }
    }
}
pub fn environment() -> &'static str {
    ENV
}

/// Prepared asynchronously by the desktop before a foreground PTY is launched.
/// Only argv configuration and an environment capability are passed to the child.
pub(crate) struct SessionLaunchTools {
    pub id: String,
    pub url: String,
    pub arguments: Vec<String>,
}
pub(crate) async fn prepare_session(
    id: String,
    definition: &str,
    directory: PathBuf,
) -> Result<SessionLaunchTools, String> {
    let directory = directory.canonicalize().map_err(|e| e.to_string())?;
    let url = ensure(&id, directory, true).await?;
    // The built-in bridge has no Node/download prerequisite. Foreground CLIs
    // must not wait for an optional Playwright server during normal startup.
    let arguments = match definition {
        "codex" => crate::agent_chat::browser::codex_arguments(),
        "claude" => crate::agent_chat::browser::claude_arguments(None),
        _ => return Err("這個助理不支援對話工具。".into()),
    };
    Ok(SessionLaunchTools { id, url, arguments })
}
pub(crate) async fn registered(id: &str) -> bool {
    endpoints()
        .lock()
        .await
        .get(id)
        .is_some_and(|endpoint| endpoint.ready.load(Ordering::SeqCst))
}

fn update_browser(sender: &tokio::sync::watch::Sender<bool>, enabled: bool) {
    sender.send_if_modified(|current| std::mem::replace(current, enabled) != enabled);
}

pub(crate) async fn set_browser_enabled(id: &str, enabled: bool) -> Result<(), String> {
    checked_id(id)?;
    let guard = endpoints().lock().await;
    let endpoint = guard.get(id).ok_or("這個工作階段尚未載入助理工具。")?;
    update_browser(&endpoint.browser, enabled);
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn file_consent_expires_even_if_access_is_restored() {
        let (sender, permission) = tokio::sync::watch::channel(true);
        update_browser(&sender, true);
        assert!(!permission.has_changed().unwrap());
        update_browser(&sender, false);
        update_browser(&sender, true);
        assert!(permission.has_changed().unwrap());
    }
    #[tokio::test]
    async fn local_browser_guidance_respects_permissions() {
        let (enabled, _) = tokio::sync::watch::channel(false);
        let request = json!({"method":"tools/call","params":{"name":"browser_targets"}});
        let id = "local-guidance";
        let error = dispatch(id, &enabled, request.clone()).await.unwrap_err();
        assert!(error.contains("未啟用瀏覽器工具"));
        update_browser(&enabled, true);
        let result = dispatch(id, &enabled, request).await.unwrap();
        let status: Value =
            serde_json::from_str(result["content"][0]["text"].as_str().unwrap()).unwrap();
        assert_eq!(status["available"], json!(["embedded"]));
        let hint = status["localHint"].as_str().unwrap();
        assert!(hint.contains("自動連接"));
        assert!(hint.contains("點選目標分頁"));
        assert!(!hint.contains("分享此分頁"));
    }
    #[tokio::test]
    async fn external_browser_is_restricted_rotatable_and_independently_revocable() {
        crate::install_rustls_crypto_provider();
        let id = "test-external-browser";
        let native = ensure(id, PathBuf::new(), true).await.unwrap();
        let config: Value = serde_json::from_str(&external_config(id).await.unwrap()).unwrap();
        let server = &config["mcpServers"]["latticeterm_browser"];
        assert_eq!(server["args"], json!(["--mcp-browser"]));
        let url = server["env"][EXTERNAL_ENV].as_str().unwrap();
        assert_ne!(url, native);
        let client = reqwest::Client::builder()
            .no_proxy()
            .timeout(Duration::from_secs(3))
            .build()
            .unwrap();
        let post = |request: Value| client.post(url).json(&request).send();
        let list: Value = post(json!({"method":"tools/list"}))
            .await
            .unwrap()
            .json()
            .await
            .unwrap();
        let tools = list["result"]["tools"].as_array().unwrap();
        assert!(tools.iter().any(|tool| tool["name"] == "browser_snapshot"));
        assert!(tools.iter().any(|tool| tool["name"] == "browser_move"));
        assert!(tools.iter().any(|tool| tool["name"] == "browser_drag"));
        assert!(tools
            .iter()
            .all(|tool| tool["name"].as_str().unwrap().starts_with("browser_")));
        assert!(!list.to_string().contains("sandbox"));
        for name in ["browser_upload", "browser_download"] {
            assert!(!tools.iter().any(|tool| tool["name"] == name));
            let response: Value =
                post(json!({"method":"tools/call","params":{"name":name,"arguments":{}}}))
                    .await
                    .unwrap()
                    .json()
                    .await
                    .unwrap();
            assert_eq!(
                response["error"],
                "External access is limited to browser tools."
            );
        }
        for name in ["computer_screenshot", "generate_image", "browser_select"] {
            let result: Value = post(json!({"method":"tools/call","params":{"name":name,"arguments":{"mode":"sandbox"}}})).await.unwrap().json().await.unwrap();
            assert!(result["error"].is_string());
        }
        let status: Value =
            post(json!({"method":"tools/call","params":{"name":"browser_targets"}}))
                .await
                .unwrap()
                .json()
                .await
                .unwrap();
        assert_eq!(status["result"]["isError"], false);
        assert!(!registered(id).await);
        external_config(id).await.unwrap();
        expire_external(
            &format!("{EXTERNAL_PREFIX}{id}"),
            url.rsplit('/').next().unwrap(),
        )
        .await;
        assert!(external_active(id).await);
        assert!(post(json!({"method":"tools/list"})).await.is_err());
        revoke_external(id).await;
        assert!(!external_active(id).await);
        assert!(client
            .post(native)
            .json(&json!({"method":"tools/list"}))
            .send()
            .await
            .is_ok());
        external_config(id).await.unwrap();
        close(id).await;
        assert!(!external_active(id).await);
    }

    #[tokio::test]
    #[ignore = "Build lattice-term first; requires local Chrome and uses a temporary profile"]
    async fn external_stdio_reads_only_a_fixture_and_stops_on_revocation() {
        crate::install_rustls_crypto_provider();
        let id = "test-external-stdio";
        let config: Value = serde_json::from_str(&external_config(id).await.unwrap()).unwrap();
        let server = &config["mcpServers"]["latticeterm_browser"];
        let binary = std::env::current_exe()
            .unwrap()
            .parent()
            .unwrap()
            .parent()
            .unwrap()
            .join(format!("lattice-term{}", std::env::consts::EXE_SUFFIX));
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let address = listener.local_addr().unwrap();
        let fixture = tokio::spawn(async move {
            while let Ok((mut stream, _)) = listener.accept().await {
                tokio::spawn(async move {
                    let mut buffer = [0; 4096];
                    let _ = stream.read(&mut buffer).await;
                    let headers =
                        b"HTTP/1.1 200 OK\r\nContent-Type: text/html\r\nConnection: close\r\n\r\n";
                    let body = br#"<output>External fixture</output>
                        <canvas tabindex="0" style="position:fixed;inset:0"></canvas>
                        <script>
                        const canvas = document.querySelector('canvas');
                        let dragged = false;
                        canvas.onmousemove = event => {
                            if (event.isTrusted && event.buttons === 1 && event.shiftKey && event.clientX > 50) dragged = true;
                        };
                        canvas.onkeydown = event => {
                            if (dragged && event.isTrusted && event.ctrlKey && !event.shiftKey && event.code === 'ArrowRight') {
                                document.querySelector('output').textContent = 'Input received';
                            }
                        };
                        </script>"#;
                    let _ = stream.write_all(headers).await;
                    let _ = stream.write_all(body).await;
                });
            }
        });
        let mut child = tokio::process::Command::new(binary)
            .arg(server["args"][0].as_str().unwrap())
            .env_remove(ENV)
            .env(EXTERNAL_ENV, server["env"][EXTERNAL_ENV].as_str().unwrap())
            .stdin(std::process::Stdio::piped())
            .stdout(std::process::Stdio::piped())
            .kill_on_drop(true)
            .spawn()
            .unwrap();
        let mut input = child.stdin.take().unwrap();
        let mut output = BufReader::new(child.stdout.take().unwrap()).lines();
        let outcome = tokio::time::timeout(Duration::from_secs(45), async {
            let mut replies = Vec::new();
            for (index, (method, params)) in [
                ("initialize", json!({"protocolVersion":"2025-06-18"})),
                ("tools/list", json!({})),
                ("tools/call", json!({"name":"browser_navigate","arguments":{"url":format!("http://{address}/")}})),
                ("tools/call", json!({"name":"browser_snapshot"})),
                ("tools/call", json!({"name":"browser_drag","arguments":{"x":10,"y":20,"toX":90,"toY":20,"shift":true}})),
                ("tools/call", json!({"name":"browser_key","arguments":{"key":"ArrowRight","ctrl":true}})),
                ("tools/call", json!({"name":"browser_snapshot"})),
                ("tools/call", json!({"name":"browser_key","arguments":{"key":"Enter"}})),
            ].into_iter().enumerate() {
                if index == 7 { revoke_external(id).await; }
                let request = json!({"jsonrpc":"2.0","id":index,"method":method,"params":params});
                input.write_all(format!("{request}\n").as_bytes()).await.unwrap();
                let line = output.next_line().await.unwrap().unwrap();
                replies.push(serde_json::from_str::<Value>(&line).unwrap());
            }
            replies
        }).await;
        close(id).await;
        fixture.abort();
        let replies = outcome.unwrap();
        assert_eq!(
            replies[0]["result"]["serverInfo"]["name"],
            "latticeterm-browser"
        );
        assert!(replies[1]["result"]["tools"].is_array());
        assert_eq!(replies[2]["result"]["isError"], false);
        assert!(replies[3].to_string().contains("External fixture"));
        assert_eq!(replies[4]["result"]["isError"], false);
        assert_eq!(replies[5]["result"]["isError"], false);
        assert!(replies[6].to_string().contains("Input received"));
        assert_eq!(replies[7]["result"]["isError"], true);
    }

    #[tokio::test(start_paused = true)]
    async fn external_grant_expires_without_a_client() {
        let id = "test-browser-expiry";
        external_config(id).await.unwrap();
        tokio::task::yield_now().await;
        tokio::time::advance(Duration::from_secs(1801)).await;
        tokio::task::yield_now().await;
        assert!(!external_active(id).await);
    }

    #[tokio::test]
    async fn loopback_tools_require_the_current_capability_and_explicit_computer_grant() {
        crate::install_rustls_crypto_provider();
        let root = tempfile::tempdir().unwrap();
        let id = "test-scoped-tools-transport";
        let url = ensure(id, root.path().into(), true).await.unwrap();
        assert!(!registered(id).await);
        let client = reqwest::Client::builder()
            .no_proxy()
            .timeout(Duration::from_secs(2))
            .build()
            .unwrap();
        let list: Value = client
            .post(&url)
            .json(&json!({"method":"tools/list"}))
            .send()
            .await
            .unwrap()
            .json()
            .await
            .unwrap();
        assert!(list["result"]["tools"]
            .as_array()
            .unwrap()
            .iter()
            .any(|tool| tool["name"] == "browser_navigate"));
        let denied: Value = client.post(&url).json(&json!({"method":"tools/call","params":{"name":"computer_screenshot","arguments":{}}})).send().await.unwrap().json().await.unwrap();
        assert!(denied["error"].as_str().unwrap().contains("尚未允許"));
        assert!(client
            .post(&url)
            .header("Origin", "https://example.invalid")
            .json(&json!({"method":"tools/list"}))
            .send()
            .await
            .is_err());
        let replacement = ensure(id, root.path().into(), false).await.unwrap();
        assert_eq!(url, replacement); // Live CLI children retain their original capability.
        let denied: Value = client
            .post(&url)
            .json(
                &json!({"method":"tools/call","params":{"name":"browser_snapshot","arguments":{}}}),
            )
            .send()
            .await
            .unwrap()
            .json()
            .await
            .unwrap();
        assert!(denied["error"].as_str().unwrap().contains("瀏覽器"));
        assert!(registered(id).await);
        computer::enable(id, true).await.unwrap();
        assert!(computer::enabled(id).await); // Armed while the composer is still visible.
        computer::focus_changed(false);
        assert!(computer::enabled(id).await);
        computer::focus_changed(true);
        assert!(!computer::enabled(id).await);
        computer::focus_changed(false);
        assert!(!computer::enabled(id).await);
        close(id).await;
        assert!(!computer::enabled(id).await);
    }
}
