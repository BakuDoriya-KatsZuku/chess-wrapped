import type { Platform } from '../../data/types';
import type { StyleProfile } from '../types';

/**
 * IndexedDB cache of opponent style profiles, 7-day expiry (spec v2 section 10). Only the profile
 * is stored, never the opponent's games. Every call resolves quietly when IndexedDB is missing
 * (tests, private mode).
 */
export const PROFILE_TTL_MS = 7 * 86_400_000;
export const DB_NAME = 'chess-wrapped-style';
const STORE = 'profiles';

export interface CachedProfile {
  key: string;
  savedMs: number;
  profile: StyleProfile;
}

export const cacheKey = (platform: Platform, name: string, year: number) => `${platform}:${name.toLowerCase()}:${year}`;

function open(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'key' });
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function request<T>(req: IDBRequest<T>): Promise<T | null> {
  return new Promise((resolve) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null);
  });
}

export async function getCachedProfile(key: string, now = Date.now()): Promise<StyleProfile | null> {
  const db = await open();
  if (!db) return null;
  try {
    const row = (await request(db.transaction(STORE).objectStore(STORE).get(key))) as CachedProfile | undefined | null;
    if (!row || now - row.savedMs > PROFILE_TTL_MS) return null;
    return row.profile;
  } catch {
    return null;
  } finally {
    db.close();
  }
}

export async function putCachedProfile(key: string, profile: StyleProfile, now = Date.now()): Promise<void> {
  const db = await open();
  if (!db) return;
  try {
    await request(db.transaction(STORE, 'readwrite').objectStore(STORE).put({ key, savedMs: now, profile } satisfies CachedProfile));
  } catch {
    /* cache is optional */
  } finally {
    db.close();
  }
}

/** "Clear saved data": deletes the whole profile cache. */
export function clearStyleCache(): Promise<void> {
  if (typeof indexedDB === 'undefined') return Promise.resolve();
  return new Promise((resolve) => {
    try {
      const req = indexedDB.deleteDatabase(DB_NAME);
      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
      req.onblocked = () => resolve();
    } catch {
      resolve();
    }
  });
}
