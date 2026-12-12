import { Chess } from 'chess.js';

/** Small chess.js helpers for the board cards (13, 14). All of them are safe on bad input. */

export interface FenInfo {
  /** Side to move. */
  turn: 'white' | 'black';
  /** Full-move number from the FEN (1 when missing). */
  moveNo: number;
}

export function fenInfo(fen: string): FenInfo {
  const parts = fen.split(' ');
  const n = Number(parts[5]);
  return { turn: parts[1] === 'b' ? 'black' : 'white', moveNo: Number.isFinite(n) && n > 0 ? n : 1 };
}

/** "21.Rxf7" for White, "21...Rxf7" for Black. */
export const moveLabel = (info: FenInfo, san: string) => `${info.moveNo}${info.turn === 'white' ? '.' : '...'}${san}`;

export interface ResolvedMove { from: string; to: string; san: string }

/** The squares of a SAN move in a position, or null when the move is not legal there. */
export function resolveSan(fen: string, san: string): ResolvedMove | null {
  try {
    const m = new Chess(fen).move(san);
    return { from: m.from, to: m.to, san: m.san };
  } catch {
    return null;
  }
}

/** The squares of a UCI move ("e5c5", "e7e8q"), or null for bad text. */
export function parseUci(uci: string): { from: string; to: string; promotion?: string } | null {
  const m = /^([a-h][1-8])([a-h][1-8])([qrbn])?$/.exec(uci);
  return m ? { from: m[1], to: m[2], promotion: m[3] } : null;
}

/** Legal destinations of the piece on `from` for the side to move. */
export function legalTargets(fen: string, from: string): string[] {
  try {
    return new Chess(fen).moves({ square: from as never, verbose: true }).map((m) => m.to);
  } catch {
    return [];
  }
}

/** True when `sq` holds a piece of the side to move. */
export function ownsSquare(fen: string, sq: string): boolean {
  try {
    const p = new Chess(fen).get(sq as never);
    return p != null && (p.color === 'w') === (fenInfo(fen).turn === 'white');
  } catch {
    return false;
  }
}

export interface PlayResult { uci: string; san: string; fenAfter: string; from: string; to: string }

/** Plays from -> to (queen promotion). Null when the move is illegal. */
export function play(fen: string, from: string, to: string): PlayResult | null {
  try {
    const g = new Chess(fen);
    const m = g.move({ from, to, promotion: 'q' });
    return { uci: `${m.from}${m.to}${m.promotion ?? ''}`, san: m.san, fenAfter: g.fen(), from: m.from, to: m.to };
  } catch {
    return null;
  }
}

/** True when `uci` matches one of the accepted moves (a missing promotion piece means a queen). */
export function accepts(accepted: string[], uci: string): boolean {
  const norm = (u: string) => (u.length === 4 ? `${u}q` : u).toLowerCase();
  return accepted.some((a) => norm(a) === norm(uci));
}

export const PIECE_NAME: Record<string, string> = { k: 'king', q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn' };

/** Name of the piece on a square of the placement, e.g. "rook". */
export function pieceAt(fen: string, sq: string): string | null {
  try {
    const p = new Chess(fen).get(sq as never);
    return p ? PIECE_NAME[p.type] : null;
  } catch {
    return null;
  }
}
