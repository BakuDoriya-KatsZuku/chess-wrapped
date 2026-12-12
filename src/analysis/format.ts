/** "10 PM", "12 AM" for an hour of the day (wraps past 24). */
export function hour12(h: number): string {
  const x = ((Math.floor(h) % 24) + 24) % 24;
  return `${x % 12 === 0 ? 12 : x % 12} ${x < 12 ? 'AM' : 'PM'}`;
}
