import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { createAgendaNote, deleteAgendaNote, fetchCalendarMonth, fetchNoteDetails, fetchNotesForDate, updateAgendaNote } from './api';
import type { AgendaNoteDetails, AgendaNoteSummary, CalendarDay, CalendarMonth } from './api';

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

export default function App() {
  const [{ year, month }, setMonthCursor] = useState(initialMonthState);
  const [isMonthPickerOpen, setIsMonthPickerOpen] = useState(false);
  const [pickerYear, setPickerYear] = useState(year);
  const [pickerMonth, setPickerMonth] = useState(month);
  const [calendar, setCalendar] = useState<CalendarMonth | null>(null);
  const [loadingCalendar, setLoadingCalendar] = useState(true);
  const [calendarError, setCalendarError] = useState<string | null>(null);
  const [selectedDay, setSelectedDay] = useState<CalendarDay | null>(null);
  const [selectedNotes, setSelectedNotes] = useState<AgendaNoteSummary[]>([]);
  const [selectedNote, setSelectedNote] = useState<AgendaNoteDetails | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [originalTitle, setOriginalTitle] = useState('');
  const [originalContent, setOriginalContent] = useState('');
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const [feedbackVisible, setFeedbackVisible] = useState(false);
  const feedbackTimers = useRef<number[]>([]);
  const yearWheelRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const monthWheelRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const pickerScrollFrame = useRef<number | null>(null);

  const yearOptions = useMemo(() => {
    const startYear = 2020;
    const endYear = Math.max(2030, year);
    return Array.from({ length: endYear - startYear + 1 }, (_, index) => startYear + index);
  }, [year]);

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
    setSelectedDay(day);
    setSelectedNote(null);
    setIsAdding(false);
    setIsEditing(false);
    setEditingNoteId(null);
    setFeedbackMessage(null);
    setFeedbackVisible(false);
  }

  async function openNote(note: AgendaNoteSummary) {
    try {
      const details = await fetchNoteDetails(note.id);
      setSelectedNote(details);
      setIsAdding(false);
      setIsEditing(false);
      setEditingNoteId(null);
      setFeedbackMessage(null);
      setFeedbackVisible(false);
    } catch {
      setSelectedNote({
        id: note.id,
        date: selectedDay?.date ?? '',
        title: note.title,
        content: note.contentPreview,
        createdAt: note.updatedAt,
        updatedAt: note.updatedAt
      });
      setIsAdding(false);
      setIsEditing(false);
      setEditingNoteId(null);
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
      showFeedback('Not silindi.');
    } finally {
      setSaving(false);
    }
  }

  const isEditDirty = isEditing && (title !== originalTitle || content !== originalContent);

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
          content
        });

        setSelectedNote(updated);
      } else {
        await createAgendaNote({
          date: selectedDay.date,
          title,
          content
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
        <br></br>
        <h1>D'Agile</h1>
        <p className="hero-copy">
          Müşteri İlişkileri Yönetimi birimi için Agile takip uygulaması.
        </p>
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
        <div className="modal-overlay" role="presentation" onClick={() => setSelectedDay(null)}>
          <aside className="note-modal" role="dialog" aria-modal="true" aria-label="Gün notları" onClick={(event) => event.stopPropagation()}>
            <header className="note-modal-header">
              <div>
                <p className="modal-eyebrow">Gün</p>
                <h3>{formatDateLabel(selectedDay.date)}</h3>
              </div>
              <button className="modal-close" type="button" onClick={() => setSelectedDay(null)}>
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
                        disabled={saving}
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
                  <label>
                    Not
                    <textarea value={content} onChange={(event) => setContent(event.target.value)} required rows={9} />
                  </label>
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
                    <button className="floating-add" type="button" onClick={startCreateNote} aria-label="Yeni not ekle">
                      +
                    </button>
                  </div>

                  <div className="note-list">
                    {selectedNotes.length === 0 && <div className="empty-state">Bu gün için not yok.</div>}

                    {selectedNotes.map((note) => (
                      <button
                        className={`note-list-item ${selectedNote?.id === note.id ? 'active' : ''}`}
                        type="button"
                        key={note.id}
                        onClick={() => void openNote(note)}
                      >
                        <strong>{note.title}</strong>
                        <span>{note.contentPreview}</span>
                      </button>
                    ))}
                  </div>
                </section>

                <section className="note-detail-pane">
                  <div className="note-pane-header note-detail-header">
                    <p className="modal-eyebrow">Detay</p>
                    {selectedNote && (
                      <div className="note-detail-actions">
                        <button className="ghost-button" type="button" onClick={startEditNote}>
                          Düzenle
                        </button>
                        <button
                          className="icon-button danger"
                          type="button"
                          onClick={() => void handleDeleteNote(selectedNote.id, selectedNote.title)}
                          aria-label="Notu sil"
                          title="Sil"
                          disabled={saving}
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
                        <p className="detail-content">{selectedNote.content}</p>
                      </div>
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
    </main>
  );
}
