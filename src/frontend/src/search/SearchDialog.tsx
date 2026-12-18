import { useEffect, useRef, useState } from 'react';
import { fetchNoteDetails, type AgendaNoteDetails } from '../api';
import { NoteDetails } from '../dayNotes/NoteDetails';
import { readError } from '../http';
import type { TagCatalog } from '../tags/useTags';
import { SearchFilters } from './SearchFilters';
import { SearchResults } from './SearchResults';
import { useNoteSearch } from './useNoteSearch';

function SearchDetail({ id }: { id: string }) {
  const [note, setNote] = useState<AgendaNoteDetails | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    fetchNoteDetails(id, signal).then(
      value => { if (!signal.aborted) setNote(value); },
      failure => { if (!signal.aborted) setError(readError(failure, 'Not yüklenemedi.')); }
    );
    return () => controller.abort();
  }, [id, attempt]);

  if (!note && !error) return <div className="search-placeholder" role="status">Not yükleniyor…</div>;

  return <NoteDetails selectedNote={note} busy={false} error={error ?? undefined} onRetry={() => {
    setError(null);
    setAttempt(value => value + 1);
  }} />;
}

type Props = {
  catalog: TagCatalog;
  onClose: () => void;
};

export function SearchDialog({ catalog, onClose }: Props) {
  const { query, update, clear, result, invalid, error, selectedId, setSelectedId, retry } = useNoteSearch();
  const dialog = useRef<HTMLElement>(null);
  const backButton = useRef<HTMLButtonElement>(null);
  const returnTarget = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (selectedId) {
      backButton.current?.focus({ preventScroll: true });
    } else {
      returnTarget.current?.focus();
      returnTarget.current = null;
    }
  }, [selectedId]);

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (event.isComposing) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      } else if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        dialog.current?.querySelector<HTMLInputElement>('input[type="search"]')?.select();
      }
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  function backToList() {
    returnTarget.current = dialog.current?.querySelector<HTMLButtonElement>('.search-item[aria-pressed="true"]') ?? null;
    setSelectedId(null);
  }

  return (
    <div className="modal-overlay search-overlay" role="presentation"
      onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
      <aside ref={dialog} className="note-modal search-dialog" role="dialog" aria-modal="true" aria-labelledby="search-title">
        <header className="search-header">
          <h2 id="search-title">Notlarda Ara</h2>
          <button className="modal-close" type="button" onClick={onClose} aria-label="Aramayı kapat">×</button>
        </header>
        <SearchFilters catalog={catalog} query={query} update={update} clear={clear} invalid={invalid} />
        {!invalid && (
          <div className="search-workspace" data-selected={!!selectedId}>
            <SearchResults result={result} query={query} update={update} error={error} retry={retry}
              selectedId={selectedId} onSelect={setSelectedId} />
            <div className="search-detail">
              {selectedId ? (
                <>
                  <button ref={backButton} type="button" className="search-back" onClick={backToList}>← Sonuçlara dön</button>
                  <SearchDetail key={selectedId} id={selectedId} />
                </>
              ) : (
                <div className="search-placeholder">
                  <svg width="48" height="48" viewBox="0 0 48 48" fill="none" aria-hidden="true">
                    <path d="M12 5h16l10 10v24a4 4 0 0 1-4 4H12a4 4 0 0 1-4-4V9a4 4 0 0 1 4-4Z" fill="var(--accent-soft)" />
                    <path d="M28 5v10h10M16 21h14m-14 6h14m-14 6h8" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                  <strong>Not detayı</strong>
                  <span>İçeriği görmek için listeden bir not seç.</span>
                </div>
              )}
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
