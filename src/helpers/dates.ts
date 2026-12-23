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
