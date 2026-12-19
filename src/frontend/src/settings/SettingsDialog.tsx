import { useEffect } from 'react';
import { themes, type useTheme } from './useTheme';

type Props = ReturnType<typeof useTheme> & { onClose: () => void };

function ThemePreview() {
  return (
    <div className="theme-preview" aria-hidden="true">
      {['Pazartesi', 'Salı', 'Çarşamba'].map((day, index) => (
        <div className="theme-day" key={day}>
          <div><span>{day}</span><span className="day-number">{16 + index}</span></div>
          {index !== 2 && <div className="note-chip"><span>{index === 0 ? 'Planlama' : 'Toplantı'}</span></div>}
        </div>
      ))}
    </div>
  );
}

export function SettingsDialog({ theme, temporary, selectTheme, onClose }: Props) {
  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (event.key === 'Escape' && !event.isComposing) {
        event.preventDefault();
        onClose();
      }
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  return (
    <div className="modal-overlay" role="presentation"
      onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
      <aside className="settings-dialog" role="dialog" aria-modal="true" aria-labelledby="settings-title">
        <header className="settings-header">
          <h2 id="settings-title">Ayarlar</h2>
          <button className="modal-close" type="button" onClick={onClose} aria-label="Ayarları kapat">×</button>
        </header>
        <div className="settings-body">
          <ul className="settings-menu" aria-label="Ayar kategorileri">
            <li aria-current="true">
              <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M12 2a10 10 0 1 0 0 20c2 0 2.9-1.7 2-3.2-1.1-1.9 0-3.8 2.2-3.8H18c2.6 0 4-1.9 4-4.2C22 6 17.4 2 12 2Z" />
                <path d="M6.5 12h.1M9 7.7h.1M14 6.8h.1M18 10h.1" strokeWidth="2.8" strokeLinecap="round" />
              </svg>
              Tema
            </li>
          </ul>
          <section className="theme-panel" aria-labelledby="theme-title">
            <h3 id="theme-title">Vurgu rengi</h3>
            <p role="status">{temporary
              ? 'Seçimin kaydedilemedi. Sayfayı yenileyene kadar bu rengi kullanabilirsin.'
              : 'Seçimin anında uygulanır ve bu tarayıcıda saklanır.'}</p>
            <div className="theme-options" role="radiogroup" aria-labelledby="theme-title">
              {themes.map(option => (
                <label key={option.id} className="theme-option">
                  <input type="radio" name="theme" value={option.id} checked={theme === option}
                    autoFocus={theme === option} onChange={() => selectTheme(option)} />
                  <span className="theme-swatch" style={{ backgroundColor: option.accent }} aria-hidden="true">
                    {theme === option && (
                      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="white" strokeWidth="2.2"
                        strokeLinecap="round" strokeLinejoin="round"><path d="m3 8 3 3 7-7" /></svg>
                    )}
                  </span>
                  {option.name}
                </label>
              ))}
            </div>
            <h4>Önizleme</h4>
            <ThemePreview />
          </section>
        </div>
      </aside>
    </div>
  );
}
