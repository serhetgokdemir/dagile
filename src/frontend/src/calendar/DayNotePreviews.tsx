import { useLayoutEffect, useRef, useState } from 'react';
import type { AgendaNoteSummary } from '../api';

export function DayNotePreviews({ notes }: { notes: AgendaNoteSummary[] }) {
  const stackRef = useRef<HTMLDivElement>(null);
  const firstRef = useRef<HTMLDivElement>(null);
  const moreRef = useRef<HTMLDivElement>(null);
  const [limit, setLimit] = useState(1);

  useLayoutEffect(() => {
    const stack = stackRef.current;
    const first = firstRef.current;
    const more = moreRef.current;
    if (!stack || !first || !more || notes.length < 2) return;

    const measure = () => {
      const height = stack.getBoundingClientRect().height;
      const row = first.getBoundingClientRect().height;
      const gap = Number.parseFloat(getComputedStyle(stack).rowGap);
      // Before CSS loads, rowGap can be "normal". Keep the first row mounted
      // so ResizeObserver can measure it once the grid is laid out.
      if (!height || !row || !Number.isFinite(gap)) return;

      const allFit = notes.length * (row + gap) - gap <= height;
      const available = height - more.getBoundingClientRect().height;
      setLimit(allFit ? notes.length : Math.max(1, Math.floor(available / (row + gap))));
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(stack);
    observer.observe(first, { box: 'border-box' });
    observer.observe(more);
    return () => observer.disconnect();
  }, [notes.length, notes[0]?.id]);

  const remaining = Math.max(0, notes.length - limit);
  return (
    <div className="note-stack" ref={stackRef}>
      {notes.length === 0 ? (
        <div className="empty-state">Not yok</div>
      ) : (
        <>
          <span className="note-count">{notes.length} not</span>
          {notes.slice(0, limit).map((note, index) => (
            <div className="note-chip" key={note.id} ref={index === 0 ? firstRef : undefined}>
              <span>{note.title}</span>
            </div>
          ))}
          {notes.length > 1 && (
            <div className="note-more" ref={moreRef} aria-hidden={!remaining}>+{remaining} not</div>
          )}
        </>
      )}
    </div>
  );
}
