import { Chess } from 'chess.js';

/** Famous games and one of Viram's own, as SAN move lists. Positions are replayed with chess.js (no stored FENs to drift). */
export interface BoardGame {
  /** SAN moves from the start position, white first. */
  moves: string[];
  /** Plies played in the first position shown. */
  start: number;
  /** Plies played in the last position the reveal can step to (equal to `start` for a still picture). */
  end: number;
}

const split = (s: string) => s.split(/\s+/).filter(Boolean);

/** Morphy vs the Duke of Brunswick and Count Isouard, Paris, 1858. Starts before 16.Qb8+. */
export const OPERA_GAME: BoardGame = {
  moves: split(
    'e4 e5 Nf3 d6 d4 Bg4 dxe5 Bxf3 Qxf3 dxe5 Bc4 Nf6 Qb3 Qe7 Nc3 c6 Bg5 b5 Nxb5 cxb5 Bxb5+ Nbd7 O-O-O Rd8 Rxd7 Rxd7 Rd1 Qe6 Bxd7+ Nxd7 Qb8+ Nxb8 Rd8#',
  ),
  start: 30,
  end: 33,
};

/** Anderssen vs Kieseritzky, London, 1851 (the Immortal Game). Starts before 22.Qf6+. */
export const IMMORTAL_GAME: BoardGame = {
  moves: split(
    'e4 e5 f4 exf4 Bc4 Qh4+ Kf1 b5 Bxb5 Nf6 Nf3 Qh6 d3 Nh5 Nh4 Qg5 Nf5 c6 g4 Nf6 Rg1 cxb5 h4 Qg6 h5 Qg5 Qf3 Ng8 Bxf4 Qf6 Nc3 Bc5 Nd5 Qxb2 Bd6 Bxg1 e5 Qxa1+ Ke2 Na6 Nxg7+ Kd8 Qf6+ Nxf6 Be7#',
  ),
  start: 42,
  end: 45,
};

/** Byrne vs Fischer, New York, 1956 (the Game of the Century). Starts after 36...Ng3+. */
export const CENTURY_GAME: BoardGame = {
  moves: split(
    'Nf3 Nf6 c4 g6 Nc3 Bg7 d4 O-O Bf4 d5 Qb3 dxc4 Qxc4 c6 e4 Nbd7 Rd1 Nb6 Qc5 Bg4 Bg5 Na4 Qa3 Nxc3 bxc3 Nxe4 Bxe7 Qb6 Bc4 Nxc3 Bc5 Rfe8+ Kf1 Be6 Bxb6 Bxc4+ Kg1 Ne2+ Kf1 Nxd4+ Kg1 Ne2+ Kf1 Nc3+ Kg1 axb6 Qb4 Ra4 Qxb6 Nxd1 h3 Rxa2 Kh2 Nxf2 Re1 Rxe1 Qd8+ Bf8 Nxe1 Bd5 Nf3 Ne4 Qb8 b5 h4 h5 Ne5 Kg7 Kg1 Bc5+ Kf1 Ng3+ Ke1 Bb4+ Kd1 Bb3+ Kc1 Ne2+ Kb1 Nc3+ Kc1 Rc2#',
  ),
  start: 72,
  end: 82,
};

/** The Lasker Trap in the Albin Countergambit: the knight underpromotion. */
export const LASKER_TRAP: BoardGame = {
  moves: split('d4 d5 c4 e5 dxe5 d4 e3 Bb4+ Bd2 dxe3 Bxb4 exf2+ Ke2 fxg1=N+'),
  start: 12,
  end: 14,
};

/** The Double Bongcloud: 1.e4 e5 2.Ke2 Ke7. */
export const BONGCLOUD: BoardGame = { moves: split('e4 e5 Ke2 Ke7'), start: 4, end: 4 };

/**
 * One of Viram's own bullet games (Lichess, UzuHa_SasuTo, Black, 1+0, 1 December 2026).
 * Starts after 24.Rg1 (47 plies); Black plays 24...Qxh2+!!, a queen sacrifice that mates in two.
 */
export const BRILLIANCY_GAME: BoardGame & { url: string; sanLine: string } = {
  moves: split(
    'e3 e5 Ne2 d5 f3 Nf6 g3 Nc6 Bg2 Bf5 O-O Bc5 d3 e4 d4 Bd6 f4 Qd7 b3 Bg4 Bb2 O-O-O Qd2 Bh3 c4 Ne7 Rc1 c6 c5 Bc7 b4 a6 a4 Bxg2 Kxg2 h5 b5 h4 bxa6 bxa6 Nbc3 hxg3 Nxg3 Qh3+ Kh1 Ng4 Rg1 Qxh2+ Qxh2 Rxh2#',
  ),
  start: 47,
  end: 50,
  url: 'https://lichess.org/Vv98P4tp/black#47',
  sanLine: '24...Qxh2+! 25.Qxh2 Rxh2#',
};

export interface BoardView {
  /** Piece placement (first FEN field is enough for the board). */
  fen: string;
  lastMove: [string, string] | null;
  check: string | null;
  /** SAN of the move that led here (null at the start position). */
  san: string | null;
  /** Full move label like "47...Qxh2+" (null at the start position). */
  label: string | null;
  mate: boolean;
}

/** Position after `plies` half-moves of the game. Never throws: a bad move list stops at the last good ply. */
export function viewAt(game: Pick<BoardGame, 'moves'>, plies: number): BoardView {
  const chess = new Chess();
  let last: { from: string; to: string; san: string } | null = null;
  let played = 0;
  const target = Math.max(0, Math.min(plies, game.moves.length));
  try {
    for (; played < target; played++) {
      const m = chess.move(game.moves[played]);
      last = { from: m.from, to: m.to, san: m.san };
    }
  } catch {
    /* keep what was played */
  }
  let check: string | null = null;
  if (chess.inCheck()) {
    const turn = chess.turn();
    for (const row of chess.board()) for (const p of row) if (p && p.type === 'k' && p.color === turn) check = p.square;
  }
  const move = Math.ceil(played / 2);
  return {
    fen: chess.fen(),
    lastMove: last ? [last.from, last.to] : null,
    check,
    san: last?.san ?? null,
    label: last ? `${move}${played % 2 === 1 ? '.' : '...'}${last.san}` : null,
    mate: chess.isCheckmate(),
  };
}
