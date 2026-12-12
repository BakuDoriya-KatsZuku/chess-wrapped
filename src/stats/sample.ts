import type { DatedValue, Stats } from './types';
import { sampleSections } from './sampleSections';

/** Builds a smooth sample rating line through fixed anchor points (demo mode only). */
function sampleLine(year: number, anchors: Array<[number, number, number]>): DatedValue[] {
  // anchors: [month (0-11), day, rating]
  const pts: DatedValue[] = [];
  for (let a = 0; a < anchors.length - 1; a++) {
    const [m1, d1, r1] = anchors[a];
    const [m2, d2, r2] = anchors[a + 1];
    const t1 = new Date(year, m1, d1).getTime();
    const t2 = new Date(year, m2, d2).getTime();
    const days = Math.max(1, Math.round((t2 - t1) / 86_400_000));
    for (let i = 0; i < days; i++) {
      const f = i / days;
      const wobble = Math.sin(i * 1.7 + a) * 9 + Math.sin(i * 0.37) * 6;
      pts.push({ ms: t1 + i * 86_400_000, rating: Math.round(r1 + (r2 - r1) * f + (i === 0 ? 0 : wobble)) });
    }
  }
  const [lm, ld, lr] = anchors[anchors.length - 1];
  pts.push({ ms: new Date(year, lm, ld).getTime(), rating: lr });
  return pts;
}

/** The sample player from the design brief (@knightrider42). Used by ?demo and in tests. */
export function sampleStats(year = 2026): Stats {
  const d = (m: number, day: number) => new Date(year, m, day).getTime();
  return {
    year,
    inProgress: false,
    accounts: [
      { platform: 'chesscom', username: 'knightrider42', games: 1847, joinedMs: d(0, 1) - 7 * 365 * 86_400_000 },
      { platform: 'lichess', username: 'knight_rider42', games: 1032, joinedMs: null },
    ],
    mainPlatform: 'chesscom',
    mainSpeed: 'blitz',
    intro: { memberSinceYear: 2019 },
    volume: {
      games: 2879,
      hours: 331,
      busiestDay: { ms: d(2, 14), games: 63 },
      byMonth: [221, 198, 254, 231, 240, 236, 249, 262, 218, 297, 241, 232],
    },
    versus: {
      sides: [
        { platform: 'chesscom', username: 'knightrider42', games: 1847, share: 64, winPct: 49.1, peak: { speed: 'blitz', rating: 1436 }, topSpeed: 'blitz', topOpening: 'Italian Game' },
        { platform: 'lichess', username: 'knight_rider42', games: 1032, share: 36, winPct: 50.0, peak: { speed: 'blitz', rating: 1784 }, topSpeed: 'bullet', topOpening: 'Sicilian Defense' },
      ],
    },
    speeds: {
      counts: { bullet: 1094, blitz: 1353, rapid: 374, classical: 0, daily: 58 },
      total: 2879,
      top: 'blitz',
    },
    clock: {
      byHour: [140, 96, 61, 30, 12, 8, 10, 18, 40, 62, 78, 90, 104, 110, 118, 126, 140, 150, 162, 178, 196, 230, 312, 353],
      byWeekday: [430, 362, 371, 380, 389, 455, 492],
      peakWindowStart: 22,
      peakWeekday: 6,
      tag: 'Night Owl',
      afterMidnight: 642,
      blocks: [
        { start: 0, games: 211, perGame: -2.4 },
        { start: 4, games: 9, perGame: null },
        { start: 8, games: 96, perGame: 0.6 },
        { start: 12, games: 154, perGame: 1.1 },
        { start: 16, games: 188, perGame: 1.8 },
        { start: 20, games: 265, perGame: 0.2 },
      ],
    },
    results: {
      wins: 1421, losses: 1249, draws: 209,
      winPct: 49.4, lossPct: 43.4, drawPct: 7.2,
      winPctWhite: 52.1, winPctBlack: 46.7,
      winsBy: { checkmate: 31, resign: 52, timeout: 17, other: 0 },
      lossesOnTime: 312,
    },
    streaks: {
      longestWin: { length: 14, startMs: d(9, 18), endMs: d(9, 20) },
      longestLoss: { length: 8, startMs: d(1, 6), endMs: d(1, 7) },
      winPctAfterLoss: 44,
      winPctAfterWin: 53,
      quickRequeues: 400,
    },
    rating: {
      lines: [
        {
          platform: 'chesscom', speed: 'blitz', start: 1182, end: 1398, net: 216,
          low: { rating: 1104, ms: d(1, 9) }, peak: { rating: 1436, ms: d(9, 22) }, games: 868,
          secondary: { speed: 'bullet', net: 84, games: 612, peak: 1251 },
          points: sampleLine(year, [[0, 1, 1182], [1, 9, 1104], [6, 9, 1399], [8, 30, 1302], [9, 22, 1436], [11, 11, 1398]]),
        },
        {
          platform: 'lichess', speed: 'blitz', start: 1610, end: 1722, net: 112,
          low: { rating: 1571, ms: d(1, 11) }, peak: { rating: 1784, ms: d(9, 25) }, games: 485,
          secondary: null,
          points: sampleLine(year, [[0, 1, 1610], [1, 11, 1571], [6, 1, 1690], [9, 25, 1784], [11, 11, 1722]]),
        },
      ],
      bestMonth: { month: 9, games: 297, winPct: 61, net: 118 },
    },
    giant: {
      biggestUpset: { gap: 412, userRating: 1399, opponent: 'gm_hopeful_', opponentRating: 1811, ms: d(6, 9), platform: 'chesscom', speed: 'blitz' },
      clutchWins: 9,
      avgOpp: { won: 1291, lost: 1352, drew: 1318 },
    },
    openings: {
      whiteGames: 1476,
      blackGames: 1403,
      firstMoves: [
        { move: 'e4', games: 900, share: 61, winPct: 53 },
        { move: 'd4', games: 443, share: 30, winPct: 49 },
        { move: 'Nf3', games: 133, share: 9, winPct: 51 },
      ],
      topWhite: { family: 'Italian Game', games: 482, winPct: 54 },
      topBlack: { family: 'Sicilian Defense', games: 447, winPct: 47 },
      facedWhite: { family: 'Sicilian Defense', games: 279, winPct: 50 },
      facedBlack: { family: 'London System', games: 198, winPct: 39 },
    },
    rivals: {
      nemesis: { name: 'pawnstorm_99', platform: 'chesscom', wins: 6, losses: 15, draws: 2, games: 23 },
      victim: { name: 'blundermaster', platform: 'chesscom', wins: 11, losses: 0, draws: 0, games: 11 },
      uniqueOpponents: 2104,
    },
    ...sampleSections(year),
  };
}
