import { useRef, useState } from 'react';
import { createAgendaTag, deleteAgendaTag, updateAgendaTag, type AgendaTag } from '../api';

export const tagColorPalette = ['#f7d7d9', '#d9ecff', '#dcf4da', '#fbe8c7', '#eadcff', '#d7f2f1', '#ffe0cc', '#e4e8ff'];

type TagDraft = {
  key: string;
  id: string | null;
  name: string;
  color: string;
};

export function useTagDrafts(tags: AgendaTag[], onSaved: () => Promise<void>) {
  const nextKey = useRef(0);
  const [tagDrafts, setTagDrafts] = useState<TagDraft[]>(() =>
    tags.map(tag => ({ ...tag, key: tag.id }))
  );
  const [tagManagerSaving, setTagManagerSaving] = useState(false);
  const [tagManagerError, setTagManagerError] = useState<string | null>(null);

  function addTagDraft() {
    const draft = { key: `new-${nextKey.current++}`, id: null, name: '', color: tagColorPalette[0] };
    setTagDrafts(current => [...current, draft]);
  }

  function updateTagDraft(key: string, patch: Partial<Omit<TagDraft, 'key' | 'id'>>) {
    setTagDrafts((current) => current.map((draft) => (draft.key === key ? { ...draft, ...patch } : draft)));
  }

  function removeTagDraft(key: string) {
    setTagDrafts((current) => current.filter((draft) => draft.key !== key));
  }

  async function saveTagManager() {
    const normalizedDrafts = tagDrafts.map((draft) => ({
      ...draft,
      name: draft.name.trim(),
      color: draft.color.trim()
    }));

    if (normalizedDrafts.some((draft) => draft.name.length === 0)) {
      setTagManagerError('Etiket adı boş olamaz.');
      return;
    }

    const seenNames = new Set<string>();
    for (const draft of normalizedDrafts) {
      const normalizedName = draft.name.toLowerCase();

      if (seenNames.has(normalizedName)) {
        setTagManagerError('Etiket isimleri benzersiz olmalı.');
        return;
      }

      seenNames.add(normalizedName);
    }

    setTagManagerSaving(true);
    setTagManagerError(null);

    try {
      const draftsWithIds = normalizedDrafts.filter((draft): draft is TagDraft & { id: string } => draft.id !== null);
      const draftsWithoutIds = normalizedDrafts.filter((draft) => draft.id === null);

      for (const draft of draftsWithIds) {
        await updateAgendaTag(draft.id, { name: draft.name, color: draft.color });
      }

      for (const draft of draftsWithoutIds) {
        await createAgendaTag({ name: draft.name, color: draft.color });
      }

      const removedTags = tags.filter((tag) => !draftsWithIds.some((draft) => draft.id === tag.id));

      for (const tag of removedTags) {
        await deleteAgendaTag(tag.id);
      }

      await onSaved();
    } catch (error) {
      setTagManagerError(error instanceof Error ? error.message : 'Etiketler kaydedilemedi.');
    } finally {
      setTagManagerSaving(false);
    }
  }

  return {
    tagDrafts, tagManagerSaving, tagManagerError,
    addTagDraft, updateTagDraft, removeTagDraft, saveTagManager
  };
}
