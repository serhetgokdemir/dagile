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
  const [composing, setComposing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [reordering, setReordering] = useState(false);
  const [orderError, setOrderError] = useState(false);
  const feedback = useFeedback();
  const detailRequest = useRef(0);

  useEffect(() => {
    let active = true;
    fetchNotesForDate(day.date).then(
      data => { if (active) setNotes(data); },
      () => { if (active) setNotes(day.notes); }
    );
    return () => { active = false; };
  }, [day]);

  async function openNote(note: AgendaNoteSummary) {
    const request = ++detailRequest.current;
    const details = await fetchNoteDetails(note.id).catch(() => ({
      id: note.id,
      date: day.date,
      title: note.title,
      content: note.contentPreview,
      tags: note.tags,
      createdAt: note.updatedAt,
      updatedAt: note.updatedAt
    }));

    if (request !== detailRequest.current) return;
    setSelectedNote(details);
    feedback.clear();
  }

  function startComposer(note: AgendaNoteDetails | null) {
    detailRequest.current++;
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

  async function finishChange(selection: AgendaNoteDetails | null, message: string) {
    setNotes(await fetchNotesForDate(day.date));
    setSelectedNote(selection);
    setComposing(false);
    feedback.show(message);
    await onRefresh();
  }

  async function saveNote(draft: UpdateAgendaNoteRequest) {
    setSaving(true);
    try {
      let updated = null;
      if (selectedNote) {
        updated = await updateAgendaNote(selectedNote.id, draft);
      } else {
        await createAgendaNote({ date: day.date, ...draft });
      }
      await finishChange(updated, 'Değişiklikler kaydedildi.');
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
    } finally {
      setSaving(false);
    }
  }

  return {
    notes, selectedNote, composing, saving, reordering, orderError, feedback,
    openNote, reorderNotes, saveNote, deleteNote,
    startCreate: () => startComposer(null),
    startEdit: () => startComposer(selectedNote),
    closeComposer: () => setComposing(false)
  };
}
