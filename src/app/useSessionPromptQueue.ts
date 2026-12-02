import { useCallback, useEffect, useRef, useState } from "react";
import type { AgentApi, AgentQueuedPrompt } from "./useAgentSessions";
import { replaceSessionSubmission } from "./sessionSubmittedPrompts";

export function useSessionPromptQueue(sessionId: string, agents: AgentApi, enabled = true) {
  const [prompts, setPrompts] = useState<AgentQueuedPrompt[]>([]);
  const [readError, setReadError] = useState<string | null>(null);
  const [changeError, setChangeError] = useState<{ kind: "conflict" } | { kind: "failed"; detail: string } | null>(null);
  const [editing, setEditing] = useState(false);
  const generation = useRef(0);
  const readRevision = useRef(0);
  const saving = useRef(new Set<string>());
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
    let disposed = false;
    let timer: ReturnType<typeof setTimeout>;
    generation.current += 1;
    setPrompts([]);
    setReadError(null);
    setChangeError(null);
    setEditing(saving.current.has(sessionId));
    async function poll() {
      await refresh();
      if (!disposed) timer = setTimeout(() => void poll(), 1000);
    }
    if (enabled) void poll();
    return () => { disposed = true; generation.current += 1; clearTimeout(timer); };
  }, [refresh, enabled, sessionId]);

  const save = async (prompt: AgentQueuedPrompt, text: string | null): Promise<boolean> => {
    if (saving.current.has(sessionId)) return false;
    saving.current.add(sessionId);
    const revision = ++generation.current;
    setEditing(true);
    setChangeError(null);
    try {
      const changed = await editQueuedPrompt(sessionId, prompt, text);
      if (changed) replaceSessionSubmission(sessionId, prompt.id, text);
      if (active.current === sessionId && revision === generation.current) {
        if (changed && text === null) setPrompts(current => current.filter(item => item.id !== prompt.id));
        if (!changed) setChangeError({ kind: "conflict" });
        void refresh();
      }
      return changed;
    } catch (reason) {
      if (active.current === sessionId && revision === generation.current) {
        setChangeError({ kind: "failed", detail: reason instanceof Error ? reason.message : String(reason) });
      }
      throw reason;
    } finally {
      saving.current.delete(sessionId);
      if (active.current === sessionId) setEditing(false);
    }
  };
  return { prompts, readError, changeError, editing, refresh, save };
}
