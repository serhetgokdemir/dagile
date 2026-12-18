import { useRef, useState } from 'react';
import { useDiscardGuard } from '../useDiscardGuard';
import { writeError } from '../http';
import { saveAgendaTags, type AgendaTag, type AgendaTagDraft } from '../api';

export const tagColorPalette = ['#f7d7d9', '#d9ecff', '#dcf4da', '#fbe8c7', '#eadcff', '#d7f2f1', '#ffe0cc', '#e4e8ff'];

type TagDraft = AgendaTagDraft & { key: string };

export function useTagDrafts(tags: AgendaTag[], onSaved: () => Promise<void>) {
  const [original] = useState(tags);
  const nextKey = useRef(0);
  const [tagDrafts, setTagDrafts] = useState<TagDraft[]>(() =>
    original.map(tag => ({ ...tag, key: tag.id }))
  );
  const [tagManagerSaving, setTagManagerSaving] = useState(false);
  const [tagManagerError, setTagManagerError] = useState<string | null>(null);

  const dirty = tagDrafts.length !== original.length || tagDrafts.some((draft, index) => {
    const tag = original[index];
    return draft.id !== tag.id || draft.name !== tag.name || draft.color !== tag.color;
  });
  const canDiscard = useDiscardGuard(dirty);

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
    if (tagManagerSaving) return;
    const normalizedDrafts = tagDrafts.map((draft) => ({
      id: draft.id,
      name: draft.name.trim(),
      color: draft.color.trim()
    }));

    if (normalizedDrafts.some((draft) => draft.name.length === 0)) {
      setTagManagerError('Etiket adı boş olamaz.');
      return;
    }

    const seenNames = new Set<string>();
    for (const draft of normalizedDrafts) {
      if (draft.name.length > 100 || !draft.color || draft.color.length > (draft.color.startsWith('#') ? 32 : 31) ||
          draft.name.includes('\0') || draft.color.includes('\0')) {
        setTagManagerError('Etiket adını ve rengini kontrol et.');
        return;
      }
      const normalizedName = draft.name.normalize().replace(/[İı]/g, 'i').toLowerCase();

      if (seenNames.has(normalizedName)) {
        setTagManagerError('Etiket isimleri benzersiz olmalı.');
        return;
      }

      seenNames.add(normalizedName);
    }

    setTagManagerSaving(true);
    setTagManagerError(null);

    try {
      await saveAgendaTags(original, normalizedDrafts);
      await onSaved();
    } catch (error) {
      setTagManagerError(writeError(error, 'Etiket kaydı doğrulanamadı. Tekrar kaydetmeden önce güncel listeyi kontrol et.'));
    } finally {
      setTagManagerSaving(false);
    }
  }

  return {
    tagDrafts, tagManagerSaving, tagManagerError, canDiscard,
    addTagDraft, updateTagDraft, removeTagDraft, saveTagManager
  };
}
