import { MobilePresentationProvider } from "./components/common/MobilePresentation";
import { useCodexHandoffPresence } from "./app/useCodexHandoffPresence";
import { JumpAuthenticationDialog } from "./components/connections/JumpAuthenticationDialog";
import type { ConnectionAttemptProfile } from "./app/jumpRoutes";
import { parseConversationLocation } from "./app/conversationNavigation";
/**
 * Application shell.
 *
 * Rail, sidebar, workspace column and status bar. This file owns navigation,
 * overlays and shortcuts; the data lives in `useWorkspace`, the language in
 * `I18nProvider`, and each area renders its own view.
 */

import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { RemoteTextEditorProvider, useRemoteTextEditor } from "./components/files/RemoteTextEditorProvider";
import {
  findNavigationItem,
  isMobilePlatform,
  navigationItemsFor,
  type ViewId,
} from "./app/navigation";
import {
  canConnectProtocol,
  canUseInAppUpdater,
  workspaceHeaderCapabilities,
} from "./app/platformCapabilities";
import {
  usePreferences,
  type Preferences,
  type PreferencesValue,
} from "./app/preferences";
import type { EncryptedBackupRestore } from "./app/encryptedBackup";
import { rememberRelayDevice } from "./app/rememberRelayDevice";
import { normalizeDeviceId, saveRelayAddress } from "./app/remoteRelay";
import { findTheme, themeCatalog } from "./app/themes";
import { useViewMotion } from "./app/useViewMotion";
import { useRuntimeSummary } from "./app/useRuntimeSummary";
import { APP_VERSION } from "./app/version";
import { hasDesktopBackend } from "./app/nativeRuntime";
import { useStorageStatus } from "./app/useStorageStatus";
import { useAgentSessions } from "./app/useAgentSessions";
import { useAgentMcpAccess } from "./app/useAgentMcpAccess";
import { useAgentActivity } from "./app/useAgentActivity";
import type { ChatRuntimeApi } from "./app/ChatRuntime";
import { useSshSessions } from "./app/useSshSessions";
import { useSftpSessions } from "./app/useSftpSessions";
import { useRemoteSessions } from "./app/useRemoteSessions";
import { useRemoteHost } from "./app/useRemoteHost";
import { useRdpSessions } from "./app/useRdpSessions";
import { useVncSessions } from "./app/useVncSessions";
import { useVault } from "./app/useVault";
import { useVaultAutoLock } from "./app/useVaultAutoLock";
import { useWindowTheme } from "./app/useWindowTheme";
import { useWorkspace } from "./app/useWorkspace";
import type { ConnectionCredentialDraft } from "./app/connectionCredentialRecord";
import {
  draftFromProfile,
  createConnectionProfile,
  type ConnectionDraft,
  type ConnectionProfile,
  type Protocol,
} from "./domain/connection";
import { I18nProvider } from "./i18n";
import { useI18n } from "./i18n/context";
import { localeCatalog } from "./i18n/catalog";
import { NavRail } from "./components/shell/NavRail";
import { ResourceSidebar } from "./components/shell/ResourceSidebar";
import { StatusBar } from "./components/shell/StatusBar";
import { ViewHeader } from "./components/shell/ViewHeader";
import type { ConnectionSetupMode, ConnectionSetupSection, DatabaseWorkspaceTarget } from "./domain/connectionSetup";
import { DatabaseManager } from "./components/connections/DatabaseManager";
import { DatabaseDock } from "./components/connections/DatabaseDock";
import { ConnectionInspector } from "./components/connections/ConnectionInspector";
import { useHostMetrics } from "./app/useHostMetrics";
import type { Command } from "./components/overlays/CommandPalette";
import { ConnectionDeleteDialog } from "./components/connections/ConnectionDeleteDialog";
import { cardRouteProfiles } from "./app/connectionRoutes";
import { DesktopBackendRequiredDialog } from "./components/overlays/DesktopBackendRequiredDialog";
import { UpdatePrompt } from "./components/overlays/UpdatePrompt";
import { CliUpdatePrompt } from "./components/overlays/CliUpdatePrompt";
import { useCliUpdates } from "./app/useCliUpdates";
import { RemoteCommandApproval } from "./components/overlays/RemoteCommandApproval";
import { useAppUpdater } from "./app/useAppUpdater";
import {
  agentFreshLaunchArguments,
  agentRestoreArguments,
  loadWorkspaceSessionSnapshot,
  missingSavedAgentSessions,
  planAgentRestoration,
  isDormantNativeHistory,
  savedAgentWorkingDirectories,
  preserveUnrestoredWorkspaceSessions,
  saveWorkspaceSessionSnapshot,
  snapshotLiveWorkspaceSessions,
  type SavedWorkspaceSession,
  type SavedAgentSession,
} from "./app/workspaceSessionPersistence";
import type { WorkspaceRetryResult } from "./app/workspaceRecovery";
import { createWorkspaceSessionStartup, remainingWorkspaceSessions } from "./app/workspaceSessionStartup";
import {
  projectDirectoryKey, pruneDormantProjectDirectories, useLocalProjects,
} from "./app/localProjects";
import { NativeHistoryContext, useNativeConversations } from "./app/useNativeConversations";
import { loadAuthPref } from "./app/authPreferences";
import {
  playCompletionSound,
  prepareNotificationAudio,
} from "./app/notificationSounds";
import { anyAgentSessionJustCompleted } from "./app/sessionStatus";
import { useMobileViewport } from "./app/useMobileViewport";
import { PlusIcon, ScreenShareIcon } from "./components/icons";
import { useModalFocus } from "./components/overlays/modalFocus";
import "./styles/index.css";

const ConnectionsView = lazy(() =>
  import("./views/ConnectionsView").then((module) => ({
    default: module.ConnectionsView,
  })),
);
const AgentsView = lazy(() =>
  import("./views/AgentsView").then((module) => ({
    default: module.AgentsView,
  })),
);
const RemoteFleetPanel = lazy(() =>
  import("./components/agents/RemoteFleetPanel").then((module) => ({
    default: module.RemoteFleetPanel,
  })),
);
const ChatRuntime = lazy(() =>
  import("./app/ChatRuntime").then((module) => ({
    default: module.ChatRuntime,
  })),
);
const ChatView = lazy(() =>
  import("./views/ChatView").then((module) => ({
    default: module.ChatView,
  })),
);
const SessionsView = lazy(() =>
  import("./views/SessionsView").then((module) => ({
    default: module.SessionsView,
  })),
);
const ActivityView = lazy(() =>
  import("./views/ActivityView").then((module) => ({
    default: module.ActivityView,
  })),
);
const VaultView = lazy(() =>
  import("./views/VaultView").then((module) => ({
    default: module.VaultView,
  })),
);
const TunnelsView = lazy(() =>
  import("./views/TunnelsView").then((module) => ({
    default: module.TunnelsView,
  })),
);
const SettingsView = lazy(() =>
  import("./views/SettingsView").then((module) => ({
    default: module.SettingsView,
  })),
);
const CommandPalette = lazy(() =>
  import("./components/overlays/CommandPalette").then((module) => ({
    default: module.CommandPalette,
  })),
);
const ConnectionDrawer = lazy(() =>
  import("./components/overlays/ConnectionDrawer").then((module) => ({
    default: module.ConnectionDrawer,
  })),
);
const ConnectFlow = lazy(() =>
  import("./components/terminal/ConnectFlow").then((module) => ({
    default: module.ConnectFlow,
  })),
);
const RemoteConnectFlow = lazy(() =>
  import("./components/remote/RemoteConnectFlow").then((module) => ({
    default: module.RemoteConnectFlow,
  })),
);
const RdpConnectFlow = lazy(() =>
  import("./components/rdp/RdpConnectFlow").then((module) => ({
    default: module.RdpConnectFlow,
  })),
);
const VncConnectFlow = lazy(() =>
  import("./components/vnc/VncConnectFlow").then((module) => ({
    default: module.VncConnectFlow,
  })),
);
const RemoteHostDialog = lazy(() =>
  import("./components/remote/RemoteHostDialog").then((module) => ({
    default: module.RemoteHostDialog,
  })),
);
const RemoteQuickConnect = lazy(() =>
  import("./components/remote/RemoteQuickConnect").then((module) => ({
    default: module.RemoteQuickConnect,
  })),
);
const SftpConnectFlow = lazy(() =>
  import("./components/sftp/SftpConnectFlow").then((module) => ({
    default: module.SftpConnectFlow,
  })),
);

