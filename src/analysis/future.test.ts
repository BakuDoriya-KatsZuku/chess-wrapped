import { beforeAll, describe, expect, it } from 'vitest';
import type { Game } from '../data/types';
import { sampleStats } from '../stats/sample';
import type { Stats } from '../stats/types';
import { afterTwoLosses, championStudy, computeFuture, leastSquares, predictRating, rankTips, studyFor, whatIf } from './future';
import { whiteSystem } from './systems';
import { mkGame } from './testKit';

beforeAll(() => { process.env.TZ = 'UTC'; });

const MIN = 60_000;
const DAY = 86_400_000;
const T0 = Date.UTC(2026, 2, 1, 12);

/** Quiet baseline stats: no tip triggers. */
function calm(over: Partial<Stats> = {}): Stats {
  const s = sampleStats(2026);
  return {
    ...s,
    results: { ...s.results, winPct: 50, winPctWhite: 50, winPctBlack: 50, losses: 100, lossesOnTime: 10 },
    clock: { ...s.clock, blocks: [0, 4, 8, 12, 16, 20].map((start) => ({ start, games: 100, perGame: 0.5 })) },
    openings: { ...s.openings, whiteGames: 100, blackGames: 100 },
    ...over,
  };
}

/** `n` cycles of L, L, X, ten minutes apart inside a cycle and a long break between cycles. */
function tiltGames(cycles: number, winEvery: number): Game[] {
  const out: Game[] = [];
  let t = T0;
  for (let i = 0; i < cycles; i++) {
    const results: Game['result'][] = ['loss', 'loss', i % winEvery === 0 ? 'win' : 'loss'];
    for (const result of results) {
      out.push(mkGame({ startMs: t, endMs: t + 5 * MIN, result }));
      t += 15 * MIN;
    }
    t += 5 * 3_600_000;
  }
  return out;
}

