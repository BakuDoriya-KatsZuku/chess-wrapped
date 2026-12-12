import { describe, expect, it } from 'vitest';
import { FAMOUS_GAMES } from '../data/famousGames';
import { DANCE_MOVES, hasBadge, LEGENDARY_DANCE_BIT } from './badges';
import { replayGame, type ReplayInput } from './replay';

const g = (moves: string, over: Partial<ReplayInput> = {}): ReplayInput => ({
  moves: moves.trim() ? moves.trim().split(/\s+/) : [],
  color: 'white',
  result: 'win',
  userRatingBefore: 1500,
  userFinalClockSec: 30,
  opponent: { rating: 1500, isComputer: false },
  ...over,
});
const black = { color: 'black' } as const;

describe('replayGame basics', () => {
  it('counts user moves, checks, captures and pieces', () => {
    const r = replayGame(g('e4 e5 Bc4 Nc6 Qh5 Nf6 Qxf7'));
    expect(r.plies).toBe(7);
    expect(r.userMoves).toBe(4);
    expect(r.checksByUser).toBe(1);
    expect(r.pieceMoves).toEqual({ P: 1, N: 0, B: 1, R: 0, Q: 2, K: 0, castle: 0 });
    expect(r.capturesBy.Q).toBe(1);
    expect(r.capturedByUser.P).toBe(1);
    expect(r.mateBy).toBe('Q');
    expect(r.materialTrack.length).toBe(7);
    expect(r.materialTrack[6]).toBe(1);
    expect(r.finalFen.startsWith('r1bqkb1r/pppp1Qpp/2n2n2/4p3/2B1P3/8/PPPP1PPP/RNB1K1NR')).toBe(true);
    expect(r.broken).toBe(false);
  });

  it('works for the black side and mates with the queen (fool\'s mate)', () => {
    const r = replayGame(g('f3 e5 g4 Qh4', black));
    expect(r.userMoves).toBe(2);
    expect(r.mateBy).toBe('Q');
    expect(r.materialTrack[3]).toBe(0);
    expect(r.checksByUser).toBe(1);
  });

  it('never throws on bad SAN and marks the game broken', () => {
    const r = replayGame(g('e4 e5 Qxx9 Nf3'));
    expect(r.broken).toBe(true);
    expect(r.plies).toBe(2);
    expect(r.materialTrack.length).toBe(2);
    expect(replayGame(g('e5')).broken).toBe(true);
    expect(replayGame(g('')).plies).toBe(0);
    expect(() => replayGame(g('e4 e5'), 'not a fen')).not.toThrow();
  });
});

describe('capture and pawn fields', () => {
  it('counts en passant (and awards the badge)', () => {
    const r = replayGame(g('e4 a6 e5 d5 exd6'));
    expect(r.enPassant).toBe(1);
    expect(r.capturedByUser.P).toBe(1);
    expect(r.materialTrack[4]).toBe(1);
    expect(hasBadge(r.badges, 1)).toBe(true);
    expect(replayGame(g('e4 a6 e5 d5 Nf3')).enPassant).toBe(0);
  });

  it('counts underpromotions and gives the Knook / Odd Promotion badges', () => {
    const prefix = 'h4 g5 hxg5 h6 gxh6 Nf6 h7 Rg8';
    const n = replayGame(g(`${prefix} hxg8=N`));
    expect(n.underpromo).toEqual({ N: 1, B: 0, R: 0 });
    expect(hasBadge(n.badges, 2)).toBe(true);
    expect(hasBadge(n.badges, 3)).toBe(false);
    expect(n.capturedByUser.R).toBe(1);
    const b = replayGame(g(`${prefix} hxg8=B`));
    const rk = replayGame(g(`${prefix} hxg8=R`));
    expect(b.underpromo.B).toBe(1);
    expect(rk.underpromo.R).toBe(1);
    expect(hasBadge(b.badges, 3) && hasBadge(rk.badges, 3)).toBe(true);
    expect(hasBadge(replayGame(g(`${prefix} hxg8=Q`)).badges, 2)).toBe(false);
  });

  it('finds the longest capture chain', () => {
    const fen = '3rk3/3q4/2b2n2/3p4/2B1P3/2N5/8/3QK3 w - - 0 1';
    const r = replayGame(g('exd5 Nxd5 Nxd5 Bxd5 Bxd5 Qxd5 Qxd5 Rxd5'), fen);
    expect(r.captureChainMax).toBe(8);
    expect(hasBadge(r.badges, 12)).toBe(true);
    expect(replayGame(g('e4 e5 Nf3 Nc6 Bb5')).captureChainMax).toBe(0);
  });
});

