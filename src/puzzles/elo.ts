/** Puzzle rating maths: Elo with K = 48, and the rule that sets the next puzzle's difficulty. */

export const K_FACTOR = 48;
export const START_RATING = 1200;
/** Picks stay within this many points of the target rating. */
export const PICK_RANGE = 150;
export const STEP = 100;

const clampRating = (n: number) => Math.min(3000, Math.max(400, n));

/** Chance (0-1) that a player at `rating` solves a puzzle rated `puzzleRating`. */
export function expectedScore(rating: number, puzzleRating: number): number {
  return 1 / (1 + 10 ** ((puzzleRating - rating) / 400));
}

/** New player rating after one puzzle. Integer, kept between 400 and 3000. */
export function updateRating(rating: number, puzzleRating: number, solved: boolean): number {
  const score = solved ? 1 : 0;
  return clampRating(Math.round(rating + K_FACTOR * (score - expectedScore(rating, puzzleRating))));
}

/**
 * The rating the next puzzle should be close to: the player's rating, +100 while they have two or
 * more solves in a row, -100 right after a miss.
 */
export function targetRating(rating: number, streak: number, lastMissed: boolean): number {
  if (lastMissed) return clampRating(rating - STEP);
  if (streak >= 2) return clampRating(rating + STEP);
  return clampRating(rating);
}
