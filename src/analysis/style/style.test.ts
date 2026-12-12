import { describe, expect, it } from 'vitest';
import type { Game } from '../../data/types';
import type { StyleProfile } from '../types';
import { matchChampions, type ChampionData } from './champion';
import { enqueue } from './hostQueue';
import { buildProfile, clockUsedByMove20, FEATURE_COUNT, FEATURES, featureNorms, featureWeights } from './features';
import { computeKryptonite, dangerPercent, expectedScore, gameTags } from './kryptonite';
import { candidateList, opponentMonths, selectCandidates } from './opponents';
import { computePercentiles, percentileOf, type Benchmark } from './percentiles';
import { sampleStats } from '../../stats/sample';
import { replayGame } from '../replay';
import { compareProfiles, matchPercent, sharedTraits, standardize, weightedCosine } from './similarity';
import { detectSystem } from './systems';
import { pickTwin } from './twin';

let counter = 0;
function game(p: Partial<Game> = {}): Game {
  counter++;
  return {
    id: `g${counter}`,
    platform: 'chesscom',
    url: `https://example.test/${counter}`,
    startMs: Date.UTC(2026, 9, 1, 20, 0, 0) + counter * 60_000,
    endMs: Date.UTC(2026, 9, 1, 20, 10, 0) + counter * 60_000,
    durationSec: 600,
    speed: 'blitz',
    rated: true,
    color: 'white',
    result: 'win',
    endReason: 'resign',
    userRatingBefore: 1500,
    userRatingAfter: 1510,
    opponent: { name: `opp${counter}`, rating: 1500, isComputer: false },
    openingFamily: null,
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4', 'Nf6', 'O-O', 'Be7'],
    userFinalClockSec: 100,
    timeControl: { baseSec: 180, incSec: 0 },
    clocksCs: null,
    accuracy: null,
    serverEvalsCp: null,
    ...p,
  };
}

const LONDON = ['d4', 'd5', 'Nf3', 'Nf6', 'Bf4', 'e6', 'e3', 'c5', 'c3', 'Nc6', 'Nbd2', 'Bd6'];
const SICILIAN = ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6'];

const profileOf = (games: Game[]) => buildProfile(games.map((g) => ({ game: g, replay: replayGame(g) })));

/** Varied games so that every feature group has spread. */
function variedGames(): Game[] {
  return [
    game({ moves: LONDON, color: 'white', result: 'win' }),
    game({ moves: SICILIAN, color: 'black', result: 'loss', speed: 'bullet' }),
    game({ moves: SICILIAN, color: 'white', result: 'draw', speed: 'rapid' }),
    game({ moves: ['d4', 'Nf6', 'c4', 'e6', 'Nc3', 'Bb4', 'e3', 'O-O', 'Bd3', 'd5', 'Nf3', 'c5', 'O-O', 'Nc6'], color: 'black', result: 'win' }),
  ];
}

