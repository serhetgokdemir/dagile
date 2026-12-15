import { useEffect, useRef, useState } from 'react';

const monthNames = [
  'Ocak',
  'Şubat',
  'Mart',
  'Nisan',
  'Mayıs',
  'Haziran',
  'Temmuz',
  'Ağustos',
  'Eylül',
  'Ekim',
  'Kasım',
  'Aralık'
];

type Props = {
  year: number;
  month: number;
  onSelect: (selection: { year: number; month: number }) => void;
  onClose: () => void;
};

export function MonthPicker({ year, month, onSelect, onClose }: Props) {
  const [pickerYear, setPickerYear] = useState(year);
  const [pickerMonth, setPickerMonth] = useState(month);
  const selectedYear = useRef<HTMLButtonElement>(null);
  const selectedMonth = useRef<HTMLButtonElement>(null);
  const startYear = 2020;
  const endYear = Math.max(2030, year);
  const yearOptions = Array.from({ length: endYear - startYear + 1 }, (_, index) => startYear + index);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      selectedYear.current?.scrollIntoView({ block: 'center' });
      selectedMonth.current?.scrollIntoView({ block: 'center' });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [pickerYear, pickerMonth]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  function applyMonthPickerSelection() {
    onSelect({ year: pickerYear, month: pickerMonth });
    onClose();
  }

  return (
    <div className="month-picker-overlay" role="presentation" onClick={onClose}>
      <aside
        className="month-picker-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Ay seçici"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="month-picker-header">
          <div>
            <p className="modal-eyebrow">Tarih seç</p>
            <h3>Ay ve yıl seç</h3>
          </div>
          <button className="modal-close" type="button" onClick={onClose}>
            ×
          </button>
        </header>

        <div className="month-picker-body">
          <section className="month-picker-column">
            <h4>Yıllar</h4>
            <div className="month-picker-wheel" aria-label="Yıl listesi">
              {yearOptions.map((optionYear) => (
                <button
                  key={optionYear}
                  ref={pickerYear === optionYear ? selectedYear : undefined}
                  className={`month-picker-option ${pickerYear === optionYear ? 'active' : ''}`}
                  type="button"
                  onClick={() => setPickerYear(optionYear)}
                  aria-pressed={pickerYear === optionYear}
                >
                  {optionYear}
                </button>
              ))}
            </div>
          </section>

          <section className="month-picker-column">
            <h4>Aylar</h4>
            <div className="month-picker-wheel" aria-label="Ay listesi">
              {monthNames.map((label, index) => {
                const optionMonth = index + 1;

                return (
                  <button
                    key={label}
                    ref={pickerMonth === optionMonth ? selectedMonth : undefined}
                    className={`month-picker-option ${pickerMonth === optionMonth ? 'active' : ''}`}
                    type="button"
                    onClick={() => setPickerMonth(optionMonth)}
                    aria-pressed={pickerMonth === optionMonth}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        <footer className="month-picker-footer">
          <button className="ghost-button" type="button" onClick={onClose}>
            Vazgeç
          </button>
          <button className="primary-button" type="button" onClick={applyMonthPickerSelection}>
            Git
          </button>
        </footer>
      </aside>
    </div>
  );
}
