import { act, render, renderHook, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import * as api from '../../src/api';
import { CalendarPanel } from '../../src/calendar/CalendarPanel';
import { useCalendar } from '../../src/calendar/useCalendar';
import { day } from '../fixtures';

vi.mock('../../src/api');

describe('calendar boundaries', () => {
  it('moves the current date marker at local midnight across a year boundary', async () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date(2026, 11, 31, 23, 59, 59));
      vi.mocked(api.fetchCalendarMonth).mockResolvedValue({
        year: 2026, month: 12, monthName: 'Aralık', weekdayNames: ['Perşembe', 'Cuma'],
        weeks: [{ days: [
          { ...day([]), date: '2026-12-31', dayNumber: 31 },
          { ...day([]), date: '2027-01-01', dayNumber: 1, isCurrentMonth: false }
        ] }]
      });
      const { result } = renderHook(useCalendar);
      await act(async () => { await Promise.resolve(); });
      render(<CalendarPanel {...result.current.panel} />);
      const current = () => screen.getByRole('button', { current: 'date' });
      expect(current().getAttribute('aria-label')).toContain('2026-12-31');
      act(() => vi.advanceTimersByTime(1000));
      expect(current().getAttribute('aria-label')).toContain('2027-01-01');
      act(() => vi.advanceTimersByTime(86400000));
      expect(screen.queryByRole('button', { current: 'date' })).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it.each([
    { year: 1900, month: 1, button: 'Önceki' },
    { year: 2100, month: 12, button: 'Sonraki' }
  ])('stops navigation at $year/$month', async ({ year, month, button }) => {
    const calendar = {
      year, month, monthName: 'Ay', weekdayNames: ['Cuma'],
      weeks: [{ days: [
        { ...day([]), date: '2100-12-31' },
        { ...day([]), date: '2101-01-01', isCurrentMonth: false }
      ] }]
    };
    vi.mocked(api.fetchCalendarMonth).mockResolvedValue(calendar);
    const { result } = renderHook(useCalendar);
    act(() => result.current.panel.selectMonth({ year, month }));
    await waitFor(() => expect(result.current.panel.loadingCalendar).toBe(false));
    act(() => {
      if (month === 1) result.current.panel.goToPreviousMonth();
      else result.current.panel.goToNextMonth();
    });
    expect(result.current.panel.year).toBe(year);
    render(<CalendarPanel {...result.current.panel} />);
    expect(screen.getByRole<HTMLButtonElement>('button', { name: button }).disabled).toBe(true);
    expect(screen.queryByRole('button', { name: /2101-01-01/ })).toBeNull();
    expect(screen.getByRole('button', { name: /2100-12-31/ })).toBeTruthy();
  });
});
