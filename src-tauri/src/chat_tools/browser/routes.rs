use super::{browser_action, peer::Peer, Target};
use serde_json::{json, Value};
use std::{
    collections::HashMap,
    sync::{Arc, OnceLock},
};
use tokio::sync::Mutex;

struct Grant {
    mode: String,
    tab: String,
    label: String,
    source: Value,
    peer: Peer,
}
struct Pending {
    source: Value,
    peer: Arc<Peer>,
    replace: Option<String>,
}
#[derive(Default)]
struct Routes {
    active: String,
    tab: Option<String>,
    grants: Vec<Grant>,
    pending: Option<Pending>,
    sandbox: Option<(Peer, String)>,
}
type Session = Arc<Mutex<Routes>>;
fn sessions() -> &'static Mutex<HashMap<String, Session>> {
    static SESSIONS: OnceLock<Mutex<HashMap<String, Session>>> = OnceLock::new();
    SESSIONS.get_or_init(Mutex::default)
}
async fn session(id: &str) -> Option<Session> {
    sessions().lock().await.get(id).cloned()
}
fn reclaim_empty(entries: &mut HashMap<String, Session>) {
    entries.retain(|_, session| {
        Arc::strong_count(session) > 1
            || !session.try_lock().is_ok_and(|routes| {
                routes.pending.is_none() && routes.grants.is_empty() && routes.sandbox.is_none()
            })
    });
}
pub async fn disconnect(id: &str) {
    let removed = sessions().lock().await.remove(id);
    if let Some(session) = removed {
        *session.lock().await = Routes::default();
    }
}
#[cfg(windows)]
pub(crate) async fn invalidate_sandbox() {
    let entries: Vec<_> = sessions().lock().await.values().cloned().collect();
    for entry in entries {
        let mut routes = entry.lock().await;
        routes.sandbox = None;
        if routes.active() == "sandbox" {
            let _ = routes.select("embedded", None);
        }
    }
}
pub(super) async fn clear() {
    sessions().lock().await.clear();
}
pub(super) fn port(args: &Value) -> Result<u16, String> {
    args["port"]
        .as_u64()
        .and_then(|value| u16::try_from(value).ok())
        .filter(|value| *value >= 1024)
        .ok_or_else(|| "請指定 1024–65535 的本機 CDP 連接埠。".into())
}
pub(super) fn shareable(page: &Value) -> bool {
    page["id"]
        .as_str()
        .is_some_and(|id| id.len() == 32 && id.bytes().all(|byte| byte.is_ascii_hexdigit()))
        && page["url"]
            .as_str()
            .is_some_and(|url| url == "about:blank" || super::http_url(page).is_ok())
}
impl Routes {
    fn active(&self) -> &str {
        if self.active.is_empty() {
            "embedded"
        } else {
            &self.active
        }
    }
    fn status(&self) -> Value {
        let mut available = vec!["embedded"];
        for mode in ["local", "remote"] {
            if self.grants.iter().any(|grant| grant.mode == mode) {
                available.push(mode);
            }
        }
        if self.sandbox.is_some() {
            available.push("sandbox");
        }
        let pages: Vec<_> = self
            .grants
            .iter()
            .map(|grant| json!({"mode":grant.mode,"tabId":grant.tab,"label":grant.label}))
            .collect();
        json!({"active":self.active(),"available":available,"tabId":self.tab,"pages":pages})
    }
    fn select(&mut self, mode: &str, tab: Option<&str>) -> Result<Value, String> {
        self.tab = match mode {
            "embedded" => None,
            "sandbox" => Some(
                self.sandbox
                    .as_ref()
                    .filter(|(_, id)| tab.is_none_or(|value| value == id))
                    .ok_or("尚未授權沙盒分頁。")?
                    .1
                    .clone(),
            ),
            _ => {
                let mut matches = self.grants.iter().filter(|grant| {
                    grant.mode == mode && tab.is_none_or(|value| value == grant.tab)
                });
                let grant = matches.next().ok_or("尚未授權這個瀏覽器。")?;
                if matches.next().is_some() {
                    return Err("有多個分享分頁，請從 browser_targets 指定 tabId。".into());
                }
                Some(grant.tab.clone())
            }
        };
        self.active = mode.into();
        Ok(self.status())
    }
}
pub async fn status(id: &str) -> Value {
    if let Some(session) = session(id).await {
        return session.lock().await.status();
    }
    Routes::default().status()
}
pub async fn cancel_discovery(id: &str) {
    if let Some(session) = session(id).await {
        session.lock().await.pending = None;
    }
}
pub async fn configure(
    app: Option<&tauri::AppHandle>,
    id: &str,
    action: &str,
    args: &Value,
) -> Result<Value, String> {
    super::super::checked_id(id)?;
    let mode = args["mode"].as_str().ok_or("缺少瀏覽器模式。")?;
    if action == "select" {
        return select(id, args).await;
    }
    let tab = args["tabId"].as_str();
    let source = if matches!(action, "revoke" | "rediscover") {
        let session = session(id).await.ok_or("分享已失效。")?;
        let mut routes = session.lock().await;
        if action == "revoke" && mode == "sandbox" {
            routes.sandbox = None;
            if routes.active() == mode {
                return routes.select("embedded", None);
            }
            return Ok(routes.status());
        }
        let index = routes
            .grants
            .iter()
            .position(|grant| grant.mode == mode && Some(grant.tab.as_str()) == tab)
            .ok_or("分享已失效。")?;
        if action == "revoke" {
            routes.grants.remove(index);
            if routes.active() == mode && routes.tab.as_deref() == tab {
                return routes.select("embedded", None);
            }
            return Ok(routes.status());
        }
        routes.grants[index].source.clone()
    } else {
        json!({"mode":mode,"product":args["product"],"port":args["port"],"profileId":args["profileId"]})
    };
    let pending =
        if matches!(action, "discover" | "rediscover") && matches!(mode, "local" | "remote") {
            cancel_discovery(id).await;
            let peer = Peer::connect(app, &source).await?;
            let choices: Vec<_> = peer.pages().await?.into_iter().filter(shareable).collect();
            if choices.is_empty() {
                return Err("沒有可分享的網頁，請先開啟 HTTP 或 HTTPS 分頁。".into());
            }
            Some((peer, choices))
        } else {
            None
        };
    let session = {
        let mut sessions = sessions().lock().await;
        reclaim_empty(&mut sessions);
        if sessions.len() >= 32 && !sessions.contains_key(id) {
            return Err("請先中斷不再使用的瀏覽器連線。".into());
        }
        sessions.entry(id.to_owned()).or_default().clone()
    };
    if let Some((peer, choices)) = pending {
        let pending = Arc::new(peer);
        let expected = Arc::downgrade(&pending);
        let replace = if action == "rediscover" && args["replace"] == true {
            tab.map(str::to_owned)
        } else {
            None
        };
        session.lock().await.pending = Some(Pending {
            source,
            peer: pending,
            replace,
        });
        let weak_session = Arc::downgrade(&session);
        tokio::spawn(async move {
            tokio::time::sleep(std::time::Duration::from_secs(120)).await;
            let Some(session) = weak_session.upgrade() else {
                return;
            };
            let mut routes = session.lock().await;
            if routes
                .pending
                .as_ref()
                .is_some_and(|entry| expected.ptr_eq(&Arc::downgrade(&entry.peer)))
            {
                routes.pending = None;
            }
        });
        return Ok(json!(choices));
    }
    let mut routes = session.lock().await;
    match action {
        "attach" if matches!(mode, "local" | "remote") => {
            let Pending {
                source,
                peer: pending,
                replace,
            } = routes
                .pending
                .take()
                .filter(|entry| entry.source["mode"] == mode)
                .ok_or("請先讀取分頁。")?;
            let mut peer = Arc::try_unwrap(pending).map_err(|_| "瀏覽器忙碌中。")?;
            let pages = peer.pages().await?;
            let tab = args["tabId"].as_str().ok_or("請選擇分頁。")?;
            let page = pages
                .iter()
                .find(|page| shareable(page) && page["id"] == tab && page["url"] == args["url"])
                .ok_or("分頁已變更，請重新讀取。")?;
            let existing = routes
                .grants
                .iter()
                .position(|grant| grant.mode == mode && grant.tab == tab);
            let replaced = if let Some(old) = replace.as_deref() {
                Some(
                    routes
                        .grants
                        .iter()
                        .position(|grant| grant.mode == mode && grant.tab == old)
                        .ok_or("原分享已解除，請重新選頁。")?,
                )
            } else {
                None
            };
            if existing.is_none() && replaced.is_none() && routes.grants.len() >= 16 {
                return Err("每個對話最多分享 16 個分頁，請先解除其他分享。".into());
            }
            peer.attach(tab).await?;
            let label = page["title"]
                .as_str()
                .filter(|title| !title.is_empty())
                .unwrap_or("about:blank")
                .chars()
                .take(80)
                .collect();
            let grant = Grant {
                mode: mode.into(),
                tab: tab.into(),
                label,
                source,
                peer,
            };
            if let Some(index) = existing.or(replaced) {
                routes.grants[index] = grant;
                if let Some(old) = replaced.filter(|old| *old != index) {
                    routes.grants.remove(old);
                }
            } else {
                routes.grants.push(grant);
            }
        }
        #[cfg(windows)]
        "attach" if mode == "sandbox" => {
            let edge = tokio::time::timeout(std::time::Duration::from_secs(300), Peer::sandbox())
                .await
                .map_err(|_| "啟動沙盒 Edge 逾時。")??;
            if !super::super::sandbox::allowed()? {
                return Err("沙盒電腦控制已關閉。".into());
            }
            routes.sandbox = Some(edge);
            return routes.select(mode, None);
        }
        _ => return Err("不支援這個瀏覽器模式。".into()),
    }
    routes.select(mode, tab)
}
pub async fn select(id: &str, args: &Value) -> Result<Value, String> {
    let mode = args["mode"].as_str().ok_or("缺少瀏覽器模式。")?;
    if let Some(session) = session(id).await {
        return session.lock().await.select(mode, args["tabId"].as_str());
    }
    Routes::default().select(mode, args["tabId"].as_str())
}
#[cfg(desktop)]
pub(super) async fn file_step(
    id: &str,
    args: &Value,
    expected: Option<&Value>,
    upload: Option<&Value>,
) -> Result<Value, String> {
    let error = "瀏覽器檔案授權已失效。";
    let session = session(id).await.ok_or(error)?;
    let routes = session.lock().await;
    if args["mode"] != routes.active() || args["tabId"] != routes.status()["tabId"] {
        return Err(error.into());
    }
    #[cfg(windows)]
    if routes.active() == "sandbox" {
        if !super::super::sandbox::allowed()? {
            return Err(error.into());
        }
        let (peer, tab) = routes.sandbox.as_ref().ok_or(error)?;
        if args["tabId"] != tab.as_str() {
            return Err(error.into());
        }
        return super::files::step(peer, args, expected, upload).await;
    }
    let grant = routes
        .grants
        .iter()
        .find(|grant| grant.mode == routes.active() && Some(&grant.tab) == routes.tab.as_ref())
        .ok_or(error)?;
    super::files::step(&grant.peer, args, expected, upload).await
}