describe('openings and castling', () => {
  it('records castling sides and plies', () => {
    const k = replayGame(g('e4 e5 Nf3 Nc6 Bc4 Bc5 O-O Nf6 d3 O-O'));
    expect(k.castle).toBe('K');
    expect(k.castlePly).toBe(6);
    expect(k.oppCastle).toBe('K');
    expect(k.pieceMoves.castle).toBe(1);
    expect(k.pieceMoves.K).toBe(0);
    const q = replayGame(g('d4 d5 Nc3 Nc6 Bf4 Bf5 Qd2 Qd7 O-O-O O-O-O'));
    expect(q.castle).toBe('Q');
    expect(q.oppCastle).toBe('Q');
    expect(q.castlePly).toBe(8);
    expect(replayGame(g('e4 e5 Nf3 Nc6')).castle).toBeNull();
  });

  it('flags Bongcloud and Double Bongcloud', () => {
    const one = replayGame(g('e4 e5 Ke2'));
    expect(hasBadge(one.badges, 4)).toBe(true);
    expect(hasBadge(one.badges, 5)).toBe(false);
    const two = replayGame(g('e4 e5 Ke2 Ke7'));
    expect(hasBadge(two.badges, 4) && hasBadge(two.badges, 5)).toBe(true);
    const asBlack = replayGame(g('e4 e5 Nf3 Ke7', black));
    expect(hasBadge(asBlack.badges, 4)).toBe(true);
    expect(hasBadge(asBlack.badges, 5)).toBe(false);
    const dbl = replayGame(g('e4 e5 Ke2 Ke7', black));
    expect(hasBadge(dbl.badges, 5)).toBe(true);
    expect(hasBadge(replayGame(g('e4 e5 Nf3')).badges, 4)).toBe(false);
  });

  it('detects an early queen', () => {
    expect(replayGame(g('e4 e5 Qh5')).earlyQueen).toBe(true);
    expect(replayGame(g('e4 e5 Nf3 Nc6 Bc4 Bc5 O-O Nf6 d3 O-O Nc3 d6 Qe2')).earlyQueen).toBe(false);
  });

  it('gives the Dance of the Knights, and the legendary tier only for the exact game', () => {
    const dance = FAMOUS_GAMES.find((x) => x.id === 'dance-of-the-knights')!;
    expect(DANCE_MOVES).toEqual(dance.moves);
    const exact = replayGame({ ...g(''), moves: DANCE_MOVES, result: 'draw' });
    expect(hasBadge(exact.badges, 20)).toBe(true);
    expect(exact.badges & LEGENDARY_DANCE_BIT).not.toBe(0);
    expect(exact.knightHome).toBe(2); // Ng1 and Nb1 as White
    expect(replayGame({ ...g(''), moves: DANCE_MOVES, color: 'black' }).knightHome).toBe(2); // Ng8, Nb8
    const plain = replayGame(g('Nf3 Nf6 Nc3 Nc6 Ne5 Ne4 Nxe4 Nxe5'));
    expect(hasBadge(plain.badges, 20)).toBe(true);
    expect(plain.badges & LEGENDARY_DANCE_BIT).toBe(0);
    expect(hasBadge(replayGame(g('Nf3 Nf6 Nc3 e6')).badges, 20)).toBe(false);
  });
});

describe('mates', () => {
  it('Scholar mate (Qxf7# in 4) and not for black fool\'s mate', () => {
    const r = replayGame(g('e4 e5 Bc4 Nc6 Qh5 Nf6 Qxf7'));
    expect(hasBadge(r.badges, 9)).toBe(true);
    expect(hasBadge(r.badges, 10)).toBe(true); // 4 moves vs an equal rating
    expect(replayGame(g('e4 e5 Bc4 Nc6 Qh5 Nf6 Qxf7', { opponent: { rating: 1400 } })).badges & (1 << 9)).toBe(0);
    expect(hasBadge(replayGame(g('f3 e5 g4 Qh4', black)).badges, 9)).toBe(false);
    // Mate on move 9 against a higher rated player.
    expect(hasBadge(replayGame(g('e4 e5 Bc4 Nc6 Qh5 Nf6 Qxf7'), undefined).badges, 10)).toBe(true);
  });

  it('smothered mate (knight mate, king boxed in by its own pieces)', () => {
    const r = replayGame(g('Nf7'), '6rk/6pp/8/6N1/8/8/8/K7 w - - 0 1');
    expect(r.mateBy).toBe('N');
    expect(r.smotheredMate).toBe(true);
    expect(hasBadge(r.badges, 7)).toBe(true);
    // Knight mate with an escape square is not smothered.
    const open = replayGame(g('Nc7'), '3k4/8/8/1N6/8/8/8/K7 w - - 0 1');
    expect(open.mateBy).toBeNull();
    const knightMate = replayGame(g('Nf7'), '7k/6p1/8/6N1/8/8/8/K7 w - - 0 1');
    expect(knightMate.smotheredMate).toBe(false);
  });

  it('back-rank mate with a rook', () => {
    const r = replayGame(g('Ra8'), '6k1/5ppp/8/8/8/8/8/R3K3 w - - 0 1');
    expect(r.mateBy).toBe('R');
    expect(r.backRankMate).toBe(true);
    expect(hasBadge(r.badges, 8)).toBe(true);
    // Qxf7# is a queen mate but not on the back rank.
    expect(replayGame(g('e4 e5 Bc4 Nc6 Qh5 Nf6 Qxf7')).backRankMate).toBe(false);
  });

  it('pawn mate', () => {
    const r = replayGame(g('e7'), '2bkn3/2pp4/4P3/8/1B6/8/8/K7 w - - 0 1');
    expect(r.mateBy).toBe('P');
    expect(hasBadge(r.badges, 6)).toBe(true);
    expect(hasBadge(replayGame(g('e4 e5 Bc4 Nc6 Qh5 Nf6 Qxf7')).badges, 6)).toBe(false);
  });
});

