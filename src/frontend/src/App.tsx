import { useState } from 'react';
import { CalendarPanel } from './calendar/CalendarPanel';
import { useCalendar } from './calendar/useCalendar';
import { DayDialog } from './dayNotes/DayDialog';
import { TagManager } from './tags/TagManager';
import { useTags } from './tags/useTags';

export default function App() {
  const { catalog, loadTags } = useTags();
  const calendar = useCalendar();
  const [isTagManagerOpen, setIsTagManagerOpen] = useState(false);

  return (
    <main className="app-shell">
      <section className="hero">
        <div className="hero-header-row">
          <div className="hero-copy-block">
            <h1>Dagile</h1>
            <p className="hero-copy">
              Etiket/blok bazlı Agile takip uygulaması.
            </p>
          </div>

          <button className="ghost-button hero-action-button" type="button" onClick={() => setIsTagManagerOpen(true)} disabled={catalog.tagsLoading}>
            Etiketleri Düzenle
          </button>
        </div>
      </section>

      <CalendarPanel {...calendar.panel} />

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
          onReload={loadTags}
          onClose={() => setIsTagManagerOpen(false)}
        />
      )}
    </main>
  );
}
