import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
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

  it('locks the entire editor while saving and keeps the draft after a conflict', async () => {
    let fail!: (error: Error) => void;
    vi.mocked(api.updateAgendaNote).mockReturnValueOnce(new Promise((_, reject) => { fail = reject; }));
    vi.mocked(api.fetchNoteDetails).mockResolvedValueOnce({ ...full, tags: [{ id: '1', name: 'Ev', color: '#fff' }] });
    renderDay();
    fireEvent.click(await screen.findByText(preview.title));
    fireEvent.click(await screen.findByRole('button', { name: 'Düzenle' }));
    const title = screen.getByLabelText<HTMLInputElement>('Başlık');
    fireEvent.change(title, { target: { value: 'Yeni başlık' } });
    fireEvent.click(screen.getByRole('button', { name: /Değişiklikleri Kaydet/ }));
    expect(title.disabled).toBe(true);
    expect(screen.getByPlaceholderText<HTMLTextAreaElement>(/madde 1/).disabled).toBe(true);
    expect(screen.queryByRole('button', { name: /etiketini kaldır/ })).toBeNull();
    expect(screen.getAllByRole<HTMLButtonElement>('button').every(button => button.disabled)).toBe(true);
    fireEvent.submit(title.form!);
    expect(api.updateAgendaNote).toHaveBeenCalledOnce();
    fail(new ApiError('Not değişmiş.', 409));
    await screen.findByRole('alert');
    expect(title.disabled).toBe(false);
    expect(title.value).toBe('Yeni başlık');
    expect(screen.getByRole('button', { name: /etiketini kaldır/ })).toBeTruthy();
  });

  it('guards back, overlay, close and page unload until the user discards the draft', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    renderDay();
    await screen.findByText(preview.title);
    fireEvent.click(screen.getByRole('button', { name: 'Yeni not ekle' }));
    fireEvent.change(screen.getByLabelText('Başlık'), { target: { value: 'Taslak' } });
    expect(window.dispatchEvent(new Event('beforeunload', { cancelable: true }))).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Geri' }));
    fireEvent.click(screen.getByRole('presentation'));
    fireEvent.click(screen.getByRole('button', { name: '×' }));
    expect(confirm).toHaveBeenCalledTimes(3);
    expect(screen.getByDisplayValue('Taslak')).toBeTruthy();
    confirm.mockReturnValue(true);
    fireEvent.click(screen.getByRole('button', { name: 'Geri' }));
    expect(window.dispatchEvent(new Event('beforeunload', { cancelable: true }))).toBe(true);
    expect(sessionStorage.length).toBe(0);
    expect(screen.queryByRole('textbox')).toBeNull();
  });

  it('retries a restored draft with the same request ID and clears it only on success', async () => {
    vi.mocked(api.createAgendaNote).mockRejectedValueOnce(new Error('Offline')).mockResolvedValueOnce(full);
    renderDay();
    await submitNewNote();
    await screen.findByRole('alert');
    cleanup();
    renderDay();
    await screen.findByText(preview.title);
    fireEvent.click(screen.getByRole('button', { name: 'Yeni not ekle' }));
    expect(screen.getByDisplayValue('**Taslak**')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Kaydet/ }));
    await waitFor(() => expect(screen.queryByRole('textbox')).toBeNull());
    const calls = vi.mocked(api.createAgendaNote).mock.calls;
    expect(calls[1]).toEqual(calls[0]);
    expect(sessionStorage.length).toBe(0);
    fireEvent.click(screen.getByRole('button', { name: 'Yeni not ekle' }));
    expect(screen.queryByDisplayValue('Rapor')).toBeNull();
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
