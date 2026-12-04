import { useEffect, useState } from "react";
import { useI18n } from "../../i18n/context";
import { Callout } from "../common/Callout";

const ARCHIVE_NOTICE_MS = 8000;
type ArchiveReceipt = { error: string | null; pending: boolean };

export function ChatArchiveStatus({ error, pending, receipt, onRetry, onDismiss, onRestore, onDismissReceipt }: {
  error?: string | null;
  pending?: boolean;
  receipt?: ArchiveReceipt | null;
  onRetry: () => void;
  onDismiss: () => void;
  onRestore: () => void;
  onDismissReceipt: () => void;
}) {
  const { t } = useI18n();
  return <>
    {error && <Callout tone="danger" title={t("chat.archive.failed")} actions={<>
      <button type="button" className="button" disabled={pending} onClick={onRetry}>{t("chat.archive.retry")}</button>
      <button type="button" className="button button--ghost" disabled={pending} onClick={onDismiss}>{t("common.close")}</button>
    </>}>
      <p>{error}</p>
    </Callout>}
    {receipt && <ArchiveSuccessNotice receipt={receipt} onRestore={onRestore} onDismiss={onDismissReceipt} />}
  </>;
}

function ArchiveSuccessNotice({ receipt, onRestore, onDismiss }: {
  receipt: ArchiveReceipt;
  onRestore: () => void;
  onDismiss: () => void;
}) {
  const { t } = useI18n();
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (receipt.error || receipt.pending || hovered || focused) return;
    const timer = setTimeout(onDismiss, ARCHIVE_NOTICE_MS);
    return () => clearTimeout(timer);
  }, [receipt, hovered, focused, onDismiss]);

  return <div onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}>
    <Callout tone="info" title={t("chat.archive.done")}>
      {receipt.error && <p role="alert">{receipt.error}</p>}
      <button type="button" className="button" disabled={receipt.pending} onClick={onRestore}
        onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}>{t("chat.archive.restore")}</button>
      <button type="button" className="button button--ghost" disabled={receipt.pending} onClick={onDismiss}
        onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}>{t("common.close")}</button>
    </Callout>
  </div>;
}
