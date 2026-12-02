import type { SessionConversationMessage } from "./useSessionConversation";
import { maskNativeText } from "./nativeRecords";

export interface SessionSubmittedPrompt {
  id: number;
  text: string;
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

export function recordSessionSubmission(sessionId: string, text: string, messages: SessionConversationMessage[]) {
  snapshots.set(sessionId, messages);
  const pending = sessionSubmittedPrompts(sessionId);
  update(sessionId, [...pending, { id: ++nextId, text, ...submissionBaseline(text, messages, pending) }]);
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

export function replaceSessionSubmission(sessionId: string, previous: string, text: string | null) {
  const pending = sessionSubmittedPrompts(sessionId);
  const index = pending.findIndex(prompt => normalize(prompt.text) === normalize(previous));
  if (index < 0) return;
  const next = [...pending];
  if (text === null) next.splice(index, 1);
  else if (transcriptText(previous) === transcriptText(text)) next[index] = { ...next[index], text };
  else next[index] = { ...next[index], text, ...submissionBaseline(text, snapshots.get(sessionId) ?? [],
    pending.filter((_, position) => position !== index)) };
  update(sessionId, next);
}

export function sessionSubmissionsNotQueued(submitted: SessionSubmittedPrompt[], queued: readonly { text: string }[]) {
  return submitted.filter((prompt, index) => {
    const remaining = submitted.slice(index).filter(candidate => normalize(candidate.text) === normalize(prompt.text)).length;
    const queuedCount = queued.filter(candidate => normalize(candidate.text) === normalize(prompt.text)).length;
    return !prompt.dismissed && remaining > queuedCount;
  });
}
