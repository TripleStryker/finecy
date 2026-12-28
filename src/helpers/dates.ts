/** Shows a calendar date such as 2026-12-31 without moving it between time zones. */
export const formatDate = (date: string) => date.split('-').reverse().join('.');

export const toCalendarDate = (date: Date) =>
  [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');

const MONTHS =
  'January February March April May June July August September October November December'.split(
    ' ',
  );

export const formatMonth = (month: string) =>
  `${MONTHS[Number(month.slice(5, 7)) - 1]} ${month.slice(0, 4)}`;

/** A day in the middle of a sentence: "23 December", with the year when it is another one. */
export function formatDayShort(
  date: string,
  today = toCalendarDate(new Date()),
) {
  const day = `${Number(date.slice(8))} ${formatMonth(date)}`;

  return date.slice(0, 4) === today.slice(0, 4) ? day.slice(0, -5) : day;
}

const DAYS = 'Sunday Monday Tuesday Wednesday Thursday Friday Saturday'.split(
  ' ',
);

/** Names a day for a heading: Today, Yesterday or "Saturday, 19 December 2026". */
export function formatDay(date: string, today = toCalendarDate(new Date())) {
  const yesterday = new Date(`${today}T12:00:00`);

  yesterday.setDate(yesterday.getDate() - 1);

  if (date === today) return 'Today';
  if (date === toCalendarDate(yesterday)) return 'Yesterday';

  const weekday = DAYS[new Date(`${date}T12:00:00`).getDay()];

  return `${weekday}, ${Number(date.slice(8))} ${formatMonth(date)}`;
}
