import { act, createRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { I18nProvider } from "../../i18n";
import { ComposerAttachments, ComposerPopover } from "./ConversationComposer";
import { ComposerVoiceControls } from "./ComposerVoiceControls";
import { ChatView } from "../../views/ChatView";
import { fakeAgentApi, fakeAutomationsApi, fakeChatApi, fakeDefinition, fakeSession, fakeThread } from "../../app/testFixtures/agentApis";
import { SessionConversationPane } from "./SessionConversationPane";
import { desktopChatAccess } from "../../app/desktopChat";
import { removeConversationDraft } from "../../app/useConversationDraft";
import { NativeHistoryGateError } from "../../app/nativeHistoryGate";
import { QueuedPromptEditor } from "./QueuedPromptEditor";
import { SessionPromptQueue } from "./SessionPromptQueue";
import { ConversationReadProgress } from "./ConversationReadProgress";
import { useSessionPromptQueue } from "../../app/useSessionPromptQueue";
import { findRunningCodexResumeSession, markAgentSessionClosed, type AgentSessionSummary } from "../../app/useAgentSessions";
import { CLI_PROXY_SETTINGS_KEY, cliProxyLaunchArguments } from "../../app/cliProxyApi";

const directoryDialog = vi.hoisted(() => ({ open: vi.fn() }));
vi.mock("@tauri-apps/plugin-dialog", () => directoryDialog);

const clipboard = vi.hoisted(() => ({ invoke: vi.fn() }));
vi.mock("@tauri-apps/api/core", () => ({ invoke: clipboard.invoke, convertFileSrc: (path: string) => path }));
const sessionConversation = vi.hoisted(() => ({ send: vi.fn(), acknowledge: vi.fn(),
  messages: [] as { role: "user" | "assistant"; text: string }[] }));
vi.mock("../../app/useSessionConversation", async () => {
  const { useConversationDraft } = await import("../../app/useConversationDraft");
  return {
    useSessionConversation: (sessionId: string) => {
      const { sendFailure } = useConversationDraft("session", sessionId);
      return {
        messages: sessionConversation.messages, availability: "ready", truncated: false, readError: null, loading: false,
        slow: false, output: "", outputError: null, sendError: sendFailure?.message ?? null, sending: false, queued: null,
        send: sessionConversation.send, acknowledge: sessionConversation.acknowledge,
        approval: null, answering: false, answerError: null, answer: vi.fn(),
      };
    },
  };
});

const voice = vi.hoisted(() => ({ start: vi.fn(), stop: vi.fn(), speak: vi.fn(), stopSpeaking: vi.fn(), listening: false }));
vi.mock("../../app/sessionVoice", () => ({
  useDictation: () => ({ mode: "local", listening: voice.listening, start: voice.start, stop: voice.stop }),
  speechSynthesisAvailable: () => true,
  speak: voice.speak,
  stopSpeaking: voice.stopSpeaking,
  spokenSessionReply: () => "",
}));

class HostNode {
  nodeType = 1;
  namespaceURI = "http://www.w3.org/1999/xhtml";
  childNodes: HostNode[] = [];
  parentNode: HostNode | null = null;
  style = {};
  attributes: Record<string, string> = {};
  value = "";
  defaultValue = "";
  ownerDocument: Record<string, unknown>;
  private text = "";
  constructor(readonly tagName: string, document: Record<string, unknown>) {
    this.ownerDocument = document;
  }
  get nodeName() { return this.tagName; }
  get options() { return allNodes(this).filter(node => node.tagName === "OPTION"); }
  get firstChild() { return this.childNodes[0] ?? null; }
  get textContent(): string { return this.text + this.childNodes.map((child) => child.textContent).join(""); }
  set textContent(value: string) { this.text = value; this.childNodes = []; }
  appendChild(child: HostNode) { this.childNodes.push(child); child.parentNode = this; return child; }
  removeChild(child: HostNode) { this.childNodes = this.childNodes.filter((node) => node !== child); child.parentNode = null; return child; }
  insertBefore(child: HostNode, before: HostNode) { this.childNodes.splice(this.childNodes.indexOf(before), 0, child); child.parentNode = this; return child; }
  setAttribute(name: string, value: string) { this.attributes[name] = value; if (name === "value") this.value = value; }
  setAttributeNS(_namespace: string, name: string, value: string) { this.setAttribute(name, value); }
  removeAttribute(name: string) { delete this.attributes[name]; }
  addEventListener() {}
  removeEventListener() {}
  getBoundingClientRect() { return { left:20, top:300, bottom:330, height:200 }; }
  contains(node: HostNode) { return allNodes(this).includes(node); }
  get dataset() { return { chatItem: this.attributes["data-chat-item"] }; }
  scrollIntoView() {}
  querySelectorAll(selector: string): HostNode[] { return allNodes(this).filter(node => selector === "[data-chat-item]" ? "data-chat-item" in node.attributes : selector.startsWith("input,") ? node.tagName === "INPUT" || node.attributes["aria-checked"] === "true" : node.tagName === "BUTTON" && String(node.attributes.role).startsWith("menuitem") && !node.attributes.disabled); }
  querySelector(selector: string) { return this.querySelectorAll(selector)[0] ?? null; }
  focus() { this.ownerDocument.activeElement = this; }

}

function allNodes(node: HostNode): HostNode[] {
  return [node, ...node.childNodes.flatMap(allNodes)];
}

function onClick(node: HostNode): () => void {
  const key = Object.keys(node).find(name => name.startsWith("__reactProps$"))!;
  return (node as unknown as Record<string, { onClick: () => void }>)[key].onClick;
}

function installHostDom() {
  const document: Record<string, unknown> = { nodeType: 9, activeElement: null, addEventListener() {}, removeEventListener() {} };
  document.createElement = (name: string) => new HostNode(name.toUpperCase(), document);
  document.createElementNS = (_namespace: string, name: string) => new HostNode(name.toUpperCase(), document);
  document.createTextNode = (text: string) => {
    const node = new HostNode("#text", document);
    node.nodeType = 3;
    node.textContent = text;
    return node;
  };
  const container = new HostNode("DIV", document);
  document.body = container;
  document.documentElement = container;
  const window = {
    innerWidth: 1280, innerHeight: 800,
    document, HTMLIFrameElement: class {}, addEventListener() {}, removeEventListener() {},
    setInterval, clearInterval, setTimeout, clearTimeout,
  };
  document.defaultView = window;
  vi.stubGlobal("window", window);
  vi.stubGlobal("document", document);
  vi.stubGlobal("HTMLElement", HostNode);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  return container;
}

it("keeps queue edits after dispatch races and view switches without changing the main draft", async () => {
  const container = installHostDom();
  const root = createRoot(container as unknown as Element);
  const onSave = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true);
  const render = () => root.render(<I18nProvider locale="zh-TW"><QueuedPromptEditor
    draftId="editor-race" text="原訊息" onSave={onSave} /></I18nProvider>);
  const buttons = () => allNodes(container).filter(node => node.tagName === "BUTTON");
  try {
    await act(async () => render());
    await act(async () => onClick(buttons()[0])());
    await act(async () => inputProps(container).onChange({ target: { value: "修改後\n第二行" } }));
    await act(async () => onClick(buttons().find(node => node.textContent === "儲存")!)());
    expect(onSave).toHaveBeenCalledExactlyOnceWith("修改後\n第二行");
    expect(inputProps(container).value).toBe("修改後\n第二行");
    expect(container.textContent).toContain("這則訊息已送出或被修改。草稿已保留");
    await act(async () => root.render(null));
    await act(async () => render());
    await act(async () => onClick(buttons()[0])());
    expect(inputProps(container).value).toBe("修改後\n第二行");
    const preventDefault = vi.fn();
    const key = Object.keys(allNodes(container).find(node => node.tagName === "TEXTAREA")!).find(name => name.startsWith("__reactProps$"))!;
    const props = (allNodes(container).find(node => node.tagName === "TEXTAREA")! as unknown as Record<string, { onKeyDown: (event: unknown) => void }>)[key];
    await act(async () => props.onKeyDown({ key: "Enter", ctrlKey: true, nativeEvent: { isComposing: true }, preventDefault }));
    expect(onSave).toHaveBeenCalledTimes(1);
    await act(async () => props.onKeyDown({ key: "Enter", ctrlKey: true, nativeEvent: { isComposing: false }, preventDefault }));
    expect(onSave).toHaveBeenCalledTimes(2);
    expect(allNodes(container).some(node => node.tagName === "TEXTAREA")).toBe(false);
  } finally {
    await act(async () => root.unmount());
    removeConversationDraft("session", "queue:editor-race");
  }
});


