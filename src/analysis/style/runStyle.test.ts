import { afterEach, describe, expect, it, vi } from 'vitest';
import type { StageContext } from '../../app/pipeline';
import type { AccountData, Game } from '../../data/types';
import { computeStats } from '../../stats/compute';
import type { Stats } from '../../stats/types';
import { runStyle } from './index';

const YEAR = 2026;
const NOW = new Date(YEAR, 11, 12).getTime();
const OPENINGS = [
  'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3 Nb8 d4 Nbd7 Nbd2 Bb7 Bc2 Re8 Nf1 Bf8 Ng3 g6',
  'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6 Bh4 b6 cxd5 Nxd5 Bxe7 Qxe7 Nxd5 exd5 Rc1 Be6 Qa4 c5 Qa3 Rc8',
  'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3 e5 Nb3 Be6 f3 Be7 Qd2 O-O O-O-O Nbd7 g4 b5 g5 b4 Ne2 Ne8',
];

function ownGame(i: number, platform: 'chesscom' | 'lichess', opponent: string): Game {
  const moves = OPENINGS[i % 3].split(' ');
  return {
    id: `${platform}-${i}`,
    platform,
    url: `https://example.test/${platform}/${i}`,
    startMs: new Date(YEAR, 9, 1 + (i % 28), 20).getTime(),
    endMs: new Date(YEAR, 9, 1 + (i % 28), 20, 10).getTime(),
    durationSec: 600,
    speed: 'blitz',
    rated: true,
    color: i % 2 ? 'black' : 'white',
    result: i % 3 === 0 ? 'loss' : 'win',
    endReason: 'resign',
    userRatingBefore: 1500,
    userRatingAfter: 1505,
    opponent: { name: opponent, rating: 1500, isComputer: false },
    openingFamily: null,
    moves,
    userFinalClockSec: 60,
    timeControl: { baseSec: 180, incSec: 0 },
    clocksCs: null,
    accuracy: null,
    serverEvalsCp: null,
  };
}

function liLine(i: number, opp: string): string {
  const white = i % 2 === 0;
  const me = { user: { name: opp, id: opp.toLowerCase() }, rating: 1500 };
  const other = { user: { name: 'someone', id: 'someone' }, rating: 1500 };
  return JSON.stringify({
    id: `x${opp}${i}`,
    rated: true,
    variant: 'standard',
    speed: 'blitz',
    createdAt: Date.UTC(YEAR, 10, 1 + (i % 25), 20),
    lastMoveAt: Date.UTC(YEAR, 10, 1 + (i % 25), 20, 8),
    status: 'resign',
    winner: i % 3 === 0 ? 'black' : 'white',
    players: white ? { white: me, black: other } : { white: other, black: me },
    moves: OPENINGS[i % 3],
    clock: { initial: 180, increment: 0 },
  });
}

function makeCtx(accounts: AccountData[], signal = new AbortController().signal) {
  let stats: Stats = computeStats(accounts, YEAR, NOW);
  const history: string[] = [];
  const ctx: StageContext = {
    accounts,
    year: YEAR,
    signal,
    getStats: () => stats,
    update: (patch) => {
      stats = { ...stats, ...patch, background: { ...stats.background, ...(patch.background ?? {}) } };
      if (patch.background?.opponents) history.push(`${patch.background.opponents}${patch.background.opponentsProgress ? ` ${patch.background.opponentsProgress.done}/${patch.background.opponentsProgress.total}` : ''}`);
    },
  };
  return { ctx, get: () => stats, history };
}

afterEach(() => vi.unstubAllGlobals());

describe('runStyle', () => {
  it('computes percentiles and champion, then fetches opponents one at a time per host', async () => {
    const games: Game[] = [];
    for (let i = 0; i < 90; i++) games.push(ownGame(i, 'lichess', ['Alpha', 'Beta', 'Gamma'][i % 3]));
    const accounts: AccountData[] = [{ profile: { platform: 'lichess', username: 'me', joinedMs: null, ratings: {} }, games, variants: [] }];

    let active = 0;
    let maxActive = 0;
    const urls: string[] = [];
    vi.stubGlobal('fetch', async (url: string) => {
      active++;
      maxActive = Math.max(maxActive, active);
      urls.push(String(url));
      await new Promise((r) => setTimeout(r, 3));
      active--;
      const opp = /games\/user\/([^?]+)/.exec(String(url))?.[1] ?? 'x';
      const body = Array.from({ length: 40 }, (_, i) => liLine(i, opp)).join('\n');
      return new Response(body, { status: 200 });
    });

    const { ctx, get, history } = makeCtx(accounts);
    await runStyle(ctx);
    const s = get();
    expect(urls).toHaveLength(3);
    expect(urls.every((u) => u.includes('max=150') && u.includes('moves=true') && u.includes('clocks=true') && u.includes('since=') && u.includes('until='))).toBe(true);
    expect(maxActive).toBe(1);
    expect(history[0]).toBe('running 0/3');
    expect(history.at(-1)).toBe('done');
    expect(s.background.opponents).toBe('done');
    expect(s.background.opponentsProgress).toBeNull();
    expect(s.percentiles?.games).toBeGreaterThanOrEqual(1);
    expect(s.percentiles?.source).toMatch(/Lichess open database/);
    expect(s.champion?.best.name).toBeTruthy();
    expect(s.champion?.best.match).toBeGreaterThan(0);
    // The opponents all play like each other (same three openings), and 3 profiles with 40 games exist.
    expect(s.twin).not.toBeNull();
    expect(s.twin?.match).toBeGreaterThanOrEqual(60);
    expect(s.twin?.games).toBe(40);
    expect(s.twin?.vsGames).toBe(30);
  });

  it('marks opponents unavailable when every fetch fails, and never throws', async () => {
    const games: Game[] = [];
    for (let i = 0; i < 60; i++) games.push(ownGame(i, 'lichess', ['Alpha', 'Beta'][i % 2]));
    const accounts: AccountData[] = [{ profile: { platform: 'lichess', username: 'me', joinedMs: null, ratings: {} }, games, variants: [] }];
    vi.stubGlobal('fetch', async () => new Response('boom', { status: 500 }));
    const { ctx, get } = makeCtx(accounts);
    await expect(runStyle(ctx)).resolves.toBeUndefined();
    expect(get().background.opponents).toBe('unavailable');
    expect(get().twin).toBeNull();
  });

  it('is done at once when no opponent has 3+ games', async () => {
    const games = Array.from({ length: 60 }, (_, i) => ownGame(i, 'lichess', `opp${i}`));
    const accounts: AccountData[] = [{ profile: { platform: 'lichess', username: 'me', joinedMs: null, ratings: {} }, games, variants: [] }];
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    const { ctx, get } = makeCtx(accounts);
    await runStyle(ctx);
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(get().background.opponents).toBe('done');
  });

  it('stops quietly when aborted', async () => {
    const games: Game[] = [];
    for (let i = 0; i < 60; i++) games.push(ownGame(i, 'lichess', ['Alpha', 'Beta'][i % 2]));
    const accounts: AccountData[] = [{ profile: { platform: 'lichess', username: 'me', joinedMs: null, ratings: {} }, games, variants: [] }];
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    const ac = new AbortController();
    ac.abort();
    const { ctx } = makeCtx(accounts, ac.signal);
    await expect(runStyle(ctx)).resolves.toBeUndefined();
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
