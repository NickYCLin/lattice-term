import { act } from "react";
import { createRoot } from "react-dom/client";
import { beforeEach, expect, it, vi } from "vitest";
import { installFakeDom } from "./testFixtures/hookDom";
import { fakeAgentApi, fakeSession } from "./testFixtures/agentApis";
import { useSessionConversation, type SessionConversationMessage, type SessionConversationSnapshot } from "./useSessionConversation";
import { SESSION_PROMPT_NOT_READY } from "./sessionConversationReadiness";
import { removeConversationDraft } from "./useConversationDraft";

function snapshot(messages: SessionConversationMessage[] = []): SessionConversationSnapshot {
  return { availability: "ready", messages, truncated: false };
}

const { invoke, renderPreview } = vi.hoisted(() => ({ invoke: vi.fn(), renderPreview: vi.fn() }));
vi.mock("@tauri-apps/api/core", () => ({ invoke }));
vi.mock("./terminalPreview", () => ({ renderTerminalPreview: renderPreview }));
beforeEach(() => {
  renderPreview.mockReset().mockImplementation(async (snapshot: string) =>
    snapshot.replace(/\x1b\[[0-9;]*m/g, ""));
});

it.each(["idle", "done", "working"] as const)("checks backend readiness for a restored %s prompt and preserves a rejected draft", async state => {
  vi.useFakeTimers();
  const root = createRoot(installFakeDom() as unknown as Element);
  invoke.mockImplementation((command: string) => Promise.resolve(command === "agent_session_approval" ? null : snapshot()));
  const enqueue = vi.fn().mockRejectedValueOnce(SESSION_PROMPT_NOT_READY).mockResolvedValue({ depth: 0, queueId: null });
  const agents = fakeAgentApi({ enqueue, sessions: [fakeSession({ sessionId: "restored", state,
    stateSource: "heuristic", restoreExistingSession: true })] });
  let api!: ReturnType<typeof useSessionConversation>;
  function Probe() { api = useSessionConversation("restored", agents); return null; }
  try {
    await act(async () => { root.render(<Probe />); });
    await act(async () => { expect(await api.send("這是保留的草稿")).toBe(false); });
    expect(api.sendError).toBe(SESSION_PROMPT_NOT_READY);
    expect(enqueue).toHaveBeenCalledExactlyOnceWith("restored", "這是保留的草稿");
    expect(agents.send).not.toHaveBeenCalled();
    expect(agents.launch).not.toHaveBeenCalled();
    await act(async () => { expect(await api.send("這是保留的草稿")).toBe(true); });
    expect(enqueue.mock.calls).toEqual([["restored", "這是保留的草稿"], ["restored", "這是保留的草稿"]]);
    expect(api.sendError).toBeNull();
    expect(api.queued).toBe(0);
    await act(async () => { root.unmount(); });
  } finally { vi.useRealTimers(); vi.clearAllMocks(); }
});

it("shows a delayed enqueue rejection only when reopening its terminal conversation", async () => {
  vi.useFakeTimers();
  const root = createRoot(installFakeDom() as unknown as Element);
  invoke.mockImplementation(async command => command === "agent_session_conversation_snapshot" ? snapshot() : null);
  let rejectEnqueue!: (reason: Error) => void;
  const enqueue = vi.fn().mockImplementationOnce(() => new Promise((_resolve, reject) => { rejectEnqueue = reject; }))
    .mockResolvedValue({ depth: 1, queueId: "retry" });
  const agents = fakeAgentApi({ enqueue });
  let api!: ReturnType<typeof useSessionConversation>;
  function Probe({ sessionId }: { sessionId: string }) {
    api = useSessionConversation(sessionId, agents, false);
    return null;
  }
  const renderSession = (sessionId: string) => root.render(<Probe key={sessionId} sessionId={sessionId} />);
  try {
    await act(async () => renderSession("enqueue-error-a"));
    let pending!: Promise<boolean>;
    await act(async () => { pending = api.send("Retry this draft"); });
    await act(async () => renderSession("enqueue-error-b"));
    await act(async () => {
      rejectEnqueue(new Error("Queue write rejected"));
      expect(await pending).toBe(false);
    });
    expect(api.sendError).toBeNull();
    await act(async () => renderSession("enqueue-error-a"));
    expect(api.sendError).toBe("Queue write rejected");
    await act(async () => { expect(await api.send("Retry this draft")).toBe(true); });
    expect(api.sendError).toBeNull();
    expect(enqueue.mock.calls).toEqual(Array(2).fill(["enqueue-error-a", "Retry this draft"]));
  } finally {
    await act(async () => root.unmount());
    removeConversationDraft("session", "enqueue-error-a");
    removeConversationDraft("session", "enqueue-error-b");
    vi.useRealTimers();
  }
});

it("checks the live queue before consuming a receipt from the transcript", async () => {
  vi.useFakeTimers();
  const root = createRoot(installFakeDom() as unknown as Element);
  const original = { role: "user" as const, text: "same", nativeMessageId: "external" };
  let messages: SessionConversationMessage[] = [];
  invoke.mockImplementation(async command => command === "agent_session_conversation_snapshot" ? snapshot(messages) : null);
  let finishQueue!: (prompts: Awaited<ReturnType<ReturnType<typeof fakeAgentApi>["readQueue"]>>) => void;
  const readQueue = vi.fn()
    .mockRejectedValueOnce(new Error("temporary queue read failure"))
    .mockImplementationOnce(() => new Promise(resolve => { finishQueue = resolve; }))
    .mockResolvedValue([]);
  const agents = fakeAgentApi({ readQueue, enqueue: vi.fn().mockResolvedValue({ depth: 1, queueId: "waiting" }) });
  let api!: ReturnType<typeof useSessionConversation>;
  function Probe() { api = useSessionConversation("queue-reconcile", agents, false); return null; }
  try {
    await act(async () => root.render(<Probe />));
    expect(readQueue).not.toHaveBeenCalled();
    await act(async () => { expect(await api.send("same")).toBe(true); });
    messages = [original];
    await act(async () => { await vi.advanceTimersByTimeAsync(2000); });
    expect(api.readError).toBeNull();
    expect(api.messages).toMatchObject([original]);
    expect(api.submitted).toHaveLength(1);
    await act(async () => { await vi.advanceTimersByTimeAsync(2000); });
    const reply = { role: "assistant" as const, text: "live reply" };
    messages = [original, reply];
    await act(async () => { await vi.advanceTimersByTimeAsync(2000); });
    expect(api.messages).toMatchObject([original, reply]);
    expect(readQueue).toHaveBeenCalledTimes(2);
    await act(async () => { finishQueue([{ id: "waiting", text: "same", data: "", editable: true }]); });
    await act(async () => { await vi.advanceTimersByTimeAsync(2000); });
    expect(api.submitted).toHaveLength(1);
    messages = [original, { ...original, nativeMessageId: "delivered" }];
    await act(async () => { await vi.advanceTimersByTimeAsync(2000); });
    expect(api.submitted).toEqual([]);
    expect(agents.enqueue).toHaveBeenCalledExactlyOnceWith("queue-reconcile", "same");
  } finally {
    await act(async () => root.unmount());
    vi.useRealTimers(); vi.clearAllMocks();
  }
});

it("does not apply a late queue departure to an older transcript read", async () => {
  vi.useFakeTimers();
  const root = createRoot(installFakeDom() as unknown as Element);
  const external = { role: "user" as const, text: "same", nativeMessageId: "external" };
  let messages: SessionConversationMessage[] = [];
  invoke.mockImplementation(async command => command === "agent_session_conversation_snapshot" ? snapshot(messages) : null);
  let finishQueue!: (prompts: []) => void;
  const readQueue = vi.fn().mockImplementationOnce(() => new Promise(resolve => { finishQueue = resolve; }))
    .mockResolvedValue([]);
  const enqueue = vi.fn().mockResolvedValue({ depth: 1, queueId: "departing" });
  const agents = fakeAgentApi({ readQueue, enqueue });
  let api!: ReturnType<typeof useSessionConversation>;
  function Probe() { api = useSessionConversation("late-queue-departure", agents, false); return null; }
  try {
    await act(async () => root.render(<Probe />));
    await act(async () => { expect(await api.send("same")).toBe(true); });
    messages = [external];
    await act(async () => { await vi.advanceTimersByTimeAsync(2000); });
    expect(api.messages).toMatchObject([external]);
    await act(async () => { finishQueue([]); });
    expect(api.submitted).toHaveLength(1);
    messages = [{ ...external, nativeMessageId: "delivered" }];
    await act(async () => { await vi.advanceTimersByTimeAsync(2000); });
    expect(api.submitted).toEqual([]);
    expect(enqueue).toHaveBeenCalledOnce();
  } finally {
    await act(async () => root.unmount());
    vi.useRealTimers(); vi.clearAllMocks();
  }
});

it.each(["pending", "rejected"] as const)("reconciles immediate submissions while the queue read is %s", async queueState => {
  vi.useFakeTimers();
  const root = createRoot(installFakeDom() as unknown as Element);
  let messages: SessionConversationMessage[] = [];
  invoke.mockImplementation(async command => command === "agent_session_conversation_snapshot" ? snapshot(messages) : null);
  const readQueue = vi.fn().mockImplementation(async () => {
    if (queueState === "rejected") throw new Error("queue unavailable");
    return new Promise(() => {});
  });
  const enqueue = vi.fn()
    .mockResolvedValueOnce({ depth: 1, queueId: "waiting" })
    .mockResolvedValueOnce({ depth: 0, queueId: null });
  const agents = fakeAgentApi({ readQueue, enqueue });
  let api!: ReturnType<typeof useSessionConversation>;
  function Probe() { api = useSessionConversation(`independent-queue-${queueState}`, agents, false); return null; }
  try {
    await act(async () => root.render(<Probe />));
    await act(async () => { expect(await api.send("queued")).toBe(true); });
    await act(async () => { await vi.advanceTimersByTimeAsync(2000); });
    expect(readQueue).toHaveBeenCalledOnce();
    await act(async () => { expect(await api.send("immediate")).toBe(true); });
    messages = [{ role: "user", text: "immediate", nativeMessageId: "delivered-immediately" }];
    await act(async () => { await vi.advanceTimersByTimeAsync(2000); });
    expect(api.messages).toMatchObject(messages);
    expect(api.submitted.map(prompt => prompt.text)).toEqual(["queued"]);
    expect(enqueue).toHaveBeenCalledTimes(2);
  } finally {
    await act(async () => root.unmount());
    vi.useRealTimers(); vi.clearAllMocks();
  }
});

it("reads the selected session, rejects stale reads and sends only through that session's existing queue", async () => {
  vi.useFakeTimers();
  const root = createRoot(installFakeDom() as unknown as Element);
  let finish!: (value: SessionConversationSnapshot) => void;
  let conversationReads = 0;
  invoke.mockImplementation((command: string) => {
    if (command === "agent_session_approval" || command === "agent_session_goal") return Promise.resolve(null);
    conversationReads += 1;
    return conversationReads === 1
      ? new Promise(resolve => { finish = resolve; })
      : Promise.resolve(snapshot([{ role: "assistant", text: "second session" }]));
  });
  const enqueue = vi.fn().mockRejectedValueOnce(new Error("CLI is waiting for approval")).mockResolvedValue({ depth: 0, queueId: null });
  const agents = fakeAgentApi({ enqueue });
  let api!: ReturnType<typeof useSessionConversation>;
  function Probe({ id }: { id: string }) { api = useSessionConversation(id, agents); return null; }
  try {
    await act(async () => { root.render(<Probe id="first" />); });
    await act(async () => { root.render(<Probe id="second" />); });
    await act(async () => { finish(snapshot([{ role: "assistant", text: "stale" }])); });
    expect(api.messages[0].text).toBe("second session");
    await act(async () => { expect(await api.send("hello")).toBe(false); });
    expect(api.sendError).toContain("approval");
    await act(async () => { expect(await api.send("hello")).toBe(true); });
    expect(enqueue.mock.calls).toEqual([["second", "hello"], ["second", "hello"]]);
    expect(agents.launch).not.toHaveBeenCalled();
    expect(invoke.mock.calls.every(([command]) =>
      command === "agent_session_conversation_snapshot" || command === "agent_session_approval")).toBe(true);
    await act(async () => { root.unmount(); });
    const reads = invoke.mock.calls.length;
    await act(async () => { await vi.advanceTimersByTimeAsync(5000); });
    expect(invoke).toHaveBeenCalledTimes(reads);
  } finally { vi.useRealTimers(); vi.clearAllMocks(); }
});

it("reuses a slow transcript read when the session moves between panes", async () => {
  vi.useFakeTimers();
  const root = createRoot(installFakeDom() as unknown as Element);
  let finish!: (value: SessionConversationSnapshot) => void;
  const slowRead = new Promise<SessionConversationSnapshot>(resolve => { finish = resolve; });
  const read = vi.fn((sessionId: string) => sessionId === "slow-pane"
    ? slowRead : Promise.resolve(snapshot([{ role: "assistant", text: "other transcript" }])));
  invoke.mockImplementation((command: string, args: { sessionId: string }) =>
    command === "agent_session_conversation_snapshot" ? read(args.sessionId) : Promise.resolve(null));
  const agents = fakeAgentApi();
  let api!: ReturnType<typeof useSessionConversation>;
  function Probe({ sessionId }: { sessionId: string }) { api = useSessionConversation(sessionId, agents, false); return null; }
  try {
    await act(async () => root.render(<Probe key="main-slow" sessionId="slow-pane" />));
    await act(async () => root.render(<Probe key="main-other" sessionId="other-pane" />));
    expect(api.messages[0].text).toBe("other transcript");
    await act(async () => root.render(<Probe key="side-slow" sessionId="slow-pane" />));
    expect(api.loading).toBe(true);
    expect(read.mock.calls).toEqual([["slow-pane"], ["other-pane"]]);
    await act(async () => { finish(snapshot([{ role: "assistant", text: "slow transcript" }])); });
    expect(api.loading).toBe(false);
    expect(api.messages[0].text).toBe("slow transcript");
    expect(read).toHaveBeenCalledTimes(2);
    read.mockResolvedValueOnce(snapshot([{ role: "assistant", text: "new reply" }]));
    await act(async () => { await vi.advanceTimersByTimeAsync(2000); });
    expect(read.mock.calls).toEqual([["slow-pane"], ["other-pane"], ["slow-pane"]]);
    expect(api.messages[0].text).toBe("new reply");
  } finally {
    await act(async () => root.unmount());
    finish(snapshot());
    vi.useRealTimers();
    vi.clearAllMocks();
  }
});

it("shows live output during a slow transcript read and preserves the actual read error", async () => {
  vi.useFakeTimers();
  const root = createRoot(installFakeDom() as unknown as Element);
  let reject!: (error: Error) => void;
  let output!: (text: string) => void;
  const unsubscribe = vi.fn();
  const agents = fakeAgentApi({ onOutputTail: (_id, handler) => { output = handler; return unsubscribe; } });
  invoke.mockImplementation((command: string) => command === "agent_session_approval"
    ? Promise.resolve(null)
    : new Promise((_resolve, fail) => { reject = fail; }));
  const conversationReads = () => invoke.mock.calls.filter(([command]) => command === "agent_session_conversation_snapshot").length;
  let api!: ReturnType<typeof useSessionConversation>;
  function Probe() { api = useSessionConversation("selected", agents); return null; }
  try {
    await act(async () => { root.render(<Probe />); });
    await act(async () => { output("\x1b[31mWorking on files\x1b[0m"); await vi.advanceTimersByTimeAsync(8000); });
    expect(api.slow).toBe(true);
    expect(api.output).toBe("Working on files");
    expect(conversationReads()).toBe(1);
    await act(async () => { reject(new Error("The account directory is unavailable.")); });
    expect(api.readError).toBe("The account directory is unavailable.");
    expect(api.loading).toBe(false);
    expect(api.output).toBe("Working on files");
    await act(async () => { root.unmount(); });
    expect(unsubscribe).toHaveBeenCalledOnce();
  } finally { vi.useRealTimers(); vi.clearAllMocks(); }
});

it("answers the terminal's permission prompt by its own id", async () => {
  vi.useFakeTimers();
  const root = createRoot(installFakeDom() as unknown as Element);
  const prompt = { requestId: "r1", toolName: "Bash", summary: "mkdir build" };
  let waiting: typeof prompt | null = prompt;
  invoke.mockImplementation((command: string) => {
    if (command === "agent_session_approval") return Promise.resolve(waiting);
    if (command === "agent_answer_approval") { waiting = null; return Promise.resolve(true); }
    return Promise.resolve(snapshot());
  });
  let api!: ReturnType<typeof useSessionConversation>;
  function Probe() { api = useSessionConversation("selected", fakeAgentApi()); return null; }
  try {
    await act(async () => { root.render(<Probe />); });
    expect(api.approval).toEqual(prompt);
    await act(async () => { await api.answer(true); });
    expect(invoke).toHaveBeenCalledWith("agent_answer_approval", { sessionId: "selected", requestId: "r1", allow: true });
    expect(api.approval).toBeNull();
    expect(api.answerError).toBeNull();
    await act(async () => { await vi.advanceTimersByTimeAsync(1500); });
    expect(api.approval).toBeNull();
    await act(async () => { root.unmount(); });
  } finally { vi.useRealTimers(); vi.clearAllMocks(); }
});

it.each(["accepted", "elsewhere", "failed"])("preserves a newer permission prompt after an older answer is %s", async outcome => {
  vi.useFakeTimers();
  const root = createRoot(installFakeDom() as unknown as Element);
  let waiting = { requestId: "first", toolName: "Bash", summary: "first command" };
  let resolveAnswer!: (accepted: boolean) => void;
  let rejectAnswer!: (reason: Error) => void;
  const pending = new Promise<boolean>((resolve, reject) => { resolveAnswer = resolve; rejectAnswer = reject; });
  invoke.mockImplementation((command: string) => {
    if (command === "agent_session_approval") return Promise.resolve(waiting);
    if (command === "agent_answer_approval") return pending;
    return Promise.resolve(snapshot());
  });
  let api!: ReturnType<typeof useSessionConversation>;
  function Probe() { api = useSessionConversation("selected", fakeAgentApi()); return null; }
  try {
    await act(async () => { root.render(<Probe />); });
    let answer!: Promise<void>;
    await act(async () => { answer = api.answer(true); });
    waiting = { ...waiting, requestId: "second", summary: "second command" };
    await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
    expect(api.approval?.requestId).toBe("second");
    await act(async () => {
      if (outcome === "failed") rejectAnswer(new Error("old answer failed"));
      else resolveAnswer(outcome === "accepted");
      await answer;
    });
    expect(api.approval?.requestId).toBe("second");
    expect(api.answerError).toBeNull();
    expect(api.answering).toBe(false);
  } finally { await act(async () => { root.unmount(); }); vi.useRealTimers(); vi.clearAllMocks(); }
});

it("submits only one permission answer before React renders the busy state", async () => {
  vi.useFakeTimers();
  const root = createRoot(installFakeDom() as unknown as Element);
  let finish!: (accepted: boolean) => void;
  const pending = new Promise<boolean>(resolve => { finish = resolve; });
  invoke.mockImplementation((command: string) => {
    if (command === "agent_session_approval") return Promise.resolve({ requestId: "first", toolName: "Bash", summary: "command" });
    if (command === "agent_answer_approval") return pending;
    return Promise.resolve(snapshot());
  });
  let api!: ReturnType<typeof useSessionConversation>;
  function Probe() { api = useSessionConversation("selected", fakeAgentApi()); return null; }
  try {
    await act(async () => { root.render(<Probe />); });
    await act(async () => {
      const first = api.answer(true);
      const second = api.answer(false);
      finish(true);
      await Promise.all([first, second]);
    });
    expect(invoke.mock.calls.filter(([command]) => command === "agent_answer_approval")).toHaveLength(1);
  } finally { await act(async () => { root.unmount(); }); vi.useRealTimers(); vi.clearAllMocks(); }
});

it("does not restore an answered permission prompt from an older poll", async () => {
  vi.useFakeTimers();
  const root = createRoot(installFakeDom() as unknown as Element);
  const prompt = { requestId: "first", toolName: "Bash", summary: "command" };
  let finishRead!: (value: typeof prompt) => void;
  let reads = 0;
  invoke.mockImplementation((command: string) => {
    if (command === "agent_session_approval") {
      reads += 1;
      if (reads === 1) return Promise.resolve(prompt);
      return new Promise<typeof prompt>(resolve => { finishRead = resolve; });
    }
    if (command === "agent_answer_approval") return Promise.resolve(true);
    return Promise.resolve(snapshot());
  });
  let api!: ReturnType<typeof useSessionConversation>;
  function Probe() { api = useSessionConversation("selected", fakeAgentApi()); return null; }
  try {
    await act(async () => { root.render(<Probe />); });
    await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
    await act(async () => { await api.answer(true); });
    expect(api.approval).toBeNull();
    await act(async () => { finishRead(prompt); });
    expect(api.approval).toBeNull();
  } finally { await act(async () => { root.unmount(); }); vi.useRealTimers(); vi.clearAllMocks(); }
});

it("allows retry after a failed permission answer and clears the error for a new prompt", async () => {
  vi.useFakeTimers();
  const root = createRoot(installFakeDom() as unknown as Element);
  let waiting = { requestId: "first", toolName: "Bash", summary: "command" };
  let attempts = 0;
  invoke.mockImplementation((command: string) => {
    if (command === "agent_session_approval") return Promise.resolve(waiting);
    if (command === "agent_answer_approval") {
      attempts += 1;
      return attempts === 1 ? Promise.reject(new Error("retry needed")) : Promise.resolve(true);
    }
    return Promise.resolve(snapshot());
  });
  let api!: ReturnType<typeof useSessionConversation>;
  function Probe() { api = useSessionConversation("selected", fakeAgentApi()); return null; }
  try {
    await act(async () => { root.render(<Probe />); });
    await act(async () => { await api.answer(true); });
    expect(api.answerError).toBe("retry needed");
    expect(api.answering).toBe(false);
    waiting = { ...waiting, requestId: "second" };
    await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
    expect(api.answerError).toBeNull();
    await act(async () => { await api.answer(false); });
    expect(attempts).toBe(2);
    expect(api.approval).toBeNull();
  } finally { await act(async () => { root.unmount(); }); vi.useRealTimers(); vi.clearAllMocks(); }
});

it("ignores late previews from an older output snapshot or a different session", async () => {
  vi.useFakeTimers();
  const root = createRoot(installFakeDom() as unknown as Element);
  const pending: Array<(text: string) => void> = [];
  renderPreview.mockImplementation(() => new Promise<string>(resolve => { pending.push(resolve); }));
  invoke.mockResolvedValue(snapshot());
  let output!: (text: string) => void;
  const agents = fakeAgentApi({ onOutputTail: (_id, handler) => { output = handler; return vi.fn(); } });
  let api!: ReturnType<typeof useSessionConversation>;
  function Probe({ id }: { id: string }) { api = useSessionConversation(id, agents); return null; }
  try {
    await act(async () => { root.render(<Probe id="first" />); });
    await act(async () => { output("old frame"); await vi.advanceTimersByTimeAsync(100); });
    await act(async () => { output("latest frame"); await vi.advanceTimersByTimeAsync(100); });
    await act(async () => { pending[1]("latest frame"); });
    await act(async () => { pending[0]("old frame"); });
    expect(api.output).toBe("latest frame");
    await act(async () => { output("first session pending"); await vi.advanceTimersByTimeAsync(100); });
    await act(async () => { root.render(<Probe id="second" />); });
    await act(async () => { pending[2]("first session pending"); });
    expect(api.output).toBe("");
    await act(async () => { root.unmount(); });
  } finally { vi.useRealTimers(); vi.clearAllMocks(); }
});

it("reports preview errors without displaying raw control sequences", async () => {
  vi.useFakeTimers();
  const root = createRoot(installFakeDom() as unknown as Element);
  invoke.mockResolvedValue(snapshot());
  renderPreview.mockRejectedValue(new Error("Preview could not be rendered."));
  let output!: (text: string) => void;
  const agents = fakeAgentApi({ onOutputTail: (_id, handler) => { output = handler; return vi.fn(); } });
  let api!: ReturnType<typeof useSessionConversation>;
  function Probe() { api = useSessionConversation("selected", agents); return null; }
  try {
    await act(async () => { root.render(<Probe />); });
    await act(async () => { output("\x1b[1;1HWorking"); await vi.advanceTimersByTimeAsync(100); });
    expect(api.output).toBe("");
    expect(api.outputError).toBe("Preview could not be rendered.");
    await act(async () => { root.unmount(); });
  } finally { vi.useRealTimers(); vi.clearAllMocks(); }
});

it("refreshes immediately when the selected session captures its native ID", async () => {
  vi.useFakeTimers();
  const root = createRoot(installFakeDom() as unknown as Element);
  let reads = 0;
  invoke.mockImplementation((command: string) => {
    if (command === "agent_session_approval" || command === "agent_session_goal") return Promise.resolve(null);
    reads += 1;
    return Promise.resolve(reads === 1
      ? { availability: "waitingForIdentity", messages: [], truncated: false }
      : snapshot([{ role: "assistant", text: "native reply" }]));
  });
  let agents = fakeAgentApi({ sessions: [fakeSession({ sessionId: "selected" })] });
  let api!: ReturnType<typeof useSessionConversation>;
  function Probe() { api = useSessionConversation("selected", agents); return null; }
  try {
    await act(async () => { root.render(<Probe />); });
    expect(api.availability).toBe("waitingForIdentity");
    agents = fakeAgentApi({ sessions: [fakeSession({ sessionId: "selected", capturedSessionId: "native" })] });
    await act(async () => { root.render(<Probe />); });
    expect(reads).toBe(2);
    expect(api.availability).toBe("ready");
    expect(api.messages[0].text).toBe("native reply");
    agents = fakeAgentApi({ sessions: [...agents.sessions, fakeSession({ sessionId: "other", capturedSessionId: "other-native" })] });
    await act(async () => { root.render(<Probe />); });
    expect(reads).toBe(2);
    await act(async () => { root.unmount(); });
  } finally { vi.useRealTimers(); vi.clearAllMocks(); }
});

it("serializes reads across ID capture and rejects the old identity's result", async () => {
  vi.useFakeTimers();
  const root = createRoot(installFakeDom() as unknown as Element);
  let finish!: (value: SessionConversationSnapshot) => void;
  let reads = 0;
  invoke.mockImplementation((command: string) => {
    if (command === "agent_session_approval" || command === "agent_session_goal") return Promise.resolve(null);
    reads += 1;
    return reads === 1 ? new Promise(resolve => { finish = resolve; })
      : Promise.resolve({ ...snapshot([{ role: "assistant", text: "current" }]), truncated: true });
  });
  let agents = fakeAgentApi({ sessions: [fakeSession({ sessionId: "selected" })] });
  let api!: ReturnType<typeof useSessionConversation>;
  function Probe() { api = useSessionConversation("selected", agents); return null; }
  try {
    await act(async () => { root.render(<Probe />); });
    agents = fakeAgentApi({ sessions: [fakeSession({ sessionId: "selected", capturedSessionId: "native" })] });
    await act(async () => { root.render(<Probe />); });
    await act(async () => { await vi.advanceTimersByTimeAsync(3000); });
    expect(reads).toBe(1);
    expect(api.messages).toEqual([]);
    await act(async () => { finish(snapshot([{ role: "assistant", text: "stale" }])); });
    expect(reads).toBe(2);
    expect(api.messages[0].text).toBe("current");
    expect(api.truncated).toBe(true);
    await act(async () => { root.unmount(); });
  } finally { vi.useRealTimers(); vi.clearAllMocks(); }
});

it("waits for an in-flight snapshot before starting an explicitly requested refresh", async () => {
  vi.useFakeTimers();
  const root = createRoot(installFakeDom() as unknown as Element);
  let finish!: (value: SessionConversationSnapshot) => void;
  const read = vi.fn().mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }))
    .mockResolvedValue(snapshot([{ role: "assistant", text: "fresh transcript" }]));
  invoke.mockImplementation((command: string) => command === "agent_session_conversation_snapshot" ? read() : Promise.resolve(null));
  const agents = fakeAgentApi();
  let api!: ReturnType<typeof useSessionConversation>;
  function Probe() { api = useSessionConversation("manual-refresh", agents, false); return null; }
  try {
    await act(async () => root.render(<Probe />));
    await act(async () => api.refresh());
    expect(read).toHaveBeenCalledTimes(1);
    await act(async () => { finish(snapshot([{ role: "assistant", text: "superseded transcript" }])); });
    expect(read).toHaveBeenCalledTimes(2);
    expect(api.messages.map(message => message.text)).toEqual(["fresh transcript"]);
  } finally {
    await act(async () => root.unmount());
    finish(snapshot());
    vi.useRealTimers();
    vi.clearAllMocks();
  }
});

