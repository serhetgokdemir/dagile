import { highlight } from '../highlight';
import { ErrorNotice } from '../ErrorNotice';
import type { AgendaNoteDetails } from '../api';
import { TagChips } from '../tags/TagChips';
import { DeleteNoteButton } from './DeleteNoteButton';
import { formatDateLabel } from './formatDateLabel';
import { MarkdownPreview } from './MarkdownPreview';

type Props = {
  selectedNote: AgendaNoteDetails | null;
  busy: boolean;
  query?: string;
  onShowDate?: () => void;
  onEdit?: () => void;
  error?: string;
  onRetry?: () => void;
  onDelete?: () => void;
};

export function NoteDetails({ selectedNote, busy, query, onShowDate, onEdit, error, onRetry, onDelete }: Props) {
  return (
    <section className="note-detail-pane">
      <div className="note-pane-header note-detail-header">
        <p className="modal-eyebrow">Detay</p>
        {selectedNote && onEdit && (
          <div className="note-detail-actions">
            {onShowDate && <button className="ghost-button" type="button" onClick={onShowDate}>Takvimde göster</button>}
            <button className="ghost-button" type="button" onClick={onEdit} disabled={busy}>
              Düzenle
            </button>
            {onDelete && <DeleteNoteButton onDelete={onDelete} disabled={busy} />}
          </div>
        )}
      </div>
      {selectedNote ? (
        <article className="detail-card">
          <h4>{highlight(selectedNote.title, query)}</h4>
          <p className="detail-meta">{formatDateLabel(selectedNote.date)}</p>
          <div className="detail-content-scroll">
            <div className="detail-content markdown-content">
              <MarkdownPreview content={selectedNote.content} query={query} />
            </div>
          </div>

          {selectedNote.tags.length > 0 && (
            <div className="tag-section detail-tag-section">
              <h5>Etiketler</h5>
              <TagChips tags={selectedNote.tags} />
            </div>
          )}
        </article>
      ) : error ? (
        <ErrorNotice message={error} onRetry={onRetry} busy={busy} />
      ) : (
        <div className="empty-state detail-empty">Bir not seçince tam içerik burada görünecek.</div>
      )}
    </section>
  );
}