describe('style features', () => {
  it('has one weight per feature and group weights that sum to 1', () => {
    const w = featureWeights(true);
    expect(w).toHaveLength(FEATURE_COUNT);
    const groups = new Map<string, number>();
    FEATURES.forEach((f, i) => groups.set(f.group, (groups.get(f.group) ?? 0) + w[i]));
    for (const total of groups.values()) expect(total).toBeCloseTo(1, 10);
    const noTempo = featureWeights(false);
    FEATURES.forEach((f, i) => f.group === 'tempo' && expect(noTempo[i]).toBe(0));
  });

  it('builds a profile with the expected repertoire shares', () => {
    const p = profileOf(variedGames());
    const at = (key: string) => p.f[FEATURES.findIndex((f) => f.key === key)];
    expect(p.games).toBe(4);
    expect(at('w_d4')).toBeCloseTo(1 / 2); // White games: London (d4) and the Sicilian game (e4)
    expect(at('w_e4')).toBeCloseTo(1 / 2);
    expect(at('w_system')).toBeCloseTo(1 / 2); // the London game
    expect(at('b_c5')).toBeCloseTo(1); // Black met 1.e4 once and played ...c5
    expect(at('b_nf6')).toBeCloseTo(1);
    expect(at('draws')).toBeCloseTo(1 / 4);
    expect(at('t_blitz')).toBeCloseTo(1 / 2);
    expect(at('castle_k') + at('castle_q') + at('castle_none')).toBeCloseTo(1);
  });

  it('marks features without data as NaN and reads clock use', () => {
    const p = profileOf([game({ moves: LONDON, color: 'white' })]);
    expect(Number.isNaN(p.f[FEATURES.findIndex((f) => f.key === 'b_c5')])).toBe(true);
    const clocks = new Array(60).fill(0).map((_, i) => 18000 - i * 100);
    const g = game({ moves: new Array(60).fill('e4'), clocksCs: clocks });
    // White's 20th move is ply index 38: 18000 - 3800 = 14200 cs left of 180 s.
    expect(clockUsedByMove20(g)).toBeCloseTo((180 - 142) / 180, 5);
    expect(clockUsedByMove20(game({ clocksCs: null }))).toBeNull();
  });

  it('computes norms from a population', () => {
    const a = profileOf([game({ moves: LONDON })]);
    const b = profileOf([game({ moves: SICILIAN })]);
    const n = featureNorms([a, b]);
    const i = FEATURES.findIndex((f) => f.key === 'w_e4');
    expect(n.mean[i]).toBeCloseTo(0.5);
    expect(n.sd[i]).toBeGreaterThan(0);
  });
});

describe('similarity', () => {
  const norms = { mean: new Array(FEATURE_COUNT).fill(0), sd: new Array(FEATURE_COUNT).fill(1) };

  it('a profile matches itself at 100%', () => {
    const games = variedGames();
    const p = profileOf(games);
    const population = featureNorms([p, profileOf([game({ moves: SICILIAN })]), profileOf([game({ moves: LONDON, color: 'black' })])]);
    const cmp = compareProfiles(p, population, p, population, true);
    expect(cmp.match).toBe(100);
    expect(cmp.cos).toBeCloseTo(1, 10);
    expect(cmp.traits.length).toBeGreaterThan(0);
  });

  it('standardizes, clips to +/-3 and treats missing data as average', () => {
    const z = standardize([10, -10, NaN, 1], { mean: [0, 0, 0, 0], sd: [1, 1, 1, 0] });
    expect(z).toEqual([3, -3, 0, 0]);
  });

  it('weighted cosine and match percent', () => {
    const w = [1, 1];
    expect(weightedCosine([1, 0], [0, 1], w)).toBeCloseTo(0);
    expect(weightedCosine([1, 1], [-1, -1], w)).toBeCloseTo(-1);
    expect(weightedCosine([2, 1], [4, 2], w)).toBeCloseTo(1);
    expect(weightedCosine([0, 0], [1, 1], w)).toBe(0);
    expect(matchPercent(1)).toBe(100);
    expect(matchPercent(0)).toBe(50);
    expect(matchPercent(-1)).toBe(0);
    expect(matchPercent(0.62)).toBe(81);
    // Weights matter: a heavily weighted disagreement lowers the cosine.
    expect(weightedCosine([1, 1], [1, -1], [1, 3])).toBeLessThan(weightedCosine([1, 1], [1, -1], [3, 1]));
  });

  it('shared traits are the largest positive z products with plain labels', () => {
    const z1 = new Array(FEATURE_COUNT).fill(0);
    const z2 = new Array(FEATURE_COUNT).fill(0);
    const idx = (k: string) => FEATURES.findIndex((f) => f.key === k);
    z1[idx('w_e4')] = 2; z2[idx('w_e4')] = 2;
    z1[idx('castle_k')] = 1; z2[idx('castle_k')] = 1.5;
    z1[idx('t_hour_sin')] = 1; z2[idx('t_hour_sin')] = 1;
    z1[idx('t_hour_cos')] = 1.2; z2[idx('t_hour_cos')] = 1.2;
    z1[idx('draws')] = 3; z2[idx('draws')] = -3; // opposite: never shared
    z1[idx('checks')] = -1; z2[idx('checks')] = -1; // both low
    const traits = sharedTraits(z1, z2, featureWeights(true), 3);
    expect(traits).toEqual(['open 1.e4', 'castle kingside', 'play at the same hours']);
    expect(sharedTraits(z1, z2, featureWeights(true), 5)).toContain('give few checks');
    // Without tempo weights the hour label disappears.
    expect(sharedTraits(z1, z2, featureWeights(false), 5)).not.toContain('play at the same hours');
    expect(norms.sd).toHaveLength(FEATURE_COUNT);
  });
});

