import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as api from '../../src/api';
import { DayDialog } from '../../src/dayNotes/DayDialog';
import { ApiError } from '../../src/http';
import { day, details, summary } from '../fixtures';

vi.mock('../../src/api');

const preview = { ...summary('Plan'), contentPreview: 'a'.repeat(96) + '...' };
const full = { ...details('Plan'), content: 'a'.repeat(96) + '\n\n**Son bölüm**' };

function renderDay(snapshot: api.AgendaNoteSummary[] = [preview]) {
  const onRefresh = vi.fn<() => Promise<void>>().mockResolvedValue(undefined);
  render(
    <DayDialog
      day={day(snapshot)}
      catalog={{ tags: [], tagsLoading: false, tagsError: null, reloadTags: vi.fn() }}
      onReordered={vi.fn()}
      onRefresh={onRefresh}
      onClose={vi.fn()}
    />
  );
  return onRefresh;
}

async function submitNewNote() {
  await screen.findByText(preview.title);
  fireEvent.click(screen.getByRole('button', { name: 'Yeni not ekle' }));
  fireEvent.change(screen.getByLabelText('Başlık'), { target: { value: 'Rapor' } });
  fireEvent.change(screen.getByPlaceholderText(/madde 1/), { target: { value: '**Taslak**' } });
  fireEvent.click(screen.getByRole('button', { name: /Kaydet/ }));
}

describe('DayDialog recovery', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(api.fetchNotesForDate).mockResolvedValue([preview]);
  });

  it('never opens a truncated preview for editing when the detail request fails', async () => {
    vi.mocked(api.fetchNoteDetails)
      .mockRejectedValueOnce(new Error('Offline'))
      .mockResolvedValueOnce(full);
    renderDay();

    fireEvent.click(await screen.findByText(preview.title));
    const retry = await screen.findByRole('button', { name: 'Tekrar dene' });
    expect(screen.queryByRole('button', { name: 'Düzenle' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Notu sil' })).toBeNull();

    fireEvent.click(retry);
    fireEvent.click(await screen.findByRole('button', { name: 'Düzenle' }));
    expect(api.fetchNoteDetails).toHaveBeenLastCalledWith(preview.id);
    expect(screen.getByPlaceholderText<HTMLTextAreaElement>(/madde 1/).value).toBe(full.content);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it.each([
    { dailyFails: true, monthlyFails: false },
    { dailyFails: false, monthlyFails: true },
    { dailyFails: true, monthlyFails: true }
  ])('retries only reads after a successful create ($dailyFails day failure, $monthlyFails month failure)',
    async ({ dailyFails, monthlyFails }) => {
      const updated = [preview, summary('Rapor')];
      const daily = vi.mocked(api.fetchNotesForDate).mockResolvedValueOnce([preview]);
      if (dailyFails) daily.mockRejectedValueOnce(new Error('Offline'));
      daily.mockResolvedValue(updated);
      vi.mocked(api.createAgendaNote).mockResolvedValue(details('Rapor'));
      const refresh = renderDay();
      if (monthlyFails) refresh.mockRejectedValueOnce(new Error('Offline'));

      await submitNewNote();

      const retry = await screen.findByRole('button', { name: 'Yeniden yükle' });
      expect(screen.queryByRole('textbox')).toBeNull();
      expect(screen.getByRole('alert').textContent).toContain('kaydedildi');
      if (!dailyFails) expect(screen.getByText('Rapor')).toBeTruthy();

      fireEvent.click(retry);
      await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
      expect(screen.getByText('Rapor')).toBeTruthy();
      expect(api.createAgendaNote).toHaveBeenCalledOnce();
      expect(daily).toHaveBeenCalledTimes(3);
      expect(refresh).toHaveBeenCalledTimes(2);
    });

  it.each([
    [new ApiError('Başlığı kontrol et.', 400), 'Başlığı kontrol et.'],
    [new ApiError('Bağlantı kesildi.'), 'Kayıt doğrulanamadı']
  ] as const)('keeps an unsaved draft after %s', async (error, message) => {
    vi.mocked(api.createAgendaNote).mockRejectedValueOnce(error);
    const refresh = renderDay();

    await submitNewNote();

    expect((await screen.findByRole('alert')).textContent).toContain(message);
    expect(screen.getByDisplayValue('Rapor')).toBeTruthy();
    expect(screen.getByDisplayValue('**Taslak**')).toBeTruthy();
    expect(api.createAgendaNote).toHaveBeenCalledOnce();
    expect(refresh).not.toHaveBeenCalled();
  });

  it('does not report an empty day when the initial read fails without cached notes', async () => {
    vi.mocked(api.fetchNotesForDate).mockRejectedValueOnce(new Error('Offline'));
    renderDay([]);
    const retry = await screen.findByRole('button', { name: 'Yeniden yükle' });
    expect(screen.queryByText('Bu gün için not yok.')).toBeNull();

    fireEvent.click(retry);
    await screen.findByText(preview.title);
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
