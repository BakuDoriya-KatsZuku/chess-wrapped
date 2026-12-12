import { Chess, type Color, type Move, type PieceSymbol, type Square } from 'chess.js';
import type { Puzzle } from './pack';

/** Square of the king that is in check in this position, or null. */
export function checkSquare(chess: Chess): Square | null {
  if (!chess.inCheck()) return null;
  for (const [r, row] of chess.board().entries()) {
    for (const [c, sq] of row.entries()) {
      if (sq && sq.type === 'k' && sq.color === chess.turn()) return `${'abcdefgh'[c]}${8 - r}` as Square;
    }
  }
  return null;
}

const uciOf = (m: Move) => `${m.from}${m.to}${m.promotion ?? ''}`;

export type MoveResult =
  /** Not a legal move; nothing changed. */
  | { kind: 'illegal' }
  /** Legal but not the solution. The attempt is over and counts as a miss. */
  | { kind: 'wrong'; played: Move; expected: string }
  /** The right move. `reply` is the opponent's answer, null when the puzzle is solved on this move. */
  | { kind: 'correct'; played: Move; reply: Move | null; solved: boolean };

/**
 * One attempt at a puzzle. The Lichess format: moves[0] is the opponent's move (played for the
 * player), then the player and the opponent alternate. Only the solution line is accepted, plus
 * any move that gives checkmate (Lichess accepts alternative mates too).
 */
export class PuzzleRun {
  readonly chess: Chess;
  /** The side the player moves for. */
  readonly player: Color;
  private index = 1;
  /** The opponent's first move, once start() has played it. */
  opening: Move | null = null;
  /** Piece the first solution move uses, for the result tiles. Set by start(). */
  keyPiece: PieceSymbol = 'p';

  readonly puzzle: Puzzle;

  constructor(puzzle: Puzzle) {
    this.puzzle = puzzle;
    this.chess = new Chess(puzzle.fen);
    this.player = this.chess.turn() === 'w' ? 'b' : 'w';
  }

  /** Plays the opponent's first move. Call once, before the player moves. */
  start(): Move {
    const first = this.apply(this.puzzle.moves[0]);
    this.opening = first;
    this.keyPiece = this.chess.get(this.hintSquare)?.type ?? 'p';
    return first;
  }

  get fen(): string {
    return this.chess.fen();
  }

  /** The next solution move for the player, in UCI. */
  get expected(): string {
    return this.puzzle.moves[this.index];
  }

  /** Square the hint points at. */
  get hintSquare(): Square {
    return this.expected.slice(0, 2) as Square;
  }

  /** True when this move would need a promotion piece. */
  needsPromotion(from: string, to: string): boolean {
    return this.chess
      .moves({ verbose: true })
      .some((m) => m.from === from && m.to === to && m.promotion !== undefined);
  }

  /** Legal destination squares for a piece, as [square, isCapture]. */
  targets(from: string): Array<[Square, boolean]> {
    const seen = new Map<Square, boolean>();
    for (const m of this.chess.moves({ verbose: true, square: from as Square })) seen.set(m.to, m.isCapture() || m.isEnPassant());
    return [...seen];
  }

  /** The player's piece letter at a square, or null when it is not theirs. */
  ownPiece(square: string): PieceSymbol | null {
    const p = this.chess.get(square as Square);
    return p && p.color === this.player ? p.type : null;
  }

  move(from: string, to: string, promotion?: PieceSymbol): MoveResult {
    const legal = this.chess
      .moves({ verbose: true })
      .find((m) => m.from === from && m.to === to && (m.promotion ?? undefined) === promotion);
    if (!legal) return { kind: 'illegal' };
    const expected = this.expected;
    const isSolution = uciOf(legal) === expected;
    const played = this.chess.move({ from, to, promotion });
    const mates = this.chess.isCheckmate();
    if (!isSolution && !mates) {
      this.chess.undo();
      return { kind: 'wrong', played, expected };
    }
    this.index++;
    if (mates || this.index >= this.puzzle.moves.length) return { kind: 'correct', played, reply: null, solved: true };
    const reply = this.apply(this.puzzle.moves[this.index]);
    this.index++;
    return { kind: 'correct', played, reply, solved: this.index >= this.puzzle.moves.length };
  }

  /** After a miss: plays the move the player should have found, so it can be shown. */
  revealSolution(): Move {
    return this.apply(this.expected);
  }

  private apply(uci: string): Move {
    return this.chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
  }
}