it.each(["edit", "remove"] as const)("shows one terminal queue %s failure after polling and clears it on retry", async action => {
  const container = installHostDom();
  const root = createRoot(container as unknown as Element);
  const prompt = { id: "one", text: "original", data: "expected", editable: true };
  const editQueuedPrompt = vi.fn().mockRejectedValueOnce(new Error("fixture queue rejected")).mockResolvedValue(true);
  const readQueue = vi.fn().mockResolvedValue([prompt]);
  const agents = fakeAgentApi({ editQueuedPrompt, readQueue });
  function Probe() {
    const queue = useSessionPromptQueue("editor-feedback", agents);
    return <SessionPromptQueue sessionId="editor-feedback" queue={queue} />;
  }
  const button = (name: string) => allNodes(container).find(node => node.tagName === "BUTTON"
    && (node.textContent === name || node.attributes["aria-label"] === name))!;
  const countFailures = () => container.textContent.split("fixture queue rejected").length - 1;
  try {
    await act(async () => root.render(<I18nProvider locale="en"><Probe /></I18nProvider>));
    if (action === "edit") {
      await act(async () => onClick(button("Edit queued message"))());
      await act(async () => inputProps(container).onChange({ target: { value: "unsaved edit" } }));
    }
    const submit = () => onClick(button(action === "edit" ? "Save" : "Remove queued message"))();
    await act(async () => submit());
    expect(countFailures()).toBe(1);
    expect(container.textContent).not.toContain("Cannot read queued messages");
    await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
    expect(readQueue.mock.calls.length).toBeGreaterThan(1);
    expect(countFailures()).toBe(1);
    if (action === "edit") expect(inputProps(container).value).toBe("unsaved edit");
    await act(async () => submit());
    expect(editQueuedPrompt).toHaveBeenCalledTimes(2);
    expect(countFailures()).toBe(0);
    expect(agents.enqueue).not.toHaveBeenCalled();
  } finally {
    await act(async () => root.unmount());
    removeConversationDraft("session", "queue:editor-feedback:one");
  }
});

it("updates the existing transcript status when the read becomes slow", async () => {
  const container = installHostDom();
  const root = createRoot(container as unknown as Element);
  const statuses = () => allNodes(container).filter(node => node.attributes.role === "status");
  try {
    await act(async () => root.render(<I18nProvider locale="en"><ConversationReadProgress loading /></I18nProvider>));
    expect(statuses()).toHaveLength(1);
    const status = statuses()[0];
    await act(async () => { await vi.advanceTimersByTimeAsync(8000); });
    expect(statuses()).toHaveLength(1);
    expect(statuses()[0]).toBe(status);
    expect(status.textContent).toContain("You can view another conversation and return later");
  } finally {
    await act(async () => root.unmount());
  }
});

it("keeps a pending terminal queue removal locked across view switches and shows its failure on return", async () => {
  const container = installHostDom();
  const root = createRoot(container as unknown as Element);
  const prompt = { id: "one", text: "original", data: "expected", editable: true };
  let rejectRemoval!: (reason: Error) => void;
  let removed = false;
  const editQueuedPrompt = vi.fn().mockImplementationOnce(() => new Promise((_resolve, reject) => { rejectRemoval = reject; }))
    .mockImplementation(async () => { removed = true; return true; });
  const agents = fakeAgentApi({ editQueuedPrompt, readQueue: vi.fn(async () => removed ? [] : [prompt]) });
  function Probe({ sessionId }: { sessionId: string }) {
    const queue = useSessionPromptQueue(sessionId, agents);
    return <SessionPromptQueue sessionId={sessionId} queue={queue} />;
  }
  const renderSession = (sessionId: string) => root.render(<I18nProvider locale="en"><Probe key={sessionId} sessionId={sessionId} /></I18nProvider>);
  const remove = () => allNodes(container).find(node => node.tagName === "BUTTON" && node.attributes["aria-label"] === "Remove queued message")!;
  try {
    await act(async () => renderSession("queue-removal-a"));
    await act(async () => onClick(remove())());
    await act(async () => renderSession("queue-removal-b"));
    expect(remove().attributes.disabled).toBeUndefined();
    await act(async () => renderSession("queue-removal-a"));
    expect(remove().attributes.disabled).toBeDefined();
    await act(async () => onClick(remove())());
    expect(editQueuedPrompt).toHaveBeenCalledTimes(1);
    await act(async () => renderSession("queue-removal-b"));
    await act(async () => { rejectRemoval(new Error("delayed removal failure")); });
    expect(container.textContent).not.toContain("delayed removal failure");
    await act(async () => renderSession("queue-removal-a"));
    expect(container.textContent.split("delayed removal failure")).toHaveLength(2);
    expect(remove().attributes.disabled).toBeUndefined();
    await act(async () => onClick(remove())());
    expect(editQueuedPrompt).toHaveBeenCalledTimes(2);
    expect(container.textContent).not.toContain("delayed removal failure");
    expect(remove()).toBeUndefined();
  } finally {
    await act(async () => root.unmount());
    for (const sessionId of ["queue-removal-a", "queue-removal-b"]) removeConversationDraft("session", sessionId);
  }
});

it("does not clear a newer queue draft when an earlier save finishes after leaving the page", async () => {
  const container = installHostDom();
  const root = createRoot(container as unknown as Element);
  let finish!: (saved: boolean) => void;
  const onSave = vi.fn(() => new Promise<boolean>(resolve => { finish = resolve; }));
  const render = () => root.render(<I18nProvider locale="zh-TW"><QueuedPromptEditor
    draftId="editor-delayed" text="原訊息" onSave={onSave} /></I18nProvider>);
  const buttons = () => allNodes(container).filter(node => node.tagName === "BUTTON");
  try {
    await act(async () => render());
    await act(async () => onClick(buttons()[0])());
    await act(async () => inputProps(container).onChange({ target: { value: "先儲存的內容" } }));
    await act(async () => onClick(buttons().find(node => node.textContent === "儲存")!)());
    await act(async () => root.render(null));
    await act(async () => render());
    await act(async () => onClick(buttons()[0])());
    await act(async () => inputProps(container).onChange({ target: { value: "返回後的新草稿" } }));
    await act(async () => finish(true));
    expect(inputProps(container).value).toBe("返回後的新草稿");
  } finally {
    await act(async () => root.unmount());
    removeConversationDraft("session", "queue:editor-delayed");
  }
});

