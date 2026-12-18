import { useEffect, useState } from 'react';
import { searchNotes, type NoteSearchQuery, type NoteSearchResult } from '../api';
import { firstYear, lastYear } from '../calendar/calendarRange';
import { readError } from '../http';
import { useDebounce } from './useDebounce';

const initialQuery: NoteSearchQuery = { q: '', from: '', to: '', tagIds: [], sort: 'newest', page: 1 };

export const minDate = `${firstYear}-01-01`;
export const maxDate = `${lastYear}-12-31`;

function dateError({ from, to }: NoteSearchQuery) {
  if ([from, to].some(date => date && (date < minDate || date > maxDate || date.length !== 10))) {
    return `Yıl ${firstYear} ile ${lastYear} arasında olmalı.`;
  }
  if (from && to && from > to) return 'Başlangıç tarihi bitiş tarihinden sonra olamaz.';
  return null;
}

export function useNoteSearch() {
  const [query, setQuery] = useState(initialQuery);
  const [result, setResult] = useState<NoteSearchResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const settledText = useDebounce(query.q, 300);
  const pending = !!query.q && query.q !== settledText;
  const invalid = dateError(query);

  useEffect(() => {
    if (invalid || pending) return;
    const controller = new AbortController();
    const { signal } = controller;
    searchNotes(query, signal).then(data => {
      if (signal.aborted) return;
      const last = Math.max(1, Math.ceil(data.totalCount / data.pageSize));
      if (query.page > last) {
        setQuery({ ...query, page: last });
        return;
      }
      setResult(data);
    }, failure => {
      if (!signal.aborted) setError(readError(failure, 'Notlar aranamadı.'));
    });
    return () => controller.abort();
  }, [query, pending, invalid]);

  function update(patch: Partial<NoteSearchQuery>) {
    setSelectedId(null);
    setError(null);
    setResult(null);
    setQuery(current => ({ ...current, page: 1, ...patch }));
  }

  return {
    query, result, invalid, error, selectedId, setSelectedId, update,
    clear: () => update(initialQuery),
    retry: () => update({ page: query.page })
  };
}
