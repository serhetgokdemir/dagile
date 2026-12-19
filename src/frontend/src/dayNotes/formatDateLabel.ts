const formatter = new Intl.DateTimeFormat('tr-TR', {
  day: '2-digit',
  month: 'long',
  year: 'numeric'
});

export function formatDateLabel(date: string) {
  return formatter.format(new Date(`${date}T00:00:00`));
}