describe('material, queens and stalemate', () => {
  it('a hung queen counts, a queen trade does not', () => {
    const hung = replayGame(g('e4 e5 Qh5 Nc6 Qxe5+ Nxe5 d4 Nc6'));
    expect(hung.queenHungPly).toBe(5);
    expect(hung.materialTrack[5]).toBe(-8);
    expect(hasBadge(hung.badges, 13)).toBe(true);
    expect(hasBadge(replayGame(g('e4 e5 Qh5 Nc6 Qxe5+ Nxe5 d4 Nc6', { result: 'loss' })).badges, 13)).toBe(false);
    const fen = '6k1/8/8/3q4/3Q4/8/8/3R2K1 b - - 0 1'; // Black to move
    const trade = replayGame(g('Qxd4 Rxd4'), fen);
    expect(trade.queenHungPly).toBeNull();
    expect(Array.from(trade.materialTrack)).toEqual([-4, 5]);
    const hung2 = replayGame(g('Qxd4 Kg2 Kg7'), fen);
    expect(hung2.queenHungPly).toBe(0);
    // A queen swapped for a rook is not hung (drop under 7).
    const fen3 = '3r2k1/8/8/8/3Q4/8/8/3R2K1 b - - 0 1';
    expect(replayGame(g('Rxd4 Rxd4'), fen3).queenHungPly).toBeNull();
  });

  it('stalemating a won position (+9) and being stalemated (Swindler)', () => {
    const won = replayGame(g('Qb6', { result: 'draw' }), 'k7/2K5/8/2Q5/8/8/8/8 w - - 0 1');
    expect(won.stalemateByUser).toBe(true);
    expect(won.materialTrack[0]).toBe(9);
    expect(won.stalemateAgainstUser).toBe(false);
    const swindle = replayGame(g('Qf7', { ...black, result: 'draw' }), '7k/8/5QK1/8/8/8/8/8 w - - 0 1');
    expect(swindle.stalemateAgainstUser).toBe(true);
    expect(swindle.stalemateByUser).toBe(false);
    expect(swindle.materialTrack[0]).toBe(-9);
    expect(hasBadge(swindle.badges, 16)).toBe(true);
    const notSwindle = replayGame(g('Qf7', { ...black, result: 'loss' }), '7k/8/5QK1/8/8/8/8/8 w - - 0 1');
    expect(hasBadge(notSwindle.badges, 16)).toBe(false);
  });

  it('sacrifices need the material to stay down for 2 plies; rook sacrifices are counted', () => {
    const r = replayGame(g('Ra8 Rxa8 Kd2'), '7r/1k6/8/8/8/8/8/R3K3 w - - 0 1');
    expect(r.sacrificePlies).toEqual([0]);
    expect(r.rookSacrifices).toBe(1);
    expect(hasBadge(r.badges, 14)).toBe(true);
    expect(hasBadge(replayGame(g('Ra8 Rxa8 Kd2', { result: 'loss' }), '7r/1k6/8/8/8/8/8/R3K3 w - - 0 1').badges, 14)).toBe(false);
    // Recaptured at once: not a sacrifice.
    expect(replayGame(g('e4 d5 exd5 Qxd5 Nc3 Qa5')).sacrificePlies).toEqual([]);
    const bishop = replayGame(g('e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5 Nxf7 Kxf7 Qf3+ Ke6'));
    expect(bishop.sacrificePlies).toContain(10); // Nxf7 gives a knight for a pawn and stays down
  });

  it('Comeback Kid needs a sustained 5-point deficit and a win', () => {
    const fen = '4k3/pppppppp/8/8/8/8/8/4K3 w - - 0 1';
    const r = replayGame(g('Ke2 a6 Ke3 a5'), fen);
    expect(r.sustainedMin).toBe(-8);
    expect(hasBadge(r.badges, 15)).toBe(true);
    expect(hasBadge(replayGame(g('Ke2 a6 Ke3 a5', { result: 'loss' }), fen).badges, 15)).toBe(false);
    // A one-ply swing (queen trade in progress) is not a deficit.
    expect(replayGame(g('d4 d5 Qd3 Qd6 Qxd5 Qxd5')).sustainedMin).toBeGreaterThan(-5);
  });
});

