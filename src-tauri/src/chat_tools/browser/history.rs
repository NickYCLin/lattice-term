use serde_json::{json, Value};
use std::{
    collections::{HashMap, VecDeque},
    sync::{LazyLock, Mutex},
    time::SystemTime,
};

const LIMIT: usize = 100;
static HISTORY: LazyLock<Mutex<HashMap<String, VecDeque<Value>>>> = LazyLock::new(Mutex::default);

pub fn record(id: &str, action: &str, assistant: bool, ok: bool) {
    if !matches!(
        action,
        "upload"
            | "download"
            | "navigate"
            | "foreground"
            | "reload"
            | "back"
            | "forward"
            | "click"
            | "move"
            | "drag"
            | "type"
            | "key"
            | "scroll"
            | "snapshot"
            | "screenshot"
            | "new_tab"
            | "activate_tab"
            | "close_tab"
            | "open"
            | "select"
            | "attach"
            | "revoke"
            | "disconnect"
            | "discover"
            | "rediscover"
            | "close"
            | "targets"
    ) {
        return;
    }
    let Ok(mut history) = HISTORY.lock() else {
        return;
    };
    if history.len() >= 128 && !history.contains_key(id) {
        if let Some(oldest) = history
            .iter()
            .min_by_key(|(_, entries)| entries.front().and_then(|entry| entry["time"].as_u64()))
            .map(|(key, _)| key.clone())
        {
            history.remove(&oldest);
        }
    }
    let entries = history.entry(id.to_owned()).or_default();
    let time = SystemTime::now()
        .duration_since(SystemTime::UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis() as u64;
    entries.push_front(json!({"time":time,"action":action,"assistant":assistant,"ok":ok}));
    entries.truncate(LIMIT);
}

pub fn list(id: &str) -> Value {
    HISTORY
        .lock()
        .ok()
        .and_then(|history| history.get(id).map(|entries| json!(entries)))
        .unwrap_or_else(|| json!([]))
}

pub fn clear(id: &str) {
    if let Ok(mut history) = HISTORY.lock() {
        history.remove(id);
    }
}

pub fn clear_all() {
    if let Ok(mut history) = HISTORY.lock() {
        history.clear();
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn assistant_cannot_read_or_clear_history_or_log_input() {
        let id = "browser-history-dispatch";
        for name in ["browser_type", "browser_history", "browser_clear_history"] {
            let request = json!({"method":"tools/call","params":{"name":name,"arguments":{"mode":"remote","text":"private-data"}}});
            assert!(
                crate::chat_tools::dispatch(id, &tokio::sync::watch::channel(true).0, request)
                    .await
                    .is_err()
            );
        }
        let entries = list(id);
        assert_eq!(entries.as_array().unwrap().len(), 1);
        assert_eq!(entries[0]["assistant"], true);
        assert_eq!(entries[0]["ok"], false);
        assert!(!entries.to_string().contains("private-data"));
        crate::chat_tools::close(id).await;
        assert_eq!(list(id), json!([]));
    }

    #[test]
    fn limited_to_known_actions_and_separate_threads() {
        let id = "browser-history-test";
        for _ in 0..=LIMIT {
            record(id, "scroll", false, true);
        }
        record(id, "type", true, false);
        record(id, "preview", false, true);
        record(id, "private-data", false, true);
        let entries = list(id);
        assert_eq!(entries.as_array().unwrap().len(), LIMIT);
        assert_eq!(
            entries[0],
            json!({"time":entries[0]["time"],"action":"type","assistant":true,"ok":false})
        );
        assert_eq!(entries[1]["action"], "scroll");
        assert_eq!(list("other-history-test"), json!([]));
        clear(id);
        assert_eq!(list(id), json!([]));
    }
}
