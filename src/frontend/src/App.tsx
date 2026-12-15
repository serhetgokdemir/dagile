import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { NoteList } from './NoteList';
import ReactMarkdown from 'react-markdown';
import {
  createAgendaNote,
  createAgendaTag,
  deleteAgendaNote,
  deleteAgendaTag,
  fetchCalendarMonth,
  fetchNoteDetails,
  fetchNotesForDate,
  fetchTags,
  reorderAgendaNotes,
  updateAgendaNote,
  updateAgendaTag
} from './api';
import type { AgendaNoteDetails, AgendaNoteSummary, AgendaTag, CalendarDay, CalendarMonth } from './api';

const today = new Date();
const monthNames = [
  'Ocak',
  'Şubat',
  'Mart',
  'Nisan',
  'Mayıs',
  'Haziran',
  'Temmuz',
  'Ağustos',
  'Eylül',
  'Ekim',
  'Kasım',
  'Aralık'
];

const tagColorPalette = ['#f7d7d9', '#d9ecff', '#dcf4da', '#fbe8c7', '#eadcff', '#d7f2f1', '#ffe0cc', '#e4e8ff'];

type TagDraft = {
  key: string;
  id: string | null;
  name: string;
  color: string;
};

function initialMonthState() {
  return {
    year: today.getFullYear(),
    month: today.getMonth() + 1
  };
}

function formatDateLabel(date: string) {
  return new Intl.DateTimeFormat('tr-TR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric'
  }).format(new Date(`${date}T00:00:00`));
}

function MarkdownPreview({ content }: { content: string }) {
  const safeContent = content.trim();

  if (!safeContent) {
    return <p className="markdown-empty">İçerik yok.</p>;
  }

  return (
    <div className="markdown-rendered">
      <ReactMarkdown>{safeContent}</ReactMarkdown>
    </div>
  );
}

