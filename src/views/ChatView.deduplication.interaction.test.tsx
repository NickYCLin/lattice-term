import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { invoke } from "@tauri-apps/api/core";
import { ChatTools } from "../components/chat/ChatTools";
import { allNodes, installHostDom, props } from "../components/agents/testFixtures/interactionDom";
import { fakeAgentApi, fakeAutomationsApi, fakeChatApi, fakeThread, installFakeStorage } from "../app/testFixtures/agentApis";
import { I18nProvider } from "../i18n";
import { ChatView } from "./ChatView";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn().mockResolvedValue(null), convertFileSrc: (path: string) => path }));
vi.mock("@tauri-apps/api/event", () => ({ listen: async () => () => {} }));
afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks(); });

it("opens local tab selection from the sandbox without granting access", async () => {
  const restore = installFakeStorage();
  const host = installHostDom();
  const root = createRoot(host as unknown as Element);
  const grant = vi.fn();
  vi.mocked(invoke).mockImplementation(async name => name === "chat_tools_status" ? { isolated: true } : null);
  const button = (title: string) => allNodes(host).find(node => node.tagName === "BUTTON" && node.textContent === title);
  try {
    await act(async () => root.render(<I18nProvider locale="zh-TW"><ChatTools threadId="t1" directory="" busy={false} assistantTools browserEnabled={false} onBrowserEnabled={grant} onClose={() => {}} /></I18nProvider>));
    await act(async () => props(button("電腦控制")!).onClick());
    await act(async () => props(button("選擇本機 Chrome 或 Edge 分頁")!).onClick());
    expect(button("Chrome")).toBeDefined();
    expect(button("Edge")).toBeDefined();
    expect(grant).not.toHaveBeenCalled();
    expect(invoke).not.toHaveBeenCalledWith("chat_browser_action", expect.objectContaining({ action: expect.stringMatching(/^(discover|attach)$/) }));
  } finally {
    await act(async () => root.unmount());
    restore();
  }
});

it("can revoke the external browser while the assistant is working", async () => {
  const restore = installFakeStorage();
  const host = installHostDom();
  const root = createRoot(host as unknown as Element);
  vi.mocked(invoke).mockImplementation(async (name, args) => {
    if (name !== "chat_external_browser") return {};
    return args && "action" in args && args.action === "grant";
  });
  const button = (title: string) => allNodes(host).find(node => node.tagName === "BUTTON" && node.textContent === title);
  try {
    await act(async () => root.render(<I18nProvider locale="zh-TW"><ChatTools threadId="t1" directory="" busy assistantTools={false} browserEnabled={false} onClose={() => {}} /></I18nProvider>));
    expect(button("停止外部 CLI 存取")).toBeUndefined();
    await act(async () => props(button("授權並複製設定")!).onClick());
    expect(invoke).toHaveBeenCalledWith("chat_external_browser", { threadId: "t1", action: "grant" });
    expect(props(button("停止外部 CLI 存取")!).disabled).toBe(false);
    await act(async () => props(button("停止外部 CLI 存取")!).onClick());
    expect(invoke).toHaveBeenCalledWith("chat_external_browser", { threadId: "t1", action: "revoke" });
    expect(button("停止外部 CLI 存取")).toBeUndefined();
  } finally {
    await act(async () => root.unmount());
    restore();
  }
});

