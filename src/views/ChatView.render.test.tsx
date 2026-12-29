/**
 * Static renders of the chat page: the empty state, a fresh thread's
 * settings row, and the rule that the interface never calls an assistant a
 * "CLI".
 */
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import { CHAT_ACCOUNT_PROFILES_KEY } from "../app/chatAccountProfiles";
import { reconcileChatLayout } from "../app/chatThreadLayout";
import { emptySessionSidebarLayout } from "../app/sessionSidebarLayout";
import {
  fakeAgentApi,
  fakeAutomationsApi,
  fakeChatApi,
  fakeDefinition,
  fakeSession,
  fakeThread,
  installFakeStorage,
} from "../app/testFixtures/agentApis";
import { NativeHistoryContext, type NativeHistory } from "../app/useNativeConversations";
import type { LocalConversation } from "../app/localConversationSessions";
import { I18nProvider } from "../i18n";
import { loadCatalogue } from "../i18n/catalog";
import { ChatView, ThreadPane } from "./ChatView";
import { createAutomation, emptyAutomationDraft } from "../app/agentAutomations";
import { CLI_PROXY_SETTINGS_KEY } from "../app/cliProxyApi";

function render(
  chat = fakeChatApi(),
  agents = fakeAgentApi({
    catalog: [
      fakeDefinition(),
      fakeDefinition({ id: "claude", label: "Claude Code", executable: "claude" }),
    ],
  }),
  mode: "threads" | "automations" = "threads",
): string {
  return renderToStaticMarkup(
    <I18nProvider locale="zh-TW">
      <ChatView
        mode={mode}
        agents={agents}
        chat={chat}
        automations={fakeAutomationsApi()}
        onOpenSession={() => {}}
      />
    </I18nProvider>,
  );
}

