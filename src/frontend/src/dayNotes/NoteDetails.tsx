import type { AgendaNoteDetails } from '../api';
import { TagChips } from '../tags/TagChips';
import { DeleteNoteButton } from './DeleteNoteButton';
import { formatDateLabel } from './formatDateLabel';
import { MarkdownPreview } from './MarkdownPreview';

type Props = {
  selectedNote: AgendaNoteDetails | null;
  busy: boolean;
  onEdit: () => void;
  onRetry?: () => void;
  onDelete: () => void;
};

export function NoteDetails({ selectedNote, busy, onEdit, onRetry, onDelete }: Props) {
  return (
    <section className="note-detail-pane">
      <div className="note-pane-header note-detail-header">
        <p className="modal-eyebrow">Detay</p>
        {selectedNote && (
          <div className="note-detail-actions">
            <button className="ghost-button" type="button" onClick={onEdit} disabled={busy}>
              Düzenle
            </button>
            <DeleteNoteButton onDelete={onDelete} disabled={busy} />
          </div>
        )}
      </div>
      {selectedNote ? (
        <article className="detail-card">
          <h4>{selectedNote.title}</h4>
          <p className="detail-meta">{formatDateLabel(selectedNote.date)}</p>
          <div className="detail-content-scroll">
            <div className="detail-content markdown-content">
              <MarkdownPreview content={selectedNote.content} />
            </div>
          </div>

          {selectedNote.tags.length > 0 && (
            <div className="tag-section detail-tag-section">
              <h5>Etiketler</h5>
              <TagChips tags={selectedNote.tags} />
            </div>
          )}
        </article>
      ) : onRetry ? (
        <div role="alert" className="status-box error">
          Notun tam metni yüklenemedi.{' '}
          <button className="ghost-button" type="button" onClick={onRetry}>Tekrar dene</button>
        </div>
      ) : (
        <div className="empty-state detail-empty">Bir not seçince tam içerik burada görünecek.</div>
      )}
    </section>
  );
}
