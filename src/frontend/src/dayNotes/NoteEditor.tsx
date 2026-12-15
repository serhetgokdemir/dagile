import { useState } from 'react';
import type { AgendaNoteDetails, AgendaTag, UpdateAgendaNoteRequest } from '../api';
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
  onDelete: () => void;
  onSave: (draft: UpdateAgendaNoteRequest) => void;
};

export function NoteEditor({ note, catalog, saving, onBack, onDelete, onSave }: Props) {
  const { tags, tagsLoading, tagsError } = catalog;
  const [title, setTitle] = useState(note?.title ?? '');
  const [content, setContent] = useState(note?.content ?? '');
  const [selectedTagIds, setSelectedTagIds] = useState(() => note?.tags.map(tag => tag.id) ?? []);
  const [isTagPickerOpen, setIsTagPickerOpen] = useState(false);
  const isEditing = note !== null;
  const unchanged = note && title === note.title && content === note.content &&
    selectedTagIds.length === note.tags.length && note.tags.every(tag => selectedTagIds.includes(tag.id));
  const availableTags = [...tags, ...(note?.tags ?? [])];
  const composerVisibleTags = selectedTagIds
    .map(id => availableTags.find(tag => tag.id === id))
    .filter((tag): tag is AgendaTag => tag !== undefined);

  function removeSelectedTag(id: string) {
    setSelectedTagIds(current => current.filter(tagId => tagId !== id));
  }

  return (
    <div className="note-compose-view">
      <div className="note-pane-header">
        <h4>{isEditing ? 'Notu düzenle' : 'Yeni not'}</h4>
        <div className="note-editor-actions">
          <button className="ghost-button" type="button" onClick={onBack} disabled={saving}>
            Geri
          </button>
          {isEditing && <DeleteNoteButton onDelete={onDelete} disabled={saving} />}
        </div>
      </div>

      <form className="note-form" onSubmit={event => {
        event.preventDefault();
        onSave({ title, content, tagIds: selectedTagIds });
      }}>
        <label>
          Başlık
          <input value={title} onChange={(event) => setTitle(event.target.value)} required maxLength={200} />
        </label>
        <div className="markdown-editor-wrap">
          <label className="markdown-editor-label">
            Not
          </label>

          <div className="markdown-editor-grid">
            <textarea
              value={content}
              onChange={(event) => setContent(event.target.value)}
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
            <button className="ghost-button tag-add-button" type="button" onClick={() => setIsTagPickerOpen(true)} disabled={tagsLoading || Boolean(tagsError) || tags.length === 0}>
              Ekle
            </button>
          </div>

          {tagsError && <ErrorNotice message={tagsError} onRetry={() => catalog.reloadTags()} retryLabel="Etiketleri yeniden yükle" />}

          {composerVisibleTags.length === 0 ? (
            <div className="empty-state tag-empty">Henüz etiket eklenmedi.</div>
          ) : (
            <TagChips tags={composerVisibleTags} onRemove={removeSelectedTag} />
          )}
        </div>

        <button className="primary-button" type="submit" disabled={saving || Boolean(unchanged)}>
          <span className="button-icon">+</span>
          {saving ? 'Kaydediliyor' : isEditing ? 'Değişiklikleri Kaydet' : 'Kaydet'}
        </button>
      </form>

      {isTagPickerOpen && (
        <TagPicker
          tags={tags}
          selectedTagIds={selectedTagIds}
          onApply={setSelectedTagIds}
          onClose={() => setIsTagPickerOpen(false)}
        />
      )}
    </div>
  );
}
