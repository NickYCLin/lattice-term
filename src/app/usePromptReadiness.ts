import { useEffect, useRef, useState } from "react";
import { hasDesktopBackend } from "./nativeRuntime";

export interface PromptReadiness {
  writerHolder?: { kind: string; pid: number } | null;
  ready: boolean;
  blockers: string[];
  basis: string;
  unconfirmedMs: number | null;
  reconciled?: boolean;
}

const READINESS_MESSAGE_KEYS = {
  thread_locked_by_other_writer: "handoff.locked",
  integration_not_reported: "sessionChat.readiness.integration_not_reported",
  terminal_turn_unconfirmed: "sessionChat.readiness.terminal_turn_unconfirmed",
  lifecycle_not_ready: "sessionChat.readiness.lifecycle_not_ready",
  approval_pending: "sessionChat.readiness.approval_pending",
  terminal_output_unsettled: "sessionChat.readiness.terminal_output_unsettled",
  terminal_screen_unknown: "sessionChat.readiness.terminal_screen_unknown",
  terminal_prompt_unconfirmed: "sessionChat.readiness.terminal_prompt_unconfirmed",
  terminal_dialog_or_work: "sessionChat.readiness.terminal_dialog_or_work",
  terminal_profile_unsupported: "sessionChat.readiness.terminal_profile_unsupported",
  terminal_input_not_empty: "sessionChat.readiness.terminal_input_not_empty",
  desktop_editing: "sessionChat.readiness.desktop_editing",
  desktop_paste_incomplete: "sessionChat.readiness.desktop_paste_incomplete",
  desktop_escape_incomplete: "sessionChat.readiness.desktop_escape_incomplete",
  startup_seed_pending: "sessionChat.readiness.startup_seed_pending",
  queued_prompts_pending: "sessionChat.readiness.queued_prompts_pending",
  control_not_granted: "sessionChat.readiness.control_not_granted",
  input_profile_unsupported: "sessionChat.readiness.input_profile_unsupported",
} as const;

export function readinessReasonKey(code: string) {
  return READINESS_MESSAGE_KEYS[code as keyof typeof READINESS_MESSAGE_KEYS] ?? null;
}

async function core() {
  return import("@tauri-apps/api/core");
}

export function usePromptReadiness(sessionId: string | null, enabled: boolean) {
  const [value, setValue] = useState<PromptReadiness | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const reconcile = useRef<() => Promise<void>>(async () => {});

  useEffect(() => {
    setValue(null);
    setError(null);
    setPending(false);
    if (!enabled || !sessionId || !hasDesktopBackend()) return;
    let disposed = false;
    let reconciling = false;
    let revision = 0;
    let timer: ReturnType<typeof setTimeout>;
    async function read(command: string) {
      const request = ++revision;
      try {
        const { invoke } = await core();
        if (disposed || revision !== request) return;
        const next = await invoke<PromptReadiness>(command, { sessionId });
        if (disposed || revision !== request) return;
        setValue(next);
        setError(null);
      } catch (reason) {
        if (!disposed && revision === request) setError(reason instanceof Error ? reason.message : String(reason));
      }
    }
    async function poll() {
      if (!reconciling) await read("agent_prompt_readiness");
      if (!disposed) timer = setTimeout(() => { void poll(); }, 5000);
    }
    reconcile.current = async () => {
      if (reconciling || disposed) return;
      reconciling = true;
      setPending(true);
      await read("agent_reconcile_prompt");
      reconciling = false;
      if (!disposed) setPending(false);
    };
    void poll();
    return () => {
      disposed = true;
      clearTimeout(timer);
      reconcile.current = async () => {};
    };
  }, [sessionId, enabled]);

  return { value, error, pending, reconcile: () => reconcile.current() };
}
