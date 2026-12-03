import { Callout } from "../common/Callout";
import { useI18n } from "../../i18n/context";
import { readinessReasonKey, type PromptReadiness } from "../../app/usePromptReadiness";
import { useState, type ReactNode } from "react";

function DismissibleReadinessCallout({ children, actions }: { children: ReactNode; actions: ReactNode }) {
  const { t } = useI18n();
  const [dismissed, setDismissed] = useState(false);
  if (dismissed) return null;
  return <Callout tone="warn" actions={<>
    {actions}
    <button type="button" className="button button--ghost button--sm" onClick={() => setDismissed(true)}>
      {t("common.close")}
    </button>
  </>}>{children}</Callout>;
}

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
  const blockers = [...new Set((readiness?.blockers ?? []).filter(code =>
    !["control_not_granted", "input_profile_unsupported", "integration_not_reported", "queued_prompts_pending"].includes(code)))];
  if (!sendRejected && blockers.length === 0 && !error) return null;
  const primary = blockers.find(code => ["terminal_input_not_empty", "desktop_editing", "approval_pending"].includes(code)) ?? blockers[0];
  const label = (code: string) => {
    const key = readinessReasonKey(code);
    return key ? t(key) : t("sessionChat.readiness.unknown");
  };
  const details = blockers.filter(code => code !== primary);
  return (
    <DismissibleReadinessCallout
      key={JSON.stringify([primary, [...details].sort(), Boolean(sendRejected), error, readiness?.writerHolder?.kind, readiness?.writerHolder?.pid])}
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
      {error && !blockers.includes(error) && <p role="alert">{/^[a-z]+(?:_[a-z]+)+$/.test(error) ? label(error) : error}</p>}
      {details.length > 0 && <details>
        <summary>{t("agents.skills.details")}</summary>
        {details.map(code => <p key={code}>{label(code)}</p>)}
      </details>}
    </DismissibleReadinessCallout>
  );
}
