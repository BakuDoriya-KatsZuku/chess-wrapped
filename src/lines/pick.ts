import type { CardId, Stats, Tone } from '../stats/types';
import { POOL, type Line } from './pool';
import type { MemeSource } from '../story/Meme';

export interface PickedLine {
  text: string;
  source: MemeSource | null;
}

const TONES_FOR: Record<Tone, Tone[]> = {
  mild: ['mild'],
  spicy: ['mild', 'spicy'],
  unhinged: ['mild', 'spicy', 'unhinged'],
};
/** Lines in the selected tone get this bonus, so Spicy prefers spicy and Unhinged prefers unhinged. */
const PREFERRED_BONUS = 0.2;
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
  tone: Tone;
  pool?: Line[];
}

/**
 * Picks one line per card, in story order. One memeRef appears at most once per story.
 * Seed = hash(sorted account keys + year + card + tone): friends with the same stats get different
 * lines, and the same accounts always get the same Wrapped.
 */
export function pickLines(stats: Stats, cards: CardId[], { tone, pool = POOL }: PickOptions): Partial<Record<CardId, PickedLine | null>> {
  const allowed = TONES_FOR[tone];
  const used = new Set<string>();
  const accountKey = stats.accounts.map((a) => `${a.platform}:${a.username.toLowerCase()}`).sort().join('|');
  const out: Partial<Record<CardId, PickedLine | null>> = {};

  for (const card of cards) {
    const candidates = pool
      .filter((l) => l.card === card && allowed.includes(l.tone))
      .filter((l) => !(l.namesOpponent && l.tone === 'unhinged'))
      .filter((l) => !l.memeRef || !used.has(l.memeRef))
      .filter((l) => safe(l.when ? () => l.when!(stats) : undefined, true) as boolean)
      .map((l) => ({
        line: l,
        score: (safe(l.strength ? () => l.strength!(stats) : undefined, 0) as number) + l.priority + (l.tone === tone ? PREFERRED_BONUS : 0),
      }));
    if (candidates.length === 0) {
      out[card] = null;
      continue;
    }
    const best = Math.max(...candidates.map((c) => c.score));
    const band = candidates.filter((c) => c.score >= best - BAND).sort((a, b) => a.line.id.localeCompare(b.line.id));
    const seed = hash(`${accountKey}#${stats.year}#${card}#${tone}`);
    // Try the seeded pick first, then the rest of the band, then every other candidate by score.
    const rest = candidates.filter((c) => !band.includes(c)).sort((a, b) => b.score - a.score);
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
      if (text) {
        if (line.memeRef) used.add(line.memeRef);
        picked = { text, source: line.source ?? null };
        break;
      }
    }
    out[card] = picked;
  }
  return out;
}
