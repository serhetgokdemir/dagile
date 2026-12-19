import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import App from '../../src/App';
import { SearchDialog } from '../../src/search/SearchDialog';
import { datePresets } from '../../src/search/datePresets';
import { date, day, details, summary, tag } from '../fixtures';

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
  const onSaved = vi.fn();
  const view = render(<SearchDialog catalog={catalog} onClose={onClose} onSaved={onSaved} onShowDate={vi.fn()} />);
  const params = () => new URL(String(fetch.mock.lastCall![0]), 'http://localhost').searchParams;
  return { fetch, params, onClose, onSaved, ...view };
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
    expect(screen.getByText('Düzenle')).toBeTruthy();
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

  it('computes inclusive local presets and toggles only dates', async () => {
    const ranges = datePresets(new Date(2027, 0, 3, 0, 1));
    expect(ranges).toContainEqual({ label: 'Bu hafta', from: '2026-12-28', to: '2027-01-03' });
    expect(ranges).toContainEqual({ label: 'Son 7 gün', from: '2026-12-28', to: '2027-01-03' });
    expect(datePresets(new Date(2024, 1, 1))).toContainEqual({ label: 'Bu ay', from: '2024-02-01', to: '2024-02-29' });
    const { params } = setup();
    await screen.findByText('Plan');
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'oldest' } });
    const today = screen.getByRole('button', { name: 'Bugün' });
    fireEvent.click(today);
    await screen.findByText('Plan');
    expect(params().get('from')).toBe(datePresets()[0].from);
    expect(params().get('to')).toBe(params().get('from'));
    fireEvent.click(today);
    await screen.findByText('Plan');
    expect(Object.fromEntries(params())).toEqual({ page: '1', pageSize: '25', sort: 'oldest' });
  });

  it('marks literal Turkish matches in summaries and Markdown without changing URLs', async () => {
    const { fetch, container } = setup();
    await screen.findByText('Plan');
    const item = { ...summary('A'), date, title: 'İŞ.*', contentPreview: '... IŞ.* ...' };
    fetch.mockResolvedValueOnce(Response.json({ items: [item], page: 1, totalCount: 1, pageSize: 25 }))
      .mockResolvedValueOnce(Response.json({
        ...details('A'), title: item.title, content: '__I\u0307Ş.* metin__ ve [iş.*](https://example.com/is)'
      }));
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'ış.*' } });
    fireEvent.click(await screen.findByText('İŞ.*'));
    await screen.findByText('Düzenle');
    expect(container.querySelectorAll('.search-item mark')).toHaveLength(2);
    expect(container.querySelector('.detail-card h4 mark')?.textContent).toBe('İŞ.*');
    expect(container.querySelector('.markdown-rendered strong mark')?.textContent).toBe('İŞ.*');
    expect(screen.getByRole('link').getAttribute('href')).toBe('https://example.com/is');
    expect(screen.getByRole('link').querySelector('mark')?.textContent).toBe('iş.*');
  });

  it('saves the full versioned note, locks the editor and removes a result that stops matching', async () => {
    const { fetch, onSaved, onClose, params } = setup();
    await screen.findByText('Plan');
    fireEvent.change(screen.getByLabelText('Başlangıç tarihi'), { target: { value: date } });
    let finish!: (response: Response) => void;
    fetch.mockResolvedValueOnce(Response.json(details('Plan')))
      .mockReturnValueOnce(new Promise(resolve => { finish = resolve; }))
      .mockResolvedValueOnce(page([]));
    fireEvent.click(await screen.findByText('Plan'));
    fireEvent.click(await screen.findByText('Düzenle'));
    const body = screen.getByDisplayValue<HTMLTextAreaElement>('**Tam metin**');
    fireEvent.change(body, { target: { value: 'Değişti' } });
    fireEvent.click(screen.getByText('Değişiklikleri Kaydet'));
    expect(body.disabled).toBe(true);
    const [url, request] = fetch.mock.lastCall!;
    expect(url).toBe('/api/notes/Plan');
    expect(request?.method).toBe('PUT');
    expect(JSON.parse(String(request?.body))).toEqual({
      title: 'Plan', version: 'version-Plan', content: 'Değişti', tagIds: []
    });
    fireEvent.keyDown(window, { key: 'Escape' });
    fireEvent.click(screen.getByLabelText('Aramayı kapat'));
    expect(onClose).not.toHaveBeenCalled();
    await act(async () => finish(Response.json({ ...details('Plan'), content: 'Değişti', version: 'new' })));
    await screen.findByText('Eşleşen not bulunamadı.');
    expect(params().get('from')).toBe(date);
    expect(screen.queryByText('Düzenle')).toBeNull();
    expect(sessionStorage.length).toBe(0);
    expect(onSaved).toHaveBeenCalledOnce();
  });

  it('retries only the read if refreshing results after a save fails', async () => {
    const { fetch, onSaved } = setup();
    fetch.mockResolvedValueOnce(Response.json(details('Plan')))
      .mockResolvedValueOnce(Response.json({ ...details('Plan'), title: 'Yeni', version: 'new' }))
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(page(['Yeni']));
    fireEvent.click(await screen.findByText('Plan'));
    fireEvent.click(await screen.findByText('Düzenle'));
    fireEvent.change(screen.getByLabelText('Başlık'), { target: { value: 'Yeni' } });
    fireEvent.click(screen.getByText('Değişiklikleri Kaydet'));
    await screen.findByRole('alert');
    expect(screen.getByText('Kaydedildi')).toBeTruthy();
    fireEvent.click(screen.getByText('Tekrar dene'));
    await screen.findByText('Yeni');
    expect(fetch.mock.calls.filter(([, options]) => options?.method === 'PUT')).toHaveLength(1);
    expect(onSaved).toHaveBeenCalledOnce();
  });

  it('keeps a recovered draft after a conflict and guards Escape, close and the nested tag picker', async () => {
    const { fetch, onClose, onSaved } = setup();
    const key = 'dagile:draft:' + date + ':Plan';
    sessionStorage.setItem(key, JSON.stringify({ title: 'Taslak', content: 'Metin', version: 'old', tagIds: [] }));
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    try {
      fetch.mockResolvedValueOnce(Response.json(details('Plan'))).mockResolvedValueOnce(new Response(null, { status: 409 }));
      fireEvent.click(await screen.findByText('Plan'));
      fireEvent.click(await screen.findByText('Düzenle'));
      fireEvent.click(screen.getByText('Ekle'));
      fireEvent.keyDown(document, { key: 'Escape' });
      expect(screen.queryByRole('dialog', { name: 'Etiket seçici' })).toBeNull();
      expect(confirm).not.toHaveBeenCalled();
      fireEvent.click(screen.getByText('Değişiklikleri Kaydet'));
      await screen.findByRole('alert');
      expect(JSON.parse(String(fetch.mock.lastCall![1]?.body)).version).toBe('old');
      fireEvent.keyDown(window, { key: 'Escape' });
      fireEvent.click(screen.getByLabelText('Aramayı kapat'));
      expect(confirm).toHaveBeenCalledTimes(2);
      expect(screen.getByDisplayValue('Taslak')).toBeTruthy();
      expect(sessionStorage.getItem(key)).toContain('Taslak');
      expect(onClose).not.toHaveBeenCalled();
      expect(onSaved).not.toHaveBeenCalled();
      confirm.mockReturnValue(true);
      fireEvent.click(screen.getByText('Geri'));
      expect(sessionStorage.getItem(key)).toBeNull();
    } finally {
      confirm.mockRestore();
    }
  });

  it('opens the matching calendar month and focuses the day without opening an editor', async () => {
    const target = '2041-02-16';
    const fetch = vi.fn(async (url: string) => {
      if (url === '/api/tags') return Response.json([]);
      if (url.includes('calendar')) return Response.json({
        year: 2041, month: 2, monthName: 'Şubat', weeks: [{ days: [{ ...day([]), date: target }] }]
      });
      if (url.includes('search')) return page(['Plan']);
      return Response.json({ ...details('Plan'), date: target });
    });
    vi.stubGlobal('fetch', fetch);
    render(<App />);
    fireEvent.click(screen.getByText('Ara ve Filtrele'));
    fireEvent.click(await screen.findByText('Plan'));
    fireEvent.click(await screen.findByText('Takvimde göster'));
    await waitFor(() => expect(document.activeElement?.getAttribute('aria-label')).toContain(target));
    expect(fetch.mock.lastCall![0]).toBe('/api/calendar/month?year=2041&month=2');
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
