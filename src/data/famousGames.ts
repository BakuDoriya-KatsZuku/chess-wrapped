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
  /** Ply to jump to for "Skip to the good part" (the move after it is the key moment). */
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
