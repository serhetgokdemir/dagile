import type { AgendaNoteDetails, AgendaNoteSummary, AgendaTag, CalendarDay } from '../src/api';

export const date = '2026-12-16';

export function tag(id: string): AgendaTag {
  return { id, name: id, color: '#f7d7d9' };
}

export function summary(id: string): AgendaNoteSummary {
  return { id, title: id, contentPreview: 'Özet', tags: [], updatedAt: '2026-12-16T09:00:00Z' };
}

export function details(id: string): AgendaNoteDetails {
  const { title, updatedAt } = summary(id);
  return { id, version: `version-${id}`, title, date, content: '**Tam metin**', tags: [], createdAt: updatedAt, updatedAt };
}

export function day(notes: AgendaNoteSummary[]): CalendarDay {
  return { date, dayName: 'Çarşamba', dayNumber: 16, isCurrentMonth: true, notes };
}
