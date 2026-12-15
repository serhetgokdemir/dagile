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

export type CreateAgendaNoteRequest = {
  date: string;
  title: string;
  content: string;
  tagIds: string[];
};

export type UpdateAgendaNoteRequest = {
  title: string;
  content: string;
  tagIds: string[];
};

export type CreateAgendaTagRequest = {
  name: string;
  color: string;
};

export type UpdateAgendaTagRequest = {
  name: string;
  color: string;
};

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {})
    },
    ...init
  });

  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }

  return (await response.json()) as T;
}

export function fetchCalendarMonth(year: number, month: number) {
  return request<CalendarMonth>(`/api/calendar/month?year=${year}&month=${month}`);
}

export function fetchNotesForDate(date: string) {
  return request<AgendaNoteSummary[]>(`/api/dates/${date}/notes`);
}

export function fetchNoteDetails(id: string) {
  return request<AgendaNoteDetails>(`/api/notes/${id}`);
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

export function deleteAgendaNote(id: string) {
  return fetch(`/api/notes/${id}`, {
    method: 'DELETE'
  }).then((response) => {
    if (!response.ok) {
      throw new Error(`Request failed: ${response.status}`);
    }
  });
}

export function createAgendaTag(payload: CreateAgendaTagRequest) {
  return request<AgendaTag>(`/api/tags`, {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export function updateAgendaTag(id: string, payload: UpdateAgendaTagRequest) {
  return request<AgendaTag>(`/api/tags/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload)
  });
}

export function deleteAgendaTag(id: string) {
  return fetch(`/api/tags/${id}`, {
    method: 'DELETE'
  }).then((response) => {
    if (!response.ok) {
      throw new Error(`Request failed: ${response.status}`);
    }
  });
}
export function reorderAgendaNotes(date: string, ids: string[]) {
  return request<boolean>(`/api/dates/${date}/notes/order`, {
    method: 'PUT',
    body: JSON.stringify(ids)
  });
}
