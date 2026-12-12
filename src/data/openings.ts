import data from './openings.json';

const LINES = data.lines as [string, string][];
const MAX_PLIES = 20;

/**
 * Family name of a Lichess opening name, e.g. "Sicilian Defense: Najdorf" -> "Sicilian Defense".
 * A few dataset families carry a suffix ("London System, with Bd3"); the part before the comma is kept.
 */
export function familyFromName(name: string | undefined | null): string | null {
  if (!name) return null;
  const family = name.split(':')[0].split(',')[0].trim();
  return family || null;
}

/**
 * Finds the opening family by the longest dataset line that is a prefix of the game moves.
 * Moves are SAN without check marks. Used for Chess.com games, so names match Lichess.
 */
export function familyFromMoves(moves: string[]): string | null {
  if (moves.length === 0) return null;
  const key = moves.slice(0, MAX_PLIES).join(' ');
  for (const [line, family] of LINES) {
    if (key === line || key.startsWith(line + ' ')) return familyFromName(family);
  }
  return null;
}
