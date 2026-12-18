import { useState } from 'react';
import { CalendarPanel } from './calendar/CalendarPanel';
import { useCalendar } from './calendar/useCalendar';
import { ErrorNotice } from './ErrorNotice';
import { DayDialog } from './dayNotes/DayDialog';
import { TagManager } from './tags/TagManager';
import { useTags } from './tags/useTags';

export default function App() {
  const catalog = useTags();
  const calendar = useCalendar();
  const [isTagManagerOpen, setIsTagManagerOpen] = useState(false);

  return (
    <>
      <main className="app-shell" inert={!!calendar.selectedDay || isTagManagerOpen}>
        <section className="hero">
          <div className="hero-header-row">
            <div className="hero-copy-block">
              <h1>Dagile</h1>
              <p className="hero-copy">
                Etiket/blok bazlı Agile takip uygulaması.
              </p>
            </div>

            <button className="ghost-button hero-action-button" type="button" onClick={() => setIsTagManagerOpen(true)} disabled={catalog.tagsLoading || Boolean(catalog.tagsError)}>
              Etiketleri Düzenle
            </button>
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
