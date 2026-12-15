import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as api from '../../src/api';
import { useTagDrafts } from '../../src/tags/useTagDrafts';
import { tag } from '../fixtures';

vi.mock('../../src/api');

function renderDrafts() {
  const tags = [tag('Plan'), tag('Ev')];
  const onSaved = vi.fn();
  const { result } = renderHook(() => useTagDrafts(tags, onSaved));
  return { result, onSaved };
}

describe('useTagDrafts', () => {
  beforeEach(() => { vi.resetAllMocks(); });

  it.each([
    ['   ', 'Etiket adı boş olamaz.'],
    [' pLaN  ', 'Etiket isimleri benzersiz olmalı.']
  ])('rejects "%s" before sending any changes', async (name, error) => {
    const { result, onSaved } = renderDrafts();
    const key = result.current.tagDrafts[1].key;
    act(() => result.current.updateTagDraft(key, { name }));
    await act(() => result.current.saveTagManager());

    expect(result.current.tagManagerError).toBe(error);
    expect(api.updateAgendaTag).not.toHaveBeenCalled();
    expect(api.createAgendaTag).not.toHaveBeenCalled();
    expect(api.deleteAgendaTag).not.toHaveBeenCalled();
    expect(onSaved).not.toHaveBeenCalled();
  });

  it('distinguishes edited, removed and newly added tags by identity', async () => {
    const { result, onSaved } = renderDrafts();
    const [first, second] = result.current.tagDrafts;
    act(() => {
      result.current.updateTagDraft(first.key, { name: ' Sprint ', color: '#d9ecff' });
      result.current.removeTagDraft(second.key);
      result.current.addTagDraft();
    });
    const added = result.current.tagDrafts[1];
    act(() => result.current.updateTagDraft(added.key, { name: ' Yeni ' }));

    await act(() => result.current.saveTagManager());

    expect(api.updateAgendaTag).toHaveBeenCalledWith('Plan', { name: 'Sprint', color: '#d9ecff' });
    expect(api.deleteAgendaTag).toHaveBeenCalledWith('Ev');
    expect(api.createAgendaTag).toHaveBeenCalledWith({ name: 'Yeni', color: added.color });
    expect(onSaved).toHaveBeenCalledOnce();
  });

  it('keeps edited values available for retry after a rejected save', async () => {
    const { result, onSaved } = renderDrafts();
    const key = result.current.tagDrafts[0].key;
    act(() => result.current.updateTagDraft(key, { name: 'Yeni isim' }));
    vi.mocked(api.updateAgendaTag).mockRejectedValueOnce(new Error('Offline'));

    await act(() => result.current.saveTagManager());

    expect(result.current.tagManagerError).toBe('Offline');
    expect(result.current.tagManagerSaving).toBe(false);
    expect(result.current.tagDrafts[0].name).toBe('Yeni isim');
    expect(onSaved).not.toHaveBeenCalled();
  });
});