it("keeps browser controls usable during polling and ignores stale preview frames", async () => {
  const restore = installFakeStorage();
  const host = installHostDom();
  const root = createRoot(host as unknown as Element);
  vi.useFakeTimers();
  let finishPreview: (frame: unknown) => void = () => {};
  let previewCount = 0;
  const tabs = [{ id: "A", url: "https://example.com", title: "First page" }, { id: "B", url: "https://example.org", title: "Second page" }];
  vi.mocked(invoke).mockImplementation(async (name, args) => {
    if (name !== "chat_browser_action") return {};
    if (args && "args" in args && (args.args as { inputOnly?: boolean } | undefined)?.inputOnly) return null;
    if (args && "action" in args && args.action === "preview" && ++previewCount === 2) {
      return new Promise(resolve => { finishPreview = resolve; });
    }
    const tab = args && "action" in args && args.action === "activate_tab" ? tabs[0] : tabs[1];
    return { ...tab, tabId: tab.id, tabs, image: "frame", width: 1280, height: 800 };
  });
  const render = (busy: boolean) => root.render(<I18nProvider locale="zh-TW"><ChatTools threadId="t1" directory="" busy={busy} assistantTools browserEnabled onClose={() => {}} /></I18nProvider>);
  const tabButton = (title: string) => allNodes(host).find(node => node.tagName === "BUTTON" && node.textContent === title)!;
  try {
    await act(async () => render(true));
    expect(invoke).toHaveBeenCalledWith("chat_browser_action", expect.objectContaining({ action: "preview" }));
    expect(props(tabButton("Second page"))["aria-pressed"]).toBe(true);
    expect(props(tabButton("First page")).disabled).toBe(true);
    await act(async () => render(false));
    await act(async () => { await vi.advanceTimersByTimeAsync(1500); });
    expect(previewCount).toBe(2);
    expect(props(tabButton("First page")).disabled).toBe(false);
    await act(async () => props(tabButton("First page")).onClick());
    expect(invoke).toHaveBeenCalledWith("chat_browser_action", { threadId: "t1", action: "activate_tab", args: { mode: "embedded", tabId: "A" } });
    expect(props(tabButton("First page"))["aria-pressed"]).toBe(true);
    await act(async () => finishPreview({ ...tabs[1], tabId: "B", tabs, image: "stale", width: 1280, height: 800 }));
    expect(props(tabButton("First page"))["aria-pressed"]).toBe(true);
    await act(async () => props(tabButton("放大預覽")).onClick());
    expect(props(tabButton("放大預覽"))["aria-pressed"]).toBe(true);
    const screen = allNodes(host).find(node => node.tagName === "IMG")!;
    const pressed = (key: string, ctrlKey = false) => props(screen).onKeyDown({ key, ctrlKey, stopPropagation: vi.fn(), nativeEvent: {}, preventDefault: vi.fn() });
    await act(async () => {
      const pointer = { isPrimary: true, pointerId: 4, clientX: 20, clientY: 10, button: 0, preventDefault: vi.fn(),
        currentTarget: { focus: vi.fn(), setPointerCapture: vi.fn(), getBoundingClientRect: () => ({ width: 640, height: 400, left: 0, top: 0 }) } };
      props(screen).onPointerDown({ ...pointer, type: "pointerdown", button: 1, shiftKey: true });
      props(screen).onPointerUp({ ...pointer, type: "pointerup", clientX: 80 });
      props(screen).onClick(pointer);
      props(screen).onPointerDown({ ...pointer, type: "pointerdown", button: 2 });
      props(screen).onAuxClick({ ...pointer, button: 2 });
      pressed("A");
      pressed("?");
      pressed("b");
      pressed("Delete");
      pressed("a", true);
      props(screen).onPaste({ clipboardData: { getData: () => "測試" }, preventDefault: vi.fn() });
    });
    const inputs = vi.mocked(invoke).mock.calls.flatMap(([, args]) => {
      if (!args || !("args" in args) || !(args.args as { inputOnly?: boolean } | undefined)?.inputOnly) return [];
      return [["action" in args ? args.action : undefined, args.args]];
    });
    expect(inputs).toEqual([
      ["drag", { button: "middle", shift: true, mode: "embedded", tabId: "A", inputOnly: true, x: 40, y: 20, toX: 160, toY: 20 }],
      ["click", { mode: "embedded", tabId: "A", inputOnly: true, x: 40, y: 20, button: "right" }],
      ["key", { mode: "embedded", tabId: "A", inputOnly: true, key: "A" }],
      ["key", { mode: "embedded", tabId: "A", inputOnly: true, key: "?" }],
      ["key", { mode: "embedded", tabId: "A", inputOnly: true, key: "b" }],
      ["key", { mode: "embedded", tabId: "A", inputOnly: true, key: "Delete" }],
      ["key", { mode: "embedded", tabId: "A", inputOnly: true, key: "a", ctrl: true }],
      ["type", { mode: "embedded", tabId: "A", inputOnly: true, text: "測試" }],
    ]);
    await act(async () => render(true));
    await act(async () => pressed("x"));
    expect(invoke).not.toHaveBeenCalledWith("chat_browser_action", expect.objectContaining({ args: expect.objectContaining({ key: "x" }) }));
  } finally {
    await act(async () => root.unmount());
    vi.useRealTimers();
    restore();
    vi.mocked(invoke).mockReset().mockResolvedValue(null);
  }
});

