/**
 * Static renders of the session chat composer: the project and machine
 * strip, the access indicator, the model label, the attach menu, dictation
 * and the voice conversation button that stands in for send while empty.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { fakeAgentApi, fakeSession } from "../../app/testFixtures/agentApis";
import { recordSessionSubmission, reconcileSessionSubmissions } from "../../app/sessionSubmittedPrompts";
import { I18nProvider } from "../../i18n";
import { SessionConversationPane } from "./SessionConversationPane";

function render(overrides: Parameters<typeof fakeSession>[0] = {}) {
  return renderToStaticMarkup(
    <I18nProvider locale="zh-TW">
      <SessionConversationPane session={fakeSession(overrides)} agents={fakeAgentApi()} onOpenTerminal={() => {}} onSessionReplaced={() => {}} />
    </I18nProvider>,
  );
}

describe("SessionConversationPane composer", () => {
  it("offers a receipt-only dismissal for an accepted message", () => {
    const sessionId = "render-pending-receipt";
    recordSessionSubmission(sessionId, "測試訊息", []);
    try {
      const html = render({ sessionId });
      expect(html).toContain("已受理，等待原生對話紀錄更新");
      expect(html).toContain('aria-label="隱藏提示，不取消訊息"');
    } finally {
      reconcileSessionSubmissions(sessionId, [{ role: "user", text: "測試訊息" }]);
    }
  });

  it.each(["qwen", "copilot", "grok", "kimi", "opencode"])("recognizes %s journal reading without claiming resume support", definitionId => {
    const html=render({definitionId,capturedSessionId:"synthetic-native"});
    expect(html).not.toContain("此助理尚未支援顯示對話紀錄");
    expect(html).toContain("完整紀錄／載入更早內容");
  });

  it("shows a custom display name without replacing the actual model or CLI metadata", () => {
    const html = renderToStaticMarkup(<I18nProvider locale="zh-TW"><SessionConversationPane
      session={fakeSession({ label: "Codex", model: "gpt-6-mini" })} displayName="每日工作摘要" accountLabel="測試帳號"
      agents={fakeAgentApi()} onOpenTerminal={() => {}} onSessionReplaced={() => {}} /></I18nProvider>);
    expect(html).toContain('<h2 title="每日工作摘要" aria-label="每日工作摘要">每日工作摘要</h2>');
    expect(html).toContain("gpt-6-mini");
    expect(html).toContain('class="chat-chip">測試帳號</span>');
    expect(html).toContain("OpenAI Codex");
  });
  it("uses a custom group name as the title and retains the CLI as secondary metadata", () => {
    const html = render({ definitionId: "codex", label: "OpenAI Codex", groupLabel: "Claude Code",
      workingDirectory: "D:/project/LatticeTerm", model: "gpt-6.1-sol" });
    expect(html).toContain('<h2 title="Claude Code" aria-label="Claude Code">Claude Code</h2>');
    expect(html).not.toContain('<h2 title="OpenAI Codex" aria-label="OpenAI Codex">OpenAI Codex</h2>');
    expect(html).toContain('class="chat-header__identity"');
    expect(html).not.toContain('class="chat-avatar"');
    expect(html).not.toContain('OpenAI Codex · gpt-6.1-sol');
    expect(html).toContain('class="session-composer__model-label">gpt-6.1-sol');
    expect(html).not.toContain("群組 ·");
    expect(html).not.toContain("與工作階段頁共用同一個助理");
    expect(html).toContain('aria-label="終端機"');
    expect(html).not.toContain('session-chat__title');
  });

  it("keeps a real Claude session labeled as Claude", () => {
    const html = render({ definitionId: "claude", label: "Claude Code", groupLabel: "Project" });
    expect(html).toContain('<h2 title="Project" aria-label="Project">Project</h2>');
    expect(html).toContain('class="chat-chip">Claude Code</span>');
    expect(html).not.toContain('OpenAI Codex');
  });

  it("lets the backend check initial readiness and offers the terminal for pending user input", () => {
    expect(render({ state: "idle", stateSource: "integration" })).not.toContain("開啟這個工作階段的終端機");
    expect(render({ state: "idle", stateSource: "heuristic" })).not.toContain("開啟這個工作階段的終端機");
    expect(render({ state: "needsAttention" })).not.toContain("開啟這個工作階段的終端機");
    expect(render({ state: "needsAttention" }).match(/aria-label="終端機"/g)).toHaveLength(1);
  });

  it("does not label a restored heuristic completion as ready to receive messages", () => {
    const html = render({ state: "done", stateSource: "heuristic", restoreExistingSession: true });
    expect(html).toContain("尚未確認就緒");
    expect(html).not.toContain("先從終端機送出訊息");
    expect(html).not.toContain("任務完成");
    expect(html).not.toMatch(/session-composer__model" disabled=""/);
    expect(html).not.toMatch(/<textarea[^>]*disabled/);
    expect(render({ state: "done", stateSource: "integration" })).not.toContain("這裡的草稿會保留");
  });

  it("shows the project folder, this computer and the session model", () => {
    const html = render({ workingDirectory: "D:\\project\\LatticeTerm", model: "claude-opus-4-5" });
    expect(html).toContain('title="D:\\project\\LatticeTerm"');
    expect(html).toContain("<span>LatticeTerm</span>");
    expect(html).toContain("這台電腦");
    expect(html).toContain('placeholder="想做什麼都可以"');
    expect(html).toContain("claude-opus-4-5");
    expect(html).toContain('aria-label="新增檔案和更多內容"');
    expect(html).toMatch(/class="session-composer__icon" disabled=""[^>]*aria-label="這個平台沒有可用的語音辨識，暫時無法聽寫"/);
    expect(html).toMatch(/class="session-composer__voice" disabled=""/);
    expect(html).not.toContain('class="chat-send"');
  });

  it("marks an unsandboxed session as full file access", () => {
    const html = render({ sandboxed: false });
    expect(html).toContain('class="session-composer__access"');
    expect(html).toContain("完整檔案存取");
    expect(html).toContain("Claude Code 或 Codex 要求權限時可以直接在這裡允許或拒絕；其他互動請開啟終端機處理。");
  });

  it("marks a sandboxed session and labels an unspecified model as default", () => {
    const html = render({ sandboxed: true, model: null, label: "Claude Code" });
    expect(html).toContain('class="session-composer__access is-sandboxed"');
    expect(html).toContain("沙箱保護");
    expect(html).toContain('class="session-composer__model-label">預設</span>');
  });
});

it.each(["working", "needsAttention", "idle"] as const)("uses one terminal action and keeps context in the composer while %s", state => {
  const markup = render({ state, workingDirectory: "/synthetic/project", model: "synthetic-model" });
  const header = markup.match(/<header class="chat-header">[\s\S]*?<\/header>/)![0];
  expect(header).toContain("synthetic-model");
  expect(header).not.toContain("/synthetic/project");
  expect(header).not.toContain("完整檔案存取");
  expect(markup.match(/aria-label="終端機"/g)).toHaveLength(1);
  expect(markup.match(/title="\/synthetic\/project"/g)).toHaveLength(1);
  expect(markup.match(/session-composer__model-label">synthetic-model/g)).toHaveLength(1);
  if (state !== "idle") expect(header).not.toContain('session-chat__state');
});
