import type { PieceSymbol } from 'chess.js';
import type { PuzzleSessionStats } from '../stats/types';
import { START_RATING, targetRating, updateRating } from './elo';
import type { Puzzle } from './pack';

export interface PuzzleResult {
  id: string;
  solved: boolean;
  /** Piece of the first solution move, for the result tiles on card C3. */
  piece: PieceSymbol;
  /** Puzzle rating. */
  rating: number;
}

/** What the player did during this loading screen. */
export interface Session {
  /** Where the player's puzzle rating started. */
  start: number;
  rating: number;
  best: number | null;
  streak: number;
  lastMissed: boolean;
  log: PuzzleResult[];
}

export const startSession = (rating: number = START_RATING): Session => ({
  start: rating,
  rating,
  best: null,
  streak: 0,
  lastMissed: false,
  log: [],
});

/** Records a finished puzzle (solved or missed). Skipped puzzles are not recorded. */
export function recordResult(s: Session, puzzle: Puzzle, solved: boolean, piece: PieceSymbol): Session {
  const rating = updateRating(s.rating, puzzle.rating, solved);
  return {
    ...s,
    rating,
    best: Math.max(s.best ?? rating, rating),
    streak: solved ? s.streak + 1 : 0,
    lastMissed: !solved,
    log: [...s.log, { id: puzzle.id, solved, piece, rating: puzzle.rating }],
  };
}

/** The rating the next puzzle should be near. */
export const nextTarget = (s: Session): number => targetRating(s.rating, s.streak, s.lastMissed);

export const solvedCount = (s: Session): number => s.log.filter((r) => r.solved).length;

/** Card C3 data, or null when the player did not finish any puzzle. */
export function sessionStats(s: Session): PuzzleSessionStats | null {
  if (s.log.length === 0) return null;
  return {
    solved: solvedCount(s),
    tried: s.log.length,
    rating: s.rating,
    bestRating: s.best,
    log: s.log.map(({ id, solved, piece }) => ({ id, solved, piece })),
  };
}
