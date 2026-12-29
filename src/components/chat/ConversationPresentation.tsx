import { RelativeActivity } from "../../app/relativeActivity";
import type { ReactNode } from "react";
import { AgentIcon } from "../icons";
import { useI18n } from "../../i18n/context";
import type { ConversationLabels } from "../../app/conversationLabels";
import type { SessionSidebarStatus } from "../../app/sessionStatus";

export function ConversationActivity({ state, label }: { state: SessionSidebarStatus | "unread"; label?: string }) {
  return <span className={`chat-activity-mark is-${state}`} role={label ? "img" : undefined}
    aria-label={label} aria-hidden={label ? undefined : true} title={label} />;
}

export function ConversationMetadata({ labels, compact = false, at }: { labels: ConversationLabels; compact?: boolean; at?: number }) {
  const { t } = useI18n();
  const provider = labels.provider ?? (labels.endpoint ? null : t("conversation.meta.managedBy", { source: labels.source }));
  const text = [provider && `${t("conversation.meta.provider")}: ${provider}`,
    labels.source, `${t("conversation.meta.model")}: ${labels.model ?? t("conversation.meta.unknown")}`,
    labels.endpoint && `${t("conversation.meta.connection")}: ${labels.endpoint}`,
    labels.account && `${t("conversation.meta.account")}: ${labels.account}`,
    labels.project && `${t("conversation.meta.project")}: ${labels.project}`].filter(Boolean).join(" · ");
  return <span title={text}>{compact ? <>{at && at > 0 ? <><RelativeActivity at={at} /> · </> : null}{labels.model ?? labels.source}</> : text}</span>;
}

export function ConversationListIdentity({ title, children }: { title: string; children: ReactNode }) {
  return <span className="chat-thread__identity">
    <AgentIcon size={13} />
    <span className="chat-thread__details">
      <span className="chat-thread__title" title={title} aria-label={title}>{title}</span>
      <span className="chat-thread__meta">{children}</span>
    </span>
  </span>;
}

export function ConversationIdentity({ title, children }: {
  assistant: string;
  title: string;
  children: ReactNode;
}) {
  return <div className="chat-header__identity">
    <div className="chat-header__details">
      <h2 title={title} aria-label={title}>{title}</h2>
      <div className="chat-chips">{children}</div>
    </div>
  </div>;
}

export function ConversationMessage({ role, children, actions }: {
  role: "user" | "assistant";
  assistant: string;
  children: ReactNode;
  actions?: ReactNode;
}) {
  return <div className={`chat-msg chat-msg--${role}`}>
    <div className={role === "user" ? "chat-bubble" : "chat-msg__body"}>
      {children}
    </div>
    {actions}
  </div>;
}