describe('systems and tags', () => {
  it('detects named systems from the first ten moves', () => {
    expect(detectSystem(LONDON, 'white')).toBe('London System');
    expect(detectSystem(['d4', 'd5', 'Nc3', 'Nf6', 'Bf4', 'c6', 'Qd2', 'Bf5'], 'white')).toBe('Jobava London');
    expect(detectSystem(['d4', 'Nf6', 'Bg5', 'Ne4'], 'white')).toBe('Trompowsky Attack');
    expect(detectSystem(['d4', 'd5', 'Nf3', 'Nf6', 'e3', 'e6', 'Bd3', 'c5', 'c3', 'Nc6', 'Nbd2'], 'white')).toBe('Colle System');
    expect(detectSystem(['d4', 'd5', 'e3', 'Nf6', 'Bd3', 'e6', 'f4', 'c5', 'c3', 'Nc6'], 'white')).toBe('Stonewall Attack');
    expect(detectSystem(['Nf3', 'd5', 'g3', 'Nf6', 'Bg2', 'e6', 'O-O', 'Be7', 'd3', 'O-O'], 'white')).toBe("King's Indian Attack");
    expect(detectSystem(SICILIAN, 'white')).toBeNull();
    expect(detectSystem(LONDON, 'black')).toBeNull();
  });

  it('tags the opponent style of one game', () => {
    // The user is Black, so the London player is the opponent.
    const tags = gameTags({ moves: LONDON, color: 'black', openingFamily: "Queen's Pawn Game", timeControl: null, clocksCs: null });
    expect(tags.map((t) => t.id)).toContain('sys:London System');
    // A Sicilian played by the opponent as Black counts; the user's own Sicilian as Black does not tag the opponent.
    expect(gameTags({ moves: SICILIAN, color: 'white', openingFamily: 'Sicilian Defense', timeControl: null, clocksCs: null }).map((t) => t.id)).toContain('fam:Sicilian Defense');
    expect(gameTags({ moves: SICILIAN, color: 'black', openingFamily: 'Sicilian Defense', timeControl: null, clocksCs: null }).map((t) => t.id)).not.toContain('fam:Sicilian Defense');
    const early = gameTags({ moves: ['e4', 'e5', 'Qh5', 'Nc6'], color: 'black', openingFamily: null, timeControl: null, clocksCs: null });
    expect(early.map((t) => t.id)).toContain('early-queen');
  });
});

