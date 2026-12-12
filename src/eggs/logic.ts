/** Pure logic for the easter eggs: found-state storage, tap counting, the diya sequence. No React, no DOM. */

export const FOUND_KEY = 'cw-eggs-found-v1';
export const FOUND_EVENT = 'cw-eggs-changed';

/** The part of Storage the eggs need (so tests can pass a plain object). */
export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** localStorage when it exists and works (private mode and tests can throw or lack it). */
export function defaultStore(): KeyValueStore | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage;
  } catch {
    return null;
  }
}

/** Ids of the eggs found so far, in the order they were found. Unknown or broken data reads as empty. */
export function readFound(store: KeyValueStore | null = defaultStore(), valid?: ReadonlySet<string>): string[] {
  if (!store) return [];
  try {
    const raw = store.getItem(FOUND_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const out: string[] = [];
    for (const id of parsed) {
      if (typeof id === 'string' && !out.includes(id) && (!valid || valid.has(id))) out.push(id);
    }
    return out;
  } catch {
    return [];
  }
}

/** Adds an id to the found list (no duplicates). Returns the new list; a failing store keeps the list in memory only. */
export function addFound(id: string, store: KeyValueStore | null = defaultStore(), valid?: ReadonlySet<string>): string[] {
  const list = readFound(store, valid);
  if (list.includes(id) || (valid && !valid.has(id))) return list;
  const next = [...list, id];
  try {
    store?.setItem(FOUND_KEY, JSON.stringify(next));
  } catch {
    /* storage full or blocked: the egg still works for this visit */
  }
  return next;
}

/**
 * Counts taps: returns a function you call on every tap with a timestamp (ms).
 * It returns true on the tap that completes `count` taps, each within `windowMs` of the previous one, then resets.
 */
export function createTapCounter(count: number, windowMs: number): (now: number) => boolean {
  let n = 0;
  let last = -Infinity;
  return (now) => {
    n = now - last <= windowMs ? n + 1 : 1;
    last = now;
    if (n >= count) {
      n = 0;
      last = -Infinity;
      return true;
    }
    return false;
  };
}

/** One step of the "Diya, Progress chart, Smiley face" sequence. */
export interface SequenceFrame {
  glyph: string;
  label: string;
}

export const DIYA_SEQUENCE: readonly SequenceFrame[] = [
  { glyph: '🪔', label: 'Diya' },
  { glyph: '📈', label: 'Progress chart' },
  { glyph: '🙂', label: 'Smiley face' },
];

export const SEQUENCE_STEP_MS = 900;

/** How many frames of the sequence are visible after `elapsedMs` (1 right away, all of them after the last step). */
export function visibleFrames(total: number, elapsedMs: number, stepMs = SEQUENCE_STEP_MS): number {
  if (total <= 0) return 0;
  const n = Math.floor(Math.max(0, elapsedMs) / stepMs) + 1;
  return Math.min(total, n);
}
