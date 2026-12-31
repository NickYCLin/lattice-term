import { invoke } from "@tauri-apps/api/core";
import { useEffect, useRef, useState } from "react";
import { BrowserHistory } from "./BrowserHistory";
import { useI18n } from "../../i18n/context";

export type Mode = "embedded" | "local" | "remote" | "sandbox";
interface SharedPage { mode: "local" | "remote"; tabId: string; label: string }
export interface Targets { active: Mode; available: Mode[]; tabId?: string | null; pages?: SharedPage[] }
interface SshHost { id: string; name: string; group: string }
interface Choice { id: string; title: string; url: string }
interface Discovery { action: "discover" | "rediscover"; args: { mode: "local" | "remote" } & Record<string, unknown> }
interface Props {
  threadId: string;
  targets: Targets;
  windows: boolean;
  initialLocalPicker?: boolean;
  disabled: boolean;
  working: boolean;
  disconnected: boolean;
  act: (work: () => Promise<void>, priority?: "revoke") => Promise<void>;
  onChange: (targets: Targets) => void;
}

export function BrowserTargets({ threadId, targets, initialLocalPicker, windows, disabled, working, disconnected, act, onChange }: Props) {
  const { t } = useI18n();
  const [editing, setEditing] = useState<"local" | "remote" | null>(initialLocalPicker ? "local" : null);
  const [port, setPort] = useState("");
  const [hosts, setHosts] = useState<SshHost[]>([]);
  const [connecting, setConnecting] = useState(false);
  const [choices, setChoices] = useState<Choice[]>([]);
  const [source, setSource] = useState<Discovery | null>(null);
  const [expired, setExpired] = useState(false);
  const revision = useRef(0);
  const call = <Result,>(action: string, args: Record<string, unknown>) =>
    invoke<Result>("chat_browser_action", { threadId, action, args });
  useEffect(() => () => {
    revision.current++;
    void invoke("chat_browser_action", { threadId, action: "cancel_discovery", args: {} }).catch(() => {});
  }, [threadId]);
  useEffect(() => {
    if (!choices.length) return;
    const expiry = setTimeout(() => { setChoices([]); setExpired(true); }, 120_000);
    return () => clearTimeout(expiry);
  }, [choices]);
  function edit(mode: "local" | "remote") {
    reset(mode);
    if (mode === "remote") {
      setHosts([]);
      void act(async () => setHosts(await call<SshHost[]>("ssh_profiles", {})));
    }
  }
  function discover(connection: { product: string } | { profileId: string } | { port: number }) {
    if (!editing) return;
    readPages({ action: "discover", args: { mode: editing, ...connection } }, editing === "local" && "product" in connection);
  }
  function readPages(request: Discovery, autoAttach = false) {
    void act(async () => {
      const current = ++revision.current;
      setEditing(request.args.mode);
      if (!("port" in request.args)) setPort("");
      setSource(request);
      setExpired(false);
      setChoices([]);
      setConnecting(true);
      try {
        const pages = await call<Choice[]>(request.action, request.args);
        if (current !== revision.current) return;
        const [onlyPage] = pages;
        if (autoAttach && pages.length === 1 && onlyPage) {
          await applyChange("attach", "local", onlyPage);
        } else {
          setChoices(pages);
        }
      } finally {
        setConnecting(false);
      }
    });
  }
  function reset(mode: typeof editing) {
    revision.current++;
    setSource(null);
    setExpired(false);
    if (choices.length) void call("cancel_discovery", {}).catch(() => {});
    setEditing(mode);
    setPort("");
    setChoices([]);
  }
  function rediscover(page: SharedPage, replace: boolean) {
    readPages({ action: "rediscover", args: { mode: page.mode, tabId: page.tabId, ...(replace ? { replace: true } : {}) } });
  }
  async function applyChange(action: string, mode: Mode, page?: Choice | SharedPage) {
    const next = await call<Targets>(action, page && "id" in page ? { mode, tabId: page.id, url: page.url } : page ? { mode, tabId: page.tabId } : { mode });
    reset(null);
    onChange(next);
  }
  function change(action: string, mode: Mode, page?: Choice | SharedPage) {
    void act(() => applyChange(action, mode, page), action === "revoke" || action === "disconnect" ? "revoke" : undefined);
  }
  const modes: Mode[] = ["embedded", "local", ...(windows ? ["sandbox" as const] : []), "remote"];
  return <>
    <div className="chat-tools__toolbar" role="group" aria-label={t("chat.targets.title")}>
      {modes.map(mode => <button key={mode} type="button" className="button button--ghost button--sm"
        aria-pressed={targets.active === mode} disabled={disabled}
        onClick={() => {
          if ((mode === "local" || mode === "remote") && targets.pages?.some(page => page.mode === mode)) edit(mode);
          else if (targets.available.includes(mode)) change("select", mode);
          else if (mode === "sandbox") change("attach", mode);
          else if (mode !== "embedded") edit(mode);
        }}>{t(`chat.targets.${mode}`)}</button>)}
      {targets.available.length > 1 && <button type="button" disabled={working} className="button button--ghost button--sm" onClick={() => change("disconnect", "embedded")}>{t("chat.targets.disconnect")}</button>}
      <BrowserHistory key={threadId} threadId={threadId} />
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
      {editing === "remote" && hosts.length > 0 && <div className="chat-tools__toolbar">
        {hosts.map(host => <button key={host.id} type="button" disabled={disabled} className="button button--secondary button--sm"
          onClick={() => discover({ profileId: host.id })}>SSH · {[host.group, host.name].filter(Boolean).join(" / ")}</button>)}
      </div>}
      <form className="chat-tools__toolbar" onSubmit={event => { event.preventDefault(); discover({ port: Number(port) }); }}>
        {editing === "local" && <>
          <button type="button" className="button button--ghost button--sm" disabled={disabled} onClick={() => discover({ product: "chrome" })}>Chrome</button>
          <button type="button" className="button button--ghost button--sm" disabled={disabled} onClick={() => discover({ product: "edge" })}>Edge</button>
        </>}
        <input className="input" type="number" min={1024} max={65535} required disabled={disabled} value={port}
          aria-label={t("chat.targets.port")} placeholder={t("chat.targets.port")} onChange={event => { if (source) reset(editing); setPort(event.target.value); }} />
        <button className="button button--secondary button--sm" disabled={disabled}>{t("chat.targets.read")}</button>
        {source && <button type="button" className="button button--ghost button--sm" disabled={disabled} onClick={() => readPages(source)}>{t("chat.targets.refresh")}</button>}
        <button type="button" className="button button--ghost button--sm" disabled={disabled} onClick={() => reset(null)}>{t("chat.tools.close")}</button>
      </form>
      {(connecting || expired || choices.length > 0) && <p role="status" className="chat-settings__hint">{t(connecting ? "chat.targets.connecting" : expired ? "chat.targets.expired" : "chat.targets.ready")}</p>}
      {choices.map(page => <button key={page.id} type="button" className="button button--ghost button--sm" disabled={disabled}
        title={page.url} onClick={() => change("attach", editing, page)}>{editing === "remote" && `${t("chat.targets.share")} · `}{new URL(page.url).host || page.url}{page.title && ` · ${page.title.slice(0, 45)}`}</button>)}
    </>}
  </>;
}
