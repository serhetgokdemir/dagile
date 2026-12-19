import { useEffect, useRef } from 'react';
import { ErrorNotice } from '../ErrorNotice';
import { NoteEditor } from '../dayNotes/NoteEditor';
import { NoteDetails } from '../dayNotes/NoteDetails';
import type { TagCatalog } from '../tags/useTags';
import { SearchFilters } from './SearchFilters';
import { SearchResults } from './SearchResults';
import { useNoteSearch } from './useNoteSearch';
import { useSearchDetail } from './useSearchDetail';

type Props = {
  catalog: TagCatalog;
  onClose: () => void;
  onShowDate: (date: string) => void;
  onSaved: () => void;
};

export function SearchDialog({ catalog, onClose, onShowDate, onSaved }: Props) {
  const search = useNoteSearch();
  const { query, update, clear, result, invalid, error, selectedId, setSelectedId, retry } = search;
  const detail = useSearchDetail(selectedId, () => {
    search.refreshAfterSave();
    onSaved();
  });
  const { note, editor, saving, discard } = detail;
  const editing = !!editor.draft;

  const dialog = useRef<HTMLElement>(null);
  const backButton = useRef<HTMLButtonElement>(null);
  const returnTarget = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (editing) {
      dialog.current?.querySelector<HTMLInputElement>('.note-form input')?.focus();
    } else if (selectedId) {
      backButton.current?.focus({ preventScroll: true });
    } else {
      returnTarget.current?.focus();
      returnTarget.current = null;
    }
  }, [selectedId, editing]);

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (event.isComposing) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        if (editing) discard();
        else onClose();
      } else if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        if (!editing) dialog.current?.querySelector<HTMLInputElement>('input[type="search"]')?.select();
      }
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose, editing, discard]);

  function close() {
    if (discard()) onClose();
  }

  function backToList() {
    returnTarget.current = dialog.current?.querySelector<HTMLButtonElement>('.search-item[aria-pressed="true"]') ?? null;
    setSelectedId(null);
  }

  return (
    <div className="modal-overlay search-overlay" role="presentation"
      onClick={event => { if (event.target === event.currentTarget) close(); }}>
      <aside ref={dialog} className="note-modal search-dialog" role="dialog" aria-modal="true" aria-labelledby="search-title">
        <header className="search-header">
          <h2 id="search-title">Notlarda Ara</h2>
          {search.saved && !editing && <span className="search-saved" role="status">Kaydedildi</span>}
          <button className="modal-close" type="button" onClick={close} disabled={saving} aria-label="Aramayı kapat">×</button>
        </header>
        {detail.saveError && <ErrorNotice message={detail.saveError} />}
        {editor.draft && note && (
          <NoteEditor note={note} catalog={catalog} saving={saving} draft={editor.draft} dirty={editor.dirty}
            restored={editor.restored} onChange={editor.change} onBack={discard} onSave={detail.save} />
        )}
        <div className="search-browser" hidden={editing} data-selected={!!selectedId}>
          <SearchFilters catalog={catalog} query={query} update={update} clear={clear} invalid={invalid} />
          {!invalid && (
            <div className="search-workspace">
              <SearchResults result={result} query={query} update={update} error={error} retry={retry}
                selectedId={selectedId} onSelect={setSelectedId} />
              <div className="search-detail">
                {selectedId ? (
                  <>
                    <button ref={backButton} type="button" className="search-back" onClick={backToList}>← Sonuçlara dön</button>
                    {!note && !detail.error ? (
                      <div className="search-placeholder" role="status">Not yükleniyor…</div>
                    ) : (
                      <NoteDetails selectedNote={note} busy={!result} error={detail.error} onRetry={detail.retry}
                        query={query.q} onEdit={() => { if (note) editor.start(note); }}
                        onShowDate={() => { if (note) onShowDate(note.date); }} />
                    )}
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
        </div>
      </aside>
    </div>
  );
}
