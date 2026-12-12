import { getJson, getResponse, type HttpOptions } from './http';
import { familyFromName } from './openings';
import { yearWindow } from './year';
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

const BASE = 'https://lichess.org/api';
const SKIP_STATUS = new Set(['created', 'started', 'aborted', 'noStart']);

interface LiPlayer {
  user?: { name: string; id: string };
  aiLevel?: number;
  rating?: number;
  ratingDiff?: number;
  analysis?: { accuracy?: number };
}
export interface LiGame {
  id: string;
  rated: boolean;
  variant: string;
  speed: string;
  createdAt: number;
  lastMoveAt: number;
  status: string;
  players: { white: LiPlayer; black: LiPlayer };
  winner?: 'white' | 'black';
  opening?: { eco: string; name: string };
  moves?: string;
  clocks?: number[];
  clock?: { initial: number; increment: number };
  analysis?: Array<{ eval?: number; mate?: number }>;
}
interface LiUser {
  id: string;
  username: string;
  createdAt?: number;
  disabled?: boolean;
  closed?: boolean;
  tosViolation?: boolean;
  perfs?: Record<string, { rating?: number }>;
  count?: { all?: number };
}

export function lichessSpeed(s: string): Speed {
  if (s === 'ultraBullet' || s === 'bullet') return 'bullet';
  if (s === 'blitz' || s === 'rapid' || s === 'classical') return s;
  return 'daily'; // correspondence
}

export function lichessEnd(status: string, winner: string | undefined, color: string): { result: Result; endReason: EndReason } {
  const result: Result = !winner ? 'draw' : winner === color ? 'win' : 'loss';
  let endReason: EndReason = 'other';
  if (status === 'mate') endReason = 'checkmate';
  else if (status === 'resign') endReason = 'resign';
  else if (status === 'outoftime') endReason = 'timeout';
  else if (status === 'timeout') endReason = 'abandon';
  else if (status === 'draw' || status === 'stalemate') endReason = 'draw';
  if (result === 'draw') endReason = 'draw';
  return { result, endReason };
}

