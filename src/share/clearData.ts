/**
 * "Clear saved data" (spec v2 section 11). Everything the app stores in the browser lives under the
 * `cw-` prefix: localStorage keys (loader mode, seen puzzles, hint flags, found eggs) and IndexedDB
 * databases named `cw-*` or `chess-wrapped*` (the opponent style cache is `chess-wrapped-style`).
 * Any new storage must use one of these prefixes so this button removes it.
 */
export const STORAGE_PREFIX = 'cw-';
/** IndexedDB database names: the prefix, plus the style cache's `chess-wrapped-style`. */
export const DB_PREFIXES = [STORAGE_PREFIX, 'chess-wrapped'];

export interface ClearResult { keys: number; databases: number }

/** Removes localStorage keys that start with the prefix. Returns how many were removed. */
export function clearLocalKeys(storage: Pick<Storage, 'length' | 'key' | 'removeItem'>): number {
  const doomed: string[] = [];
  for (let i = 0; i < storage.length; i++) {
    const k = storage.key(i);
    if (k && k.startsWith(STORAGE_PREFIX)) doomed.push(k);
  }
  doomed.forEach((k) => storage.removeItem(k));
  return doomed.length;
}

function deleteDatabase(name: string): Promise<void> {
  return new Promise((resolve) => {
    const req = indexedDB.deleteDatabase(name);
    // A blocked delete finishes once other tabs close; do not make the button wait for it.
    req.onsuccess = req.onerror = req.onblocked = () => resolve();
  });
}

export async function clearSavedData(): Promise<ClearResult> {
  let keys = 0;
  let databases = 0;
  try {
    keys = clearLocalKeys(window.localStorage);
  } catch {
    // Storage blocked: nothing saved, nothing to clear.
  }
  try {
    const list = typeof indexedDB.databases === 'function' ? await indexedDB.databases() : [];
    const names = list.map((d) => d.name).filter((n): n is string => Boolean(n) && DB_PREFIXES.some((p) => n!.startsWith(p)));
    await Promise.all(names.map(deleteDatabase));
    databases = names.length;
  } catch {
    // IndexedDB unavailable (private mode in some browsers).
  }
  return { keys, databases };
}
