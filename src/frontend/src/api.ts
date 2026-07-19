export type AgendaNoteSummary = {
  id: string;
  title: string;
  contentPreview: string;
  updatedAt: string;
};

export type AgendaNoteDetails = {
  id: string;
  date: string;
  title: string;
  content: string;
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
};

export type UpdateAgendaNoteRequest = {
  title: string;
  content: string;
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