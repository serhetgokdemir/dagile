import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import App from '../../src/App';
import { SearchDialog } from '../../src/search/SearchDialog';
import { date, details, summary, tag } from '../fixtures';

function page(ids: string[], totalCount = ids.length, page = 1) {
  return Response.json({
    items: ids.map(id => ({ ...summary(id), date, tags: [tag('İş')] })),
    page, pageSize: 25, totalCount
  });
}

function setup() {
  const fetch = vi.fn<typeof window.fetch>().mockImplementation(async () => page(['Plan']));
  vi.stubGlobal('fetch', fetch);
  const onClose = vi.fn();
  const catalog = { tags: [tag('İş'), tag('Ev')], tagsError: null, tagsLoading: false, reloadTags: vi.fn() };
  const view = render(<SearchDialog catalog={catalog} onClose={onClose} />);
  const params = () => new URL(String(fetch.mock.lastCall![0]), 'http://localhost').searchParams;
  return { fetch, params, onClose, ...view };
}

describe('SearchDialog', () => {
  it('starts with newest notes, combines filters and clears everything in one action', async () => {
    const { params, fetch, onClose } = setup();
    await screen.findByText('Plan');
    expect(String(fetch.mock.calls[0][0])).toMatch(/^\/api\/notes\/search\?/);
    expect(Object.fromEntries(params())).toEqual({ page: '1', pageSize: '25', sort: 'newest' });
    const input = screen.getByRole('searchbox');
    expect(document.activeElement).toBe(input);
    fireEvent.change(input, { target: { value: '  İş & %_  ' } });
    fireEvent.change(screen.getByLabelText('Başlangıç tarihi'), { target: { value: '2026-12-01' } });
    fireEvent.change(screen.getByLabelText('Bitiş tarihi'), { target: { value: date } });
    fireEvent.click(screen.getByRole('button', { name: /Etiketler/ }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'İş' }));
    const ev = screen.getByRole('checkbox', { name: 'Ev' });
    fireEvent.click(ev);
    fireEvent.keyDown(ev, { key: 'Escape' });
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.queryByRole('checkbox')).toBeNull();
    await waitFor(() => expect(params().get('q')).toBe('İş & %_'));
    expect(params().getAll('tagIds')).toEqual(['İş', 'Ev']);
    expect(params().get('from')).toBe('2026-12-01');
    expect(params().get('to')).toBe(date);
    fireEvent.click(screen.getByRole('button', { name: 'Ev etiketini kaldır' }));
    expect(params().getAll('tagIds')).toEqual(['İş']);
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'oldest' } });
    expect(params().get('sort')).toBe('oldest');
    fireEvent.click(screen.getByRole('button', { name: 'Filtreleri temizle' }));
    await screen.findByText('Plan');
    expect(Object.fromEntries(params())).toEqual({ page: '1', pageSize: '25', sort: 'newest' });
    expect(document.activeElement).toBe(input);
  });

  it('blocks reversed or unsupported dates and resumes when corrected', async () => {
    const { fetch, params } = setup();
    await screen.findByText('Plan');
    const start = screen.getByLabelText('Başlangıç tarihi');
    fireEvent.change(start, { target: { value: '1899-01-01' } });
    expect(screen.getByRole('alert').textContent).toContain('1900');
    fireEvent.change(screen.getByLabelText('Bitiş tarihi'), { target: { value: date } });
    fireEvent.change(start, { target: { value: '2026-12-17' } });
    expect(screen.getByRole('alert').textContent).toContain('Başlangıç');
    expect(fetch).toHaveBeenCalledOnce();
    fireEvent.change(start, { target: { value: '' } });
    await screen.findByText('Plan');
    expect(params().has('from')).toBe(false);
    expect(params().get('to')).toBe(date);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('preserves filters for paging and retries, resets the page when sorting', async () => {
    const { fetch, params } = setup();
    await screen.findByText('Plan');
    fetch.mockResolvedValueOnce(page(['A'], 26)).mockRejectedValueOnce(new Error('network'))
      .mockResolvedValueOnce(page(['B'], 26, 2)).mockResolvedValueOnce(page([]));
    fireEvent.change(screen.getByLabelText('Başlangıç tarihi'), { target: { value: date } });
    await screen.findByText('26 sonuç');
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Önceki' }).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Sonraki' }));
    expect((await screen.findByRole('alert')).textContent).toContain('Notlar aranamadı');
    fireEvent.click(screen.getByRole('button', { name: 'Tekrar dene' }));
    await screen.findByText('B');
    expect(params().get('page')).toBe('2');
    expect(params().get('from')).toBe(date);
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Sonraki' }).disabled).toBe(true);
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'oldest' } });
    await screen.findByText('Eşleşen not bulunamadı.');
    expect(params().get('page')).toBe('1');
    expect(params().get('sort')).toBe('oldest');
  });

  it('returns to the last available page when the result count shrinks', async () => {
    const { fetch, params } = setup();
    await screen.findByText('Plan');
    fetch.mockResolvedValueOnce(page(['A'], 26))
      .mockResolvedValueOnce(page([], 25, 2))
      .mockResolvedValueOnce(page(['B'], 25));
    fireEvent.change(screen.getByLabelText('Bitiş tarihi'), { target: { value: date } });
    fireEvent.click(await screen.findByRole('button', { name: 'Sonraki' }));
    await screen.findByText('B');
    expect(params().get('page')).toBe('1');
    expect(params().get('to')).toBe(date);
    expect(screen.queryByRole('navigation')).toBeNull();
  });

  it('fetches full Markdown only on selection and ignores stale details', async () => {
    const { fetch } = setup();
    await screen.findByText('Plan');
    expect(fetch).toHaveBeenCalledOnce();
    let finish!: (response: Response) => void;
    fetch.mockResolvedValueOnce(page(['A', 'B']))
      .mockReturnValueOnce(new Promise(resolve => { finish = resolve; }))
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(Response.json({ ...details('B'), content: '# Tam başlık' }));
    fireEvent.change(screen.getByLabelText('Başlangıç tarihi'), { target: { value: date } });
    fireEvent.click(await screen.findByText('A'));
    const signal = fetch.mock.lastCall![1]!.signal!;
    fireEvent.click(screen.getByText('B'));
    expect(signal.aborted).toBe(true);
    await screen.findByRole('alert');
    fireEvent.click(screen.getByRole('button', { name: 'Tekrar dene' }));
    expect(fetch.mock.lastCall![0]).toBe('/api/notes/B');
    await screen.findByRole('heading', { name: 'Tam başlık' });
    await act(async () => finish(Response.json(details('A'))));
    expect(screen.getByRole('heading', { name: 'Tam başlık' })).toBeTruthy();
    expect(screen.queryByText('Düzenle')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Sonuçlara dön/ }));
    await waitFor(() => expect(document.activeElement).toBe(screen.getByText('B').closest('button')));
    expect(screen.queryByText('Tam başlık')).toBeNull();
    expect(screen.getByDisplayValue(date)).toBeTruthy();
  });

  it('debounces typing, aborts obsolete searches and never replaces newer results', async () => {
    vi.useFakeTimers();
    try {
      const { fetch, unmount } = setup();
      await act(async () => { await vi.advanceTimersByTimeAsync(0); });
      let finish!: (response: Response) => void;
      fetch.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }))
        .mockResolvedValueOnce(page(['Güncel']));
      const input = screen.getByRole('searchbox');
      fireEvent.change(input, { target: { value: 'a' } });
      fireEvent.change(input, { target: { value: 'ab' } });
      await act(async () => { await vi.advanceTimersByTimeAsync(299); });
      expect(fetch).toHaveBeenCalledOnce();
      await act(async () => { await vi.advanceTimersByTimeAsync(1); });
      expect(fetch).toHaveBeenCalledTimes(2);
      const signal = fetch.mock.lastCall![1]!.signal!;
      fireEvent.change(input, { target: { value: 'abc' } });
      expect(signal.aborted).toBe(true);
      await act(async () => { await vi.advanceTimersByTimeAsync(300); });
      await act(async () => finish(page(['Eski'])));
      expect(screen.getByText('Güncel')).toBeTruthy();
      expect(screen.queryByText('Eski')).toBeNull();
      unmount();
      expect(fetch.mock.lastCall![1]!.signal!.aborted).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it('opens from the toolbar or keyboard, closes on Escape and respects other dialogs', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url === '/api/tags') return Response.json([tag('İş')]);
      if (url.includes('calendar')) return Response.json({ monthName: 'Aralık', weeks: [] });
      return page([]);
    }));
    render(<App />);
    await screen.findByText('Aralık');
    const trigger = screen.getByRole('button', { name: 'Ara ve Filtrele' });
    fireEvent.click(trigger);
    await screen.findByText('Henüz not yok.');
    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => expect(document.activeElement).toBe(trigger));
    for (const shortcut of [{ ctrlKey: true }, { metaKey: true }]) {
      fireEvent.keyDown(window, { key: 'k', ...shortcut });
      const dialog = screen.getByRole('dialog', { name: 'Notlarda Ara' });
      expect(document.activeElement).toBe(within(dialog).getByRole('searchbox'));
      fireEvent.click(within(dialog).getByRole('button', { name: 'Aramayı kapat' }));
    }
    fireEvent.click(screen.getByRole('button', { name: 'Etiketleri Düzenle' }));
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(screen.queryByRole('searchbox')).toBeNull();
  });
});
