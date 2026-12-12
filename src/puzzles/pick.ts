import { PICK_RANGE } from './elo';
import type { Puzzle } from './pack';

/** Small deterministic generator: the same seed always gives the same sequence. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Picks a puzzle rated within +/-150 of `target` that is not in `seen`. If the window is empty
 * it widens by 50 points at a time. Returns null only when every puzzle has been seen.
 * `pack` must be sorted by rating (the build script does that).
 */
export function pickPuzzle(pack: Puzzle[], target: number, seen: ReadonlySet<string>, rnd: () => number): Puzzle | null {
  for (let range = PICK_RANGE; range <= 3000; range += 50) {
    const pool = pack.filter((p) => Math.abs(p.rating - target) <= range && !seen.has(p.id));
    if (pool.length > 0) return pool[Math.floor(rnd() * pool.length)];
  }
  return null;
}
