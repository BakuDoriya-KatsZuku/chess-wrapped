import { beforeAll, describe, expect, it } from 'vitest';
import type { AccountData, Game, Platform } from '../data/types';
import { cardsFor } from '../cards';
import { computeStats, mainSpeedOf, sharesTo100 } from './compute';

beforeAll(() => { process.env.TZ = 'UTC'; });

let seq = 0;
function game(p: Partial<Game> & { at: string }): Game {
  const startMs = Date.parse(p.at);
  return {
    id: `g${seq++}`,
    platform: 'lichess',
    url: '',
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
const account = (platform: Platform, games: Game[], joined = '2019-05-01'): AccountData => ({
  profile: { platform, username: platform === 'lichess' ? 'li_user' : 'cc_user', joinedMs: Date.parse(joined), ratings: {} },
  games: games.map((g) => ({ ...g, platform })),
  variants: [],
});

describe('helpers', () => {
  it('sharesTo100 makes the largest bucket absorb rounding', () => {
    expect(sharesTo100([1, 1, 1])).toEqual([33.4, 33.3, 33.3]);
    expect(sharesTo100([2, 1], 0)).toEqual([67, 33]);
    expect(sharesTo100([0, 0])).toEqual([0, 0]);
  });
  it('mainSpeedOf counts rated games and breaks ties to the faster speed', () => {
    const gs = [game({ at: '2026-01-01T10:00Z', speed: 'blitz' }), game({ at: '2026-01-01T11:00Z', speed: 'bullet' }), game({ at: '2026-01-01T12:00Z', speed: 'rapid', rated: false })];
    expect(mainSpeedOf(gs)).toBe('bullet');
  });
});

describe('computeStats', () => {
  // 30 games on Lichess: W W W W L L L D, repeating, at night, from 23:00 on Mar 14.
  const pattern: Game['result'][] = ['win', 'win', 'win', 'win', 'loss', 'loss', 'loss', 'draw'];
  const li: Game[] = Array.from({ length: 30 }, (_, i) => {
    const result = pattern[i % pattern.length];
    const before = 1500 + i;
    return game({
      at: new Date(Date.UTC(2026, 2, 14, 23, 0) + i * 6 * 60_000).toISOString(),
      result,
      endReason: result === 'loss' ? 'timeout' : result === 'draw' ? 'draw' : 'checkmate',
      userRatingBefore: before,
      userRatingAfter: before + (result === 'win' ? 8 : result === 'loss' ? -8 : 0),
      opponent: { name: i % 3 === 0 ? 'rival' : `p${i}`, rating: i === 2 ? 1800 : 1500, isComputer: false },
      color: i % 2 === 0 ? 'white' : 'black',
      openingFamily: i % 2 === 0 ? 'Italian Game' : 'Sicilian Defense',
      userFinalClockSec: i === 0 ? 1.2 : 20,
    });
  });
  const cc: Game[] = Array.from({ length: 12 }, (_, i) => game({
    at: `2026-06-${String(i + 1).padStart(2, '0')}T12:00Z`, speed: 'rapid', durationSec: 1200,
    opponent: { name: `cc${i}`, rating: 1500, isComputer: false },
  }));
  const s = computeStats([account('lichess', li), account('chesscom', cc, '2015-02-01')], 2026, Date.parse('2026-12-12'));

  it('counts volume, hours and the busiest day', () => {
    expect(s.volume.games).toBe(42);
    expect(s.volume.hours).toBe(Math.round((30 * 300 + 12 * 1200) / 3600));
    expect(s.volume.byMonth[2]).toBe(30);
    expect(s.volume.byMonth[5]).toBe(12);
    // 23:00 on Mar 14 plus 6-minute steps: 10 games on Mar 14, 20 on Mar 15.
    expect(s.volume.busiestDay?.games).toBe(20);
    expect(s.inProgress).toBe(true);
    expect(s.intro.memberSinceYear).toBe(2015);
  });

  it('picks the primary account and main speed', () => {
    expect(s.mainPlatform).toBe('lichess');
    expect(s.mainSpeed).toBe('blitz');
    expect(s.speeds.counts).toMatchObject({ blitz: 30, rapid: 12 });
  });

  it('computes results with shares that sum to 100', () => {
    expect(s.results.wins + s.results.losses + s.results.draws).toBe(42);
    expect(Math.round((s.results.winPct + s.results.lossPct + s.results.drawPct) * 10) / 10).toBe(100);
    expect(s.results.lossesOnTime).toBe(s.results.losses);
  });

  it('finds streaks, upsets and clutch wins', () => {
    // The 12 Chess.com wins in June are the longest run.
    expect(s.streaks.longestWin?.length).toBe(12);
    expect(s.streaks.longestLoss?.length).toBe(3);
    expect(s.giant.biggestUpset).toMatchObject({ gap: 1800 - 1502, opponentRating: 1800 });
    expect(s.giant.clutchWins).toBe(1);
  });

  it('builds a rating line per account with 10+ rated games', () => {
    expect(s.rating.lines.map((l) => l.platform)).toEqual(['lichess', 'chesscom']);
    const line = s.rating.lines[0];
    expect(line.start).toBe(1500);
    expect(line.end).toBe(li[29].userRatingAfter);
    expect(line.peak.rating).toBeGreaterThanOrEqual(line.end);
  });

  it('finds the night-owl tag and after-midnight games', () => {
    expect(s.clock.tag).toBe('Night Owl');
    expect(s.clock.afterMidnight).toBe(20);
  });

  it('finds the nemesis or victim among repeat opponents', () => {
    const rival = s.rivals.nemesis ?? s.rivals.victim;
    expect(rival?.name).toBe('rival');
    expect(rival?.games).toBe(10);
  });

  it('builds the versus card for two accounts with 10+ games each', () => {
    expect(s.versus?.sides.map((x) => x.share)).toEqual([71, 29]);
  });

  it('plays the full M1 story for this data', () => {
    expect(cardsFor(s).map((c) => c.id)).toContain('versus');
  });

  it('leaves anonymous guests out of rivals', () => {
    const anon = li.map((g) => ({ ...g, opponent: { name: 'Anonymous', rating: null, isComputer: false, isAnonymous: true } }));
    const a = computeStats([account('lichess', anon)], 2026, Date.parse('2026-12-12'));
    expect(a.rivals).toEqual({ nemesis: null, victim: null, uniqueOpponents: 0 });
  });

  it('plays the short story below 10 games', () => {
    const few = computeStats([account('lichess', li.slice(0, 5))], 2026, Date.parse('2026-12-12'));
    expect(cardsFor(few).map((c) => c.id)).toEqual(['intro', 'volume', 'results', 'summary']);
    expect(few.versus).toBeNull();
    expect(few.rating.lines).toEqual([]);
  });
});
