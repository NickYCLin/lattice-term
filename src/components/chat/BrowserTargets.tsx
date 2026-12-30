import { invoke } from "@tauri-apps/api/core";
import { useEffect, useState } from "react";
import { useI18n } from "../../i18n/context";

export type Mode = "embedded" | "local" | "remote" | "sandbox";
interface SharedPage { mode: "local" | "remote"; tabId: string; label: string }
export interface Targets { active: Mode; available: Mode[]; tabId?: string | null; pages?: SharedPage[] }
interface Choice { id: string; title: string; url: string }
interface Props {
  threadId: string;
  targets: Targets;
  windows: boolean;
  disabled: boolean;
  working: boolean;
  disconnected: boolean;
  act: (work: () => Promise<void>) => Promise<void>;
  onChange: (targets: Targets) => void;
}

export function BrowserTargets({ threadId, targets, windows, disabled, working, disconnected, act, onChange }: Props) {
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
  function rediscover(page: SharedPage, replace: boolean) {
    void act(async () => {
      setEditing(page.mode);
      setPort("");
      setChoices([]);
      setChoices(await call<Choice[]>("rediscover", { mode: page.mode, tabId: page.tabId, ...(replace ? { replace: true } : {}) }));
    });
  }
  function change(action: string, mode: Mode, page?: Choice | SharedPage) {
    void act(async () => {
      const next = await call<Targets>(action, page && "id" in page ? { mode, tabId: page.id, url: page.url } : page ? { mode, tabId: page.tabId } : { mode });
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
          if ((mode === "local" || mode === "remote") && targets.pages?.some(page => page.mode === mode)) reset(mode);
          else if (targets.available.includes(mode)) change("select", mode);
          else if (mode === "sandbox") change("attach", mode);
          else if (mode !== "embedded") reset(mode);
        }}>{t(`chat.targets.${mode}`)}</button>)}
      {targets.available.length > 1 && <button type="button" disabled={working} className="button button--ghost button--sm" onClick={() => change("disconnect", "embedded")}>{t("chat.targets.disconnect")}</button>}
    </div>
    {targets.pages?.map(page => {
      const selected = targets.active === page.mode && targets.tabId === page.tabId;
      const label = t(`chat.targets.${page.mode}`) + " · " + page.label;
      return <div className="chat-tools__toolbar" key={page.mode + page.tabId}>
        <button type="button" className="button button--ghost button--sm" aria-pressed={selected} disabled={disabled}
          onClick={() => change("select", page.mode, page)}>{label}</button>
        <button type="button" className="button button--ghost button--sm" disabled={disabled}
          onClick={() => rediscover(page, selected && disconnected)}>{t(selected && disconnected ? "chat.targets.reconnect" : "chat.targets.add")}</button>
        <button type="button" className="button button--ghost button--sm" disabled={working}
          aria-label={t("chat.targets.revoke") + " · " + label} onClick={() => change("revoke", page.mode, page)}>{t("chat.targets.revoke")}</button>
      </div>;
    })}
    {targets.available.includes("sandbox") && <button type="button" className="button button--ghost button--sm" disabled={working}
      onClick={() => change("revoke", "sandbox")}>{t("chat.targets.revoke")} · {t("chat.targets.sandbox")}</button>}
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
