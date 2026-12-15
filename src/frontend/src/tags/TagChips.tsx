import type { AgendaTag } from '../api';

type Props = {
  tags: AgendaTag[];
  onRemove?: (id: string) => void;
};

export function TagChips({ tags, onRemove }: Props) {
  return (
    <div className="tag-chip-row">
      {tags.map((tag) => (
        <div key={tag.id} className="tag-chip" style={{ backgroundColor: tag.color }}>
          <span>{tag.name}</span>
          {onRemove && (
            <button
              className="tag-chip-remove"
              type="button"
              onClick={() => onRemove(tag.id)}
              aria-label={`${tag.name} etiketini kaldır`}
              title="Kaldır"
            >
              ×
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
