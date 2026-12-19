import { useEffect, useLayoutEffect, useState } from 'react';

export const themes = [
  { id: 'green', name: 'Yeşil', accent: '#145c29', soft: '#e6f7ea' },
  { id: 'teal', name: 'Turkuaz', accent: '#1ca19a', soft: '#def5f2' },
  { id: 'blue', name: 'Mavi', accent: '#24589a', soft: '#e6f0fd' },
  { id: 'purple', name: 'Mor', accent: '#69439b', soft: '#f1eafd' },
  { id: 'wine', name: 'Bordo', accent: '#933453', soft: '#fbe8ef' },
  { id: 'clay', name: 'Kiremit', accent: '#984527', soft: '#fcece3' }
] as const;

type Theme = typeof themes[number];
const storageKey = 'dagile:theme';

function readPreference() {
  try {
    const id = localStorage.getItem(storageKey);
    return { theme: themes.find(theme => theme.id === id) ?? themes[0], temporary: false };
  } catch {
    return { theme: themes[0], temporary: true };
  }
}

export function useTheme() {
  const [{ theme, temporary }, setPreference] = useState(readPreference);

  useLayoutEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--accent', theme.accent);
    root.style.setProperty('--accent-soft', theme.soft);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme.accent);
  }, [theme]);

  useEffect(() => {
    function sync(event: StorageEvent) {
      if (event.key === storageKey || event.key === null) setPreference(readPreference());
    }
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  function selectTheme(theme: Theme) {
    try {
      localStorage.setItem(storageKey, theme.id);
      setPreference({ theme, temporary: false });
    } catch {
      setPreference({ theme, temporary: true });
    }
  }

  return { theme, temporary, selectTheme };
}