describe('kryptonite', () => {
  it('expected score is 50% at equal ratings', () => {
    expect(expectedScore(1500, 1500)).toBeCloseTo(0.5);
    expect(expectedScore(1500, 1900)).toBeCloseTo(0.0909, 3);
  });

  it('zero residuals give no kryptonite', () => {
    // Equal ratings, results alternate win/loss: the mean residual is 0.
    const games = Array.from({ length: 60 }, (_, i) => game({ moves: LONDON, color: 'black', result: i % 2 ? 'win' : 'loss' }));
    expect(computeKryptonite(games)).toBeNull();
    expect(computeKryptonite([])).toBeNull();
  });

  it('finds the style and the person who plays it', () => {
    const games: Game[] = [];
    for (let i = 0; i < 40; i++) {
      // 40 losses to the London System from 8 opponents (5 each; one is the regular, "kingfan").
      const name = i < 20 ? 'kingfan' : `london${i % 7}`;
      games.push(game({ moves: LONDON, color: 'black', result: 'loss', opponent: { name, rating: 1500, isComputer: false } }));
    }
    // Wins against other openings keep the overall record healthy.
    for (let i = 0; i < 50; i++) games.push(game({ moves: SICILIAN, color: 'black', result: 'win', openingFamily: null }));
    const k = computeKryptonite(games);
    expect(k).not.toBeNull();
    expect(k?.style).toBe('the London System');
    expect(k?.games).toBe(40);
    expect(k?.belowExpectedPct).toBe(50);
    expect(k?.person?.name).toBe('kingfan');
    expect(k?.person?.games).toBe(20);
    expect(k?.person?.danger).toBeGreaterThanOrEqual(50);
    expect(k?.person?.danger).toBeLessThanOrEqual(95);
  });

  it('needs 30 games and a clear deficit', () => {
    const few = Array.from({ length: 29 }, () => game({ moves: LONDON, color: 'black', result: 'loss' }));
    expect(computeKryptonite(few)).toBeNull();
    const mild = Array.from({ length: 60 }, (_, i) => game({ moves: LONDON, color: 'black', result: i % 10 === 0 ? 'loss' : i % 10 === 1 ? 'draw' : 'win' }));
    expect(computeKryptonite(mild)).toBeNull();
  });

  it('danger % is clamped to 50-95', () => {
    expect(dangerPercent(-0.5, 20)).toBe(Math.round(100 * (0.5 + (0.5 * 20) / 30)));
    expect(dangerPercent(-0.5, 1000)).toBe(95);
    expect(dangerPercent(0.2, 10)).toBe(50);
  });
});

describe('candidates and slots', () => {
  const vs = (platform: 'chesscom' | 'lichess', name: string, n: number, extra: Partial<Game['opponent']> = {}) =>
    Array.from({ length: n }, () => game({ platform, opponent: { name, rating: 1500, isComputer: false, ...extra } }));

  it('keeps opponents with 3+ games, no computers or guests, most games first', () => {
    const games = [
      ...vs('chesscom', 'Rival', 7),
      ...vs('chesscom', 'rival', 2), // same opponent, different case
      ...vs('chesscom', 'twice', 2),
      ...vs('lichess', 'bot', 9, { isComputer: true }),
      ...vs('lichess', 'guest', 9, { isAnonymous: true }),
      ...vs('lichess', 'Pal', 4),
    ];
    const list = candidateList(games);
    expect(list.map((c) => c.name)).toEqual(['Rival', 'Pal']);
    expect(list[0].games).toBe(9);
  });

  it('gives each account slots by its share, at least 3 when it has candidates', () => {
    const games: Game[] = [];
    for (let i = 0; i < 20; i++) games.push(...vs('chesscom', `cc${i}`, 5));
    for (let i = 0; i < 6; i++) games.push(...vs('lichess', `li${i}`, 3));
    const picked = selectCandidates(games);
    expect(picked).toHaveLength(15);
    const li = picked.filter((c) => c.platform === 'lichess').length;
    expect(li).toBeGreaterThanOrEqual(3);
    expect(picked.filter((c) => c.platform === 'chesscom').length).toBe(15 - li);
  });

  it('gives unused slots to the other account', () => {
    const games: Game[] = [];
    for (let i = 0; i < 4; i++) games.push(...vs('chesscom', `cc${i}`, 5));
    for (let i = 0; i < 2; i++) games.push(...vs('lichess', `li${i}`, 3));
    const picked = selectCandidates(games);
    expect(picked).toHaveLength(6);
    expect(selectCandidates([])).toEqual([]);
    expect(selectCandidates(vs('lichess', 'solo', 2))).toEqual([]);
  });

  it('reads at most three monthly archives, newest first', () => {
    const until = Date.UTC(2026, 11, 12);
    const since = Date.UTC(2026, 8, 12);
    expect(opponentMonths({ since, until })).toEqual(['2026/12', '2026/11', '2026/10']);
    expect(opponentMonths({ since: Date.UTC(2026, 10, 20), until })).toEqual(['2026/12', '2026/11']);
    expect(opponentMonths({ since: Date.UTC(2025, 0, 1), until: Date.UTC(2026, 0, 20) })).toEqual(['2026/01', '2025/12', '2025/11']);
  });
});

