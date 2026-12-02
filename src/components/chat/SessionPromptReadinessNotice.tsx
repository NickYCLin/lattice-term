import { Callout } from "../common/Callout";
import { useI18n } from "../../i18n/context";
import { readinessReasonKey, type PromptReadiness } from "../../app/usePromptReadiness";

export function SessionPromptReadinessNotice({
  readiness,
  pending,
  error,
  sendRejected,
  onReconcile,
  onOpenTerminal,
}: {
  readiness: PromptReadiness | null;
  pending?: boolean;
  error?: string | null;
  sendRejected?: boolean;
  onReconcile: () => void;
  onOpenTerminal?: () => void;
}) {
  const { t } = useI18n();
  const blockers = (readiness?.blockers ?? []).filter(code =>
    !["control_not_granted", "input_profile_unsupported", "integration_not_reported", "queued_prompts_pending"].includes(code));
  if (!sendRejected && blockers.length === 0 && !error) return null;
  const primary = blockers.find(code => ["terminal_input_not_empty", "desktop_editing", "approval_pending"].includes(code)) ?? blockers[0];
  const label = (code: string) => {
    const key = readinessReasonKey(code);
    return key ? t(key) : code;
  };
  const details = blockers.filter(code => code !== primary);
  return (
    <Callout
      tone="warn"
      actions={<>
        {onOpenTerminal && (
          <button type="button" className="button button--ghost button--sm" onClick={onOpenTerminal}>
            {t("chat.terminal")}
          </button>
        )}
        <button type="button" className="button button--ghost button--sm" disabled={pending} onClick={onReconcile}>
          {t("sessionChat.reconcile")}
        </button>
      </>}
    >
      {primary && <p>{label(primary)}</p>}
      {sendRejected && <p>{t("sessionChat.notReady")}</p>}
      {readiness?.writerHolder && <p>{t("handoff.holder", { kind: readiness.writerHolder.kind, pid: readiness.writerHolder.pid })}</p>}
      {error && <p role="alert">{error}</p>}
      {details.length > 0 && <details>
        <summary>{t("agents.skills.details")}</summary>
        {details.map(code => <p key={code}>{label(code)}</p>)}
      </details>}
    </Callout>
  );
}
