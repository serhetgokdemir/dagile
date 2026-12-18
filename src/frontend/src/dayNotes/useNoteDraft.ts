import { useEffect, useState } from 'react';
import type { AgendaNoteDetails, NoteDraft } from '../api';
import { useDiscardGuard } from '../useDiscardGuard';

type Draft = NoteDraft & ({ requestId: string } | { version: string });

function readDraft(key: string, editing: boolean): Draft | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(key) ?? 'null');
    if (typeof value?.title === 'string' && typeof value.content === 'string' &&
        Array.isArray(value.tagIds) && value.tagIds.every((id: unknown) => typeof id === 'string') &&
        typeof (editing ? value.version : value.requestId) === 'string') {
      const { title, content, tagIds } = value;
      return editing ? { title, content, tagIds, version: value.version }
        : { title, content, tagIds, requestId: value.requestId };
    }
  } catch {
    // Storage can be unavailable in private browsing.
  }
  return null;
}

function storeDraft(key: string, draft: Draft | null) {
  try {
    if (draft) sessionStorage.setItem(key, JSON.stringify(draft));
    else sessionStorage.removeItem(key);
  } catch {
    // The in-memory draft and discard guard still work.
  }
}

export function useNoteDraft(date: string, note: AgendaNoteDetails | null) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [restored, setRestored] = useState(false);
  const keyFor = (target: AgendaNoteDetails | null) => `dagile:draft:${date}:${target?.id ?? 'new'}`;
  const key = keyFor(note);
  const dirty = draft !== null && (draft.title !== (note?.title ?? '') ||
    draft.content !== (note?.content ?? '') || draft.tagIds.length !== (note?.tags.length ?? 0) ||
    !!note?.tags.some(tag => !draft.tagIds.includes(tag.id)));
  const canDiscard = useDiscardGuard(dirty);

  useEffect(() => {
    if (draft) storeDraft(key, dirty ? draft : null);
  }, [draft, dirty, key]);

  function start(target: AgendaNoteDetails | null) {
    const saved = readDraft(keyFor(target), !!target);
    setRestored(!!saved);
    setDraft(saved ?? (target
      ? { title: target.title, content: target.content, tagIds: target.tags.map(tag => tag.id), version: target.version }
      : { title: '', content: '', tagIds: [], requestId: crypto.randomUUID() }));
  }

  function clear() {
    storeDraft(key, null);
    setDraft(null);
  }

  function change(patch: Partial<NoteDraft>) {
    setDraft(current => current && { ...current, ...patch });
  }

  return { draft, dirty, restored, start, change, clear, canDiscard };
}
