import { getJson, type HttpOptions } from './http';
import { familyFromMoves } from './openings';
import { parsePgn, pgnUtcToMs } from './pgn';
import { yearWindow, monthName } from './year';
import {
  AccountError,
  type AccountData,
  type AccountProfile,
  type EndReason,
  type FetchProgress,
  type Game,
  type Result,
  type Speed,
  type VariantGame,
} from './types';

const BASE = 'https://api.chess.com/pub/player';
const STANDARD_START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const DRAW_CODES = new Set([
  'agreed', 'repetition', 'stalemate', 'insufficient', '50move', 'timevsinsufficient',
]);

interface CcSide { username: string; rating: number; result: string }
interface CcGame {
  url: string;
  uuid?: string;
  pgn?: string;
  end_time: number;
  start_time?: number;
  rated: boolean;
  time_control?: string;
  accuracies?: { white?: number; black?: number };
  time_class: 'bullet' | 'blitz' | 'rapid' | 'daily';
  rules: string;
  initial_setup?: string;
  white: CcSide;
  black: CcSide;
}

interface CcProfile { username: string; joined?: number; status?: string }
type CcStats = Partial<Record<string, { last?: { rating: number } }>>;

export function chesscomResult(own: string, other: string): { result: Result; endReason: EndReason } {
  if (own === 'win') {
    if (other === 'checkmated') return { result: 'win', endReason: 'checkmate' };
    if (other === 'timeout') return { result: 'win', endReason: 'timeout' };
    if (other === 'resigned') return { result: 'win', endReason: 'resign' };
    if (other === 'abandoned') return { result: 'win', endReason: 'abandon' };
    return { result: 'win', endReason: 'other' };
  }
  if (DRAW_CODES.has(own)) return { result: 'draw', endReason: 'draw' };
  if (own === 'checkmated') return { result: 'loss', endReason: 'checkmate' };
  if (own === 'timeout') return { result: 'loss', endReason: 'timeout' };
  if (own === 'resigned') return { result: 'loss', endReason: 'resign' };
  if (own === 'abandoned') return { result: 'loss', endReason: 'abandon' };
  return { result: 'loss', endReason: 'other' };
}

/** Converts one archive game to the normalized record. Returns null for non-standard games. */
export function normalizeChesscomGame(g: CcGame, user: string): Game | VariantGame | null {
  const lower = user.toLowerCase();
  const isWhite = g.white.username.toLowerCase() === lower;
  if (!isWhite && g.black.username.toLowerCase() !== lower) return null;
  const own = isWhite ? g.white : g.black;
  const opp = isWhite ? g.black : g.white;
  const color = isWhite ? 'white' : 'black';
  const { result, endReason } = chesscomResult(own.result, opp.result);
  const standard = g.rules === 'chess' && (!g.initial_setup || g.initial_setup === STANDARD_START);
  if (!standard) {
    return { platform: 'chesscom', variant: g.rules === 'chess' ? 'fromPosition' : g.rules, color, result };
  }
  const pgn = g.pgn ? parsePgn(g.pgn) : { headers: {}, moves: [], clocks: [] };
  const endMs = g.end_time * 1000;
  const startMs =
    pgnUtcToMs(pgn.headers.UTCDate, pgn.headers.UTCTime) ??
    (g.start_time ? g.start_time * 1000 : null);
  const speed: Speed = g.time_class;
  const userPlyParity = isWhite ? 0 : 1;
  let userFinalClockSec: number | null = null;
  for (let i = pgn.clocks.length - 1; i >= 0; i--) {
    if (i % 2 === userPlyParity && pgn.clocks[i] != null) {
      userFinalClockSec = pgn.clocks[i];
      break;
    }
  }
  const tc = /^(\d+)(?:\+(\d+))?$/.exec(g.time_control ?? '');
  const timeControl = speed !== 'daily' && tc ? { baseSec: Number(tc[1]), incSec: Number(tc[2] ?? 0) } : null;
  const clocksCs = speed !== 'daily' && pgn.clocks.some((c) => c != null)
    ? pgn.clocks.map((c) => (c == null ? -1 : Math.round(c * 100)))
    : null;
  const ownAcc = isWhite ? g.accuracies?.white : g.accuracies?.black;
  const oppAcc = isWhite ? g.accuracies?.black : g.accuracies?.white;
  return {
    id: `cc:${g.uuid ?? g.url}`,
    platform: 'chesscom',
    url: g.url,
    startMs: startMs ?? endMs,
    endMs,
    durationSec: speed === 'daily' || startMs == null ? null : Math.max(0, (endMs - startMs) / 1000),
    speed,
    rated: g.rated,
    color,
    result,
    endReason,
    userRatingBefore: null, // filled in after sorting (previous rated game in the same speed)
    userRatingAfter: own.rating ?? null,
    // Post-game rating for now; fillRatingBefore turns it into an approximate pre-game rating.
    opponent: { name: opp.username, rating: opp.rating ?? null, ratingApprox: true, isComputer: false },
    openingFamily: familyFromMoves(pgn.moves),
    moves: pgn.moves,
    userFinalClockSec,
    timeControl,
    clocksCs,
    accuracy: ownAcc != null && oppAcc != null ? { user: ownAcc, opp: oppAcc } : null,
    serverEvalsCp: null,
  };
}

