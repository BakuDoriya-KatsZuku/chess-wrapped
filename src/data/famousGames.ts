/**
 * Famous games for the loader's Watch mode. Every move list is standard algebraic notation
 * and is replayed with chess.js in famousGames.test.ts, so a typo breaks the build.
 */

export type GameEnd = 'checkmate' | 'repetition' | 'other';

export interface FamousGame {
  id: string;
  title: string;
  /** Who played, e.g. "Carlsen vs Nakamura". */
  players: string;
  /** Event, place and year, e.g. "Magnus Carlsen Invitational, 2021". */
  meta: string;
  /** SAN moves in order, white first. */
  moves: string[];
  /** How the move list ends. 'other' means a resignation, agreed draw or no ending to check. */
  end: GameEnd;
  /**
   * Ply of the position just before the key moment. Playback runs fast up to a few moves before it,
   * slows down for the key moment, then speeds up again.
   */
  keyPly?: number;
  /** One-line caption per tone. Unhinged uses the spicy line. */
  caption: { mild: string; spicy: string };
}

const g = (moves: string): string[] =>
  moves.replace(/\d+\.(\.\.)?/g, ' ').trim().split(/\s+/);

export const FAMOUS_GAMES: FamousGame[] = [
  {
    id: 'double-bongcloud',
    title: 'Double Bongcloud',
    players: 'Carlsen vs Nakamura',
    meta: 'Magnus Carlsen Invitational, 2021',
    moves: g('1.e4 e5 2.Ke2 Ke7 3.Ke1 Ke8 4.Ke2 Ke7 5.Ke1 Ke8 6.Ke2 Ke7'),
    end: 'repetition',
    caption: {
      mild: 'Two of the best blitz players alive. One very silly opening.',
      spicy: 'The two best blitz players alive. This is what they chose.',
    },
  },
  {
    id: 'opera-game',
    title: 'The Opera Game',
    players: 'Morphy vs Duke of Brunswick and Count Isouard',
    meta: 'Paris, 1858',
    moves: g('1.e4 e5 2.Nf3 d6 3.d4 Bg4 4.dxe5 Bxf3 5.Qxf3 dxe5 6.Bc4 Nf6 7.Qb3 Qe7 8.Nc3 c6 9.Bg5 b5 10.Nxb5 cxb5 11.Bxb5+ Nbd7 12.O-O-O Rd8 13.Rxd7 Rxd7 14.Rd1 Qe6 15.Bxd7+ Nxd7 16.Qb8+ Nxb8 17.Rd8#'),
    end: 'checkmate',
    keyPly: 30,
    caption: {
      mild: 'A mate in 17 moves, played at the opera.',
      spicy: '17 moves. At the opera.',
    },
  },
  {
    id: 'dance-of-the-knights',
    title: 'Dance of the Knights',
    players: 'Dubov vs Nepomniachtchi',
    meta: 'World Blitz, Samarkand, 2023',
    moves: g('1.Nf3 Nf6 2.Nd4 Nd5 3.Nb3 Nb6 4.Nc3 Nc6 5.Ne4 Ne5 6.Ng5 Ng4 7.Nf3 Nf6 8.Ng1 Ng8 9.Nc5 Nc4 10.Na4 Na5 11.Nc3 Nc6 12.Nb1 Nb8 13.Nf3'),
    end: 'other',
    caption: {
      mild: 'Only knights moved. The arbiter scored it 0-0.',
      spicy: "Arbiter's verdict: zero points each. Worth it.",
    },
  },
  {
    id: 'short-timman',
    title: 'The king attacks',
    players: 'Short vs Timman',
    meta: 'Tilburg, 1991',
    moves: g('1.e4 Nf6 2.e5 Nd5 3.d4 d6 4.Nf3 g6 5.Bc4 Nb6 6.Bb3 Bg7 7.Qe2 Nc6 8.O-O O-O 9.h3 a5 10.a4 dxe5 11.dxe5 Nd4 12.Nxd4 Qxd4 13.Re1 e6 14.Nd2 Nd5 15.Nf3 Qc5 16.Qe4 Qb4 17.Bc4 Nb6 18.b3 Nxc4 19.bxc4 Re8 20.Rd1 Qc5 21.Qh4 b6 22.Be3 Qc6 23.Bh6 Bh8 24.Rd8 Bb7 25.Rad1 Bg7 26.R8d7 Rf8 27.Bxg7 Kxg7 28.R1d4 Rae8 29.Qf6+ Kg8 30.h4 h5 31.Kh2 Rc8 32.Kg3 Rce8 33.Kf4 Bc8 34.Kg5'),
    end: 'other',
    keyPly: 46,
    caption: {
      mild: 'A king walks up the board to g5 with the queens still on.',
      spicy: 'The king attacks. Yes, the king.',
    },
  },
  {
    id: 'oh-no-my-queen',
    title: 'Oh no, my queen',
    players: 'The Stafford Gambit trap',
    meta: 'Made famous by Eric Rosen',
    moves: g('1.e4 e5 2.Nf3 Nf6 3.Nxe5 Nc6 4.Nxc6 dxc6 5.d3 Bc5 6.Bg5 Nxe4 7.Bxd8 Bxf2+ 8.Ke2 Bg4#'),
    end: 'checkmate',
    caption: {
      mild: 'Oh no, my queen. Oh yes, checkmate.',
      spicy: 'Oh no, my queen. Oh yes, checkmate.',
    },
  },
  {
    id: 'immortal-game',
    title: 'The Immortal Game',
    players: 'Anderssen vs Kieseritzky',
    meta: 'London, 1851',
    moves: g('1.e4 e5 2.f4 exf4 3.Bc4 Qh4+ 4.Kf1 b5 5.Bxb5 Nf6 6.Nf3 Qh6 7.d3 Nh5 8.Nh4 Qg5 9.Nf5 c6 10.g4 Nf6 11.Rg1 cxb5 12.h4 Qg6 13.h5 Qg5 14.Qf3 Ng8 15.Bxf4 Qf6 16.Nc3 Bc5 17.Nd5 Qxb2 18.Bd6 Bxg1 19.e5 Qxa1+ 20.Ke2 Na6 21.Nxg7+ Kd8 22.Qf6+ Nxf6 23.Be7#'),
    end: 'checkmate',
    keyPly: 32,
    caption: {
      mild: 'Gave up almost everything. Won anyway.',
      spicy: 'Gave up everything. Won anyway.',
    },
  },
  {
    id: 'legals-mate',
    title: "L\u00e9gal's Mate",
    players: 'L\u00e9gal vs Saint Brie',
    meta: 'Paris, 1750',
    moves: g('1.e4 e5 2.Nf3 d6 3.Bc4 Bg4 4.Nc3 g6 5.Nxe5 Bxd1 6.Bxf7+ Ke7 7.Nd5#'),
    end: 'checkmate',
    keyPly: 8,
    caption: {
      mild: 'A queen is given away on move 5. The mate comes on move 7.',
      spicy: 'Queen offered on move 5. Checkmate on move 7. He had a plan.',
    },
  },
  {
    id: 'game-of-the-century',
    title: 'Game of the Century',
    players: 'Byrne vs Fischer',
    meta: 'New York, 1956',
    moves: g('1.Nf3 Nf6 2.c4 g6 3.Nc3 Bg7 4.d4 O-O 5.Bf4 d5 6.Qb3 dxc4 7.Qxc4 c6 8.e4 Nbd7 9.Rd1 Nb6 10.Qc5 Bg4 11.Bg5 Na4 12.Qa3 Nxc3 13.bxc3 Nxe4 14.Bxe7 Qb6 15.Bc4 Nxc3 16.Bc5 Rfe8+ 17.Kf1 Be6 18.Bxb6 Bxc4+ 19.Kg1 Ne2+ 20.Kf1 Nxd4+ 21.Kg1 Ne2+ 22.Kf1 Nc3+ 23.Kg1 axb6 24.Qb4 Ra4 25.Qxb6 Nxd1 26.h3 Rxa2 27.Kh2 Nxf2 28.Re1 Rxe1 29.Qd8+ Bf8 30.Nxe1 Bd5 31.Nf3 Ne4 32.Qb8 b5 33.h4 h5 34.Ne5 Kg7 35.Kg1 Bc5+ 36.Kf1 Ng3+ 37.Ke1 Bb4+ 38.Kd1 Bb3+ 39.Kc1 Ne2+ 40.Kb1 Nc3+ 41.Kc1 Rc2#'),
    end: 'checkmate',
    keyPly: 33,
    caption: {
      mild: 'A 13-year-old finds a queen sacrifice.',
      spicy: 'He was 13.',
    },
  },
  {
    id: 'fools-mate',
    title: "Fool's Mate",
    players: 'Black mates in two moves',
    meta: 'The shortest possible game',
    moves: g('1.f3 e5 2.g4 Qh4#'),
    end: 'checkmate',
    caption: {
      mild: 'The fastest checkmate in chess. Two moves.',
      spicy: 'The fastest loss in chess. Please do not.',
    },
  },
  {
    id: 'carlsen-nepo-6',
    title: 'The longest World Championship game',
    players: 'Carlsen vs Nepomniachtchi',
    meta: 'Game 6, Dubai, 2021 \u00b7 136 moves, 7 h 45 min',
    moves: g('1.d4 Nf6 2.Nf3 d5 3.g3 e6 4.Bg2 Be7 5.O-O O-O 6.b3 c5 7.dxc5 Bxc5 8.c4 dxc4 9.Qc2 Qe7 10.Nbd2 Nc6 11.Nxc4 b5 12.Nce5 Nb4 13.Qb2 Bb7 14.a3 Nc6 15.Nd3 Bb6 16.Bg5 Rfd8 17.Bxf6 gxf6 18.Rac1 Nd4 19.Nxd4 Bxd4 20.Qa2 Bxg2 21.Kxg2 Qb7+ 22.Kg1 Qe4 23.Qc2 a5 24.Rfd1 Kg7 25.Rd2 Rac8 26.Qxc8 Rxc8 27.Rxc8 Qd5 28.b4 a4 29.e3 Be5 30.h4 h5 31.Kh2 Bb2 32.Rc5 Qd6 33.Rd1 Bxa3 34.Rxb5 Qd7 35.Rc5 e5 36.Rc2 Qd5 37.Rdd2 Qb3 38.Ra2 e4 39.Nc5 Qxb4 40.Nxe4 Qb3 41.Rac2 Bf8 42.Nc5 Qb5 43.Nd3 a3 44.Nf4 Qa5 45.Ra2 Bb4 46.Rd3 Kh6 47.Rd1 Qa4 48.Rda1 Bd6 49.Kg1 Qb3 50.Ne2 Qd3 51.Nd4 Kh7 52.Kh2 Qe4 53.Rxa3 Qxh4+ 54.Kg1 Qe4 55.Ra4 Be5 56.Ne2 Qc2 57.R1a2 Qb3 58.Kg2 Qd5+ 59.f3 Qd1 60.f4 Bc7 61.Kf2 Bb6 62.Ra1 Qb3 63.Re4 Kg7 64.Re8 f5 65.Raa8 Qb4 66.Rac8 Ba5 67.Rc1 Bb6 68.Re5 Qb3 69.Re8 Qd5 70.Rcc8 Qh1 71.Rc1 Qd5 72.Rb1 Ba7 73.Re7 Bc5 74.Re5 Qd3 75.Rb7 Qc2 76.Rb5 Ba7 77.Ra5 Bb6 78.Rab5 Ba7 79.Rxf5 Qd3 80.Rxf7+ Kxf7 81.Rb7+ Kg6 82.Rxa7 Qd5 83.Ra6+ Kh7 84.Ra1 Kg6 85.Nd4 Qb7 86.Ra2 Qh1 87.Ra6+ Kf7 88.Nf3 Qb1 89.Rd6 Kg7 90.Rd5 Qa2+ 91.Rd2 Qb1 92.Re2 Qb6 93.Rc2 Qb1 94.Nd4 Qh1 95.Rc7+ Kf6 96.Rc6+ Kf7 97.Nf3 Qb1 98.Ng5+ Kg7 99.Ne6+ Kf7 100.Nd4 Qh1 101.Rc7+ Kf6 102.Nf3 Qb1 103.Rd7 Qb2+ 104.Rd2 Qb1 105.Ng1 Qb4 106.Rd1 Qb3 107.Rd6+ Kg7 108.Rd4 Qb2+ 109.Ne2 Qb1 110.e4 Qh1 111.Rd7+ Kg8 112.Rd4 Qh2+ 113.Ke3 h4 114.gxh4 Qh3+ 115.Kd2 Qxh4 116.Rd3 Kf8 117.Rf3 Qd8+ 118.Ke3 Qa5 119.Kf2 Qa7+ 120.Re3 Qd7 121.Ng3 Qd2+ 122.Kf3 Qd1+ 123.Re2 Qb3+ 124.Kg2 Qb7 125.Rd2 Qb3 126.Rd5 Ke7 127.Re5+ Kf7 128.Rf5+ Ke8 129.e5 Qa2+ 130.Kh3 Qe6 131.Kh4 Qh6+ 132.Nh5 Qh7 133.e6 Qg6 134.Rf7 Kd8 135.f5 Qg1 136.Ng7'),
    end: 'other',
    keyPly: 158,
    caption: {
      mild: 'The longest World Championship game ever: 136 moves.',
      spicy: '7 hours 45 minutes. Your loading screen is faster. Barely.',
    },
  },
  {
    id: 'kasparovs-immortal',
    title: "Kasparov's Immortal",
    players: 'Kasparov vs Topalov',
    meta: 'Wijk aan Zee, 1999',
    moves: g('1.e4 d6 2.d4 Nf6 3.Nc3 g6 4.Be3 Bg7 5.Qd2 c6 6.f3 b5 7.Nge2 Nbd7 8.Bh6 Bxh6 9.Qxh6 Bb7 10.a3 e5 11.O-O-O Qe7 12.Kb1 a6 13.Nc1 O-O-O 14.Nb3 exd4 15.Rxd4 c5 16.Rd1 Nb6 17.g3 Kb8 18.Na5 Ba8 19.Bh3 d5 20.Qf4+ Ka7 21.Rhe1 d4 22.Nd5 Nbxd5 23.exd5 Qd6 24.Rxd4 cxd4 25.Re7+ Kb6 26.Qxd4+ Kxa5 27.b4+ Ka4 28.Qc3 Qxd5 29.Ra7 Bb7 30.Rxb7 Qc4 31.Qxf6 Kxa3 32.Qxa6+ Kxb4 33.c3+ Kxc3 34.Qa1+ Kd2 35.Qb2+ Kd1 36.Bf1 Rd2 37.Rd7 Rxd7 38.Bxc4 bxc4 39.Qxh8 Rd3 40.Qa8 c3 41.Qa4+ Ke1 42.f4 f5 43.Kc1 Rd2 44.Qa7'),
    end: 'other',
    keyPly: 46,
    caption: {
      mild: 'A king hunt across the whole board.',
      spicy: 'The king ran the whole board. Did not help.',
    },
  },
  {
    id: 'scholars-mate',
    title: "Scholar's Mate",
    players: 'White mates in four moves',
    meta: 'The first trap everyone learns',
    moves: g('1.e4 e5 2.Bc4 Nc6 3.Qh5 Nf6 4.Qxf7#'),
    end: 'checkmate',
    caption: {
      mild: 'Four moves. A first win for one player, a first lesson for the other.',
      spicy: 'Four moves. One first win. One first lesson.',
    },
  },
  {
    id: 'fischer-spassky-6',
    title: 'Fischer vs Spassky',
    players: 'Game 6',
    meta: 'World Championship, Reykjavik, 1972',
    moves: g('1.c4 e6 2.Nf3 d5 3.d4 Nf6 4.Nc3 Be7 5.Bg5 O-O 6.e3 h6 7.Bh4 b6 8.cxd5 Nxd5 9.Bxe7 Qxe7 10.Nxd5 exd5 11.Rc1 Be6 12.Qa4 c5 13.Qa3 Rc8 14.Bb5 a6 15.dxc5 bxc5 16.O-O Ra7 17.Be2 Nd7 18.Nd4 Qf8 19.Nxe6 fxe6 20.e4 d4 21.f4 Qe7 22.e5 Rb8 23.Bc4 Kh8 24.Qh3 Nf8 25.b3 a5 26.f5 exf5 27.Rxf5 Nh7 28.Rcf1 Qd8 29.Qg3 Re7 30.h4 Rbb7 31.e6 Rbc7 32.Qe5 Qe8 33.a4 Qd8 34.R1f2 Qe8 35.R2f3 Qd8 36.Bd3 Qe8 37.Qe4 Nf6 38.Rxf6 gxf6 39.Rxf6 Kg8 40.Bc4 Kh8 41.Qf4'),
    end: 'other',
    keyPly: 60,
    caption: {
      mild: 'A classic. Even Spassky applauded.',
      spicy: 'Even Spassky clapped.',
    },
  },
  {
    id: 'deep-blue-6',
    title: 'Man vs machine',
    players: 'Deep Blue vs Kasparov',
    meta: 'Game 6, New York, 1997',
    moves: g('1.e4 c6 2.d4 d5 3.Nc3 dxe4 4.Nxe4 Nd7 5.Ng5 Ngf6 6.Bd3 e6 7.N1f3 h6 8.Nxe6 Qe7 9.O-O fxe6 10.Bg6+ Kd8 11.Bf4 b5 12.a4 Bb7 13.Re1 Nd5 14.Bg3 Kc8 15.axb5 cxb5 16.Qd3 Bc6 17.Bf5 exf5 18.Rxe7 Bxe7 19.c4'),
    end: 'other',
    keyPly: 14,
    caption: {
      mild: 'The match that changed how we think about computers.',
      spicy: 'Humans 0, machines 1.',
    },
  },
];

export const MOVE_MS = 1000;
/** Pace of the quiet stretches in long games. */
export const FAST_MS = 260;
export const START_HOLD_MS = 1200;
/** Pause on the final position before the next game starts. */
export const END_HOLD_MS = 3200;
/** Plies on each side of keyPly that play at the normal pace. */
const KEY_WINDOW = 6;

/**
 * How long to stay on the position after `ply` moves before the next move (or the next game).
 * Short games play at one move per second. Long games with a key moment run fast through the
 * quiet part and slow down around the key moment, so every game fits a short wait.
 */
export function playbackDelay(game: FamousGame, ply: number): number {
  if (ply === 0) return START_HOLD_MS;
  if (ply >= game.moves.length) return END_HOLD_MS;
  if (game.moves.length <= 30 || game.keyPly === undefined) return MOVE_MS;
  return Math.abs(ply - game.keyPly) <= KEY_WINDOW ? MOVE_MS : FAST_MS;
}
