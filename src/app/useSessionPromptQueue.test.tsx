import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { installFakeDom } from "./testFixtures/hookDom";
import { fakeAgentApi } from "./testFixtures/agentApis";
import { useSessionPromptQueue } from "./useSessionPromptQueue";
import type { AgentQueuedPrompt } from "./useAgentSessions";

it("ignores an old save conflict after switching during its refresh", async () => {
  const root = createRoot(installFakeDom() as unknown as Element);
  const prompt: AgentQueuedPrompt = { id: "one", text: "original", data: "expected", editable: true };
  let finishOldRefresh!: (prompts: AgentQueuedPrompt[]) => void;
  let firstReads = 0;
  const readQueue = vi.fn().mockImplementation((id: string) => {
    if (id !== "first") return Promise.resolve([]);
    if (++firstReads === 1) return Promise.resolve([prompt]);
    return new Promise(resolve => { finishOldRefresh = resolve; });
  });
  const agents = fakeAgentApi({ readQueue, editQueuedPrompt: vi.fn().mockResolvedValue(false) });
  let api!: ReturnType<typeof useSessionPromptQueue>;
  let saving!: Promise<boolean>;
  function Probe({ id }: { id: string }) { api = useSessionPromptQueue(id, agents); return null; }
  try {
    await act(async () => root.render(<Probe id="first" />));
    await act(async () => { saving = api.save(prompt, "edited"); });
    await act(async () => root.render(<Probe id="second" />));
    expect(api.changeError).toBeNull();
    await act(async () => { finishOldRefresh([]); await saving; });
    expect(api.changeError).toBeNull();
  } finally { await act(async () => root.unmount()); }
});

it("does not read the queue of a closed session", async () => {
  const root = createRoot(installFakeDom() as unknown as Element);
  const agents = fakeAgentApi();
  function Probe() { useSessionPromptQueue("closed", agents, false); return null; }
  try {
    await act(async () => root.render(<Probe />));
    expect(agents.readQueue).not.toHaveBeenCalled();
  } finally { await act(async () => root.unmount()); }
});

it.each(["edited", null])("settles a confirmed queue change without waiting for readback (%s)", async text => {
  const root = createRoot(installFakeDom() as unknown as Element);
  const prompt: AgentQueuedPrompt = { id: "one", text: "original", data: "expected", editable: true };
  let finishRead!: (prompts: AgentQueuedPrompt[]) => void;
  const readQueue = vi.fn().mockResolvedValueOnce([prompt])
    .mockImplementationOnce(() => new Promise(resolve => { finishRead = resolve; }));
  const editQueuedPrompt = vi.fn().mockResolvedValue(true);
  const agents = fakeAgentApi({ readQueue, editQueuedPrompt });
  let api!: ReturnType<typeof useSessionPromptQueue>;
  const done = vi.fn();
  function Probe() { api = useSessionPromptQueue("confirmed-change", agents); return null; }
  try {
    await act(async () => root.render(<Probe />));
    await act(async () => { void api.save(prompt, text).then(done); });
    expect(readQueue).toHaveBeenCalledTimes(2);
    expect(done).toHaveBeenCalledExactlyOnceWith(true);
    expect(api.editing).toBe(false);
    if (text === null) expect(api.prompts).toEqual([]);
    const updated = text === null ? [] : [{ ...prompt, text, data: "updated" }];
    await act(async () => finishRead(updated));
    expect(api.prompts).toEqual(updated);
    expect(agents.enqueue).not.toHaveBeenCalled();
  } finally { await act(async () => root.unmount()); }
});

it("reports backend save failures without resending the prompt", async () => {
  const root = createRoot(installFakeDom() as unknown as Element);
  const prompt: AgentQueuedPrompt = { id: "one", text: "original", data: "expected", editable: true };
  const agents = fakeAgentApi({ readQueue: vi.fn().mockResolvedValue([prompt]),
    editQueuedPrompt: vi.fn().mockRejectedValue(new Error("connection unavailable")) });
  let api!: ReturnType<typeof useSessionPromptQueue>;
  function Probe() { api = useSessionPromptQueue("session", agents); return null; }
  try {
    await act(async () => root.render(<Probe />));
    await act(async () => { await expect(api.save(prompt, "edited")).rejects.toThrow("connection unavailable"); });
    expect(api.changeError).toEqual({ kind: "failed", detail: "connection unavailable" });
    expect(api.prompts).toEqual([prompt]);
    expect(agents.enqueue).not.toHaveBeenCalled();
  } finally { await act(async () => root.unmount()); }
});