beforeEach(() => {
  vi.useFakeTimers();
  directoryDialog.open.mockReset();
  clipboard.invoke.mockReset().mockResolvedValue(null);
  sessionConversation.send.mockReset().mockResolvedValue(true);
  sessionConversation.messages = [];
  voice.listening = false;
  voice.start.mockReset();
  voice.stop.mockReset();
  voice.stopSpeaking.mockReset();
  voice.speak.mockReset().mockResolvedValue(undefined);
});
afterEach(() => {
  for (const kind of ["thread", "session"] as const) {
    for (const id of ["t1", "composer-draft-a", "composer-draft-b"]) removeConversationDraft(kind, id);
  }
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function inputProps(container: HostNode) {
  const node = allNodes(container).find(candidate => candidate.tagName === "TEXTAREA")!;
  const key = Object.keys(node).find(name => name.startsWith("__reactProps$"))!;
  return (node as unknown as Record<string, {
    value: string;
    onChange: (event: { target: { value: string } }) => void;
    onPaste: (event: { clipboardData: { items: { kind: string; type: string }[]; getData: () => string }; preventDefault: () => void }) => void;
  }>)[key];
}

it.each([
  ["codex", false], ["gemini", false], ["codex", true], ["gemini", true],
] as const)("keeps the chat selected through 20 successive %s model switches (proxy=%s) and failed retries", async (definitionId, proxy) => {
  vi.stubGlobal("__TAURI_INTERNALS__", {});
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => key === CLI_PROXY_SETTINGS_KEY && proxy
      ? JSON.stringify({ proxies: [{ id: "default", label: "Fixture", baseUrl: "http://127.0.0.1:8317" }] }) : null,
    setItem() {}, removeItem() {},
  });
  clipboard.invoke.mockImplementation(async (command: string) => command === "cliproxy_models"
    ? [{ id: "fixture-a", ownedBy: null }, { id: "fixture-b", ownedBy: null }]
    : [{ value: "fixture-a", label: "fixture-a" }, { value: "fixture-b", label: "fixture-b" }]);
  const container = installHostDom();
  const root = createRoot(container as unknown as Element);
  const original = fakeSession({ definitionId, capturedSessionId: "native-fixture", model: "fixture-a", stateSource: "integration",
    launchArguments: proxy ? cliProxyLaunchArguments("http://127.0.0.1:8317") : [] });
  sessionConversation.messages = [{ role: "user", text: "Fixture question" }, { role: "assistant", text: "Fixture reply" }];
  const thread = fakeThread({ definitionId, nativeSessionId: "native-fixture" });
  const chat = fakeChatApi({ threads: [thread], activeThreadId: thread.id });
  let currentSessions: AgentSessionSummary[] = [];
  let failLaunch = false;
  let failDisconnect = false;
  let reuseSession = false;
  let exitDuringLaunch = false;
  let updateSessions!: (update: (sessions: AgentSessionSummary[]) => AgentSessionSummary[]) => void;
  const launch = vi.fn(async request => {
    expect(request.resumeSessionId).toBe(original.capturedSessionId);
    expect(request.definitionId).toBe(definitionId);
    expect(request.arguments.slice(0, -1)).toEqual([...(proxy ? original.launchArguments : []), "--model"]);
    expect(currentSessions.find(session => !session.closedReason)).toBeUndefined();
    expect(findRunningCodexResumeSession(currentSessions, request)).toBeUndefined();
    if (failLaunch) throw new Error("fixture launch failed");
    if (reuseSession) return currentSessions[0];
    const next = { ...original, sessionId: `switch-${launch.mock.calls.length}`, model: request.arguments.at(-1),
      ...(exitDuringLaunch ? { closedReason: "fixture startup exited" } : {}) };
    updateSessions(sessions => [...sessions, next]);
    return next;
  });
  const disconnect = vi.fn(async (sessionId: string, options?: { retainSession?: boolean }) => {
    if (failDisconnect) throw new Error("fixture disconnect failed");
    updateSessions(sessions => options?.retainSession
      ? markAgentSessionClosed(sessions, sessionId, "fixture disconnected")
      : sessions.filter(session => session.sessionId !== sessionId));
  });
  function Harness() {
    const [sessions, setSessions] = useState([original]);
    const [selected, setSelected] = useState<string | null>(proxy ? null : original.sessionId);
    currentSessions = sessions;
    updateSessions = update => { currentSessions = update(currentSessions); setSessions(currentSessions); };
    return <I18nProvider locale="zh-TW"><ChatView
      agents={fakeAgentApi({ sessions, launch, disconnect })} chat={chat}
      workspaceSessionId={selected} onSelectWorkspaceSession={setSelected}
      automations={fakeAutomationsApi()} onOpenSession={() => {}} />
    </I18nProvider>;
  }
  async function pick(model: string) {
    await act(async () => onClick(allNodes(container).find(node => node.attributes.class === "session-composer__model")!)());
    const choice = allNodes(container).find(node => node.attributes.role === "menuitemradio" && node.attributes.title === model)!;
    expect(choice).toBeDefined();
    await act(async () => { onClick(choice)(); onClick(choice)(); });
  }
  try {
    await act(async () => root.render(<Harness />));
    for (let index = 0; index < 20; index++) {
      const model = index % 2 === 0 ? "fixture-b" : "fixture-a";
      await pick(model);
      expect(launch).toHaveBeenCalledTimes(index + 1);
      expect(currentSessions).toHaveLength(1);
      expect(currentSessions[0].model).toBe(model);
      expect(currentSessions[0].capturedSessionId).toBe("native-fixture");
      expect(container.textContent).not.toContain("這個工作階段已結束");
      if (definitionId === "codex") expect(container.textContent).toContain("Fixture reply");
    }
    failDisconnect = true;
    await pick("fixture-b");
    expect(container.textContent).toContain("fixture disconnect failed");
    expect(launch).toHaveBeenCalledTimes(20);
    expect(currentSessions[0].closedReason).toBeUndefined();
    failDisconnect = false;
    failLaunch = true;
    await pick("fixture-b");
    expect(container.textContent).toContain("fixture launch failed");
    if (definitionId === "codex") expect(container.textContent).toContain("Fixture reply");
    expect(allNodes(container).some(node => node.attributes.class === "session-composer__model")).toBe(true);
    expect(currentSessions).toHaveLength(1);
    expect(currentSessions[0].closedReason).toBeTruthy();
    failLaunch = false;
    reuseSession = true;
    await pick("fixture-b");
    expect(currentSessions).toHaveLength(1);
    expect(currentSessions[0].closedReason).toBeTruthy();
    reuseSession = false;
    exitDuringLaunch = true;
    await pick("fixture-b");
    expect(container.textContent).toContain("fixture startup exited");
    expect(currentSessions).toHaveLength(1);
    exitDuringLaunch = false;
    await pick("fixture-b");
    expect(currentSessions).toHaveLength(1);
    expect(currentSessions[0].closedReason).toBeUndefined();
    expect(currentSessions[0].model).toBe("fixture-b");
  } finally { await act(async () => root.unmount()); }
});

it.each(["thread", "session"] as const)("keeps unsent text, files and screenshots in the %s composer after switching pages", async kind => {
  const container = installHostDom();
  const root = createRoot(container as unknown as Element);
  const threads = [fakeThread({ id: "composer-draft-a" }), fakeThread({ id: "composer-draft-b" })];
  const chat = fakeChatApi({ threads, activeThreadId: threads[0].id });
  const agents = fakeAgentApi({ catalog: [fakeDefinition()] });
  const renderComposer = (id: string) => {
    chat.activeThreadId = id;
    root.render(<I18nProvider locale="zh-TW">{kind === "thread"
      ? <ChatView agents={agents} chat={chat} automations={fakeAutomationsApi()} onOpenSession={() => {}} />
      : <SessionConversationPane key={id} session={fakeSession({ sessionId: id, stateSource: "integration" })}
        agents={agents} onOpenTerminal={() => {}} onSessionReplaced={() => {}} />}</I18nProvider>);
  };
  clipboard.invoke.mockImplementation(async (command: string) => {
    if (command === "agent_chat_paste_files") return ["C:/drafts/notes.txt", "C:/drafts/screenshot.png"];
    if (command === "agent_chat_keep_image_preview") return "C:/drafts/preview.png";
    return null;
  });
  try {
    await act(async () => renderComposer(threads[0].id));
    await act(async () => inputProps(container).onChange({ target: { value: "尚未送出的說明" } }));
    const preventDefault = vi.fn();
    await act(async () => inputProps(container).onPaste({
      clipboardData: { items: [{ kind: "file", type: "image/png" }], getData: () => "" }, preventDefault,
    }));
    expect(preventDefault).toHaveBeenCalledOnce();
    expect(container.textContent).toContain("screenshot.png");
    expect(container.textContent).toContain("notes.txt");
    await act(async () => renderComposer(threads[1].id));
    expect(inputProps(container).value).toBe("");
    expect(container.textContent).not.toContain("screenshot.png");
    if (kind === "thread") expect(desktopChatAccess.drafts.has(threads[0].id)).toBe(true);
    await act(async () => root.render(null));
    await act(async () => renderComposer(threads[0].id));
    expect(inputProps(container).value).toBe("尚未送出的說明");
    expect(container.textContent).toContain("screenshot.png");
    expect(container.textContent).toContain("notes.txt");
    expect(chat.send).not.toHaveBeenCalled();
    expect(sessionConversation.send).not.toHaveBeenCalled();
  } finally { await act(async () => root.unmount()); }
});

it.each(["thread", "session"] as const)("keeps a delayed screenshot paste on its original %s composer", async kind => {
  const container = installHostDom();
  const root = createRoot(container as unknown as Element);
  const threads = [fakeThread({ id: "composer-draft-a" }), fakeThread({ id: "composer-draft-b" })];
  const chat = fakeChatApi({ threads, activeThreadId: threads[0].id });
  const agents = fakeAgentApi({ catalog: [fakeDefinition()] });
  let finishPaste!: (path: string) => void;
  const pending = new Promise<string>(resolve => { finishPaste = resolve; });
  const renderComposer = (id: string) => {
    chat.activeThreadId = id;
    root.render(<I18nProvider locale="zh-TW">{kind === "thread"
      ? <ChatView agents={agents} chat={chat} automations={fakeAutomationsApi()} onOpenSession={() => {}} />
      : <SessionConversationPane key={id} session={fakeSession({ sessionId: id, stateSource: "integration" })}
        agents={agents} onOpenTerminal={() => {}} onSessionReplaced={() => {}} />}</I18nProvider>);
  };
  clipboard.invoke.mockImplementation(async (command: string) => {
    if (command === "agent_chat_paste_files") return [];
    if (command === "agent_chat_paste_image") return pending;
    if (command === "agent_chat_keep_image_preview") return "C:/drafts/preview.png";
    return null;
  });
  try {
    await act(async () => renderComposer(threads[0].id));
    await act(async () => inputProps(container).onPaste({
      clipboardData: { items: [{ kind: "file", type: "image/png" }], getData: () => "" }, preventDefault: vi.fn(),
    }));
    await act(async () => renderComposer(threads[1].id));
    await act(async () => finishPaste("C:/drafts/screenshot.png"));
    expect(container.textContent).not.toContain("screenshot.png");
    await act(async () => renderComposer(threads[0].id));
    expect(container.textContent).toContain("screenshot.png");
    expect(clipboard.invoke).toHaveBeenCalledWith("agent_chat_paste_image", { threadId: threads[0].id });
  } finally { await act(async () => root.unmount()); }
});

