import type { TagCatalog } from '../tags/useTags';
import { formatDateLabel } from './formatDateLabel';
import { NoteDetails } from './NoteDetails';
import { NoteEditor } from './NoteEditor';
import { NoteList } from './NoteList';
import { useDayNotes, type DayNotesOptions } from './useDayNotes';

type Props = DayNotesOptions & {
  catalog: TagCatalog;
  onClose: () => void;
};

export function DayDialog({ catalog, onClose, ...options }: Props) {
  const {
    notes, selectedNote, composing, saving, reordering, orderError, feedback,
    openNote, reorderNotes, saveNote, deleteNote, startCreate, startEdit, closeComposer
  } = useDayNotes(options);

  function closeDialog() {
    if (!reordering) onClose();
  }

  return (
    <div className="modal-overlay" role="presentation" onClick={closeDialog}>
      <aside className="note-modal" role="dialog" aria-modal="true" aria-label="Gün notları" onClick={(event) => event.stopPropagation()}>
        <header className="note-modal-header">
          <div>
            <p className="modal-eyebrow">Gün</p>
            <h3>{formatDateLabel(options.day.date)}</h3>
          </div>
          <button className="modal-close" type="button" onClick={closeDialog}>
            ×
          </button>
        </header>

        {feedback.message && (
          <div className={`feedback-banner ${feedback.visible ? 'visible' : 'hidden'}`} role="status" aria-live="polite">
            <span>{feedback.message}</span>
            <button className="feedback-dismiss" type="button" onClick={feedback.dismiss} aria-label="Uyarıyı kapat">
              ×
            </button>
          </div>
        )}

        {composing ? (
          <NoteEditor
            note={selectedNote}
            catalog={catalog}
            saving={saving}
            onBack={closeComposer}
            onDelete={deleteNote}
            onSave={saveNote}
          />
        ) : (
          <div className="note-modal-body">
            <section className="note-list-pane">
              <div className="note-pane-header">
                <h4>Notlar</h4>
                <button className="floating-add" type="button" onClick={startCreate} disabled={reordering} aria-label="Yeni not ekle">
                  +
                </button>
              </div>

              {orderError && <div role="alert">Sıra kaydedilemedi. Günü yeniden açıp tekrar dene.</div>}
              <NoteList
                notes={notes}
                selectedId={selectedNote?.id}
                saving={saving || reordering}
                onOpen={openNote}
                onReorder={reorderNotes}
              />
            </section>

            <NoteDetails
              selectedNote={selectedNote}
              busy={saving || reordering}
              onEdit={startEdit}
              onDelete={deleteNote}
            />
          </div>
        )}
      </aside>
    </div>
  );
}
