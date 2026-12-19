import { localDate } from '../calendar/calendarRange';
import { minDate, maxDate } from './useNoteSearch';

export function datePresets(today = new Date()) {
  const year = today.getFullYear();
  const month = today.getMonth();
  const day = today.getDate();
  const monday = day - (today.getDay() + 6) % 7;
  function range(label: string, start: number, end: number) {
    const from = localDate(new Date(year, month, start));
    const to = localDate(new Date(year, month, end));
    return { label, from: from < minDate ? minDate : from, to: to > maxDate ? maxDate : to };
  }
  return [
    range('Bugün', day, day),
    range('Dün', day - 1, day - 1),
    range('Bu hafta', monday, monday + 6),
    range('Bu ay', 1, new Date(year, month + 1, 0).getDate()),
    range('Son 7 gün', day - 6, day),
    range('Son 30 gün', day - 29, day)
  ].filter(({ from, to }) => from <= to);
}
