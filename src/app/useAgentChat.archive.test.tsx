import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { installFakeDom } from "./testFixtures/hookDom";
import { NativeHistoryContext, type NativeHistory } from "./useNativeConversations";
import { useAgentChat, type AgentChatApi } from "./useAgentChat";

const { invoke } = vi.hoisted(() => ({ invoke: vi.fn() }));
vi.mock("@tauri-apps/api/core", () => ({ invoke }));
vi.mock("@tauri-apps/api/event", () => ({ listen: async () => () => {} }));
vi.mock("./notificationSounds", () => ({ playCompletionSound: async () => "disabled" }));
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.clearAllMocks(); });

it("waits for an in-flight archive before dispatching chat input", async () => {
  const container = installFakeDom();
  vi.stubGlobal("addEventListener", () => {});
  vi.stubGlobal("removeEventListener", () => {});
  let failArchive!: (reason: Error) => void;
  invoke.mockImplementation(async command => {
    if (command === "agent_chat_delete_native_conversation") return new Promise<void>((_, reject) => { failArchive = reject; });
    if (command === "agent_chat_local_history_snapshot") return { messages: [], truncated: false, archived: false };
    if (command === "agent_chat_supported") return ["codex"];
  });
  let chat!: AgentChatApi;
  function Probe() { chat = useAgentChat(); return null; }
  const root = createRoot(container as unknown as Element);
  const history = { entries: [], profileKey: "[]" } as unknown as NativeHistory;
  try {
    await act(async () => root.render(<NativeHistoryContext.Provider value={history}><Probe /></NativeHistoryContext.Provider>));
    let id = "";
    await act(async () => {
      id = chat.importNativeConversation({ definitionId: "codex", nativeSessionId: "archive-race",
        workingDirectory: "/fixture", title: "Archive race", accountProfileId: null, messages: [] }).id;
    });
    await act(async () => {
      await chat.stop(id);
      chat.enqueue(id, "queued before archive", []);
    });
    let pendingArchive!: Promise<void>;
    await act(async () => { pendingArchive = chat.removeThread(id); });
    await act(async () => { chat.resumeQueue(id); });
    expect(invoke.mock.calls.filter(([command]) => command === "agent_chat_send")).toHaveLength(0);
    expect(chat.getThread(id)?.pendingInputs?.map(input => input.prompt)).toEqual(["queued before archive"]);
    await expect(chat.send(id, "manual send")).rejects.toThrow(/removing/i);
    await expect(chat.nativeFork(id, "fork")).rejects.toThrow(/removing/i);
    await expect(chat.continueInSession(id)).rejects.toThrow(/removing/i);
    await act(async () => { failArchive(new Error("Could not archive")); await pendingArchive; });
    expect(chat.removal?.error).toBe("Could not archive");
    expect(invoke.mock.calls.filter(([command]) => command === "agent_chat_send")).toHaveLength(1);
  } finally { await act(async () => root.unmount()); }
});

it.each(["fails", "succeeds"] as const)("does not dispatch a preparing turn when archive %s", async outcome => {
  const container = installFakeDom();
  vi.stubGlobal("addEventListener", () => {});
  vi.stubGlobal("removeEventListener", () => {});
  let finishPreparation!: () => void;
  let finishArchive!: () => void;
  invoke.mockImplementation(async command => {
    if (command === "agent_chat_models") return new Promise(resolve => { finishPreparation = () => resolve([]); });
    if (command === "agent_chat_delete_native_conversation") return new Promise<void>((resolve, reject) => {
      finishArchive = () => outcome === "succeeds" ? resolve() : reject(new Error("Could not archive"));
    });
    if (command === "agent_chat_local_history_snapshot") return { messages: [], truncated: false, archived: false };
    if (command === "agent_chat_supported") return ["codex"];
  });
  let chat!: AgentChatApi;
  function Probe() { chat = useAgentChat(); return null; }
  const root = createRoot(container as unknown as Element);
  const history = { entries: [], profileKey: "[]" } as unknown as NativeHistory;
  try {
    await act(async () => root.render(<NativeHistoryContext.Provider value={history}><Probe /></NativeHistoryContext.Provider>));
    let id = "";
    await act(async () => {
      id = chat.importNativeConversation({ definitionId: "codex", nativeSessionId: "archive-preparing",
        workingDirectory: "/fixture", title: "Archive while preparing", accountProfileId: null, messages: [] }).id;
    });
    let sending!: Promise<void>;
    await act(async () => { sending = chat.send(id, "preparing to send"); });
    await act(async () => chat.enqueue(id, "keep queued", []));
    let archiving!: Promise<void>;
    await act(async () => { archiving = chat.removeThread(id); });
    expect(invoke.mock.calls.filter(([command]) => command === "agent_chat_close")).toHaveLength(1);

    await act(async () => { finishPreparation(); await sending; });
    expect(invoke.mock.calls.filter(([command]) => command === "agent_chat_send")).toHaveLength(0);
    await act(async () => { finishArchive(); await archiving; });
    if (outcome === "succeeds") {
      expect(chat.getThread(id)).toBeUndefined();
      await act(async () => chat.undoArchive());
    } else {
      expect(chat.removal?.error).toBe("Could not archive");
    }
    expect(invoke.mock.calls.filter(([command]) => command === "agent_chat_send")).toHaveLength(0);
    const thread = chat.getThread(id);
    expect(thread).toMatchObject({ runningTurnId: null, queuePaused: true });
    expect(thread?.pendingInputs?.map(input => input.prompt)).toEqual(["keep queued"]);
    expect(thread?.items.filter(item => item.type === "turnEnd")).toHaveLength(1);
  } finally { await act(async () => root.unmount()); }
});

