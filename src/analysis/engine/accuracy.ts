/**
 * Lichess accuracy formulas (lichess.org/page/accuracy), spec v2 section 6.
 * Eval convention everywhere in the engine stage: centipawns, mate as +/-(10000 - n), so a
 * mate in 3 for White is +9997. Values at or beyond MATE_CP_THRESHOLD count as mate.
 */
export const MATE_CP = 10000;
export const MATE_CP_THRESHOLD = 9000;

export function mateToCp(mateIn: number): number {
  // mateIn > 0: side to move mates in N; < 0: side to move is mated in N; 0: already mated.
  if (mateIn === 0) return -MATE_CP;
  return mateIn > 0 ? MATE_CP - mateIn : -(MATE_CP + mateIn);
}

export const isMateCp = (cp: number): boolean => Math.abs(cp) >= MATE_CP_THRESHOLD;

/** Win percentage (0-100) for the side the eval is from. Centipawns are clamped to +/-1000, mate is 0 or 100. */
export function winPct(cp: number): number {
  if (isMateCp(cp)) return cp > 0 ? 100 : 0;
  const c = Math.max(-1000, Math.min(1000, cp));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * c)) - 1);
}

/** Accuracy (0-100) of one move from the mover's win % before and after it. */
export function moveAccuracy(winBefore: number, winAfter: number): number {
  const raw = 103.1668 * Math.exp(-0.04354 * (winBefore - winAfter)) - 3.1669;
  return Math.max(0, Math.min(100, raw));
}

/** Mean of the move accuracies, one decimal. Null when there are no moves. */
export function gameAccuracy(moveAccuracies: number[]): number | null {
  if (moveAccuracies.length === 0) return null;
  const mean = moveAccuracies.reduce((a, b) => a + b, 0) / moveAccuracies.length;
  return Math.round(mean * 10) / 10;
}
