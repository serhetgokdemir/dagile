import { request } from './http';

export type AgendaTag = {
  id: string;
  name: string;
  color: string;
};

export type AgendaNoteSummary = {
  id: string;
  title: string;
  contentPreview: string;
  tags: AgendaTag[];
  updatedAt: string;
};

export type AgendaNoteDetails = {
  version: string;
  id: string;
  date: string;
  title: string;
  content: string;
  tags: AgendaTag[];
  createdAt: string;
  updatedAt: string;
};

export type CalendarDay = {
  date: string;
  dayName: string;
  dayNumber: number;
  isCurrentMonth: boolean;
  notes: AgendaNoteSummary[];
};

export type CalendarWeek = {
  days: CalendarDay[];
};

export type CalendarMonth = {
  year: number;
  month: number;
  monthName: string;
  weekdayNames: string[];
  weeks: CalendarWeek[];
};

export type NoteDraft = {
  title: string;
  content: string;
  tagIds: string[];
};

export type CreateAgendaNoteRequest = NoteDraft & { date: string; requestId: string };
export type UpdateAgendaNoteRequest = NoteDraft & { version: string };

export type AgendaTagDraft = {
  id: string | null;
  name: string;
  color: string;
};

export function fetchCalendarMonth(year: number, month: number) {
  return request<CalendarMonth>(`/api/calendar/month?year=${year}&month=${month}`);
}

export function fetchNotesForDate(date: string) {
  return request<AgendaNoteSummary[]>(`/api/dates/${date}/notes`);
}

export function fetchNoteDetails(id: string, signal?: AbortSignal) {
  return request<AgendaNoteDetails>(`/api/notes/${id}`, { signal });
}

export type NoteSearchQuery = {
  q: string;
  from: string;
  to: string;
  tagIds: string[];
  sort: 'newest' | 'oldest';
  page: number;
};

export type SearchResultItem = AgendaNoteSummary & { date: string };

export type NoteSearchResult = {
  items: SearchResultItem[];
  totalCount: number;
  page: number;
  pageSize: number;
};

export function searchNotes(query: NoteSearchQuery, signal: AbortSignal) {
  const params = new URLSearchParams({ page: String(query.page), pageSize: '25', sort: query.sort });
  if (query.q.trim()) params.set('q', query.q.trim());
  if (query.from) params.set('from', query.from);
  if (query.to) params.set('to', query.to);
  for (const id of query.tagIds) params.append('tagIds', id);
  return request<NoteSearchResult>(`/api/notes/search?${params}`, { signal });
}

export function fetchTags() {
  return request<AgendaTag[]>(`/api/tags`);
}

export function createAgendaNote(payload: CreateAgendaNoteRequest) {
  return request<AgendaNoteDetails>(`/api/notes`, {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export function updateAgendaNote(id: string, payload: UpdateAgendaNoteRequest) {
  return request<AgendaNoteDetails>(`/api/notes/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload)
  });
}

export function deleteAgendaNote(id: string, version: string) {
  return request<void>(`/api/notes/${id}?version=${encodeURIComponent(version)}`, { method: 'DELETE', noContent: true });
}

export function saveAgendaTags(original: AgendaTag[], tags: AgendaTagDraft[]) {
  return request<void>('/api/tags', {
    method: 'PUT',
    noContent: true,
    body: JSON.stringify({ original, tags })
  });
}

export function reorderAgendaNotes(date: string, ids: string[]) {
  return request<boolean>(`/api/dates/${date}/notes/order`, {
    method: 'PUT',
    body: JSON.stringify(ids)
  });
}
