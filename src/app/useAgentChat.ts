import { structureContext } from "./memoryCompaction";
import { loadChatAccountProfiles } from "./chatAccountProfiles";
import { runtimeIdentity } from "./chatRuntimeStatus";
import type { NativeChatAction } from "./chatNativeActions";
import { isNativeHistoryMirror, refreshNativeHistoryMirror } from "./nativeHistoryMirror";
import { NativeHistoryGateError, nativeHistoryReadyKey } from "./nativeHistoryGate";
import { useNativeHistory, useNativeConversationMessages, type NativeHistory } from "./useNativeConversations";
import { dismissNativeConversation, restoreNativeConversation } from "./nativeConversationDismissals";
import { removeConversationDraft } from "./useConversationDraft";
/**
 * Chat threads with an agent CLI, kept in the WebView and driven by the
 * Rust chat runner.
 *
 * Threads persist in browser storage so a conversation can be picked up
 * after a restart: the CLI's own session id is what makes that work, and
 * the messages shown are a bounded local copy. A running turn never
 * survives a reload, because its process belonged to the window that went.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChatCompletionTracker } from "./chatCompletion";
import { findCliProxy, loadCliProxySettings } from "./cliProxyApi";
import { proxyChatHistory } from "./proxyChat";
import { keepChatAttachmentPreviews } from "./chatAttachmentPreviews";
import { ChatQueueError, enqueueChatInput, editQueuedChatInput, removeQueuedInput, type QueuedChatInput } from "./chatInputQueue";
import { playCompletionSound, type NotificationSoundChoice } from "./notificationSounds";
import {
  applyChatEvent,
  appendSteeredInput,
  beginTurn,
  branchThread,
  noteDelegationFinished,
  threadTitle,
  defaultPermission,
  permissionsFor,
  handoffTranscript,
  handoffSourceItems,
  supportsBrowser,
  completionNotificationText,
  effortForTurn,
  createThread,
  decideApproval,
  failTurn,
  handoffThreadAccount,
  importNativeConversation,
  nativeHistoryItems,
  importArchivedConversation,
  handoffThread,
  changeThreadDirectory,
  selectThreadModel,
  promptForTurn,
  loadStoredThreads,
  saveStoredThreads,
  type ChatDefinitionId,
  type ChatAttachment,
  type ChatMention,
  type ChatEvent,
  type ChatEventEnvelope,
  type ChatModelChoice,
  type ChatModelList,
  type ChatPermission,
  type ChatThread,
  type NativeHistoryMessage,
} from "./agentChat";
import { desktopChatAccess } from "./desktopChat";
import { hasDesktopBackend } from "./nativeRuntime";
import {
  cancelFleetTurn,
  launchFleetPlan,
  readFleetOutput,
  sendFleetPrompt,
  waitFleetState,
} from "./remoteFleet";
import { useSharedSidebarLayout } from "./sharedSidebarLayout";
import {
  chatFolderNodeId,
  chatThreadNodeId,
} from "./chatThreadLayout";
import { reconcileProjectChatLayout } from "./chatConversationSidebar";
import {
  createSessionSidebarFolder,
  expandSessionSidebarAncestors,
  moveSessionSidebarNode,
  removeSessionSidebarFolder,
  renameSessionSidebarFolder,
  toggleSessionSidebarFolder,
  type SessionSidebarLayout,
} from "./sessionSidebarLayout";

async function core() {
  return import("@tauri-apps/api/core");
}

async function events() {
  return import("@tauri-apps/api/event");
}

const EVENT_CHAT = "agent-chat://event";
const SAVE_DELAY_MS = 400;
const FALLBACK_SUPPORTED: ChatDefinitionId[] = [
  "claude",
  "codex",
  "gemini",
  "antigravity",
];

export interface ChatThreadSettings {
  provider?: "cliproxyapi";
  proxyId?: string;
  browserEnabled?: boolean;
  planMode?: boolean;
  definitionId: ChatDefinitionId;
  workingDirectory: string;
  permission: ChatPermission;
  model: string;
  accountProfileId?: string | null;
  /** Reasoning level; null returns to the default. */
  effort?: string | null;
}

export interface ChatThreadCreation extends ChatThreadSettings {
  handoff?: ChatThread["handoff"];
  title?: string;
  automationId?: string;
  /** False keeps the current thread in front, for runs started by a schedule. */
  activate?: boolean;
}

export interface AgentChatApi {
  removal: { id: string; pending: boolean; error: string | null } | null;
  pendingRemovals: ReadonlySet<string>;
  dismissRemovalError: () => void;
  archivedReceipt: { title: string; pending: boolean; error: string | null } | null;
  dismissArchivedReceipt: () => void;
  undoArchive: () => Promise<void>;
  nativeRead: ChatNativeRead | null;
  getNativeRead: (id: string) => ChatNativeRead | null;
  isThreadHistoryReady: (thread: ChatThread) => boolean;
  setSideHistoryThreadId: (id: string | null) => void;
  /** True when send() may proceed for the active native-history thread. */
  historyReady: boolean;
  threads: ChatThread[];
  getThread: (id: string) => ChatThread | undefined;
  activeThreadId: string | null;
  setActiveThreadId: (id: string | null) => void;
  /** CLIs the backend can drive in chat mode. */
  supported: readonly ChatDefinitionId[];
  createThread: (settings: ChatThreadCreation) => ChatThread;
  importNativeConversation: (settings: {
    definitionId: ChatDefinitionId;
    nativeSessionId: string;
    workingDirectory: string;
    title: string;
    accountProfileId: string | null;
    messages: readonly NativeHistoryMessage[];
    /** Explicit read-only mirror of a still-running PTY. */
    sessionSource?: boolean;
    model?: string;
    provider?: "cliproxyapi";
    proxyId?: string;
  }) => ChatThread;
  importArchivedConversation: (settings: {
    definitionId: "codex" | "claude";
    title: string;
    messages: readonly NativeHistoryMessage[];
  }) => ChatThread;
  /**
   * A turn that already happened elsewhere (the background service ran an
   * automation): the thread is created and the recorded events are folded
   * in through the same reducer a live turn uses, then marked unread.
   */
  importRecordedTurn: (
    settings: ChatThreadCreation,
    turnId: string,
    prompt: string,
    events: readonly ChatEvent[],
    startedAt: number,
  ) => ChatThread;
  /** Flags a thread as having news the user has not seen. */
  markUnread: (id: string, unread: boolean) => void;
  updateThread: (id: string, patch: Partial<ChatThreadSettings>) => void;
  /** Starts a new native conversation with another CLI and carries safe context. */
  handoffThread: (id: string, definitionId: ChatDefinitionId, model: string) => void;
  handoffThreadAccount: (id: string, accountProfileId: string | null) => void;
  removeThread: (id: string, profileConfigPath?: string | null) => Promise<void>;
  /** Moves a thread out of the main list, or back into it. */
  shelveThread: (id: string, shelved: boolean) => void;
  /**
   * Hand the conversation to a terminal session: end the chat page's own
   * process for it so only the terminal writes the transcript.
   */
  continueInSession: (id: string, launch?: () => Promise<void>) => Promise<void>;
  /** Apply what the terminal added, once the thread is back on this page. */
  updateThreadFromSession: (id: string, update: (thread: ChatThread) => ChatThread) => void;
  /**
   * Starts a new thread from an earlier point of `id`, up to and including
   * `throughItemId`, and opens it. `suffix` marks its title as a branch.
   */
  nativeFork: (id: string, suffix: string, throughItemId?: string, beforeTurn?: boolean, sessionSourceId?: string) => Promise<ChatThread | null>;
  branchThread: (id: string, throughItemId: string, suffix: string) => ChatThread | null;
  /**
   * Hands a subtask to an assistant as its own conversation in the same
   * folder and starts it at once; the parent keeps working. With context,
   * the subtask gets the parent's messages as untrusted reference.
   */
  delegate: (
    parentId: string,
    definitionId: ChatDefinitionId,
    prompt: string,
    withContext: boolean,
    attachments?: ChatAttachment[],
  ) => ChatThread | null;
  /**
   * The same, on another machine's Agent Fleet: a saved launch item there is
   * started and given the task, and the conversation here mirrors its output.
   */
  delegateRemote: (
    parentId: string,
    target: { id: string; label: string },
    planId: string,
    prompt: string,
    withContext: boolean,
  ) => Promise<ChatThread | null>;
  send: (
    id: string,
    prompt: string,
    attachments?: readonly ChatAttachment[],
    profileConfigPath?: string | null,
    queuedInputId?: string,
    mentions?: readonly ChatMention[],
    nativeAction?: NativeChatAction,
  ) => Promise<void>;
  stop: (id: string, expectedTurnId?: string) => Promise<void>;
  steer: (id: string, prompt: string, attachments: readonly ChatAttachment[], expectedTurnId?: string, mentions?: readonly ChatMention[]) => Promise<void>;
  enqueue: (id: string, prompt: string, attachments: readonly ChatAttachment[], profileConfigPath?: string | null, mentions?: readonly ChatMention[]) => void;
  removeQueued: (id: string, inputId: string) => void;
  editQueued: (id: string, expected: QueuedChatInput, prompt: string) => boolean;
  resumeQueue: (id: string) => void;
  /** Answers an approval card; rejects with the reason when it cannot. */
  respond: (id: string, requestId: string, allow: boolean, message?: string, expectedTurnId?: string, allowForSession?: boolean) => Promise<void>;
  /** The models a CLI offers, fetched once per session on first request. */
  models: Record<ChatDefinitionId, ChatModelList>;
  loadModels: (definitionId: ChatDefinitionId) => void;
  /** Folders and ordering of the thread list. */
  layout: SessionSidebarLayout;
  createFolder: (name: string, parentId: string | null) => void;
  renameFolder: (folderId: string, name: string) => void;
  removeFolder: (folderId: string) => void;
  moveNode: (nodeId: string, parentId: string | null, beforeNodeId: string | null) => void;
  toggleFolder: (folderId: string) => void;
}

