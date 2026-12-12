import type { CardId, Stats, Tone } from '../stats/types';
import { POOL, type Line } from './pool';

const TONES_FOR: Record<Tone, Tone[]> = {
  mild: ['mild'],
  spicy: ['mild', 'spicy'],
  unhinged: ['mild', 'spicy', 'unhinged'],
};
/** Lines in the selected tone get this bonus, so Spicy prefers spicy and Unhinged prefers unhinged. */
const PREFERRED_BONUS = 0.2;
const BAND = 0.1;

/** FNV-1a 32-bit hash. */
export function hash(text: string): number {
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
  /** Increments on Replay so the user sees new lines. */
  replay?: number;
  pool?: Line[];
}

/**
 * Picks one line per card, in story order. One memeRef appears at most once per story.
 * Seed = hash(account keys + year + card + tone + replay), so friends with the same stats get different lines.
 */
export function pickLines(stats: Stats, cards: CardId[], { tone, replay = 0, pool = POOL }: PickOptions): Partial<Record<CardId, string | null>> {
  const allowed = TONES_FOR[tone];
  const used = new Set<string>();
  const accountKey = stats.accounts.map((a) => `${a.platform}:${a.username.toLowerCase()}`).join('|');
  const out: Partial<Record<CardId, string | null>> = {};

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
    const seed = hash(`${accountKey}#${stats.year}#${card}#${tone}#${replay}`);
    const chosen = band[seed % band.length].line;
    let text: string | null = null;
    try {
      text = chosen.text(stats);
    } catch {
      text = null;
    }
    out[card] = text;
    if (text && chosen.memeRef) used.add(chosen.memeRef);
  }
  return out;
}