it("keeps failed archives retryable when another archive succeeds", async () => {
  const container = installFakeDom();
  vi.stubGlobal("addEventListener", () => {});
  vi.stubGlobal("removeEventListener", () => {});
  const failing = new Set(["first-failure", "second-failure"]);
  let finishSuccessfulArchive!: () => void;
  invoke.mockImplementation(async (command, args) => {
    if (command === "agent_chat_delete_native_conversation") {
      if (failing.has(args.nativeSessionId)) throw new Error(args.nativeSessionId);
      if (args.nativeSessionId === "slow-success") return new Promise<void>(resolve => { finishSuccessfulArchive = resolve; });
    }
    if (command === "agent_chat_local_history_snapshot") return { messages: [], truncated: false, archived: false };
    if (command === "agent_chat_supported") return ["codex"];
  });
  let chat!: AgentChatApi;
  function Probe() { chat = useAgentChat(); return null; }
  const root = createRoot(container as unknown as Element);
  const history = { entries: [], profileKey: "[]" } as unknown as NativeHistory;
  try {
    await act(async () => root.render(<NativeHistoryContext.Provider value={history}><Probe /></NativeHistoryContext.Provider>));
    const importConversation = (nativeSessionId: string) => chat.importNativeConversation({
      definitionId: "codex", nativeSessionId, workingDirectory: "/fixture", title: nativeSessionId, accountProfileId: null, messages: [],
    }).id;
    let slowId = "", firstId = "", secondId = "";
    await act(async () => {
      slowId = importConversation("slow-success");
      firstId = importConversation("first-failure");
      secondId = importConversation("second-failure");
    });
    await act(async () => { void chat.removeThread(slowId); });
    await act(async () => chat.removeThread(firstId));
    await act(async () => chat.removeThread(secondId));
    await act(async () => finishSuccessfulArchive());
    expect(chat.getThread(slowId)).toBeUndefined();
    expect(chat.removal).toEqual({ id: firstId, pending: false, error: "first-failure" });
    failing.delete("first-failure");
    await act(async () => chat.removeThread(firstId));
    expect(chat.getThread(firstId)).toBeUndefined();
    expect(chat.removal).toEqual({ id: secondId, pending: false, error: "second-failure" });
    await act(async () => chat.dismissRemovalError());
    expect(chat.removal).toBeNull();
    expect(chat.getThread(secondId)).toBeDefined();
  } finally { await act(async () => root.unmount()); }
});


