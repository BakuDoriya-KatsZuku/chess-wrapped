import type { Puzzle } from './pack';

/** Meme bank moments that can fire inside a puzzle. Text is the bank's wording. */
export interface PuzzleMeme {
  /** Meme bank id. */
  ref: string;
  line: string;
}

/**
 * The meme for a puzzle, if any (shown once the puzzle is over):
 * en passant -> "Holy hell" (C1), underpromotion -> Knook (C3), rook sacrifice -> B10.
 */
export function puzzleMeme(puzzle: Puzzle): PuzzleMeme | null {
  if (puzzle.themes.includes('enPassant')) return { ref: 'C1', line: 'En passant. Holy hell.' };
  if (puzzle.themes.includes('underPromotion')) return { ref: 'C3', line: 'Underpromotion. The Knook is proud.' };
  if (puzzle.themes.includes('rookSacrifice')) return { ref: 'B10', line: 'SACRIFICE THE ROOOOOK.' };
  return null;
}