it("keeps preview polling, toolbar input and tab changes ordered during slow input", async () => {
  const restore = installFakeStorage();
  const host = installHostDom();
  const root = createRoot(host as unknown as Element);
  vi.useFakeTimers();
  const sent: string[] = [];
  let release!: () => void;
  let count = 0;
  const tabs = [{ id: "A", title: "First", url: "https://example.com" }, { id: "B", title: "Second", url: "https://example.org" }];
  vi.mocked(invoke).mockImplementation(async (_name, args) => {
    if (!args || !("action" in args)) return null;
    if (args.action === "preview") return { tabId: "A", tabs, image: "frame" + ++count, width: 800, height: 600 };
    if (args.action === "key") {
      sent.push((args.args as { key: string }).key);
      if (sent.length === 1) await new Promise<void>(resolve => { release = resolve; });
    }
    if (args.action === "activate_tab") sent.push("activate");
    return null;
  });
  const button = (label: string) => allNodes(host).find(node => node.tagName === "BUTTON" && node.textContent === label)!;
  try {
    await act(async () => root.render(<I18nProvider locale="zh-TW"><ChatTools threadId="t1" directory="" busy={false} assistantTools browserEnabled onClose={() => {}} /></I18nProvider>));
    const screen = allNodes(host).find(node => node.tagName === "IMG")!;
    const press = (key: string) => props(screen).onKeyDown({ key, nativeEvent: {}, stopPropagation: vi.fn(), preventDefault: vi.fn() });
    await act(async () => {
      press("a");
      props(button("Enter")).onClick();
      for (let i = 0; i < 80; i++) press("x");
    });
    await act(async () => { await vi.advanceTimersByTimeAsync(1500); });
    expect(props(screen).src).toContain("frame2");
    await act(async () => { props(button("Second")).onClick(); });
    expect(sent).toEqual(["a"]);
    await act(async () => release());
    expect(sent).toEqual(["a", "Enter", ...Array(80).fill("x"), "activate"]);
  } finally {
    await act(async () => root.unmount());
    vi.useRealTimers();
    restore();
  }
});

it.each(["解除分享", "中斷所有分享"])("%s cancels queued keys without waiting for an in-flight key", async label => {
  const restore = installFakeStorage();
  const host = installHostDom();
  const root = createRoot(host as unknown as Element);
  const route = { active: "local", available: ["embedded", "local"], tabId: "A", pages: [{ mode: "local", tabId: "A", label: "Example" }] };
  let finish!: () => void;
  const key = vi.fn(() => new Promise<void>(resolve => { finish = resolve; }));
  vi.mocked(invoke).mockImplementation(async (_name, args) => {
    if (!args || !("action" in args)) return null;
    if (args.action === "preview") return { route, image: "preview", tabId: "A", width: 800, height: 600 };
    if (args.action === "key") return key();
    return { active: "embedded", available: ["embedded"] };
  });
  try {
    await act(async () => root.render(<I18nProvider locale="zh-TW"><ChatTools threadId="t1" directory="" busy={false} assistantTools browserEnabled onClose={() => {}} /></I18nProvider>));
    const screen = allNodes(host).find(node => node.tagName === "IMG")!;
    await act(async () => {
      for (const value of ["Enter", "Tab"]) props(screen).onKeyDown({ key: value, stopPropagation: vi.fn(), nativeEvent: {}, preventDefault: vi.fn() });
    });
    expect(key).toHaveBeenCalledTimes(1);
    const button = (name: string) => allNodes(host).find(node => node.tagName === "BUTTON" && node.textContent === name)!;
    if (label === "解除分享") {
      await act(async () => { props(button("內建")).onClick(); });
      expect(props(button("內建")).disabled).toBe(true);
    }
    expect(props(button(label)).disabled).toBe(false);
    await act(async () => props(button(label)).onClick());
    expect(invoke).toHaveBeenCalledWith("chat_browser_action", expect.objectContaining({ action: label === "解除分享" ? "revoke" : "disconnect" }));
    await act(async () => finish());
    expect(key).toHaveBeenCalledTimes(1);
    expect(invoke).not.toHaveBeenCalledWith("chat_browser_action", expect.objectContaining({ action: "select" }));
  } finally {
    await act(async () => root.unmount());
    restore();
  }
});

