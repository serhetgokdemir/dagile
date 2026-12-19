import { useEffect, useState } from 'react';
import { fetchNoteDetails, updateAgendaNote, type AgendaNoteDetails } from '../api';
import { useNoteDraft } from '../dayNotes/useNoteDraft';
import { readError, writeError } from '../http';

export function useSearchDetail(id: string | null, onSaved: () => void) {
  const [loaded, setLoaded] = useState<AgendaNoteDetails | null>(null);
  const [error, setError] = useState<string>();
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string>();
  const note = loaded?.id === id ? loaded : null;
  const editor = useNoteDraft(note?.date ?? '', note);

  useEffect(() => {
    setLoaded(null);
    setError(undefined);
    if (!id) return;
    const controller = new AbortController();
    const { signal } = controller;
    fetchNoteDetails(id, signal).then(
      value => { if (!signal.aborted) setLoaded(value); },
      failure => { if (!signal.aborted) setError(readError(failure, 'Not yüklenemedi.')); }
    );
    return () => controller.abort();
  }, [id, attempt]);

  function discard() {
    if (saving || !editor.canDiscard()) return false;
    if (editor.draft) editor.clear();
    setSaveError(undefined);
    return true;
  }

  async function save() {
    const { draft, dirty } = editor;
    if (saving || !note || !dirty || !draft || !('version' in draft)) return;
    setSaving(true);
    setSaveError(undefined);
    try {
      const updated = await updateAgendaNote(note.id, draft);
      setLoaded(updated);
      editor.clear();
    } catch (failure) {
      setSaveError(writeError(failure, 'Kayıt doğrulanamadı. Tekrar kaydetmeden önce güncel notu kontrol et.'));
      return;
    } finally {
      setSaving(false);
    }
    onSaved();
  }

  return { note, error, retry: () => setAttempt(value => value + 1), editor, saving, saveError, discard, save };
}
