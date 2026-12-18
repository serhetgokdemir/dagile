import { act, render, renderHook, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import * as api from '../../src/api';
import { CalendarPanel } from '../../src/calendar/CalendarPanel';
import { useCalendar } from '../../src/calendar/useCalendar';
import { day } from '../fixtures';

vi.mock('../../src/api');

describe('calendar boundaries', () => {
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
