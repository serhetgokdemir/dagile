import type { AgendaTag } from '../api';
import { ErrorNotice } from '../ErrorNotice';
import { tagColorPalette, useTagDrafts } from './useTagDrafts';

type Props = {
  tags: AgendaTag[];
  onReload: (afterSave?: boolean) => Promise<void>;
  onClose: () => void;
};

export function TagManager({ tags, onReload, onClose }: Props) {
  const {
    tagDrafts, tagManagerSaving, tagManagerError, canDiscard,
    addTagDraft, updateTagDraft, removeTagDraft, saveTagManager
  } = useTagDrafts(tags, async () => {
    await onReload(true);
    onClose();
  });

  function dismiss() {
    if (tagManagerSaving || !canDiscard()) return;
    if (tagManagerError) void onReload();
    onClose();
  }

  return (
    <div className="tag-manager-overlay" role="presentation" onClick={dismiss}>
      <aside className="tag-manager-modal" role="dialog" aria-modal="true" aria-label="Etiketleri düzenle" onClick={(event) => event.stopPropagation()}>
        <header className="month-picker-header">
          <div>
            <p className="modal-eyebrow">Etiket ayarları</p>
            <h3>Etiketleri Düzenle</h3>
          </div>
          <button className="modal-close" type="button" onClick={dismiss} disabled={tagManagerSaving}>
            ×
          </button>
        </header>

        {tagManagerError && <ErrorNotice message={tagManagerError} />}

        <div className="tag-manager-body" inert={tagManagerSaving}>
          <div className="tag-manager-list">
            {tagDrafts.map((draft) => (
              <div key={draft.key} className="tag-manager-row">
                <input
                  className="tag-name-input"
                  type="text"
                  maxLength={100}
                  value={draft.name}
                  onChange={(event) => updateTagDraft(draft.key, { name: event.target.value })}
                  placeholder="Etiket adı"
                />
                <div className="tag-color-picker" role="radiogroup" aria-label={`${draft.name || 'Yeni etiket'} rengi`}>
                  {tagColorPalette.map((color) => (
                    <button
                      key={color}
                      className={`tag-color-swatch ${draft.color === color ? 'selected' : ''}`}
                      type="button"
                      style={{ backgroundColor: color }}
                      onClick={() => updateTagDraft(draft.key, { color })}
                      aria-pressed={draft.color === color}
                      aria-label={`${draft.name || 'Yeni etiket'} için renk ${color}`}
                    />
                  ))}
                </div>
                <button
                  className="icon-button danger"
                  type="button"
                  onClick={() => removeTagDraft(draft.key)}
                  aria-label="Etiketi sil"
                  title="Sil"
                >
                  <img src="/icons/trash.svg" alt="" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>

          <button className="ghost-button tag-manager-add" type="button" onClick={addTagDraft}>
            Yeni etiket ekle
          </button>
        </div>

        <footer className="month-picker-footer">
          <button className="ghost-button" type="button" onClick={dismiss} disabled={tagManagerSaving}>
            Vazgeç
          </button>
          <button className="primary-button" type="button" onClick={() => void saveTagManager()} disabled={tagManagerSaving}>
            {tagManagerSaving ? 'Kaydediliyor' : 'Değişiklikleri Kaydet'}
          </button>
        </footer>
      </aside>
    </div>
  );
}
