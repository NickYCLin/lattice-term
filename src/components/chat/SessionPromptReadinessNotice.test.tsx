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

it("offers the terminal when native input still needs review", () => {
  const html = render({ ready: false, blockers: ["terminal_input_not_empty"], basis: "unconfirmed", unconfirmedMs: null });
  expect(html).toContain("終端輸入欄不是空的");
  expect(html.match(/<button/g)).toHaveLength(2);
  expect(html).not.toContain("terminal_input_not_empty");
});