/** Asks the app to show a conversation, from outside the chat view. */
export const OPEN_CHAT_EVENT = "latticeterm:open-chat";
const NOTIFICATION_RETURN_MS = 2 * 60 * 1000;

function sessionApprovalScope(thread: ChatThread): string {
  return JSON.stringify([runtimeIdentity(thread), thread.permission, thread.archived, thread.continuedInSession]);
}
function sessionCommandKey(name: string, input: string): string | null {
  if (name !== "command") return null;
  try {
    const value = JSON.parse(input);
    if (!value.approvalContext || typeof value.approvalContext !== "object" || Array.isArray(value.approvalContext)
      || typeof value.cwd !== "string" || !value.cwd || !(typeof value.command === "string" && value.command
      || Array.isArray(value.command) && value.command.length && value.command.every((part: unknown) => typeof part === "string"))) return null;
    return JSON.stringify([name, input]);
  } catch { return null; }
}


interface ChatNativeRead {
  diagnostics?: import("./nativeReadDiagnostics").NativeReadDiagnostics;
  threadId: string;
  ready: boolean;
  loading: boolean;
  error: string | null;
  refresh: () => void;
}

function useChatNativeRead(
  thread: ChatThread | undefined,
  history: NativeHistory | null,
  profileKey: string,
  readyThreads: Set<string>,
  changeThreads: (update: (current: ChatThread[]) => ChatThread[]) => void,
) {
  const entry = useMemo(() => thread && history
    ? history.entries.find(candidate => candidate.definitionId === thread.definitionId && candidate.profileId === thread.accountProfileId && candidate.nativeSessionId === thread.nativeSessionId)
      ?? { definitionId: thread.definitionId, profileId: thread.accountProfileId, nativeSessionId: thread.nativeSessionId!,
        title: thread.title, workingDirectory: thread.workingDirectory, resumable: false, updatedAt: 0, archived: thread.nativeHistoryArchived }
    : null, [history?.entries, thread?.definitionId, thread?.accountProfileId, thread?.nativeSessionId, thread?.title, thread?.workingDirectory, thread?.nativeHistoryArchived]);
  const { value, busy, error, refresh } = useNativeConversationMessages(entry, profileKey);
  const threadId = thread?.id;
  const readyKey = thread && nativeHistoryReadyKey(thread.id, thread.nativeSessionId, thread.accountProfileId, profileKey);
  useEffect(() => {
    if (!threadId || !entry || !value || !readyKey) return;
    changeThreads(current => {
      const old = current.find(candidate => candidate.id === threadId);
      if (!old) return current;
      const next = refreshNativeHistoryMirror(old, entry, value);
      return next === old ? current : current.map(candidate => candidate.id === threadId ? next : candidate);
    });
    readyThreads.add(readyKey);
  }, [entry, value, threadId, readyKey, readyThreads, changeThreads]);
  const read = useMemo<ChatNativeRead | null>(() => threadId ? {
    threadId, ready: value !== null, loading: !value && (busy || !error), error, refresh, diagnostics: value?.diagnostics,
  } : null, [threadId, value, busy, error, refresh]);
  return { read, readyKey: value ? readyKey : undefined, value };
}

