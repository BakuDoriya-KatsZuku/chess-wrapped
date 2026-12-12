import type { CSSProperties, KeyboardEvent } from 'react';
import { monthShort } from '../data/year';

/** Formatting and small UI helpers shared by the cards, screens and meme lines. */

export const fmtN = (n: number) => n.toLocaleString('en-US');

/** "blitz" -> "Blitz". */
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** "Oct 18" in the viewer's local time zone. */
export function fmtDay(ms: number): string {
  const d = new Date(ms);
  return `${monthShort(d.getMonth())} ${d.getDate()}`;
}

/**
 * "Oct 18-20" within one month, "Oct 30 - Nov 2" across months, "Oct 18" for one day.
 * With long = true the dash becomes "to": "Oct 18 to 20".
 */
export function fmtRange(startMs: number, endMs: number, long = false): string {
  const a = new Date(startMs);
  const b = new Date(endMs);
  if (a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth()) {
    if (a.getDate() === b.getDate()) return fmtDay(startMs);
    return `${fmtDay(startMs)}${long ? ' to ' : '-'}${b.getDate()}`;
  }
  return `${fmtDay(startMs)}${long ? ' to ' : ' - '}${fmtDay(endMs)}`;
}

/** Signed number with a real minus sign: +216, -40, 0. */
export function fmtSigned(n: number): string {
  if (n > 0) return `+${fmtN(n)}`;
  if (n < 0) return `−${fmtN(Math.abs(n))}`;
  return '0';
}

/** Animation-delay helper for the shared entrance classes. */
export const delay = (ms: number) => ({ '--delay': `${ms}ms` }) as CSSProperties;

/** Keep Enter and Space for the focused control: the story shell uses them to navigate and pause. */
export function keepKeys(e: KeyboardEvent) {
  if (e.key === 'Enter' || e.key === ' ') e.stopPropagation();
}

