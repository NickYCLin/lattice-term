import type { SessionConversationMessage } from "./useSessionConversation";
import { maskNativeText } from "./nativeRecords";

export interface SessionSubmittedPrompt {
  id: number;
  text: string;
  queueId: string | null;
  occurrence: number;
  seenRecords: ReadonlySet<string>;
  dismissed?: boolean;
}

const empty: SessionSubmittedPrompt[] = [];
const receipts = new Map<string, SessionSubmittedPrompt[]>();
const snapshots = new Map<string, SessionConversationMessage[]>();
const listeners = new Set<() => void>();
let nextId = 0;
const normalize = (text: string) => text.replace(/\r\n?/g, "\n").trimEnd();
const transcriptText = (text: string) => maskNativeText(normalize(text).trimStart());

function recordKey(message: SessionConversationMessage): string | undefined {
  if (message.record) return `record:${message.record.id}`;
  if (message.nativeMessageId) return `message:${message.nativeMessageId}`;
  return undefined;
}

function matchingRecords(messages: SessionConversationMessage[], text: string) {
  const keyed = new Set<string>();
  let unkeyed = 0;
  for (const message of messages) {
    if (message.role !== "user" || message.tool || transcriptText(message.text) !== text) continue;
    const key = recordKey(message);
    if (key === undefined) unkeyed += 1;
    else keyed.add(key);
  }
  return { keyed, unkeyed };
}

function submissionBaseline(text: string, messages: SessionConversationMessage[], pending: SessionSubmittedPrompt[]) {
  const match = transcriptText(text);
  const { keyed, unkeyed } = matchingRecords(messages, match);
  const occurrence = Math.max(unkeyed, ...pending.filter(prompt => transcriptText(prompt.text) === match)
    .map(prompt => prompt.occurrence)) + 1;
  return { occurrence, seenRecords: keyed };
}

export function sessionSubmittedPrompts(sessionId: string): SessionSubmittedPrompt[] {
  return receipts.get(sessionId) ?? empty;
}

export function dismissSessionSubmission(sessionId: string, id: number) {
  const pending = sessionSubmittedPrompts(sessionId);
  if (pending.some(prompt => prompt.id === id && !prompt.dismissed)) {
    update(sessionId, pending.map(prompt => prompt.id === id ? { ...prompt, dismissed: true } : prompt));
  }
}

export function subscribeSessionSubmissions(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

function update(sessionId: string, prompts: SessionSubmittedPrompt[]) {
  if (prompts.length > 0) receipts.set(sessionId, prompts);
  else { receipts.delete(sessionId); snapshots.delete(sessionId); }
  for (const listener of listeners) listener();
}

export function recordSessionSubmission(sessionId: string, text: string, messages: SessionConversationMessage[], queueId: string | null = null) {
  snapshots.set(sessionId, messages);
  const pending = sessionSubmittedPrompts(sessionId);
  update(sessionId, [...pending, { id: ++nextId, text, queueId, ...submissionBaseline(text, messages, pending) }]);
}

export function reconcileSessionSubmissions(sessionId: string, messages: SessionConversationMessage[]) {
  const pending = sessionSubmittedPrompts(sessionId);
  if (pending.length === 0) return;
  snapshots.set(sessionId, messages);
  const matches = new Map<string, ReturnType<typeof matchingRecords>>();
  const claimed = new Set<string>();
  const remaining = pending.filter(prompt => {
    const text = transcriptText(prompt.text);
    let matching = matches.get(text);
    if (!matching) {
      matching = matchingRecords(messages, text);
      matches.set(text, matching);
    }
    if (matching.unkeyed >= prompt.occurrence) return false;
    const key = [...matching.keyed].find(record => !prompt.seenRecords.has(record) && !claimed.has(record));
    if (key === undefined) return true;
    claimed.add(key);
    return false;
  }).map(prompt => claimed.size === 0 ? prompt : { ...prompt, seenRecords: new Set([...prompt.seenRecords, ...claimed]) });
  if (remaining.length !== pending.length) update(sessionId, remaining);
}

export function replaceSessionSubmission(sessionId: string, queueId: string, text: string | null) {
  const pending = sessionSubmittedPrompts(sessionId);
  const index = pending.findIndex(prompt => prompt.queueId === queueId);
  if (index < 0) return;
  const target = pending[index];
  const previous = transcriptText(target.text);
  const next = pending.map((prompt, position) => position > index && transcriptText(prompt.text) === previous
    && (text === null || transcriptText(text) !== previous)
    ? { ...prompt, occurrence: prompt.occurrence - 1 } : prompt);
  if (text === null) next.splice(index, 1);
  else if (previous === transcriptText(text)) next[index] = { ...target, text };
  else {
    const baseline = submissionBaseline(text, snapshots.get(sessionId) ?? [], pending.slice(0, index));
    next[index] = { ...target, text, ...baseline };
    for (let position = index + 1; position < next.length; position += 1) {
      const prompt = next[position];
      if (transcriptText(prompt.text) === transcriptText(text)) next[position] = { ...prompt, occurrence: prompt.occurrence + 1 };
    }
  }
  update(sessionId, next);
}

export function sessionSubmissionsNotQueued(submitted: SessionSubmittedPrompt[], queued: readonly { id: string }[]) {
  const queuedIds = new Set(queued.map(prompt => prompt.id));
  return submitted.filter(prompt => !prompt.dismissed && (prompt.queueId === null || !queuedIds.has(prompt.queueId)));
}
