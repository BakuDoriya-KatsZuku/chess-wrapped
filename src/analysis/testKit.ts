import type { AccountData, Game, Platform } from '../data/types';
import type { StageContext } from '../app/pipeline';
import type { Stats } from '../stats/types';

/** Test helpers (not shipped: only imported from *.test.ts). */
let seq = 0;
export function mkGame(p: Partial<Game> & { moves?: string[]; at?: string } = {}): Game {
  const startMs = Date.parse(p.at ?? '2026-03-14T10:00:00Z');
  return {
    id: `g${seq++}`,
    platform: 'lichess',
    url: `https://example.org/${seq}`,
    startMs,
    endMs: startMs + 300_000,
    durationSec: 300,
    speed: 'blitz',
    rated: true,
    color: 'white',
    result: 'win',
    endReason: 'resign',
    userRatingBefore: 1500,
    userRatingAfter: 1508,
    opponent: { name: 'opp', rating: 1500, isComputer: false },
    openingFamily: 'Italian Game',
    moves: ['e4', 'e5'],
    userFinalClockSec: 30,
    timeControl: { baseSec: 180, incSec: 0 },
    clocksCs: null,
    accuracy: null,
    serverEvalsCp: null,
    ...p,
  };
}

export const account = (platform: Platform, games: Game[]): AccountData => ({
  profile: { platform, username: platform === 'lichess' ? 'li_user' : 'cc_user', joinedMs: Date.parse('2019-05-01'), ratings: {} },
  games: games.map((g) => ({ ...g, platform })),
  variants: [],
});

/** A stage context over a mutable Stats object. */
export function mkContext(accounts: AccountData[], stats: Stats): { ctx: StageContext; current: () => Stats; abort: () => void } {
  let current = stats;
  const ctrl = new AbortController();
  const ctx: StageContext = {
    accounts, year: 2026, signal: ctrl.signal,
    getStats: () => current,
    update: (p) => { current = { ...current, ...p, background: { ...current.background, ...p.background } }; },
  };
  return { ctx, current: () => current, abort: () => ctrl.abort() };
}

export const SCHOLAR = 'e4 e5 Bc4 Nc6 Qh5 Nf6 Qxf7'.split(' ');
export const FOOL = 'f3 e5 g4 Qh4'.split(' ');