#[cfg(test)]
pub(crate) async fn verify_shared_inputs(id: &str) -> Result<(), String> {
    let session = session(id).await.unwrap();
    let routes = session.lock().await;
    #[cfg(windows)]
    if routes.active() == "sandbox" {
        let (peer, tab) = routes.sandbox.as_ref().unwrap();
        return super::verify_inputs(Target::Shared(peer, tab), tab).await;
    }
    let grant = routes
        .grants
        .iter()
        .find(|grant| Some(&grant.tab) == routes.tab.as_ref())
        .unwrap();
    super::verify_inputs(Target::Shared(&grant.peer, &grant.tab), &grant.tab).await
}

pub(super) async fn run(id: &str, action: &str, args: &Value) -> Result<Option<Value>, String> {
    if action == "foreground"
        && (!matches!(args["mode"].as_str(), Some("local" | "remote" | "sandbox"))
            || !args["tabId"].is_string())
    {
        return Err("請先選擇已分享的瀏覽器分頁。".into());
    }
    let Some(session) = session(id).await else {
        if args["mode"].as_str().is_some_and(|mode| mode != "embedded") {
            return Err("瀏覽器授權已失效。".into());
        }
        return Ok(None);
    };
    let routes = session.lock().await;
    let mode = routes.active();
    if args["mode"]
        .as_str()
        .is_some_and(|expected| expected != mode)
    {
        return Err("瀏覽器已切換，請重新確認畫面。".into());
    }
    if mode == "embedded" {
        return Ok(None);
    }
    #[cfg(windows)]
    if mode == "sandbox" {
        if !super::super::sandbox::allowed()? {
            return Err("沙盒電腦控制已關閉。".into());
        }
        let (peer, tab) = routes.sandbox.as_ref().ok_or("沙盒連線已失效。")?;
        if args["tabId"]
            .as_str()
            .is_some_and(|expected| expected != tab)
        {
            return Err("沙盒分頁已變更。".into());
        }
        return browser_action(Target::Shared(peer, tab), action, args.clone())
            .await
            .map(Some);
    }
    let Grant { peer, tab, .. } = routes
        .grants
        .iter()
        .find(|grant| grant.mode == mode && Some(&grant.tab) == routes.tab.as_ref())
        .ok_or("瀏覽器授權已失效。")?;
    if args["tabId"]
        .as_str()
        .is_some_and(|expected| expected != tab)
        || matches!(action, "new_tab" | "close_tab" | "activate_tab")
    {
        return Err("只允許操作已分享的分頁。".into());
    }
    browser_action(Target::Shared(peer, tab), action, args.clone())
        .await
        .map(Some)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reclaim_only_idle_empty_sessions() {
        let mut entries: HashMap<String, Session> = (0..32)
            .map(|index| (index.to_string(), Session::default()))
            .collect();
        let configuring = entries["0"].clone();
        let retained = entries["1"].clone();
        reclaim_empty(&mut entries);
        assert_eq!(entries.len(), 2);
        drop(configuring);
        reclaim_empty(&mut entries);
        assert_eq!(entries.len(), 1);
        assert!(Arc::ptr_eq(&retained, &entries["1"]));
    }

    #[tokio::test]
    async fn unshared_targets_are_inaccessible() {
        let id = "route-private";
        assert_eq!(status(id).await["available"], json!(["embedded"]));
        for mode in ["local", "remote", "sandbox", "unknown"] {
            assert!(select(id, &json!({"mode":mode,"port":9222})).await.is_err());
        }
        for invalid in [json!(0), json!(65536), json!("9222"), json!(80)] {
            assert!(port(&json!({"port":invalid})).is_err());
        }
        for url in [
            "file:///not-shared",
            "chrome://settings",
            "https://u:p@example.org",
            "http://",
        ] {
            assert!(!shareable(&json!({"id":"A".repeat(32),"url":url})));
        }
    }

    #[tokio::test]
    #[ignore = "Requires Chrome or Edge; uses a temporary local profile"]
    async fn share_one_tab_switch_and_revoke() -> Result<(), String> {
        crate::install_rustls_crypto_provider();
        let browser = tokio::task::spawn_blocking(super::super::launch)
            .await
            .unwrap()?;
        let id = "route-test";
        let args = json!({"mode":"local","port":browser.port});
        let pages = configure(None, id, "discover", &args).await?;
        let first = &pages[0];
        let grant =
            json!({"mode":"local","port":browser.port,"tabId":first["id"],"url":first["url"]});
        configure(None, id, "attach", &grant).await?;
        verify_shared_inputs(id).await?;
        assert!(super::super::endpoint(id).await.is_err());
        assert!(select("another", &args).await.is_err());
        let other = browser_action(Target::Embedded(browser.port), "new_tab", json!({})).await?;
        let frame = super::super::preview(id).await?;
        assert_eq!(frame["tabs"].as_array().unwrap().len(), 1);
        assert_eq!(frame["tabId"], first["id"]);
        assert!(run(id, "foreground", &args).await.is_err());
        assert!(run(
            id,
            "foreground",
            &json!({"mode":"local","tabId":other["tabId"]})
        )
        .await
        .is_err());
        let restored = run(id, "foreground", &grant).await?.unwrap();
        assert_eq!(restored["tabId"], first["id"]);
        let snapshot = run(id, "snapshot", &grant).await?.unwrap();
        let dom: Value =
            serde_json::from_str(snapshot["result"]["value"].as_str().unwrap()).unwrap();
        assert_eq!(dom["visibility"], "visible");
        assert_eq!(dom["activeTag"], "INPUT");
        assert!(run(id, "click", &json!({"tabId":other["tabId"]}))
            .await
            .is_err());
        assert!(run(id, "close_tab", &json!({})).await.is_err());
        let second = json!({"mode":"local","tabId":other["tabId"],"url":other["url"]});
        configure(None, id, "rediscover", &grant).await?;
        let shared = configure(None, id, "attach", &second).await?;
        assert_eq!(shared["pages"].as_array().unwrap().len(), 2);
        assert!(select(id, &args).await.is_err());
        assert_eq!(select(id, &grant).await?["tabId"], first["id"]);
        assert!(run(id, "snapshot", &second).await.is_err());
        assert_eq!(
            configure(None, id, "revoke", &second).await?["tabId"],
            first["id"]
        );
        assert!(select(id, &second).await.is_err());
        let mut remote = grant.clone();
        remote["mode"] = json!("remote");
        remote["tabId"] = other["tabId"].clone();
        configure(None, id, "discover", &remote).await?;
        configure(None, id, "attach", &remote).await?;
        assert_eq!(super::super::preview(id).await?["tabId"], other["tabId"]);
        assert!(run(id, "navigate", &grant).await.is_err());
        select(id, &args).await?;
        browser_action(Target::Embedded(browser.port), "close_tab", grant.clone()).await?;
        assert!(run(id, "snapshot", &json!({})).await.is_err());
        assert_eq!(super::super::preview(id).await?["disconnected"], true);
        let mut reconnect = grant.clone();
        reconnect["replace"] = json!(true);
        configure(None, id, "rediscover", &reconnect).await?;
        let restored = configure(None, id, "attach", &second).await?;
        assert_eq!(restored["pages"].as_array().unwrap().len(), 2);
        assert!(select(id, &grant).await.is_err());
        assert_eq!(super::super::preview(id).await?["tabId"], other["tabId"]);
        let remaining = configure(None, id, "revoke", &second).await?;
        assert_eq!(remaining["active"], "embedded");
        assert_eq!(remaining["available"], json!(["embedded", "remote"]));
        disconnect(id).await;
        assert!(select(id, &remote).await.is_err());
        assert_eq!(super::super::targets(browser.port).await?.len(), 1);
        Ok(())
    }
}