it("keeps a failed pending send and its error on the original conversation", async () => {
  const container = installHostDom();
  const root = createRoot(container as unknown as Element);
  const threads = [fakeThread({ id: "composer-draft-a" }), fakeThread({ id: "composer-draft-b" })];
  const chat = fakeChatApi({ threads, activeThreadId: threads[0].id });
  const agents = fakeAgentApi({ catalog: [fakeDefinition()] });
  let rejectSend!: (error: Error) => void;
  vi.mocked(chat.send).mockImplementationOnce(() => new Promise<void>((_resolve, reject) => { rejectSend = reject; }));
  const renderComposer = (id: string) => {
    chat.activeThreadId = id;
    root.render(<I18nProvider locale="zh-TW"><ChatView agents={agents} chat={chat}
      automations={fakeAutomationsApi()} onOpenSession={() => {}} /></I18nProvider>);
  };
  const submit = () => {
    const form = allNodes(container).find(node => node.tagName === "FORM")!;
    const key = Object.keys(form).find(name => name.startsWith("__reactProps$"))!;
    return (form as unknown as Record<string, { onSubmit: (event: { preventDefault: () => void }) => Promise<void> }>)[key]
      .onSubmit({ preventDefault: vi.fn() });
  };
  try {
    await act(async () => renderComposer(threads[0].id));
    await act(async () => inputProps(container).onChange({ target: { value: "Draft for A" } }));
    let pending!: Promise<void>;
    await act(async () => { pending = submit(); });
    expect(chat.send).toHaveBeenCalledOnce();
    await act(async () => renderComposer(threads[1].id));
    await act(async () => inputProps(container).onChange({ target: { value: "Draft for B" } }));
    await act(async () => renderComposer(threads[0].id));
    await act(async () => { await submit(); });
    expect(chat.send).toHaveBeenCalledOnce();
    await act(async () => renderComposer(threads[1].id));
    await act(async () => { rejectSend(new Error("fixture send rejected")); await pending; });
    expect(inputProps(container).value).toBe("Draft for B");
    expect(container.textContent).not.toContain("fixture send rejected");
    await act(async () => renderComposer(threads[0].id));
    expect(inputProps(container).value).toBe("Draft for A");
    expect(container.textContent).toContain("fixture send rejected");
    await act(async () => { await submit(); });
    expect(chat.send).toHaveBeenCalledTimes(2);
    expect(inputProps(container).value).toBe("");
    expect(container.textContent).not.toContain("fixture send rejected");
  } finally { await act(async () => root.unmount()); }
});

it("moves to chat search matches only when the reader searches or navigates", async () => {
  const container = installHostDom();
  const root = createRoot(container as unknown as Element);
  const scroll = vi.spyOn(HostNode.prototype, "scrollIntoView");
  const agents = fakeAgentApi();
  const automations = fakeAutomationsApi();
  const first = { type: "text" as const, id: "first", text: "Growing response" };
  const second = { type: "text" as const, id: "second", text: "Find this response" };
  const render = (items = [first, second]) => {
    const thread = fakeThread({ id: "search-scroll", items });
    root.render(<I18nProvider locale="en"><ChatView agents={agents}
      chat={fakeChatApi({ threads: [thread], activeThreadId: thread.id })}
      automations={automations} onOpenSession={() => {}} /></I18nProvider>);
  };
  const button = (label: string) => allNodes(container).find(node => node.tagName === "BUTTON" && node.textContent === label)!;
  const searchForm = () => allNodes(container).find(node => node.attributes.class === "chat-search")!;
  const changeSearch = (value: string) => {
    const input = allNodes(searchForm()).find(node => node.tagName === "INPUT")!;
    const key = Object.keys(input).find(name => name.startsWith("__reactProps$"))!;
    (input as unknown as Record<string, { onChange: (event: { target: { value: string } }) => void }>)[key]
      .onChange({ target: { value } });
  };
  try {
    await act(async () => render());
    await act(async () => onClick(button("Search conversation"))());
    await act(async () => changeSearch("Find"));
    expect(scroll.mock.instances.map(node => (node as HostNode).dataset.chatItem)).toEqual(["second"]);
    await act(async () => render([{ ...first, text: "Find this growing response" }, second]));
    expect(scroll).toHaveBeenCalledTimes(1);
    const form = searchForm();
    const key = Object.keys(form).find(name => name.startsWith("__reactProps$"))!;
    await act(async () => (form as unknown as Record<string, { onSubmit: (event: { preventDefault: () => void }) => void }>)[key]
      .onSubmit({ preventDefault: vi.fn() }));
    expect(scroll).toHaveBeenCalledTimes(2);
    await act(async () => onClick(button("Search conversation"))());
    expect(allNodes(container).some(node => node.attributes.class === "chat-search__match")).toBe(false);
    await act(async () => onClick(button("Search conversation"))());
    expect(scroll).toHaveBeenCalledTimes(3);
  } finally {
    await act(async () => root.unmount());
    scroll.mockRestore();
  }
});

it("replaces a pinned session side pane with the new thread side pane", async () => {
  const container = installHostDom();
  const root = createRoot(container as unknown as Element);
  const session = fakeSession({ sessionId: "side-session", stateSource: "integration" });
  const agents = fakeAgentApi({ sessions: [session] });
  const automations = fakeAutomationsApi();
  const main = fakeThread({ id: "side-main" });
  const side = fakeThread({ id: "side-thread" });
  const setSideHistoryThreadId = vi.fn();
  const chat = fakeChatApi({ threads: [main, side], activeThreadId: main.id,
    createThread: vi.fn(() => side), setSideHistoryThreadId });
  const render = (sessionId: string | null) => root.render(<I18nProvider locale="en"><ChatView agents={agents}
    chat={chat} automations={automations} workspaceSessionId={sessionId} onSelectWorkspaceSession={() => {}}
    onOpenSession={() => {}} /></I18nProvider>);
  const button = (label: string) => allNodes(container).find(node => node.tagName === "BUTTON" && node.textContent === label)!;
  const panes = () => allNodes(container).filter(node => node.tagName === "ASIDE" && node.attributes.class === "chat-side-pane");
  try {
    await act(async () => render(session.sessionId));
    await act(async () => onClick(button("Side chat"))());
    expect(panes().length).toBe(1);
    await act(async () => render(null));
    await act(async () => onClick(button("Side chat"))());
    expect(panes().length).toBe(1);
    expect(setSideHistoryThreadId).toHaveBeenLastCalledWith(side.id);
    await act(async () => onClick(button("Close side chat"))());
    expect(panes().length).toBe(0);
    expect(setSideHistoryThreadId).toHaveBeenLastCalledWith(null);
    await act(async () => onClick(button("Side chat"))());
    expect(panes().length).toBe(1);
    expect(setSideHistoryThreadId).toHaveBeenLastCalledWith(side.id);
  } finally { await act(async () => root.unmount()); }
});

it("keeps drafts with their conversations when a side chat moves to the main pane or closes", async () => {
  const container = installHostDom();
  const root = createRoot(container as unknown as Element);
  const agents = fakeAgentApi({ catalog: [fakeDefinition()] });
  const automations = fakeAutomationsApi();
  const main = fakeThread({ id: "draft-side-main", title: "Main draft conversation" });
  const side = fakeThread({ id: "draft-side-first", title: "Pinned draft conversation" });
  const newSide = fakeThread({ id: "draft-side-new", title: "New side conversation" });
  const chat = fakeChatApi({ threads: [main], activeThreadId: main.id });
  const render = () => root.render(<I18nProvider locale="en"><ChatView agents={agents}
    chat={{ ...chat, getThread: id => chat.threads.find(thread => thread.id === id) }}
    automations={automations} onOpenSession={() => {}} /></I18nProvider>);
  vi.mocked(chat.setActiveThreadId).mockImplementation(id => {
    chat.activeThreadId = id;
    render();
  });
  vi.mocked(chat.createThread).mockImplementation(() => {
    const thread = chat.threads.includes(side) ? newSide : side;
    chat.threads = [...chat.threads, thread];
    render();
    return thread;
  });
  const button = (label: string) => allNodes(container).find(node => node.tagName === "BUTTON" && node.textContent === label)!;
  const sidePane = () => allNodes(container).find(node => node.tagName === "ASIDE" && node.attributes.class === "chat-side-pane")!;
  const selectConversation = (id: string) => onClick(allNodes(container).find(node => node.attributes["data-node-id"] === `thread:${id}`)!)();
  try {
    await act(async () => render());
    await act(async () => inputProps(container).onChange({ target: { value: "Main draft" } }));
    await act(async () => onClick(button("Side chat"))());
    await act(async () => inputProps(sidePane()).onChange({ target: { value: "Side draft" } }));

    await act(async () => selectConversation(side.id));
    expect(allNodes(container).filter(node => node.tagName === "TEXTAREA")).toHaveLength(1);
    expect(inputProps(container).value).toBe("Side draft");

    await act(async () => selectConversation(main.id));
    expect(inputProps(container).value).toBe("Main draft");
    expect(inputProps(sidePane()).value).toBe("Side draft");

    await act(async () => onClick(button("Close side chat"))());
    expect(sidePane()).toBeUndefined();
    await act(async () => onClick(button("Side chat"))());
    expect(inputProps(sidePane()).value).toBe("");
    await act(async () => selectConversation(side.id));
    expect(inputProps(container).value).toBe("Side draft");
  } finally { await act(async () => root.unmount()); }
});

