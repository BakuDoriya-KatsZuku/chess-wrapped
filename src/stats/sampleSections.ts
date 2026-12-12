import type { Stats } from './types';
import type { GameRef } from './sections';

/**
 * Demo values for the post-milestone-1 sections (the sample player @knightrider42 from the design brief).
 * Each work package owns and may correct its own section here.
 */
export function sampleSections(year: number): Pick<Stats,
  'pieces' | 'variants' | 'trophies' | 'shame' | 'bestGame' | 'learn' | 'twin' | 'kryptonite' | 'champion' |
  'personality' | 'puzzles' | 'future' | 'percentiles' | 'background'> {
  const d = (m: number, day: number, h = 20) => new Date(year, m, day, h).getTime();
  const ref = (over: Partial<GameRef>): GameRef => ({
    id: 'cc:sample', url: 'https://www.chess.com/game/live/1', platform: 'chesscom', speed: 'blitz', color: 'white',
    ms: d(6, 9), opponent: 'gm_hopeful_', opponentRating: 1811, ...over,
  });
  return {
    pieces: {
      shares: { P: 31, N: 19, B: 16, R: 13, Q: 12, K: 6, castle: 3 },
      mostMoved: { piece: 'P', share: 31 },
      leastMoved: { piece: 'K', share: 6 },
      topCapturer: { piece: 'N', captures: 4210 },
      mostHunted: { piece: 'P', captured: 3412 },
      matingPiece: { piece: 'Q', mates: 341 },
      castling: {
        kingside: { share: 71, winPct: 51, games: 2044 },
        queenside: { share: 9, winPct: 55, games: 259 },
        never: { share: 20, winPct: 41, games: 576 },
      },
      oppositeSideGames: 388,
      knightsHome: 37,
      pawnsCaptured: 3412,
      enPassant: 7,
    },
    variants: {
      total: 64,
      list: [
        { variant: 'chess960', label: 'Chess960', platforms: ['chesscom', 'lichess'], games: 31, wins: 16, losses: 13, draws: 2, scoreWhite: 58, scoreBlack: 47 },
        { variant: 'atomic', label: 'Atomic', platforms: ['lichess'], games: 21, wins: 8, losses: 13, draws: 0, scoreWhite: 45, scoreBlack: 30 },
        { variant: 'crazyhouse', label: 'Crazyhouse', platforms: ['lichess'], games: 12, wins: 7, losses: 5, draws: 0, scoreWhite: 67, scoreBlack: 50 },
      ],
    },
    trophies: {
      unlocked: 12,
      total: 30,
      badges: [],
      fastestMate: { ...ref({ opponent: 'quickdraw_kid', opponentRating: 1320, ms: d(3, 2) }), moves: 9 },
      longestGame: { ...ref({ opponent: 'endgame_enjoyer', opponentRating: 1402, ms: d(8, 14), speed: 'rapid' }), moves: 142 },
    },
    shame: {
      shortestLoss: { ...ref({ opponent: 'trapmaster3000', opponentRating: 1288, ms: d(1, 7), color: 'black' }), moves: 7 },
      queensHung: 14,
      stalematedWon: 3,
      lostToSf1: 1,
      resignedWinning: { count: 2, checked: 8, bestMateIn: 4, game: ref({ opponent: 'lucky_larry', ms: d(4, 3) }) },
    },
    bestGame: {
      ...ref({}),
      opening: 'Italian Game',
      keyPly: 41,
      keyMoveSan: 'Rxf7',
      fenBefore: 'r1b2rk1/pp3ppp/2n1pq2/3p4/3P4/2PB1N2/P1Q2PPP/R4RK1 w - - 0 21',
      accuracy: 94.2,
      brilliant: true,
      byMate: true,
      engine: true,
      moves: 27,
    },
    learn: {
      ...ref({ opponent: 'pawnstorm_99', opponentRating: 1442, ms: d(9, 4), color: 'black' }),
      opening: 'Sicilian Defense',
      ply: 54,
      fen: 'r4rk1/pp3ppp/2p5/4q3/4P3/2N5/PPP2QPP/R4RK1 b - - 0 28',
      playedSan: 'Qd4',
      bestSan: 'Qc5',
      bestUci: 'e5c5',
      acceptUci: ['e5c5'],
      winPctBefore: 81,
      winPctAfter: 38,
    },
    twin: { name: 'tactic_tortoise', platform: 'chesscom', match: 87, traits: ['open 1.e4', 'castle kingside', 'play at the same hours'], games: 142, vsGames: 6 },
    kryptonite: { style: 'the London System', belowExpectedPct: 11, games: 198, person: { name: 'pawnstorm_99', platform: 'chesscom', games: 23, danger: 78 } },
    champion: {
      best: { id: 'alekhine', name: 'Alexander Alekhine', list: 'open', match: 81, traits: ['attack the king', 'open the centre', 'sacrifice for initiative'], reign: '1927-35, 1937-46' },
      runnerUp: { id: 'ju-wenjun', name: 'Ju Wenjun', list: 'women', match: 76, traits: ['steady structure', 'castle early', 'convert the endgame'], reign: '2018-' },
      credit: 'Games: Lichess broadcasts (CC BY-SA 4.0) and games published before 1931.',
    },
    personality: {
      title: 'The Caffeinated Tactician',
      slug: 'caffeinated-tactician',
      blurb: 'Fast hands, late nights, and a knight that never sits still.',
      traits: [
        { key: 'night-owl', name: 'Night Owl', blurb: 'Peak hours: 10 PM to 1 AM.', score: 1.6 },
        { key: 'streaker', name: 'Streaker', blurb: '14 wins in a row in October.', score: 1.4 },
        { key: 'climber', name: 'Climber', blurb: '+216 in blitz this year.', score: 1.2 },
      ],
    },
    puzzles: { solved: 7, tried: 9, rating: 1540, bestRating: 1588 },
    future: {
      tips: [
        { key: 'tilt', title: 'Take a break after two losses', detail: 'After two losses in a row you win 38%, against 49% overall.', games: 212 },
        { key: 'bad-hours', title: 'Skip the 12-4 AM block', detail: 'You lose 2.4 points per game after midnight.', games: 211 },
        { key: 'weak-opening', title: 'Fix the London', detail: 'You score 39% against the London System.', games: 198 },
      ],
      study: [
        { name: 'Fabiano Caruana', why: 'The Italian Game, played at the very top.' },
        { name: 'Alexander Alekhine', why: 'Your champion match: learn his attacks.' },
      ],
      prediction: { platform: 'chesscom', speed: 'blitz', from: 1398, to: 1512 },
      whatIf: { blockStart: 0, rating: 1904, gain: 506 },
    },
    percentiles: { games: 94, hours: 92, topSpeedShare: 61, longestWinStreak: 97, busiestDay: 96, source: `Benchmark: Lichess open database, ${year}` },
    background: { engine: 'done', engineProgress: null, opponents: 'done', opponentsProgress: null },
  };
}
