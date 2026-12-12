import type { Platform } from '../data/types';
import type { Stats } from '../stats/types';

/**
 * Challenge link payload (spec v2 section 9). It travels in the URL fragment (`#c=<base64url JSON>`),
 * so the static host never sees it. Values are not signed: every screen that shows them says
 * "from their link".
 */
export interface ChallengePayload {
  v: 1;
  /** Year of the Wrapped. */
  y: number;
  /** Accounts: ["c", chess.com name] / ["l", lichess name]. */
  a: Array<['c' | 'l', string]>;
  /** Games. */
  g: number;
  /** Win % x 10 (521 = 52.1%). */
  w: number;
  /** Longest win streak. */
  s: number;
  /** Peak rating per account, in the order of `a` (0 = none). */
  k: number[];
  /** Personality slug. */
  p?: string;
  /** Champion id. */
  c?: string;
  /** Badges unlocked. */
  b?: number;
}

export const MAX_LINK_PAYLOAD_CHARS = 200;
const FIRST_YEAR = 2008;
const SLUG_RE = /^[a-z0-9-]{1,40}$/;
const NAME_RE: Record<'c' | 'l', RegExp> = {
  c: /^[A-Za-z0-9_-]{3,25}$/,
  l: /^[A-Za-z0-9_-]{2,30}$/,
};
export const SITE_OF: Record<'c' | 'l', Platform> = { c: 'chesscom', l: 'lichess' };
const KEY_OF: Record<Platform, 'c' | 'l'> = { chesscom: 'c', lichess: 'l' };

const isInt = (n: unknown, min: number, max: number): n is number =>
  typeof n === 'number' && Number.isInteger(n) && n >= min && n <= max;

// ---------- base64url (UTF-8 safe, no padding) ----------

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(s: string): string {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

// ---------- build ----------

const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);

/** Builds the payload from the player's stats. Returns null with no accounts or no games. */
export function buildChallenge(stats: Stats): ChallengePayload | null {
  const a: ChallengePayload['a'] = stats.accounts.slice(0, 2).map((acc) => [KEY_OF[acc.platform], acc.username]);
  if (a.length === 0 || stats.volume.games <= 0) return null;
  const peak = (platform: Platform) => Math.max(0, ...stats.rating.lines.filter((l) => l.platform === platform).map((l) => l.peak.rating));
  const payload: ChallengePayload = {
    v: 1,
    y: stats.year,
    a,
    g: stats.volume.games,
    w: Math.round(stats.results.winPct * 10),
    s: stats.streaks.longestWin?.length ?? 0,
    k: stats.accounts.slice(0, 2).map((acc) => peak(acc.platform)),
  };
  const p = stats.personality?.slug ? slugify(stats.personality.slug) : '';
  if (p) payload.p = p;
  const c = stats.champion?.best.id ? slugify(stats.champion.best.id) : '';
  if (c) payload.c = c;
  if (stats.trophies && stats.trophies.unlocked > 0) payload.b = stats.trophies.unlocked;
  return payload;
}

export function encodeChallenge(payload: ChallengePayload): string {
  return toBase64Url(JSON.stringify(payload));
}

/**
 * The encoded fragment value, kept under 200 characters. The spec's own full example is 157 JSON
 * characters, which is 210 in base64url, so optional fields are dropped until it fits: personality
 * first (no screen reads it), then badges, then the champion.
 */
export function encodeCompact(payload: ChallengePayload): string {
  const p = { ...payload };
  let enc = encodeChallenge(p);
  for (const key of ['p', 'b', 'c'] as const) {
    if (enc.length < MAX_LINK_PAYLOAD_CHARS) break;
    delete p[key];
    enc = encodeChallenge(p);
  }
  return enc;
}

export function challengeUrl(payload: ChallengePayload, base: string): string {
  const url = new URL(base);
  url.search = '';
  url.hash = `c=${encodeCompact(payload)}`;
  return url.toString();
}

// ---------- decode with validation ----------

/** Validates an unknown value. Returns a clean payload, or null for anything out of range. */
export function validateChallenge(raw: unknown, now = new Date().getFullYear()): ChallengePayload | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const o = raw as Record<string, unknown>;
  if (o.v !== 1) return null;
  if (!isInt(o.y, FIRST_YEAR, now)) return null;
  if (!Array.isArray(o.a) || o.a.length < 1 || o.a.length > 2) return null;
  const a: ChallengePayload['a'] = [];
  for (const entry of o.a) {
    if (!Array.isArray(entry) || entry.length !== 2) return null;
    const [site, name] = entry as [unknown, unknown];
    if ((site !== 'c' && site !== 'l') || typeof name !== 'string' || !NAME_RE[site].test(name)) return null;
    a.push([site, name]);
  }
  if (a.length === 2 && a[0][0] === a[1][0]) return null;
  if (!isInt(o.g, 0, 1_000_000)) return null;
  if (!isInt(o.w, 0, 1000)) return null;
  if (!isInt(o.s, 0, 10_000)) return null;
  if (!Array.isArray(o.k) || o.k.length > 2 || !o.k.every((n) => isInt(n, 0, 4000))) return null;
  const out: ChallengePayload = { v: 1, y: o.y, a, g: o.g, w: o.w, s: o.s, k: o.k as number[] };
  if (o.p !== undefined) {
    if (typeof o.p !== 'string' || !SLUG_RE.test(o.p)) return null;
    out.p = o.p;
  }
  if (o.c !== undefined) {
    if (typeof o.c !== 'string' || !SLUG_RE.test(o.c)) return null;
    out.c = o.c;
  }
  if (o.b !== undefined) {
    if (!isInt(o.b, 0, 100)) return null;
    out.b = o.b;
  }
  return out;
}

/** Decodes the fragment value (the part after `c=`). Any failure returns null. */
export function decodeChallenge(encoded: string, now?: number): ChallengePayload | null {
  if (!encoded || encoded.length > 400 || !/^[A-Za-z0-9_-]+$/.test(encoded)) return null;
  try {
    return validateChallenge(JSON.parse(fromBase64Url(encoded)), now);
  } catch {
    return null;
  }
}

/** Reads `#c=...` from a location hash. Null when absent or invalid (the normal landing shows). */
export function challengeFromHash(hash: string, now?: number): ChallengePayload | null {
  const m = /^#?(?:.*&)?c=([^&]*)/.exec(hash);
  return m ? decodeChallenge(m[1], now) : null;
}

// ---------- display helpers ----------

export interface ChallengeView {
  /** First account name, shown as "@name". */
  name: string;
  platform: Platform;
  winPct: number;
  games: number;
  peak: number | null;
  champion: string | null;
  year: number;
}

/** "ju-wenjun" -> "Ju Wenjun". The payload only carries the id. */
export const championLabel = (id: string) =>
  id.split('-').filter(Boolean).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

export function challengeView(c: ChallengePayload): ChallengeView {
  const peak = Math.max(0, ...c.k);
  return {
    name: c.a[0][1],
    platform: SITE_OF[c.a[0][0]],
    winPct: c.w / 10,
    games: c.g,
    peak: peak > 0 ? peak : null,
    champion: c.c ? championLabel(c.c) : null,
    year: c.y,
  };
}
