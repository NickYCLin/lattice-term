import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { I18nProvider } from "../../i18n";
import { SessionPromptReadinessNotice } from "./SessionPromptReadinessNotice";

function render(readiness: Parameters<typeof SessionPromptReadinessNotice>[0]["readiness"]) {
  return renderToStaticMarkup(
    <I18nProvider locale="zh-TW">
      <SessionPromptReadinessNotice readiness={readiness} onOpenTerminal={() => {}} onReconcile={() => {}} />
    </I18nProvider>,
  );
}

it("shows the actionable terminal blocker and folds secondary diagnostics", () => {
  const html = render({
    ready: false,
    blockers: ["control_not_granted", "input_profile_unsupported", "integration_not_reported", "terminal_turn_unconfirmed", "terminal_input_not_empty"],
    basis: "unconfirmed",
    unconfirmedMs: 45_000,
  });
  expect(html).toContain("終端輸入欄不是空的");
  expect(html).toContain("<details><summary>");
  expect(html).not.toContain("MCP");
  expect(html).toContain("終端回合尚未確認結束。");
  expect(html).toContain("重新對帳");
  expect(html).not.toContain("integration_not_reported");
});

it("does not warn when only external MCP access or queue status is reported", () => {
  expect(render({ ready: false, blockers: ["control_not_granted", "input_profile_unsupported", "queued_prompts_pending"],
    basis: "official_integration", unconfirmedMs: null })).toBe("");
});

it("hides the notice once readiness is restored", () => {
  const html = render({ ready: true, blockers: [], basis: "completed_native_turn", unconfirmedMs: null });
  expect(html).toBe("");
});

it("shows terminal blockers without exposing raw or repeated codes", () => {
  const html = render({
    ready: false,
    blockers: ["terminal_dialog_or_work", "terminal_dialog_or_work", "terminal_profile_unsupported", "future_blocker"],
    basis: "unconfirmed",
    unconfirmedMs: null,
  });
  expect(html.match(/終端機可能還在工作或等待輸入/g)).toHaveLength(1);
  expect(html).toContain("無法確認這個助理是否可接收訊息");
  expect(html).toContain("無法確認終端機是否已準備好接收訊息");
  expect(html).not.toMatch(/terminal_dialog_or_work|terminal_profile_unsupported|future_blocker/);
});

it("offers the terminal when native input still needs review", () => {
  const html = render({ ready: false, blockers: ["terminal_input_not_empty"], basis: "unconfirmed", unconfirmedMs: null });
  expect(html).toContain("終端輸入欄不是空的");
  expect(html.match(/<button/g)).toHaveLength(3);
  expect(html).not.toContain("terminal_input_not_empty");
});

it("translates the terminal prompt blocker without repeating it as an error", () => {
  const html = renderToStaticMarkup(<I18nProvider locale="zh-TW">
    <SessionPromptReadinessNotice readiness={{
      ready: false, blockers: ["terminal_prompt_unconfirmed"], basis: "unconfirmed", unconfirmedMs: null,
    }} error="terminal_prompt_unconfirmed" onReconcile={() => {}} />
  </I18nProvider>);
  expect(html).not.toContain("terminal_prompt_unconfirmed");
  expect(html.match(/終端機尚未確認可以接收新訊息/g)).toHaveLength(1);
  expect(html).toContain("關閉");
});