describe('king walk, forks, Il Vaticano', () => {
  it('king walk to rank 5 with queens on', () => {
    const on = replayGame(g('Kd5'), 'k7/8/8/8/4K3/8/8/q2Q4 w - - 0 1');
    expect(on.kingMaxRank).toBe(5);
    expect(on.kingWalkQueensOn).toBe(true);
    expect(hasBadge(on.badges, 17)).toBe(true);
    const off = replayGame(g('Kd5'), 'k7/8/8/8/4K3/8/8/3Q4 w - - 0 1');
    expect(off.kingMaxRank).toBe(5);
    expect(off.kingWalkQueensOn).toBe(false);
    expect(replayGame(g('e4 e5 Ke2')).kingMaxRank).toBe(2);
    // Black counts ranks from its own side: ...Ke7 is rank 2.
    expect(replayGame(g('e4 e5 Nf3 Ke7', black)).kingMaxRank).toBe(2);
  });

  it('counts knight forks of K, Q or R (two of them)', () => {
    const fork = replayGame(g('Nc7+'), 'r3k3/8/8/1N6/8/8/8/4K3 w - - 0 1');
    expect(fork.knightForks).toBe(1);
    expect(replayGame(g('Nd6+'), 'r3k3/8/8/1N6/8/8/8/4K3 w - - 0 1').knightForks).toBe(0);
  });

  it('Il Vaticano: two bishops with two enemy pawns between them', () => {
    const r = replayGame(g('Ke2'), '4k3/8/8/8/2BppB2/8/8/4K3 w - - 0 1');
    expect(r.vaticano).toBe(true);
    expect(hasBadge(r.badges, 19)).toBe(true);
    expect(replayGame(g('Ke2'), '4k3/8/8/8/2BppB2/8/8/4K3 w - - 0 1', ).badges).toBeGreaterThan(0);
    // One enemy pawn only: no.
    expect(replayGame(g('Ke2'), '4k3/8/8/8/2B1pB2/8/8/4K3 w - - 0 1').vaticano).toBe(false);
    // Bishops of the wrong colour between: no.
    expect(replayGame(g('Ke2'), '4k3/8/8/8/2BPpB2/8/8/4K3 w - - 0 1').vaticano).toBe(false);
  });
});

describe('length, clock and rating badges', () => {
  const shuffle = (plies: number) => Array.from({ length: plies }, (_, i) => ['Nf3', 'Nf6', 'Ng1', 'Ng8'][i % 4]).join(' ');
  it('Castle Never and Iron Will', () => {
    const long = replayGame(g(shuffle(80)));
    expect(hasBadge(long.badges, 18)).toBe(true);
    expect(hasBadge(long.badges, 22)).toBe(false);
    expect(hasBadge(replayGame(g(shuffle(76))).badges, 18)).toBe(false);
    expect(hasBadge(replayGame(g(shuffle(80), { result: 'loss' })).badges, 18)).toBe(false);
    expect(hasBadge(replayGame(g(shuffle(200))).badges, 22)).toBe(true);
    expect(hasBadge(replayGame(g(shuffle(198))).badges, 22)).toBe(false);
  });

  it('One-Second Wonder and Giant-Slayer', () => {
    expect(hasBadge(replayGame(g('e4 e5', { userFinalClockSec: 0.9 })).badges, 21)).toBe(true);
    expect(hasBadge(replayGame(g('e4 e5', { userFinalClockSec: 1.4 })).badges, 21)).toBe(false);
    expect(hasBadge(replayGame(g('e4 e5', { userFinalClockSec: 0.5, result: 'loss' })).badges, 21)).toBe(false);
    expect(hasBadge(replayGame(g('e4 e5', { opponent: { rating: 1800 } })).badges, 23)).toBe(true);
    expect(hasBadge(replayGame(g('e4 e5', { opponent: { rating: 1799 } })).badges, 23)).toBe(false);
    expect(hasBadge(replayGame(g('e4 e5', { opponent: { rating: 2200, isComputer: true } })).badges, 23)).toBe(false);
  });
});
