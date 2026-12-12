/** Local calendar-year window in UTC ms. The end is capped at "now" for the current year. */
export function yearWindow(year: number, now = Date.now()): { since: number; until: number } {
  const since = new Date(year, 0, 1).getTime();
  const until = Math.min(new Date(year + 1, 0, 1).getTime(), now);
  return { since, until };
}

export function isCurrentYear(year: number, now = new Date()): boolean {
  return now.getFullYear() === year;
}

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
export const monthName = (m: number) => MONTHS[m];
export const monthShort = (m: number) => MONTHS[m].slice(0, 3);
