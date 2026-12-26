/**
 * Static renders of the Fleet page.  These guard what a person sees on the
 * CLI cards: the account picker with each account's login state, the
 * install command for a CLI that is missing, and the sandbox option only
 * where bubblewrap works.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CHAT_ACCOUNT_PROFILES_KEY } from "../app/chatAccountProfiles";
import {
  fakeAgentApi,
  fakeDefinition,
  fakeRemoteApi,
  fakeSession,
  installFakeStorage,
} from "../app/testFixtures/agentApis";
import { I18nProvider } from "../i18n";
import { AgentsView } from "./AgentsView";

// The background service is a desktop-only backend; the render tests feed
// it a status directly.
type SharedEntry = {
  sessionId: string;
  control: boolean;
  readOutput?: boolean;
  activity?: { client: string; action: string; at: number } | null;
};
const daemonStatus = vi.hoisted(() => ({
  current: {
    running: false,
    mcpNeedsRestart: false,
    mcpOutputScopes: undefined as boolean | undefined,
    sessions: 0,
    shared: [] as SharedEntry[],
    mcp: null as null | { command: string; args: string[] },
  },
}));
vi.mock("../app/useAgentDaemon", () => ({
  EMPTY_DAEMON_STATUS: { running: false, sessions: 0, shared: [], mcp: null },
  mcpAccessOf: (entry?: { control?: boolean }) => (!entry ? "off" : entry.control ? "full" : "view"),
  useAgentDaemon: () => ({
    status: daemonStatus.current,
    refresh: vi.fn(),
    stop: vi.fn(),
    share: vi.fn(),
    control: vi.fn(),
  }),
}));

function render(
  agents = fakeAgentApi(),
  { sandboxAvailable = false } = {},
): string {
  return renderToStaticMarkup(
    <I18nProvider locale="zh-TW">
      <AgentsView
        agents={agents}
        mcp={{ daemon: { status: { ...daemonStatus.current, mcpOutputScopes: daemonStatus.current.mcpOutputScopes === true,
          shared: daemonStatus.current.shared.map(entry => ({ ...entry, readOutput: entry.readOutput ?? true })), history: null },
          refresh: vi.fn(async () => {}), start: vi.fn(async () => true), stop: vi.fn(async () => true),
          share: vi.fn(async () => {}), control: vi.fn(async () => {}) },
          setAccess: vi.fn(async () => {}), pending: new Set(), failures: {}, retry: vi.fn() }}
        remote={fakeRemoteApi()}
        sandboxAvailable={sandboxAvailable}
        onOpen={vi.fn()}
      />
    </I18nProvider>,
  );
}

describe("AgentsView", () => {
  let restoreStorage: (() => void) | null = null;
  afterEach(() => {
    restoreStorage?.();
    restoreStorage = null;
    daemonStatus.current = { running: false, mcpNeedsRestart: false, mcpOutputScopes: undefined, sessions: 0, shared: [], mcp: null };
  });

  it("offers MCP sharing only for background sessions and shows the client snippets", () => {
    daemonStatus.current = {
      running: true,
      mcpNeedsRestart: false,
      mcpOutputScopes: true,
      sessions: 1,
      shared: [
        {
          sessionId: "agent-bg-session-1",
          control: true,
          activity: { client: "Claude Code 2.1", action: "prompt", at: Date.now() },
        },
      ],
      mcp: { command: "/opt/lattice-term", args: ["mcp", "--data-dir", "/data dir"] },
    };
    const markup = render(
      fakeAgentApi({
        sessions: [
          fakeSession({ sessionId: "agent-bg-session-1", label: "Codex 背景", detached: true }),
          fakeSession({ sessionId: "agent-session-2", label: "Codex 桌面" }),
        ],
      }),
    );

    expect(markup).toContain("背景服務執行中：1 個工作階段");
    expect(markup).toContain("分享給外部 AI（MCP）");
    expect(markup).toContain("已分享 1 個工作階段");
    expect(markup).toContain("claude mcp add latticeterm -- /opt/lattice-term mcp --data-dir &#x27;/data dir&#x27;");
    expect(markup).toContain("codex mcp add latticeterm -- ");
    expect(markup).not.toContain("[mcp_servers.latticeterm]");
    // Both sources expose explicit, initially separate sharing choices.
    expect(markup.match(/<span class="field__label">MCP 權限<\/span>/g)).toHaveLength(2);
    expect(markup).toMatch(/<option value="full" selected="">完全開放/);
    // A shared session shows who acted on it.
    expect(markup).toContain("MCP 可控");
    expect(markup).toContain("MCP：Claude Code 2.1 送出了指示（剛剛）");
    // Launching is a separate, off-by-default switch.
    expect(markup).toContain("允許 MCP 啟動已保存的背景啟動項目");
    expect(markup).toContain("全部背景工作階段完全開放給 MCP");
  });

  it("offers no control grant on a session that is only shared", () => {
    daemonStatus.current = {
      running: true,
      mcpNeedsRestart: false,
      mcpOutputScopes: true,
      sessions: 1,
      shared: [{ sessionId: "agent-bg-session-1", control: false }],
      mcp: { command: "/opt/lattice-term", args: ["mcp"] },
    };
    const markup = render(
      fakeAgentApi({
        sessions: [fakeSession({ sessionId: "agent-bg-session-1", detached: true })],
      }),
    );
    expect(markup).toMatch(/<option value="view" selected="">只能看/);
    expect(markup).not.toContain("MCP 可控");
    expect(markup).not.toContain("MCP：");
  });

  it("keeps old daemon sessions visible and disables only MCP grants", () => {
    daemonStatus.current = {
      running: true, mcpNeedsRestart: true, mcpOutputScopes: false, sessions: 1, shared: [],
      mcp: { command: "/opt/lattice-term", args: ["mcp"] },
    };
    const markup = render(fakeAgentApi({
      sessions: [fakeSession({ sessionId: "agent-bg-session-1", label: "existing CLI", detached: true })],
    }));
    expect(markup).toContain("背景服務版本較舊，目前無法使用 MCP");
    expect(markup).toContain("existing CLI");
    expect(markup).toContain("系統不會自動中斷助理");
    expect(markup).toMatch(/<select class="select" disabled="">/);
  });

  it("shows metadata and content separately from control", () => {
    daemonStatus.current = {
      running: true, mcpNeedsRestart: false, mcpOutputScopes: true, sessions: 1,
      shared: [{ sessionId: "agent-bg-session-1", control: true, readOutput: false }],
      mcp: { command: "/opt/lattice-term", args: ["mcp"] },
    };
    const markup = render(fakeAgentApi({ sessions: [fakeSession({ sessionId: "agent-bg-session-1", detached: true })] }));
    expect(markup).toContain("MCP 狀態分享");
    expect(markup).toContain("MCP 可控");
    expect(markup).not.toContain("MCP 可讀內容");
    expect(markup).toContain("自動分享、允許讀取內容，並允許送指示與停止");
  });

  it.each([undefined, false])("keeps unnegotiated content access visible and revocable (%s)", (readOutput) => {
    daemonStatus.current = {
      running: true, mcpNeedsRestart: false, mcpOutputScopes: undefined, sessions: 2,
      shared: [{ sessionId: "agent-bg-session-1", control: false, readOutput }],
      mcp: { command: "/opt/lattice-term", args: ["mcp"] },
    };
    const markup = render(fakeAgentApi({ sessions: [
      fakeSession({ sessionId: "agent-bg-session-1", detached: true }),
      fakeSession({ sessionId: "agent-bg-session-2", detached: true }),
    ] }));
    expect(markup).toContain("背景服務尚不支援分開授權內容讀取");
    expect(markup).toContain("MCP 可讀內容");
    expect(markup).not.toContain("MCP 狀態分享");
    // The shared session can still be changed or unshared; the other cannot start sharing.
    expect(markup.match(/<select class="select"><option value="off"/g)).toHaveLength(1);
    expect(markup.match(/<select class="select" disabled=""><option value="off"/g)).toHaveLength(1);
  });

  it("offers the account picker with the signed-in default and a named account", () => {
    restoreStorage = installFakeStorage({
      [CHAT_ACCOUNT_PROFILES_KEY]: JSON.stringify([
        { id: "work", definitionId: "codex", name: "公司帳號", configDirectory: "/p/work", managed: true },
      ]),
    });
    const markup = render();

    expect(markup).toContain("啟動時使用的帳號");
    expect(markup).toContain("目前登入的帳號：me@example.com");
    // Before the backend answers, a named account is listed with an unknown state.
    expect(markup).toContain("公司帳號（登入狀態未知）");
    expect(markup).toContain("新增另一個帳號…");
    expect(markup).not.toContain("帳號設定檔");
  });

  it("does not offer accounts for a CLI without profile support", () => {
    const markup = render(fakeAgentApi({
      catalog: [fakeDefinition({ id: "gemini", label: "Gemini CLI", executable: "gemini" })],
    }));

    expect(markup).not.toContain("啟動時使用的帳號");
    expect(markup).not.toContain("新增另一個帳號…");
  });

  it("shows the fixed install command instead of a launch for a missing CLI", () => {
    const markup = render(fakeAgentApi({
      catalog: [fakeDefinition({ installed: false, installedPath: null })],
    }));

    expect(markup).toContain("npm install -g @openai/codex");
    expect(markup).not.toContain("啟動時使用的帳號");
  });

  it("offers installing Node.js first when npm is missing", () => {
    const markup = render(fakeAgentApi({
      catalog: [fakeDefinition({
        installed: false,
        installedPath: null,
        install: {
          executable: "npm",
          arguments: ["install", "-g", "@openai/codex"],
          displayCommand: "npm install -g @openai/codex",
          sourceUrl: "https://example.com/codex",
          available: false,
          requirement: {
            name: "Node.js",
            executable: "powershell.exe",
            arguments: ["-Command", "install"],
            displayCommand: "msiexec /i node-<LTS>.msi",
            sourceUrl: "https://nodejs.org/en/download",
            available: true,
          },
        },
      })],
    }));

    expect(markup).toContain("需要先安裝 Node.js");
    expect(markup).toContain("先安裝 Node.js");
  });

  it("offers keeping a session in the background and badges one that is", () => {
    const markup = render(fakeAgentApi({
      sessions: [fakeSession({ detached: true, label: "夜間批次" })],
    }));
    expect(markup).toContain("留在背景");
    expect(markup).toContain("夜間批次");
    expect(markup).toContain(">背景<");
  });

  it("does not offer making one agent wait for another", () => {
    const markup = render(fakeAgentApi({ sessions: [
      fakeSession({ sessionId: "a", label: "第一個" }),
      fakeSession({ sessionId: "b", label: "第二個" }),
    ] }));
    expect(markup).not.toContain("不等其他 Agent");
    expect(markup).not.toContain("agent-session-row__wait");
    expect(markup.match(/class="agent-session-row"/g)).toHaveLength(2);
  });

  it("keeps an earlier wait visible so it can still be cleared", () => {
    const markup = render(fakeAgentApi({ sessions: [
      fakeSession({ sessionId: "a", label: "第一個" }),
      fakeSession({ sessionId: "b", label: "第二個", waitsFor: "a" }),
    ] }));
    expect(markup).toContain("等待 第一個");
    expect(markup).toContain('aria-label="不等其他 Agent"');
  });

  it("offers explicit MCP sharing for an existing foreground session without relaunching", () => {
    const markup = render(fakeAgentApi({ sessions: [fakeSession({ detached: false, label: "Existing proxy" })] }));
    expect(markup).toContain("Existing proxy");
    expect(markup).toContain('class="agents-mcp__toggle"');
    expect(markup).toContain('value="off"');
    expect(markup).toContain('value="view"');
    expect(markup).toContain('value="full"');
    expect(markup).not.toContain(">背景<");
  });

  it("badges a saved launch plan that restores into the background", () => {
    const markup = render(fakeAgentApi({
      plans: [{
        id: "plan-1",
        definitionId: "codex",
        label: "夜間批次",
        executable: "",
        arguments: [],
        resumeSessionId: null,
        note: "",
        sandbox: false,
        detached: true,
        workingDirectory: "/work",
      }],
    }));
    expect(markup).toContain("夜間批次");
    expect(markup).toContain(">背景<");
  });

  it("offers the sandbox only when bubblewrap was probed to work", () => {
    expect(render(fakeAgentApi(), { sandboxAvailable: true })).toContain("bubblewrap");
    expect(render(fakeAgentApi(), { sandboxAvailable: false })).not.toContain("bubblewrap");
  });

  // A service you can only ever stop leaves no way back once it is down.
  it("says the background service is down and offers to start it", () => {
    const markup = render(fakeAgentApi());
    expect(markup).toContain("背景服務沒在跑");
    expect(markup).toContain("啟動背景服務");
    expect(markup).not.toContain("結束背景服務");
  });

  it("swaps the notice for the running count and the stop button", () => {
    daemonStatus.current = {
      running: true, mcpNeedsRestart: false, mcpOutputScopes: true, sessions: 2, shared: [], mcp: null,
    };
    const markup = render(fakeAgentApi());
    expect(markup).toContain("背景服務執行中：2 個工作階段");
    expect(markup).toContain("結束背景服務");
    expect(markup).not.toContain("啟動背景服務");
  });
});
