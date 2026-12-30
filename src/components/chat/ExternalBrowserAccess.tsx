import { invoke } from "@tauri-apps/api/core";
import { useEffect, useRef, useState } from "react";
import { useI18n } from "../../i18n/context";

export function ExternalBrowserAccess({ threadId }: { threadId: string }) {
  const { t } = useI18n();
  const [active, setActive] = useState<boolean | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const changing = useRef(false);
  const revision = useRef(0);

  useEffect(() => {
    const refresh = async () => {
      if (changing.current) return;
      const current = ++revision.current;
      try {
        const enabled = await invoke<boolean>("chat_external_browser", { threadId, action: "status" });
        if (current === revision.current) setActive(enabled === true);
      } catch (reason) {
        if (current === revision.current) setError(String(reason));
      }
    };
    void refresh();
    const timer = window.setInterval(refresh, 5000);
    return () => { revision.current++; window.clearInterval(timer); };
  }, [threadId]);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 4500);
    return () => window.clearTimeout(timer);
  }, [copied]);

  async function change(action: "grant" | "revoke") {
    if (changing.current) return;
    changing.current = true;
    const current = ++revision.current;
    setPending(true);
    setError("");
    try {
      const enabled = await invoke<boolean>("chat_external_browser", { threadId, action });
      if (current !== revision.current) return;
      setActive(enabled);
      setCopied(enabled && action === "grant");
    } catch (reason) {
      if (current === revision.current) setError(String(reason));
    } finally {
      changing.current = false;
      if (current === revision.current) setPending(false);
    }
  }

  return <div className="chat-tools__toolbar">
    <details>
      <summary>{t("chat.external.title")}</summary>
      <p className="chat-settings__hint">{t("chat.external.scope")}</p>
      <button type="button" className="button button--ghost button--sm" disabled={pending || active === null}
        onClick={() => void change("grant")}>{t(active ? "chat.external.rotate" : "chat.external.grant")}</button>
    </details>
    {active && <button type="button" className="button button--ghost button--sm" disabled={pending}
      onClick={() => void change("revoke")}>{t("chat.external.revoke")}</button>}
    {copied && active && <span role="status">{t("chat.external.copied")}</span>}
    {error && <span role="alert" className="field__error">{error}</span>}
  </div>;
}