describe('tips (card 19)', () => {
  it('measures the win rate after two losses inside a session', () => {
    expect(afterTwoLosses(tiltGames(40, 4))).toEqual({ cases: 40, wins: 10 });
    // Computer games and daily games are skipped; a gap over 30 minutes breaks the session.
    const gapped = tiltGames(1, 1);
    gapped[2] = { ...gapped[2], startMs: gapped[2].startMs + 2 * 3_600_000, endMs: gapped[2].endMs + 2 * 3_600_000 };
    expect(afterTwoLosses(gapped).cases).toBe(0);
  });

  it('shows no tip for a calm player', () => {
    expect(rankTips(tiltGames(20, 2), calm())).toEqual([]);
    expect(computeFuture(tiltGames(20, 2), calm())).toBeNull();
  });

  it('tilt needs 30 cases and an 8 point deficit', () => {
    const tips = rankTips(tiltGames(40, 4), calm());
    expect(tips).toHaveLength(1);
    expect(tips[0]).toMatchObject({ key: 'tilt', games: 40 });
    expect(tips[0].detail).toBe('After two losses in a row you win 25%, against 50% overall.');
    expect(rankTips(tiltGames(29, 4), calm())).toEqual([]);
    expect(rankTips(tiltGames(40, 4), calm({ results: { ...calm().results, winPct: 30 } }))).toEqual([]);
  });

  it('bad hours: worst block with a negative rating per game and 30+ games', () => {
    const blocks = calm().clock.blocks.map((b, i) => (i === 0 ? { ...b, perGame: -2.4, games: 211 } : b));
    const tips = rankTips([], calm({ clock: { ...calm().clock, blocks } }));
    expect(tips).toHaveLength(1);
    expect(tips[0]).toMatchObject({ key: 'bad-hours', games: 211, title: 'Skip the 12 AM to 4 AM block' });
    expect(tips[0].detail).toBe('You lose 2.4 rating points per game from 12 AM to 4 AM.');
    const thin = calm().clock.blocks.map((b, i) => (i === 0 ? { ...b, perGame: -2.4, games: 29 } : b));
    expect(rankTips([], calm({ clock: { ...calm().clock, blocks: thin } }))).toEqual([]);
  });

  it('weak opening: 20+ faced games at 42% or less, systems found from the moves', () => {
    const london = 'd4 d5 Bf4 Nf6 e3 e6 Nf3 c5 c3 Nc6'.split(' ');
    const games = [
      ...Array.from({ length: 20 }, (_, i) => mkGame({ color: 'black', moves: london, openingFamily: "Queen's Pawn Game", result: i < 7 ? 'win' : 'loss' })), // 35%
      ...Array.from({ length: 25 }, () => mkGame({ color: 'white', openingFamily: 'Sicilian Defense', result: 'win' })),
    ];
    const tips = rankTips(games, calm());
    expect(tips).toEqual([{ key: 'weak-opening', title: 'Brush up against the London System', detail: 'You score 35% against the London System.', games: 20 }]);
    expect(rankTips(games.slice(1), calm())).toEqual([]); // 19 games: too few
  });

  it('clock and colour gap tips', () => {
    const tips = rankTips([], calm({
      results: { ...calm().results, losses: 100, lossesOnTime: 40, winPctWhite: 58, winPctBlack: 44 },
    }));
    expect(tips.map((t) => t.key)).toEqual(['colour-gap', 'clock']); // 100 x 14 beats 40 x 15
    expect(tips[1].detail).toBe('40% of your losses came on time.');
    expect(tips[0]).toMatchObject({ title: 'Level up your Black repertoire', games: 100 });
    expect(rankTips([], calm({ results: { ...calm().results, winPctWhite: 40, winPctBlack: 52 } }))[0].title).toBe('Level up your White repertoire');
  });

  it('ranks by games affected x deficit and keeps the top 3', () => {
    const blocks = calm().clock.blocks.map((b, i) => (i === 0 ? { ...b, perGame: -2.4, games: 211 } : b));
    const s = calm({
      clock: { ...calm().clock, blocks },
      results: { ...calm().results, losses: 100, lossesOnTime: 40, winPctWhite: 58, winPctBlack: 44 },
    });
    const tips = rankTips(tiltGames(40, 4), s);
    expect(tips).toHaveLength(3);
    expect(tips.map((t) => t.key)).toEqual(['bad-hours', 'colour-gap', 'tilt']);
  });
});

describe('study map', () => {
  it('maps the top opening family and the champion match', () => {
    const s = calm({ openings: { ...calm().openings, topWhite: { family: 'Italian Game', games: 120, winPct: 52 }, topBlack: { family: 'Sicilian Defense', games: 60, winPct: 48 } } });
    expect(studyFor(s)).toEqual([{ name: 'Fabiano Caruana', why: 'The Italian Game, played at the very top.' }]);
    const qgd = calm({ openings: { ...calm().openings, topWhite: { family: "Queen's Gambit Declined", games: 50, winPct: 50 }, topBlack: null } });
    expect(studyFor(qgd)[0].name).toBe('Magnus Carlsen');
    const unknown = calm({ openings: { ...calm().openings, topWhite: { family: 'Zukertort Opening', games: 10, winPct: 50 }, topBlack: null } });
    expect(studyFor(unknown)).toEqual([]);
    const champion = sampleStats().champion!;
    expect(championStudy(champion)).toEqual({ name: 'Alexander Alekhine', why: expect.stringContaining('Alekhine') });
  });

  it('detects named White systems', () => {
    expect(whiteSystem('d4 d5 Bf4 Nf6 e3 e6 Nf3'.split(' '))).toBe('London System');
    expect(whiteSystem('d4 d5 Nc3 Nf6 Bf4 e6 Qd2'.split(' '))).toBe('Jobava London');
    expect(whiteSystem('d4 Nf6 Bg5 Ne4'.split(' '))).toBe('Trompowsky Attack');
    expect(whiteSystem('d4 d5 e3 Nf6 Nf3 e6 Bd3'.split(' '))).toBe('Colle System');
    expect(whiteSystem('Nf3 d5 g3 Nf6 Bg2 e6 d3'.split(' '))).toBe("King's Indian Attack");
    expect(whiteSystem('d4 Nf6 c4 e6 g3 d5 Bg2'.split(' '))).toBe('Catalan Opening');
    expect(whiteSystem('e4 e5 Nf3 Nc6 Bc4'.split(' '))).toBeNull();
  });
});

