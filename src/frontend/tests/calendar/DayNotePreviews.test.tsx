import { act, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DayNotePreviews } from '../../src/calendar/DayNotePreviews';
import { summary } from '../fixtures';

// jsdom has no layout engine. Simulate the three boxes the component measures.
function mockLayout(initialHeight: number, initialGap = '4px') {
  let height = initialHeight;
  let gap = initialGap;
  let measure: () => void;
  const disconnect = vi.fn();
  vi.stubGlobal('ResizeObserver', class {
    constructor(callback: () => void) { measure = callback; }
    observe() {}
    disconnect = disconnect;
  });

  const getStyle = window.getComputedStyle.bind(window);
  vi.spyOn(window, 'getComputedStyle').mockImplementation(element => {
    const style = getStyle(element);
    if (element.classList.contains('note-stack')) style.rowGap = gap;
    return style;
  });

  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    const size = this.classList.contains('note-stack') ? height :
      this.classList.contains('note-chip') ? 20 : 12;
    return new DOMRect(0, 0, 200, size);
  });

  return {
    resize(nextHeight: number, nextGap = '4px') {
      height = nextHeight;
      gap = nextGap;
      act(() => measure());
    },
    disconnect
  };
}

describe('DayNotePreviews', () => {
  const notes = ['A', 'B', 'C', 'D', 'E'].map(summary);

  it('shows the empty state only for days without notes', () => {
    const { rerender } = render(<DayNotePreviews notes={[]} />);
    expect(screen.getByText('Not yok')).toBeTruthy();

    rerender(<DayNotePreviews notes={[notes[0]]} />);
    expect(screen.queryByText('Not yok')).toBeNull();
    expect(screen.getByText('A')).toBeTruthy();
  });

  it('keeps the first title mounted until late CSS supplies a numeric row gap', () => {
    const layout = mockLayout(84, 'normal');
    render(<DayNotePreviews notes={notes} />);

    expect(screen.getByText('A')).toBeTruthy();
    expect(screen.getByText('+4 not')).toBeTruthy();

    layout.resize(84);
    expect(screen.getByText('C')).toBeTruthy();
    expect(screen.queryByText('D')).toBeNull();
    expect(screen.getByText('+2 not').getAttribute('aria-hidden')).toBe('false');
  });

  it('uses the last row for a title when all titles fit exactly', () => {
    // Five titles of 20px and four gaps of 4px.
    const layout = mockLayout(116);
    render(<DayNotePreviews notes={notes} />);
    expect(screen.getByText('E')).toBeTruthy();
    expect(screen.getByText('+0 not').getAttribute('aria-hidden')).toBe('true');

    layout.resize(115);
    expect(screen.queryByText('E')).toBeNull();
    expect(screen.getByText('+1 not').getAttribute('aria-hidden')).toBe('false');
  });

  it('keeps the previous limit while hidden and remeasures on return', () => {
    const layout = mockLayout(60);
    const { unmount } = render(<DayNotePreviews notes={notes} />);
    expect(screen.getByText('+3 not')).toBeTruthy();
    layout.resize(0);
    expect(screen.getByText('+3 not')).toBeTruthy();
    layout.resize(36);
    expect(screen.getByText('+4 not')).toBeTruthy();
    unmount();
    expect(layout.disconnect).toHaveBeenCalled();
  });

  it('updates visible titles when the same notes are reordered', () => {
    mockLayout(60);
    const { rerender } = render(<DayNotePreviews notes={notes} />);
    rerender(<DayNotePreviews notes={[...notes].reverse()} />);

    expect(screen.getByText('E')).toBeTruthy();
    expect(screen.getByText('D')).toBeTruthy();
    expect(screen.queryByText('A')).toBeNull();
    expect(screen.getByText('+3 not')).toBeTruthy();
  });
});
