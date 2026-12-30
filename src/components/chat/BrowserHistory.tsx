import { invoke } from "@tauri-apps/api/core";
import { useState } from "react";
import { useI18n } from "../../i18n/context";

type BrowserAction = "upload" | "download" | "navigate" | "foreground" | "reload" | "back" | "forward" | "click" | "move" | "drag" | "type" | "key" | "scroll" | "snapshot" | "screenshot" | "new_tab" | "activate_tab" | "close_tab" | "open" | "select" | "attach" | "revoke" | "disconnect" | "discover" | "rediscover" | "close" | "targets";
interface Entry { time: number; assistant: boolean; action: BrowserAction; ok: boolean }

export function BrowserHistory({ threadId }: { threadId: string }) {
  const { t, tag } = useI18n();
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  async function load(action: "history" | "clear_history") {
    setPending(true);
    setFailed(false);
    try {
      setEntries(await invoke<Entry[]>("chat_browser_action", { threadId, action, args: {} }));
    } catch {
      setFailed(true);
    } finally {
      setPending(false);
    }
  }
  const format = entries && new Intl.DateTimeFormat(tag, { dateStyle: "short", timeStyle: "medium" });
  return <>
    <button type="button" className="button button--ghost button--sm" disabled={pending} aria-expanded={entries !== null}
      onClick={() => { if (entries) { setEntries(null); setFailed(false); } else void load("history"); }}>{t("chat.history.title")}</button>
    {failed && <span role="alert">{t("chat.history.error")}</span>}
    {entries && <div className="chat-tools__history">
      <button type="button" className="button button--ghost button--sm" disabled={pending} onClick={() => void load("history")}>{t("chat.history.refresh")}</button>
      <button type="button" className="button button--ghost button--sm" disabled={pending || !entries.length} onClick={() => void load("clear_history")}>{t("chat.history.clear")}</button>
      {!entries.length && <p role="status">{t("chat.history.empty")}</p>}
      {entries.map((entry, index) => <div key={index} className={entry.ok ? undefined : "field__error"}>
        {format?.format(entry.time)} · {t(entry.assistant ? "chat.history.assistant" : "chat.history.manual")} · {t(`chat.history.${entry.action}`)} · {t(entry.ok ? "chat.history.success" : "chat.history.failed")}
      </div>)}
    </div>}
  </>;
}