describe('twin', () => {
  const population = [profileOf([game({ moves: LONDON })]), profileOf([game({ moves: SICILIAN })]), profileOf([game({ moves: LONDON, color: 'black' })])];
  const norms = featureNorms(population);
  const user = profileOf(variedGames());
  const cand = (name: string) => ({ platform: 'lichess' as const, name, games: 6 });
  const withGames = (p: StyleProfile, games: number): StyleProfile => ({ ...p, games });

  it('needs 3+ profiles of 30+ games and a 60% match', () => {
    const same = [
      { candidate: cand('a'), profile: withGames(user, 80) },
      { candidate: cand('b'), profile: withGames(user, 40) },
    ];
    expect(pickTwin(user, same, norms)).toBeNull(); // only two
    const three = [...same, { candidate: cand('c'), profile: withGames(population[0], 35) }];
    const twin = pickTwin(user, three, norms);
    expect(twin?.match).toBe(100);
    expect(twin?.name).toBe('a');
    expect(twin?.vsGames).toBe(6);
    expect(twin?.games).toBe(80);
    // Profiles under 30 games do not count.
    expect(pickTwin(user, [...same, { candidate: cand('d'), profile: withGames(user, 29) }], norms)).toBeNull();
  });

  it('shows no twin below 60%', () => {
    const flip: StyleProfile = { ...user, f: user.f.map((x, i) => (Number.isFinite(x) ? 2 * norms.mean[i] - x : x)) };
    const poor = [1, 2, 3].map((i) => ({ candidate: cand(`p${i}`), profile: withGames(flip, 50) }));
    expect(pickTwin(user, poor, norms)).toBeNull();
  });
});

describe('champion match', () => {
  const user = profileOf(variedGames());
  const online = featureNorms([user, profileOf([game({ moves: SICILIAN })]), profileOf([game({ moves: LONDON, color: 'black' })])]);
  const bigUser: StyleProfile = { ...user, games: 120 };
  const f = (shift: number) => user.f.map((x) => (Number.isFinite(x) ? x + shift : 0)).slice(0, FEATURES.findIndex((q) => q.group === 'tempo'));
  const data: ChampionData = {
    version: 1,
    credit: 'credit text',
    norms: {
      mean: user.f.map((x) => (Number.isFinite(x) ? x * 0.9 : 0)).slice(0, FEATURES.findIndex((q) => q.group === 'tempo')),
      sd: new Array(FEATURES.findIndex((q) => q.group === 'tempo')).fill(0.2),
    },
    champions: [
      { id: 'a', name: 'Open Match', list: 'open', reign: '1900-10', games: 500, sources: ['broadcast'], f: f(0) },
      { id: 'b', name: 'Open Other', list: 'open', reign: '1910-20', games: 500, sources: ['broadcast'], f: f(0.3).map((x, i) => (i % 2 ? -x : x * 2)) },
      { id: 'c', name: 'Women Match', list: 'women', reign: '2000-', games: 500, sources: ['broadcast'], f: f(0.1).map((x, i) => (i % 3 === 0 ? -x : x)) },
    ],
  };

  it('returns the best match and the best from the other list', () => {
    const r = matchChampions(bigUser, online, data);
    expect(r?.best.id).toBe('a');
    expect(r?.best.list).toBe('open');
    expect(r?.runnerUp?.id).toBe('c');
    expect(r?.runnerUp?.list).toBe('women');
    expect(r?.best.match).toBeGreaterThan(r?.runnerUp?.match ?? 100);
    expect(r?.credit).toBe('credit text');
    expect(r?.best.reign).toBe('1900-10');
  });

  it('needs 50 standard games', () => {
    expect(matchChampions({ ...user, games: 49 }, online, data)).toBeNull();
  });
});

