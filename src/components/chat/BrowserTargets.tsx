import { invoke } from "@tauri-apps/api/core";
import { useEffect, useState } from "react";
import { useI18n } from "../../i18n/context";

export type Mode = "embedded" | "local" | "remote" | "sandbox";
export interface Targets { active: Mode; available: Mode[] }
interface Choice { id: string; title: string; url: string }
interface Props {
  threadId: string;
  targets: Targets;
  windows: boolean;
  disabled: boolean;
  working: boolean;
  act: (work: () => Promise<void>) => Promise<void>;
  onChange: (targets: Targets) => void;
}

export function BrowserTargets({ threadId, targets, windows, disabled, working, act, onChange }: Props) {
  const { t } = useI18n();
  const [editing, setEditing] = useState<"local" | "remote" | null>(null);
  const [port, setPort] = useState("");
  const [choices, setChoices] = useState<Choice[]>([]);
  const call = <Result,>(action: string, args: Record<string, unknown>) =>
    invoke<Result>("chat_browser_action", { threadId, action, args });
  useEffect(() => () => {
    void invoke("chat_browser_action", { threadId, action: "cancel_discovery", args: {} }).catch(() => {});
  }, [threadId]);
  function discover(product?: string) {
    void act(async () => {
      setChoices([]);
      setChoices(await call<Choice[]>("discover", { mode: editing, ...(product ? { product } : { port: Number(port) }) }));
    });
  }
  function reset(mode: typeof editing) {
    if (choices.length) void call("cancel_discovery", {}).catch(() => {});
    setEditing(mode);
    setPort("");
    setChoices([]);
  }
  function change(action: string, mode: Mode, page?: Choice) {
    void act(async () => {
      const next = await call<Targets>(action, page ? { mode, tabId: page.id, url: page.url } : { mode });
      reset(null);
      onChange(next);
    });
  }
  const modes: Mode[] = ["embedded", "local", ...(windows ? ["sandbox" as const] : []), "remote"];
  return <>
    <div className="chat-tools__toolbar" role="group" aria-label={t("chat.targets.title")}>
      {modes.map(mode => <button key={mode} type="button" className="button button--ghost button--sm"
        aria-pressed={targets.active === mode} disabled={disabled}
        onClick={() => {
          if (targets.available.includes(mode)) change("select", mode);
          else if (mode === "sandbox") change("attach", mode);
          else if (mode !== "embedded") reset(mode);
        }}>{t(`chat.targets.${mode}`)}</button>)}
      {targets.available.length > 1 && <button type="button" disabled={working} className="button button--ghost button--sm" onClick={() => change("disconnect", "embedded")}>{t("chat.targets.disconnect")}</button>}
    </div>
    {editing && <>
      <p className="chat-settings__hint">{t(editing === "remote" ? "chat.targets.tunnel" : "chat.targets.localHint")} {t("chat.targets.scope")}</p>
      <form className="chat-tools__toolbar" onSubmit={event => { event.preventDefault(); discover(); }}>
        {editing === "local" && <>
          <button type="button" className="button button--ghost button--sm" disabled={disabled} onClick={() => discover("chrome")}>Chrome</button>
          <button type="button" className="button button--ghost button--sm" disabled={disabled} onClick={() => discover("edge")}>Edge</button>
        </>}
        <input className="input" type="number" min={1024} max={65535} required disabled={disabled} value={port}
          aria-label={t("chat.targets.port")} placeholder={t("chat.targets.port")} onChange={event => { if (choices.length) reset(editing); setPort(event.target.value); }} />
        <button className="button button--secondary button--sm" disabled={disabled}>{t("chat.targets.read")}</button>
        <button type="button" className="button button--ghost button--sm" disabled={disabled} onClick={() => reset(null)}>{t("chat.tools.close")}</button>
      </form>
      {choices.map(page => <button key={page.id} type="button" className="button button--ghost button--sm" disabled={disabled}
        title={page.url} onClick={() => change("attach", editing, page)}>{t("chat.targets.share")} · {new URL(page.url).host || page.url} · {(page.title || "").slice(0, 45)}</button>)}
    </>}
  </>;
}
