import { useEffect, useState } from 'react';
import { fetchCalendarMonth } from '../api';
import type { AgendaNoteSummary, CalendarDay, CalendarMonth } from '../api';

function initialMonthState() {
  const today = new Date();
  return {
    year: today.getFullYear(),
    month: today.getMonth() + 1
  };
}

export function useCalendar() {
  const [{ year, month }, setMonthCursor] = useState(initialMonthState);
  const [calendar, setCalendar] = useState<CalendarMonth | null>(null);
  const [loadingCalendar, setLoadingCalendar] = useState(true);
  const [calendarError, setCalendarError] = useState<string | null>(null);
  const [selectedDay, setSelectedDay] = useState<CalendarDay | null>(null);

  useEffect(() => {
    setSelectedDay(null);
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

  function goToPreviousMonth() {
    setMonthCursor(({ year, month }) => (month === 1 ? { year: year - 1, month: 12 } : { year, month: month - 1 }));
  }

  function goToToday() {
    setMonthCursor(initialMonthState());
  }

  function goToNextMonth() {
    setMonthCursor(({ year, month }) => (month === 12 ? { year: year + 1, month: 1 } : { year, month: month + 1 }));
  }

  function updateDayNotes(date: string, notes: AgendaNoteSummary[]) {
    setCalendar(current => current && ({
      ...current,
      weeks: current.weeks.map(week => ({
        ...week,
        days: week.days.map(day => day.date === date ? { ...day, notes } : day)
      }))
    }));
  }

  async function refreshCalendar() {
    const refreshed = await fetchCalendarMonth(year, month);
    setCalendar(current => current?.year === year && current.month === month ? refreshed : current);
  }

  return {
    panel: {
      year, month, calendar, loadingCalendar, calendarError,
      goToPreviousMonth, goToToday, goToNextMonth, selectMonth: setMonthCursor,
      selectedDay, openDay: setSelectedDay
    },
    selectedDay, closeDay: () => setSelectedDay(null),
    updateDayNotes, refreshCalendar
  };
}