export default function App() {
  const [{ year, month }, setMonthCursor] = useState(initialMonthState);
  const [isMonthPickerOpen, setIsMonthPickerOpen] = useState(false);
  const [pickerYear, setPickerYear] = useState(year);
  const [pickerMonth, setPickerMonth] = useState(month);
  const [tags, setTags] = useState<AgendaTag[]>([]);
  const [tagsLoading, setTagsLoading] = useState(true);
  const [tagsError, setTagsError] = useState<string | null>(null);
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);
  const [isTagPickerOpen, setIsTagPickerOpen] = useState(false);
  const [tagPickerSelection, setTagPickerSelection] = useState<string[]>([]);
  const [isTagManagerOpen, setIsTagManagerOpen] = useState(false);
  const [tagDrafts, setTagDrafts] = useState<TagDraft[]>([]);
  const [tagManagerSaving, setTagManagerSaving] = useState(false);
  const [tagManagerError, setTagManagerError] = useState<string | null>(null);
  const [calendar, setCalendar] = useState<CalendarMonth | null>(null);
  const [loadingCalendar, setLoadingCalendar] = useState(true);
  const [calendarError, setCalendarError] = useState<string | null>(null);
  const [selectedDay, setSelectedDay] = useState<CalendarDay | null>(null);
  const [selectedNotes, setSelectedNotes] = useState<AgendaNoteSummary[]>([]);
  const [selectedNote, setSelectedNote] = useState<AgendaNoteDetails | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [orderError, setOrderError] = useState(false);
  const [reordering, setReordering] = useState(false);
  const [saving, setSaving] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [originalTitle, setOriginalTitle] = useState('');
  const [originalContent, setOriginalContent] = useState('');
  const [originalTagIds, setOriginalTagIds] = useState<string[]>([]);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const [feedbackVisible, setFeedbackVisible] = useState(false);
  const feedbackTimers = useRef<number[]>([]);
  const yearWheelRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const monthWheelRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const pickerScrollFrame = useRef<number | null>(null);
  const tagDraftCounter = useRef(0);

  const yearOptions = useMemo(() => {
    const startYear = 2020;
    const endYear = Math.max(2030, year);
    return Array.from({ length: endYear - startYear + 1 }, (_, index) => startYear + index);
  }, [year]);

  const selectedNoteTags = useMemo(
    () => selectedNote?.tags ?? [],
    [selectedNote]
  );

  const draftSelectedTags = useMemo(
    () => selectedTagIds.map((tagId) => tags.find((tag) => tag.id === tagId)).filter((tag): tag is AgendaTag => tag !== undefined),
    [selectedTagIds, tags]
  );

  const composerVisibleTags = useMemo(
    () => (tags.length > 0 ? draftSelectedTags : selectedNoteTags),
    [draftSelectedTags, selectedNoteTags, tags.length]
  );

  async function loadTags() {
    setTagsLoading(true);
    setTagsError(null);

    try {
      const data = await fetchTags();
      setTags(data);
    } catch (error) {
      setTagsError(error instanceof Error ? error.message : 'Etiketler yüklenemedi.');
    } finally {
      setTagsLoading(false);
    }
  }

  useEffect(() => {
    void loadTags();
  }, []);

  function clearFeedbackTimers() {
    feedbackTimers.current.forEach((timerId) => window.clearTimeout(timerId));
    feedbackTimers.current = [];
  }

  function dismissFeedback() {
    if (!feedbackMessage) {
      return;
    }

    clearFeedbackTimers();
    setFeedbackVisible(false);

    const clearTimer = window.setTimeout(() => {
      setFeedbackMessage(null);
    }, 220);

    feedbackTimers.current.push(clearTimer);
  }

  function showFeedback(message: string) {
    clearFeedbackTimers();
    setFeedbackMessage(message);
    setFeedbackVisible(true);

    const hideTimer = window.setTimeout(() => {
      setFeedbackVisible(false);
      const clearTimer = window.setTimeout(() => {
        setFeedbackMessage(null);
      }, 220);
      feedbackTimers.current.push(clearTimer);
    }, 2200);

    feedbackTimers.current.push(hideTimer);
  }

  useEffect(() => {
    let active = true;

    async function loadCalendar() {
      setLoadingCalendar(true);
      setCalendarError(null);

      try {
        const data = await fetchCalendarMonth(year, month);
        if (active) {
          setCalendar(data);
        }
      } catch (error) {
        if (active) {
          setCalendarError(error instanceof Error ? error.message : 'Takvim yüklenemedi.');
        }
      } finally {
        if (active) {
          setLoadingCalendar(false);
        }
      }
    }

    void loadCalendar();

    return () => {
      active = false;
    };
  }, [year, month]);

  useEffect(() => {
    return () => {
      clearFeedbackTimers();
    };
  }, []);

  useEffect(() => {
    setSelectedDay(null);
    setSelectedNotes([]);
    setSelectedNote(null);
    setIsAdding(false);
    setIsEditing(false);
    setEditingNoteId(null);
    setTitle('');
    setContent('');
    setOriginalTitle('');
    setOriginalContent('');
    setFeedbackMessage(null);
    setFeedbackVisible(false);
  }, [year, month]);

  useEffect(() => {
    if (!selectedDay) {
      setSelectedNotes([]);
      setSelectedNote(null);
      setIsAdding(false);
      setIsEditing(false);
      setEditingNoteId(null);
      setTitle('');
      setContent('');
      setOriginalTitle('');
      setOriginalContent('');
      setFeedbackMessage(null);
      setFeedbackVisible(false);
      return;
    }

    const daySnapshot = selectedDay;

    let active = true;

    async function loadDayNotes() {
      try {
        const notes = await fetchNotesForDate(daySnapshot.date);
        if (active) {
          setSelectedNotes(notes);
          setSelectedNote(null);
          setIsAdding(false);
          setIsEditing(false);
          setEditingNoteId(null);
          setTitle('');
          setContent('');
          setOriginalTitle('');
          setOriginalContent('');
          setFeedbackMessage(null);
          setFeedbackVisible(false);
        }
      } catch {
        if (active) {
          setSelectedNotes(daySnapshot.notes);
        }
      }
    }

    void loadDayNotes();

    return () => {
      active = false;
    };
  }, [selectedDay]);

  const dayColumns = useMemo(
    () => calendar?.weekdayNames ?? ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'],
    [calendar]
  );

  const weeks = calendar?.weeks ?? [];

  function goToPreviousMonth() {
    setMonthCursor(({ year, month }) => (month === 1 ? { year: year - 1, month: 12 } : { year, month: month - 1 }));
  }

  function goToToday() {
    setMonthCursor(initialMonthState());
  }

  function goToNextMonth() {
    setMonthCursor(({ year, month }) => (month === 12 ? { year: year + 1, month: 1 } : { year, month: month + 1 }));
  }

  function openMonthPicker() {
    setPickerYear(year);
    setPickerMonth(month);
    setIsMonthPickerOpen(true);
  }

  function closeMonthPicker() {
    setIsMonthPickerOpen(false);
  }

  function applyMonthPickerSelection() {
    setMonthCursor({ year: pickerYear, month: pickerMonth });
    setIsMonthPickerOpen(false);
  }

  function createTagDraft(tag?: AgendaTag): TagDraft {
    tagDraftCounter.current += 1;

    return {
      key: `tag-draft-${tagDraftCounter.current}`,
      id: tag?.id ?? null,
      name: tag?.name ?? '',
      color: tag?.color ?? tagColorPalette[0]
    };
  }

  function openTagPicker() {
    setTagPickerSelection(selectedTagIds);
    setIsTagManagerOpen(false);
    setIsTagPickerOpen(true);
  }

  function closeTagPicker() {
    setIsTagPickerOpen(false);
    setTagPickerSelection([]);
  }

  function commitTagPickerSelection() {
    setSelectedTagIds((current) => Array.from(new Set([...current, ...tagPickerSelection])));
    closeTagPicker();
  }

  function toggleTagPickerTag(tagId: string) {
    setTagPickerSelection((current) =>
      current.includes(tagId) ? current.filter((item) => item !== tagId) : [...current, tagId]
    );
  }

  function removeSelectedTag(tagId: string) {
    setSelectedTagIds((current) => current.filter((currentTagId) => currentTagId !== tagId));
  }

  function openTagManager() {
    setTagPickerSelection([]);
    setIsTagPickerOpen(false);
    setTagManagerError(null);
    setTagDrafts(tags.map((tag) => createTagDraft(tag)));
    setIsTagManagerOpen(true);
  }

  function closeTagManager() {
    setIsTagManagerOpen(false);
    setTagManagerError(null);
  }

  function addTagDraft() {
    setTagDrafts((current) => [...current, createTagDraft()]);
  }

  function updateTagDraft(key: string, patch: Partial<Omit<TagDraft, 'key' | 'id'>>) {
    setTagDrafts((current) => current.map((draft) => (draft.key === key ? { ...draft, ...patch } : draft)));
  }

  function removeTagDraft(key: string) {
    setTagDrafts((current) => current.filter((draft) => draft.key !== key));
  }

  async function refreshSelectedNoteData() {
    if (!selectedDay) {
      return;
    }

    const notes = await fetchNotesForDate(selectedDay.date);
    setSelectedNotes(notes);

    if (selectedNote) {
      try {
        const details = await fetchNoteDetails(selectedNote.id);
        setSelectedNote(details);
      } catch {
        setSelectedNote(null);
      }
    }

    const refreshed = await fetchCalendarMonth(year, month);
    setCalendar(refreshed);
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

      const remainingTagIds = new Set(normalizedDrafts.filter((draft) => draft.id !== null).map((draft) => draft.id as string));

      await loadTags();
      setSelectedTagIds((current) => current.filter((tagId) => remainingTagIds.has(tagId)));
      await refreshSelectedNoteData();
      closeTagManager();
      showFeedback('Etiketler güncellendi.');
    } catch (error) {
      setTagManagerError(error instanceof Error ? error.message : 'Etiketler kaydedilemedi.');
    } finally {
      setTagManagerSaving(false);
    }
  }

  useEffect(() => {
    if (!isMonthPickerOpen) {
      return;
    }

    if (pickerScrollFrame.current !== null) {
      window.cancelAnimationFrame(pickerScrollFrame.current);
    }

    pickerScrollFrame.current = window.requestAnimationFrame(() => {
      const yearIndex = yearOptions.indexOf(pickerYear);
      const monthIndex = pickerMonth - 1;

      yearWheelRefs.current[yearIndex]?.scrollIntoView({ block: 'center' });
      monthWheelRefs.current[monthIndex]?.scrollIntoView({ block: 'center' });
    });

    return () => {
      if (pickerScrollFrame.current !== null) {
        window.cancelAnimationFrame(pickerScrollFrame.current);
        pickerScrollFrame.current = null;
      }
    };
  }, [isMonthPickerOpen, pickerYear, pickerMonth, yearOptions]);

  function openDay(day: CalendarDay) {
    setOrderError(false);
    setSelectedDay(day);
    setSelectedNote(null);
    setIsAdding(false);
    setIsEditing(false);
    setEditingNoteId(null);
    setSelectedTagIds([]);
    setFeedbackMessage(null);
    setFeedbackVisible(false);
  }

  async function reorderNotes(notes: AgendaNoteSummary[]) {
    if (!selectedDay || reordering || saving) return;
    const { date } = selectedDay;
    setOrderError(false);
    setReordering(true);
    setSelectedNotes(notes);
    try {
      await reorderAgendaNotes(date, notes.map(note => note.id));
      setCalendar(current => current && ({
        ...current,
        weeks: current.weeks.map(week => ({
          ...week,
          days: week.days.map(day => day.date === date ? { ...day, notes } : day)
        }))
      }));
    } catch {
      setSelectedNotes(selectedNotes);
      setOrderError(true);
    } finally {
      setReordering(false);
    }
  }

  async function openNote(note: AgendaNoteSummary) {
    try {
      const details = await fetchNoteDetails(note.id);
      setSelectedNote(details);
      setIsAdding(false);
      setIsEditing(false);
      setEditingNoteId(null);
      setSelectedTagIds([]);
      setFeedbackMessage(null);
      setFeedbackVisible(false);
    } catch {
      setSelectedNote({
        id: note.id,
        date: selectedDay?.date ?? '',
        title: note.title,
        content: note.contentPreview,
        tags: note.tags,
        createdAt: note.updatedAt,
        updatedAt: note.updatedAt
      });
      setIsAdding(false);
      setIsEditing(false);
      setEditingNoteId(null);
      setSelectedTagIds([]);
      setFeedbackMessage(null);
      setFeedbackVisible(false);
    }
  }

  function startCreateNote() {
    setSelectedNote(null);
    setIsAdding(true);
    setIsEditing(false);
    setEditingNoteId(null);
    setTitle('');
    setContent('');
    setOriginalTitle('');
    setOriginalContent('');
    setSelectedTagIds([]);
    setFeedbackMessage(null);
    setFeedbackVisible(false);
  }

  function startEditNote() {
    if (!selectedNote) {
      return;
    }

    setIsAdding(true);
    setIsEditing(true);
    setEditingNoteId(selectedNote.id);
    setTitle(selectedNote.title);
    setContent(selectedNote.content);
    setOriginalTitle(selectedNote.title);
    setOriginalContent(selectedNote.content);
    const ids = selectedNote.tags.map((tag) => tag.id);
    setSelectedTagIds(ids);
    setOriginalTagIds(ids);
    setFeedbackMessage(null);
    setFeedbackVisible(false);
  }

  useEffect(() => {
    if (!isMonthPickerOpen) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsMonthPickerOpen(false);
      }
    }

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isMonthPickerOpen]);

  function closeComposer() {
    setIsAdding(false);
    setIsEditing(false);
    setEditingNoteId(null);
    setTitle('');
    setContent('');
    setOriginalTitle('');
    setOriginalContent('');
    setSelectedTagIds([]);
    setOriginalTagIds([]);
  }

  async function handleDeleteNote(noteId: string, noteLabel: string) {
    const confirmed = window.confirm(`"${noteLabel}" notunu silmek istediğinize emin misiniz?`);

    if (!confirmed) {
      return;
    }

    setSaving(true);

    try {
      await deleteAgendaNote(noteId);

      if (selectedDay) {
        const notes = await fetchNotesForDate(selectedDay.date);
        setSelectedNotes(notes);
        const refreshed = await fetchCalendarMonth(year, month);
        setCalendar(refreshed);
      }

      setSelectedNote(null);
      setIsAdding(false);
      setIsEditing(false);
      setEditingNoteId(null);
      setTitle('');
      setContent('');
      setOriginalTitle('');
      setOriginalContent('');
      setSelectedTagIds([]);
      showFeedback('Not silindi.');
    } finally {
      setSaving(false);
    }
  }

  function tagIdsEqual(a: string[], b: string[]) {
    if (a.length !== b.length) return false;
    const sa = new Set(a);
    return b.every((x) => sa.has(x));
  }

  const isEditDirty =
    isEditing && (title !== originalTitle || content !== originalContent || !tagIdsEqual(selectedTagIds, originalTagIds));

  async function handleCreateNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!selectedDay) {
      return;
    }

    setSaving(true);

    try {
      if (isEditing && editingNoteId) {
        const updated = await updateAgendaNote(editingNoteId, {
          title,
          content,
          tagIds: selectedTagIds
        });

        setSelectedNote(updated);
      } else {
        await createAgendaNote({
          date: selectedDay.date,
          title,
          content,
          tagIds: selectedTagIds
        });
      }

      const notes = await fetchNotesForDate(selectedDay.date);
      setSelectedNotes(notes);
      setIsAdding(false);
      setIsEditing(false);
      setEditingNoteId(null);
      setTitle('');
      setContent('');
      setOriginalTitle('');
      setOriginalContent('');
      setSelectedTagIds([]);
      setOriginalTagIds([]);
      showFeedback('Değişiklikler kaydedildi.');

      const refreshed = await fetchCalendarMonth(year, month);
      setCalendar(refreshed);
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="app-shell">
      <section className="hero">
        <div className="hero-header-row">
          <div className="hero-copy-block">
            <h1>Dagile</h1>
            <p className="hero-copy">
              Etiket/blok bazlı Agile takip uygulaması.
            </p>
          </div>

          <button className="ghost-button hero-action-button" type="button" onClick={openTagManager} disabled={tagsLoading}>
            Etiketleri Düzenle
          </button>
        </div>
      </section>

      <section className="calendar-panel" aria-label="Aylık ajanda takvimi">
        <header className="calendar-header">
          <div>
            <button
              className="calendar-month-button"
              type="button"
              onClick={openMonthPicker}
              disabled={!calendar}
              aria-haspopup="dialog"
              aria-expanded={isMonthPickerOpen}
              aria-label="Ay ve yıl seç"
            >
              <span className="calendar-month-label">{calendar?.monthName ?? 'Yükleniyor'}</span>
              <span className="calendar-month-hint">Ay değiştir</span>
            </button>
          </div>
          <div className="month-controls">
            <button className="ghost-button" type="button" onClick={goToPreviousMonth}>
              Önceki
            </button>
            <button className="ghost-button" type="button" onClick={goToToday}>
              Bugün
            </button>
            <button className="ghost-button" type="button" onClick={goToNextMonth}>
              Sonraki
            </button>
          </div>
        </header>

        {isMonthPickerOpen && (
          <div className="month-picker-overlay" role="presentation" onClick={closeMonthPicker}>
            <aside
              className="month-picker-modal"
              role="dialog"
              aria-modal="true"
              aria-label="Ay seçici"
              onClick={(event) => event.stopPropagation()}
            >
              <header className="month-picker-header">
                <div>
                  <p className="modal-eyebrow">Tarih seç</p>
                  <h3>Ay ve yıl seç</h3>
                </div>
                <button className="modal-close" type="button" onClick={closeMonthPicker}>
                  ×
                </button>
              </header>

              <div className="month-picker-body">
                <section className="month-picker-column">
                  <h4>Yıllar</h4>
                  <div className="month-picker-wheel" aria-label="Yıl listesi">
                    {yearOptions.map((optionYear) => (
                      <button
                        key={optionYear}
                        ref={(element) => {
                          yearWheelRefs.current[optionYear - yearOptions[0]] = element;
                        }}
                        className={`month-picker-option ${pickerYear === optionYear ? 'active' : ''}`}
                        type="button"
                        onClick={() => setPickerYear(optionYear)}
                        aria-pressed={pickerYear === optionYear}
                      >
                        {optionYear}
                      </button>
                    ))}
                  </div>
                </section>

                <section className="month-picker-column">
                  <h4>Aylar</h4>
                  <div className="month-picker-wheel" aria-label="Ay listesi">
                    {monthNames.map((label, index) => {
                      const optionMonth = index + 1;

                      return (
                        <button
                          key={label}
                          ref={(element) => {
                            monthWheelRefs.current[index] = element;
                          }}
                          className={`month-picker-option ${pickerMonth === optionMonth ? 'active' : ''}`}
                          type="button"
                          onClick={() => setPickerMonth(optionMonth)}
                          aria-pressed={pickerMonth === optionMonth}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </section>
              </div>

              <footer className="month-picker-footer">
                <button className="ghost-button" type="button" onClick={closeMonthPicker}>
                  Vazgeç
                </button>
                <button className="primary-button" type="button" onClick={applyMonthPickerSelection}>
                  Git
                </button>
              </footer>
            </aside>
          </div>
        )}

        {loadingCalendar && <div className="status-box">Takvim yükleniyor...</div>}
        {calendarError && <div className="status-box error">{calendarError}</div>}

        {!loadingCalendar && !calendarError && calendar && (
          <>
            <div className="weekday-row" aria-hidden="true">
              {dayColumns.map((weekday) => (
                <div key={weekday}>{weekday}</div>
              ))}
            </div>

            <div className="calendar-grid">
              {weeks.flatMap((week, weekIndex) =>
                week.days.map((day) => (
                  <article
                    className={`day-card ${day.isCurrentMonth ? 'current' : 'muted'} ${selectedDay?.date === day.date ? 'selected' : ''}`}
                    key={`${weekIndex}-${day.date}`}
                    onClick={() => openDay(day)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        openDay(day);
                      }
                    }}
                  >
                    <header>
                      <span className="weekday-label">{day.dayName}</span>
                      <span className="day-number">{day.dayNumber}</span>
                    </header>

                    <div className="note-stack">
                      {day.notes.length > 0 ? (
                        <>
                          <button
                            className="note-chip"
                            type="button"
                            onClick={() => openDay(day)}
                          >
                            <span>{day.notes[0].title}</span>
                          </button>
                          {day.notes.length > 1 && <div className="note-more">+{day.notes.length - 1} not</div>}
                        </>
                      ) : (
                        <div className="empty-state">Not yok</div>
                      )}
                    </div>
                  </article>
                ))
              )}
            </div>
          </>
        )}
      </section>

      {selectedDay && (
        <div className="modal-overlay" role="presentation" onClick={() => !reordering && setSelectedDay(null)}>
          <aside className="note-modal" role="dialog" aria-modal="true" aria-label="Gün notları" onClick={(event) => event.stopPropagation()}>
            <header className="note-modal-header">
              <div>
                <p className="modal-eyebrow">Gün</p>
                <h3>{formatDateLabel(selectedDay.date)}</h3>
              </div>
              <button className="modal-close" type="button" onClick={() => !reordering && setSelectedDay(null)}>
                ×
              </button>
            </header>

            {feedbackMessage && (
              <div className={`feedback-banner ${feedbackVisible ? 'visible' : 'hidden'}`} role="status" aria-live="polite">
                <span>{feedbackMessage}</span>
                <button className="feedback-dismiss" type="button" onClick={dismissFeedback} aria-label="Uyarıyı kapat">
                  ×
                </button>
              </div>
            )}

            {isAdding ? (
              <div className="note-compose-view">
                <div className="note-pane-header">
                  <h4>{isEditing ? 'Notu düzenle' : 'Yeni not'}</h4>
                  <div className="note-editor-actions">
                    <button className="ghost-button" type="button" onClick={closeComposer}>
                      Geri
                    </button>
                    {isEditing && selectedNote && (
                      <button
                        className="icon-button danger"
                        type="button"
                        onClick={() => void handleDeleteNote(selectedNote.id, selectedNote.title)}
                        aria-label="Notu sil"
                        title="Sil"
                        disabled={saving || reordering}
                      >
                        <img src="/icons/trash.svg" alt="" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>

                <form className="note-form" onSubmit={handleCreateNote}>
                  <label>
                    Başlık
                    <input value={title} onChange={(event) => setTitle(event.target.value)} required maxLength={200} />
                  </label>
                  <div className="markdown-editor-wrap">
                    <label className="markdown-editor-label">
                      Not
                    </label>

                    <div className="markdown-editor-grid">
                      <textarea
                        value={content}
                        onChange={(event) => setContent(event.target.value)}
                        required
                        rows={12}
                        className="markdown-editor-input"
                        placeholder="# Başlık

- madde 1
- madde 2

**Kalın** metin, *italik* metin, [link](https://example.com)"
                      />

                      <div className="markdown-preview-panel">
                        <div className="markdown-preview-header">Önizleme</div>
                        <MarkdownPreview content={content} />
                      </div>
                    </div>
                  </div>

                  <div className="tag-section">
                    <div className="tag-section-header">
                      <h5>Etiketler</h5>
                      <button className="ghost-button tag-add-button" type="button" onClick={openTagPicker} disabled={tagsLoading || tags.length === 0}>
                        Ekle
                      </button>
                    </div>

                    {tagsError && <p className="tag-section-error">{tagsError}</p>}

                    {composerVisibleTags.length === 0 ? (
                      <div className="empty-state tag-empty">Henüz etiket eklenmedi.</div>
                    ) : (
                      <div className="tag-chip-row">
                        {composerVisibleTags.map((tag) => (
                          <div key={tag.id} className="tag-chip" style={{ backgroundColor: tag.color }}>
                            <span>{tag.name}</span>
                            <button
                              className="tag-chip-remove"
                              type="button"
                              onClick={() => removeSelectedTag(tag.id)}
                              aria-label={`${tag.name} etiketini kaldır`}
                              title="Kaldır"
                            >
                              ×
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <button className="primary-button" type="submit" disabled={saving || (isEditing && !isEditDirty)}>
                    <span className="button-icon">+</span>
                    {saving ? 'Kaydediliyor' : isEditing ? 'Değişiklikleri Kaydet' : 'Kaydet'}
                  </button>
                </form>
              </div>
            ) : (
              <div className="note-modal-body">
                <section className="note-list-pane">
                  <div className="note-pane-header">
                    <h4>Notlar</h4>
                    <button className="floating-add" type="button" onClick={startCreateNote} disabled={reordering} aria-label="Yeni not ekle">
                      +
                    </button>
                  </div>

                  {orderError && <div role="alert">Sıra kaydedilemedi. Günü yeniden açıp tekrar dene.</div>}
                  <NoteList
                    notes={selectedNotes}
                    selectedId={selectedNote?.id}
                    saving={saving || reordering}
                    onOpen={openNote}
                    onReorder={reorderNotes}
                  />
                </section>

                <section className="note-detail-pane">
                  <div className="note-pane-header note-detail-header">
                    <p className="modal-eyebrow">Detay</p>
                    {selectedNote && (
                      <div className="note-detail-actions">
                        <button className="ghost-button" type="button" onClick={startEditNote} disabled={reordering}>
                          Düzenle
                        </button>
                        <button
                          className="icon-button danger"
                          type="button"
                          onClick={() => void handleDeleteNote(selectedNote.id, selectedNote.title)}
                          aria-label="Notu sil"
                          title="Sil"
                          disabled={saving || reordering}
                        >
                          <img src="/icons/trash.svg" alt="" aria-hidden="true" />
                        </button>
                      </div>
                    )}
                  </div>
                  {selectedNote ? (
                    <article className="detail-card">
                      <h4>{selectedNote.title}</h4>
                      <p className="detail-meta">{formatDateLabel(selectedNote.date)}</p>
                      <div className="detail-content-scroll">
                        <div className="detail-content markdown-content">
                          <MarkdownPreview content={selectedNote.content} />
                        </div>
                      </div>

                      {selectedNoteTags.length > 0 && (
                        <div className="tag-section detail-tag-section">
                          <h5>Etiketler</h5>
                          <div className="tag-chip-row">
                            {selectedNoteTags.map((tag) => (
                              <div key={tag.id} className="tag-chip" style={{ backgroundColor: tag.color }}>
                                <span>{tag.name}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </article>
                  ) : (
                    <div className="empty-state detail-empty">Bir not seçince tam içerik burada görünecek.</div>
                  )}
                </section>
              </div>
            )}
          </aside>
        </div>
      )}

      {isTagPickerOpen && (
        <div className="tag-picker-overlay" role="presentation" onClick={closeTagPicker}>
          <aside className="tag-picker-modal" role="dialog" aria-modal="true" aria-label="Etiket seçici" onClick={(event) => event.stopPropagation()}>
            <header className="month-picker-header">
              <div>
                <p className="modal-eyebrow">Etiketler</p>
                <h3>Etiket ekle</h3>
              </div>
              <button className="modal-close" type="button" onClick={closeTagPicker}>
                ×
              </button>
            </header>

            <div className="tag-picker-body">
              {tags.length === 0 ? (
                <div className="empty-state">Henüz etiket yok.</div>
              ) : (
                <div className="tag-picker-list">
                  {tags.map((tag) => {
                    const selected = tagPickerSelection.includes(tag.id);

                    return (
                      <button
                        key={tag.id}
                        className={`tag-picker-option ${selected ? 'active' : ''}`}
                        type="button"
                        onClick={() => toggleTagPickerTag(tag.id)}
                        aria-pressed={selected}
                        style={{ backgroundColor: tag.color }}
                      >
                        <span>{tag.name}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <footer className="month-picker-footer">
              <button className="ghost-button" type="button" onClick={closeTagPicker}>
                Vazgeç
              </button>
              <button className="primary-button" type="button" onClick={commitTagPickerSelection}>
                Ekle
              </button>
            </footer>
          </aside>
        </div>
      )}

      {isTagManagerOpen && (
        <div className="tag-manager-overlay" role="presentation" onClick={closeTagManager}>
          <aside className="tag-manager-modal" role="dialog" aria-modal="true" aria-label="Etiketleri düzenle" onClick={(event) => event.stopPropagation()}>
            <header className="month-picker-header">
              <div>
                <p className="modal-eyebrow">Etiket ayarları</p>
                <h3>Etiketleri Düzenle</h3>
              </div>
              <button className="modal-close" type="button" onClick={closeTagManager}>
                ×
              </button>
            </header>

            {tagManagerError && <div className="status-box error">{tagManagerError}</div>}

            <div className="tag-manager-body">
              <div className="tag-manager-list">
                {tagDrafts.map((draft) => (
                  <div key={draft.key} className="tag-manager-row">
                    <input
                      className="tag-name-input"
                      type="text"
                      value={draft.name}
                      onChange={(event) => updateTagDraft(draft.key, { name: event.target.value })}
                      placeholder="Etiket adı"
                    />
                    <div className="tag-color-picker" role="radiogroup" aria-label={`${draft.name || 'Yeni etiket'} rengi`}>
                      {tagColorPalette.map((color) => (
                        <button
                          key={color}
                          className={`tag-color-swatch ${draft.color === color ? 'selected' : ''}`}
                          type="button"
                          style={{ backgroundColor: color }}
                          onClick={() => updateTagDraft(draft.key, { color })}
                          aria-pressed={draft.color === color}
                          aria-label={`${draft.name || 'Yeni etiket'} için renk ${color}`}
                        />
                      ))}
                    </div>
                    <button
                      className="icon-button danger"
                      type="button"
                      onClick={() => removeTagDraft(draft.key)}
                      aria-label="Etiketi sil"
                      title="Sil"
                    >
                      <img src="/icons/trash.svg" alt="" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>

              <button className="ghost-button tag-manager-add" type="button" onClick={addTagDraft}>
                Yeni etiket ekle
              </button>
            </div>

            <footer className="month-picker-footer">
              <button className="ghost-button" type="button" onClick={closeTagManager} disabled={tagManagerSaving}>
                Vazgeç
              </button>
              <button className="primary-button" type="button" onClick={() => void saveTagManager()} disabled={tagManagerSaving}>
                {tagManagerSaving ? 'Kaydediliyor' : 'Değişiklikleri Kaydet'}
              </button>
            </footer>
          </aside>
        </div>
      )}
    </main>
  );
}