describe("ChatView", () => {
  it("shows the streaming cursor only on the last reply", () => {
    const thread = fakeThread({ runningTurnId: "turn-2", items: [
      { type: "text", id: "previous-text", text: "Previous reply" },
      { type: "text", id: "active-text", text: "Active reply" },
    ] });
    const html = render(fakeChatApi({ threads: [thread], activeThreadId: thread.id }));
    const [previous, active] = html.split('data-chat-item="previous-text"')[1].split('data-chat-item="active-text"');
    expect(previous).not.toContain('class="chat-cursor"');
    expect(active).toContain('class="chat-cursor"');
  });

  it("offers editing for the first Claude prompt and prompts after a native reply", () => {
    const thread = fakeThread({ definitionId: "claude", nativeSessionId: "claude-edit-fixture", items: [
      { type: "user", id: "first", text: "First prompt", at: 1 },
      { type: "text", id: "unanchored", text: "Reply without native ID" },
      { type: "user", id: "unavailable", text: "Prompt without an anchor", at: 2 },
      { type: "text", id: "anchor", text: "Native reply", nativeMessageId: "native-reply" },
      { type: "user", id: "available", text: "Prompt after the anchor", at: 3 },
    ] });
    const html = render(fakeChatApi({ threads: [thread], activeThreadId: thread.id }));
    const editLabel = 'aria-label="修改訊息"';
    expect(html.split('data-chat-item="first"')[1].split('data-chat-item="unanchored"')[0]).toContain(editLabel);
    expect(html.split('data-chat-item="unavailable"')[1].split('data-chat-item="anchor"')[0]).not.toContain(editLabel);
    expect(html.split('data-chat-item="available"')[1]).toContain(editLabel);
  });

  it("removes a completed goal from the top bar while retaining its timeline entry", () => {
    const goal = { objective: "Verify the chat panel", tokensUsed: 5, tokenBudget: null, timeUsedSeconds: 1 };
    const active = fakeThread({ items: [
      { type: "goal", id: "turn-1:goal", goal: { ...goal, status: "active" } },
      { type: "turnEnd", id: "turn-1:finish", usage: null, costUsd: null, durationMs: null, error: null },
    ] });
    const idleHtml = render(fakeChatApi({ threads: [active], activeThreadId: active.id }));
    expect(idleHtml).toContain("chat-goal is-active is-compact");
    expect(idleHtml).toContain('aria-label="整體目標"');
    expect(idleHtml).toContain("尚未完成");
    expect(idleHtml).toContain("目前沒有執行中的回合");
    expect(idleHtml).toContain('chat-turn__pill--ok">回合已完成');
    const running = { ...active, runningTurnId: "turn-2" };
    const runningHtml = render(fakeChatApi({ threads: [running], activeThreadId: running.id }));
    expect(runningHtml).toContain("回合執行中");
    expect(runningHtml).not.toContain("目前沒有執行中的回合");
    const complete = fakeThread({ items: [...active.items, { type: "goal", id: "turn-2:goal", goal: { ...goal, status: "complete" } }] });
    const html = render(fakeChatApi({ threads: [complete], activeThreadId: complete.id }));
    expect(html).not.toMatch(/chat-goal[^"]*is-compact/);
    expect(html).toContain('class="chat-goal is-complete"');
  });
  it("uses the same working mark for chat, terminal sessions and schedules", () => {
    const running = fakeThread({ id: "running", runningTurnId: "run" });
    const unread = fakeThread({ id: "unread", unread: true });
    const agents = fakeAgentApi({ sessions: [fakeSession({ state: "working", closedReason: null })] });
    const html = render(fakeChatApi({ threads: [running, unread], activeThreadId: running.id }), agents);
    expect(html.match(/chat-activity-mark is-working/g)).toHaveLength(2);
    expect(html.match(/chat-activity-mark is-unread/g)).toHaveLength(1);

    const schedule = createAutomation(emptyAutomationDraft({ name: "Test schedule", instructions: "Check status", workingDirectory: "/synthetic" }), "fixture");
    schedule.runs = [{ runId: "run", threadId: running.id, startedAt: 1, finishedAt: null, outcome: "running", error: null }];
    const scheduledHtml = renderToStaticMarkup(<I18nProvider locale="zh-TW"><ChatView mode="automations"
      agents={agents} chat={fakeChatApi()} automations={fakeAutomationsApi({ automations: [schedule] })}
      onOpenSession={() => {}} /></I18nProvider>);
    expect(scheduledHtml).toContain("chat-activity-mark is-working");
  });

  it("shows the first existing schedule on entry and reserves the empty state for an empty list", () => {
    const automation = createAutomation(emptyAutomationDraft({ name: "每日合成巡檢", instructions: "檢查合成資料", workingDirectory: "/synthetic" }), "fixture");
    const html = renderToStaticMarkup(<I18nProvider locale="zh-TW"><ChatView mode="automations"
      agents={fakeAgentApi({ catalog: [fakeDefinition()] })} chat={fakeChatApi()}
      automations={fakeAutomationsApi({ automations: [automation] })} onOpenSession={() => {}} /></I18nProvider>);
    expect(html).not.toContain("還沒有排程任務");
    expect(html).toContain("每日合成巡檢</h2>");
    expect(html).toContain("chat-thread is-active");
    expect(render(fakeChatApi(), fakeAgentApi({ catalog: [fakeDefinition()] }), "automations")).toContain("還沒有排程任務");
  });
  it("uses the selected navigation area without an internal view switcher", () => {
    const chatMarkup = render();
    expect(chatMarkup).not.toContain('class="chat-mode');
    expect(chatMarkup).not.toContain("拖曳對話或資料夾即可搬移");
    const schedules = render(fakeChatApi(), fakeAgentApi({ catalog: [fakeDefinition()] }), "automations");
    expect(schedules).toContain('aria-label="排程"');
    expect(schedules).not.toContain('class="chat-mode');
    expect(schedules).toContain("新增排程");
  });
  it("keeps the handoff explanation behind a header info button", () => {
    const thread = fakeThread({ handoff: { sourceDefinitionId: "claude", transcript: "Recent text only" } });
    const html = render(fakeChatApi({ threads: [thread], activeThreadId: thread.id }));
    expect(html).toContain('aria-label="對話接手說明"');
    expect(html).toContain('aria-expanded="false"');
    expect(html).not.toContain("下一則訊息會交由");
    const ordinary = fakeThread();
    expect(render(fakeChatApi({ threads: [ordinary], activeThreadId: ordinary.id }))).not.toContain('aria-label="對話接手說明"');
  });
  it("shows terminal sessions, imported threads and native history under one project", () => {
    const entry: LocalConversation = { definitionId: "codex", profileId: null, nativeSessionId: "shared-native",
      title: "終端正在處理", workingDirectory: "/work/app", resumable: true, updatedAt: 1 };
    const history = { entries: [entry, { ...entry, nativeSessionId: "other-native", title: "尚未開啟的紀錄" }],
      profiles: [], profileKey: "[]", hasMore: true, busy: false, error: "磁碟暫時忙碌" } as unknown as NativeHistory;
    const thread = fakeThread({ workingDirectory: "/work/app", title: "獨立對話" });
    const markup = renderToStaticMarkup(<NativeHistoryContext.Provider value={history}><I18nProvider locale="zh-TW">
      <ChatView agents={fakeAgentApi({ sessions: [fakeSession({ capturedSessionId: "shared-native", workingDirectory: "/work/app" })] })}
        chat={fakeChatApi({ threads: [thread] })} automations={fakeAutomationsApi()} onOpenSession={() => {}} />
    </I18nProvider></NativeHistoryContext.Provider>);
    expect(markup.match(/class="chat-tree"/g)).toHaveLength(1);
    expect(markup.match(/data-node-id="project:local:/g)).toHaveLength(1);
    expect(markup.match(/class="chat-thread__identity"/g)).toHaveLength(3);
    expect(markup).toContain("終端正在處理");
    expect(markup).toContain("尚未開啟的紀錄");
    expect(markup).toContain("獨立對話");
    expect(markup).toContain("磁碟暫時忙碌");
    expect(markup).not.toContain("載入較舊的對話");
    expect(markup).not.toContain("chat-native-project");
    expect(markup).toContain('class="chat-folder__count">3</span>');
  });

  it.each([
    { hasMore: false, busy: false, error: null, empty: false, visible: false },
    { hasMore: true, busy: false, error: null, empty: false, visible: true },
    { hasMore: true, busy: true, error: null, empty: false, visible: false },
    { hasMore: true, busy: false, error: "Synthetic read failure", empty: false, visible: false },
    { hasMore: true, busy: false, error: null, empty: true, visible: false },
  ])("shows native list pagination only for a successful nonempty page with more entries: %j", ({ empty, visible, ...state }) => {
    const history = { ...state, entries: empty ? [] : [{ definitionId: "codex", profileId: null,
      nativeSessionId: "synthetic-pagination", title: "Synthetic history", workingDirectory: "/synthetic", resumable: true, updatedAt: 1 }],
      profiles: [], profileKey: "[]" } as unknown as NativeHistory;
    const markup = renderToStaticMarkup(<NativeHistoryContext.Provider value={history}><I18nProvider locale="zh-TW">
      <ChatView agents={fakeAgentApi()} chat={fakeChatApi()} automations={fakeAutomationsApi()} onOpenSession={() => {}} />
    </I18nProvider></NativeHistoryContext.Provider>);
    expect(markup.includes("載入較舊的對話")).toBe(visible);
  });

  it("shows native read diagnostics and retry instead of a blank conversation", () => {
    const thread = fakeThread({ nativeSessionId: "synthetic", nativeHistorySource: true });
    const error = `native.read:${JSON.stringify({ cli: "Claude Code", file: "synthetic.jsonl", reason: "permission" })}`;
    const html = render(fakeChatApi({ threads: [thread], activeThreadId: thread.id,
      nativeRead: { threadId: thread.id, ready: false, loading: false, error, refresh: () => {} } }));
    expect(html).toContain("Claude Code · synthetic.jsonl");
    expect(html).toContain("沒有讀取紀錄的權限");
    expect(html).toContain("重新讀取");
    expect(html).toContain('role="alert"');
  });

  it("shows native history progress inside the opened thread instead of a new-chat welcome", () => {
    const thread = fakeThread({ nativeSessionId: "native", nativeHistorySource: true });
    const html = render(fakeChatApi({ threads: [thread], activeThreadId: thread.id,
      nativeRead: { threadId: thread.id, ready: false, loading: true, error: null, refresh: () => {} } }));
    expect(html).toContain('role="progressbar"');
    expect(html).toContain("已等待 0 秒");
    expect(html).not.toContain('class="chat-welcome"');
    const unrelated = render(fakeChatApi({ threads: [thread], activeThreadId: thread.id, historyReady: false,
      nativeRead: { threadId: "other", ready: false, loading: true, error: null, refresh: () => {} } }));
    expect(unrelated).toContain('role="progressbar"');
    expect(unrelated).toContain("正在讀取對話紀錄");
    expect(unrelated).not.toContain("Read the conversation history before sending");
  });

  it("blocks sending and shows progress when native history is not ready yet", () => {
    const thread = fakeThread({ nativeSessionId: "native", nativeHistorySource: true });
    const html = render(fakeChatApi({ threads: [thread], activeThreadId: thread.id, nativeRead: null, historyReady: false }));
    expect(html).toContain("正在讀取對話紀錄");
    expect(html).toContain('role="progressbar"');
    expect(html).not.toContain("Read the conversation history before sending");
    expect(html).not.toContain('class="chat-welcome"');
  });

  it("shows a translated send-gate failure with the read reason and retry", () => {
    const thread = fakeThread({ nativeSessionId: "native", nativeHistorySource: true });
    const error = `native.read:${JSON.stringify({ cli: "Codex", file: "rollout.jsonl", reason: "permission" })}`;
    const html = render(fakeChatApi({ threads: [thread], activeThreadId: thread.id, historyReady: false,
      nativeRead: { threadId: thread.id, ready: false, loading: false, error, refresh: () => {} } }));
    expect(html).toContain("對話紀錄讀取失敗，既有內容與未送出的草稿仍保留。");
    expect(html).toContain("沒有讀取紀錄的權限");
    expect(html).toContain("重新讀取");
    expect(html).not.toContain("Read the conversation history before sending");
  });

  it("keeps the history read error and retry in the thread", () => {
    const thread = fakeThread({ nativeSessionId: "native", nativeHistorySource: true });
    const html = render(fakeChatApi({ threads: [thread], activeThreadId: thread.id,
      nativeRead: { threadId: thread.id, ready: false, loading: false, error: "disk busy", refresh: () => {} } }));
    expect(html).toContain("disk busy");
    expect(html).toContain("重新讀取");
    expect(html).not.toContain('class="chat-welcome"');
  });

  it("only shows loading in the pane whose native history is still pending", () => {
    const main = fakeThread({ id: "main", nativeSessionId: "main-native", nativeHistorySource: true });
    const side = fakeThread({ id: "side", nativeSessionId: "side-native", nativeHistorySource: true });
    for (const pending of [main, side]) {
      const chat = fakeChatApi({ threads: [main, side], activeThreadId: main.id, historyReady: pending !== main,
        isThreadHistoryReady: thread => thread.id !== pending.id });
      for (const thread of [main, side]) {
        const html = renderToStaticMarkup(<I18nProvider locale="zh-TW"><ThreadPane thread={thread} chat={chat}
          installed={["codex"]} definitions={[fakeDefinition()]} cliLabel={() => "Codex"} tag="" accountProfiles={[]} theme="dark" />
        </I18nProvider>);
        expect(html.includes('role="progressbar"')).toBe(thread === pending);
        expect(html.includes('class="chat-welcome"')).toBe(thread !== pending);
      }
    }
  });

  it("omits sent image filename chips and keeps ordinary attachment names", () => {
    const thread = fakeThread({ items: [{ type: "user", id: "sent", at: 1, text: "See attachments", attachments: [
      { isImage: true, path: "/work/shot.png", name: "shot.png" }, { isImage: false, path: "/work/notes.txt", name: "notes.txt" },
    ] }] });
    const html = render(fakeChatApi({ threads: [thread], activeThreadId: thread.id }));
    expect(html).not.toContain('shot.png');
    expect(html).toContain('notes.txt');
    expect(html).not.toContain('aria-label="查看圖片：notes.txt"');
  });
  it.each(["gpt-5.6-sol", ""])("keeps the sidebar and composer aligned for model '%s'", model => {
    const thread = fakeThread({ workingDirectory: "D:/project/LatticeTerm", model, reportedModel: "gpt-5.2-sol", provider: "cliproxyapi" });
    const markup = render(fakeChatApi({ threads: [thread], activeThreadId: thread.id }));
    const expected = model || "gpt-5.2-sol";
    expect(markup).toContain(`模型: ${expected}`);
    expect(markup).toContain(`title="${expected}"`);
    if (model) expect(markup).not.toContain("gpt-5.2-sol");
  });

  it("uses the shared composer with a short model label and actual access", () => {
    const thread = fakeThread({ workingDirectory: "D:/project/LatticeTerm", model: "gpt-5.6-sol", permission: "readOnly" });
    const markup = render(fakeChatApi({ threads: [thread], activeThreadId: thread.id }));
    expect(markup).toContain('class="chat-composer session-composer"');
    expect(markup).toContain('class="session-composer__frame"');
    expect(markup).toContain('<span>LatticeTerm</span>');
    expect(markup).toContain('placeholder="想做什麼都可以"');
    expect(markup).toContain('class="session-composer__model"');
    expect(markup).toContain('class="session-composer__voice"');
    expect(markup).toContain('title="gpt-5.6-sol"');
    expect(markup).not.toContain("從剪貼簿貼上");
    const composer = markup.slice(markup.lastIndexOf('<form'));
    expect(composer).toContain("唯讀");
    expect(composer).toContain('aria-label="權限：唯讀"');
  });

  it("shows removal progress and locks settings only for the affected conversation", () => {
    const thread = fakeThread({ nativeSessionId: "archive-in-flight" });
    const removing = render(fakeChatApi({ threads: [thread], activeThreadId: thread.id, pendingRemovals: new Set([thread.id]) }));
    const unrelated = render(fakeChatApi({ threads: [thread], activeThreadId: thread.id, pendingRemovals: new Set(["other"]) }));
    expect(removing).toContain("正在封存或移除對話…");
    expect(removing).toMatch(/class="session-composer__model" disabled=""/);
    expect(unrelated).not.toContain("正在封存或移除對話…");
    expect(unrelated).not.toMatch(/class="session-composer__model" disabled=""/);
  });

  it("locks the composer model while a turn is running", () => {
    const thread = fakeThread({ runningTurnId: "turn-1", model: "gpt-5.6-sol" });
    const markup = render(fakeChatApi({ threads: [thread], activeThreadId: thread.id }));
    expect(markup).toMatch(/class="session-composer__model" disabled=""/);
    expect(markup).toContain("停止");
  });
  it("offers the terminal for a conversation and shows the terminal while it holds it", () => {
    const thread = fakeThread({ nativeSessionId: "thread-1", workingDirectory: "/work/project" });
    const chat = fakeChatApi({ threads: [thread], activeThreadId: thread.id });
    expect(render(chat)).toContain("在終端機繼續");

    const running = fakeAgentApi({
      sessions: [fakeSession({ sessionId: "terminal", definitionId: "codex", capturedSessionId: "thread-1",
        groupLabel: "Terminal conversation" })],
    });
    const markup = render(chat, running);
    expect(markup).not.toContain("與工作階段頁共用同一個助理");
    expect(markup).not.toContain("在終端機繼續");
  });

  it("renders an existing workspace session in Chat without creating another conversation", () => {
    const agents = fakeAgentApi({ sessions: [fakeSession({ sessionId: "shared", groupLabel: "Shared project" })] });
    const chat = fakeChatApi();
    const markup = renderToStaticMarkup(
      <I18nProvider locale="zh-TW">
        <ChatView agents={agents} chat={chat} automations={fakeAutomationsApi()}
          workspaceSessionId="shared" onSelectWorkspaceSession={() => {}}
          onOpenSession={() => {}} />
      </I18nProvider>,
    );
    expect(markup).toContain("Shared project");
    expect(markup).not.toContain("與工作階段頁共用同一個助理");
    expect(markup).toContain("傳送訊息到這個工作階段");
    expect(markup).toContain('aria-current="true"');
    expect(agents.launch).not.toHaveBeenCalled();
    expect(chat.importNativeConversation).not.toHaveBeenCalled();
  });
  it("shows whether a shared session is replying or waiting in the conversation", () => {
    const view = (state: "working" | "needsAttention" | "idle", queuedPrompts = 0) => renderToStaticMarkup(
      <I18nProvider locale="zh-TW">
        <ChatView agents={fakeAgentApi({ sessions: [fakeSession({ sessionId: "shared", state, queuedPrompts, stateSource: "integration" })] })}
          chat={fakeChatApi()} automations={fakeAutomationsApi()}
          workspaceSessionId="shared" onSelectWorkspaceSession={() => {}} onOpenSession={() => {}} />
      </I18nProvider>,
    );
    expect(view("working")).toContain("正在處理…");
    expect(view("working", 2)).toContain("還有 2 則訊息排隊");
    expect(view("needsAttention")).toContain("助理可能在等你確認或輸入");
    const idle = view("idle");
    expect(idle).toContain("閒置中");
    expect(idle).not.toContain("chat-activity-mark is-working");
  });

  it("lists every CLI conversation directly, without a separate history panel", () => {
    const entry = (nativeSessionId: string, title: string, definitionId: LocalConversation["definitionId"] = "codex"): LocalConversation => ({
      definitionId, profileId: null, nativeSessionId, title, workingDirectory: "/work/app", resumable: true, updatedAt: 1,
    });
    const history = {
      entries: [entry("one", "Codex Desktop 對話"), entry("two", "已開啟過的對話"), entry("three", "Gemini 對話", "gemini"),
        { ...entry("four", "已封存的對話"), archived: true }],
      profiles: [], profileKey: "[]", hasMore: false, busy: false, error: null,
    } as unknown as NativeHistory;
    const opened = fakeThread({ title: "已開啟過的對話", nativeSessionId: "two", accountProfileId: null });
    const markup = renderToStaticMarkup(
      <NativeHistoryContext.Provider value={history}>
        <I18nProvider locale="zh-TW">
          <ChatView agents={fakeAgentApi()} chat={fakeChatApi({ threads: [opened] })}
            automations={fakeAutomationsApi()} onOpenSession={() => {}} />
        </I18nProvider>
      </NativeHistoryContext.Provider>,
    );
    expect(markup).toContain("Codex Desktop 對話");
    expect(markup).toContain("Gemini 對話");
    expect(markup.match(/已開啟過的對話/g)?.length).toBeGreaterThanOrEqual(1);
    expect(markup).not.toContain("chat-native-rows__error");
    expect(markup).not.toContain("已封存的對話");
    expect(markup).not.toContain("外部對話");
    expect(markup).not.toContain("原生對話");
    const rows = markup.slice(markup.indexOf("chat-native-rows"));
    expect(rows).not.toContain("已開啟過的對話");
  });
  it("does not offer approval for an unsupported MCP form", () => {
    const thread = fakeThread({ items: [{
      id: "form", type: "approval", requestId: "request", name: "unsupported_input",
      summary: "Account details", input: "{}", decision: "pending",
    }] });
    const markup = render(fakeChatApi({ threads: [thread], activeThreadId: thread.id }));
    expect(markup).toContain("目前還不支援這種提問格式");
    expect(markup).toContain("拒絕");
    expect(markup).not.toContain(">允許</button>");
  });
  it("offers general chat without a folder prerequisite", () => {
    const thread = fakeThread({ workingDirectory: "" });
    const markup = render(fakeChatApi({ threads: [thread], activeThreadId: thread.id }));
    expect(markup).toContain("一般對話");
    expect(markup).toContain("選擇專案資料夾");
    expect(markup).toContain('placeholder="想做什麼都可以"');
    expect(markup).not.toContain("先在上方選一個工作目錄");
  });
  let restoreStorage: (() => void) | null = null;
  afterEach(() => {
    restoreStorage?.();
    restoreStorage = null;
  });

  it("explains the empty state and offers a new conversation", () => {
    const markup = render();
    expect(markup).toContain("還沒有對話");
    expect(markup).toContain("新對話");
    expect(markup).not.toContain(">Herdr</button>");
    expect(markup).not.toContain("交接摘要到新助理");
  });

  it("names the default account when it is the only one", () => {
    const thread = fakeThread();
    const markup = render(fakeChatApi({ threads: [thread], activeThreadId: thread.id }));

    expect(markup).not.toContain("使用帳號");
    expect(markup).not.toContain("me@example.com · OpenAI Codex · 預設");
    expect(markup).toContain('class="session-composer__model"');
    expect(markup).toContain("每次詢問");
    expect(markup).toContain("跟 OpenAI Codex 開始對話");
    const visibleText = markup.replace(/<[^>]+>/g, " ");
    expect(visibleText).toContain("Codex CLI");
    expect(visibleText).not.toContain("供應商:");
    expect(markup).toContain("供應商: 由 Codex CLI 管理");
  });

  it("shows the proxy model field even when native Codex is signed out", () => {
    const thread = fakeThread({ provider: "cliproxyapi", model: "proxy-model" });
    const definition = fakeDefinition();
    const markup = render(fakeChatApi({ threads: [thread], activeThreadId: thread.id }), fakeAgentApi({
      catalog: [{ ...definition, account: { ...definition.account, state: "signedOut" } }],
    }));
    expect(markup).not.toContain("CLIProxyAPI 模型 ID");
    expect(markup).toContain('class="session-composer__model"');
    expect(markup).toContain("proxy-model");
    expect(markup).not.toContain('chat-settings__warning');
  });

  it.each([{ catalog: [] }, { catalog: [fakeDefinition({ installed: false, installedPath: null })] }])("allows direct API chat without an installed CLI: $catalog", ({ catalog }) => {
    restoreStorage = installFakeStorage({ [CLI_PROXY_SETTINGS_KEY]: JSON.stringify({ proxies: [
      { id: "default", label: "工作代理", baseUrl: "http://localhost:8317" },
    ] }) });
    const agents = fakeAgentApi({ catalog });
    const empty = render(fakeChatApi(), agents);
    expect(empty).toContain("新對話");
    const thread = fakeThread({ provider: "cliproxyapi", proxyId: "default", model: "proxy-model", nativeSessionId: null });
    const markup = render(fakeChatApi({ threads: [thread], activeThreadId: thread.id }), agents);
    expect(markup).toContain('class="session-composer__model"');
    expect(markup).toContain("proxy-model");
    expect(markup).toContain('placeholder="想做什麼都可以"');
    expect(markup).not.toContain('chat-settings__warning');
    const composer = markup.match(/<textarea[^>]*placeholder="想做什麼都可以"[^>]*>/)?.[0];
    expect(composer).toBeDefined();
    expect(composer).not.toContain("disabled");
  });

  it("always exposes delete from the conversation row", () => {
    const thread = fakeThread({ title: "可以刪除的對話" });
    const markup = render(
      fakeChatApi({
        threads: [thread],
        activeThreadId: thread.id,
        layout: reconcileChatLayout(emptySessionSidebarLayout, [thread]),
      }),
    );

    expect(markup).toContain('aria-label="刪除對話：可以刪除的對話"');
  });

  it("puts live sessions and conversations in the same sidebar tree", () => {
    const agents = fakeAgentApi({
      catalog: [fakeDefinition()],
      sessions: [
        fakeSession({
          label: "OpenAI Codex",
          workingDirectory: "D:\\project\\LatticeTerm",
          model: "gpt-5.6-sol",
        }),
      ],
    });
    const thread = fakeThread({ title: "改版討論", workingDirectory: "D:/project/LatticeTerm", model: "chat-model" });
    const markup = render(fakeChatApi({ threads: [thread], activeThreadId: thread.id }), agents);

    // One tree, one folder column: only the row markup tells the kinds apart.
    expect(markup.match(/class="chat-tree"/g)).toHaveLength(1);
    expect(markup).toContain("LatticeTerm");
    expect(markup).toContain("OpenAI Codex");
    expect(markup).toContain("gpt-5.6-sol");
    expect(markup).toContain("chat-session");
    expect(markup).toContain("改版討論");
    expect(markup.match(/class="chat-thread__identity"/g)).toHaveLength(2);
    expect(markup).toContain('class="chat-thread chat-session');
    expect(markup).toContain('Codex CLI · 模型: gpt-5.6-sol · 專案: LatticeTerm');
    expect(markup).toContain('Codex CLI · 模型: chat-model · 專案: LatticeTerm');
  });

  it("shows one sidebar row when a terminal holds the same native conversation", () => {
    const thread = fakeThread({ nativeSessionId: "native-same", title: "同一段對話" });
    const agents = fakeAgentApi({ catalog: [fakeDefinition()], sessions: [fakeSession({
      label: "OpenAI Codex", capturedSessionId: "native-same", stateSource: "integration",
    })] });
    const markup = render(fakeChatApi({ threads: [thread], activeThreadId: thread.id }), agents);
    expect(markup.match(/class="chat-thread__identity"/g)).toHaveLength(1);
    expect(markup).not.toContain('class="chat-thread__title">同一段對話</span>');
  });

  it("lists a named account with its login state in the thread settings", () => {
    restoreStorage = installFakeStorage({
      [CHAT_ACCOUNT_PROFILES_KEY]: JSON.stringify([
        { id: "work", definitionId: "codex", name: "公司帳號", configDirectory: "/p/work" },
      ]),
    });
    const thread = fakeThread({ accountProfileId: "work" });
    const markup = render(fakeChatApi({ threads: [thread], activeThreadId: thread.id }));

    expect(markup).toContain("帳號: 公司帳號");
    expect(markup).not.toContain('class="account-model-field"');
    expect(markup).not.toContain("使用帳號");
  });

  it("keeps a removed account visibly missing instead of selecting the default", () => {
    const thread = fakeThread({ accountProfileId: "removed" });
    const markup = render(fakeChatApi({ threads: [thread], activeThreadId: thread.id }));
    expect(markup).toContain("原帳號已移除，請重新選擇模型");
    expect(markup).toContain('role="status">原帳號已移除，請重新選擇模型');
  });
});

it("keeps one advanced settings trigger, composer metadata and sidebar management", () => {
  const thread = fakeThread({ title: "設定入口檢查", model: "synthetic-model" });
  const markup = render(fakeChatApi({ threads: [thread], activeThreadId: thread.id }));
  const header = markup.match(/<header class="chat-header">[\s\S]*?<\/header>/)![0];
  expect(header.match(/aria-controls="chat-settings-t1"/g)).toHaveLength(1);
  expect(header).not.toContain("synthetic-model");
  expect(header).not.toContain('title="/work"');
  expect(header).not.toContain('aria-label="刪除對話"');
  expect(header).not.toContain('aria-label="封存"');
  expect(markup).toContain('aria-label="刪除對話：設定入口檢查"');
  expect(markup).toContain('aria-label="封存：設定入口檢查"');
  expect(markup).toContain('class="session-composer__model"');
  expect(markup).toContain('aria-label="權限：');
});


describe("Codex conversation writer conflicts", () => {
  it.each([
    "This conversation is open in another Codex app, such as Codex Desktop. Close it there, then send again.",
    "thread has an active writer",
    "thread has a live local writer",
    "Active writer; authentication check returned 401",
  ])("explains a locked conversation in Traditional Chinese: %s", error => {
    const thread = fakeThread({ items: [{ type: "turnEnd", id: "locked-turn", usage: null, costUsd: null, durationMs: null, error }] });
    const html = render(fakeChatApi({ threads: [thread], activeThreadId: thread.id }));
    expect(html).toContain("這段對話正在其他 Codex 應用程式中使用");
    expect(html).toContain("同一時間只允許一個應用程式寫入同一段對話");
    expect(html).toContain("即使切到別的對話也可能持續占用");
    expect(html).toContain("請重新開啟 Codex Desktop");
    expect(html).toContain("請先結束該工作階段");
    expect(html).toContain(error);
    expect(html).not.toContain("助理需要重新登入");
  });
  it.each([
    ["login expired", "助理需要重新登入"],
    ["synthetic transport failure", "這一輪沒有完成"],
  ])("preserves other errors: %s", (error, title) => {
    const thread = fakeThread({ items: [{ type: "turnEnd", id: "other-turn", usage: null, costUsd: null, durationMs: null, error }] });
    const html = render(fakeChatApi({ threads: [thread], activeThreadId: thread.id }));
    expect(html).toContain(title);
    expect(html).not.toContain("這段對話正在其他 Codex 應用程式中使用");
  });
});


it.each(["en", "zh-CN"] as const)("renders writer-lock guidance from the %s catalogue", async locale => {
  const messages = await loadCatalogue(locale);
  const thread = fakeThread({ items: [{ type: "turnEnd", id: "locked-turn", usage: null, costUsd: null, durationMs: null, error: "thread has a live local writer" }] });
  const html = renderToStaticMarkup(<I18nProvider locale={locale}><ChatView
    chat={fakeChatApi({ threads: [thread], activeThreadId: thread.id })} agents={fakeAgentApi()}
    automations={fakeAutomationsApi()} onOpenSession={() => {}} />
  </I18nProvider>);
  expect(html).toContain(messages["chat.turn.openElsewhere"]);
  expect(html).toContain(messages["chat.turn.openElsewhere.body"]);
  expect(html).toContain("thread has a live local writer");
});
