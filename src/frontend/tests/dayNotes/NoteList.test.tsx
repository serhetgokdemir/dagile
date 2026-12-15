import { createEvent, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { NoteList } from '../../src/dayNotes/NoteList';
import { summary } from '../fixtures';

function renderList(saving = false) {
  const notes = ['A', 'B', 'C'].map(summary);
  const onReorder = vi.fn();
  render(<NoteList notes={notes} saving={saving} onOpen={vi.fn()} onReorder={onReorder} />);
  return { cards: screen.getAllByRole('button'), notes, onReorder };
}

describe('NoteList', () => {
  it('moves a dragged note below the target without mutating the source array', () => {
    const { cards, notes, onReorder } = renderList();
    const [a, b, c] = notes;
    const dataTransfer = { setData: vi.fn() };
    cards.forEach((card, index) => {
      vi.spyOn(card, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, index * 40, 100, 40));
    });
    // jsdom doesn't supply pointer coordinates on drag events.
    const overMiddle = createEvent.dragOver(cards[1], { dataTransfer });
    Object.defineProperty(overMiddle, 'clientY', { value: 60 });
    fireEvent.dragStart(cards[0], { dataTransfer });
    fireEvent(cards[1], overMiddle);
    fireEvent.drop(cards[1], { dataTransfer });

    expect(onReorder).toHaveBeenCalledWith([b, a, c]);
    expect(notes).toEqual([a, b, c]);
  });

  it('moves one position on Alt + ArrowUp and stops at the first card', () => {
    const { cards, notes, onReorder } = renderList();
    fireEvent.keyDown(cards[0], { key: 'ArrowUp', altKey: true });
    fireEvent.keyDown(cards[2], { key: 'ArrowUp', altKey: true });

    expect(onReorder).toHaveBeenCalledOnce();
    expect(onReorder).toHaveBeenCalledWith([notes[0], notes[2], notes[1]]);
  });

  it('blocks drag and keyboard reordering while a save is pending', () => {
    const { cards, onReorder } = renderList(true);
    expect(cards[0].draggable).toBe(false);
    fireEvent.keyDown(cards[0], { key: 'ArrowDown', altKey: true });
    expect(onReorder).not.toHaveBeenCalled();
  });
});
