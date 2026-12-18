export const firstYear = 1900;
export const lastYear = 2100;

export function withinCalendar(date: string) {
  const year = Number(date.slice(0, 4));
  return year >= firstYear && year <= lastYear;
}
