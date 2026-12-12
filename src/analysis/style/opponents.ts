import { normalizeChesscomGame } from '../../data/chesscom';
import { getJson, getResponse } from '../../data/http';
import { normalizeLichessGame, type LiGame } from '../../data/lichess';
import { AccountError, type Game, type Platform, type VariantGame } from '../../data/types';
import { yearWindow } from '../../data/year';
import type { StyleProfile } from '../types';
import { cacheKey, getCachedProfile, putCachedProfile } from './cache';
import { buildProfile } from './features';
import { enqueue } from './hostQueue';
import { replayGame } from '../replay';
import { makeYielder } from './yield';

/**
 * Opponent fetch for the twin (spec v2 section 5). Picks candidates from the user's games, fetches
 * each one's last three months (max 150 standard games) one request at a time per host, keeps only the
 * StyleProfile and drops the games at once.
 */

export const MAX_CANDIDATES = 15;
export const MIN_VS_GAMES = 3;
export const MIN_SLOTS = 3;
export const MAX_OPP_GAMES = 150;
export const WINDOW_MONTHS = 3;

export interface Candidate {
  platform: Platform;
  /** Name as the site shows it (first seen). */
  name: string;
  /** Games the user played against this opponent. */
  games: number;
}

/** Opponents with 3+ games against the user (no computers, no guests), most games first. */
export function candidateList(games: Game[]): Candidate[] {
  const map = new Map<string, Candidate>();
  for (const g of games) {
    if (g.opponent.isComputer || g.opponent.isAnonymous) continue;
    const key = `${g.platform}:${g.opponent.name.toLowerCase()}`;
    const c = map.get(key);
    if (c) c.games++;
    else map.set(key, { platform: g.platform, name: g.opponent.name, games: 1 });
  }
  return [...map.values()]
    .filter((c) => c.games >= MIN_VS_GAMES)
    .sort((a, b) => b.games - a.games || a.name.localeCompare(b.name));
}

/**
 * Takes up to `max` candidates. Each account gets slots by its share of the user's games, and at least
 * 3 when it has that many candidates. Slots an account cannot fill go to the other account.
 */
export function selectCandidates(games: Game[], max = MAX_CANDIDATES): Candidate[] {
  const all = candidateList(games);
  const platforms: Platform[] = ['chesscom', 'lichess'];
  const byPlatform = new Map<Platform, Candidate[]>(platforms.map((p) => [p, all.filter((c) => c.platform === p)]));
  const have = platforms.filter((p) => (byPlatform.get(p) as Candidate[]).length > 0);
  if (have.length === 0) return [];
  const total = games.length || 1;
  const share = (p: Platform) => games.filter((g) => g.platform === p).length / total;

  const slots = new Map<Platform, number>();
  for (const p of have) {
    const avail = (byPlatform.get(p) as Candidate[]).length;
    slots.set(p, Math.min(avail, Math.max(MIN_SLOTS, Math.round(share(p) * max))));
  }
  const sum = () => [...slots.values()].reduce((a, b) => a + b, 0);
  // Too many: take from the account with the most slots above its minimum.
  while (sum() > max) {
    const p = [...have].sort((a, b) => (slots.get(b) as number) - (slots.get(a) as number))[0];
    const cur = slots.get(p) as number;
    if (cur <= 1) break;
    slots.set(p, cur - 1);
  }
  // Too few: give spare slots to the account with the largest share that still has candidates.
  while (sum() < max) {
    const open = have
      .filter((p) => (slots.get(p) as number) < (byPlatform.get(p) as Candidate[]).length)
      .sort((a, b) => share(b) - share(a));
    if (open.length === 0) break;
    slots.set(open[0], (slots.get(open[0]) as number) + 1);
  }
  const picked: Candidate[] = [];
  for (const p of have) picked.push(...(byPlatform.get(p) as Candidate[]).slice(0, slots.get(p)));
  return picked.sort((a, b) => b.games - a.games || a.name.localeCompare(b.name));
}

/** The last three months of the selected year, up to `now`. */
export function opponentWindow(year: number, now = Date.now()): { since: number; until: number } {
  const w = yearWindow(year, now);
  const d = new Date(w.until);
  const since = Math.max(w.since, new Date(d.getFullYear(), d.getMonth() - WINDOW_MONTHS, d.getDate()).getTime());
  return { since, until: w.until };
}

const isGame = (x: Game | VariantGame): x is Game => (x as Game).id !== undefined;

async function* ndjson(res: Response): AsyncGenerator<unknown> {
  if (!res.body) return;
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    let nl: number;
    while ((nl = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (line) yield JSON.parse(line);
    }
  }
  if (buf.trim()) yield JSON.parse(buf);
}

const LI_BASE = 'https://lichess.org/api';
const CC_BASE = 'https://api.chess.com/pub/player';

