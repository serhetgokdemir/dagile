import { firstYear, lastYear, withinCalendar } from './calendarRange';
import { useEffect, useState } from 'react';
import { ErrorNotice } from '../ErrorNotice';
import { DayNotePreviews } from './DayNotePreviews';
import { MonthPicker } from './MonthPicker';
import type { useCalendar } from './useCalendar';

type Props = ReturnType<typeof useCalendar>['panel'];

function localDate(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function useToday() {
  const [today, setToday] = useState(() => localDate(new Date()));

  useEffect(() => {
    let timer: number;
    function refresh() {
      window.clearTimeout(timer);
      const now = new Date();
      setToday(localDate(now));
      const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      timer = window.setTimeout(refresh, midnight.getTime() - now.getTime());
    }

    refresh();
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);

  return today;
}

export function CalendarPanel({
  year, month, calendar, loadingCalendar, calendarError, retryCalendar,
  goToPreviousMonth, goToToday, goToNextMonth, selectMonth, selectedDay, openDay
}: Props) {
  const [isMonthPickerOpen, setIsMonthPickerOpen] = useState(false);
  const today = useToday();
  const dayColumns = calendar?.weekdayNames ?? ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];
  const weeks = calendar?.weeks ?? [];

  return (
    <section className="calendar-panel" aria-label="Aylık ajanda takvimi">
      <header className="calendar-header">
        <div>
          <button
            className="calendar-month-button"
            type="button"
            onClick={() => setIsMonthPickerOpen(true)}
            disabled={loadingCalendar}
            aria-haspopup="dialog"
            aria-expanded={isMonthPickerOpen}
            aria-label="Ay ve yıl seç"
          >
            <span className="calendar-month-label">{loadingCalendar ? 'Yükleniyor' : calendar?.monthName ?? `${month}/${year}`}</span>
            <span className="calendar-month-hint">Ay değiştir</span>
          </button>
        </div>
        <div className="month-controls">
          <button className="ghost-button" type="button" disabled={year === firstYear && month === 1} onClick={goToPreviousMonth}>
            Önceki
          </button>
          <button className="ghost-button" type="button" onClick={goToToday}>
            Bugün
          </button>
          <button className="ghost-button" type="button" disabled={year === lastYear && month === 12} onClick={goToNextMonth}>
            Sonraki
          </button>
        </div>
      </header>

      {isMonthPickerOpen && (
        <MonthPicker
          year={year}
          month={month}
          onSelect={selectMonth}
          onClose={() => setIsMonthPickerOpen(false)}
        />
      )}

      {loadingCalendar && <div className="status-box">Takvim yükleniyor...</div>}
      {calendarError && <ErrorNotice message={calendarError} onRetry={retryCalendar} />}

      {!loadingCalendar && !calendarError && calendar && (
        <>
          <div className="weekday-row" aria-hidden="true">
            {dayColumns.map((weekday, index) => (
              <div key={weekday}>
                <span className="weekday-full">{weekday}</span>
                <span className="weekday-short">{['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'][index]}</span>
              </div>
            ))}
          </div>

          <div className="calendar-grid">
            {weeks.flatMap((week, weekIndex) =>
              week.days.map((day) => !withinCalendar(day.date) ? (
                <article key={day.date} className="day-card muted" aria-hidden="true" inert />
              ) : (
                <article
                  className={`day-card ${day.isCurrentMonth ? 'current' : 'muted'} ${selectedDay?.date === day.date ? 'selected' : ''}`}
                  key={`${weekIndex}-${day.date}`}
                  aria-current={day.date === today ? 'date' : undefined}
                  aria-label={`${day.date} ${day.dayName}, ${day.notes.length} not`}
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

                  <DayNotePreviews notes={day.notes} />
                </article>
              ))
            )}
          </div>
        </>
      )}
    </section>
  );
}