it("shows one history retry after a send is blocked and clears it after recovery without losing the draft", async () => {
  const container = installHostDom();
  const root = createRoot(container as unknown as Element);
  const thread = fakeThread({ id: "composer-draft-a", nativeSessionId: "native", nativeHistorySource: true });
  let ready = true;
  let error: string | null = null;
  const refresh = vi.fn();
  const chat = fakeChatApi({ threads: [thread], activeThreadId: thread.id,
    isThreadHistoryReady: () => ready,
    getNativeRead: () => ({ threadId: thread.id, ready, loading: false, error, refresh }) });
  vi.mocked(chat.send).mockRejectedValueOnce(new NativeHistoryGateError("disk busy"));
  const render = () => root.render(<I18nProvider locale="zh-TW"><ChatView agents={fakeAgentApi()} chat={chat}
    automations={fakeAutomationsApi()} onOpenSession={() => {}} /></I18nProvider>);
  const retries = () => allNodes(container).filter(node => node.tagName === "BUTTON" && node.textContent === "重新讀取");
  try {
    await act(async () => render());
    await act(async () => inputProps(container).onChange({ target: { value: "Retained draft" } }));
    const form = allNodes(container).find(node => node.tagName === "FORM")!;
    const key = Object.keys(form).find(name => name.startsWith("__reactProps$"))!;
    await act(async () => {
      await (form as unknown as Record<string, { onSubmit: (event: { preventDefault: () => void }) => Promise<void> }>)[key]
        .onSubmit({ preventDefault: vi.fn() });
      ready = false;
      error = "disk busy";
      render();
    });
    expect(retries().length).toBe(1);
    expect(container.textContent?.match(/disk busy/g)).toHaveLength(1);
    await act(async () => { ready = true; error = null; render(); });
    expect(retries()).toHaveLength(0);
    expect(container.textContent).not.toContain("請先讀取對話紀錄再送出");
    expect(inputProps(container).value).toBe("Retained draft");
    expect(chat.send).toHaveBeenCalledOnce();
  } finally { await act(async () => root.unmount()); }
});

it("clears terminal search highlighting when the menu closes search", async () => {
  const container = installHostDom();
  const root = createRoot(container as unknown as Element);
  sessionConversation.messages = [{ role: "user", text: "Find this terminal prompt" }];
  try {
    await act(async () => root.render(<I18nProvider locale="en">
      <SessionConversationPane session={fakeSession({ stateSource: "integration" })}
        agents={fakeAgentApi()} onOpenTerminal={() => {}} onSessionReplaced={() => {}} />
    </I18nProvider>));
    const searchButton = allNodes(container).find(node => node.tagName === "BUTTON" && node.textContent === "Search conversation")!;
    const searchInput = () => allNodes(container).find(node => node.attributes["aria-label"] === "Search conversation");
    const highlightedCount = () => allNodes(container).filter(node => node.attributes.class === "chat-search__match").length;
    await act(async () => onClick(searchButton)());
    const input = searchInput()!;
    const key = Object.keys(input).find(name => name.startsWith("__reactProps$"))!;
    await act(async () => (input as unknown as Record<string, { onChange: (event: { target: { value: string } }) => void }>)[key]
      .onChange({ target: { value: "terminal prompt" } }));
    expect(highlightedCount()).toBe(1);
    await act(async () => onClick(searchButton)());
    expect(searchInput()).toBeUndefined();
    expect(highlightedCount()).toBe(0);
  } finally {
    await act(async () => root.unmount());
  }
});

it("follows the bottom only after a terminal prompt is accepted", async () => {
  const container = installHostDom();
  const root = createRoot(container as unknown as Element);
  const agents = fakeAgentApi();
  const sessionId = "session-send-scroll";
  sessionConversation.send.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
  try {
    await act(async () => root.render(<I18nProvider locale="en">
      <SessionConversationPane session={fakeSession({ sessionId, stateSource: "integration" })}
        agents={agents} onOpenTerminal={() => {}} onSessionReplaced={() => {}} />
    </I18nProvider>));
    const messages = allNodes(container).find(node => node.attributes.class === "chat-messages")!;
    const geometry = Object.assign(messages, { scrollTop: 120, scrollHeight: 1200, clientHeight: 300 });
    const scrollKey = Object.keys(messages).find(name => name.startsWith("__reactProps$"))!;
    (messages as unknown as Record<string, { onScroll: (event: { currentTarget: typeof geometry }) => void }>)[scrollKey]
      .onScroll({ currentTarget: geometry });
    const form = allNodes(container).find(node => node.tagName === "FORM")!;
    const formKey = Object.keys(form).find(name => name.startsWith("__reactProps$"))!;
    const submit = () => (form as unknown as Record<string, { onSubmit: (event: { preventDefault: () => void }) => Promise<void> }>)[formKey]
      .onSubmit({ preventDefault: vi.fn() });
    await act(async () => inputProps(container).onChange({ target: { value: "Keep reading" } }));
    await act(async () => { await submit(); });
    expect(geometry.scrollTop).toBe(120);
    expect(inputProps(container).value).toBe("Keep reading");
    await act(async () => { await submit(); });
    expect(sessionConversation.send).toHaveBeenCalledTimes(2);
    expect(inputProps(container).value).toBe("");
    expect(geometry.scrollTop).toBe(1200);
  } finally {
    await act(async () => root.unmount());
    removeConversationDraft("session", sessionId);
  }
});

it("keeps terminal attachment preparation errors with the draft across a remount", async () => {
  const container = installHostDom();
  vi.stubGlobal("__TAURI_INTERNALS__", {});
  const root = createRoot(container as unknown as Element);
  const agents = fakeAgentApi();
  const sessionId = "session-preview-failure";
  const render = (show: boolean) => root.render(<I18nProvider locale="en">{show &&
    <SessionConversationPane session={fakeSession({ sessionId, stateSource: "integration" })}
      agents={agents} onOpenTerminal={() => {}} onSessionReplaced={() => {}} />}
  </I18nProvider>);
  const submit = () => {
    const form = allNodes(container).find(node => node.tagName === "FORM")!;
    const key = Object.keys(form).find(name => name.startsWith("__reactProps$"))!;
    return (form as unknown as Record<string, { onSubmit: (event: { preventDefault: () => void }) => Promise<void> }>)[key]
      .onSubmit({ preventDefault: vi.fn() });
  };
  let rejectCopy!: (error: Error) => void;
  let copyAttempts = 0;
  clipboard.invoke.mockImplementation(async (command: string) => {
    if (command === "agent_chat_paste_files") return ["C:/selected/screenshot.png"];
    if (command === "agent_chat_keep_image_preview") {
      if (++copyAttempts === 1) return new Promise((_resolve, reject) => { rejectCopy = reject; });
      return "C:/safe/screenshot.png";
    }
    return null;
  });
  sessionConversation.send.mockResolvedValue(true);
  try {
    await act(async () => render(true));
    await act(async () => inputProps(container).onChange({ target: { value: "Draft with attachment" } }));
    await act(async () => inputProps(container).onPaste({
      clipboardData: { items: [{ kind: "file", type: "image/png" }], getData: () => "" }, preventDefault: vi.fn(),
    }));
    let pending!: Promise<void>;
    await act(async () => { pending = submit(); });
    await act(async () => render(false));
    await act(async () => render(true));
    await act(async () => { await submit(); });
    expect(copyAttempts).toBe(1);
    await act(async () => render(false));
    await act(async () => { rejectCopy(new Error("fixture preview copy failed")); await pending; });
    await act(async () => render(true));
    expect(inputProps(container).value).toBe("Draft with attachment");
    expect(container.textContent).toContain("screenshot.png");
    expect(allNodes(container).filter(node => node.attributes.role === "alert" &&
      node.textContent.includes("fixture preview copy failed"))).toHaveLength(1);
    await act(async () => { await submit(); });
    expect(sessionConversation.send).toHaveBeenCalledOnce();
    expect(inputProps(container).value).toBe("");
    expect(container.textContent).not.toContain("fixture preview copy failed");
  } finally {
    await act(async () => root.unmount());
    removeConversationDraft("session", sessionId);
  }
});

it.each(["thread", "session"] as const)("sends the latest %s draft once before the next render", async kind => {
  const container = installHostDom();
  const root = createRoot(container as unknown as Element);
  const id = `live-composer-${kind}`;
  const thread = fakeThread({ id });
  const chat = fakeChatApi({ threads: [thread], activeThreadId: id });
  const agents = fakeAgentApi({ catalog: [fakeDefinition()] });
  sessionConversation.send.mockResolvedValue(true);
  try {
    await act(async () => root.render(<I18nProvider locale="en">{kind === "thread"
      ? <ChatView agents={agents} chat={chat} automations={fakeAutomationsApi()} onOpenSession={() => {}} />
      : <SessionConversationPane session={fakeSession({ sessionId: id, stateSource: "integration" })}
        agents={agents} onOpenTerminal={() => {}} onSessionReplaced={() => {}} />}
    </I18nProvider>));
    const form = allNodes(container).find(node => node.tagName === "FORM")!;
    const key = Object.keys(form).find(name => name.startsWith("__reactProps$"))!;
    const submit = () => (form as unknown as Record<string, { onSubmit: (event: { preventDefault: () => void }) => Promise<void> }>)[key]
      .onSubmit({ preventDefault: vi.fn() });
    await act(async () => {
      inputProps(container).onChange({ target: { value: "Latest draft" } });
      await Promise.all([submit(), submit()]);
    });
    const send = kind === "thread" ? vi.mocked(chat.send) : sessionConversation.send;
    expect(send).toHaveBeenCalledOnce();
    expect(send.mock.calls[0][kind === "thread" ? 1 : 0]).toBe("Latest draft");
    expect(inputProps(container).value).toBe("");
  } finally {
    await act(async () => root.unmount());
    removeConversationDraft(kind, id);
  }
});

