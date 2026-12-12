/** Viram's own ratings (username UzuHa_SasuTo on both sites): live fetch in the browser, static fallback. */

export const VIRAM_LICHESS = 'UzuHa_SasuTo';
export const VIRAM_CHESSCOM = 'uzuha_sasuto';
export const LICHESS_URL = `https://lichess.org/api/user/${VIRAM_LICHESS}`;
export const CHESSCOM_URL = `https://api.chess.com/pub/player/${VIRAM_CHESSCOM}/stats`;

export interface SiteRatings {
  bullet: number | null;
  blitz: number | null;
  rapid: number | null;
  /** Provisional ratings (too few games), shown with a "?". */
  provisional: Array<'bullet' | 'blitz' | 'rapid'>;
}

export interface ViramRatings {
  lichess: SiteRatings;
  chesscom: SiteRatings | null;
  /** True when each site's numbers came from the live API (false: the static snapshot, or nothing for Chess.com). */
  live: { lichess: boolean; chesscom: boolean };
}

/** Snapshot of the Lichess profile, taken 12 December 2026. Chess.com cannot be fetched at build time, so it has no snapshot. */
export const LICHESS_SNAPSHOT: SiteRatings = {
  bullet: 2223,
  blitz: 1863,
  rapid: 1938,
  provisional: ['blitz'],
};
export const SNAPSHOT_DATE = '12 Dec 2026';

export const FALLBACK_RATINGS: ViramRatings = {
  lichess: LICHESS_SNAPSHOT,
  chesscom: null,
  live: { lichess: false, chesscom: false },
};

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.round(v) : null);
const obj = (v: unknown): Record<string, unknown> | null => (v && typeof v === 'object' ? (v as Record<string, unknown>) : null);

/** Reads the `perfs` of GET https://lichess.org/api/user/<name>. Null when nothing usable is in it. */
export function parseLichess(json: unknown): SiteRatings | null {
  const perfs = obj(obj(json)?.perfs);
  if (!perfs) return null;
  const out: SiteRatings = { bullet: null, blitz: null, rapid: null, provisional: [] };
  for (const k of ['bullet', 'blitz', 'rapid'] as const) {
    const p = obj(perfs[k]);
    const games = typeof p?.games === 'number' ? p.games : 0;
    const rating = num(p?.rating);
    if (rating != null && games > 0) {
      out[k] = rating;
      if (p?.prov === true) out.provisional.push(k);
    }
  }
  return out.bullet || out.blitz || out.rapid ? out : null;
}

/** Reads GET https://api.chess.com/pub/player/<name>/stats (chess_bullet.last.rating and so on). */
export function parseChessCom(json: unknown): SiteRatings | null {
  const root = obj(json);
  if (!root) return null;
  const out: SiteRatings = { bullet: null, blitz: null, rapid: null, provisional: [] };
  for (const k of ['bullet', 'blitz', 'rapid'] as const) {
    out[k] = num(obj(obj(root[`chess_${k}`])?.last)?.rating);
  }
  return out.bullet || out.blitz || out.rapid ? out : null;
}

async function getJson(url: string, fetchFn: typeof fetch, signal?: AbortSignal): Promise<unknown> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 6000);
  const onAbort = () => ctl.abort();
  signal?.addEventListener('abort', onAbort);
  try {
    const res = await fetchFn(url, { signal: ctl.signal, headers: { Accept: 'application/json' } });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

/**
 * Fetches both profiles in parallel. Each site falls back on its own: Lichess to the snapshot,
 * Chess.com to null (no snapshot). Never throws.
 */
export async function fetchViramRatings(fetchFn: typeof fetch = fetch, signal?: AbortSignal): Promise<ViramRatings> {
  const [li, cc] = await Promise.all([getJson(LICHESS_URL, fetchFn, signal), getJson(CHESSCOM_URL, fetchFn, signal)]);
  const lichess = parseLichess(li);
  const chesscom = parseChessCom(cc);
  return {
    lichess: lichess ?? LICHESS_SNAPSHOT,
    chesscom,
    live: { lichess: lichess != null, chesscom: chesscom != null },
  };
}

/** "2223", "1863?" for provisional, "-" for none. */
export function formatRating(r: SiteRatings, k: 'bullet' | 'blitz' | 'rapid'): string {
  const v = r[k];
  if (v == null) return '-';
  return r.provisional.includes(k) ? `${v}?` : String(v);
}
