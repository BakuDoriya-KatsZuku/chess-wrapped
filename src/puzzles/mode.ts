/** The loader's last mode (Watch or Solve), remembered between visits. */
export type LoaderMode = 'watch' | 'solve';

const KEY = 'cw-loader-mode';

export function readMode(): LoaderMode {
  try {
    return localStorage.getItem(KEY) === 'solve' ? 'solve' : 'watch';
  } catch {
    return 'watch';
  }
}

export function writeMode(mode: LoaderMode): void {
  try {
    localStorage.setItem(KEY, mode);
  } catch {
    /* private mode: the choice just is not remembered */
  }
}

const SEEN_KEY = 'cw-puzzle-seen';
const SEEN_MAX = 400;

/** Puzzle ids shown on earlier visits, so a returning player gets fresh ones. */
export function readSeen(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(SEEN_KEY) ?? '[]');
    return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function writeSeen(ids: Iterable<string>): void {
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify([...ids].slice(-SEEN_MAX)));
  } catch {
    /* ignore */
  }
}