export function normalizeLichessGame(g: LiGame, userId: string): Game | VariantGame | null {
  if (SKIP_STATUS.has(g.status)) return null;
  const isWhite = g.players.white.user?.id === userId;
  if (!isWhite && g.players.black.user?.id !== userId) return null;
  const color = isWhite ? 'white' : 'black';
  const own = isWhite ? g.players.white : g.players.black;
  const opp = isWhite ? g.players.black : g.players.white;
  const { result, endReason } = lichessEnd(g.status, g.winner, color);
  if (g.variant !== 'standard') {
    return { platform: 'lichess', variant: g.variant, color, result };
  }
  const speed = lichessSpeed(g.speed);
  const moves = (g.moves ?? '').split(' ').filter(Boolean).map((m) => m.replace(/[+#]/g, ''));
  let userFinalClockSec: number | null = null;
  if (g.clocks && g.clocks.length) {
    const parity = isWhite ? 0 : 1;
    for (let i = g.clocks.length - 1; i >= 0; i--) {
      if (i % 2 === parity) {
        userFinalClockSec = g.clocks[i] / 100;
        break;
      }
    }
  }
  const before = own.rating ?? null;
  const accUser = own.analysis?.accuracy;
  const accOpp = opp.analysis?.accuracy;
  return {
    id: `li:${g.id}`,
    platform: 'lichess',
    url: `https://lichess.org/${g.id}`,
    startMs: g.createdAt,
    endMs: g.lastMoveAt,
    durationSec: speed === 'daily' ? null : Math.max(0, (g.lastMoveAt - g.createdAt) / 1000),
    speed,
    rated: g.rated,
    color,
    result,
    endReason,
    userRatingBefore: g.rated ? before : null,
    userRatingAfter: g.rated && before != null ? before + (own.ratingDiff ?? 0) : null,
    opponent: {
      name: opp.user?.name ?? (opp.aiLevel ? `Stockfish level ${opp.aiLevel}` : 'Anonymous'),
      rating: opp.rating ?? null,
      isComputer: opp.aiLevel != null,
      isAnonymous: !opp.user && opp.aiLevel == null,
      aiLevel: opp.aiLevel ?? null,
    },
    openingFamily: familyFromName(g.opening?.name),
    moves,
    userFinalClockSec,
    timeControl: g.clock ? { baseSec: g.clock.initial, incSec: g.clock.increment } : null,
    clocksCs: g.clocks && g.clocks.length ? g.clocks : null,
    accuracy: accUser != null && accOpp != null ? { user: accUser, opp: accOpp } : null,
    serverEvalsCp: g.analysis && g.analysis.length
      ? g.analysis.map((a) => (a.mate != null ? Math.sign(a.mate) * (10000 - Math.abs(a.mate)) : a.eval ?? 0))
      : null,
  };
}

function isGame(x: Game | VariantGame): x is Game {
  return (x as Game).id !== undefined;
}

/** Reads an NDJSON stream line by line. */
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

export async function fetchLichess(
  username: string,
  year: number,
  http: Omit<HttpOptions, 'platform'>,
  onProgress: (p: FetchProgress) => void,
): Promise<AccountData> {
  const opts: HttpOptions = { ...http, platform: 'lichess' };
  const user = username.trim().replace(/^@/, '');
  onProgress({ platform: 'lichess', phase: 'profile', games: 0, label: 'Finding your account', fraction: 0 });
  const u = await getJson<LiUser>(`${BASE}/user/${encodeURIComponent(user)}`, opts);
  if (u.disabled || u.closed || u.tosViolation) {
    throw new AccountError('lichess', 'closed', 'Account closed');
  }
  const ratings: AccountProfile['ratings'] = {};
  for (const s of ['bullet', 'blitz', 'rapid', 'classical'] as const) {
    const r = u.perfs?.[s]?.rating;
    if (r) ratings[s] = r;
  }
  if (u.perfs?.correspondence?.rating) ratings.daily = u.perfs.correspondence.rating;
  const profile: AccountProfile = {
    platform: 'lichess',
    username: u.username,
    joinedMs: u.createdAt ?? null,
    ratings,
  };
  onProgress({ platform: 'lichess', phase: 'games', games: 0, label: 'Fetching games', fraction: null, ratings });
  const { since, until } = yearWindow(year);
  const params = new URLSearchParams({
    since: String(since),
    until: String(until),
    sort: 'dateAsc',
    moves: 'true',
    opening: 'true',
    clocks: 'true',
    evals: 'true',
    accuracy: 'true',
    pgnInJson: 'false',
    tags: 'false',
  });
  const res = await getResponse(`${BASE}/games/user/${encodeURIComponent(u.id)}?${params}`, {
    ...opts,
    headers: { Accept: 'application/x-ndjson' },
  });
  const games: Game[] = [];
  const variants: VariantGame[] = [];
  let seen = 0;
  try {
    for await (const raw of ndjson(res)) {
      seen++;
      const n = normalizeLichessGame(raw as LiGame, u.id);
      if (n) {
        if (isGame(n)) games.push(n);
        else variants.push(n);
      }
      if (seen % 25 === 0) {
        onProgress({
          platform: 'lichess',
          phase: 'games',
          games: games.length,
          label: `${seen.toLocaleString()} games`,
          fraction: null,
        });
      }
    }
  } catch (err) {
    if ((err as Error).name === 'AbortError') throw err;
    throw new AccountError('lichess', 'network', 'Connection lost');
  }
  games.sort((a, b) => a.endMs - b.endMs);
  onProgress({ platform: 'lichess', phase: 'done', games: games.length, label: 'Done', fraction: 1 });
  return { profile, games, variants };
}
