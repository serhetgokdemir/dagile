import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import type { AgendaTag } from '../api';

type Props = {
  tags: AgendaTag[];
  selectedTagIds: string[];
  onApply: (ids: string[]) => void;
  onClose: () => void;
};

export function TagPicker({ tags, selectedTagIds, onApply, onClose }: Props) {
  const [selection, setSelection] = useState(selectedTagIds);

  useEffect(() => {
    function escape(event: KeyboardEvent) {
      if (event.key !== 'Escape' || event.isComposing) return;
      event.stopPropagation();
      onClose();
    }
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, [onClose]);

  function commitTagPickerSelection() {
    onApply(Array.from(new Set([...selectedTagIds, ...selection])));
    onClose();
  }

  function toggleTagPickerTag(tagId: string) {
    setSelection(current =>
      current.includes(tagId) ? current.filter(id => id !== tagId) : [...current, tagId]
    );
  }

  return createPortal(
    <div className="tag-picker-overlay" role="presentation" onClick={onClose}>
      <aside className="tag-picker-modal" role="dialog" aria-modal="true" aria-label="Etiket seçici" onClick={(event) => event.stopPropagation()}>
        <header className="month-picker-header">
          <div>
            <p className="modal-eyebrow">Etiketler</p>
            <h3>Etiket ekle</h3>
          </div>
          <button className="modal-close" type="button" onClick={onClose}>
            ×
          </button>
        </header>

        <div className="tag-picker-body">
          {tags.length === 0 ? (
            <div className="empty-state">Henüz etiket yok.</div>
          ) : (
            <div className="tag-picker-list">
              {tags.map((tag) => {
                const selected = selection.includes(tag.id);

                return (
                  <button
                    key={tag.id}
                    className={`tag-picker-option ${selected ? 'active' : ''}`}
                    type="button"
                    onClick={() => toggleTagPickerTag(tag.id)}
                    aria-pressed={selected}
                    style={{ backgroundColor: tag.color }}
                  >
                    <span>{tag.name}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <footer className="month-picker-footer">
          <button className="ghost-button" type="button" onClick={onClose}>
            Vazgeç
          </button>
          <button className="primary-button" type="button" onClick={commitTagPickerSelection}>
            Ekle
          </button>
        </footer>
      </aside>
    </div>,
    document.body
  );
}