export function useAgentChat(
  completionSound: NotificationSoundChoice = "off",
  completionVolume = 60,
  completionNotification = false,
): AgentChatApi {
  const removals = useRef(new Set<string>());
  const [pendingRemovals, setPendingRemovals] = useState<ReadonlySet<string>>(new Set());
  const [removalErrors, setRemovalErrors] = useState<NonNullable<AgentChatApi["removal"]>[]>([]);
  const removal = removalErrors[0] ?? null;
  const dismissRemovalError = useCallback(() => {
    if (!removal) return;
    setRemovalErrors(current => current.filter(entry => entry.id !== removal.id || entry.pending));
  }, [removal]);
  const [archivedReceipt, setArchivedReceipt] = useState<AgentChatApi["archivedReceipt"]>(null);
  const dismissArchivedReceipt = useCallback(() => {
    setArchivedReceipt(current => current === archivedReceipt ? null : current);
  }, [archivedReceipt]);
  const archivedThread = useRef<{ thread: ChatThread; profile: string | null } | null>(null);
  const restoringArchive = useRef(false);
  const completionTracker = useRef(new ChatCompletionTracker());
  const soundRef = useRef(completionSound);
  soundRef.current = completionSound;
  const volumeRef = useRef(completionVolume);
  volumeRef.current = completionVolume;
  const notifyRef = useRef(completionNotification);
  notifyRef.current = completionNotification;
  /** The conversation the last system notification was about, and when. */
  const notifiedRef = useRef<{ threadId: string; at: number } | null>(null);

  // Where the system cannot report a click on the notification (macOS and
  // Windows through the plugin), clicking it brings the window forward;
  // coming back soon after a notification opens the conversation it named.
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.addEventListener !== "function") return;
    const onFocus = () => {
      const notified = notifiedRef.current;
      notifiedRef.current = null;
      if (notified && Date.now() - notified.at < NOTIFICATION_RETURN_MS) {
        window.dispatchEvent(new CustomEvent(OPEN_CHAT_EVENT, { detail: notified.threadId }));
      }
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, []);
  const [threads, setThreads] = useState<ChatThread[]>(() =>
    typeof localStorage === "undefined" ? [] : loadStoredThreads(localStorage),
  );
  const [activeThreadId, setActiveThreadId] = useState<string | null>(
    () => threads[0]?.id ?? null,
  );
  const [supported, setSupported] = useState<ChatDefinitionId[]>(FALLBACK_SUPPORTED);
  const [models, setModels] = useState<Record<ChatDefinitionId, ChatModelList>>({
    claude: { state: "idle" },
    codex: { state: "idle" },
    gemini: { state: "idle" },
    antigravity: { state: "idle" },
  });
  const modelsRef = useRef(models);
  modelsRef.current = models;
  const [storedLayout, setStoredLayout] = useSharedSidebarLayout();
  const layout = useMemo(() => reconcileProjectChatLayout(storedLayout, threads), [storedLayout, threads]);
  useEffect(() => {
    setStoredLayout(current => reconcileProjectChatLayout(current, threads));
  }, [threads, setStoredLayout]);
  const threadsRef = useRef(threads);
  const preparingTurns = useRef(new Set<string>());
  const pendingSteers = useRef(new Set<string>());
  const pendingApprovals = useRef(new Map<string, Promise<void>>());
  // In-memory only: native writers are released between turns, losing their
  // approval cache. Reuse only an acknowledged identical command in this UI
  // session, never a different command, account, permission or restored window.
  const sessionApprovals = useRef(new Map<string, { scope: string; commands: Set<string> }>());
  const respondRef = useRef<AgentChatApi["respond"] | null>(null);
  const handingOffThreads = useRef(new Set<string>());
  const [pendingHandoffs, setPendingHandoffs] = useState<ReadonlySet<string>>(new Set());
  threadsRef.current = threads;
  const changeThreads = useCallback((update: (current: ChatThread[]) => ChatThread[]) => {
    const next = update(threadsRef.current);
    for (const [id, approved] of sessionApprovals.current) {
      const thread = next.find(entry => entry.id === id);
      if (!thread || approved.scope !== sessionApprovalScope(thread)) sessionApprovals.current.delete(id);
    }
    threadsRef.current = next;
    setThreads(next);
  }, []);

  const interruptPreparingTurn = useCallback((id: string, turnId: string | null) => {
    // The backend has not received this turn, so finish it locally.
    if (!turnId || !preparingTurns.current.delete(turnId)) return false;
    completionTracker.current.cancel(id);
    changeThreads(current => current.map(entry => entry.id === id ? applyChatEvent(entry, {
      threadId: id, turnId,
      event: { kind: "finished", nativeSessionId: null, usage: null, costUsd: null,
        durationMs: null, error: "The turn was interrupted." },
    }) : entry));
    return true;
  }, [changeThreads]);

  const nativeHistory = useNativeHistory();
  const [sideHistoryThreadId, setSideHistoryThreadId] = useState<string | null>(null);
  const mirror = threads.find(thread => thread.id === activeThreadId && isNativeHistoryMirror(thread) && !thread.runningTurnId);
  const sideMirror = sideHistoryThreadId === activeThreadId ? undefined
    : threads.find(thread => thread.id === sideHistoryThreadId && isNativeHistoryMirror(thread) && !thread.runningTurnId);
  const readyNativeThreads = useRef(new Set<string>());
  const profileKey = nativeHistory?.profileKey ?? "[]";
  const nativeReadProfileKey = useRef(profileKey);
  nativeReadProfileKey.current = profileKey;
  const mainHistory = useChatNativeRead(mirror, nativeHistory, profileKey, readyNativeThreads.current, changeThreads);
  const sideHistory = useChatNativeRead(sideMirror, nativeHistory, profileKey, readyNativeThreads.current, changeThreads);
  const nativeRead = mainHistory.read;
  const sideNativeRead = sideHistory.read;
  const getNativeRead = useCallback((id: string) => nativeRead?.threadId === id ? nativeRead
    : sideNativeRead?.threadId === id ? sideNativeRead : null, [nativeRead, sideNativeRead]);
  const currentNativeRead = useRef(getNativeRead);
  currentNativeRead.current = getNativeRead;
  const isHistoryReady = useCallback((thread: ChatThread) => !thread.nativeHistorySource || readyNativeThreads.current.has(nativeHistoryReadyKey(
    thread.id, thread.nativeSessionId, thread.accountProfileId, nativeReadProfileKey.current,
  )), []);
  const isThreadHistoryReady = useCallback((thread: ChatThread) => {
    if (isHistoryReady(thread)) return true;
    const key = nativeHistoryReadyKey(thread.id, thread.nativeSessionId, thread.accountProfileId, profileKey);
    return key === mainHistory.readyKey || key === sideHistory.readyKey;
  }, [isHistoryReady, profileKey, mainHistory.readyKey, sideHistory.readyKey]);

  // Persist a little after the last change so a streaming reply does not
  // rewrite storage on every token.
  useEffect(() => {
    if (typeof localStorage === "undefined") return;
    const timer = setTimeout(() => saveStoredThreads(localStorage, threads), SAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [threads]);

  useEffect(() => {
    const flush = () => {
      if (typeof localStorage !== "undefined") saveStoredThreads(localStorage, threadsRef.current);
    };
    window.addEventListener?.("pagehide", flush);
    return () => { window.removeEventListener?.("pagehide", flush); flush(); };
  }, []);

  useEffect(() => {
    if (!hasDesktopBackend()) return;
    let disposed = false;
    let stop: (() => void) | null = null;

    (async () => {
      const [{ invoke }, { listen }] = await Promise.all([core(), events()]);
      invoke<string[]>("agent_chat_supported")
        .then((ids) => {
          if (disposed) return;
          const known = ids.filter(
            (id): id is ChatDefinitionId =>
              FALLBACK_SUPPORTED.some((definitionId) => definitionId === id),
          );
          if (known.length > 0) setSupported(known);
        })
        .catch(() => {
          // An older backend without chat mode: the fallback list stands and
          // sending reports the real reason.
        });
      const unlisten = await listen<ChatEventEnvelope>(EVENT_CHAT, (event) => {
        const envelope = event.payload;
        if (completionTracker.current.accept(envelope)) {
          void playCompletionSound(soundRef.current, volumeRef.current);
          const thread = threadsRef.current.find((entry) => entry.id === envelope.threadId);
          const notification = thread && notifyRef.current ? completionNotificationText(thread) : null;
          // Only while the window is in the background: in front, the reply
          // is already on screen.
          if (notification && typeof document !== "undefined" && !document.hasFocus()) {
            void invoke("chat_notify", { threadId: thread!.id, ...notification })
              .then(() => {
                notifiedRef.current = { threadId: thread!.id, at: Date.now() };
              })
              .catch(() => {});
          }
        }
        changeThreads((current) => {
          const next = current.map((thread) =>
            thread.id === envelope.threadId ? applyChatEvent(thread, envelope) : thread,
          );
          if (envelope.event.kind !== "finished") return next;
          const child = next.find((thread) => thread.id === envelope.threadId);
          const parentId = child?.delegatedFrom;
          if (!child || !parentId) return next;
          const failed = envelope.event.error !== null;
          return next.map((thread) =>
            thread.id === parentId
              ? { ...noteDelegationFinished(thread, child.id, envelope.turnId, failed), unread: true }
              : thread,
          );
        });
        const request = envelope.event;
        const thread = threadsRef.current.find(entry => entry.id === envelope.threadId);
        if (request.kind === "approvalRequested" && request.canAllowSession && thread?.definitionId === "codex"
          && !thread.provider && thread.runningTurnId === envelope.turnId) {
          const key = sessionCommandKey(request.name, request.input);
          const cached = sessionApprovals.current.get(thread.id);
          if (key && cached?.scope === sessionApprovalScope(thread) && cached.commands.has(key)) {
            // Normal respond guards pin this answer to the current turn and
            // leave the card pending if the backend does not acknowledge it.
            void respondRef.current?.(thread.id, request.requestId, true, undefined, envelope.turnId, true).catch(() => {});
          }
        }
      });
      if (disposed) unlisten();
      else stop = unlisten;
    })().catch(() => {
      // Without the event bridge a turn can still be started; its reply
      // would simply never arrive, and the send error explains why.
    });

    return () => {
      disposed = true;
      stop?.();
    };
  }, []);

  const create = useCallback((settings: ChatThreadCreation) => {
    const thread = createThread({ ...settings,
      browserEnabled: settings.browserEnabled ?? (settings.provider !== "cliproxyapi" && settings.definitionId !== "gemini"),
    });
    // The ref is what `send` consults, and a caller that creates a thread
    // and sends into it in the same tick (an automation firing) runs before
    // React has rendered the new state. Keep the ref current now.
    changeThreads((current) => [thread, ...current]);
    if (hasDesktopBackend() && thread.provider !== "cliproxyapi") desktopChatAccess.requestDefaultShare(thread.id);
    if (settings.activate !== false) setActiveThreadId(thread.id);
    return thread;
  }, []);

  const importNative = useCallback((settings: Parameters<typeof importNativeConversation>[0]) => {
    const existing = threadsRef.current.find((thread) =>
      thread.definitionId === settings.definitionId &&
      thread.nativeSessionId === settings.nativeSessionId &&
      thread.accountProfileId === settings.accountProfileId,
    );
    if (existing) {
      if (settings.messages.length === 0) { setActiveThreadId(existing.id); return existing; }
      if (settings.sessionSource && (existing.runningTurnId || existing.pendingOperation || existing.pendingInputs?.length)) throw new Error("來源對話仍有待完成的操作。");
      const next = settings.sessionSource ? { ...existing, continuedInSession: true, model: settings.model ?? existing.model,
        reportedModel: settings.model === undefined ? existing.reportedModel : null,
        items: nativeHistoryItems(settings.messages, existing.createdAt), nativeSyncPending: false } : refreshNativeHistoryMirror(existing, {
        definitionId: settings.definitionId, profileId: settings.accountProfileId, nativeSessionId: settings.nativeSessionId,
        workingDirectory: settings.workingDirectory, title: settings.title, updatedAt: 0, resumable: true,
      }, { messages: [...settings.messages], truncated: false });
      if (next !== existing) changeThreads(current => current.map(thread => thread.id === existing.id ? next : thread));
      setActiveThreadId(existing.id);
      return next;
    }
    const thread = importNativeConversation(settings);
    changeThreads((current) => [thread, ...current]);
    setActiveThreadId(thread.id);
    return thread;
  }, [changeThreads]);

  const importArchive = useCallback((settings: Parameters<typeof importArchivedConversation>[0]) => {
    const thread = importArchivedConversation(settings);
    changeThreads((current) => [thread, ...current]);
    setActiveThreadId(thread.id);
    return thread;
  }, [changeThreads]);

  const importRecordedTurn = useCallback(
    (
      settings: ChatThreadCreation,
      turnId: string,
      prompt: string,
      events: readonly ChatEvent[],
      startedAt: number,
    ) => {
      let thread = beginTurn(createThread({ ...settings }), prompt, turnId, startedAt, []);
      for (const event of events) {
        thread = applyChatEvent(thread, { threadId: thread.id, turnId, event }, startedAt);
      }
      thread = { ...thread, runningTurnId: null, unread: true };
      changeThreads((current) => [thread, ...current]);
      return thread;
    },
    [],
  );

  const markUnread = useCallback((id: string, unread: boolean) => {
    changeThreads((current) =>
      current.map((thread) =>
        thread.id === id && thread.unread !== unread ? { ...thread, unread } : thread,
      ),
    );
  }, []);

  // Opening a thread is reading it, and it must be visible: a thread inside
  // a collapsed folder unfolds its way to the top.
  const activate = useCallback(
    (id: string | null) => {
      setActiveThreadId(id);
      if (id) {
        markUnread(id, false);
        setStoredLayout((current) =>
          expandSessionSidebarAncestors(
            reconcileProjectChatLayout(current, threadsRef.current),
            chatThreadNodeId(id),
          ),
        );
      }
    },
    [markUnread],
  );

  const createFolder = useCallback((name: string, parentId: string | null) => {
    setStoredLayout((current) =>
      createSessionSidebarFolder(
        reconcileProjectChatLayout(current, threadsRef.current),
        { id: chatFolderNodeId(), name },
        parentId,
      ),
    );
  }, []);

  const renameFolder = useCallback((folderId: string, name: string) => {
    setStoredLayout((current) => renameSessionSidebarFolder(current, folderId, name));
  }, []);

  const removeFolder = useCallback((folderId: string) => {
    setStoredLayout((current) =>
      removeSessionSidebarFolder(reconcileProjectChatLayout(current, threadsRef.current), folderId),
    );
  }, []);

  const moveNode = useCallback(
    (nodeId: string, parentId: string | null, beforeNodeId: string | null) => {
      setStoredLayout((current) =>
        moveSessionSidebarNode(
          reconcileProjectChatLayout(current, threadsRef.current),
          nodeId,
          parentId,
          beforeNodeId,
        ),
      );
    },
    [],
  );

  const toggleFolder = useCallback((folderId: string) => {
    setStoredLayout((current) => toggleSessionSidebarFolder(current, folderId));
  }, []);

  const update = useCallback((id: string, patch: Partial<ChatThreadSettings>) => {
    changeThreads((current) =>
      current.map((thread) => {
        if (thread.id !== id || thread.runningTurnId || thread.pendingInputs?.length || thread.pendingOperation) return thread;
        const next = selectThreadModel(thread, {
          definitionId: patch.definitionId ?? thread.definitionId,
          accountProfileId: patch.accountProfileId === undefined
            ? (patch.definitionId && patch.definitionId !== thread.definitionId ? null : thread.accountProfileId)
            : patch.accountProfileId,
          model: patch.model ?? thread.model,
          provider: Object.prototype.hasOwnProperty.call(patch, "provider") || (patch.definitionId && patch.definitionId !== thread.definitionId)
            ? patch.provider : thread.provider,
          proxyId: Object.prototype.hasOwnProperty.call(patch, "proxyId") || Object.prototype.hasOwnProperty.call(patch, "provider")
            || (patch.definitionId && patch.definitionId !== thread.definitionId)
            ? patch.proxyId : thread.proxyId,
        });
        // Levels belong to an assistant (and for Codex to one model), so a
        // new choice of either starts again from its default.
        const effort = Object.prototype.hasOwnProperty.call(patch, "effort")
          ? patch.effort ?? null
          : next.definitionId !== thread.definitionId || next.model !== thread.model
            ? null
            : thread.effort ?? null;
        return {
          ...changeThreadDirectory(next, patch.workingDirectory ?? next.workingDirectory),
          browserEnabled: supportsBrowser(next.definitionId) && (patch.browserEnabled ?? next.browserEnabled) === true,
          permission: patch.permission ?? next.permission,
          planMode: (next.definitionId === "codex" || next.definitionId === "claude") && !(next.provider === "cliproxyapi" && !next.nativeSessionId) ? patch.planMode ?? next.planMode : undefined,
          nativeForkSource: next.definitionId === thread.definitionId && next.accountProfileId === thread.accountProfileId && next.workingDirectory === thread.workingDirectory && next.provider === thread.provider && next.proxyId === thread.proxyId ? next.nativeForkSource : undefined,
          effort,
        };
      }),
    );
  }, []);

  const handoff = useCallback((id: string, definitionId: ChatDefinitionId, model: string) => {
    changeThreads((current) =>
      current.map((thread) =>
        thread.id === id && !thread.pendingInputs?.length ? handoffThread(thread, definitionId, model) : thread,
      ),
    );
  }, []);

  const handoffAccount = useCallback((id: string, accountProfileId: string | null) => {
    changeThreads((current) =>
      current.map((thread) =>
        thread.id === id && !thread.pendingInputs?.length ? handoffThreadAccount(thread, accountProfileId) : thread,
      ),
    );
  }, []);

  const reportRemovalFailure = useCallback((id: string, error: string) => {
    const failure = { id, pending: false, error };
    setRemovalErrors(current => current.some(entry => entry.id === id)
      ? current.map(entry => entry.id === id ? failure : entry)
      : [...current, failure]);
  }, []);

  const remove = useCallback(async (id: string, profileConfigPath?: string | null) => {
    if (removals.current.has(id)) return;
    let threadToDelete = threadsRef.current.find(thread => thread.id === id);
    if (threadToDelete?.pendingOperation || handingOffThreads.current.has(id)) {
      reportRemovalFailure(id, "Wait for the native operation to finish before deleting this conversation.");
      return;
    }
    removals.current.add(id);
    setPendingRemovals(new Set(removals.current));
    setRemovalErrors(current => current.some(entry => entry.id === id)
      ? current.map(entry => entry.id === id ? { ...entry, pending: true } : entry)
      : current);
    if (threadToDelete && interruptPreparingTurn(id, threadToDelete.runningTurnId)) {
      threadToDelete = threadsRef.current.find(thread => thread.id === id);
    } else {
      completionTracker.current.cancel(id);
    }
    // A Codex thread keeps a server alive between turns; closing the thread
    // must end it whether or not a turn is running. A mirror of a subtask on
    // another machine has no local thread to close.
    if (hasDesktopBackend() && !threadToDelete?.remote) {
      try {
          const { invoke } = await core();
          await invoke("agent_chat_close", { threadId: id });
          if (threadToDelete?.nativeSessionId && !threadToDelete.archived) {
            await invoke("agent_chat_delete_native_conversation", {
              definitionId: threadToDelete.definitionId,
              nativeSessionId: threadToDelete.nativeSessionId,
              profileConfigPath: profileConfigPath ?? null,
              workingDirectory: threadToDelete.workingDirectory || null,
            });
          }
      } catch (reason) {
        removals.current.delete(id);
        setPendingRemovals(new Set(removals.current));
        reportRemovalFailure(id, reason instanceof Error ? reason.message : String(reason));
        return;
      }
    }
    if (threadToDelete?.nativeSessionId && !threadToDelete.remote && threadToDelete.definitionId !== "codex") {
      dismissNativeConversation({ definitionId: threadToDelete.definitionId,
        profileId: threadToDelete.accountProfileId ?? null, nativeSessionId: threadToDelete.nativeSessionId });
    }
    if (threadToDelete?.definitionId === "codex" && threadToDelete.nativeSessionId && !threadToDelete.remote && !threadToDelete.archived) {
      archivedThread.current = { thread: threadToDelete, profile: profileConfigPath ?? null };
      setArchivedReceipt({ title: threadToDelete.title, pending: restoringArchive.current, error: null });
    }
    const remaining = threadsRef.current.filter((thread) => thread.id !== id);
    removeConversationDraft("thread", id);
    // A delete is a deliberate destructive action. Persist it immediately so
    // closing or reloading the window cannot restore the thread during the
    // normal delayed-save window used for streaming replies.
    if (typeof localStorage !== "undefined") {
      saveStoredThreads(localStorage, remaining);
    }
    changeThreads(() => remaining);
    setActiveThreadId((current) => {
      if (current !== id) return current;
      return remaining[0]?.id ?? null;
    });
    removals.current.delete(id);
    setPendingRemovals(new Set(removals.current));
    setRemovalErrors(current => current.some(entry => entry.id === id)
      ? current.filter(entry => entry.id !== id)
      : current);
  }, [interruptPreparingTurn, reportRemovalFailure]);

  const undoArchive = useCallback(async () => {
    const receipt = archivedThread.current;
    if (!receipt || restoringArchive.current) return;
    restoringArchive.current = true;
    setArchivedReceipt({ title: receipt.thread.title, pending: true, error: null });
    try {
      const { invoke } = await core();
      await invoke("agent_chat_restore_codex_conversation", { nativeSessionId: receipt.thread.nativeSessionId, profileConfigPath: receipt.profile });
      restoreNativeConversation({ definitionId: "codex", profileId: receipt.thread.accountProfileId, nativeSessionId: receipt.thread.nativeSessionId! });
      changeThreads(current => current.some(thread => thread.id === receipt.thread.id) ? current : [{ ...receipt.thread, runningTurnId: null }, ...current]);
      setActiveThreadId(receipt.thread.id);
      if (archivedThread.current === receipt) {
        archivedThread.current = null;
        setArchivedReceipt(null);
      }
    } catch (reason) {
      if (archivedThread.current === receipt) {
        setArchivedReceipt({ title: receipt.thread.title, pending: false, error: reason instanceof Error ? reason.message : String(reason) });
      }
    } finally {
      restoringArchive.current = false;
      setArchivedReceipt(current => current?.pending ? { ...current, pending: false } : current);
    }
  }, [changeThreads]);

  const shelve = useCallback((id: string, shelved: boolean) => {
    changeThreads((current) =>
      current.map((thread) =>
        thread.id === id && Boolean(thread.shelvedAt) !== shelved
          ? { ...thread, shelvedAt: shelved ? Date.now() : null }
          : thread,
      ),
    );
    if (shelved) {
      setActiveThreadId((current) => {
        if (current !== id) return current;
        return threadsRef.current.find((thread) => thread.id !== id && !thread.shelvedAt)?.id ?? null;
      });
    }
  }, [changeThreads]);

  const continueInSession = useCallback(async (id: string, launch?: () => Promise<void>) => {
    if (removals.current.has(id)) throw new Error("Wait for this conversation to finish removing before opening it in a terminal.");
    const thread = threadsRef.current.find(entry => entry.id === id);
    if (!thread) return;
    if (handingOffThreads.current.has(id) || thread.continuedInSession) throw new Error("This conversation is already held by a terminal session.");
    if (thread.runningTurnId) throw new Error("Wait for the current turn before continuing in a terminal session.");
    handingOffThreads.current.add(id);
    setPendingHandoffs(new Set(handingOffThreads.current));
    try {
      if (hasDesktopBackend()) {
        const { invoke } = await core();
        await invoke("agent_chat_close", { threadId: id });
      }
      await launch?.();
      changeThreads((current) => current.map((entry) =>
        entry.id === id ? { ...entry, continuedInSession: true } : entry));
    } finally {
      handingOffThreads.current.delete(id);
      setPendingHandoffs(new Set(handingOffThreads.current));
    }
  }, [changeThreads]);

  const updateThreadFromSession = useCallback((id: string, apply: (thread: ChatThread) => ChatThread) => {
    changeThreads((current) => current.map((thread) =>
      thread.id === id && thread.continuedInSession ? apply(thread) : thread));
  }, [changeThreads]);

  const branch = useCallback((id: string, throughItemId: string, suffix: string) => {
    const source = threadsRef.current.find((thread) => thread.id === id);
    const thread = source ? branchThread(source, throughItemId, suffix) : null;
    if (!thread) return null;
    changeThreads((current) => [thread, ...current]);
    if (hasDesktopBackend() && !thread.provider) desktopChatAccess.requestDefaultShare(thread.id);
    setActiveThreadId(thread.id);
    return thread;
  }, [changeThreads]);

  const nativeFork = useCallback(async (id: string, suffix: string, throughItemId?: string, beforeTurn = false, sessionSourceId?: string) => {
    if (removals.current.has(id)) throw new Error("Wait for this conversation to finish removing before forking.");
    const source = threadsRef.current.find(thread => thread.id === id);
    if (!source || !["codex", "claude"].includes(source.definitionId) || !source.nativeSessionId) throw new Error("This conversation has no supported native fork source.");
    if (source.runningTurnId || source.pendingInputs?.length || source.pendingOperation || source.continuedInSession && !sessionSourceId || handingOffThreads.current.has(id)) throw new Error("Wait for this conversation to become idle before forking.");
    const profile = source.accountProfileId ? loadChatAccountProfiles(localStorage).find(profile => profile.id === source.accountProfileId && profile.definitionId === source.definitionId) : null;
    if (source.accountProfileId && !profile) throw new Error("The original account profile is missing. Restore it before forking.");
    const sourceIdentity = runtimeIdentity(source);
    let forkPermission = source.permission;
    if (sessionSourceId) {
      const { invoke } = await core();
      forkPermission = await invoke<ChatPermission>("agent_session_validate_fork_source", { sessionId: sessionSourceId, nativeId: source.nativeSessionId,
        definitionId: source.definitionId, workingDirectory: source.workingDirectory, profileConfigPath: profile?.configDirectory ?? null });
      if (!["ask", "readOnly", "workspaceWrite", "full"].includes(forkPermission)) throw new Error("來源權限尚未確認，沒有建立分支。");
      const latest = threadsRef.current.find(thread => thread.id === id);
      if (!latest || removals.current.has(id) || latest.pendingOperation || runtimeIdentity(latest) !== sourceIdentity || latest.runningTurnId || latest.pendingInputs?.length) throw new Error("The source changed before its native fork could begin.");
    }
    const through = throughItemId ? source.items.find(item => item.id === throughItemId) : source.items[source.items.length - 1];
    if (!through) throw new Error("There is no completed message to fork.");
    if (source.definitionId === "claude") {
      const index = source.items.findIndex(item => item.id === through.id);
      const previous = source.items.slice(0, beforeTurn ? index : index + 1).reverse().find(item => item.type === "text" && item.nativeMessageId);
      const hasEarlierMessages = beforeTurn && source.items.slice(0, index).some(item => item.type === "user" || item.type === "text");
      if ((throughItemId || beforeTurn) && !previous && hasEarlierMessages) throw new Error("This message has no verified Claude resume boundary.");
      if (throughItemId && !beforeTurn && (through.type !== "text" || !through.nativeMessageId)) throw new Error("Select a native assistant message to fork.");
      const branch = branchThread(source, through.id, suffix);
      if (!branch) return null;
      const fork = { ...branch, permission: forkPermission, items: source.items.slice(0, beforeTurn ? index : index + 1), handoff: null,
        nativeForkSource: beforeTurn && !hasEarlierMessages ? undefined : { sessionId: source.nativeSessionId, ...(previous?.type === "text" && (throughItemId || beforeTurn) ? { resumeAt: previous.nativeMessageId } : {}) },
        planMode: source.planMode };
      changeThreads(current => [fork, ...current]);
      if (hasDesktopBackend()) desktopChatAccess.requestDefaultShare(fork.id);
      setActiveThreadId(fork.id);
      return fork;
    }
    const boundaryIndex = source.items.findIndex(item => item.id === through.id);
    const userIndex = source.items.slice(0, boundaryIndex + 1).map(item => item.type).lastIndexOf("user");
    const user = source.items[userIndex];
    const nativeTurn = through.type === "text" ? through.nativeTurnId : user?.type === "user" ? user.nativeTurnId : undefined;
    if ((throughItemId || beforeTurn) && !nativeTurn) throw new Error("This message has no verified native turn boundary yet.");
    const nextUser = source.items.findIndex((item, index) => index > userIndex && item.type === "user");
    const end = beforeTurn ? userIndex - 1 : throughItemId ? (nextUser < 0 ? source.items.length - 1 : nextUser - 1) : source.items.length - 1;
    changeThreads(current => current.map(thread => thread.id === id ? { ...thread, pendingOperation: "fork" } : thread));
    try {
      const { invoke } = await core();
      const result = await invoke<{ nativeSessionId: string; model: string | null; provider: string }>("agent_chat_fork", {
        threadId: id, nativeSessionId: source.nativeSessionId, workingDirectory: source.workingDirectory,
        profileConfigPath: profile?.configDirectory ?? null, throughTurnId: throughItemId ? nativeTurn : null, beforeTurn,
      });
      const latest = threadsRef.current.find(thread => thread.id === id);
      if (!latest || runtimeIdentity(latest) !== sourceIdentity) throw new Error("The native fork was created, but the source changed. Check native history before retrying.");
      const branch = branchThread(source, through.id, suffix);
      if (!branch) return null;
      const fork = { ...branch, permission: forkPermission, items: branch.items.slice(0, Math.max(0, end + 1)), nativeSessionId: result.nativeSessionId, reportedModel: result.model, reportedProvider: result.provider,
        handoff: null, planMode: source.planMode, pendingOperation: undefined };
      changeThreads(current => [fork, ...current]);
      if (hasDesktopBackend()) desktopChatAccess.requestDefaultShare(fork.id);
      setActiveThreadId(fork.id);
      return fork;
    } finally {
      changeThreads(current => current.map(thread => thread.id === id ? { ...thread, pendingOperation: undefined } : thread));
    }
  }, [changeThreads]);

  const send = useCallback(async (
    id: string,
    prompt: string,
    attachments: readonly ChatAttachment[] = [],
    profileConfigPath: string | null = null,
    queuedInputId?: string,
    mentions: readonly ChatMention[] = [],
    nativeAction?: NativeChatAction,
  ) => {
    if (removals.current.has(id)) throw new Error("Wait for this conversation to finish removing before sending.");
    if (threadsRef.current.find(thread => thread.id === id)?.nativeHistoryArchived) throw new Error("This conversation is archived in the original app. Unarchive it there before resuming.");

    const thread = threadsRef.current.find((entry) => entry.id === id);
    if (thread?.pendingOperation) throw new Error("Wait for the native conversation operation to finish.");
    if (!thread || thread.runningTurnId) return;
    if (nativeAction && (thread.definitionId !== "codex" || (thread.provider === "cliproxyapi" && !thread.nativeSessionId))) throw new Error("This source does not expose the requested native operation.");
    if (handingOffThreads.current.has(id) || thread.continuedInSession) throw new Error("This conversation is held by a terminal session. Return after it closes before sending.");
    if (!isHistoryReady(thread)) {
      throw new NativeHistoryGateError(currentNativeRead.current(id)?.error);
    }
    const turnId = crypto.randomUUID();
    const next = nativeAction ? { ...thread, runningTurnId: turnId, activeOperation: nativeAction.kind, updatedAt: Date.now() }
      : beginTurn(queuedInputId ? removeQueuedInput(thread, queuedInputId) : thread, prompt, turnId, Date.now(), attachments);
    const snapshot = threadsRef.current.map(entry => entry.id === id ? next : entry);
    if (queuedInputId && typeof localStorage !== "undefined" && !saveStoredThreads(localStorage, snapshot, [id])) {
      changeThreads(current => current.map(entry => entry.id === id ? { ...entry, queuePaused: true, queueProblem: "storage" } : entry));
      return;
    }
    if (nativeAction?.kind !== "compact") completionTracker.current.start(id, turnId);
    const visiblePrompt = prompt.trim() ? prompt : "Please inspect the attached files.";
    // Resolved per turn: the address or the key of that proxy may have changed
    // since the thread was created.
    const proxy = thread.provider === "cliproxyapi" && typeof localStorage !== "undefined"
      ? findCliProxy(loadCliProxySettings(localStorage), thread.proxyId)
      : null;
    preparingTurns.current.add(turnId);
    changeThreads(() => snapshot);
    try {
      const { invoke } = await core();
      if (thread.provider === "cliproxyapi" && !proxy) throw new Error("The selected CLIProxyAPI endpoint no longer exists.");
      const directProxy = Boolean(proxy && !thread.nativeSessionId);
      const checkpoint = !directProxy && !nativeAction && thread.workingDirectory
        ? invoke<string>("git_changes_checkpoint", { workingDirectory: thread.workingDirectory })
          .catch(() => undefined)
          .then(revision => changeThreads(current => current.map(entry =>
            entry.id === id && entry.runningTurnId === turnId ? { ...entry, lastTurnCheckpoint: revision } : entry)))
        : undefined;
      // The composer discovers models per account. Validate its effort against
      // that same config root instead of the default account's cached catalog.
      const catalog = !thread.provider && thread.definitionId === "codex"
        ? invoke<ChatModelChoice[]>("agent_chat_models", { definitionId: thread.definitionId, profileConfigPath })
          .then((models): ChatModelList | undefined => Array.isArray(models) ? { state: "ready", models } : undefined)
          .catch(reason => {
            if (thread.effort) throw reason;
            return undefined;
          })
        : modelsRef.current[thread.definitionId];
      const [, turnModels] = await Promise.all([checkpoint, catalog]);
      if (threadsRef.current.find(entry => entry.id === id)?.runningTurnId !== turnId) return;
      const context=thread.handoff&&!nativeAction&&!thread.handoff.transcript.startsWith("# 結構化交接摘要") ? await structureContext(thread.handoff.sourceDefinitionId,thread.handoff.transcript,handoffSourceItems(thread.items)) : null;
      if (threadsRef.current.find(entry => entry.id === id)?.runningTurnId !== turnId) return;
      const sendThread=context&&thread.handoff ? {...thread,handoff:{...thread.handoff,transcript:context.text}} : thread;
      preparingTurns.current.delete(turnId);
      await invoke(directProxy ? "agent_chat_proxy_send" : "agent_chat_send", {
        ...(directProxy ? { history: proxyChatHistory(thread.items) } : {}),
        request: {
          threadId: thread.id,
          turnId,
          definitionId: thread.definitionId,
          workingDirectory: thread.workingDirectory,
          browserEnabled: !directProxy && supportsBrowser(thread.definitionId) && thread.browserEnabled === true,
          prompt: nativeAction ? "" : promptForTurn(sendThread, visiblePrompt),
          ...(nativeAction ? { nativeAction } : {}),
          ...(typeof thread.planMode === "boolean" ? { planMode: thread.planMode } : {}),
          permission: thread.permission,
          model: thread.model.trim() || null,
          effort: effortForTurn(thread, turnModels),
          profileConfigPath,
          cliProxyBaseUrl: proxy?.baseUrl ?? null,
          cliProxyId: proxy?.id ?? null,
          nativeSessionId: thread.nativeSessionId ?? thread.nativeForkSource?.sessionId ?? null,
          ...(thread.nativeForkSource ? { forkSession: true, resumeSessionAt: thread.nativeForkSource.resumeAt ?? null } : {}),
          attachments: attachments.map(({ path }) => ({ path })),
          mentions: !directProxy && thread.definitionId === "codex"
            ? mentions.map(({ kind, name, path }) => ({ kind, name, path }))
            : [],
        },
      });
    } catch (reason) {
      if (threadsRef.current.find(entry => entry.id === id)?.runningTurnId !== turnId) return;
      completionTracker.current.cancel(id);
      const message = reason instanceof Error ? reason.message : String(reason);
      changeThreads((current) =>
        current.map((entry) => (entry.id === id ? failTurn(entry, turnId, message) : entry)),
      );
    } finally {
      preparingTurns.current.delete(turnId);
    }
  }, [isHistoryReady]);

  const steer = useCallback(async (id: string, prompt: string, attachments: readonly ChatAttachment[], expectedTurnId?: string, mentions: readonly ChatMention[] = []) => {
    if (removals.current.has(id)) throw new Error("Wait for this conversation to finish removing before sending.");
    const thread = threadsRef.current.find(entry => entry.id === id);
    if (thread?.definitionId !== "codex" || !thread.runningTurnId) throw new Error("No Codex turn is running in this chat.");
    if (expectedTurnId !== undefined && thread.runningTurnId !== expectedTurnId) throw new Error("The active turn changed. Refresh before sending instructions.");
    if (pendingSteers.current.has(id)) throw new Error("Another instruction is still awaiting confirmation.");
    pendingSteers.current.add(id);
    const turnId = thread.runningTurnId;
    const inputId = crypto.randomUUID();
    const at = Date.now();
    const files = attachments.map(file => ({ ...file }));
    try {
      const { invoke } = await core();
      await invoke("agent_chat_steer", { request: { threadId: id, expectedTurnId: turnId,
        prompt, attachments: files.map(file => ({ path: file.path })),
        mentions: mentions.map(({ kind, name, path }) => ({ kind, name, path })),
      } });
      changeThreads(current => current.map(entry => entry.id === id
        ? appendSteeredInput(entry, turnId, inputId, prompt, files, at) : entry));
    } finally {
      pendingSteers.current.delete(id);
    }
  }, []);

  const respond = useCallback(async (id: string, requestId: string, allow: boolean, message?: string, expectedTurnId?: string, allowForSession = false) => {
    const thread = threadsRef.current.find(entry => entry.id === id);
    if (expectedTurnId !== undefined && thread?.runningTurnId !== expectedTurnId) throw new Error("The active turn changed. Refresh before answering.");
    const turnId = thread?.runningTurnId;
    if (!turnId || !thread.items.some(item => item.type === "approval"
      && item.id === `${turnId}:approval:${requestId}` && item.decision === "pending")) {
      throw new Error("This approval is no longer waiting for an answer.");
    }
    if (allowForSession && (!allow || !thread.items.some(item => item.type === "approval" && item.requestId === requestId && item.canAllowSession))) throw new Error("This approval does not expose session scope.");
    const key = JSON.stringify([id, turnId, requestId]);
    const previous = pendingApprovals.current.get(key);
    if (previous) return previous;
    const pending = (async () => {
      const { invoke } = await core();
      await invoke("agent_chat_respond", { threadId: id, requestId, allow, message: message ?? null, expectedTurnId: turnId, ...(allowForSession ? { allowForSession: true } : {}) });
      const live = threadsRef.current.find(entry => entry.id === id);
      if (allowForSession && live?.runningTurnId === turnId && live.definitionId === "codex" && !live.provider
        && sessionApprovalScope(live) === sessionApprovalScope(thread)) {
        const approval = thread.items.find(item => item.type === "approval" && item.id === `${turnId}:approval:${requestId}`);
        const command = approval?.type === "approval" ? sessionCommandKey(approval.name, approval.input) : null;
        if (command) {
          const cached = sessionApprovals.current.get(id) ?? { scope: sessionApprovalScope(live), commands: new Set<string>() };
          cached.commands.add(command);
          sessionApprovals.current.set(id, cached);
        }
      }
      changeThreads(current => current.map(entry => entry.id === id && entry.runningTurnId === turnId
        ? decideApproval(entry, requestId, allow ? "allowed" : "denied", Date.now(), allowForSession) : entry));
    })();
    pendingApprovals.current.set(key, pending);
    try { await pending; } finally { pendingApprovals.current.delete(key); }
  }, []);

  respondRef.current = respond;

  const loadModels = useCallback((definitionId: ChatDefinitionId) => {
    if (modelsRef.current[definitionId].state !== "idle") return;
    if (!hasDesktopBackend()) {
      setModels((current) => ({
        ...current,
        [definitionId]: { state: "unavailable", reason: "browser" },
      }));
      return;
    }
    setModels((current) => ({ ...current, [definitionId]: { state: "loading" } }));
    core()
      .then(({ invoke }) => invoke<ChatModelChoice[]>("agent_chat_models", { definitionId }))
      .then((list) => {
        setModels((current) => ({
          ...current,
          [definitionId]:
            list.length > 0
              ? { state: "ready", models: list }
              : { state: "unavailable", reason: "empty" },
        }));
      })
      .catch((reason) => {
        setModels((current) => ({
          ...current,
          [definitionId]: {
            state: "unavailable",
            reason: reason instanceof Error ? reason.message : String(reason),
          },
        }));
      });
  }, []);

  const stopTurn = useCallback(async (id: string, expectedTurnId?: string) => {
    const thread = threadsRef.current.find(entry => entry.id === id);
    if (expectedTurnId !== undefined && thread?.runningTurnId !== expectedTurnId) throw new Error("The active turn changed. Refresh before stopping it.");
    if (!thread) return;
    const turnId = thread.runningTurnId;
    if (interruptPreparingTurn(id, turnId)) return;
    completionTracker.current.cancel(id);
    changeThreads(current => current.map(thread => thread.id === id ? { ...thread, queuePaused: true } : thread));
    if (!turnId) return;
    // A subtask on another machine has nothing running here to stop.
    const remote = thread.remote;
    if (remote) {
      await cancelFleetTurn(remote.targetId, remote.sessionId);
      return;
    }
    const { invoke } = await core();
    await invoke<boolean>("agent_chat_stop", { threadId: id, expectedTurnId: turnId });
  }, [interruptPreparingTurn]);

  const enqueue = useCallback((id: string, prompt: string, attachments: readonly ChatAttachment[], profileConfigPath: string | null = null, mentions: readonly ChatMention[] = []) => {
    if (removals.current.has(id)) throw new Error("Wait for this conversation to finish removing before sending.");
    const thread = threadsRef.current.find(entry => entry.id === id);
    if (!thread) throw new Error("This chat no longer exists.");
    const next = enqueueChatInput(thread, { id: crypto.randomUUID(), prompt,
      attachments: [...attachments], profileConfigPath, createdAt: Date.now(),
      ...(mentions.length > 0 ? { mentions: [...mentions] } : {}) });
    const snapshot = threadsRef.current.map(entry => entry.id === id ? next : entry);
    if (typeof localStorage !== "undefined" && !saveStoredThreads(localStorage, snapshot)) {
      throw new ChatQueueError("storage");
    }
    changeThreads(() => snapshot);
  }, []);
  const removeQueued = useCallback((id: string, inputId: string) => {
    const current = threadsRef.current;
    const thread = current.find(entry => entry.id === id);
    if (!thread?.pendingInputs?.some(input => input.id === inputId)) return;
    const next = { ...removeQueuedInput(thread, inputId), queueProblem: null };
    const snapshot = current.map(entry => entry.id === id ? next : entry);
    if (typeof localStorage !== "undefined" && !saveStoredThreads(localStorage, snapshot, [id])) {
      changeThreads(threads => threads.map(entry => entry.id === id ? { ...entry, queuePaused: true, queueProblem: "storage" } : entry));
      return;
    }
    changeThreads(() => snapshot);
  }, []);
  const editQueued = useCallback((id: string, expected: QueuedChatInput, prompt: string) => {
    const current = threadsRef.current;
    const thread = current.find(candidate => candidate.id === id);
    if (!thread) return false;
    const updated = editQueuedChatInput(thread, expected, prompt);
    if (updated === thread) return false;
    const snapshot = current.map(candidate => candidate.id === id ? updated : candidate);
    if (typeof localStorage !== "undefined" && !saveStoredThreads(localStorage, snapshot)) {
      throw new ChatQueueError("storage");
    }
    changeThreads(() => snapshot);
    return true;
  }, []);
  const resumeQueue = useCallback((id: string) => {
    changeThreads(current => current.map(thread => thread.id === id ? { ...thread, queuePaused: false, queueProblem: null } : thread));
  }, []);

  useEffect(() => {
    for (const thread of threadsRef.current) {
      const next = thread.pendingInputs?.[0];
      if (!next || thread.runningTurnId || thread.queuePaused || thread.pendingOperation || thread.nativeHistoryArchived ||
        thread.continuedInSession || handingOffThreads.current.has(thread.id) || removals.current.has(thread.id) || !isHistoryReady(thread)) continue;
      // Reserve this entry synchronously. Duplicate completion events and
      // React effect replays must not start the same queued turn twice.
      void send(thread.id, next.prompt, next.attachments, next.profileConfigPath, next.id, next.mentions ?? []);
    }
  }, [threads, send, pendingHandoffs, pendingRemovals, isHistoryReady, mainHistory.value, sideHistory.value]);

  const delegate = useCallback(
    (parentId: string, definitionId: ChatDefinitionId, prompt: string, withContext: boolean, attachments: readonly ChatAttachment[] = []) => {
      const parent = threadsRef.current.find((thread) => thread.id === parentId);
      const task = prompt.trim();
      if (!parent || !task) return null;
      const transcript = withContext ? handoffTranscript(parent.items, parent.definitionId) : "";
      const child: ChatThread = {
        ...createThread({
          definitionId,
          workingDirectory: parent.workingDirectory,
          permission: permissionsFor(definitionId).includes(parent.permission)
            ? parent.permission
            : defaultPermission(definitionId),
          model: parent.provider && parent.definitionId === definitionId ? parent.model : "",
          provider: parent.definitionId === definitionId ? parent.provider : undefined,
          proxyId: parent.definitionId === definitionId ? parent.proxyId : undefined,
          title: threadTitle(`↳ ${task}`),
          accountProfileId: parent.definitionId === definitionId ? parent.accountProfileId : null,
        }),
        delegatedFrom: parent.id,
        handoff: transcript ? { sourceDefinitionId: parent.definitionId, transcript } : null,
      };
      changeThreads((current) => [child, ...current]);
      void keepChatAttachmentPreviews(child.id, attachments).then(
        files => send(child.id, task, files),
        reason => {
          const turnId = crypto.randomUUID();
          const message = reason instanceof Error ? reason.message : String(reason);
          changeThreads(current => current.map(entry => entry.id === child.id
            ? failTurn(beginTurn(entry, task, turnId, Date.now(), attachments), turnId, message)
            : entry));
        },
      );
      return child;
    },
    [changeThreads, send],
  );

  /**
   * Hands a subtask to another machine's Agent Fleet. The conversation here
   * is a mirror: a saved item is started over there, the task is sent to it,
   * and its output is read back. Nothing runs on this computer.
   */
  const delegateRemote = useCallback(
    async (
      parentId: string,
      target: { id: string; label: string },
      planId: string,
      prompt: string,
      withContext: boolean,
    ) => {
      const parent = threadsRef.current.find((thread) => thread.id === parentId);
      const task = prompt.trim();
      if (!parent || !task) return null;
      const { session } = await launchFleetPlan(target.id, planId);
      if (!session?.sessionId) throw new Error("The other machine did not start the saved item.");
      const transcript = withContext ? handoffTranscript(parent.items, parent.definitionId) : "";
      const text = transcript ? `${transcript}\n\n${task}` : task;
      const child: ChatThread = {
        ...createThread({
          definitionId: (session.definitionId as ChatDefinitionId) ?? parent.definitionId,
          workingDirectory: "",
          permission: defaultPermission(parent.definitionId),
          model: "",
          title: threadTitle(`↳ ${task}`),
          accountProfileId: null,
        }),
        delegatedFrom: parent.id,
        remote: {
          targetId: target.id,
          targetLabel: target.label,
          planId,
          sessionId: session.sessionId,
          cursor: 0,
        },
        items: [{ type: "user", id: crypto.randomUUID(), text: task, at: Date.now() }],
        runningTurnId: crypto.randomUUID(),
      };
      changeThreads((current) => [child, ...current]);
      await sendFleetPrompt(target.id, session.sessionId, text);
      return child;
    },
    [changeThreads],
  );

  // One reader per open remote subtask: it streams the session's output into
  // the mirror and, when that machine reports the work is over, ends the turn
  // exactly as a local subtask would so the note and bring-back work.
  useEffect(() => {
    const running = threads.filter((thread) => thread.remote && thread.runningTurnId);
    if (running.length === 0) return;
    let stopped = false;
    const readers = running.map(async (thread) => {
      const remote = thread.remote!;
      while (!stopped) {
        const { state, closed } = await waitFleetState(remote.targetId, remote.sessionId).catch(() => ({
          state: "",
          closed: true,
        }));
        if (stopped) return;
        let cursor = remote.cursor;
        let text = "";
        for (let page = 0; page < 8; page += 1) {
          const chunk = await readFleetOutput(remote.targetId, remote.sessionId, cursor).catch(() => null);
          if (!chunk) break;
          text += chunk.text;
          cursor = chunk.nextCursor;
          if (!chunk.hasMore) break;
        }
        const finished = closed || state === "done" || state === "needsAttention";
        changeThreads((current) =>
          current.map((entry) => {
            if (entry.id !== thread.id || !entry.remote) return entry;
            const items = text
              ? [...entry.items, { type: "text" as const, id: crypto.randomUUID(), text }]
              : entry.items;
            if (!finished) return { ...entry, items, remote: { ...entry.remote, cursor } };
            const turnId = entry.runningTurnId ?? crypto.randomUUID();
            return {
              ...entry,
              items: [
                ...items,
                {
                  type: "turnEnd" as const,
                  id: turnId,
                  usage: null,
                  costUsd: null,
                  durationMs: null,
                  error: closed && state !== "done" ? "The other machine ended the session." : null,
                },
              ],
              runningTurnId: null,
              remote: { ...entry.remote, cursor },
            };
          }),
        );
        if (finished) {
          const turnId = thread.runningTurnId ?? crypto.randomUUID();
          changeThreads((current) =>
            current.map((entry) =>
              entry.id === thread.delegatedFrom
                ? { ...noteDelegationFinished(entry, thread.id, turnId, closed && state !== "done"), unread: true }
                : entry,
            ),
          );
          return;
        }
      }
    });
    return () => {
      stopped = true;
      void Promise.allSettled(readers);
    };
    // Only the set of open remote subtasks matters, not every keystroke.
  }, [threads.map((thread) => (thread.remote && thread.runningTurnId ? thread.id : "")).join(), changeThreads]);

  const activeThread = threads.find(thread => thread.id === activeThreadId);
  const historyReady = !activeThread || isThreadHistoryReady(activeThread);

  return useMemo(
    () => ({
      removal,
      pendingRemovals,
      dismissRemovalError,
      archivedReceipt,
      dismissArchivedReceipt,
      undoArchive,
      threads,
      nativeRead,
      getNativeRead,
      isThreadHistoryReady,
      setSideHistoryThreadId,
      historyReady,
      getThread: (id: string) => threadsRef.current.find(thread => thread.id === id),
      activeThreadId,
      setActiveThreadId: activate,
      supported,
      createThread: create,
      importNativeConversation: importNative,
      importArchivedConversation: importArchive,
      importRecordedTurn,
      markUnread,
      updateThread: update,
      handoffThread: handoff,
      handoffThreadAccount: handoffAccount,
      removeThread: remove,
      shelveThread: shelve,
      continueInSession,
      updateThreadFromSession,
      branchThread: branch,
      nativeFork,
      delegate,
      delegateRemote,
      send,
      steer,
      enqueue,
      removeQueued,
      editQueued,
      resumeQueue,
      stop: stopTurn,
      respond,
      models,
      loadModels,
      layout,
      createFolder,
      renameFolder,
      removeFolder,
      moveNode,
      toggleFolder,
    }),
    [
      threads,
      removal,
      pendingRemovals,
      dismissRemovalError,
      archivedReceipt,
      dismissArchivedReceipt,
      undoArchive,
      nativeRead,
      getNativeRead,
      isThreadHistoryReady,
      historyReady,
      importNative,
      activeThreadId,
      activate,
      supported,
      create,
      importRecordedTurn,
      markUnread,
      update,
      handoff,
      handoffAccount,
      remove,
      shelve,
      continueInSession,
      updateThreadFromSession,
      branch,
      nativeFork,
      delegate,
      delegateRemote,
      send,
      steer,
      enqueue,
      removeQueued,
      editQueued,
      resumeQueue,
      stopTurn,
      respond,
      models,
      loadModels,
      layout,
      createFolder,
      renameFolder,
      removeFolder,
      moveNode,
      toggleFolder,
    ],
  );
}
