import { useSyncExternalStore } from 'react';
import { EGG_IDS } from './data';
import { addFound, defaultStore, FOUND_EVENT, FOUND_KEY, readFound, type KeyValueStore } from './logic';

/** The egg found most recently this visit; the credits page highlights it. */
let justFound: string | null = null;
export const markJustFound = (id: string) => { justFound = id; };
export const getJustFound = () => justFound;
export const clearJustFound = () => { justFound = null; };

let cachedRaw: string | null | undefined;
let cachedList: string[] = [];

function snapshot(): string[] {
  let raw: string | null = null;
  try {
    raw = defaultStore()?.getItem(FOUND_KEY) ?? null;
  } catch {
    raw = null;
  }
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedList = readFound(defaultStore(), EGG_IDS);
  }
  return cachedList;
}

function subscribe(cb: () => void): () => void {
  window.addEventListener(FOUND_EVENT, cb);
  window.addEventListener('storage', cb);
  return () => {
    window.removeEventListener(FOUND_EVENT, cb);
    window.removeEventListener('storage', cb);
  };
}

const serverSnapshot: string[] = [];

/** Ids of the eggs found so far (live: updates when an egg is found anywhere). */
export function useFound(): string[] {
  return useSyncExternalStore(subscribe, snapshot, () => serverSnapshot);
}

/**
 * Marks an egg found: stored in localStorage, remembered for the credits page, and announced to listeners.
 * Safe without a browser (tests pass their own store).
 */
export function discoverEgg(id: string, store: KeyValueStore | null = defaultStore()): string[] {
  const list = addFound(id, store, EGG_IDS);
  if (EGG_IDS.has(id)) markJustFound(id);
  try {
    if (typeof window !== 'undefined') window.dispatchEvent(new Event(FOUND_EVENT));
  } catch {
    /* ignore */
  }
  return list;
}