it.each(["thread", "session"] as const)("waits for image previews in the %s composer and preserves later draft edits", async kind => {
  const container = installHostDom();
  vi.stubGlobal("__TAURI_INTERNALS__", {});
  const root = createRoot(container as unknown as Element);
  const thread = fakeThread({ id: "composer-draft-a" });
  const chat = fakeChatApi({ threads: [thread], activeThreadId: thread.id });
  const agents = fakeAgentApi({ catalog: [fakeDefinition()] });
  let finishCopy!: (value: string) => void;
  clipboard.invoke.mockImplementation(async (command: string) => {
    if (command === "agent_chat_paste_files") return ["C:/selected/screenshot.png"];
    if (command === "agent_chat_models") return [];
    if (command === "agent_chat_keep_image_preview") return new Promise(resolve => { finishCopy = resolve; });
    return null;
  });
  try {
    await act(async () => root.render(<I18nProvider locale="zh-TW">{kind === "thread"
      ? <ChatView agents={agents} chat={chat} automations={fakeAutomationsApi()} onOpenSession={() => {}} />
      : <SessionConversationPane session={fakeSession({ sessionId: thread.id, stateSource: "integration" })}
        agents={agents} onOpenTerminal={() => {}} onSessionReplaced={() => {}} />}</I18nProvider>));
    await act(async () => inputProps(container).onChange({ target: { value: "送出這張圖" } }));
    await act(async () => inputProps(container).onPaste({
      clipboardData: { items: [{ kind: "file", type: "image/png" }], getData: () => "" }, preventDefault: vi.fn(),
    }));
    const form = allNodes(container).find(node => node.tagName === "FORM")!;
    const key = Object.keys(form).find(name => name.startsWith("__reactProps$"))!;
    const submit = (form as unknown as Record<string, { onSubmit: (event: { preventDefault: () => void }) => Promise<void> }>)[key].onSubmit;
    let pending!: Promise<void>;
    await act(async () => { pending = submit({ preventDefault: vi.fn() }); });
    expect(chat.send).not.toHaveBeenCalled();
    expect(sessionConversation.send).not.toHaveBeenCalled();
    expect(inputProps(container).value).toBe("送出這張圖");
    await act(async () => inputProps(container).onChange({ target: { value: "下一則草稿" } }));
    await act(async () => { finishCopy("C:/safe/screenshot.png"); await pending; });
    if (kind === "thread") expect(chat.send).toHaveBeenCalledWith(thread.id, "送出這張圖",
      [expect.objectContaining({ path: "C:/selected/screenshot.png", preview: "C:/safe/screenshot.png" })], null, undefined, []);
    else expect(sessionConversation.send).toHaveBeenCalledWith(expect.stringContaining('"C:/safe/screenshot.png"'));
    expect(inputProps(container).value).toBe("下一則草稿");
  } finally { await act(async () => root.unmount()); }
});

it("offers files and images under plus, without a clipboard action", async () => {
  const container = installHostDom();
  const root = createRoot(container as unknown as Element);
  const choose = vi.fn();
  try {
    await act(async () => root.render(<I18nProvider locale="zh-TW"><ComposerAttachments disabled={false} onChoose={choose} /></I18nProvider>));
    await act(async () => onClick(allNodes(container).find(node => node.tagName === "BUTTON")!)());
    const buttons = allNodes(container).filter(node => node.tagName === "BUTTON");
    expect(buttons.map(node => node.textContent)).toEqual(["", "加入圖片", "加入檔案"]);
    expect(container.textContent).not.toContain("剪貼簿");
    await act(async () => onClick(buttons[2])());
    expect(choose).toHaveBeenCalledExactlyOnceWith("file");
    expect(allNodes(container).some(node => node.attributes.role === "dialog")).toBe(false);
  } finally { await act(async () => root.unmount()); }
});

it("does not expose a model dialog while settings are locked", async () => {
  const container = installHostDom();
  const root = createRoot(container as unknown as Element);
  const change = vi.fn();
  try {
    await act(async () => root.render(<ComposerPopover model label="test-model" disabled open onOpenChange={change}>choices</ComposerPopover>));
    expect(change).toHaveBeenCalledExactlyOnceWith(false);
    expect(container.textContent).not.toContain("choices");
  } finally { await act(async () => root.unmount()); }
});

it("starts dictation and swaps the empty voice action for send when content exists", async () => {
  const container = installHostDom();
  const root = createRoot(container as unknown as Element);
  const focus = vi.fn();
  const inputRef = createRef<HTMLTextAreaElement>();
  inputRef.current = { focus } as unknown as HTMLTextAreaElement;
  const props = { inputRef, draft: "", hasContent: false, blocked: false, working: false, sending: false,
    canSend: false, sendLabel: "送出", replyVersion: "old", replyText: "歷史回覆", onText: vi.fn(), onSubmit: vi.fn(), onNotice: vi.fn() };
  try {
    await act(async () => root.render(<I18nProvider locale="zh-TW"><ComposerVoiceControls {...props} /></I18nProvider>));
    let buttons = allNodes(container).filter(node => node.tagName === "BUTTON");
    expect(buttons[1].attributes.class).toBe("session-composer__voice");
    await act(async () => onClick(buttons[0])());
    expect(focus).toHaveBeenCalledOnce();
    expect(voice.start).toHaveBeenCalledOnce();
    await act(async () => root.render(<I18nProvider locale="zh-TW"><ComposerVoiceControls {...props} draft="草稿" hasContent canSend /></I18nProvider>));
    buttons = allNodes(container).filter(node => node.tagName === "BUTTON");
    expect(buttons[1].attributes.class).toBe("chat-send");
    expect(buttons[1].attributes.type).toBe("submit");
  } finally { await act(async () => root.unmount()); }
});

it("waits for an idle reply before speaking or auto-sending and stops without sending", async () => {
  const container = installHostDom();
  const root = createRoot(container as unknown as Element);
  const props = { inputRef: createRef<HTMLTextAreaElement>(), draft: "", hasContent: false, blocked: false,
    working: false, sending: false, canSend: false, sendLabel: "送出", replyVersion: "old", replyText: "歷史回覆",
    onText: vi.fn(), onSubmit: vi.fn(), onNotice: vi.fn() };
  const renderVoice = (changes: Partial<typeof props> = {}) => root.render(<I18nProvider locale="zh-TW"><ComposerVoiceControls {...props} {...changes} /></I18nProvider>);
  try {
    await act(async () => renderVoice());
    await act(async () => onClick(allNodes(container).filter(node => node.tagName === "BUTTON")[1])());
    expect(voice.speak).not.toHaveBeenCalled();
    await act(async () => { renderVoice({ working: true, draft: "新指令", hasContent: true, canSend: true, replyVersion: "new", replyText: "最新回覆" }); });
    await act(async () => { vi.advanceTimersByTime(3000); });
    expect(props.onSubmit).not.toHaveBeenCalled();
    expect(voice.speak).not.toHaveBeenCalled();
    await act(async () => renderVoice({ replyVersion: "new", replyText: "最新回覆" }));
    expect(voice.speak).toHaveBeenCalledExactlyOnceWith("最新回覆", "zh-Hant-TW");
    await act(async () => renderVoice({ draft: "新指令", hasContent: true, canSend: true, replyVersion: "new", replyText: "最新回覆" }));
    await act(async () => { vi.advanceTimersByTime(2500); });
    expect(props.onSubmit).toHaveBeenCalledOnce();
    await act(async () => onClick(allNodes(container).filter(node => node.tagName === "BUTTON")[1])());
    expect(voice.stop).toHaveBeenCalledWith(true);
    expect(voice.stopSpeaking).toHaveBeenCalled();
    await act(async () => { vi.advanceTimersByTime(3000); });
    expect(props.onSubmit).toHaveBeenCalledOnce();
  } finally { await act(async () => root.unmount()); }
});

