import { useCallback, useEffect, useRef, useState } from "react";
import type { AgentApi, AgentQueuedPrompt } from "./useAgentSessions";
import { replaceSessionSubmission } from "./sessionSubmittedPrompts";
import { useConversationDraft } from "./useConversationDraft";

export function useSessionPromptQueue(sessionId: string, agents: AgentApi, enabled = true) {
  const [prompts, setPrompts] = useState<AgentQueuedPrompt[]>([]);
  const [readError, setReadError] = useState<string | null>(null);
  const { queueChange, setQueueChange, readDraft } = useConversationDraft("session", sessionId);
  const editing = queueChange?.kind === "saving";
  const changeError = queueChange?.kind === "conflict" || queueChange?.kind === "failed" ? queueChange : null;
  const observedChange = useRef({ sessionId, queueChange });
  const generation = useRef(0);
  const readRevision = useRef(0);
  const active = useRef(sessionId);
  active.current = sessionId;
  const { readQueue, editQueuedPrompt } = agents;
  const refresh = useCallback(async () => {
    if (!enabled) return;
    const revision = generation.current;
    const request = ++readRevision.current;
    try {
      const next = await readQueue(sessionId);
      if (active.current === sessionId && revision === generation.current && request === readRevision.current) {
        setPrompts(next);
        setReadError(null);
      }
    } catch (reason) {
      if (active.current === sessionId && revision === generation.current && request === readRevision.current) {
        setReadError(reason instanceof Error ? reason.message : String(reason));
      }
    }
  }, [readQueue, sessionId, enabled]);

  useEffect(() => {
    setPrompts([]);
    setReadError(null);
  }, [sessionId, enabled]);

  useEffect(() => {
    let disposed = false;
    let timer: ReturnType<typeof setTimeout>;
    generation.current += 1;
    async function poll() {
      await refresh();
      if (!disposed) timer = setTimeout(() => void poll(), 1000);
    }
    if (enabled) void poll();
    return () => { disposed = true; generation.current += 1; clearTimeout(timer); };
  }, [refresh, enabled]);

  useEffect(() => {
    const previous = observedChange.current;
    observedChange.current = { sessionId, queueChange };
    if (!enabled || previous.sessionId !== sessionId || previous.queueChange === queueChange ||
        !queueChange || queueChange.kind === "saving") return;
    if (queueChange.kind === "saved" && queueChange.removedId !== undefined) {
      setPrompts(current => current.filter(prompt => prompt.id !== queueChange.removedId));
    }
    void refresh();
  }, [sessionId, queueChange, refresh, enabled]);

  const save = async (prompt: AgentQueuedPrompt, text: string | null): Promise<boolean> => {
    if (!enabled || readDraft().queueChange?.kind === "saving") return false;
    setQueueChange({ kind: "saving" });
    try {
      const changed = await editQueuedPrompt(sessionId, prompt, text);
      if (changed) replaceSessionSubmission(sessionId, prompt.id, text);
      setQueueChange(changed ? { kind: "saved", removedId: text === null ? prompt.id : undefined } : { kind: "conflict" });
      return changed;
    } catch (reason) {
      setQueueChange({ kind: "failed", detail: reason instanceof Error ? reason.message : String(reason) });
      throw reason;
    }
  };
  return { prompts, readError, changeError, editing, refresh, save };
}
