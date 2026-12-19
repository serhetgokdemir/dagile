import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../../src/App';
import { themes } from '../../src/settings/useTheme';
import { tag } from '../fixtures';

function renderApp() {
  const fetch = vi.fn(async (url: string) => Response.json(url === '/api/tags'
    ? [tag('İş')] : { monthName: 'Aralık', weeks: [] }));
  vi.stubGlobal('fetch', fetch);
  const view = render(<App />);
  const button = screen.getByRole('button', { name: 'Ayarlar' });
  fireEvent.click(button);
  return { ...view, button, fetch };
}

function radio(name: string) {
  return screen.getByRole<HTMLInputElement>('radio', { name });
}

afterEach(() => {
  document.documentElement.removeAttribute('style');
});

describe('SettingsDialog', () => {
  it('opens on the selected theme, blocks search and restores focus after closing', async () => {
    const { button } = renderApp();
    expect(button.previousElementSibling?.textContent).toBe('Etiketleri Düzenle');
    expect(screen.getByRole('dialog', { name: 'Ayarlar' })).toBeTruthy();
    expect(screen.getByRole('main').hasAttribute('inert')).toBe(true);
    expect(document.activeElement).toBe(radio('Yeşil'));
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
    expect(screen.queryByRole('searchbox')).toBeNull();
    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => expect(document.activeElement).toBe(button));
    expect(screen.getByRole('main').hasAttribute('inert')).toBe(false);
    fireEvent.click(button);
    fireEvent.click(screen.getByRole('dialog').parentElement!);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('applies each palette immediately, remembers it locally and leaves tags unchanged', async () => {
    const { fetch, unmount } = renderApp();
    await screen.findByText('Aralık');
    const root = document.documentElement.style;
    expect(root.getPropertyValue('--accent')).toBe('#145c29');
    expect(screen.getAllByRole('radio')).toHaveLength(themes.length);
    for (const theme of themes.slice(1)) {
      fireEvent.click(radio(theme.name));
      expect(radio(theme.name).checked).toBe(true);
      expect(root.getPropertyValue('--accent')).toBe(theme.accent);
      expect(root.getPropertyValue('--accent-soft')).toBe(theme.soft);
      expect(localStorage.getItem('dagile:theme')).toBe(theme.id);
    }
    expect(fetch).toHaveBeenCalledTimes(2);
    unmount();
    renderApp();
    await screen.findByText('Aralık');
    expect(radio('Kiremit').checked).toBe(true);
    fireEvent.click(radio('Yeşil'));
    expect(root.getPropertyValue('--accent')).toBe('#145c29');
    fireEvent.click(screen.getByLabelText('Ayarları kapat'));
    fireEvent.click(screen.getByText('Etiketleri Düzenle'));
    expect(screen.getByRole('button', { name: 'İş için renk #f7d7d9' }).getAttribute('aria-pressed')).toBe('true');
  });

  it('falls back on unknown values and reflects changes in other tabs', async () => {
    localStorage.setItem('dagile:theme', 'unknown');
    renderApp();
    await screen.findByText('Aralık');
    expect(radio('Yeşil').checked).toBe(true);
    localStorage.setItem('dagile:theme', 'blue');
    fireEvent(window, new StorageEvent('storage', { key: 'dagile:theme', newValue: 'blue' }));
    expect(radio('Mavi').checked).toBe(true);
    localStorage.clear();
    fireEvent(window, new StorageEvent('storage', { key: null }));
    expect(radio('Yeşil').checked).toBe(true);
  });

  it('keeps the in-memory selection if storage is blocked', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
    const { button } = renderApp();
    await screen.findByText('Aralık');
    fireEvent.click(radio('Mor'));
    fireEvent.click(screen.getByLabelText('Ayarları kapat'));
    fireEvent.click(button);
    expect(radio('Mor').checked).toBe(true);
    expect(screen.getByRole('status').textContent).toContain('Seçimin kaydedilemedi');
  });
});