it("keeps the last readable snapshot and read error until a retry succeeds", async () => {
  vi.useFakeTimers();
  const root = createRoot(installFakeDom() as unknown as Element);
  let reads = 0;
  let finishRetry!: (value: SessionConversationSnapshot) => void;
  const retry = new Promise<SessionConversationSnapshot>(resolve => { finishRetry = resolve; });
  invoke.mockImplementation((command: string) => {
    if (command === "agent_session_approval" || command === "agent_session_goal") return Promise.resolve(null);
    reads += 1;
    return reads === 1
      ? Promise.resolve({ ...snapshot([{ role: "assistant", text: "retained" }]), truncated: true, diagnostics: { skippedRows: 2, reasons: { malformed: 2 }, partial: true } })
      : reads === 4 ? retry : Promise.reject(new Error("read failed"));
  });
  let api!: ReturnType<typeof useSessionConversation>;
  const agents = fakeAgentApi();
  function Probe() { api = useSessionConversation("selected", agents); return null; }
  try {
    await act(async () => { root.render(<Probe />); });
    await act(async () => { await vi.advanceTimersByTimeAsync(2000); });
    expect(api.messages[0].text).toBe("retained");
    expect(api.availability).toBe("ready");
    expect(api.truncated).toBe(true);
    expect(api.readError).toBe("read failed");
    await act(async () => api.refresh());
    expect(reads).toBe(3);
    expect(api.messages[0].text).toBe("retained");
    expect(api.truncated).toBe(true);
    expect(api.diagnostics?.skippedRows).toBe(2);
    expect(api.readError).toBe("read failed");
    await act(async () => api.refresh());
    expect(api.loading).toBe(true);
    expect(api.readError).toBe("read failed");
    expect(api.messages[0].text).toBe("retained");
    await act(async () => { finishRetry(snapshot([{ role: "assistant", text: "recovered" }])); });
    expect(api.loading).toBe(false);
    expect(api.readError).toBeNull();
    expect(api.messages[0].text).toBe("recovered");
  } finally {
    await act(async () => root.unmount());
    finishRetry(snapshot());
    vi.useRealTimers(); vi.clearAllMocks();
  }
});

