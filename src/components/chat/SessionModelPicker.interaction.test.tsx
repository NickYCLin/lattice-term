import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { allNodes, installHostDom, props } from "../agents/testFixtures/interactionDom";
import { fakeAgentApi, fakeSession } from "../../app/testFixtures/agentApis";
import { useAgentSessions } from "../../app/useAgentSessions";
import { I18nProvider } from "../../i18n";
import { SessionModelPicker } from "./SessionModelPicker";

const { invoke, listeners } = vi.hoisted(() => ({
  invoke: vi.fn(), listeners: new Map<string, (event: { payload: unknown }) => void>(),
}));
vi.mock("@tauri-apps/api/event", () => ({
  listen: async (name: string, callback: (event: { payload: unknown }) => void) => {
    listeners.set(name, callback);
    return () => listeners.delete(name);
  },
}));
vi.mock("@tauri-apps/api/core", () => ({ invoke }));
vi.mock("../../app/nativeRuntime", () => ({ hasDesktopBackend: () => true }));
vi.mock("../../app/useCliProxyApi", () => ({
  useCliProxySettings: () => ({ proxies: [] }),
  useCliProxyModels: () => ({ state: "idle" }),
}));
afterEach(() => { vi.unstubAllGlobals(); invoke.mockReset(); listeners.clear(); });

it.each(["before", "after"])("renders the CLI model arriving %s the send receipt without changing another session", async timing => {
  const host = installHostDom();
  const root = createRoot(host as unknown as Element);
  const report = () => listeners.get("agent://model")!({ payload: { sessionId: "current", model: "reported" } });
  invoke.mockImplementation(async command => {
    switch (command) {
      case "agent_sessions": return ["current", "other"].map(sessionId =>
        fakeSession({ sessionId, definitionId: "claude", model: "old" }));
      case "agent_catalog":
      case "agent_output_snapshots": return [];
      case "agent_default_working_directory": return "/workspace";
      case "agent_plan_snapshot": return { plans: [], workspaceName: "Workspace", mcpLaunch: false };
      case "agent_mcp_plans_sync": return false;
      case "agent_chat_models": return [{ value: "new", label: "New" }];
      case "agent_enqueue":
        if (timing === "before") report();
        return { depth: 0, queueId: null };
      default: throw new Error(command);
    }
  });
  function Workspace() {
    const agents = useAgentSessions();
    return agents.sessions.map(session => <SessionModelPicker key={session.sessionId} session={session}
      agents={agents} disabled={false} onNotice={vi.fn()} onReplaced={vi.fn()} />);
  }
  const labels = () => allNodes(host).filter(node => props(node)?.className === "session-composer__model-label")
    .map(node => node.textContent);
  try {
    await act(async () => root.render(<I18nProvider locale="zh-TW"><Workspace /></I18nProvider>));
    expect(labels()).toEqual(["old", "old"]);
    await act(async () => props(allNodes(host).find(node => props(node)?.className === "session-composer__model")!).onClick());
    await act(async () => props(allNodes(host).find(node => props(node)?.title === "new")!).onClick());
    expect(invoke).toHaveBeenCalledWith("agent_enqueue", expect.objectContaining({ sessionId: "current" }));
    if (timing === "after") {
      expect(labels()).toEqual(["new", "old"]);
      await act(async () => report());
    }
    expect(labels()).toEqual(["reported", "old"]);
  } finally { await act(async () => root.unmount()); }
});

it("opens the model menu during a running turn and permits switching once the session is ready", async () => {
  const host = installHostDom();
  const root = createRoot(host as unknown as Element);
  const session = fakeSession({ sessionId: "current", model: "old-model", capturedSessionId: "native",
    state: "working", stateSource: "integration", profileConfigPath: "/synthetic/account" });
  const agents = fakeAgentApi({ launch: vi.fn().mockResolvedValue(fakeSession({ sessionId: "replacement", model: "new-model" })) });
  const replaced = vi.fn();
  invoke.mockResolvedValue([{ value: "old-model", label: "Old model" }, { value: "new-model", label: "New model" }]);
  const render = (disabled: boolean) => <I18nProvider locale="zh-TW"><SessionModelPicker
    session={session} agents={agents} disabled={disabled} onNotice={() => {}} onReplaced={replaced} /></I18nProvider>;
  try {
    await act(async () => root.render(render(true)));
    const trigger = allNodes(host).find(node => props(node)?.className === "session-composer__model")!;
    expect(props(trigger).disabled).toBe(false);
    await act(async () => props(trigger).onClick());
    expect(invoke).toHaveBeenCalledWith("agent_chat_models", { definitionId: "codex", profileConfigPath: "/synthetic/account" });
    let choice = allNodes(host).find(node => props(node)?.role === "menuitemradio" && props(node).title === "new-model")!;
    expect(props(choice).disabled).toBe(true);
    expect(host.textContent).toContain("就緒後即可切換");
    expect(agents.disconnect).not.toHaveBeenCalled();
    await act(async () => root.render(render(false)));
    choice = allNodes(host).find(node => props(node)?.role === "menuitemradio" && props(node).title === "new-model")!;
    expect(props(choice).disabled).toBe(false);
    await act(async () => props(choice).onClick());
    expect(agents.setModel).not.toHaveBeenCalled();
    expect(agents.launch).toHaveBeenCalledWith(expect.objectContaining({ arguments: ["--model", "new-model"],
      resumeSessionId: "native", profileConfigPath: "/synthetic/account", groupId: session.groupId }));
    expect(replaced).toHaveBeenLastCalledWith("replacement");
  } finally { await act(async () => root.unmount()); }
});

