import { ChatImageConversationContext } from "../../app/chatImagePreview";
import { MemorySaveButton } from "./MemorySaveButton";
import { useContext, useState } from "react";
import type { SessionConversationMessage } from "../../app/useSessionConversation";
import { mergeAttachmentPaths, splitSessionAttachments } from "../../app/chatAttachments";
import { copyTextToClipboard } from "../../app/clipboardText";
import { useI18n } from "../../i18n/context";
import { ConversationMessage } from "./ConversationPresentation";
import { ChatMarkdown } from "./ChatMarkdown";
import { SentAttachments } from "./SentAttachments";
import { CheckIcon, CopyIcon, DuplicateIcon, EditIcon } from "../icons";

export function SessionMessage({ message, assistant, directory, sessionId, onOpenFile, onBranch, onEdit }: {
  message: SessionConversationMessage; assistant: string; directory: string; sessionId: string;
  onOpenFile: (path: string) => void; onBranch?: () => void; onEdit?: (text: string) => Promise<void>;
}) {
  const source = useContext(ChatImageConversationContext);
  const { t } = useI18n(); const [editing, setEditing] = useState(false); const [copied, setCopied] = useState(false);
  const [text, setText] = useState(""); const [saving, setSaving] = useState(false); const [error, setError] = useState("");
  const sent = message.role === "user" ? splitSessionAttachments(message.text) : null;
  const files = sent ? mergeAttachmentPaths([], sent.paths) ?? [] : [];
  const copy = () => { void copyTextToClipboard(sent?.text ?? message.text).then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 1200); }).catch(() => {}); };
  const actions = <span className="chat-msg__actionGroup">
    <button type="button" className="chat-msg__branch" aria-label={t("chat.message.copy")} title={t("chat.message.copy")} onClick={copy}>{copied ? <CheckIcon size={13} /> : <CopyIcon size={13} />}</button>
    <MemorySaveButton text={sent?.text ?? message.text} directory={directory} cli={source?.definitionId ?? assistant} conversationId={`${source?.nativeSessionId ?? sessionId}${message.nativeMessageId ? `#${message.nativeMessageId}` : ""}`} />
    {onEdit && <button type="button" className="chat-msg__branch" aria-label={t("chat.message.edit")} title={t("chat.message.edit")} onClick={() => { setText(sent?.text ?? message.text); setError(""); setEditing(true); }}><EditIcon size={13} /></button>}
    {onBranch && <button type="button" className="chat-msg__branch" aria-label={t("chat.branch")} title={t("chat.branch")} onClick={onBranch}><DuplicateIcon size={13} /></button>}
  </span>;
  return <ConversationMessage role={message.role} assistant={assistant} actions={actions}>
    {editing ? <form onSubmit={event => { event.preventDefault(); if (!text.trim() || saving || !onEdit) return;
      setSaving(true); setError(""); void onEdit(text).then(() => setEditing(false)).catch(reason => setError(String(reason))).finally(() => setSaving(false)); }}>
      <textarea className="input" value={text} onChange={event => setText(event.target.value)} disabled={saving} aria-label={t("chat.message.edit")} />
      <p className="chat-settings__hint">{t("chat.message.editHint")}</p>
      {error && <p role="alert">{error}</p>}
      <button className="button button--primary button--sm" disabled={saving || !text.trim()}>{t("chat.message.rerun")}</button>
      <button type="button" className="button button--ghost button--sm" disabled={saving} onClick={() => setEditing(false)}>{t("common.cancel")}</button>
    </form> : sent ? <div>{sent.text}</div> : <ChatMarkdown source={message.text} onOpenFile={onOpenFile} />}
    <SentAttachments attachments={files} workingDirectory={directory} threadId={sessionId} />
  </ConversationMessage>;
}
