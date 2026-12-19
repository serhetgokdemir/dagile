import type { NoteSearchQuery, NoteSearchResult } from '../api';
import { ErrorNotice } from '../ErrorNotice';
import { SearchResultItem } from './SearchResultItem';

type Props = {
  result: NoteSearchResult | null;
  query: NoteSearchQuery;
  selectedId: string | null;
  onSelect: (id: string) => void;
  update: (patch: Partial<NoteSearchQuery>) => void;
  error: string | null;
  retry: () => void;
};

export function SearchResults({ result, query, selectedId, onSelect, update, error, retry }: Props) {
  const pages = result ? Math.ceil(result.totalCount / result.pageSize) : 0;
  const filtered = query.q.trim() || query.from || query.to || query.tagIds.length;
  return (
    <section className="search-results" aria-label="Arama sonuçları">
      <header className="search-results-header">
        <strong role="status">{result ? `${result.totalCount} sonuç` : error ? 'Sonuçlar' : 'Aranıyor…'}</strong>
        <select aria-label="Sıralama" value={query.sort}
          onChange={event => update({ sort: event.target.value === 'oldest' ? 'oldest' : 'newest' })}>
          <option value="newest">En yeni önce</option>
          <option value="oldest">En eski önce</option>
        </select>
      </header>

      {error && <ErrorNotice message={error} onRetry={retry} />}
      {result && (result.items.length ? (
        <div className="search-list">
          {result.items.map(note => (
            <SearchResultItem key={note.id} note={note} query={query.q} selected={selectedId === note.id} onSelect={onSelect} />
          ))}
        </div>
      ) : (
        <div className="search-placeholder">
          <strong>{filtered ? 'Eşleşen not bulunamadı.' : 'Henüz not yok.'}</strong>
          {filtered && <span>Arama metnini veya filtreleri değiştir.</span>}
        </div>
      ))}

      {result && pages > 1 && (
        <nav className="search-pages" aria-label="Sonuç sayfaları">
          <button className="ghost-button" type="button" disabled={result.page <= 1}
            onClick={() => update({ page: result.page - 1 })}>Önceki</button>
          <span>{result.page} / {pages}</span>
          <button className="ghost-button" type="button" disabled={result.page >= pages}
            onClick={() => update({ page: result.page + 1 })}>Sonraki</button>
        </nav>
      )}
    </section>
  );
}