describe('prediction and what-if', () => {
  const line = (points: Array<[number, number]>, games = 120) => ({
    ...sampleStats().rating.lines[0], platform: 'chesscom' as const, speed: 'blitz' as const,
    points: points.map(([day, rating]) => ({ ms: T0 + day * DAY, rating })), end: points[points.length - 1][1], games,
  });
  const withLine = (l: ReturnType<typeof line>) => calm({ mainPlatform: 'chesscom', rating: { lines: [l], bestMonth: null } });

  it('fits a line through the last six months, halves the slope and clamps to +/-300', () => {
    expect(leastSquares([[0, 1], [1, 3], [2, 5]])).toEqual({ slope: 2, intercept: 1 });
    expect(leastSquares([[1, 1]])).toBeNull();
    // +2 points/day, so the halved slope runs far past +300: clamped.
    const up = predictRating(withLine(line(Array.from({ length: 200 }, (_, i) => [i, 1200 + 2 * i]))))!;
    expect(up).toEqual({ platform: 'chesscom', speed: 'blitz', from: 1598, to: 1898 });
    const down = predictRating(withLine(line(Array.from({ length: 200 }, (_, i) => [i, 2000 - 2 * i]))))!;
    expect(down.to).toBe(down.from - 300);
    // A small slope is not clamped: 0.1/day halved is 0.05/day over the days left until Dec 31, 2027.
    const flat = predictRating(withLine(line(Array.from({ length: 200 }, (_, i) => [i, 1500 + i * 0.1]))))!;
    const days = (Date.UTC(2027, 11, 31) - (T0 + 199 * DAY)) / DAY;
    expect(flat.to - flat.from).toBeCloseTo(0.05 * days, -1);
    // The line only uses the last 6 months: a crash a year ago does not matter.
    const mixed = Array.from({ length: 400 }, (_, i): [number, number] => [i, i < 150 ? 900 : 1500]);
    expect(Math.abs(predictRating(withLine(line(mixed)))!.to - 1500)).toBeLessThan(5);
  });

  it('needs 50 rated games', () => {
    expect(predictRating(withLine(line([[0, 1500], [1, 1510]], 49)))).toBeNull();
    expect(predictRating(calm({ rating: { lines: [], bestMonth: null } }))).toBeNull();
  });

  it('what-if removes the worst 4-hour block (net, 30+ games)', () => {
    const games: Game[] = [];
    for (let i = 0; i < 40; i++) games.push(mkGame({ platform: 'chesscom', startMs: Date.UTC(2026, 2, 1 + (i % 20), 2), userRatingBefore: 1500, userRatingAfter: 1497 })); // 02:00 block
    for (let i = 0; i < 40; i++) games.push(mkGame({ platform: 'chesscom', startMs: Date.UTC(2026, 2, 1 + (i % 20), 15), userRatingBefore: 1500, userRatingAfter: 1503 }));
    for (let i = 0; i < 10; i++) games.push(mkGame({ platform: 'chesscom', startMs: Date.UTC(2026, 2, 1 + i, 20), userRatingBefore: 1500, userRatingAfter: 1400 })); // too few games
    const l = { ...sampleStats().rating.lines[0], platform: 'chesscom' as const, speed: 'blitz' as const, end: 1600 };
    const s = calm({ mainPlatform: 'chesscom', rating: { lines: [l], bestMonth: null } });
    expect(whatIf(games, s)).toEqual({ blockStart: 0, rating: 1720, gain: 120 });
    expect(whatIf(games.slice(40), s)).toBeNull();
  });
});