it("opens native source and model choices from the composer without closing on a source change", async () => {
  const container = installHostDom();
  const root = createRoot(container as unknown as Element);
  const thread = fakeThread({ model: "test-model", items: [{ type: "text", id: "reply", text: "回覆" }] });
  const chat = fakeChatApi({ threads: [thread], activeThreadId: thread.id });
  const agents = fakeAgentApi({ catalog: [fakeDefinition(), fakeDefinition({ id: "claude", label: "Claude Code" })] });
  try {
    await act(async () => root.render(<I18nProvider locale="zh-TW"><ChatView agents={agents} chat={chat} automations={fakeAutomationsApi()} onOpenSession={() => {}} /></I18nProvider>));
    const modelButton = allNodes(container).find(node => node.attributes.class === "session-composer__model")!;
    await act(async () => onClick(modelButton)());
    const modelMenu = allNodes(container).find(node => node.attributes.role === "dialog" && node.attributes["aria-label"] === "test-model")!;
    const source = allNodes(modelMenu).find(node => node.tagName === "SELECT")!;
    const sourceKey = Object.keys(source).find(name => name.startsWith("__reactProps$"))!;
    const sourceChange = (source as unknown as Record<string, { onChange: (event: { currentTarget: { value: string } }) => void }>)[sourceKey].onChange;
    const option = allNodes(source).find(node => node.tagName === "OPTION" && node.textContent.includes("Claude Code"))!;
    await act(async () => sourceChange({ currentTarget: { value: option.attributes.value } }));
    expect(chat.updateThread).toHaveBeenCalledWith(thread.id, expect.objectContaining({ definitionId: "claude", model: "", accountProfileId: null }));
    expect(allNodes(container).some(node => node.attributes.role === "dialog" && node.attributes["aria-label"] === "test-model")).toBe(true);
  } finally { await act(async () => root.unmount()); }
});

it.each(["codex", "claude", "gemini"] as const)("changes composer permissions only to supported values (%s)", async definitionId => {
  const container = installHostDom();
  const root = createRoot(container as unknown as Element);
  const thread = fakeThread({ definitionId, permission: "readOnly" });
  const chat = fakeChatApi({ threads: [thread], activeThreadId: thread.id });
  const agents = fakeAgentApi({ catalog: [fakeDefinition({ id: definitionId })] });
  try {
    await act(async () => root.render(<I18nProvider locale="zh-TW"><ChatView agents={agents} chat={chat} automations={fakeAutomationsApi()} onOpenSession={() => {}} /></I18nProvider>));
    const trigger = allNodes(container).find(node => node.tagName === "BUTTON" && node.attributes.class?.includes("session-composer__access--editable"))!;
    expect(trigger).toBeDefined();
    await act(async () => onClick(trigger)());
    const choices = allNodes(container).filter(node => node.attributes.role === "menuitemradio");
    const workspace = choices.find(node => node.textContent.startsWith("可修改工作目錄")) ?? choices.find(node => node.textContent.startsWith("工作區"));
    expect(workspace).toBeDefined();
    if (definitionId === "gemini") expect(choices.some(node=>node.textContent.startsWith("每次詢問"))).toBe(false);
    await act(async () => onClick(workspace!)());
    expect(chat.updateThread).toHaveBeenCalledExactlyOnceWith(thread.id, { permission:"workspaceWrite" });
  } finally { await act(async () => root.unmount()); }
});

it.each(["running", "queued", "proxy"] as const)("keeps composer permission changes unavailable for %s conversations", async mode => {
  const container = installHostDom();
  const root = createRoot(container as unknown as Element);
  const thread = fakeThread({ runningTurnId: mode === "running" ? "turn" : null,
    pendingInputs: mode === "queued" ? [{ id: "queued", prompt: "Later", attachments: [], profileConfigPath: null, createdAt: 1 }] : [],
    ...(mode === "proxy" ? { provider: "cliproxyapi" as const, model: "proxy-model", nativeSessionId: null } : {}) });
  const chat = fakeChatApi({ threads: [thread], activeThreadId: thread.id });
  try {
    await act(async () => root.render(<I18nProvider locale="zh-TW"><ChatView agents={fakeAgentApi()} chat={chat} automations={fakeAutomationsApi()} onOpenSession={() => {}} /></I18nProvider>));
    const trigger = allNodes(container).find(node=>node.tagName === "BUTTON" && node.attributes.class?.includes("session-composer__access--editable"));
    if (mode === "proxy") expect(trigger).toBeUndefined();
    else expect(trigger?.attributes.disabled).toBeDefined();
    expect(chat.updateThread).not.toHaveBeenCalled();
  } finally { await act(async () => root.unmount()); }
});

it("retries only the latest writer conflict with its own prompt and attachments", async () => {
  const container = installHostDom();
  const root = createRoot(container as unknown as Element);
  const error = "This conversation is open in another Codex app";
  const conflict = (id: string) => ({ type: "turnEnd" as const, id: `${id}:end`, error, usage: null, costUsd: null, durationMs: null });
  const attachment = { path: "/fixture/context.png", name: "context.png", isImage: true };
  const thread = fakeThread({ nativeSessionId: "native-writer-test", items: [
    { type: "user", id: "previous:prompt", text: "Previous request", at: 1 },
    conflict("previous"),
    conflict("native-command"),
  ] });
  const chat = fakeChatApi({ threads: [thread], activeThreadId: thread.id });
  const agents = fakeAgentApi({ catalog: [fakeDefinition({ id: "codex", label: "Codex" })] });
  const automations = fakeAutomationsApi();
  const render = () => act(async () => {
    chat.threads = [{ ...thread }];
    root.render(<I18nProvider locale="zh-TW"><ChatView agents={agents} chat={chat}
      automations={automations} onOpenSession={() => {}} /></I18nProvider>);
  });
  const retry = () => allNodes(container).filter(node => node.tagName === "BUTTON" && node.textContent === "重試");
  try {
    await render();
    expect(retry().length).toBe(0);
    expect(container.textContent).toContain(error);

    thread.items = [...thread.items,
      { type: "user", id: "latest:prompt", text: "Original request", at: 2, attachments: [attachment] },
      { type: "user", id: "latest:steer:1", text: "Follow-up instruction", at: 3 },
      conflict("latest"),
    ];
    await render();
    expect(retry().length).toBe(1);
    const retryLatest = onClick(retry()[0]!);
    await act(async () => retryLatest());
    expect(chat.send).toHaveBeenCalledExactlyOnceWith(thread.id, "Original request", [attachment], null);

    thread.items = [...thread.items, { type: "user", id: "newer:prompt", text: "New request", at: 4 }];
    await act(async () => retryLatest());
    expect(chat.send).toHaveBeenCalledOnce();
    await render();
    expect(retry().length).toBe(0);
  } finally { await act(async () => root.unmount()); }
});

it("renders one archive status with working retry, dismiss and restore controls", async () => {
  const container = installHostDom();
  const root = createRoot(container as unknown as Element);
  const thread = fakeThread({ definitionId: "codex", nativeSessionId: "archive-fixture" });
  const failure = { id: thread.id, pending: false, error: "Archive failed in fixture" };
  const chat = fakeChatApi({ threads: [thread], activeThreadId: thread.id, removal: failure });
  const agents = fakeAgentApi();
  const automations = fakeAutomationsApi();
  const render = () => act(async () => root.render(<I18nProvider locale="zh-TW"><ChatView agents={agents} chat={chat}
    automations={automations} onOpenSession={() => {}} /></I18nProvider>));
  const status = () => allNodes(container).filter(node => node.attributes.class === "chat-archive-status");
  const buttons = () => allNodes(status()[0]!).filter(node => node.tagName === "BUTTON");
  const retryButtons = () => allNodes(container).filter(node => node.tagName === "BUTTON" && node.textContent === "重試封存");
  try {
    await render();
    expect(retryButtons()).toHaveLength(1);
    expect(status()[0]?.parentNode?.attributes.class).toBe("chat-main");
    expect(status()[0]?.textContent).toContain(failure.error);
    await act(async () => onClick(buttons()[0]!)());
    expect(chat.removeThread).toHaveBeenCalledExactlyOnceWith(thread.id, null);

    chat.removal = { ...failure, pending: true };
    await render();
    expect(buttons()).toHaveLength(2);
    expect(buttons().every(button => "disabled" in button.attributes)).toBe(true);

    chat.removal = failure;
    await render();
    await act(async () => onClick(buttons()[1]!)());
    expect(chat.dismissRemovalError).toHaveBeenCalledOnce();
    chat.removal = null;
    await render();
    expect(status()).toHaveLength(0);

    chat.archivedReceipt = { title: thread.title, pending: false, error: null };
    await render();
    expect(buttons()).toHaveLength(2);
    await act(async () => onClick(buttons()[0]!)());
    expect(chat.undoArchive).toHaveBeenCalledOnce();
    await act(async () => onClick(buttons()[1]!)());
    expect(chat.dismissArchivedReceipt).toHaveBeenCalledOnce();
    expect(chat.undoArchive).toHaveBeenCalledOnce();
    vi.mocked(chat.dismissArchivedReceipt).mockClear();

    chat.archivedReceipt = { ...chat.archivedReceipt, pending: true };
    await render();
    expect(buttons().every(button => "disabled" in button.attributes)).toBe(true);
    await act(async () => { vi.advanceTimersByTime(8000); });
    expect(chat.dismissArchivedReceipt).not.toHaveBeenCalled();

    chat.archivedReceipt = { ...chat.archivedReceipt, pending: false, error: "Could not restore" };
    await render();
    await act(async () => { vi.advanceTimersByTime(8000); });
    expect(status()[0]?.textContent).toContain("Could not restore");
    expect(chat.dismissArchivedReceipt).not.toHaveBeenCalled();

    chat.archivedReceipt = { ...chat.archivedReceipt, error: null };
    await render();
    const button = buttons()[0]!;
    const key = Object.keys(button).find(name => name.startsWith("__reactProps$"))!;
    const { onFocus, onBlur } = (button as unknown as Record<string, { onFocus: () => void; onBlur: () => void }>)[key];
    await act(async () => onFocus());
    await act(async () => { vi.advanceTimersByTime(8000); });
    expect(chat.dismissArchivedReceipt).not.toHaveBeenCalled();
    await act(async () => onBlur());
    await act(async () => { vi.advanceTimersByTime(7999); });
    expect(chat.dismissArchivedReceipt).not.toHaveBeenCalled();
    await act(async () => { vi.advanceTimersByTime(1); });
    expect(chat.dismissArchivedReceipt).toHaveBeenCalledOnce();
  } finally { await act(async () => root.unmount()); }
});

