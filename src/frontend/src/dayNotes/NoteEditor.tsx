import { useState } from 'react';
import type { AgendaNoteDetails, NoteDraft } from '../api';
import { ErrorNotice } from '../ErrorNotice';
import { TagChips } from '../tags/TagChips';
import { TagPicker } from '../tags/TagPicker';
import type { TagCatalog } from '../tags/useTags';
import { DeleteNoteButton } from './DeleteNoteButton';
import { MarkdownPreview } from './MarkdownPreview';

type Props = {
  note: AgendaNoteDetails | null;
  catalog: TagCatalog;
  saving: boolean;
  onBack: () => void;
  onDelete?: () => void;
  draft: NoteDraft;
  dirty: boolean;
  restored: boolean;
  onChange: (patch: Partial<NoteDraft>) => void;
  onSave: () => void;
};

export function NoteEditor({ note, catalog, saving, draft, dirty, restored, onChange, onBack, onDelete, onSave }: Props) {
  const { tags, tagsLoading, tagsError } = catalog;
  const { title, content, tagIds: selectedTagIds } = draft;
  const [isTagPickerOpen, setIsTagPickerOpen] = useState(false);
  const isEditing = note !== null;
  const availableTags = [...tags, ...(note?.tags ?? [])];
  const composerVisibleTags = selectedTagIds.map(id =>
    availableTags.find(tag => tag.id === id) ?? { id, name: 'Bulunamayan etiket', color: '#eee' }
  );

  function removeSelectedTag(id: string) {
    onChange({ tagIds: selectedTagIds.filter(tagId => tagId !== id) });
  }

  return (
    <div className="note-compose-view" inert={isTagPickerOpen}>
      <div className="note-pane-header">
        <h4>{isEditing ? 'Notu düzenle' : 'Yeni not'}</h4>
        <div className="note-editor-actions">
          <button className="ghost-button" type="button" onClick={onBack} disabled={saving}>
            Geri
          </button>
          {isEditing && onDelete && <DeleteNoteButton onDelete={onDelete} disabled={saving} />}
        </div>
      </div>

      {restored && <div role="status">Bu sekmedeki kaydedilmemiş taslak geri yüklendi.</div>}
      <form className="note-form" inert={saving} onSubmit={event => {
        event.preventDefault();
        if (!saving && dirty && !isTagPickerOpen) onSave();
      }}>
        <label>
          Başlık
          <input disabled={saving} value={title} onChange={(event) => onChange({ title: event.target.value })} required maxLength={200} />
        </label>
        <div className="markdown-editor-wrap">
          <label className="markdown-editor-label">
            Not
          </label>

          <div className="markdown-editor-grid">
            <textarea
              disabled={saving}
              value={content}
              onChange={(event) => onChange({ content: event.target.value })}
              required
              rows={12}
              className="markdown-editor-input"
              placeholder="# Başlık

- madde 1
- madde 2

**Kalın** metin, *italik* metin, [link](https://example.com)"
            />

            <div className="markdown-preview-panel">
              <div className="markdown-preview-header">Önizleme</div>
              <MarkdownPreview content={content} />
            </div>
          </div>
        </div>

        <div className="tag-section">
          <div className="tag-section-header">
            <h5>Etiketler</h5>
            <button className="ghost-button tag-add-button" type="button" onClick={() => setIsTagPickerOpen(true)} disabled={saving || tagsLoading || Boolean(tagsError) || tags.length === 0}>
              Ekle
            </button>
          </div>

          {tagsError && <ErrorNotice busy={saving} message={tagsError} onRetry={() => catalog.reloadTags()} retryLabel="Etiketleri yeniden yükle" />}

          {composerVisibleTags.length === 0 ? (
            <div className="empty-state tag-empty">Henüz etiket eklenmedi.</div>
          ) : (
            <TagChips tags={composerVisibleTags} onRemove={saving ? undefined : removeSelectedTag} />
          )}
        </div>

        <button className="primary-button" type="submit" disabled={saving || !dirty}>
          <span className="button-icon">+</span>
          {saving ? 'Kaydediliyor' : isEditing ? 'Değişiklikleri Kaydet' : 'Kaydet'}
        </button>
      </form>

      {isTagPickerOpen && !saving && (
        <TagPicker
          tags={tags}
          selectedTagIds={selectedTagIds}
          onApply={tagIds => onChange({ tagIds })}
          onClose={() => setIsTagPickerOpen(false)}
        />
      )}
    </div>
  );
}
