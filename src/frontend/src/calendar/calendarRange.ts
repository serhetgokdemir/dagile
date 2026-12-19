export const firstYear = 1900;
export const lastYear = 2100;

export function withinCalendar(date: string) {
  const year = Number(date.slice(0, 4));
  return year >= firstYear && year <= lastYear;
}

export function localDate(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}