const NO_SUPPORTED_PROTOCOLS: readonly string[] = [];

function LazyViewFallback() {
  const { t } = useI18n();
  return (
    <div className="empty-state" role="status" aria-live="polite">
      <span className="panel__hint">{t("common.loading")}</span>
    </div>
  );
}

function LazyOverlayFallback() {
  const { t } = useI18n();
  return (
    <div className="scrim scrim--center" role="status" aria-live="polite">
      <div className="dialog">
        <p className="dialog__body">{t("common.loading")}</p>
      </div>
    </div>
  );
}

function Workspace({ preferences, update, activeTheme, runtime }: PreferencesValue & { runtime: ReturnType<typeof useRuntimeSummary> }) {
  const { t } = useI18n();
  const textEditor = useRemoteTextEditor();
  const workspace = useWorkspace();
  const platform = runtime.summary?.platform;
  const onMobile = isMobilePlatform(platform);
  useMobileViewport(onMobile);
  const supportedProtocols =
    runtime.summary?.supportedProtocols ?? NO_SUPPORTED_PROTOCOLS;
  const headerCapabilities = workspaceHeaderCapabilities(platform);
  const inAppUpdaterAvailable = canUseInAppUpdater(runtime.host, platform);
  const visibleNavigation = navigationItemsFor(platform);
  const storage = useStorageStatus();
  const agents = useAgentSessions();
  const agentMcp = useAgentMcpAccess(agents.sessions, agents.mode === "ready");
  const ssh = useSshSessions();
  const sftp = useSftpSessions();
  const remote = useRemoteSessions();
  const remoteHost = useRemoteHost(runtime.host === "tauri" && !!platform && !onMobile);
  const rdp = useRdpSessions();
  const vnc = useVncSessions();
  const vault = useVault();

  // Completion notifications belong to the application shell, not the lazy
  // terminal view. This keeps the listener alive when a CLI is launched from
  // Agent Fleet and finishes before the terminal workspace has loaded.
  const completionStates = agents.sessions
    .map((session) => `${session.sessionId}:${session.state}`)
    .join("|");
  const previousCompletionStatesRef = useRef<
    Map<string, (typeof agents.sessions)[number]["state"]> | null
  >(null);
  useEffect(() => {
    if (agents.mode !== "ready") {
      previousCompletionStatesRef.current = null;
      return;
    }

    const current = new Map(
      agents.sessions.map((session) => [session.sessionId, session.state]),
    );
    const previous = previousCompletionStatesRef.current;
    if (anyAgentSessionJustCompleted(previous, agents.sessions)) {
      void playCompletionSound(preferences.agentCompletionSound, preferences.notificationVolume);
    }
    previousCompletionStatesRef.current = current;
  }, [agents.mode, completionStates, preferences.agentCompletionSound, preferences.notificationVolume]);

  useEffect(() => {
    let unlocked = false;
    const prepare = () => {
      if (unlocked) return;
      void prepareNotificationAudio().then((ready) => {
        if (!ready) return;
        unlocked = true;
        window.removeEventListener("pointerdown", prepare, true);
        window.removeEventListener("keydown", prepare, true);
      });
    };
    window.addEventListener("pointerdown", prepare, true);
    window.addEventListener("keydown", prepare, true);
    return () => {
      window.removeEventListener("pointerdown", prepare, true);
      window.removeEventListener("keydown", prepare, true);
    };
  }, []);

  useVaultAutoLock(preferences, vault);

  useWindowTheme(findTheme(activeTheme).isDark);

  // Auto-check for a newer release on launch (desktop only) and, when one is
  // found, surface it up front instead of leaving it buried in Settings.
  const updater = useAppUpdater(runtime.summary?.version);
  const cliUpdates = useCliUpdates(
    inAppUpdaterAvailable && !!runtime.summary && preferences.checkUpdatesOnLaunch && agents.mode === "ready",
  );
  const [updatePromptDismissed, setUpdatePromptDismissed] = useState(false);
  const launchCheckedRef = useRef(false);
  const { checkForUpdates } = updater;
  useEffect(() => {
    if (launchCheckedRef.current) return;
    if (!inAppUpdaterAvailable) return;
    if (!runtime.summary) return;
    if (!preferences.checkUpdatesOnLaunch) return;
    launchCheckedRef.current = true;
    void checkForUpdates();
  }, [
    inAppUpdaterAvailable,
    runtime.summary,
    preferences.checkUpdatesOnLaunch,
    checkForUpdates,
  ]);
  const showUpdatePrompt =
    !updatePromptDismissed &&
    inAppUpdaterAvailable &&
    (updater.status === "available" ||
      updater.status === "downloading" ||
      updater.status === "installing" ||
      updater.status === "downloaded" ||
      (updater.status === "error" && updater.availableVersion !== null));

  const [view, setView] = useState<ViewId>("connections");
  const activityReturnViewRef = useRef<ViewId>("connections");
  const agentActivity = useAgentActivity(agents.sessions, agents.mode);
  // Chat state lives at the root (a reply keeps streaming and a schedule
  // keeps firing while another view is open) but loads lazily, so its code
  // stays out of the entry bundle.
  const [chatRuntime, setChatRuntime] = useState<ChatRuntimeApi | null>(null);
  const agentsForLink = useRef(agents.sessions);
  agentsForLink.current = agents.sessions;
  const chatRuntimeRef = useRef(chatRuntime);
  chatRuntimeRef.current = chatRuntime;
  useEffect(() => {
    if (!hasDesktopBackend() || !chatRuntime) return;
    let disposed = false; let stop: (() => void) | undefined;
    const open = (urls: string[]) => {
      const chat = chatRuntimeRef.current?.chat;
      for (const url of urls) {
        const target = parseConversationLocation(url);
        if (target?.kind === "session" && agentsForLink.current.some(session => session.sessionId === target.id)) {
          setView("chat"); setChatWorkspaceSessionId(target.id); break;
        }
        if (target?.kind === "chat" && chat?.getThread(target.id)) {
          setView("chat"); setChatWorkspaceSessionId(null); chat.setActiveThreadId(target.id); break;
        }
      }
    };
    void import("@tauri-apps/plugin-deep-link").then(async module => {
      const unlisten = await module.onOpenUrl(urls => { if (!disposed) open(urls); });
      if (disposed) { unlisten(); return; } stop = unlisten;
      const current = await module.getCurrent(); if (!disposed && current) open(current);
    }).catch(() => {});
    return () => { disposed = true; stop?.(); };
  }, [Boolean(chatRuntime)]);

  // A clicked reply notification brings the window forward (the desktop
  // does that) and asks for its conversation; open it.
  useEffect(() => {
    if (!hasDesktopBackend()) return;
    let stop: (() => void) | null = null;
    let disposed = false;
    void import("@tauri-apps/api/event")
      .then(({ listen }) =>
        listen<string>("chat-notification-open", ({ payload }) => {
          setView("chat");
          chatRuntimeRef.current?.chat.setActiveThreadId(payload);
        }),
      )
      .then((unlisten) => {
        if (disposed) unlisten();
        else stop = unlisten;
      })
      .catch(() => {});
    const openFromWindow = (event: Event) => {
      const threadId = (event as CustomEvent<string>).detail;
      if (typeof threadId !== "string") return;
      setView("chat");
      chatRuntimeRef.current?.chat.setActiveThreadId(threadId);
    };
    window.addEventListener("latticeterm:open-chat", openFromWindow);
    return () => {
      disposed = true;
      stop?.();
      window.removeEventListener("latticeterm:open-chat", openFromWindow);
    };
  }, []);
  const [mobileResourceSidebarOpen, setMobileResourceSidebarOpen] =
    useState(false);
  // A desktop-only view reached on mobile (stale state) snaps back home.
  useEffect(() => {
    if (onMobile && !visibleNavigation.some((entry) => entry.id === view)) {
      setView("connections");
    }
  }, [onMobile, view, visibleNavigation]);
  useEffect(() => {
    if (!onMobile || view !== "connections") {
      setMobileResourceSidebarOpen(false);
    }
  }, [onMobile, view]);
  const sidebarExpanded = onMobile
    ? mobileResourceSidebarOpen
    : !preferences.sidebarCollapsed;
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [sqlDockOpen, setSqlDockOpen] = useState(false);
  const [databaseRevision, setDatabaseRevision] = useState(0);
  const [databaseWorkspace, setDatabaseWorkspace] = useState<DatabaseWorkspaceTarget | null>(null);
  const [drawer, setDrawer] = useState<{
    open: boolean;
    profileId: string | null;
    routeSourceId?: string;
    routeProtocol?: Protocol;
    mode?: ConnectionSetupMode;
    section?: ConnectionSetupSection;
    databaseProfileId?: string;
    defaultDatabaseHostKey?: string;
  }>({ open: false, profileId: null });
  const [pendingDelete, setPendingDelete] = useState<ConnectionProfile[] | null>(null);
  const [remoteHostOpen, setRemoteHostOpen] = useState(false);
  const [quickConnectOpen, setQuickConnectOpen] = useState(false);
  const [quickPairingCode, setQuickPairingCode] = useState("");
  const quickRelayAddress = useRef("");
  const [connectTarget, setConnectTarget] = useState<ConnectionAttemptProfile | null>(
    null,
  );
  const [jumpTarget, setJumpTarget] = useState<ConnectionProfile | null>(null);
  const mobileDesktopDialogRef = useRef<HTMLDivElement>(null);
  const mobileDesktopCloseRef = useRef<HTMLButtonElement>(null);
  const mobileDesktopDialogOpen =
    runtime.host === "tauri" &&
    connectTarget !== null &&
    onMobile &&
    (connectTarget.protocol === "rdp" || connectTarget.protocol === "vnc");
  useModalFocus({
    dialogRef: mobileDesktopDialogRef,
    getInitialFocus: () => mobileDesktopCloseRef.current,
    onEscape: () => setConnectTarget(null),
    active: mobileDesktopDialogOpen,
  });
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [chatWorkspaceSessionId, setChatWorkspaceSessionId] = useState<string | null>(null);
  const [terminalMounted, setTerminalMounted] = useState(false);
  useCodexHandoffPresence(view === "terminal" ? activeSessionId : view === "chat" ? chatWorkspaceSessionId : null, preferences.codexHandoffMinutes);
  const [initialWorkspaceSnapshot] = useState(() => {
    const loaded = loadWorkspaceSessionSnapshot(window.localStorage);
    const sessions = loaded?.sessions ?? [];
    try {
      pruneDormantProjectDirectories(
        window.localStorage,
        savedAgentWorkingDirectories(sessions.filter(isDormantNativeHistory)),
        savedAgentWorkingDirectories(sessions.filter(entry => !isDormantNativeHistory(entry))),
      );
    } catch { /* an unreadable catalog is reported by useLocalProjects */ }
    return loaded;
  });
  const storedSessionSnapshotRef = useRef(initialWorkspaceSnapshot);
  // Legacy imported-history shortcuts stay with each assistant's own
  // conversation list; keeping them here only produced empty projects.
  const restoredWorkspaceSessions = useMemo(
    () => (storedSessionSnapshotRef.current?.sessions ?? [])
      .filter((entry) => !isDormantNativeHistory(entry)),
    [],
  );
  const [unrestoredWorkspaceSessions, setUnrestoredWorkspaceSessions] = useState(
    restoredWorkspaceSessions,
  );
  const unrestoredSessionsRef = useRef<readonly SavedWorkspaceSession[]>(restoredWorkspaceSessions);
  const restoreStartedRef = useRef(false);
  const [sessionRestoreComplete, setSessionRestoreComplete] = useState(false);
  const localProjects = useLocalProjects([
    ...savedAgentWorkingDirectories(sessionRestoreComplete
      ? unrestoredWorkspaceSessions : restoredWorkspaceSessions),
    ...agents.sessions.map(session => session.workingDirectory),
  ]);
  const workspaceStartupRef = useRef(createWorkspaceSessionStartup());
  const workspaceSelectionRef = useRef(0);
  const retryingWorkspaceRef = useRef(0);
  const [retryingWorkspace, setRetryingWorkspace] = useState(false);
  const [workspacePersistenceError, setWorkspacePersistenceError] = useState(false);

  function replacePendingWorkspace(sessions: readonly SavedWorkspaceSession[]) {
    unrestoredSessionsRef.current = sessions;
    setUnrestoredWorkspaceSessions([...sessions]);
  }

  async function retryWorkspaceSession(
    saved: SavedAgentSession, activate = true,
  ): Promise<WorkspaceRetryResult> {
    if (agents.mode === "loading") return { status: "busy" };
    const selection = activate ? ++workspaceSelectionRef.current : workspaceSelectionRef.current;
    retryingWorkspaceRef.current += 1;
    setRetryingWorkspace(true);
    try {
      const launched = await launchSavedWorkspaceSession(saved);
      if (launched.closedReason) throw new Error("Session did not start");
      // A label failure must not make a successfully started CLI retryable.
      replacePendingWorkspace(unrestoredSessionsRef.current.filter(entry => entry !== saved));
      if (activate && selection === workspaceSelectionRef.current) setActiveSessionId(launched.sessionId);
      try { await agents.rename(launched.sessionId, saved.groupLabel); } catch { /* keep the live CLI */ }
      return { status: "started" };
    } catch (reason) {
      return { status: "failed", detail: reason instanceof Error ? reason.message : String(reason) };
    } finally {
      retryingWorkspaceRef.current -= 1;
      setRetryingWorkspace(retryingWorkspaceRef.current > 0);
    }
  }

  function launchSavedWorkspaceSession(saved: SavedAgentSession) {
    return workspaceStartupRef.current.start(saved, () => agents.launch({
      definitionId: saved.definitionId, label: saved.label,
      executable: saved.executable, arguments: agentRestoreArguments(saved),
      resumeSessionId: saved.resumeSessionId, groupId: saved.groupKey,
      seedInput: null, restoreExistingSession: true,
      profileConfigPath: saved.profileConfigPath ?? null,
      sandbox: saved.sandbox === true, detached: saved.detached === true,
      workingDirectory: saved.workingDirectory, cols: 120, rows: 32,
    }));
  }

  function discardWorkspaceSession(saved: SavedAgentSession) {
    replacePendingWorkspace(unrestoredSessionsRef.current.filter(entry => entry !== saved));
  }

  const nativeHistory = useNativeConversations(runtime.host === "tauri" && agents.mode === "ready");

  function removeLocalProject(path: string) {
    localProjects.remove(path);
    replacePendingWorkspace(unrestoredSessionsRef.current.filter(entry =>
      entry.kind !== "agent" ||
      projectDirectoryKey(entry.workingDirectory) !== projectDirectoryKey(path)));
  }

  useEffect(() => {
    if (localProjects.directories.length > 0) setTerminalMounted(true);
  }, [localProjects.directories.length]);

  // Opening an Agent terminal is the equivalent of reading its Activity row.
  // Include unreadCount so a completion that arrives while this tab is already
  // visible is acknowledged without requiring the user to switch away first.
  useEffect(() => {
    if (view !== "terminal" || !activeSessionId) return;
    const activeAgent = agents.sessions.find(
      (session) => session.sessionId === activeSessionId,
    );
    if (!activeAgent) return;
    agentActivity.markGroupRead(
      activeAgent.groupId || activeAgent.sessionId,
    );
  }, [
    activeSessionId,
    agentActivity.markGroupRead,
    agentActivity.unreadCount,
    agents.sessions,
    view,
  ]);

  // A process cannot survive an application or machine restart. Recreate the
  // safe launch intent instead: agent type/directory/group label, and opaque
  // SSH profile IDs whose actual credentials remain in the OS credential
  // store. A WebView reload sees the backend's existing sessions and skips
  // relaunching them, preventing duplicates during development or recovery.
  useEffect(() => {
    if (restoreStartedRef.current) return;
    if (agents.mode === "loading" || !workspace.hydrated || !ssh.hydrated) return;
    restoreStartedRef.current = true;

    void (async () => {
      try {
        const snapshot = storedSessionSnapshotRef.current;
        const unrestored: SavedWorkspaceSession[] = [];
        const restoredAgents = [...agents.sessions];
        const restoredSsh = [...ssh.sessions];

        // Reattach what survived a client restart; reconstruct only the missing
        // entries after a machine restart or a partially restored backend.
        if (snapshot) {
          const renamedGroups = new Set<string>();
          const plan = planAgentRestoration(
            missingSavedAgentSessions(snapshot.sessions, agents.sessions), snapshot.active,
          );
          for (const saved of plan.automatic) {
            try {
              const freshArguments = agentFreshLaunchArguments(saved);
              const restoreArguments = agentRestoreArguments(saved);
              const attemptedContinuation =
                saved.resumeSessionId !== null ||
                restoreArguments.length !== freshArguments.length ||
                restoreArguments.some(
                  (argument, index) => argument !== freshArguments[index],
                );
              const launched = await launchSavedWorkspaceSession(saved);
              restoredAgents.push(launched);
              if (
                attemptedContinuation && launched.closedReason &&
                saved.resumeSessionId === null && !saved.groupKey.startsWith("native:")
              ) {
                // A latest-conversation flag can fail when the project has no
                // compatible history. Keep the diagnostic tab, then give the
                // project a fresh interactive CLI. A tab that names its exact
                // conversation stays retryable below instead: replacing it
                // with a blank chat would drop the link to that history.
                try {
                  const fallback = await agents.launch({
                    definitionId: saved.definitionId,
                    label: saved.label,
                    executable: saved.executable,
                    arguments: freshArguments,
                    resumeSessionId: null,
                    groupId: saved.groupKey,
                    seedInput: null,
                    restoreExistingSession: false,
                    profileConfigPath: saved.profileConfigPath ?? null,
                    sandbox: saved.sandbox === true,
                    detached: saved.detached === true,
                    workingDirectory: saved.workingDirectory,
                    cols: 120,
                    rows: 32,
                  });
                  restoredAgents.push(fallback);
                  if (fallback.closedReason) {
                    unrestored.push(saved);
                  } else if (!renamedGroups.has(saved.groupKey)) {
                    renamedGroups.add(saved.groupKey);
                    try {
                      await agents.rename(fallback.sessionId, saved.groupLabel);
                    } catch {
                      // The fresh terminal remains usable even if its saved
                      // tab label cannot be restored right now.
                    }
                  }
                } catch {
                  unrestored.push(saved);
                }
                continue;
              }
              if (launched.closedReason) {
                unrestored.push(saved);
                continue;
              }
              if (!renamedGroups.has(saved.groupKey)) {
                renamedGroups.add(saved.groupKey);
                await agents.rename(launched.sessionId, saved.groupLabel).catch(() => undefined);
              }
            } catch {
              // A removed directory/CLI or an expired provider entitlement must
              // not block the remaining workspace from coming back. Keep the
              // entry for a later retry instead of overwriting it with an
              // empty workspace snapshot below.
              unrestored.push(saved);
            }
          }
        }

        if (snapshot && ssh.sessions.length === 0) {
          for (const saved of snapshot.sessions) {
            if (saved.kind !== "ssh") continue;
            const profile = workspace.profiles.find(
              (candidate) =>
                candidate.id === saved.profileId && candidate.protocol === "ssh",
            );
            if (!profile) continue;
            try {
              const authPref = loadAuthPref(profile.id);
              const usingKey = authPref?.method === "privateKey";
              const outcome = await ssh.connect({
                profileId: profile.id,
                hostname: profile.hostname,
                port: profile.port,
                username: profile.username,
                auth: usingKey
                  ? {
                      kind: "privateKey",
                      path: authPref.keyPath,
                    }
                  : { kind: "password", password: "" },
                useSavedPassword: !usingKey,
                rememberPassword: false,
                cols: 120,
                rows: 32,
              });
              if (outcome.outcome === "connected") {
                restoredSsh.push({
                  sessionId: outcome.sessionId,
                  profileId: profile.id,
                  host: profile.hostname,
                  port: profile.port,
                  username: profile.username,
                });
              }
            } catch {
              // A missing OS credential or an unavailable host should not
              // prevent the rest of the saved workspace from restoring.
              unrestored.push(saved);
            }
          }
        }

        const savedActive = workspaceSelectionRef.current === 0 ? snapshot?.active : null;
        if (savedActive?.kind === "agent") {
          const matching = restoredAgents.filter(
            (session) =>
              session.groupId === savedActive.groupKey &&
              session.definitionId === savedActive.definitionId &&
              (session.profileConfigPath ?? null) === (savedActive.profileConfigPath ?? null),
          );
          const match =
            matching.find((session) => !session.closedReason) ?? matching[0];
          if (match) setActiveSessionId(match.sessionId);
        } else if (savedActive?.kind === "ssh") {
          const match = restoredSsh.find(
            (session) => session.profileId === savedActive.profileId,
          );
          if (match) setActiveSessionId(match.sessionId);
        }

        const pending = remainingWorkspaceSessions(unrestored, unrestoredSessionsRef.current);
        setUnrestoredWorkspaceSessions(pending);
        if (
          restoredAgents.length > 0 ||
          restoredSsh.length > 0 ||
          pending.some((session) => session.kind === "agent")
        ) {
          setView("terminal");
          setTerminalMounted(true);
        }
        unrestoredSessionsRef.current = pending;
      } finally {
        workspaceStartupRef.current.completeRestoration();
        // Even a provider-specific failure must release persistence so new
        // sessions opened during this run become the next restore snapshot.
        setSessionRestoreComplete(true);
      }
    })();
  }, [agents, ssh, workspace]);

  useEffect(() => {
    if (!sessionRestoreComplete) return;
    try {
      const live = snapshotLiveWorkspaceSessions(
          agents.sessions,
          ssh.sessions,
          activeSessionId,
        );
      saveWorkspaceSessionSnapshot(
        window.localStorage,
        preserveUnrestoredWorkspaceSessions(
          live,
          unrestoredSessionsRef.current,
          storedSessionSnapshotRef.current?.active ?? null,
        ),
      );
      setWorkspacePersistenceError(false);
    } catch {
      // Session restoration is a convenience. A full WebView storage area
      // must never prevent a live terminal from continuing to work.
      setWorkspacePersistenceError(true);
    }
  }, [
    activeSessionId,
    agents.sessions,
    sessionRestoreComplete,
    ssh.sessions,
    unrestoredWorkspaceSessions,
  ]);
  const hasLiveSessions =
    agents.sessions.length > 0 ||
    ssh.sessions.length > 0 ||
    sftp.sessions.length > 0 ||
    remote.sessions.length > 0 ||
    rdp.sessions.length > 0 ||
    vnc.sessions.length > 0;

  // The terminal workspace is expensive because it owns xterm and every
  // remote-canvas renderer. Load it only when first needed, then keep it
  // mounted so switching views never discards terminal or canvas contents.
  useEffect(() => {
    if (view === "terminal" || hasLiveSessions) setTerminalMounted(true);
  }, [hasLiveSessions, view]);

  const searchRef = useRef<HTMLInputElement>(null);

  const {
    profiles,
    visibleProfiles,
    groups,
    tags,
    filter,
    filterActive,
    setFilter,
    resetFilter,
    selected,
    setSelectedId,
    saveProfileRecord,
    removeProfile,
    loadSamples,
  } = workspace;

  const editing = useMemo(
    () => profiles.find((entry) => entry.id === drawer.profileId) ?? null,
    [profiles, drawer.profileId],
  );

  const requestDelete = useCallback((id: string) => {
    const targets = cardRouteProfiles(profiles, id);
    if (targets.length > 0) setPendingDelete(targets);
  }, [profiles]);

  const openCreate = useCallback(() => {
    setView("connections");
    setMobileResourceSidebarOpen(false);
    setDrawer({ open: true, profileId: null });
  }, []);

  const openEdit = useCallback((id: string, section: ConnectionSetupSection = "remote") => {
    setView("connections");
    setMobileResourceSidebarOpen(false);
    if (section === "database") {
      setDatabaseWorkspace({ hostKeys: [...new Set(cardRouteProfiles(profiles, id).flatMap(profile => [profile.machineId ?? profile.id, profile.id]))] });
    } else setDrawer({ open: true, profileId: id, mode: "remote" });
  }, [profiles]);

  const closeConnectionSetup = useCallback(() => {
    setDrawer({ open: false, profileId: null });
    setDatabaseRevision(revision => revision + 1);
  }, []);

  const openDatabaseConfig = useCallback((profileId?: string, hostKey?: string) => {
    setDatabaseWorkspace(null);
    setDrawer({ open: true, profileId: null, mode: "database", section: "database", databaseProfileId: profileId, defaultDatabaseHostKey: profileId ? undefined : hostKey });
  }, []);

  const openDatabaseWorkspace = useCallback((target: DatabaseWorkspaceTarget) => {
    closeConnectionSetup();
    setDatabaseWorkspace(target);
  }, [closeConnectionSetup]);

  const openRoute = useCallback((id: string, protocol?: Protocol) => {
    setView("connections");
    setDrawer({ open: true, profileId: null, routeSourceId: id, routeProtocol: protocol });
  }, []);

  const toggleResourceSidebar = useCallback(() => {
    if (onMobile) {
      setView("connections");
      setMobileResourceSidebarOpen((open) => !open);
      return;
    }
    update({ sidebarCollapsed: !preferences.sidebarCollapsed });
  }, [onMobile, preferences.sidebarCollapsed, update]);

  const focusSearch = useCallback(() => {
    setView("connections");
    if (onMobile) setMobileResourceSidebarOpen(true);
    else update({ sidebarCollapsed: false });
    window.setTimeout(() => searchRef.current?.focus(), 0);
  }, [onMobile, update]);

  const openConnection = useCallback(
    (profile: ConnectionProfile, viaJump = false) => {
      if (viaJump) { setJumpTarget(profile); return; }
      if (profile.protocol === "lattice") {
        const targetDevice = profile.deviceId
          ? normalizeDeviceId(profile.deviceId)
          : null;
        const existing = remote.sessions.find(
          (session) =>
            session.profileId === profile.id ||
            (targetDevice !== null &&
              session.viaRelay &&
              normalizeDeviceId(session.host) === targetDevice) ||
            (targetDevice === null &&
              !session.viaRelay &&
              session.port === profile.port &&
              session.host.toLowerCase() === profile.hostname.toLowerCase()),
        );
        if (existing) {
          setActiveSessionId(existing.sessionId);
          setView("terminal");
          return;
        }
      }
      setConnectTarget(profile);
    },
    [remote.sessions],
  );

  const saveDraft = useCallback(
    async (
      draft: ConnectionDraft,
      connectAfterSave: boolean,
      id: string,
      credential?: ConnectionCredentialDraft,
      additionalRoute?: ConnectionProfile,
    ) => {
      const saved = await saveProfileRecord(createConnectionProfile(draft, id), credential, drawer.routeSourceId, additionalRoute);
      setDrawer({ open: false, profileId: null });
      if (
        connectAfterSave &&
        canConnectProtocol(saved.protocol, supportedProtocols)
      ) {
        openConnection(saved);
      }
    },
    [saveProfileRecord, openConnection, supportedProtocols, drawer.routeSourceId],
  );


  const applyRestoredBackup = useCallback(
    async (
      result: EncryptedBackupRestore,
      restoredPreferences: Preferences,
    ) => {
      update(restoredPreferences);
      await Promise.all([
        workspace.refreshProfiles(),
        agents.refreshCatalog(),
        vault.refresh(),
      ]);
      storage.refresh();
      workspace.logActivity({
        type: "workspace",
        message: t("settings.backup.activity"),
        detail: t("settings.backup.restored", {
          profiles: result.profileCount,
          hosts: result.trustedHostCount,
          plans: result.agentPlanCount,
        }),
      });
    },
    [agents, storage, t, update, vault, workspace],
  );

  const commands = useMemo<Command[]>(() => {
    const entries: Command[] = visibleNavigation.map((item) => ({
      id: `view:${item.id}`,
      label: t("palette.goTo", { name: t(item.labelKey) }),
      hint: t(item.descriptionKey),
      group: t("palette.group.navigate"),
      run: () => setView(item.id),
    }));

    entries.push(
      {
        id: "action:new",
        label: t("palette.command.add"),
        hint: t("palette.command.addHint"),
        group: t("palette.group.actions"),
        keys: ["N"],
        run: openCreate,
      },
      {
        id: "action:search",
        label: t("palette.command.search"),
        hint: t("palette.command.searchHint"),
        group: t("palette.group.actions"),
        keys: ["/"],
        run: focusSearch,
      },
    );

    if (chatRuntime) {
      const recentThreads = chatRuntime.chat.threads.filter(thread => !thread.shelvedAt).slice(0, 8);
      for (const thread of recentThreads) {
        entries.push({
          id: `thread:${thread.id}`,
          label: thread.title || t("chat.untitled"),
          hint: thread.workingDirectory || thread.definitionId,
          group: t("palette.group.recent"),
          run: () => {
            setView("chat");
            chatRuntime.chat.setActiveThreadId(thread.id);
          },
        });
      }
    }

    for (const session of agents.sessions.filter(session => !session.closedReason).slice(0, 8)) {
      entries.push({
        id: `session:${session.sessionId}`,
        label: session.groupLabel || session.label,
        hint: session.workingDirectory || session.definitionId,
        group: t("palette.group.sessions"),
        run: () => {
          setActiveSessionId(session.sessionId);
          setView("terminal");
        },
      });
    }

    if (profiles.length === 0) {
      entries.push({
        id: "action:samples",
        label: t("palette.command.samples"),
        hint: t("palette.command.samplesHint"),
        group: t("palette.group.actions"),
        run: () => {
          void loadSamples();
        },
      });
    }

    // Every theme is reachable from the keyboard, not only the two-way toggle.
    for (const theme of themeCatalog) {
      if (theme.id === preferences.theme) continue;
      entries.push({
        id: `theme:${theme.id}`,
        label: t("palette.command.theme", { name: t(theme.labelKey) }),
        group: t("palette.group.appearance"),
        run: () => update({ theme: theme.id }),
      });
    }

    for (const locale of localeCatalog) {
      if (locale.id === preferences.locale) continue;
      entries.push({
        id: `locale:${locale.id}`,
        label: t("palette.command.language", { name: locale.label }),
        group: t("palette.group.appearance"),
        run: () => update({ locale: locale.id }),
      });
    }

    entries.push(
      {
        id: "action:density",
        label: t("palette.command.density", {
          name:
            preferences.density === "compact"
              ? t("settings.density.comfortable")
              : t("settings.density.compact"),
        }),
        group: t("palette.group.appearance"),
        run: () =>
          update({
            density:
              preferences.density === "compact" ? "comfortable" : "compact",
          }),
      },
      {
        id: "action:sidebar",
        label: sidebarExpanded
          ? t("palette.command.sidebar.hide")
          : t("palette.command.sidebar.show"),
        group: t("palette.group.appearance"),
        keys: ["Ctrl", "B"],
        run: toggleResourceSidebar,
      },
    );

    return entries;
  }, [
    t,
    openCreate,
    focusSearch,
    update,
    preferences.theme,
    preferences.locale,
    preferences.density,
    sidebarExpanded,
    profiles.length,
    loadSamples,
    toggleResourceSidebar,
    visibleNavigation,
    agents.sessions,
    chatRuntime,
  ]);

  // Global shortcuts. Anything typed into a field is left alone.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (textEditor.active || event.defaultPrevented || event.isComposing || event.keyCode === 229) return;
      const target = event.target as HTMLElement | null;
      const typing =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        target?.isContentEditable === true;

      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (!event.repeat) setPaletteOpen((open) => !open);
        return;
      }

      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "p") {
        event.preventDefault();
        if (!event.repeat) setPaletteOpen(true);
        return;
      }

      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "b") {
        event.preventDefault();
        if (!event.repeat) toggleResourceSidebar();
        return;
      }

      if (
        (event.ctrlKey || event.metaKey) &&
        event.altKey &&
        event.key.toLowerCase() === "u"
      ) {
        event.preventDefault();
        if (event.repeat) return;
        setView((current) => {
          if (current === "activity") return activityReturnViewRef.current;
          activityReturnViewRef.current = current;
          return "activity";
        });
        return;
      }

      if (typing || event.ctrlKey || event.metaKey || event.altKey) return;

      if (event.key === "/") {
        event.preventDefault();
        focusSearch();
      } else if (event.key.toLowerCase() === "n") {
        event.preventDefault();
        openCreate();
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [focusSearch, openCreate, toggleResourceSidebar, textEditor.active]);

  const item = visibleNavigation.find((entry) => entry.id === view) ?? findNavigationItem(view);
  const workspaceMotionRef = useViewMotion(view, preferences.motion);
  const showSidebar = view === "connections" && sidebarExpanded;
  const showInspector =
    view === "connections" && selected !== null && preferences.inspectorOpen;
  // Read resources only while the inspector can show them; passing null stops
  // the polling the moment the panel closes.
  const inspectorMetrics = useHostMetrics(
    showInspector ? selected : null,
    ssh.sessions,
  );

  return (
    <NativeHistoryContext.Provider value={nativeHistory}>
    <div className={`app${onMobile ? " app--mobile" : ""}`} data-view={view}>
      <NavRail
        mobile={onMobile}
        current={view}
        onSelect={(next) => {
          if (next === "activity" && view !== "activity") {
            activityReturnViewRef.current = view;
          }
          setView(next);
        }}
        items={visibleNavigation}
        activityUnreadCount={agentActivity.unreadCount}
        automationUnreadCount={chatRuntime?.automations.unreadCount ?? 0}
      />

      {showSidebar && (
        <ResourceSidebar
          ref={searchRef}
          filter={filter}
          onFilterChange={setFilter}
          onReset={resetFilter}
          filterActive={filterActive}
          groups={groups}
          tags={tags}
          totalCount={profiles.length}
          favoriteCount={profiles.filter((entry) => entry.favorite).length}
          visibleCount={visibleProfiles.length}
          mobileOpen={onMobile && mobileResourceSidebarOpen}
          onMobileClose={() => setMobileResourceSidebarOpen(false)}
        />
      )}

      <main className="workspace">
        <ViewHeader
          title={t(item.labelKey)}
          description={t(item.descriptionKey)}
          sidebarCollapsed={!sidebarExpanded}
          sidebarIsDialog={onMobile}
          showSidebarToggle={view === "connections"}
          onToggleSidebar={toggleResourceSidebar}
          actions={
            <>
              {runtime.host === "tauri" && (view === "terminal" || view === "chat") && <button type="button" className="button button--secondary" aria-pressed={sqlDockOpen} onClick={() => setSqlDockOpen(open => !open)}>{t("database.dockTitle")}</button>}
              {headerCapabilities.remoteQuickConnect && (
                <button
                  type="button"
                  className="button button--ghost"
                  onClick={() => setQuickConnectOpen(true)}
                >
                  <ScreenShareIcon size={15} />
                  {t("remote.quick.action")}
                </button>
              )}
              {headerCapabilities.remoteHost && (
                <button
                  type="button"
                  className={
                    remoteHost.status
                      ? "button button--secondary"
                      : "button button--ghost"
                  }
                  onClick={() => setRemoteHostOpen(true)}
                >
                  <ScreenShareIcon size={15} />
                  {t(
                    remoteHost.status
                      ? "remote.host.activeAction"
                      : "remote.host.action",
                  )}
                </button>
              )}
              {view === "connections" && profiles.length > 0 && (
                <button
                  type="button"
                  className="button button--primary"
                  onClick={openCreate}
                >
                  <PlusIcon size={15} />
                  {t("connections.add")}
                </button>
              )}
            </>
          }
        />

        <div className="workspace__body">
          <div ref={workspaceMotionRef} className="workspace__content glass glass--sheen">
            {onMobile && runtime.host === "tauri" && view === "terminal" && <div className="database-dock__mobile-entry"><button type="button" className="button button--secondary" aria-pressed={sqlDockOpen} onClick={() => setSqlDockOpen(open => !open)}>{t("database.dockTitle")}</button></div>}
            <Suspense fallback={<LazyViewFallback />}>
              {view === "connections" && (
                <ConnectionsView
                  workspace={workspace}
                  onCreate={openCreate}
                  onEdit={openEdit}
                  onEditDatabase={openDatabaseConfig}
                  onOpenDatabase={openDatabaseWorkspace}
                  databaseRevision={databaseRevision}
                  onAddRoute={openRoute}
                  onDelete={requestDelete}
                  onConnect={openConnection}
                  supportedProtocols={supportedProtocols}
                  backendAvailable={runtime.host === "tauri"}
                  mobile={onMobile}
                  platform={platform}
                />
              )}
            </Suspense>
            {/* Sessions load on first use, then stay mounted while other
                views are open: a terminal or remote canvas that unmounts loses
                everything it has drawn, and nothing replays it. Keep this in
                its own Suspense boundary so loading another view cannot reset
                an active xterm or canvas. */}
            {(terminalMounted || view === "terminal" || hasLiveSessions) && (
              <Suspense
                fallback={view === "terminal" ? <LazyViewFallback /> : null}
              >
                <div
                  hidden={view !== "terminal"}
                  style={{
                    display: view === "terminal" ? "contents" : "none",
                  }}
                >
                  <SessionsView
                    visible={view === "terminal"}
                    mobile={onMobile}
                    agents={agents}
                    ssh={ssh}
                    sftp={sftp}
                    remote={remote}
                    rdp={rdp}
                    vnc={vnc}
                    activeSessionId={activeSessionId}
                    onSelect={setActiveSessionId}
                    theme={activeTheme}
                    sessionRestoreComplete={sessionRestoreComplete}
                    restoredWorkspaceSessions={restoredWorkspaceSessions}
                    unrestoredWorkspaceSessions={unrestoredWorkspaceSessions}
                    localProjectDirectories={localProjects.directories}
                    projectStorageError={localProjects.error || workspacePersistenceError}
                    onRemoveLocalProject={removeLocalProject}
                    onRetryWorkspaceSession={retryWorkspaceSession}
                    onDiscardWorkspaceSession={discardWorkspaceSession}
                    retryingWorkspace={retryingWorkspace}
                    onOpenInChat={(sessionId) => {
                      setChatWorkspaceSessionId(sessionId);
                      setView("chat");
                    }}
                    onStartApiChat={chatRuntime ? (selection, workingDirectory) => {
                      chatRuntime.chat.createThread({ ...selection, definitionId: "codex", workingDirectory, permission: "ask" });
                      setChatWorkspaceSessionId(null);
                      setView("chat");
                    } : undefined}
                  />
                </div>
              </Suspense>
            )}
            <Suspense fallback={<LazyViewFallback />}>
            {view === "agents" && (onMobile ? (
              <div className="agents-view agents-view--mobile"><RemoteFleetPanel mobile /></div>
            ) : (
              <AgentsView
                agents={agents}
                mcp={agentMcp}
                remote={remote}
                sandboxAvailable={runtime.summary?.agentSandboxAvailable === true}
                onOpen={(sessionId) => {
                  setActiveSessionId(sessionId);
                  setView("terminal");
                }}
              />
            ))}
            <Suspense fallback={null}>
              <ChatRuntime remoteHost={remoteHost.status} locale={preferences.locale} completionSound={preferences.chatCompletionSound} completionVolume={preferences.notificationVolume} completionNotification={preferences.chatCompletionNotification} onChange={setChatRuntime} sessions={agents.sessions} />
            </Suspense>
            {(view === "chat" || view === "automations") && chatRuntime && (
              <ChatView
                mode={view === "automations" ? "automations" : "threads"}
                onOpenConversation={() => setView("chat")}
                agents={agents}
                chat={chatRuntime.chat}
                workspaceSessionId={chatWorkspaceSessionId}
                onSelectWorkspaceSession={setChatWorkspaceSessionId}
                automations={chatRuntime.automations}
                theme={activeTheme}
                onOpenSession={(sessionId) => {
                  setActiveSessionId(sessionId);
                  setView("terminal");
                }}
              />
            )}
            {view === "tunnels" && (
              // Tunnels authenticate with a saved SSH password, so only SSH
              // profiles can serve as the gateway; offering an RDP or Lattice
              // profile here would fail at start every time.
              <TunnelsView
                profiles={profiles.filter((entry) => entry.protocol === "ssh")}
                backendAvailable={runtime.host === "tauri"}
              />
            )}
            {view === "vault" && (
              <VaultView workspace={workspace} vault={vault} />
            )}
            {view === "activity" && (
              <ActivityView
                mobile={onMobile}
                workspace={workspace}
                agentActivity={agentActivity}
                agentSessions={agents.sessions}
                onOpenAgentActivity={(groupId, sessionId) => {
                  agentActivity.markGroupRead(groupId);
                  if (!sessionId) return;
                  setActiveSessionId(sessionId);
                  setView("terminal");
                }}
              />
            )}
            {view === "settings" && (
              <SettingsView
                preferences={preferences}
                onChange={update}
                runtime={runtime}
                storage={storage}
                vaultUnlocked={vault.status?.state === "unlocked"}
                onBackupRestored={applyRestoredBackup}
                updater={updater}
              />
            )}
            </Suspense>
          </div>

          {runtime.host === "tauri" && <DatabaseDock profiles={profiles} open={sqlDockOpen} visible={view === "terminal" || view === "chat"} onClose={() => setSqlDockOpen(false)} onConfigure={openDatabaseConfig} catalogRevision={databaseRevision} />}
          {showInspector && selected && (
            <ConnectionInspector
              profile={selected}
              metrics={inspectorMetrics}
              onClose={() => setSelectedId(null)}
              machine={{
                peers: profiles.filter(
                  (entry) =>
                    entry.id !== selected.id &&
                    !!selected.machineId &&
                    entry.machineId === selected.machineId,
                ),
                candidates: profiles.filter(
                  (entry) =>
                    entry.id !== selected.id &&
                    (!selected.machineId || entry.machineId !== selected.machineId),
                ),
                onShow: setSelectedId,
                onLink: (id) => workspace.linkProfiles([selected.id, id]),
                onUnlink: () => workspace.unlinkProfile(selected.id),
              }}
            />
          )}
        </div>

        <StatusBar
          profileCount={profiles.length}
          visibleCount={visibleProfiles.length}
          filterActive={filterActive}
          vaultReady={runtime.summary?.credentialStorageReady ?? false}
          version={runtime.summary?.version ?? APP_VERSION}
          storage={storage}
          updater={inAppUpdaterAvailable ? updater : undefined}
          onUpdateClick={() => {
            setUpdatePromptDismissed(false);
            if (
              updater.status === "idle" ||
              updater.status === "up-to-date" ||
              updater.status === "error"
            ) {
              void updater.checkForUpdates();
            }
          }}
        />
      </main>

      <Suspense fallback={<LazyOverlayFallback />}>
      {databaseWorkspace && <DatabaseManager profiles={profiles} initialDirect={databaseWorkspace.direct} initialProfileId={databaseWorkspace.profileId} hostKeys={databaseWorkspace.hostKeys} onConfigure={openDatabaseConfig} onClose={() => { setDatabaseWorkspace(null); setDatabaseRevision(revision => revision + 1); }} />}
      {drawer.open && (
        <ConnectionDrawer
          key={drawer.profileId ? `edit:${drawer.profileId}` : drawer.routeSourceId ? `route:${drawer.routeSourceId}:${drawer.routeProtocol ?? "auto"}` : `new:${drawer.mode ?? "remote"}:${drawer.databaseProfileId ?? ""}`}
          profile={editing}
          routeSource={profiles.find(entry => entry.id === drawer.routeSourceId) ?? null}
          routeProtocol={drawer.routeProtocol}
          onOpenRoute={openEdit}
          onAddRoute={openRoute}
          profiles={profiles}
          supportedProtocols={supportedProtocols}
          mobile={onMobile}
          databaseAvailable={runtime.host === "tauri"}
          initialMode={drawer.mode}
          initialSection={drawer.section}
          databaseProfileId={drawer.databaseProfileId}
          defaultDatabaseHostKey={drawer.defaultDatabaseHostKey}
          onSave={saveDraft}
          onEditDatabase={openDatabaseConfig}
          onOpenDatabase={profileId => openDatabaseWorkspace({ profileId })}
          onClose={closeConnectionSetup}
        />
      )}

      {pendingDelete && (
        <ConnectionDeleteDialog
          profiles={pendingDelete}
          onRemove={removeProfile}
          onClose={() => setPendingDelete(null)}
          onOpenVault={() => {
            setView("vault");
            setPendingDelete(null);
          }}
        />
      )}

      {connectTarget && runtime.host === "browser" && (
        <DesktopBackendRequiredDialog onClose={() => setConnectTarget(null)} />
      )}

      {remoteHostOpen && runtime.host === "browser" && (
        <DesktopBackendRequiredDialog onClose={() => setRemoteHostOpen(false)} />
      )}
      {remoteHostOpen && runtime.host === "tauri" && (
        <RemoteHostDialog
          host={remoteHost}
          platform={platform}
          sensitiveClipboardClear={preferences.sensitiveClipboardClear}
          onClose={() => setRemoteHostOpen(false)}
        />
      )}

      {quickConnectOpen && runtime.host === "browser" && (
        <DesktopBackendRequiredDialog onClose={() => setQuickConnectOpen(false)} />
      )}
      {quickConnectOpen && runtime.host === "tauri" && (
        <RemoteQuickConnect
          remote={remote}
          profiles={workspace.profiles}
          onPrepareSave={platform === "ios" ? async (deviceId, relayAddress, code) => {
            const memory = rememberRelayDevice(workspace.profiles, { deviceId, relayAddress });
            const existing = workspace.profiles.find((profile) => profile.protocol === "lattice" && profile.deviceId === deviceId);
            const profile = existing ?? (memory?.action === "add"
              ? await saveProfileRecord(createConnectionProfile(memory.draft))
              : undefined);
            if (!profile) throw new Error("Could not save the connection.");
            setQuickPairingCode(code);
            quickRelayAddress.current = relayAddress;
            setQuickConnectOpen(false);
            setConnectTarget(profile);
          } : undefined}
          onConnected={(result) => {
            setQuickConnectOpen(false);
            // Keep the device in My connections so the next session can use
            // its saved address and optionally remember the pairing code in
            // the secure credential backend.
            const memory = rememberRelayDevice(workspace.profiles, result);
            if (memory?.action === "add") workspace.addProfile(memory.draft);
            else if (memory) workspace.updateProfile(memory.id, memory.draft);
            setActiveSessionId(result.sessionId);
            setView("terminal");
          }}
          onCancel={() => setQuickConnectOpen(false)}
        />
      )}

      {jumpTarget && (() => {
        const gateway = workspace.profiles.find(entry => entry.id === jumpTarget.jumpProfileId && entry.protocol === "ssh");
        return gateway ? <JumpAuthenticationDialog key={gateway.id} gateway={gateway}
          onCancel={() => setJumpTarget(null)} onContinue={jump => { setConnectTarget({ ...jumpTarget, jump }); setJumpTarget(null); }} />
          : <div className="scrim scrim--center"><div className="dialog" role="alertdialog"><p>{t("jump.missing")}</p><button className="button" onClick={() => setJumpTarget(null)}>{t("common.close")}</button></div></div>;
      })()}
      {runtime.host === "tauri" && connectTarget?.protocol === "ssh" && (
        <ConnectFlow
          profile={connectTarget}
          ssh={ssh}
          onConnected={(sessionId) => {
            setConnectTarget(null);
            setActiveSessionId(sessionId);
            setView("terminal");
          }}
          onCancel={() => setConnectTarget(null)}
        />
      )}

      {runtime.host === "tauri" && connectTarget?.protocol === "lattice" && (
        <RemoteConnectFlow
          profile={connectTarget}
          initialPairingCode={quickPairingCode}
          onInitialPairingCodeConsumed={() => setQuickPairingCode("")}
          initialRelayAddress={quickRelayAddress.current || undefined}
          remote={remote}
          vault={vault}
          platform={platform}
          onRelayAddressChanged={(relayAddress) => {
            // The device moved to a new relay. Keep the saved entry pointing
            // at the address that just worked, and let the remembered
            // install-wide address follow it, since a quick tunnel rename
            // invalidates that one too.
            workspace.updateProfile(connectTarget.id, {
              ...draftFromProfile(connectTarget),
              relayAddress,
            });
            saveRelayAddress(window.localStorage, relayAddress);
          }}
          onConnected={(sessionId) => {
            setQuickPairingCode("");
            quickRelayAddress.current = "";
            setConnectTarget(null);
            setActiveSessionId(sessionId);
            setView("terminal");
          }}
          onCancel={() => { setQuickPairingCode(""); quickRelayAddress.current = ""; setConnectTarget(null); }}
        />
      )}

      {runtime.host === "tauri" && connectTarget?.protocol === "sftp" && (
        <SftpConnectFlow
          profile={connectTarget}
          sftp={sftp}
          onConnected={(sessionId) => {
            setConnectTarget(null);
            setActiveSessionId(sessionId);
            setView("terminal");
          }}
          onCancel={() => setConnectTarget(null)}
        />
      )}

      {runtime.host === "tauri" &&
        connectTarget &&
        onMobile &&
        (connectTarget.protocol === "rdp" || connectTarget.protocol === "vnc") && (
        <div className="scrim scrim--center" role="presentation" onMouseDown={() => setConnectTarget(null)}>
          <div
            ref={mobileDesktopDialogRef}
            className="dialog"
            role="dialog"
            aria-modal="true"
            tabIndex={-1}
            onMouseDown={(event) => event.stopPropagation()}
          >
            <header className="dialog__head">
              <h2 className="dialog__title">{t("mobile.desktopOnly.title")}</h2>
            </header>
            <div className="dialog__stack">
              <p className="dialog__body">{t("mobile.desktopOnly.body")}</p>
              <div className="dialog__actions">
                <button
                  ref={mobileDesktopCloseRef}
                  type="button"
                  className="button button--primary"
                  onClick={() => setConnectTarget(null)}
                >
                  {t("common.close")}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {runtime.host === "tauri" &&
        !onMobile &&
        connectTarget?.protocol === "rdp" && (
        <RdpConnectFlow
          profile={connectTarget}
          rdp={rdp}
          onConnected={(sessionId) => {
            setConnectTarget(null);
            setActiveSessionId(sessionId);
            setView("terminal");
          }}
          onCancel={() => setConnectTarget(null)}
        />
      )}

      {runtime.host === "tauri" &&
        !onMobile &&
        connectTarget?.protocol === "vnc" && (
        <VncConnectFlow
          profile={connectTarget}
          vnc={vnc}
          onConnected={(sessionId) => {
            setConnectTarget(null);
            setActiveSessionId(sessionId);
            setView("terminal");
          }}
          onCancel={() => setConnectTarget(null)}
        />
      )}

      {paletteOpen && (
        <CommandPalette
          commands={commands}
          profiles={profiles}
          onSelectProfile={(profile) => {
            setView("connections");
            setSelectedId(profile.id);
          }}
          onClose={() => setPaletteOpen(false)}
        />
      )}

      {showUpdatePrompt && (
        <UpdatePrompt
          updater={updater}
          onDismiss={() => setUpdatePromptDismissed(true)}
        />
      )}

      {!showUpdatePrompt && updater.status !== "checking" && cliUpdates.visible && (
        <CliUpdatePrompt updates={cliUpdates} />
      )}

      <RemoteCommandApproval />
      </Suspense>
    </div>
    </NativeHistoryContext.Provider>
  );
}

/**
 * Preferences are read once, here, and handed down: the language has to be
 * settled before anything below renders, and a second copy of the state would
 * quietly diverge from this one.
 */
export default function App() {
  const preferences = usePreferences();
  const runtime = useRuntimeSummary();

  return (
    <I18nProvider locale={preferences.preferences.locale}>
      <MobilePresentationProvider platform={runtime.summary?.platform}>
      <RemoteTextEditorProvider>
        <Workspace {...preferences} runtime={runtime} />
      </RemoteTextEditorProvider>
      </MobilePresentationProvider>
    </I18nProvider>
  );
}