it("refreshes expired choices without granting the remaining tab or attaching after close", async () => {
  const restore = installFakeStorage();
  const host = installHostDom();
  const root = createRoot(host as unknown as Element);
  const page = { id: "A", url: "https://example.org/", title: "Example" };
  let finish!: (pages: typeof page[]) => void;
  const discover = vi.fn().mockResolvedValueOnce([page, { ...page, id: "B", title: "Other" }])
    .mockResolvedValueOnce([page]).mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  vi.mocked(invoke).mockImplementation(async (_name, args) => {
    if (args && "action" in args && args.action === "discover") return discover(args.args);
    return null;
  });
  const click = (label: string) => act(async () => props(allNodes(host).find(node => node.tagName === "BUTTON" && node.textContent === label)!).onClick());
  vi.useFakeTimers();
  try {
    await act(async () => root.render(<I18nProvider locale="zh-TW"><ChatTools threadId="t1" directory="" busy={false} assistantTools browserEnabled onClose={() => {}} /></I18nProvider>));
    await click("本機");
    await click("Edge");
    expect(host.textContent).toContain("example.org · Other");
    await act(async () => { await vi.advanceTimersByTimeAsync(120_000); });
    expect(host.textContent).toContain("分頁清單已過期");
    expect(host.textContent).not.toContain("example.org");
    await click("重新整理分頁");
    expect(discover).toHaveBeenNthCalledWith(2, { mode: "local", product: "edge" });
    expect(host.textContent).toContain("example.org · Example");
    expect(host.textContent).not.toContain("分頁清單已過期");
    await click("Chrome");
    await act(async () => root.unmount());
    await act(async () => finish([page]));
    expect(invoke).not.toHaveBeenCalledWith("chat_browser_action", expect.objectContaining({ action: "attach" }));
  } finally {
    await act(async () => root.unmount());
    vi.useRealTimers();
    restore();
  }
});