describe('percentile lookup', () => {
  const q = Array.from({ length: 101 }, (_, i) => i); // quantile p has value p
  it('interpolates between quantiles', () => {
    expect(percentileOf(q, 50)).toBe(50);
    expect(percentileOf(q, 94.4)).toBe(94);
    expect(percentileOf(q, 10)).toBe(10);
  });
  it('caps to 1-99', () => {
    expect(percentileOf(q, -5)).toBe(1);
    expect(percentileOf(q, 1000)).toBe(99);
  });
  it('takes the middle of a run of equal values', () => {
    const ties = Array.from({ length: 101 }, (_, i) => (i < 40 ? 1 : i < 60 ? 2 : 10));
    expect(percentileOf(ties, 2)).toBe(50); // run covers quantiles 40-59, middle 49.5
    expect(percentileOf(ties, 5)).toBeGreaterThanOrEqual(59);
    expect(percentileOf([], 5)).toBe(0);
  });
});

describe('percentile lines', () => {
  const rate = (f: (i: number) => number) => Array.from({ length: 101 }, (_, i) => f(i));
  const bench: Benchmark = {
    version: 1,
    label: 'Benchmark: test',
    licence: 'CC0',
    sample: { month: '2026-11', days: 3, games: 1, players: 1, note: '' },
    gamesPerDay: rate((i) => i / 10), // p50 = 5 games/day
    hoursPerDay: rate((i) => i / 50), // p50 = 1 hour/day
  };

  it('compares games and hours per day with the benchmark', () => {
    const stats = sampleStats(2026);
    const now = new Date(2027, 0, 1).getTime();
    const p = computePercentiles(stats, bench, now);
    const days = 365;
    expect(p?.games).toBe(percentileOf(bench.gamesPerDay, stats.volume.games / days));
    expect(p?.hours).toBe(percentileOf(bench.hoursPerDay, stats.volume.hours / days));
    expect(p?.source).toBe('Benchmark: test');
    // No fair benchmark for these in a few sampled days.
    expect(p?.topSpeedShare).toBeNull();
    expect(p?.longestWinStreak).toBeNull();
    expect(p?.busiestDay).toBeNull();
  });

  it('uses days elapsed for a year in progress and needs 10 games', () => {
    const stats = sampleStats(2026);
    const early = computePercentiles(stats, bench, new Date(2026, 5, 30).getTime());
    const late = computePercentiles(stats, bench, new Date(2026, 11, 31).getTime());
    expect(early?.games).toBeGreaterThan(late?.games ?? 100);
    expect(computePercentiles({ ...stats, volume: { ...stats.volume, games: 9 } }, bench)).toBeNull();
  });
});

describe('host queue', () => {
  it('runs tasks of one host one at a time, in order, even after a failure', async () => {
    const log: string[] = [];
    let running = 0;
    let maxRunning = 0;
    const task = (name: string, fail = false) => async () => {
      running++;
      maxRunning = Math.max(maxRunning, running);
      log.push(`start ${name}`);
      await new Promise((r) => setTimeout(r, 5));
      running--;
      log.push(`end ${name}`);
      if (fail) throw new Error('boom');
      return name;
    };
    const results = await Promise.allSettled([enqueue('lichess', task('a')), enqueue('lichess', task('b', true)), enqueue('lichess', task('c'))]);
    expect(maxRunning).toBe(1);
    expect(log).toEqual(['start a', 'end a', 'start b', 'end b', 'start c', 'end c']);
    expect(results.map((r) => r.status)).toEqual(['fulfilled', 'rejected', 'fulfilled']);
  });

  it('runs different hosts at the same time', async () => {
    let running = 0;
    let maxRunning = 0;
    const task = async () => {
      running++;
      maxRunning = Math.max(maxRunning, running);
      await new Promise((r) => setTimeout(r, 10));
      running--;
    };
    await Promise.all([enqueue('lichess', task), enqueue('chesscom', task)]);
    expect(maxRunning).toBe(2);
  });
});