function isGame(x: Game | VariantGame): x is Game {
  return (x as Game).id !== undefined;
}

/**
 * Fills userRatingBefore with the previous rated game's rating in the same speed, and turns the
 * opponent's post-game rating into an approximate pre-game rating (post-game + the user's change).
 */
export function fillRatingBefore(games: Game[]) {
  const last: Partial<Record<Speed, number>> = {};
  for (const g of games) {
    if (!g.rated) continue;
    g.userRatingBefore = last[g.speed] ?? null;
    if (g.userRatingAfter != null) last[g.speed] = g.userRatingAfter;
    if (g.opponent.rating != null && g.userRatingBefore != null && g.userRatingAfter != null) {
      g.opponent.rating += g.userRatingAfter - g.userRatingBefore;
    }
  }
}

/** Archive months (YYYY/MM) to fetch for the local year, including the edge month the offset touches. */
export function monthsForYear(year: number, archives: string[]): string[] {
  const offsetMin = -new Date(year, 0, 1).getTimezoneOffset(); // + east of UTC
  const wanted = new Set<string>();
  for (let m = 1; m <= 12; m++) wanted.add(`${year}/${String(m).padStart(2, '0')}`);
  // Archives are bucketed by the game's END month in UTC.
  // East of UTC (e.g. IST): local Jan 1 00:00 is Dec 31 in UTC, so the year starts in the
  // previous December archive. West of UTC: local Dec 31 ends in next January's archive.
  if (offsetMin > 0) wanted.add(`${year - 1}/12`);
  if (offsetMin < 0) wanted.add(`${year + 1}/01`);
  const keys = archives.map((u) => u.split('/games/')[1]).filter(Boolean);
  return keys.filter((k) => wanted.has(k)).sort();
}

export async function fetchChesscom(
  username: string,
  year: number,
  http: Omit<HttpOptions, 'platform'>,
  onProgress: (p: FetchProgress) => void,
): Promise<AccountData> {
  const opts: HttpOptions = { ...http, platform: 'chesscom' };
  const user = username.trim().replace(/^@/, '').toLowerCase();
  onProgress({ platform: 'chesscom', phase: 'profile', games: 0, label: 'Finding your account', fraction: 0 });
  const prof = await getJson<CcProfile>(`${BASE}/${encodeURIComponent(user)}`, opts);
  if (prof.status?.startsWith('closed')) {
    throw new AccountError('chesscom', 'closed', 'Account closed');
  }
  const stats = await getJson<CcStats>(`${BASE}/${encodeURIComponent(user)}/stats`, opts).catch(() => ({}) as CcStats);
  const ratings: AccountProfile['ratings'] = {};
  for (const s of ['bullet', 'blitz', 'rapid', 'daily'] as const) {
    const r = stats[`chess_${s}`]?.last?.rating;
    if (r) ratings[s] = r;
  }
  const profile: AccountProfile = {
    platform: 'chesscom',
    username: prof.username ?? user,
    joinedMs: prof.joined ? prof.joined * 1000 : null,
    ratings,
  };
  const { archives } = await getJson<{ archives: string[] }>(`${BASE}/${encodeURIComponent(user)}/games/archives`, opts);
  const months = monthsForYear(year, archives);
  const { since, until } = yearWindow(year);
  const games: Game[] = [];
  const variants: VariantGame[] = [];
  for (let i = 0; i < months.length; i++) {
    const [, mm] = months[i].split('/');
    onProgress({
      platform: 'chesscom',
      phase: 'games',
      games: games.length,
      label: `Fetching ${monthName(Number(mm) - 1)}`,
      fraction: i / months.length,
      ratings,
    });
    const data = await getJson<{ games: CcGame[] }>(`${BASE}/${encodeURIComponent(user)}/games/${months[i]}`, opts);
    for (const g of data.games) {
      const endMs = g.end_time * 1000;
      if (endMs < since || endMs >= until) continue;
      const n = normalizeChesscomGame(g, user);
      if (!n) continue;
      if (isGame(n)) games.push(n);
      else variants.push(n);
    }
  }
  games.sort((a, b) => a.endMs - b.endMs);
  fillRatingBefore(games);
  onProgress({ platform: 'chesscom', phase: 'done', games: games.length, label: 'Done', fraction: 1 });
  return { profile, games, variants };
}