it("preserves IME, Shift+Enter and busy-turn queueing on the native textarea", async () => {
  const container = installHostDom();
  const root = createRoot(container as unknown as Element);
  const thread = fakeThread({ items: [{ type: "text", id: "reply", text: "回覆" }] });
  const chat = fakeChatApi({ threads: [thread], activeThreadId: thread.id });
  const agents = fakeAgentApi();
  const renderChat = () => root.render(<I18nProvider locale="zh-TW"><ChatView agents={agents} chat={chat} automations={fakeAutomationsApi()} onOpenSession={() => {}} /></I18nProvider>);
  const inputProps = () => {
    const input = allNodes(container).find(node => node.tagName === "TEXTAREA")!;
    const key = Object.keys(input).find(name => name.startsWith("__reactProps$"))!;
    return (input as unknown as Record<string, {
      onChange: (event: { target: { value: string } }) => void;
      onKeyDown: (event: { key: string; shiftKey: boolean; nativeEvent: { key: string; isComposing: boolean }; preventDefault: () => void }) => void;
    }>)[key];
  };
  const preventDefault = vi.fn();
  try {
    await act(async () => renderChat());
    await act(async () => inputProps().onChange({ target: { value: "第一則" } }));
    await act(async () => inputProps().onKeyDown({ key: "Enter", shiftKey: false, nativeEvent: { key: "Enter", isComposing: true }, preventDefault }));
    await act(async () => inputProps().onKeyDown({ key: "Enter", shiftKey: true, nativeEvent: { key: "Enter", isComposing: false }, preventDefault }));
    expect(chat.send).not.toHaveBeenCalled();
    expect(preventDefault).not.toHaveBeenCalled();
    await act(async () => inputProps().onKeyDown({ key: "Enter", shiftKey: false, nativeEvent: { key: "Enter", isComposing: false }, preventDefault }));
    expect(chat.send).toHaveBeenCalledWith(thread.id, "第一則", [], null, undefined, []);
    thread.runningTurnId = "turn-1";
    await act(async () => renderChat());
    await act(async () => inputProps().onChange({ target: { value: "下一則" } }));
    await act(async () => inputProps().onKeyDown({ key: "Enter", shiftKey: false, nativeEvent: { key: "Enter", isComposing: false }, preventDefault }));
    expect(chat.enqueue).toHaveBeenCalledWith(thread.id, "下一則", [], null, []);
    expect(chat.send).toHaveBeenCalledOnce();
  } finally { await act(async () => root.unmount()); }
});

it("keeps only advanced settings above a fresh conversation and moves reasoning into the model menu", async () => {
  const container = installHostDom();
  const root = createRoot(container as unknown as Element);
  const thread = fakeThread({ definitionId: "claude", model: "", effort: "high", workingDirectory: "" });
  const chat = fakeChatApi({ threads: [thread], activeThreadId: thread.id });
  try {
    await act(async () => root.render(<I18nProvider locale="zh-TW"><ChatView agents={fakeAgentApi({ catalog: [fakeDefinition({ id: "claude", label: "Claude Code" })] })} chat={chat} automations={fakeAutomationsApi()} onOpenSession={() => {}} /></I18nProvider>));
    const settings = allNodes(container).find(node => node.attributes.class === "chat-settings")!;
    expect(settings).toBeDefined();
    expect(allNodes(settings).filter(node => node.tagName === "SELECT")).toHaveLength(0);
    expect(settings.textContent).toContain("允許使用瀏覽器");
    expect(settings.textContent).toContain("MCP");
    expect(settings.textContent).toContain("指示");
    expect(allNodes(container).filter(node => node.tagName === "SELECT")).toHaveLength(0); // Permission is a themed menu.
    await act(async () => onClick(allNodes(container).find(node => node.attributes.class === "session-composer__model")!)());
    const menu = allNodes(container).find(node => node.attributes.role === "dialog")!;
    expect(menu).toBeDefined();
    expect(menu.textContent).toContain("來源");
    expect(menu.textContent).toContain("模型");
    const effort = allNodes(menu).find(node => node.tagName === "SELECT" && node.attributes["aria-label"] === "推理深度")!;
    expect(effort).toBeDefined();
    const key = Object.keys(effort).find(name => name.startsWith("__reactProps$"))!;
    const control = (effort as unknown as Record<string, { value: string; onChange: (event: { target: { value: string } }) => void }>)[key];
    expect(control.value).toBe("high");
    await act(async () => control.onChange({ target: { value: "max" } }));
    expect(chat.updateThread).toHaveBeenCalledWith(thread.id, { effort: "max" });
    await act(async () => control.onChange({ target: { value: "" } }));
    expect(chat.updateThread).toHaveBeenCalledWith(thread.id, { effort: null });
  } finally { await act(async () => root.unmount()); }
});

it("chooses and clears the working folder from the bottom context of a fresh conversation", async () => {
  const container = installHostDom();
  const root = createRoot(container as unknown as Element);
  const thread = fakeThread({ workingDirectory: "" });
  const chat = fakeChatApi({ threads: [thread], activeThreadId: thread.id });
  const render = () => root.render(<I18nProvider locale="zh-TW"><ChatView agents={fakeAgentApi()} chat={chat} automations={fakeAutomationsApi()} onOpenSession={() => {}} /></I18nProvider>);
  try {
    await act(async () => render());
    directoryDialog.open.mockResolvedValue("/synthetic/project");
    const choose = allNodes(container).find(node => node.attributes.class?.includes("session-composer__directory-button"))!;
    expect(choose.textContent).toBe("一般對話");
    await act(async () => onClick(choose)());
    expect(directoryDialog.open).not.toHaveBeenCalled();
    const other = allNodes(container).find(node => node.attributes.role === "menuitem" && node.textContent === "選擇其他資料夾…")!;
    await act(async () => onClick(other)());
    expect(directoryDialog.open).toHaveBeenCalledWith(expect.objectContaining({ directory: true, multiple: false }));
    expect(chat.updateThread).toHaveBeenCalledWith(thread.id, { workingDirectory: "/synthetic/project" });
    thread.workingDirectory = "/synthetic/project";
    await act(async () => render());
    const clear = allNodes(container).find(node => node.attributes.class === "session-composer__directory-clear")!;
    await act(async () => onClick(clear)());
    expect(chat.updateThread).toHaveBeenCalledWith(thread.id, { workingDirectory: "" });
    expect(allNodes(container).filter(node => node.attributes["aria-label"] === "選擇專案資料夾")).toHaveLength(1);
  } finally { await act(async () => root.unmount()); }
});

it.each(["running", "queued"] as const)("locks the bottom folder controls while %s", async mode => {
  const container = installHostDom();
  const root = createRoot(container as unknown as Element);
  const thread = fakeThread({ runningTurnId: mode === "running" ? "turn" : null,
    pendingInputs: mode === "queued" ? [{ id: "q", prompt: "Later", attachments: [], profileConfigPath: null, createdAt: 1 }] : [] });
  try {
    await act(async () => root.render(<I18nProvider locale="zh-TW"><ChatView agents={fakeAgentApi()} chat={fakeChatApi({ threads: [thread], activeThreadId: thread.id })} automations={fakeAutomationsApi()} onOpenSession={() => {}} /></I18nProvider>));
    const controls = allNodes(container).filter(node => node.attributes.class?.includes("session-composer__directory-"));
    expect(controls).toHaveLength(2);
    for (const node of controls) {
      const key = Object.keys(node).find(name => name.startsWith("__reactProps$"))!;
      expect((node as unknown as Record<string, { disabled: boolean }>)[key].disabled).toBe(true);
    }
    expect(directoryDialog.open).not.toHaveBeenCalled();
  } finally { await act(async () => root.unmount()); }
});
