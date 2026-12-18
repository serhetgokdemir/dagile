import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as api from '../../src/api';
import { ApiError } from '../../src/http';
import { useDayNotes } from '../../src/dayNotes/useDayNotes';
import { date, day, details, summary } from '../fixtures';

vi.mock('../../src/api');

const notes = [summary('A'), summary('B')];

async function renderDay(snapshot: api.AgendaNoteSummary[] = []) {
  const options = { day: day(snapshot), onReordered: vi.fn(), onRefresh: vi.fn() };
  const { result, unmount } = renderHook(() => useDayNotes(options));
  await waitFor(() => expect(result.current.notes).toEqual(notes));
  return { result, unmount, ...options };
}

describe('useDayNotes', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(api.fetchNotesForDate).mockResolvedValue(notes);
  });

  it('falls back to the calendar summaries if the day request fails', async () => {
    vi.mocked(api.fetchNotesForDate).mockRejectedValueOnce(new Error('Offline'));

    const { result } = await renderDay(notes);

    expect(api.fetchNotesForDate).toHaveBeenCalledWith(date);
    expect(result.current.notes).toEqual(notes);
  });

  it('publishes the new order to the calendar only after the server accepts it', async () => {
    const { result, onReordered } = await renderDay();
    const next = [notes[1], notes[0]];
    let accept!: (ok: boolean) => void;
    vi.mocked(api.reorderAgendaNotes).mockReturnValueOnce(new Promise(resolve => { accept = resolve; }));

    let pending!: Promise<void>;
    act(() => { pending = result.current.reorderNotes(next); });
    expect(result.current.notes).toEqual(next);
    expect(result.current.reordering).toBe(true);
    expect(onReordered).not.toHaveBeenCalled();
    expect(api.reorderAgendaNotes).toHaveBeenCalledWith(date, ['B', 'A']);

    await act(async () => {
      accept(true);
      await pending;
    });
    expect(onReordered).toHaveBeenCalledWith(date, next);
    expect(result.current.reordering).toBe(false);
  });

  it('restores the previous list and unlocks sorting on a conflict', async () => {
    const { result, onReordered } = await renderDay();
    vi.mocked(api.reorderAgendaNotes).mockRejectedValueOnce(new ApiError('Günün notları değişmiş.', 409));

    await act(() => result.current.reorderNotes([notes[1], notes[0]]));

    expect(result.current.notes).toEqual(notes);
    expect(result.current.listError).toBe('Günün notları değişmiş.');
    expect(result.current.reordering).toBe(false);
    expect(onReordered).not.toHaveBeenCalled();
  });

  it('ignores late details for a note the user already left', async () => {
    const { result } = await renderDay();
    let finishFirst!: (note: api.AgendaNoteDetails) => void;
    vi.mocked(api.fetchNoteDetails)
      .mockReturnValueOnce(new Promise(resolve => { finishFirst = resolve; }))
      .mockResolvedValueOnce(details('B'));

    const first = result.current.openNote(notes[0]);
    await act(() => result.current.openNote(notes[1]));
    await act(async () => {
      finishFirst(details('A'));
      await first;
    });
    expect(result.current.selectedNote).toEqual(details('B'));
  });

  it('creates a note on the selected date and reloads the list and month', async () => {
    const { result, onRefresh } = await renderDay();
    const draft = { title: 'C', content: 'Yeni', tagIds: ['t1'] };
    vi.mocked(api.fetchNotesForDate).mockResolvedValueOnce([...notes, summary('C')]);
    act(() => result.current.startCreate());

    act(() => result.current.editor.change(draft));
    await act(() => result.current.saveNote());

    expect(api.createAgendaNote).toHaveBeenCalledWith({ ...draft, date, requestId: expect.stringMatching(/^[a-f0-9-]{36}$/) });
    expect(result.current.notes.map(n => n.id)).toEqual(['A', 'B', 'C']);
    expect(result.current.composing).toBe(false);
    expect(onRefresh).toHaveBeenCalledOnce();
  });

  it('never gives a restored edit a newer version from a different editor', async () => {
    const original = details('A');
    vi.mocked(api.fetchNoteDetails).mockResolvedValueOnce(original)
      .mockResolvedValueOnce({ ...original, version: 'newer', title: 'Elsewhere' });
    const first = await renderDay();
    await act(() => first.result.current.openNote(notes[0]));
    act(() => first.result.current.startEdit());
    act(() => first.result.current.editor.change({ title: 'My draft' }));
    first.unmount();

    const { result } = await renderDay();
    await act(() => result.current.openNote(notes[0]));
    act(() => result.current.startEdit());
    vi.mocked(api.updateAgendaNote).mockRejectedValueOnce(new ApiError('Eski sürüm', 409));
    await act(() => result.current.saveNote());
    expect(api.updateAgendaNote).toHaveBeenCalledWith('A', expect.objectContaining({
      title: 'My draft', version: original.version
    }));
    expect(result.current.editor.draft?.title).toBe('My draft');
    expect(result.current.actionError).toBe('Eski sürüm');
  });

  it('keeps the saved detail when a month refresh fails and retries without another update', async () => {
    const { result, onRefresh } = await renderDay();
    vi.mocked(api.fetchNoteDetails).mockResolvedValueOnce(details('A'));
    await act(() => result.current.openNote(notes[0]));
    act(() => result.current.startEdit());
    const updated = { ...details('A'), content: 'Yeni içerik' };
    vi.mocked(api.updateAgendaNote).mockResolvedValueOnce(updated);
    onRefresh.mockRejectedValueOnce(new Error('Offline'));

    act(() => result.current.editor.change({ content: updated.content }));
    await act(() => result.current.saveNote());
    expect(api.updateAgendaNote).toHaveBeenCalledWith('A', { title: 'A', content: updated.content, tagIds: [], version: details('A').version });

    expect(result.current.composing).toBe(false);
    expect(result.current.selectedNote).toEqual(updated);
    expect(result.current.listError).toContain('Takvim yenilenemedi');
    await act(() => result.current.retryRefresh());
    expect(result.current.listError).toBeNull();
    expect(api.updateAgendaNote).toHaveBeenCalledOnce();
    expect(api.createAgendaNote).not.toHaveBeenCalled();
  });

  it('clears a deleted selection even when the first list refresh fails', async () => {
    const { result } = await renderDay();
    vi.mocked(api.fetchNoteDetails).mockResolvedValueOnce(details('A'));
    await act(() => result.current.openNote(notes[0]));
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    vi.mocked(api.deleteAgendaNote).mockResolvedValueOnce(undefined);
    vi.mocked(api.fetchNotesForDate)
      .mockRejectedValueOnce(new Error('Offline'))
      .mockResolvedValueOnce([notes[1]]);

    await act(() => result.current.deleteNote());

    expect(result.current.selectedNote).toBeNull();
    expect(result.current.listError).toContain('Gün listesi yenilenemedi');
    await act(() => result.current.retryRefresh());
    expect(result.current.notes).toEqual([notes[1]]);
    expect(result.current.listError).toBeNull();
    expect(api.deleteAgendaNote).toHaveBeenCalledOnce();
    expect(api.deleteAgendaNote).toHaveBeenCalledWith('A', details('A').version);
  });

  it('keeps the selection and sends no delete request when confirmation is cancelled', async () => {
    const { result, onRefresh } = await renderDay();
    vi.mocked(api.fetchNoteDetails).mockResolvedValueOnce(details('A'));
    await act(() => result.current.openNote(notes[0]));
    vi.spyOn(window, 'confirm').mockReturnValue(false);

    await act(() => result.current.deleteNote());

    expect(api.deleteAgendaNote).not.toHaveBeenCalled();
    expect(result.current.selectedNote?.id).toBe('A');
    expect(onRefresh).not.toHaveBeenCalled();
  });
});
