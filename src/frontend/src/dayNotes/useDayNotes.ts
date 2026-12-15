import { useEffect, useRef, useState } from 'react';
import {
  createAgendaNote, deleteAgendaNote, fetchNoteDetails, fetchNotesForDate,
  reorderAgendaNotes, updateAgendaNote
} from '../api';
import type { AgendaNoteDetails, AgendaNoteSummary, CalendarDay, UpdateAgendaNoteRequest } from '../api';
import { useFeedback } from './useFeedback';

export type DayNotesOptions = {
  day: CalendarDay;
  onReordered: (date: string, notes: AgendaNoteSummary[]) => void;
  onRefresh: () => Promise<void>;
};

export function useDayNotes({ day, onReordered, onRefresh }: DayNotesOptions) {
  const [notes, setNotes] = useState<AgendaNoteSummary[]>([]);
  const [selectedNote, setSelectedNote] = useState<AgendaNoteDetails | null>(null);
  const [failedDetail, setFailedDetail] = useState<AgendaNoteSummary | null>(null);
  const [refreshFailed, setRefreshFailed] = useState(false);
  const [composing, setComposing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [reordering, setReordering] = useState(false);
  const [orderError, setOrderError] = useState(false);
  const feedback = useFeedback();
  const detailRequest = useRef(0);
  const listRequest = useRef(0);

  useEffect(() => {
    const request = ++listRequest.current;
    fetchNotesForDate(day.date).then(
      data => { if (request === listRequest.current) setNotes(data); },
      () => { if (request === listRequest.current) setNotes(day.notes); }
    );
    return () => { listRequest.current++; };
  }, [day]);

  async function openNote(note: AgendaNoteSummary) {
    const request = ++detailRequest.current;
    setSelectedNote(null);
    setFailedDetail(null);
    feedback.clear();
    try {
      const details = await fetchNoteDetails(note.id);
      if (request === detailRequest.current) setSelectedNote(details);
    } catch {
      // A list preview can be truncated. Never pass it to the editor.
      if (request === detailRequest.current) setFailedDetail(note);
    }
  }

  function startComposer(note: AgendaNoteDetails | null) {
    detailRequest.current++;
    setFailedDetail(null);
    setSelectedNote(note);
    setComposing(true);
    feedback.clear();
  }

  async function reorderNotes(next: AgendaNoteSummary[]) {
    if (reordering || saving) return;
    setOrderError(false);
    setReordering(true);
    setNotes(next);
    try {
      await reorderAgendaNotes(day.date, next.map(note => note.id));
      onReordered(day.date, next);
    } catch {
      setNotes(notes);
      setOrderError(true);
    } finally {
      setReordering(false);
    }
  }

  async function refreshLists() {
    const request = ++listRequest.current;
    const [daily, monthly] = await Promise.allSettled([fetchNotesForDate(day.date), onRefresh()]);
    if (request !== listRequest.current) return;
    if (daily.status === 'fulfilled') setNotes(daily.value);
    setRefreshFailed(daily.status === 'rejected' || monthly.status === 'rejected');
  }

  async function retryRefresh() {
    if (saving || reordering) return;
    setSaving(true);
    try {
      await refreshLists();
    } finally {
      setSaving(false);
    }
  }

  async function finishChange(selection: AgendaNoteDetails | null, message: string) {
    // The write has succeeded. Retrying a failed refresh must only repeat reads.
    detailRequest.current++;
    setSelectedNote(selection);
    setFailedDetail(null);
    setComposing(false);
    feedback.show(message);
    await refreshLists();
  }

  async function saveNote(draft: UpdateAgendaNoteRequest) {
    if (saving || !composing) return;
    setSaving(true);
    try {
      let updated = null;
      if (selectedNote) {
        updated = await updateAgendaNote(selectedNote.id, draft);
      } else {
        await createAgendaNote({ date: day.date, ...draft });
      }
      await finishChange(updated, 'Değişiklikler kaydedildi.');
    } catch {
      feedback.show('Kayıt doğrulanamadı. Tekrar denemeden önce not listesini kontrol et.');
    } finally {
      setSaving(false);
    }
  }

  async function deleteNote() {
    if (!selectedNote || !window.confirm(`"${selectedNote.title}" notunu silmek istediğinize emin misiniz?`)) return;
    detailRequest.current++;
    setSaving(true);
    try {
      await deleteAgendaNote(selectedNote.id);
      await finishChange(null, 'Not silindi.');
    } catch {
      feedback.show('Silme işlemi doğrulanamadı.');
    } finally {
      setSaving(false);
    }
  }

  return {
    notes, selectedNote, composing, saving, reordering, orderError, feedback,
    failedDetail, refreshFailed, retryRefresh,
    openNote, reorderNotes, saveNote, deleteNote,
    startCreate: () => startComposer(null),
    startEdit: () => { if (selectedNote) startComposer(selectedNote); },
    closeComposer: () => setComposing(false)
  };
}