it("shares only a selected browser tab and restores embedded controls on disconnect", async () => {
  const restore = installFakeStorage();
  const host = installHostDom();
  const root = createRoot(host as unknown as Element);
  const page = { id: "A", url: "https://example.org/", title: "Example" };
  const shared = { active: "local", available: ["embedded", "local"], tabId: "A", pages: [{ mode: "local", tabId: "A", label: "Example" }] };
  vi.mocked(invoke).mockImplementation(async (name, args) => {
    if (name === "chat_tools_status") return { isolated: true, computer: true };
    if (args && "action" in args) {
      if (args.action === "history") return [{ time: 1000, action: "type", assistant: true, ok: false }];
      if (args.action === "clear_history") return [];
      if (args.action === "ssh_profiles") return [{ id: "fixture", name: "Demo", group: "Lab" }];
      if (args.action === "discover") return (args.args as { product?: string }).product === "edge"
        ? [page, { ...page, id: "B", title: "Other" }]
        : [page];
      if (args.action === "preview") return { image: "preview", tabId: "A", width: 800, height: 600 };
      if (args.action === "screenshot") return { image: "sandbox", tabId: "edge-tab", width: 800, height: 600 };
      if (args.action === "attach" && "args" in args && (args.args as { mode: string }).mode === "sandbox") return { active: "sandbox", available: ["embedded", "sandbox"] };
      if (args.action === "rediscover") return [{ ...page, id: "B", title: "Other" }];
      if (args.action === "revoke") return shared;
      if (args.action === "attach") {
        if ("args" in args && (args.args as { tabId: string }).tabId === "B") return { ...shared, tabId: "B", pages: [{ mode: "local", tabId: "B", label: "Other" }, ...shared.pages] };
        return shared;
      }
      if (args.action === "disconnect") return { active: "embedded", available: ["embedded"] };
    }
    return { image: null, tabs: [] };
  });
  const button = (label: string) => allNodes(host).find(node => node.tagName === "BUTTON" && node.textContent.startsWith(label))!;
  const click = (label: string) => act(async () => props(button(label)).onClick());
  try {
    await act(async () => root.render(<I18nProvider locale="zh-TW"><ChatTools threadId="t1" directory="" busy={false} assistantTools browserEnabled onClose={() => {}} /></I18nProvider>));
    expect(button("沙盒 Edge")).toBeDefined();
    expect(button("將分頁移到前景")).toBeUndefined();
    await click("操作歷程");
    expect(host.textContent).toContain("原生 MCP · 輸入文字 · 失敗");
    await click("清除歷程");
    expect(host.textContent).toContain("尚無操作紀錄");
    expect(invoke).toHaveBeenCalledWith("chat_browser_action", { threadId: "t1", action: "clear_history", args: {} });
    await click("操作歷程");
    await click("遠端");
    await click("SSH · Lab / Demo");
    await click("重新整理分頁");
    expect(vi.mocked(invoke).mock.calls.filter(([, args]) => args && "action" in args && args.action === "discover").map(([, args]) => args && "args" in args && args.args)).toEqual([
      { mode: "remote", profileId: "fixture" }, { mode: "remote", profileId: "fixture" },
    ]);
    expect(props(button("內建"))["aria-pressed"]).toBe(true);
    expect(button("分享此分頁")).toBeDefined();
    expect(invoke).not.toHaveBeenCalledWith("chat_browser_action", expect.objectContaining({ action: "attach" }));
    await click("本機");
    await click("Edge");
    expect(props(button("內建"))["aria-pressed"]).toBe(true);
    expect(button("example.org · Example")).toBeDefined();
    expect(button("example.org · Other")).toBeDefined();
    expect(button("分享此分頁")).toBeUndefined();
    expect(invoke).not.toHaveBeenCalledWith("chat_browser_action", expect.objectContaining({ action: "attach" }));
    vi.useFakeTimers();
    try {
      await click("Chrome");
      await act(async () => { await vi.advanceTimersByTimeAsync(1500); });
    } finally {
      vi.useRealTimers();
    }
    expect(invoke).toHaveBeenCalledWith("chat_browser_action", { threadId: "t1", action: "attach", args: { mode: "local", tabId: page.id, url: page.url } });
    expect(props(button("本機"))["aria-pressed"]).toBe(true);
    expect(props(button("將分頁移到前景")).disabled).toBe(false);
    await click("將分頁移到前景");
    expect(invoke).toHaveBeenCalledWith("chat_browser_action", { threadId: "t1", action: "foreground", args: { mode: "local", tabId: "A" } });
    expect(button("＋")).toBeUndefined();
    await click("再分享分頁");
    await click("重新整理分頁");
    expect(invoke).toHaveBeenLastCalledWith("chat_browser_action", { threadId: "t1", action: "rediscover", args: { mode: "local", tabId: "A" } });
    await click("example.org · Other");
    expect(props(button("本機 · Other"))["aria-pressed"]).toBe(true);
    expect(props(button("本機 · Example"))["aria-pressed"]).toBe(false);
    await click("解除分享");
    expect(invoke).toHaveBeenCalledWith("chat_browser_action", { threadId: "t1", action: "revoke", args: { mode: "local", tabId: "B" } });
    expect(button("本機 · Other")).toBeUndefined();
    await act(async () => root.render(<I18nProvider locale="zh-TW"><ChatTools threadId="t1" directory="" busy assistantTools browserEnabled onClose={() => {}} /></I18nProvider>));
    expect(props(button("中斷所有分享")).disabled).toBe(false);
    expect(props(button("遠端")).disabled).toBe(true);
    await click("中斷所有分享");
    await act(async () => root.render(<I18nProvider locale="zh-TW"><ChatTools threadId="t1" directory="" busy={false} assistantTools browserEnabled onClose={() => {}} /></I18nProvider>));
    expect(props(button("內建"))["aria-pressed"]).toBe(true);
    expect(button("＋")).toBeDefined();
    await click("沙盒 Edge");
    await click("擷取沙盒畫面");
    const screen = allNodes(host).find(node => node.tagName === "IMG")!;
    await act(async () => props(screen).onKeyDown({ key: "Enter", stopPropagation: vi.fn(), nativeEvent: {}, preventDefault: vi.fn() }));
    expect(invoke).toHaveBeenCalledWith("chat_browser_action", { threadId: "t1", action: "key", args: { mode: "sandbox", key: "Enter", inputOnly: true, tabId: "edge-tab" } });
  } finally {
    await act(async () => root.unmount());
    restore();
    vi.mocked(invoke).mockReset().mockResolvedValue(null);
  }
});

