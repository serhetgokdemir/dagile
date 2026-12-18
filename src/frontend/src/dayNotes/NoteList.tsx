import { useState } from 'react';
import type { AgendaNoteSummary } from '../api';

type Props = {
  notes: AgendaNoteSummary[];
  selectedId?: string;
  saving: boolean;
  onOpen: (note: AgendaNoteSummary) => void;
  onReorder: (notes: AgendaNoteSummary[]) => void;
};

export function NoteList({ notes, selectedId, saving, onOpen, onReorder }: Props) {
  const [drag, setDrag] = useState<{ from: number; to: number } | null>(null);
  const sortable = notes.length > 1 && !saving;

  function move(from: number, to: number) {
    if (!sortable || from === to || to < 0 || to >= notes.length) return;
    const next = [...notes];
    const [note] = next.splice(from, 1);
    next.splice(to, 0, note);
    onReorder(next);
  }

  return (
    <div
      className="note-list"
      onDragOver={(event) => {
        if (!drag) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = 'move';
        const cards = Array.from(event.currentTarget.children);
        const index = cards.findIndex(card => event.clientY <= card.getBoundingClientRect().bottom);
        const to = index < 0 ? notes.length - 1 : index;
        if (to !== drag.to) setDrag({ ...drag, to });
      }}
      onDrop={(event) => {
        if (!drag) return;
        event.preventDefault();
        setDrag(null);
        move(drag.from, drag.to);
      }}
      onDragEnd={() => setDrag(null)}
    >
      {notes.length === 0 && <div className="empty-state">Bu gün için not yok.</div>}
      {notes.map((note, index) => (
        <button
          key={note.id}
          type="button"
          className={`note-list-item ${selectedId === note.id ? 'active' : ''}`}
          disabled={saving}
          draggable={sortable}
          title={sortable ? 'Sürükleyerek veya Alt + ↑ / ↓ ile sırala' : undefined}
          aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown"
          data-dragging={drag?.from === index}
          data-drop={drag?.to === index && drag.from !== index ? (drag.from < index ? 'after' : 'before') : undefined}
          onDragStart={(event) => {
            event.dataTransfer.effectAllowed = 'move';
            event.dataTransfer.setData('text/plain', note.id);
            setDrag({ from: index, to: index });
          }}
          onKeyDown={(event) => {
            if (!event.altKey || !['ArrowUp', 'ArrowDown'].includes(event.key)) return;
            event.preventDefault();
            move(index, index + (event.key === 'ArrowUp' ? -1 : 1));
          }}
          onClick={() => onOpen(note)}
        >
          <strong>{note.title}</strong>
          <span>{note.contentPreview}</span>
        </button>
      ))}
    </div>
  );
}
