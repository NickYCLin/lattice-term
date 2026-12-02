import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { installFakeDom } from "./testFixtures/hookDom";
import { usePromptReadiness, type PromptReadiness } from "./usePromptReadiness";

const { invoke } = vi.hoisted(() => ({ invoke: vi.fn() }));
vi.mock("@tauri-apps/api/core", () => ({ invoke }));
vi.mock("./nativeRuntime", () => ({ hasDesktopBackend: () => true }));

const ready: PromptReadiness = { ready: true, blockers: [], basis: "completed_native_turn", unconfirmedMs: null };
const blocked: PromptReadiness = { ...ready, ready: false, blockers: ["terminal_input_not_empty"] };

it("does not overlap polling or replace an explicit reconcile with an older response", async () => {
  vi.useFakeTimers();
  const root = createRoot(installFakeDom() as unknown as Element);
  let finishPoll!: (result: PromptReadiness) => void;
  let finishReconcile!: (result: PromptReadiness) => void;
  invoke.mockReset().mockImplementation((command: string) => new Promise(resolve => {
    if (command === "agent_prompt_readiness") finishPoll = resolve;
    else finishReconcile = resolve;
  }));
  let readiness!: ReturnType<typeof usePromptReadiness>;
  function Probe() { readiness = usePromptReadiness("selected", true); return null; }
  try {
    await act(async () => root.render(<Probe />));
    await act(async () => vi.advanceTimersByTimeAsync(15_000));
    expect(invoke).toHaveBeenCalledTimes(1);
    await act(async () => { void readiness.reconcile(); void readiness.reconcile(); });
    expect(invoke).toHaveBeenCalledTimes(2);
    expect(readiness.pending).toBe(true);
    await act(async () => finishReconcile(ready));
    await act(async () => finishPoll(blocked));
    expect(readiness.value).toEqual(ready);
    expect(readiness.pending).toBe(false);
  } finally {
    await act(async () => root.unmount());
    vi.useRealTimers();
  }
});

it("ignores a late response after the selected session changes", async () => {
  const root = createRoot(installFakeDom() as unknown as Element);
  let finishOld!: (result: PromptReadiness) => void;
  invoke.mockReset().mockImplementation((_: string, args: { sessionId: string }) => args.sessionId === "old"
    ? new Promise(resolve => { finishOld = resolve; }) : Promise.resolve(ready));
  let readiness!: ReturnType<typeof usePromptReadiness>;
  function Probe({ sessionId }: { sessionId: string }) { readiness = usePromptReadiness(sessionId, true); return null; }
  try {
    await act(async () => root.render(<Probe sessionId="old" />));
    await act(async () => root.render(<Probe sessionId="new" />));
    expect(readiness.value).toEqual(ready);
    await act(async () => finishOld(blocked));
    expect(readiness.value).toEqual(ready);
  } finally { await act(async () => root.unmount()); }
});