it("keeps one settings toggle and browser grant, sidebar archive, and the model slash shortcut", async () => {
  const restore = installFakeStorage();
  const host = installHostDom();
  const root = createRoot(host as unknown as Element);
  const thread = fakeThread();
  const chat = fakeChatApi({ threads: [thread], activeThreadId: thread.id });
  try {
    await act(async () => root.render(<I18nProvider locale="zh-TW"><ChatView agents={fakeAgentApi()} chat={chat}
      automations={fakeAutomationsApi()} onOpenSession={() => {}} /></I18nProvider>));
    const settings = () => allNodes(host).filter(node => props(node)?.["aria-controls"] === "chat-settings-t1");
    expect(settings()).toHaveLength(1);
    await act(async () => props(settings()[0]).onClick());
    expect(allNodes(host).some(node => props(node)?.className === "chat-settings")).toBe(false);
    await act(async () => props(settings()[0]).onClick());
    const tools = allNodes(host).find(node => node.tagName === "BUTTON" && node.textContent === "對話工具")!;
    await act(async () => props(tools).onClick());
    const toolsPanel = allNodes(host).find(node => props(node)?.className === "chat-tools")!;
    expect(toolsPanel).toBeDefined();
    expect(allNodes(toolsPanel).filter(node => props(node)?.type === "checkbox")).toHaveLength(0);
    const settingsPanel = allNodes(host).find(node => props(node)?.className === "chat-settings")!;
    expect(allNodes(settingsPanel).some(node => props(node)?.className === "checkbox chat-settings__browser")).toBe(true);
    const archive = allNodes(host).find(node => props(node)?.["aria-label"] === "封存：新對話")!;
    await act(async () => props(archive).onClick({ stopPropagation() {} }));
    expect(chat.shelveThread).toHaveBeenCalledWith(thread.id, true);
    const input = allNodes(host).find(node => node.tagName === "TEXTAREA")!;
    await act(async () => props(input).onFocus());
    await act(async () => props(input).onChange({ target: { value: "/model", selectionStart: 6 } }));
    await act(async () => props(input).onKeyDown({ key: "Enter", shiftKey: false, nativeEvent: { key: "Enter", isComposing: false }, preventDefault() {} }));
    expect(allNodes(host).some(node => props(node)?.role === "dialog")).toBe(true);
  } finally { await act(async () => root.unmount()); restore(); }
});
