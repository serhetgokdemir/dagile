import { firstYear, lastYear } from './calendarRange';
import { useEffect, useRef, useState } from 'react';
import { readError } from '../http';
import { fetchCalendarMonth } from '../api';
import type { AgendaNoteSummary, CalendarDay, CalendarMonth } from '../api';

function initialMonthState() {
  const today = new Date();
  return {
    year: Math.min(lastYear, Math.max(firstYear, today.getFullYear())),
    month: today.getMonth() + 1
  };
}

export function useCalendar() {
  const [{ year, month, focusDate }, setMonthCursor] = useState<{
    year: number; month: number; focusDate?: string;
  }>(initialMonthState);
  const [retry, setRetry] = useState(0);
  const [calendar, setCalendar] = useState<CalendarMonth | null>(null);
  const [loadingCalendar, setLoadingCalendar] = useState(true);
  const [calendarError, setCalendarError] = useState<string | null>(null);
  const [selectedDay, setSelectedDay] = useState<CalendarDay | null>(null);

  const monthRequest = useRef(0);

  useEffect(() => {
    setSelectedDay(null);
    const request = ++monthRequest.current;

    async function loadCalendar() {
      setLoadingCalendar(true);
      setCalendarError(null);

      try {
        const data = await fetchCalendarMonth(year, month);
        if (request === monthRequest.current) {
          setCalendar(data);
        }
      } catch (error) {
        if (request === monthRequest.current) {
          setCalendar(null);
          setCalendarError(readError(error, 'Takvim yüklenemedi.'));
        }
      } finally {
        if (request === monthRequest.current) {
          setLoadingCalendar(false);
        }
      }
    }

    void loadCalendar();

    return () => {
      monthRequest.current++;
    };
  }, [year, month, retry]);

  function goToPreviousMonth() {
    setMonthCursor(current => {
      if (current.month > 1) return { year: current.year, month: current.month - 1 };
      return current.year === firstYear ? current : { year: current.year - 1, month: 12 };
    });
  }

  function goToToday() {
    setMonthCursor(initialMonthState());
  }

  function goToNextMonth() {
    setMonthCursor(current => {
      if (current.month < 12) return { year: current.year, month: current.month + 1 };
      return current.year === lastYear ? current : { year: current.year + 1, month: 1 };
    });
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
    const request = monthRequest.current;
    try {
      const refreshed = await fetchCalendarMonth(year, month);
      if (request !== monthRequest.current) return;
      setCalendar(refreshed);
      setCalendarError(null);
    } catch (error) {
      if (request === monthRequest.current) setCalendarError(readError(error, 'Takvim yenilenemedi.'));
      throw error;
    }
  }

  return {
    panel: {
      year, month, focusDate, calendar, loadingCalendar, calendarError: selectedDay ? null : calendarError,
      retryCalendar: () => setRetry(value => value + 1),
      goToPreviousMonth, goToToday, goToNextMonth, selectMonth: setMonthCursor,
      selectedDay, openDay: setSelectedDay
    },
    selectedDay, closeDay: () => setSelectedDay(null),
    showDate(date: string) {
      const [year, month] = date.split('-').map(Number);
      setMonthCursor({ year, month, focusDate: date });
      setRetry(value => value + 1);
    },
    updateDayNotes, refreshCalendar
  };
}
