import { DesktopDescription } from "./MobilePresentation";
/**
 * Callouts, keyboard hints and empty states.
 *
 * Failure and risk messages follow one shape: what happened, why it matters,
 * and the next step the user can take.
 */

import { useEffect, useEffectEvent, useState, type ReactNode } from "react";
import { useI18n } from "../../i18n/context";
import { AlertIcon, CloseIcon, InfoIcon, RoadmapIcon, ShieldIcon } from "../icons";

export type CalloutTone = "info" | "security" | "warn" | "danger" | "planned";

const toneIcons = {
  info: InfoIcon,
  security: ShieldIcon,
  warn: AlertIcon,
  danger: AlertIcon,
  planned: RoadmapIcon,
};

export function Callout({
  tone = "info",
  title,
  children,
  actions,
  onDismiss,
}: {
  tone?: CalloutTone;
  title?: string;
  children: ReactNode;
  actions?: ReactNode;
  onDismiss?: () => void;
}) {
  const Glyph = toneIcons[tone];
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const dismiss = useEffectEvent(() => onDismiss?.());
  const timed = Boolean(onDismiss) && !hovered && !focused;
  const text = typeof children === "string" ? children : null;
  useEffect(() => {
    if (!timed) return;
    const timer = window.setTimeout(dismiss, 10000);
    return () => window.clearTimeout(timer);
  }, [timed, title, text, tone]);

  return (
    <div className={`callout callout--${tone}`} role="note"
      onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}>
      <span className="callout__icon">
        <Glyph />
      </span>
      <div className="callout__body">
        {title && <strong className="callout__title">{title}</strong>}
        <div className="callout__text">{children}</div>
        {actions && <div className="callout__actions">{actions}</div>}
      </div>
      {onDismiss && <DismissButton onDismiss={onDismiss} />}
    </div>
  );
}

function DismissButton({ onDismiss }: { onDismiss: () => void }) {
  const { t } = useI18n();
  return (
    <button type="button" className="icon-button icon-button--sm callout__close"
      aria-label={t("common.close")} title={t("common.close")} onClick={onDismiss}>
      <CloseIcon size={15} />
    </button>
  );
}

/** Renders a shortcut such as `Ctrl K` as separate key caps. */
export function Kbd({ keys }: { keys: string[] }) {
  return (
    <span className="kbd-group">
      {keys.map((key) => (
        <kbd className="kbd" key={key}>
          {key}
        </kbd>
      ))}
    </span>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  actions,
  footnote,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  actions?: ReactNode;
  footnote?: ReactNode;
}) {
  return (
    <div className="empty-state">
      <span className="empty-state__icon" aria-hidden="true">
        {icon}
      </span>
      <h3 className="empty-state__title">{title}</h3>
      <DesktopDescription><p className="empty-state__text">{description}</p></DesktopDescription>
      {actions && <div className="empty-state__actions">{actions}</div>}
      {footnote && <DesktopDescription><p className="empty-state__footnote">{footnote}</p></DesktopDescription>}
    </div>
  );
}
