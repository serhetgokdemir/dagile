import { useEffect, useRef, useState } from 'react';
import {
  createAgendaNote, deleteAgendaNote, fetchNoteDetails, fetchNotesForDate,
  reorderAgendaNotes, updateAgendaNote
} from '../api';
import type { AgendaNoteDetails, AgendaNoteSummary, CalendarDay, UpdateAgendaNoteRequest } from '../api';
import { readError, writeError } from '../http';
import { useFeedback } from './useFeedback';

export type DayNotesOptions = {
  day: CalendarDay;
  onReordered: (date: string, notes: AgendaNoteSummary[]) => void;
  onRefresh: () => Promise<void>;
};

export function useDayNotes({ day, onReordered, onRefresh }: DayNotesOptions) {
  const [notes, setNotes] = useState<AgendaNoteSummary[]>([]);
  const [selectedNote, setSelectedNote] = useState<AgendaNoteDetails | null>(null);
  const [failedDetail, setFailedDetail] = useState<{ note: AgendaNoteSummary; message: string } | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [composing, setComposing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [reordering, setReordering] = useState(false);
  const feedback = useFeedback();
  const detailRequest = useRef(0);
  const listRequest = useRef(0);

  useEffect(() => {
    const request = ++listRequest.current;
    fetchNotesForDate(day.date).then(
      data => { if (request === listRequest.current) setNotes(data); },
      error => {
        if (request !== listRequest.current) return;
        setNotes(day.notes);
        setListError(readError(error, 'Gün yüklenemedi. Takvimdeki özetler güncel olmayabilir.'));
      }
    );
    return () => { listRequest.current++; };
  }, [day]);

  async function openNote(note: AgendaNoteSummary) {
    const request = ++detailRequest.current;
    setSelectedNote(null);
    setFailedDetail(null);
    setActionError(null);
    feedback.clear();
    try {
      const details = await fetchNoteDetails(note.id);
      if (request === detailRequest.current) setSelectedNote(details);
    } catch (error) {
      // A list preview can be truncated. Never pass it to the editor.
      if (request === detailRequest.current) {
        setFailedDetail({ note, message: readError(error, 'Notun tam metni yüklenemedi.') });
      }
    }
  }

  function startComposer(note: AgendaNoteDetails | null) {
    detailRequest.current++;
    setFailedDetail(null);
    setSelectedNote(note);
    setComposing(true);
    setActionError(null);
    feedback.clear();
  }

  async function reorderNotes(next: AgendaNoteSummary[]) {
    if (reordering || saving) return;
    listRequest.current++;
    setListError(null);
    setReordering(true);
    setNotes(next);
    try {
      await reorderAgendaNotes(day.date, next.map(note => note.id));
      onReordered(day.date, next);
    } catch (error) {
      setNotes(notes);
      setListError(writeError(error, 'Sıralama doğrulanamadı. Güncel listeyi yükle.'));
    } finally {
      setReordering(false);
    }
  }

  async function refreshLists(afterWrite: boolean) {
    const request = ++listRequest.current;
    const [daily, monthly] = await Promise.allSettled([fetchNotesForDate(day.date), onRefresh()]);
    if (request !== listRequest.current) return;
    if (daily.status === 'fulfilled') setNotes(daily.value);
    const prefix = afterWrite ? 'Değişiklik kaydedildi. ' : '';
    if (daily.status === 'rejected') {
      const target = monthly.status === 'rejected' ? 'Gün listesi ve takvim' : 'Gün listesi';
      setListError(readError(daily.reason, `${prefix}${target} yenilenemedi.`));
    } else if (monthly.status === 'rejected') {
      setListError(readError(monthly.reason, prefix + 'Takvim yenilenemedi.'));
    } else {
      setListError(null);
    }
  }

  async function retryRefresh() {
    if (saving || reordering) return;
    setSaving(true);
    try {
      await refreshLists(false);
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
    await refreshLists(true);
  }

  async function saveNote(draft: UpdateAgendaNoteRequest) {
    if (saving || !composing) return;
    setActionError(null);
    setSaving(true);
    try {
      let updated = null;
      if (selectedNote) {
        updated = await updateAgendaNote(selectedNote.id, draft);
      } else {
        await createAgendaNote({ date: day.date, ...draft });
      }
      await finishChange(updated, 'Değişiklikler kaydedildi.');
    } catch (error) {
      setActionError(writeError(error, 'Kayıt doğrulanamadı. Tekrar kaydetmeden önce güncel not listesini kontrol et.'));
    } finally {
      setSaving(false);
    }
  }

  async function deleteNote() {
    if (saving || reordering || !selectedNote || !window.confirm(`"${selectedNote.title}" notunu silmek istediğinize emin misiniz?`)) return;
    detailRequest.current++;
    feedback.clear();
    setActionError(null);
    setSaving(true);
    try {
      await deleteAgendaNote(selectedNote.id);
      await finishChange(null, 'Not silindi.');
    } catch (error) {
      setActionError(writeError(error, 'Silme işlemi doğrulanamadı. Güncel not listesini kontrol et.'));
    } finally {
      setSaving(false);
    }
  }

  return {
    notes, selectedNote, composing, saving, reordering, feedback,
    failedDetail, listError, actionError, retryRefresh,
    openNote, reorderNotes, saveNote, deleteNote,
    startCreate: () => startComposer(null),
    startEdit: () => { if (selectedNote) startComposer(selectedNote); },
    closeComposer: () => { setActionError(null); setComposing(false); }
  };
}