/** Standard games of one Lichess opponent in the window, newest first (the export default). */
export async function fetchLichessOpponent(name: string, win: { since: number; until: number }, signal: AbortSignal): Promise<Game[]> {
  const id = name.toLowerCase();
  const params = new URLSearchParams({
    since: String(win.since),
    until: String(win.until),
    max: String(MAX_OPP_GAMES),
    perfType: 'ultraBullet,bullet,blitz,rapid,classical,correspondence',
    moves: 'true',
    clocks: 'true',
    opening: 'true',
    pgnInJson: 'false',
    tags: 'false',
  });
  const res = await getResponse(`${LI_BASE}/games/user/${encodeURIComponent(id)}?${params}`, {
    platform: 'lichess',
    signal,
    headers: { Accept: 'application/x-ndjson' },
  });
  const out: Game[] = [];
  for await (const raw of ndjson(res)) {
    const g = normalizeLichessGame(raw as LiGame, id);
    if (g && isGame(g)) out.push(g);
    if (out.length >= MAX_OPP_GAMES) break;
  }
  return out;
}

/** "YYYY/MM" of the months to read, newest first. */
export function opponentMonths(win: { since: number; until: number }): string[] {
  const months: string[] = [];
  const end = new Date(win.until - 1);
  let y = end.getUTCFullYear();
  let m = end.getUTCMonth();
  for (let i = 0; i < WINDOW_MONTHS; i++) {
    months.push(`${y}/${String(m + 1).padStart(2, '0')}`);
    m--;
    if (m < 0) {
      m = 11;
      y--;
    }
    if (Date.UTC(y, m + 1, 1) <= win.since) break;
  }
  return months;
}

type CcRaw = Parameters<typeof normalizeChesscomGame>[0];

/** Standard games of one Chess.com opponent, newest month first, stopping at 150 games. */
export async function fetchChesscomOpponent(name: string, win: { since: number; until: number }, signal: AbortSignal): Promise<Game[]> {
  const user = name.toLowerCase();
  const out: Game[] = [];
  for (const month of opponentMonths(win)) {
    let data: { games?: CcRaw[] };
    try {
      data = await getJson<{ games?: CcRaw[] }>(`${CC_BASE}/${encodeURIComponent(user)}/games/${month}`, { platform: 'chesscom', signal });
    } catch (err) {
      // A month without games is a 404 on some accounts; the next older month may still have games.
      if (err instanceof AccountError && err.kind === 'not_found') continue;
      throw err;
    }
    const month_games: Game[] = [];
    for (const raw of data.games ?? []) {
      const endMs = raw.end_time * 1000;
      if (endMs < win.since || endMs >= win.until) continue;
      const g = normalizeChesscomGame(raw, user);
      if (g && isGame(g)) month_games.push(g);
    }
    month_games.sort((a, b) => b.endMs - a.endMs);
    out.push(...month_games);
    if (out.length >= MAX_OPP_GAMES) break;
  }
  return out.slice(0, MAX_OPP_GAMES);
}

/** Style profile of a fetched player's games (their own side). */
export async function profileOfGames(games: Game[]): Promise<StyleProfile> {
  const maybeYield = makeYielder();
  const inputs = [];
  for (const game of games) {
    inputs.push({ game, replay: replayGame(game) });
    await maybeYield();
  }
  return buildProfile(inputs);
}

export interface OpponentProfile {
  candidate: Candidate;
  profile: StyleProfile;
}

/** Why one opponent did not give a profile: the host is rate limiting us, or a skippable failure. */
export type OpponentOutcome = { kind: 'profile'; profile: StyleProfile } | { kind: 'skip' } | { kind: 'stop' };

/**
 * Fetches one opponent through its host queue and returns the profile (cached for 7 days). A failure
 * skips this opponent; a rate-limit failure after the shared retries stops the host.
 */
export async function loadOpponent(c: Candidate, year: number, win: { since: number; until: number }, signal: AbortSignal): Promise<OpponentOutcome> {
  const key = cacheKey(c.platform, c.name, year);
  const cached = await getCachedProfile(key);
  if (cached) return { kind: 'profile', profile: cached };
  try {
    const games = await enqueue(c.platform, () =>
      c.platform === 'lichess' ? fetchLichessOpponent(c.name, win, signal) : fetchChesscomOpponent(c.name, win, signal),
    );
    if (signal.aborted) return { kind: 'skip' };
    const profile = await profileOfGames(games);
    if (profile.games > 0) void putCachedProfile(key, profile);
    return { kind: 'profile', profile };
  } catch (err) {
    if ((err as Error).name === 'AbortError') throw err;
    if (err instanceof AccountError && err.kind === 'rate_limited') return { kind: 'stop' };
    return { kind: 'skip' };
  }
}