it("does not process CLI repaint events when the conversation does not show terminal output", async () => {
  vi.useFakeTimers();
  const root = createRoot(installFakeDom() as unknown as Element);
  const onOutputTail = vi.fn();
  const agents = fakeAgentApi({ onOutputTail });
  invoke.mockImplementation((command: string) => Promise.resolve(command === "agent_session_approval" ? null : snapshot()));
  function Probe() { useSessionConversation("selected", agents, false); return null; }
  try {
    await act(async () => { root.render(<Probe />); await vi.advanceTimersByTimeAsync(3000); });
    expect(onOutputTail).not.toHaveBeenCalled();
    expect(renderPreview).not.toHaveBeenCalled();
    expect(invoke).toHaveBeenCalledWith("agent_session_conversation_snapshot", { sessionId: "selected" });
  } finally { await act(async () => root.unmount()); vi.useRealTimers(); vi.clearAllMocks(); }
});

it("updates native command receipts without retrying or sending a draft", async () => {
  vi.useFakeTimers();
  const root = createRoot(installFakeDom() as unknown as Element);
  let pending = true;
  const agents = fakeAgentApi();
  invoke.mockImplementation((command: string) => Promise.resolve(command === "agent_session_conversation_snapshot" ? { ...snapshot(), nativeCommandPending: pending } : null));
  let api!: ReturnType<typeof useSessionConversation>;
  function Probe() { api = useSessionConversation("selected", agents, false); return null; }
  try {
    await act(async () => { root.render(<Probe />); });
    expect(api.nativeCommandPending).toBe(true);
    pending = false;
    await act(async () => { await vi.advanceTimersByTimeAsync(2000); });
    expect(api.nativeCommandPending).toBe(false);
    expect(agents.enqueue).not.toHaveBeenCalled();
    expect(agents.send).not.toHaveBeenCalled();
  } finally { await act(async () => root.unmount()); vi.useRealTimers(); vi.clearAllMocks(); }
});

it.each([true, false])("sends session approval only when the terminal channel reports support (%s)", async canAllowSession => {
  vi.useFakeTimers();
  const root = createRoot(installFakeDom() as unknown as Element);
  const prompt = { requestId: "session-r", toolName: "Bash", summary: "mkdir build", canAllowSession };
  invoke.mockImplementation((command: string) => Promise.resolve(command === "agent_session_approval" ? prompt : command === "agent_answer_approval" ? true : snapshot()));
  let api!: ReturnType<typeof useSessionConversation>;
  function Probe() { api = useSessionConversation("selected", fakeAgentApi()); return null; }
  try {
    await act(async () => root.render(<Probe />));
    await act(async () => { await api.answer(true, true); });
    if (canAllowSession) expect(invoke).toHaveBeenCalledWith("agent_answer_approval", { sessionId: "selected", requestId: "session-r", allow: true, allowForSession: true });
    else {
      expect(invoke.mock.calls.some(([command]) => command === "agent_answer_approval")).toBe(false);
      expect(api.approval?.requestId).toBe("session-r");
    }
  } finally { await act(async () => root.unmount()); vi.useRealTimers(); vi.clearAllMocks(); }
});
