import type { CardId, Stats, Tone } from '../stats/types';
import { POOL, type Line } from './pool';
import type { MemeSource } from '../story/Meme';

export interface PickedLine {
  text: string;
  source: MemeSource | null;
}

/** Lines whose trigger strength is within this of the best line compete; the seed chooses among them. */
const BAND = 0.1;

/** FNV-1a 32-bit hash. */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function safe(fn: (() => boolean | number) | undefined, fallback: boolean | number) {
  if (!fn) return fallback;
  try {
    return fn();
  } catch {
    return typeof fallback === 'boolean' ? false : 0;
  }
}

export interface PickOptions {
  /** Ignored: the app plays one tone (Unhinged). Kept so call sites do not change. */
  tone?: Tone;
  pool?: Line[];
}

/**
 * Picks one line per card, in story order. Deterministic: the same accounts and year always give the same lines
 * (no randomness, no clock, no replay rotation). One memeRef appears at most once per story.
 *
 * For each card: keep the lines whose trigger fires (lines without `when` are always-true fallbacks), take the top band by
 * trigger strength (strength + priority), and let a hash of the sorted account keys + year + card choose inside the band.
 * Friends with different accounts get different lines for the same stats; the order the accounts were typed in does not matter.
 */
export function pickLines(stats: Stats, cards: CardId[], { pool = POOL }: PickOptions = {}): Partial<Record<CardId, PickedLine | null>> {
  const used = new Set<string>();
  const accountKey = stats.accounts.map((a) => `${a.platform}:${a.username.toLowerCase()}`).sort().join('|');
  const out: Partial<Record<CardId, PickedLine | null>> = {};

  for (const card of cards) {
    const candidates = pool
      .filter((l) => l.card === card)
      .filter((l) => !used.has(l.memeRef))
      .filter((l) => safe(l.when ? () => l.when!(stats) : undefined, true) as boolean)
      .map((l) => ({
        line: l,
        score: (safe(l.strength ? () => l.strength!(stats) : undefined, 0) as number) + l.priority,
      }))
      .sort((a, b) => b.score - a.score || a.line.id.localeCompare(b.line.id));
    if (candidates.length === 0) {
      out[card] = null;
      continue;
    }
    const best = candidates[0].score;
    const band = candidates.filter((c) => c.score >= best - BAND).sort((a, b) => a.line.id.localeCompare(b.line.id));
    const seed = hash(`${accountKey}#${stats.year}#${card}`);
    // Try the seeded pick first, then the rest of the band, then every other candidate by score.
    const rest = candidates.filter((c) => !band.includes(c));
    const start = seed % band.length;
    const order = [...band.slice(start), ...band.slice(0, start), ...rest];
    let picked: PickedLine | null = null;
    for (const { line } of order) {
      let text: string | null = null;
      try {
        text = line.text(stats);
      } catch {
        text = null;
      }
      if (text && !/undefined|NaN|\[object/.test(text)) {
        used.add(line.memeRef);
        picked = { text, source: line.source };
        break;
      }
    }
    out[card] = picked;
  }
  return out;
}
