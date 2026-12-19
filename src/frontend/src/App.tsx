import { useEffect, useRef, useState } from 'react';
import { CalendarPanel } from './calendar/CalendarPanel';
import { useCalendar } from './calendar/useCalendar';
import { ErrorNotice } from './ErrorNotice';
import { DayDialog } from './dayNotes/DayDialog';
import { SearchDialog } from './search/SearchDialog';
import { SearchIcon } from './search/SearchIcon';
import { SettingsDialog } from './settings/SettingsDialog';
import { SettingsIcon } from './settings/SettingsIcon';
import { useTheme } from './settings/useTheme';
import { TagManager } from './tags/TagManager';
import { useTags } from './tags/useTags';

export default function App() {
  const theme = useTheme();
  const catalog = useTags();
  const calendar = useCalendar();
  const [isTagManagerOpen, setIsTagManagerOpen] = useState(false);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const settingsButton = useRef<HTMLButtonElement>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const searchButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    function openSearch(event: KeyboardEvent) {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'k' ||
          event.altKey || event.shiftKey || event.isComposing || document.querySelector('[role="dialog"]')) return;
      event.preventDefault();
      setSearchOpen(true);
    }
    window.addEventListener('keydown', openSearch);
    return () => window.removeEventListener('keydown', openSearch);
  }, []);

  function closeSearch() {
    setSearchOpen(false);
    requestAnimationFrame(() => searchButton.current?.focus());
  }

  return (
    <>
      <main className="app-shell" inert={!!calendar.selectedDay || isTagManagerOpen || searchOpen || settingsOpen}>
        <section className="hero">
          <div className="hero-header-row">
            <div className="hero-copy-block">
              <h1>Dagile</h1>
              <p className="hero-copy">
                Etiket/blok bazlı Agile takip uygulaması.
              </p>
            </div>

            <div className="hero-actions">
              <button ref={searchButton} className="ghost-button hero-action-button search-trigger" type="button"
                aria-label="Ara ve Filtrele" aria-haspopup="dialog" aria-keyshortcuts="Control+k Meta+k" onClick={() => setSearchOpen(true)}>
                <SearchIcon />
                <span className="search-label-full">Ara ve Filtrele</span>
                <span className="search-label-short">Ara</span>
                <kbd aria-hidden="true">{/Mac/i.test(navigator.platform) ? '⌘ K' : 'Ctrl K'}</kbd>
              </button>
              <button className="ghost-button hero-action-button" type="button" onClick={() => setIsTagManagerOpen(true)} disabled={catalog.tagsLoading || Boolean(catalog.tagsError)}>
                Etiketleri Düzenle
              </button>
              <button ref={settingsButton} className="ghost-button hero-action-button settings-trigger" type="button"
                aria-haspopup="dialog" onClick={() => setSettingsOpen(true)}>
                <SettingsIcon />
                Ayarlar
              </button>
            </div>
          </div>
          {catalog.tagsError && (
            <ErrorNotice message={catalog.tagsError} onRetry={() => catalog.reloadTags()} retryLabel="Etiketleri yeniden yükle" />
          )}
        </section>

        <CalendarPanel {...calendar.panel} />
      </main>

      {calendar.selectedDay && (
        <DayDialog
          key={calendar.selectedDay.date}
          day={calendar.selectedDay}
          catalog={catalog}
          onClose={calendar.closeDay}
          onReordered={calendar.updateDayNotes}
          onRefresh={calendar.refreshCalendar}
        />
      )}

      {searchOpen && (
        <SearchDialog catalog={catalog} onClose={closeSearch} onSaved={calendar.panel.retryCalendar}
          onShowDate={date => {
            setSearchOpen(false);
            calendar.showDate(date);
          }} />
      )}

      {settingsOpen && (
        <SettingsDialog {...theme} onClose={() => {
          setSettingsOpen(false);
          requestAnimationFrame(() => settingsButton.current?.focus());
        }} />
      )}

      {isTagManagerOpen && (
        <TagManager
          tags={catalog.tags}
          onReload={catalog.reloadTags}
          onClose={() => setIsTagManagerOpen(false)}
        />
      )}
    </>
  );
}