it.each(["missing id", "launch failed", "queued", "sent", "send failed"])("keeps model labels consistent: %s", async scenario => {
  const host = installHostDom();
  const root = createRoot(host as unknown as Element);
  const resume = scenario === "missing id" || scenario === "launch failed";
  const session = fakeSession({ sessionId: "current", definitionId: resume ? "codex" : "claude",
    model: "old", capturedSessionId: scenario === "missing id" ? null : "native" });
  const agents = fakeAgentApi({ launch: vi.fn().mockRejectedValue(new Error("launch failed")) });
  if (scenario === "queued") vi.mocked(agents.enqueue).mockResolvedValue({ depth: 1, queueId: "pending" });
  if (scenario === "send failed") vi.mocked(agents.enqueue).mockRejectedValue(new Error("send failed"));
  const notice = vi.fn();
  invoke.mockResolvedValue([{ value: "new", label: "New" }]);
  try {
    await act(async () => root.render(<I18nProvider locale="zh-TW"><SessionModelPicker session={session}
      agents={agents} disabled={false} onNotice={notice} onReplaced={vi.fn()} /></I18nProvider>));
    await act(async () => props(allNodes(host).find(node => props(node)?.className === "session-composer__model")!).onClick());
    await act(async () => props(allNodes(host).find(node => props(node)?.title === "new")!).onClick());
    if (scenario === "sent") expect(agents.setModel).toHaveBeenCalledWith("current", "new", "old");
    else expect(agents.setModel).not.toHaveBeenCalled();
    if (!resume) expect(agents.enqueue).toHaveBeenCalledWith("current", "/model new");
    if (scenario === "missing id") expect(agents.disconnect).not.toHaveBeenCalled();
    if (resume || scenario === "send failed") expect(notice).toHaveBeenLastCalledWith(expect.any(String));
  } finally { await act(async () => root.unmount()); }
});

it.each(["codex", "gemini", "claude"])("marks the default model and skips reselecting it for %s", async definitionId => {
  const host = installHostDom();
  const root = createRoot(host as unknown as Element);
  const session = fakeSession({ definitionId, model: null, capturedSessionId: "native" });
  const agents = fakeAgentApi();
  invoke.mockResolvedValue([{ value: "", label: "Default" }]);
  try {
    await act(async () => root.render(<I18nProvider locale="zh-TW"><SessionModelPicker session={session}
      agents={agents} disabled={false} onNotice={vi.fn()} onReplaced={vi.fn()} /></I18nProvider>));
    await act(async () => props(allNodes(host).find(node => props(node)?.className === "session-composer__model")!).onClick());
    const choice = allNodes(host).find(node => props(node)?.role === "menuitemradio")!;
    expect(props(choice)["aria-checked"]).toBe(true);
    await act(async () => props(choice).onClick());
    expect(agents.disconnect).not.toHaveBeenCalled();
    expect(agents.launch).not.toHaveBeenCalled();
    expect(agents.enqueue).not.toHaveBeenCalled();
  } finally { await act(async () => root.unmount()); }
});

it("shows brand groups and tier order while preserving the current model and default choice", async () => {
  const host = installHostDom();
  const root = createRoot(host as unknown as Element);
  const session = fakeSession({ model: "gpt-6-mini" });
  invoke.mockResolvedValue([
    { value: "gpt-6-mini", label: "GPT-6 mini" }, { value: "gemini-4-flash", label: "Gemini 4 Flash" },
    { value: "claude-haiku-5", label: "Claude Haiku 5" }, { value: "", label: "預設模型" },
    { value: "claude-opus-4", label: "Claude Opus 4" }, { value: "gpt-5-pro", label: "GPT-5 pro" },
  ]);
  try {
    await act(async () => root.render(<I18nProvider locale="zh-TW"><SessionModelPicker session={session}
      agents={fakeAgentApi()} disabled={false} onNotice={() => {}} onReplaced={() => {}} /></I18nProvider>));
    await act(async () => props(allNodes(host).find(node => props(node)?.className === "session-composer__model")!).onClick());
    const groups = allNodes(host).filter(node => props(node)?.role === "group");
    expect(groups.map(node => props(node)["aria-label"])).toEqual(["Anthropic", "Google", "OpenAI"]);
    const choices = allNodes(host).filter(node => props(node)?.role === "menuitemradio");
    expect(choices.map(node => props(node).title)).toEqual([
      "", "claude-opus-4", "claude-haiku-5", "gemini-4-flash", "gpt-5-pro", "gpt-6-mini",
    ]);
    expect(props(choices[5])["aria-checked"]).toBe(true);
  } finally { await act(async () => root.unmount()); }
});