it.each(["succeeds", "fails"] as const)("preserves archive recovery when an earlier restore %s", async restoreOutcome => {
  const container = installFakeDom();
  vi.stubGlobal("addEventListener", () => {});
  vi.stubGlobal("removeEventListener", () => {});
  const values = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
  });
  let allowArchive = false;
  let allowRestore = false;
  invoke.mockImplementation(async command => {
    if (command === "agent_chat_delete_native_conversation" && !allowArchive) throw new Error("Synthetic archive unavailable");
    if (command === "agent_chat_restore_codex_conversation" && !allowRestore) throw new Error("Synthetic restore unavailable");
    if (command === "agent_chat_local_history_snapshot") return { messages: [], truncated: false, archived: false };
    if (command === "agent_chat_supported") return ["codex"];
  });
  let chat!: AgentChatApi;
  function Probe() { chat = useAgentChat(); return null; }
  const root = createRoot(container as unknown as Element);
  const history = { entries: [], profileKey: "[]" } as unknown as NativeHistory;
  try {
    await act(async () => root.render(<NativeHistoryContext.Provider value={history}><Probe /></NativeHistoryContext.Provider>));
    let id = "";
    await act(async () => {
      id = chat.importNativeConversation({ definitionId: "codex", nativeSessionId: "synthetic-only",
        workingDirectory: "/fixture", title: "Synthetic archive failure", accountProfileId: "synthetic-account", messages: [] }).id;
    });
    await act(async () => chat.removeThread(id, "/synthetic/account"));
    expect(invoke.mock.calls.some(([command]) => command === "agent_chat_delete_native_conversation")).toBe(true);
    expect(chat.getThread(id)).toBeDefined();
    expect(chat.removal?.error).toContain("Synthetic archive unavailable");
    await act(async () => chat.dismissRemovalError());
    expect(chat.removal).toBeNull();
    expect(chat.getThread(id)).toBeDefined();
    allowArchive = true;
    await act(async () => { void chat.removeThread(id, "/synthetic/account"); void chat.removeThread(id, "/synthetic/account"); });
    expect(invoke.mock.calls.filter(([command]) => command === "agent_chat_delete_native_conversation")).toHaveLength(2);
    expect(chat.getThread(id)).toBeUndefined();
    expect(values.get("latticeterm.nativeConversationDismissed.v1") ?? "").not.toContain("synthetic-only");
    expect(chat.archivedReceipt).not.toBeNull();
    await act(async () => chat.dismissArchivedReceipt());
    expect(chat.archivedReceipt).toBeNull();
    await act(async () => chat.undoArchive());
    expect(chat.getThread(id)).toBeUndefined();
    expect(chat.archivedReceipt?.error).toContain("Synthetic restore unavailable");
    allowRestore = true;
    await act(async () => { void chat.undoArchive(); void chat.undoArchive(); });
    expect(invoke.mock.calls.filter(([command]) => command === "agent_chat_restore_codex_conversation")).toHaveLength(2);
    expect(chat.getThread(id)).toBeDefined();
    expect(chat.archivedReceipt).toBeNull();
    expect(chat.getThread(id)).toMatchObject({ nativeSessionId: "synthetic-only", workingDirectory: "/fixture", accountProfileId: "synthetic-account" });
    expect(invoke.mock.calls.filter(([command]) => command === "agent_chat_restore_codex_conversation").map(([, args]) => args)).toEqual([
      { nativeSessionId: "synthetic-only", profileConfigPath: "/synthetic/account" },
      { nativeSessionId: "synthetic-only", profileConfigPath: "/synthetic/account" },
    ]);
    let newerId = "";
    await act(async () => {
      newerId = chat.importNativeConversation({ definitionId: "codex", nativeSessionId: "synthetic-newer",
        workingDirectory: "/fixture", title: "Newer archive", accountProfileId: "synthetic-account", messages: [] }).id;
    });
    await act(async () => chat.removeThread(id));
    let finishRestore!: () => void;
    invoke.mockImplementation(async (command, args) => {
      if (command === "agent_chat_restore_codex_conversation" && args.nativeSessionId === "synthetic-only") {
        return new Promise<void>((resolve, reject) => {
          finishRestore = () => restoreOutcome === "succeeds" ? resolve() : reject(new Error("Earlier restore failed"));
        });
      }
      if (command === "agent_chat_local_history_snapshot") return { messages: [], truncated: false, archived: false };
    });
    let pendingRestore!: Promise<void>;
    await act(async () => { pendingRestore = chat.undoArchive(); });
    expect(chat.archivedReceipt?.pending).toBe(true);
    await act(async () => chat.removeThread(newerId));
    expect(chat.archivedReceipt).toMatchObject({ title: "Newer archive", pending: true, error: null });
    await act(async () => { finishRestore(); await pendingRestore; });
    expect(Boolean(chat.getThread(id))).toBe(restoreOutcome === "succeeds");
    expect(chat.archivedReceipt).toMatchObject({ title: "Newer archive", pending: false, error: null });
    await act(async () => chat.undoArchive());
    expect(chat.getThread(newerId)).toBeDefined();
    expect(chat.archivedReceipt).toBeNull();
  } finally { await act(async () => root.unmount()); }
});
