import { memo } from 'react';
import { highlight } from '../highlight';
import type { SearchResultItem as Item } from '../api';
import { formatDateLabel } from '../dayNotes/formatDateLabel';

type Props = {
  note: Item;
  query: string;
  selected: boolean;
  onSelect: (id: string) => void;
};

export const SearchResultItem = memo(function SearchResultItem({ note, query, selected, onSelect }: Props) {
  return (
    <button type="button" className="search-item" aria-pressed={selected} onClick={() => onSelect(note.id)}>
      <span className="search-item-heading">
        <strong>{highlight(note.title, query)}</strong>
        <time dateTime={note.date}>{formatDateLabel(note.date)}</time>
      </span>
      <span className="search-excerpt">{highlight(note.contentPreview, query)}</span>
      {note.tags.length > 0 && (
        <span className="search-item-tags">
          {note.tags.map(tag => <span key={tag.id} style={{ backgroundColor: tag.color }}>{tag.name}</span>)}
        </span>
      )}
    </button>
  );
});
