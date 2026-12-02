import { describe, expect, it } from "vitest";
import { dismissSessionSubmission, recordSessionSubmission, reconcileSessionSubmissions, replaceSessionSubmission, sessionSubmittedPrompts, sessionSubmissionsNotQueued } from "./sessionSubmittedPrompts";

const user = (text: string) => ({ role: "user" as const, text });
const queueSnapshot = (session: string, waiting: string[] = []) => ({
  checked: new Set(sessionSubmittedPrompts(session).map(prompt => prompt.id)), waiting: new Set(waiting),
});

describe("session submission receipts", () => {
  it("keeps complete text and attachment notes until the selected transcript records them", () => {
    const text = '第一行\n第二行 [LatticeTerm attachments: screenshot.png]';
    recordSessionSubmission("receipt-full", text, []);
    expect(sessionSubmittedPrompts("receipt-full")[0].text).toBe(text);
    reconcileSessionSubmissions("other-session", [user(text)]);
    expect(sessionSubmittedPrompts("receipt-full")).toHaveLength(1);
    reconcileSessionSubmissions("receipt-full", [user(text)]);
    expect(sessionSubmittedPrompts("receipt-full")).toEqual([]);
  });

  it("does not mistake an older identical message for the new submission", () => {
    recordSessionSubmission("receipt-repeat", "same", [user("same")]);
    recordSessionSubmission("receipt-repeat", "same", [user("same")]);
    reconcileSessionSubmissions("receipt-repeat", [user("same"), user("same")]);
    expect(sessionSubmittedPrompts("receipt-repeat")).toHaveLength(1);
    reconcileSessionSubmissions("receipt-repeat", [user("same"), user("same"), user("same")]);
    expect(sessionSubmittedPrompts("receipt-repeat")).toEqual([]);
  });

  it("matches new native records even when older identical messages leave the bounded snapshot", () => {
    const recorded = (nativeMessageId: string) => ({ ...user("same"), nativeMessageId });
    const original = [recorded("older"), recorded("retained")];
    recordSessionSubmission("receipt-window", "same", original);
    recordSessionSubmission("receipt-window", "same", original);
    reconcileSessionSubmissions("receipt-window", [recorded("retained"), recorded("first")]);
    expect(sessionSubmittedPrompts("receipt-window")).toHaveLength(1);
    reconcileSessionSubmissions("receipt-window", [recorded("first")]);
    expect(sessionSubmittedPrompts("receipt-window")).toHaveLength(1);
    reconcileSessionSubmissions("receipt-window", [recorded("second")]);
    expect(sessionSubmittedPrompts("receipt-window")).toEqual([]);
  });

  it("matches the transcript's trimmed and redacted text without changing the sent text", () => {
    const text = "  測試值 token=fixture-only\r\n請檢查  ";
    recordSessionSubmission("receipt-normalized", text, []);
    expect(sessionSubmittedPrompts("receipt-normalized")[0].text).toBe(text);
    reconcileSessionSubmissions("receipt-normalized", [user("測試值 [REDACTED]\n請檢查")]);
    expect(sessionSubmittedPrompts("receipt-normalized")).toEqual([]);
  });

  it("only hides the queued copies, not an identical message already dispatched", () => {
    recordSessionSubmission("receipt-dispatch", "same", []);
    recordSessionSubmission("receipt-dispatch", "same", [], "queued-copy");
    const pending = sessionSubmittedPrompts("receipt-dispatch");
    expect(sessionSubmissionsNotQueued(pending, [{ id: "queued-copy" }])).toEqual([pending[0]]);
    expect(sessionSubmissionsNotQueued(pending, [{ id: "external-copy" }])).toEqual(pending);
    const messages = [user("same"), user("same")];
    reconcileSessionSubmissions("receipt-dispatch", messages);
    reconcileSessionSubmissions("receipt-dispatch", messages, queueSnapshot("receipt-dispatch"));
  });

  it("hides a receipt without losing its place in reconciliation for identical messages", () => {
    const session = "receipt-dismiss";
    recordSessionSubmission(session, "same", []);
    recordSessionSubmission(session, "same", []);
    const [first, second] = sessionSubmittedPrompts(session);
    dismissSessionSubmission(session, first.id);
    expect(sessionSubmissionsNotQueued(sessionSubmittedPrompts(session), [])).toEqual([second]);
    reconcileSessionSubmissions(session, [{ ...user("same"), nativeMessageId: "first" }]);
    expect(sessionSubmittedPrompts(session).map(prompt => prompt.id)).toEqual([second.id]);
    reconcileSessionSubmissions(session, [{ ...user("same"), nativeMessageId: "second" }]);
    expect(sessionSubmittedPrompts(session)).toEqual([]);
  });

  it("reconciles an edit against the new text without matching its older history", () => {
    recordSessionSubmission("receipt-edit", "old", [user("new")], "edited-copy");
    replaceSessionSubmission("receipt-edit", "edited-copy", "new");
    reconcileSessionSubmissions("receipt-edit", [user("new")], queueSnapshot("receipt-edit"));
    expect(sessionSubmittedPrompts("receipt-edit")).toHaveLength(1);
    replaceSessionSubmission("receipt-edit", "edited-copy", null);
    expect(sessionSubmittedPrompts("receipt-edit")).toEqual([]);
  });

  it("edits and cancels only the selected queue entry among identical submissions", () => {
    const session = "receipt-identical-edit";
    recordSessionSubmission(session, "same", []);
    recordSessionSubmission(session, "same", [], "first-queued");
    recordSessionSubmission(session, "same", [], "second-queued");
    replaceSessionSubmission(session, "first-queued", "edited");
    expect(sessionSubmittedPrompts(session).map(prompt => prompt.text)).toEqual(["same", "edited", "same"]);
    replaceSessionSubmission(session, "first-queued", null);
    reconcileSessionSubmissions(session, [user("same")]);
    expect(sessionSubmittedPrompts(session).map(prompt => prompt.queueId)).toEqual([null, "second-queued"]);
    reconcileSessionSubmissions(session, [user("same")], queueSnapshot(session));
    expect(sessionSubmittedPrompts(session).map(prompt => prompt.queueId)).toEqual(["second-queued"]);
    reconcileSessionSubmissions(session, [user("same"), user("same")], queueSnapshot(session));
    expect(sessionSubmittedPrompts(session)).toEqual([]);
  });

  it.each([false, true])("does not spend a still-queued receipt on unrelated same-text history (keyed: %s)", keyed => {
    const session = `receipt-still-queued-${keyed}`;
    const recorded = (id: string) => keyed ? { ...user("same"), nativeMessageId: id } : user("same");
    recordSessionSubmission(session, "same", [], "waiting");
    const external = recorded("external");
    reconcileSessionSubmissions(session, [external]);
    expect(sessionSubmittedPrompts(session)).toHaveLength(1);
    reconcileSessionSubmissions(session, [external], queueSnapshot(session, ["waiting"]));
    expect(sessionSubmittedPrompts(session)).toHaveLength(1);
    reconcileSessionSubmissions(session, [external], queueSnapshot(session));
    expect(sessionSubmittedPrompts(session)).toHaveLength(1);
    reconcileSessionSubmissions(session, [external, recorded("delivered")], queueSnapshot(session));
    expect(sessionSubmittedPrompts(session)).toEqual([]);
  });
});
