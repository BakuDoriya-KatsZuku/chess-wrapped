import type { PieceLetter } from '../analysis/types';

/** "Italian Game" -> "Italian", "Sicilian Defense" -> "Sicilian". Other names stay whole. */
export const shortOpening = (family: string) => family.replace(/ (Game|Defen[sc]e|Opening)$/, '');

const PIECE: Record<string, { name: string; glyph: string }> = {
  K: { name: 'King', glyph: '♚' }, Q: { name: 'Queen', glyph: '♛' }, R: { name: 'Rook', glyph: '♜' },
  B: { name: 'Bishop', glyph: '♝' }, N: { name: 'Knight', glyph: '♞' },
};

/** The most-moved piece that is not a pawn, from the card 10 shares (null without them). */
export function topPiece(shares: Record<PieceLetter | 'castle', number> | undefined): { name: string; glyph: string } | null {
  if (!shares) return null;
  let best: string | null = null;
  for (const p of ['N', 'B', 'R', 'Q', 'K']) if (shares[p as PieceLetter] > (best ? shares[best as PieceLetter] : 0)) best = p;
  return best ? PIECE[best] : null;
}
