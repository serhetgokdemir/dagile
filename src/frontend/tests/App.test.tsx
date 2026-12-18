import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi, type Mock } from 'vitest';
import App from '../src/App';
import type { CalendarMonth } from '../src/api';
import { day, tag } from './fixtures';

const month: CalendarMonth = {
  year: 2026, month: 12, monthName: 'Aralık 2026',
  weekdayNames: ['Çarşamba'], weeks: [{ days: [day([])] }]
};
const original = [tag('Plan')];

function renderApp(tags: Mock<typeof fetch>, calendar = vi.fn<typeof fetch>()) {
  calendar.mockImplementation(async () => Response.json(month));
  vi.stubGlobal('fetch', (url: string, init: RequestInit) =>
    url === '/api/tags' ? tags(url, init) : calendar(url, init));
  render(<App />);
  return screen.getByRole<HTMLButtonElement>('button', { name: 'Etiketleri Düzenle' });
}

async function renameTag(manage: HTMLButtonElement) {
  await waitFor(() => expect(manage.disabled).toBe(false));
  fireEvent.click(manage);
  fireEvent.change(screen.getByDisplayValue('Plan'), { target: { value: 'Sprint' } });
  fireEvent.click(screen.getByRole('button', { name: 'Değişiklikleri Kaydet' }));
}

describe('App recovery', () => {
  it('retries failed tag and calendar loads independently', async () => {
    const tags = vi.fn<typeof fetch>()
      .mockRejectedValueOnce(new Error('Offline'))
      .mockResolvedValueOnce(Response.json(original));
    const calendar = vi.fn<typeof fetch>().mockRejectedValueOnce(new Error('Offline'));
    const manage = renderApp(tags, calendar);

    await screen.findByText(/Takvim yüklenemedi/);
    expect(manage.disabled).toBe(true);
    fireEvent.click(await screen.findByRole('button', { name: 'Etiketleri yeniden yükle' }));
    await waitFor(() => expect(manage.disabled).toBe(false));
    expect(calendar).toHaveBeenCalledOnce();

    fireEvent.click(screen.getByRole('button', { name: 'Tekrar dene' }));
    await screen.findByText('Aralık 2026');
    expect(calendar.mock.calls[1][0]).toBe(calendar.mock.calls[0][0]);
    expect(tags).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('keeps the draft on a batch conflict and reloads the catalog on dismissal', async () => {
    const detail = 'Etiket listesi değişmiş.';
    const tags = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json(original))
      .mockResolvedValueOnce(Response.json({ detail }, {
        status: 409, headers: { 'Content-Type': 'application/problem+json; charset=utf-8' }
      }))
      .mockResolvedValueOnce(Response.json([tag('Güncel')]));
    const manage = renderApp(tags);

    await renameTag(manage);

    expect((await screen.findByRole('alert')).textContent?.trim()).toBe(detail);
    expect(screen.getByDisplayValue('Sprint')).toBeTruthy();
    expect(tags).toHaveBeenCalledTimes(2);
    const batch = tags.mock.calls[1][1];
    expect(batch?.method).toBe('PUT');
    expect(JSON.parse(String(batch?.body))).toEqual({
      original, tags: [{ ...original[0], name: 'Sprint' }]
    });

    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
    fireEvent.click(screen.getByRole('button', { name: 'Vazgeç' }));
    expect(screen.getByDisplayValue('Sprint')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Vazgeç' }));
    expect(confirm).toHaveBeenCalledTimes(2);
    confirm.mockRestore();
    await waitFor(() => expect(manage.disabled).toBe(false));
    fireEvent.click(manage);
    expect(screen.getByDisplayValue('Güncel')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('retries a failed tag refresh without repeating the successful batch', async () => {
    const tags = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json(original))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockRejectedValueOnce(new Error('Offline'))
      .mockResolvedValueOnce(Response.json([{ ...original[0], name: 'Sprint' }]));
    const manage = renderApp(tags);

    await renameTag(manage);

    await screen.findByText(/Etiketler kaydedildi/);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(manage.disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Etiketleri yeniden yükle' }));
    await waitFor(() => expect(manage.disabled).toBe(false));
    expect(tags.mock.calls.map(([, init]) => init?.method ?? 'GET')).toEqual(['GET', 'PUT', 'GET', 'GET']);
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
