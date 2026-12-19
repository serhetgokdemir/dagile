import { useEffect, useMemo, useRef, useState } from 'react';
import type { NoteSearchQuery } from '../api';
import { ErrorNotice } from '../ErrorNotice';
import { TagChips } from '../tags/TagChips';
import type { TagCatalog } from '../tags/useTags';
import { useToday } from '../calendar/useToday';
import { datePresets } from './datePresets';
import { SearchIcon } from './SearchIcon';
import { maxDate, minDate } from './useNoteSearch';

type Props = {
  catalog: TagCatalog;
  query: NoteSearchQuery;
  update: (patch: Partial<NoteSearchQuery>) => void;
  clear: () => void;
  invalid: string | null;
};

export function SearchFilters({ catalog, query, update, clear, invalid }: Props) {
  const { tags, tagsLoading, tagsError } = catalog;
  const today = useToday();
  const presets = useMemo(() => datePresets(new Date(today + 'T12:00:00')), [today]);
  const [open, setOpen] = useState(false);
  const picker = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const selected = tags.filter(tag => query.tagIds.includes(tag.id));
  const active = Boolean(query.q || query.from || query.to || selected.length || query.sort !== 'newest');

  useEffect(() => {
    if (!open) return;
    function dismiss(event: Event) {
      if (!picker.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('focusin', dismiss);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('focusin', dismiss);
    };
  }, [open]);

  function toggleTag(id: string) {
    const { tagIds } = query;
    update({ tagIds: tagIds.includes(id) ? tagIds.filter(value => value !== id) : [...tagIds, id] });
  }

  return (
    <section className="search-filters" aria-label="Arama filtreleri">
      <div className="search-field">
        <SearchIcon />
        <input autoFocus ref={input} type="search" aria-label="Notlarda ara" placeholder="Başlıkta veya içerikte ara…"
          value={query.q} onChange={event => update({ q: event.target.value })} />
        {query.q && (
          <button type="button" aria-label="Arama metnini temizle" onClick={() => {
            update({ q: '' });
            input.current?.focus();
          }}>×</button>
        )}
      </div>

      <div className="search-filter-row">
        <label>Başlangıç tarihi
          <input type="date" min={minDate} max={maxDate} value={query.from} aria-invalid={!!invalid}
            onChange={event => update({ from: event.target.value })} />
        </label>
        <label>Bitiş tarihi
          <input type="date" min={minDate} max={maxDate} value={query.to} aria-invalid={!!invalid}
            onChange={event => update({ to: event.target.value })} />
        </label>
        <div className="search-tag-filter" ref={picker}
          onKeyDown={event => {
            if (event.key === 'Escape' && open) {
              event.stopPropagation();
              setOpen(false);
              toggle.current?.focus();
            }
          }}>
          <span id="search-tag-label">Etiketler</span>
          <button type="button" ref={toggle} aria-expanded={open} aria-labelledby="search-tag-label search-tag-value"
            disabled={tagsLoading || !!tagsError || !tags.length} onClick={() => setOpen(!open)}>
            <span id="search-tag-value">{tagsLoading ? 'Yükleniyor…' : !tags.length ? 'Etiket yok' :
              selected.length ? `${selected.length} etiket seçildi` : 'Etiket seç'}</span>
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16">
              <path d="m3 6 5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.6" />
            </svg>
          </button>
          {open && (
            <div className="search-tag-options" role="group" aria-label="Etiket seçimi">
              <p>Seçilenlerden biri yeterli</p>
              {tags.map(tag => (
                <label key={tag.id}>
                  <input type="checkbox" checked={query.tagIds.includes(tag.id)} onChange={() => toggleTag(tag.id)} />
                  <span style={{ backgroundColor: tag.color }}>{tag.name}</span>
                </label>
              ))}
            </div>
          )}
        </div>
        <button className="search-reset" type="button" disabled={!active} onClick={() => {
          clear();
          input.current?.focus();
        }}>Filtreleri temizle</button>
      </div>

      <div className="search-presets" role="group" aria-label="Hızlı tarih seçimi">
        {presets.map(({ label, from, to }) => {
          const active = query.from === from && query.to === to;
          return <button type="button" key={label} aria-pressed={active}
            onClick={() => update(active ? { from: '', to: '' } : { from, to })}>{label}</button>;
        })}
      </div>

      {selected.length > 0 && <TagChips tags={selected} onRemove={toggleTag} />}
      {invalid && <ErrorNotice message={invalid} />}
      {tagsError && <ErrorNotice message={tagsError} onRetry={() => catalog.reloadTags()} retryLabel="Etiketleri yeniden yükle" />}
    </section>
  );
}