it("ignores stale queue reads and refuses to resurrect an already dispatched prompt", async () => {
  vi.useFakeTimers();
  const root = createRoot(installFakeDom() as unknown as Element);
  const prompt: AgentQueuedPrompt = { id: "one", text: "first\nsecond", data: "expected", editable: true };
  let finish!: (prompts: AgentQueuedPrompt[]) => void;
  const readQueue = vi.fn().mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }))
    .mockResolvedValue([prompt]);
  const editQueuedPrompt = vi.fn().mockResolvedValue(false);
  const agents = fakeAgentApi({ readQueue, editQueuedPrompt });
  let api!: ReturnType<typeof useSessionPromptQueue>;
  function Probe({ id }: { id: string }) { api = useSessionPromptQueue(id, agents); return null; }
  try {
    await act(async () => root.render(<Probe id="first" />));
    await act(async () => root.render(<Probe id="second" />));
    await act(async () => finish([{ ...prompt, id: "stale" }]));
    expect(api.prompts).toEqual([prompt]);
    await act(async () => { expect(await api.save(prompt, "edited")).toBe(false); });
    expect(editQueuedPrompt).toHaveBeenCalledExactlyOnceWith("second", prompt, "edited");
    expect(api.changeError).toEqual({ kind: "conflict" });
    expect(agents.enqueue).not.toHaveBeenCalled();
    await act(async () => root.unmount());
    const reads = readQueue.mock.calls.length;
    await act(async () => { await vi.advanceTimersByTimeAsync(5000); });
    expect(readQueue).toHaveBeenCalledTimes(reads);
  } finally { vi.useRealTimers(); vi.clearAllMocks(); }
});

it("does not let a previous session's save invalidate the current session's queue read", async () => {
  const root = createRoot(installFakeDom() as unknown as Element);
  const prompt: AgentQueuedPrompt = { id: "one", text: "original", data: "expected", editable: true };
  let finishSave!: (changed: boolean) => void;
  let finishRead!: (prompts: AgentQueuedPrompt[]) => void;
  const readQueue = vi.fn().mockImplementation((id: string) => id === "first"
    ? Promise.resolve([prompt]) : new Promise(resolve => { finishRead = resolve; }));
  const agents = fakeAgentApi({ readQueue,
    editQueuedPrompt: vi.fn().mockImplementation(() => new Promise(resolve => { finishSave = resolve; })) });
  let api!: ReturnType<typeof useSessionPromptQueue>;
  let saving!: Promise<boolean>;
  function Probe({ id }: { id: string }) { api = useSessionPromptQueue(id, agents); return null; }
  try {
    await act(async () => root.render(<Probe id="first" />));
    await act(async () => { saving = api.save(prompt, "edited"); });
    await act(async () => root.render(<Probe id="second" />));
    await act(async () => { finishSave(true); await saving; });
    await act(async () => finishRead([{ ...prompt, id: "current" }]));
    expect(api.prompts.map(entry => entry.id)).toEqual(["current"]);
    expect(readQueue.mock.calls.map(([id]) => id)).toEqual(["first", "second"]);
  } finally { await act(async () => root.unmount()); }
});

it("allows a different session to save while the previous session is still saving", async () => {
  const root = createRoot(installFakeDom() as unknown as Element);
  const prompt: AgentQueuedPrompt = { id: "one", text: "original", data: "expected", editable: true };
  let finishFirst!: (changed: boolean) => void;
  let finishSecond!: (changed: boolean) => void;
  const editQueuedPrompt = vi.fn().mockImplementation((id: string) => new Promise<boolean>(resolve => {
    if (id === "first") finishFirst = resolve;
    else finishSecond = resolve;
  }));
  const agents = fakeAgentApi({ readQueue: vi.fn().mockResolvedValue([prompt]), editQueuedPrompt });
  let api!: ReturnType<typeof useSessionPromptQueue>;
  let firstSave!: Promise<boolean>;
  let secondSave!: Promise<boolean>;
  function Probe({ id }: { id: string }) { api = useSessionPromptQueue(id, agents); return null; }
  try {
    await act(async () => root.render(<Probe id="first" />));
    await act(async () => { firstSave = api.save(prompt, "first edit"); });
    await act(async () => root.render(<Probe id="second" />));
    expect(api.editing).toBe(false);
    await act(async () => { secondSave = api.save(prompt, null); });
    expect(editQueuedPrompt).toHaveBeenLastCalledWith("second", prompt, null);
    await act(async () => { finishFirst(true); await firstSave; });
    expect(api.editing).toBe(true);
    await act(async () => { finishSecond(true); expect(await secondSave).toBe(true); });
    expect(api.editing).toBe(false);
  } finally { await act(async () => root.unmount()); }
});
