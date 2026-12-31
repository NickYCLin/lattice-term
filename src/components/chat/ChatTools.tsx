import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent, MouseEvent, PointerEvent } from "react";
import { invoke } from "@tauri-apps/api/core";
import { useCliProxySettings } from "../../app/useCliProxyApi";
import { useI18n } from "../../i18n/context";
import { ChatImageStrip } from "./ChatImagePreviews";
import { ExternalBrowserAccess } from "./ExternalBrowserAccess";
import { BrowserTargets, type Targets } from "./BrowserTargets";
interface BrowserTab { id: string; url: string; title: string }
interface Frame { disconnected?: boolean; route?: Targets; notice?: string | null; image: string | null; width: number; height: number; fingerprint?: string; url?: string; title?: string; tabId?: string; tabs?: BrowserTab[] }
const browserKeys = new Set(["Insert", "Enter", "Tab", "Escape", "Backspace", "Delete", "Home", "End", "PageUp", "PageDown", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);

function modifiers(event: Pick<MouseEvent, "ctrlKey" | "altKey" | "shiftKey">) {
  return { ...(event.ctrlKey && { ctrl: true }), ...(event.altKey && { alt: true }), ...(event.shiftKey && { shift: true }) };
}

function browserPoint(image: HTMLImageElement, frame: Frame, clientX: number, clientY: number) {
  const rect = image.getBoundingClientRect();
  if (!rect.width || !rect.height || !frame.width || !frame.height) return;
  return {
    x: Math.max(0, Math.min(frame.width - 1, Math.floor((clientX - rect.left) * frame.width / rect.width))),
    y: Math.max(0, Math.min(frame.height - 1, Math.floor((clientY - rect.top) * frame.height / rect.height))),
  };
}
export function ChatTools({ threadId, directory, busy, assistantTools, browserEnabled, onBrowserEnabled, onClose }: { threadId: string; directory: string; busy: boolean; assistantTools: boolean; browserEnabled: boolean; onBrowserEnabled?: (enabled: boolean) => void; onClose: () => void }) {
  const { t } = useI18n(); const { proxies } = useCliProxySettings();
  const [tab, setTab] = useState<"browser" | "computer" | "images">("browser");
  const [openLocalPicker, setOpenLocalPicker] = useState(false);
  const [frames, setFrames] = useState<Partial<Record<"browser" | "computer", Frame>>>({});
  const [targets, setTargets] = useState<Targets>({ active: "embedded", available: ["embedded"] });
  const sandbox = targets.active === "sandbox";
  function changeTargets(next: Targets) {
    browserInput.current = { tail: Promise.resolve(), pending: 0 };
    waiting.current = false;
    setWaitingForInput(false);
    setTargets(next);
    setFrames(current => ({ ...current, browser: undefined }));
    setUrlDraft(null);
    setText("");
  }
  const [computer, setComputer] = useState(false); const [configured, setConfigured] = useState(false);
  const [isolated, setIsolated] = useState<boolean | null>(null);
  const [urlDraft, setUrlDraft] = useState<string | null>(null); const [text, setText] = useState("");
  const [proxyId, setProxyId] = useState(proxies[0]?.id ?? ""); const [model, setModel] = useState(""); const [prompt, setPrompt] = useState(""); const [image, setImage] = useState("");
  const [working, setWorking] = useState(false); const [error, setError] = useState(""); const [notice, setNotice] = useState("");
  const [expanded, setExpanded] = useState(false);
  const [browserImage, setBrowserImage] = useState<HTMLImageElement | null>(null);
  const dragStart = useRef<{ x: number; y: number; tabId: string; pointerId: number; button: string; modifiers: ReturnType<typeof modifiers> } | null>(null);
  const pointerTab = useRef<string | null>(null);
  const dragged = useRef(false);
  const lastHover = useRef(0);
  const wheelHandler = useRef<(event: WheelEvent) => void>(() => {});
  const browserInput = useRef({ tail: Promise.resolve(), pending: 0 });
  const [waitingForInput, setWaitingForInput] = useState(false);
  const waiting = useRef(false);
  const previewRevision = useRef(0);
  const browserBusy = useRef(busy); browserBusy.current = busy;
  const mounted = useRef(true); const lock = useRef(false); const frameRef = useRef(frames); frameRef.current = frames;
  useEffect(() => { mounted.current = true; void invoke<{ computer: boolean; isolated: boolean; images: boolean; imageSource?: { proxyId: string; model: string } | null }>("chat_tools_status", { threadId }).then(status => { if (mounted.current) { setIsolated(status.isolated === true); setComputer(status.computer); setConfigured(status.images); if (status.imageSource) { setProxyId(status.imageSource.proxyId); setModel(status.imageSource.model); } } }).catch(() => {}); return () => { mounted.current = false; }; }, [threadId]);
  useEffect(() => { if (isolated !== false) return; const stopComputer = () => { setComputer(false); setFrames(current => ({ ...current, computer: undefined })); void invoke("chat_computer_enable", { threadId, enabled: false }).catch(() => {}); }; window.addEventListener("focus", stopComputer); return () => window.removeEventListener("focus", stopComputer); }, [threadId, isolated]);
  async function act(action: () => Promise<void>, priority?: "revoke") {
    if (lock.current || (waiting.current && !priority)) return;
    const queue = browserInput.current;
    if (priority === "revoke") {
      browserInput.current = { tail: Promise.resolve(), pending: 0 };
      waiting.current = false;
      setWaitingForInput(false);
    } else if (queue.pending) {
      const originalTab = frameRef.current.browser?.tabId;
      waiting.current = true;
      setWaitingForInput(true);
      await queue.tail;
      if (!mounted.current || queue !== browserInput.current) return;
      waiting.current = false;
      setWaitingForInput(false);
      if (browserBusy.current || frameRef.current.browser?.tabId !== originalTab) return;
    }
    lock.current = true; previewRevision.current++; setWorking(true); setError(""); setNotice("");
    try { await action(); } catch (reason) { if (mounted.current) setError(String(reason)); } finally { lock.current = false; if (mounted.current) setWorking(false); }
  }
  async function command(target: "browser" | "computer", action: string, args: Record<string, unknown> = {}) {
    const tabId = target === "browser" ? frameRef.current.browser?.tabId : undefined;
    const frame = await invoke<Frame>(target === "browser" ? "chat_browser_action" : "chat_computer_action", { threadId, action, args: { tabId, ...(target === "browser" ? { mode: targets.active } : {}), ...args, ...(target === "computer" && action !== "capture" ? { fingerprint: frameRef.current.computer?.fingerprint } : {}) } });
    if (!mounted.current || !frame || args.inputOnly) return;
    if (frame.notice) setNotice(frame.notice);
    if (target === "browser" || frame.image) setFrames(current => ({ ...current, [target]: frame }));
    if (target === "browser" && ["navigate", "back", "forward", "open", "new_tab", "activate_tab", "close_tab"].includes(action)) setUrlDraft(null);
  }
  useEffect(() => {
    if (tab !== "browser") return;
    let active = true; let timer: ReturnType<typeof setTimeout>;
    async function refresh() {
      try {
        if (lock.current) return;
        const revision = previewRevision.current;
        const frame = await invoke<Frame>("chat_browser_action", { threadId, action: "preview", args: {} }).catch(() => null);
        if (!active || !frame || revision !== previewRevision.current) return;
        if (frame.route && (frame.route.active !== targets.active || frame.route.tabId !== targets.tabId)) changeTargets(frame.route);
        else if (frame.route) setTargets(frame.route);
        setFrames(current => ({ ...current, browser: frame }));
      } finally {
        if (active) timer = setTimeout(() => void refresh(), 1500);
      }
    }
    void refresh(); return () => { active = false; clearTimeout(timer); };
  }, [tab, threadId, targets.active, targets.tabId]);
  const frame = tab === "images" ? undefined : frames[tab];
  const browserTabs = frames.browser?.tabs ?? [];
  const url = urlDraft ?? (frames.browser?.url === "about:blank" ? "" : frames.browser?.url ?? "");
  const blocked = busy || working || waitingForInput;
  const unavailable = blocked || (tab === "browser" ? !frame?.tabId : !computer);
  function queueBrowserInput(action: string, args: Record<string, unknown>) {
    const queue = browserInput.current;
    if (lock.current || waiting.current || !frame?.tabId) return;
    // Keep keyboard input ordered even when the IPC round trip is slow.
    if (queue.pending >= 1024) {
      setError(t("chat.tools.inputFull"));
      return;
    }
    const tabId = frame.tabId;
    queue.pending++;
    queue.tail = queue.tail.then(async () => {
      if (queue !== browserInput.current || !mounted.current || browserBusy.current || frameRef.current.browser?.tabId !== tabId) return;
      await command("browser", action, { ...args, tabId, inputOnly: true });
    }).catch(reason => {
      if (mounted.current && queue === browserInput.current) setError(String(reason));
    }).finally(() => { queue.pending--; });
  }
  wheelHandler.current = event => {
    if (event.ctrlKey || event.metaKey || unavailable || !frame || !browserImage) return;
    const point = browserPoint(browserImage, frame, event.clientX, event.clientY);
    if (!point) return;
    event.preventDefault();
    const scale = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? frame.height : 1;
    const limit = (delta: number) => Math.max(-2400, Math.min(2400, delta * scale));
    queueBrowserInput("scroll", { ...point, ...modifiers(event), delta: limit(event.deltaY), deltaX: limit(event.deltaX) });
  };
  useEffect(() => {
    if (!browserImage) return;
    const onWheel = (event: WheelEvent) => wheelHandler.current(event);
    browserImage.addEventListener("wheel", onWheel, { passive: false });
    return () => browserImage.removeEventListener("wheel", onWheel);
  }, [browserImage]);

  function pointerBrowser(event: PointerEvent<HTMLImageElement>) {
    if (unavailable || !frame?.tabId || !event.isPrimary) return;
    const point = browserPoint(event.currentTarget, frame, event.clientX, event.clientY);
    if (!point) return;
    if (event.type === "pointerdown") {
      dragged.current = false;
      pointerTab.current = frame.tabId;
      event.currentTarget.focus();
      const button = ["left", "middle", "right"][event.button];
      if (!button) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      dragStart.current = { ...point, tabId: frame.tabId, pointerId: event.pointerId, button, modifiers: modifiers(event) };
    } else if (event.type === "pointerup") {
      const start = dragStart.current;
      dragStart.current = null;
      if (!start || start.pointerId !== event.pointerId || start.tabId !== frame.tabId) return;
      if (Math.hypot(point.x - start.x, point.y - start.y) >= 5) {
        dragged.current = true;
        queueBrowserInput("drag", { button: start.button, ...start.modifiers, x: start.x, y: start.y, toX: point.x, toY: point.y });
      }
    } else if (!event.buttons && !browserInput.current.pending && performance.now() - lastHover.current >= 150) {
      lastHover.current = performance.now();
      queueBrowserInput("move", { ...point, ...modifiers(event) });
    }
  }

  function clickBrowser(event: MouseEvent<HTMLImageElement>) {
    event.preventDefault();
    if (!frame || unavailable || pointerTab.current !== frame.tabId || dragged.current || event.button > 2) return;
    const point = browserPoint(event.currentTarget, frame, event.clientX, event.clientY);
    if (!point) return;
    const button = ["left", "middle", "right"][event.button];
    queueBrowserInput("click", { ...point, ...modifiers(event), button, ...(event.detail === 2 ? { secondClick: true } : {}) });
  }

  function keyBrowser(event: KeyboardEvent<HTMLImageElement>) {
    if (unavailable || event.nativeEvent.isComposing || event.metaKey || (event.key === "Tab" && event.shiftKey)) return;
    if (event.ctrlKey && event.key.toLowerCase() === "v") return;
    if (browserKeys.has(event.key) || /^(?:[ -~]|F(?:[1-9]|1[0-2]))$/.test(event.key)) {
      event.preventDefault();
      event.stopPropagation();
      queueBrowserInput("key", { key: event.key, ...modifiers(event) });
    } else if (!event.ctrlKey && !event.altKey && [...event.key].length === 1) {
      event.preventDefault();
      queueBrowserInput("type", { text: event.key });
    }
  }
  return <section className="chat-tools" aria-label={t("chat.tools.title")}>
    <header><div role="tablist">{(["browser", "computer", "images"] as const).map(id => <button type="button" key={id} role="tab" aria-selected={tab === id} className="button button--ghost button--sm" onClick={() => { setOpenLocalPicker(false); setTab(id); setError(""); }}>{t(`chat.tools.${id}`)}</button>)}</div><button type="button" className="button button--ghost button--sm" onClick={onClose}>{t("chat.tools.close")}</button></header>
    {!assistantTools && <p className="chat-settings__hint">{t("chat.tools.nativeOnly")}</p>}
    {tab === "browser" && assistantTools && onBrowserEnabled && <label className="chat-tools__permission"><input type="checkbox" checked={browserEnabled} disabled={blocked} onChange={event => onBrowserEnabled(event.target.checked)} />{t("chat.tools.browserGrant")}</label>}
    {tab === "browser" && <ExternalBrowserAccess key={threadId} threadId={threadId} />}
    {tab === "browser" && <BrowserTargets initialLocalPicker={openLocalPicker} disconnected={frames.browser?.disconnected === true} threadId={threadId} targets={targets} windows={isolated === true && computer} working={working} disabled={blocked} act={act} onChange={changeTargets} />}
    {error && <p role="alert" className="field__error">{error}</p>}{notice && <p role="status">{notice}</p>}
    {tab === "browser" && targets.active === "embedded" && <div className="chat-tools__toolbar" role="group" aria-label={t("chat.tools.browserTabs")}>
      {browserTabs.map(page => <button key={page.id} type="button" className="button button--ghost button--sm" title={page.url} aria-pressed={page.id === frame?.tabId} disabled={blocked} onClick={() => void act(() => command("browser", "activate_tab", { tabId: page.id }))}>{(page.title || (page.url !== "about:blank" && page.url) || t("chat.tools.newTab")).slice(0, 48)}</button>)}
      <button type="button" className="button button--ghost button--sm" disabled={blocked} onClick={() => void act(() => command("browser", browserTabs.length ? "new_tab" : "open"))}>＋ {t(browserTabs.length ? "chat.tools.newTab" : "chat.tools.openBrowser")}</button>
      {browserTabs.length > 1 && <button type="button" className="button button--ghost button--sm" disabled={unavailable} onClick={() => void act(() => command("browser", "close_tab"))}>{t("chat.tools.closeTab")}</button>}
    </div>}
    {tab === "browser" && <form className="chat-tools__toolbar" onSubmit={event => { event.preventDefault(); if (!busy) void act(() => command("browser", "navigate", { url })); }}>
      <button type="button" className="button button--ghost button--sm" disabled={unavailable} aria-label={t("chat.tools.back")} onClick={() => void act(() => command("browser", "back"))}>←</button>
      <button type="button" className="button button--ghost button--sm" disabled={unavailable} aria-label={t("chat.tools.forward")} onClick={() => void act(() => command("browser", "forward"))}>→</button>
      <input className="input" type="url" value={url} onChange={event => setUrlDraft(event.target.value)} disabled={blocked} aria-label={t("chat.tools.url")} placeholder="https://example.com" required />
      <button className="button button--secondary button--sm" disabled={blocked}>{t("chat.tools.go")}</button>
      {targets.active !== "embedded" && <button type="button" className="button button--ghost button--sm" disabled={unavailable} onClick={() => void act(() => command("browser", "foreground"))}>{t("chat.tools.foreground")}</button>}
      <button type="button" className="button button--ghost button--sm" disabled={blocked || (!sandbox && unavailable)} onClick={() => void act(() => command("browser", sandbox ? "screenshot" : "reload"))}>{t(sandbox ? "chat.targets.capture" : "chat.tools.reload")}</button>
      {targets.active === "embedded" && browserTabs.length > 0 && <button type="button" className="button button--ghost button--sm" disabled={blocked} onClick={() => void act(async () => { await invoke("chat_browser_action", { threadId, action: "close", args: {} }); changeTargets({ active: "embedded", available: ["embedded"] }); })}>{t("chat.tools.stopBrowser")}</button>}
    </form>}
    {tab === "computer" && isolated === false && <label className="chat-tools__permission"><input type="checkbox" checked={computer} disabled={working || !assistantTools} onChange={event => { const enabled = event.target.checked; void act(async () => { await invoke("chat_computer_enable", { threadId, enabled, startNow: busy }); setComputer(enabled); if (!enabled) setFrames(current => ({ ...current, computer: undefined })); }); }} />{t("chat.tools.computerGrant")}</label>}
    {tab === "computer" && isolated !== null && <p className="chat-settings__hint">{t(isolated ? "chat.tools.sandboxHint" : "chat.tools.computerHint")}</p>}
    {tab === "computer" && isolated && <button type="button" className="button button--secondary button--sm" disabled={blocked}
      onClick={() => { setOpenLocalPicker(true); setTab("browser"); setError(""); }}>{t("chat.tools.shareLocal")}</button>}
    {tab === "browser" && <>
      <div className="chat-tools__toolbar">
        <p className="chat-settings__hint">{frame?.notice || t(sandbox ? "chat.targets.sandboxHint" : targets.active === "embedded" ? "chat.tools.browserHint" : "chat.targets.scope")}</p>
        {frame?.image && <button type="button" className="button button--ghost button--sm" aria-pressed={expanded} onClick={() => setExpanded(value => !value)}>{t("chat.tools.expandBrowser")}</button>}
      </div>
      <div className={`chat-tools__screen${expanded ? " chat-tools__screen--expanded" : ""}`}>{frame?.image ? <img ref={setBrowserImage} src={`data:image/jpeg;base64,${frame.image}`} alt={frame.title || t("chat.tools.browser")} tabIndex={0} style={{ width: `min(100%, calc(var(--browser-preview-height) * ${frame.width / frame.height}))` }}
        draggable={false} onPointerDown={pointerBrowser} onPointerUp={pointerBrowser} onPointerMove={pointerBrowser}
        onLostPointerCapture={() => { dragStart.current = null; }} onContextMenu={event => event.preventDefault()}
        onClick={clickBrowser} onAuxClick={clickBrowser} onKeyDown={keyBrowser} onPaste={event => {
          if (unavailable) return;
          const pasted = event.clipboardData.getData("text/plain");
          if (pasted) { event.preventDefault(); queueBrowserInput("type", { text: pasted }); }
        }} /> : <p>{t("chat.tools.noFrame")}</p>}</div>
      <form className="chat-tools__toolbar" onSubmit={event => { event.preventDefault(); if (!unavailable && text) void act(async () => { await command(tab, "type", { text }); setText(""); }); }}>
        <input className="input" value={text} onChange={event => setText(event.target.value)} disabled={unavailable} aria-label={t("chat.tools.type")} placeholder={t("chat.tools.type")} />
        <button className="button button--secondary button--sm" disabled={unavailable || !text}>{t("chat.tools.sendText")}</button>
        <button type="button" className="button button--ghost button--sm" disabled={unavailable} onClick={() => tab === "browser" ? queueBrowserInput("key", { key: "Enter" }) : void act(() => command(tab, "key", { key: "Enter" }))}>Enter</button>
        {[-1, 1].map(direction => <button key={direction} type="button" className="button button--ghost button--sm" disabled={unavailable} aria-label={t(direction < 0 ? "chat.tools.scrollUp" : "chat.tools.scrollDown")} onClick={() => tab === "browser" ? queueBrowserInput("scroll", { delta: direction * 500 }) : void act(() => command(tab, "scroll", { units: direction * 3 }))}>{direction < 0 ? "↑" : "↓"}</button>)}
      </form>
    </>}
    {tab === "images" && <>
      <p className="chat-settings__hint">{t("chat.tools.imageHint")}</p>
      <form className="chat-tools__toolbar" onSubmit={event => { event.preventDefault(); const source = proxies.find(proxy => proxy.id === proxyId); if (source) void act(async () => { await invoke("chat_image_configure", { threadId, source: { baseUrl: source.baseUrl, proxyId: source.id, model } }); setConfigured(true); setNotice(t("chat.tools.configured")); }); }}>
        <select className="input" value={proxyId} onChange={event => setProxyId(event.target.value)} disabled={blocked} aria-label={t("chat.tools.imageSource")}><option value="">{t("chat.tools.selectSource")}</option>{proxies.map(proxy => <option key={proxy.id} value={proxy.id}>{proxy.label || proxy.baseUrl}</option>)}</select>
        <input className="input" value={model} onChange={event => setModel(event.target.value)} disabled={blocked} aria-label={t("chat.tools.imageModel")} placeholder={t("chat.tools.imageModel")} required />
        <button className="button button--secondary button--sm" disabled={blocked || !proxyId || !model.trim()}>{t("chat.tools.configure")}</button>
        {configured && <button type="button" className="button button--ghost button--sm" disabled={blocked} onClick={() => void act(async () => { await invoke("chat_image_configure", { threadId, source: null }); setConfigured(false); })}>{t("chat.tools.disableImages")}</button>}
      </form>
      <form onSubmit={event => { event.preventDefault(); if (!busy && configured) void act(async () => { const result = await invoke<{ path: string }>("chat_image_generate", { threadId, prompt }); setImage(result.path); setNotice(t("chat.tools.generated")); }); }}>
        <textarea className="input" value={prompt} onChange={event => setPrompt(event.target.value)} disabled={blocked || !configured} placeholder={t("chat.tools.imagePrompt")} aria-label={t("chat.tools.imagePrompt")} rows={3} />
        <button className="button button--primary button--sm" disabled={blocked || !configured || !prompt.trim()}>{t(working ? "chat.tools.generating" : "chat.tools.generate")}</button>
      </form>
      {image && <ChatImageStrip paths={[image]} workingDirectory={directory} threadId={threadId} captions={false} />}
    </>}
  </section>;
}
