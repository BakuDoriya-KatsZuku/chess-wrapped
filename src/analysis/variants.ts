import type { Platform, VariantGame } from '../data/types';
import type { VariantsStats } from '../stats/sections';

const LABELS: Record<string, string> = {
  chess960: 'Chess960',
  atomic: 'Atomic',
  crazyhouse: 'Crazyhouse',
  kingofthehill: 'King of the Hill',
  threecheck: 'Three-check',
  antichess: 'Antichess',
  horde: 'Horde',
  racingkings: 'Racing Kings',
  bughouse: 'Bughouse',
  fromposition: 'Custom position',
};

const key = (v: string) => v.toLowerCase().replace(/[\s_-]/g, '');

function humanize(v: string): string {
  const spaced = v.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').trim();
  return spaced ? spaced[0].toUpperCase() + spaced.slice(1) : 'Variant';
}

/** Card C2 (bonus): per variant games, results and score by colour. Null with no variant games. */
export function computeVariants(variants: VariantGame[]): VariantsStats | null {
  if (variants.length === 0) return null;
  const by = new Map<string, {
    label: string; platforms: Set<Platform>; games: number; wins: number; losses: number; draws: number;
    white: { n: number; score: number }; black: { n: number; score: number };
  }>();
  for (const v of variants) {
    const k = key(v.variant);
    const e = by.get(k) ?? {
      label: LABELS[k] ?? humanize(v.variant), platforms: new Set<Platform>(), games: 0, wins: 0, losses: 0, draws: 0,
      white: { n: 0, score: 0 }, black: { n: 0, score: 0 },
    };
    e.platforms.add(v.platform);
    e.games++;
    const s = v.result === 'win' ? 1 : v.result === 'draw' ? 0.5 : 0;
    if (v.result === 'win') e.wins++;
    else if (v.result === 'loss') e.losses++;
    else e.draws++;
    const side = v.color === 'white' ? e.white : e.black;
    side.n++;
    side.score += s;
    by.set(k, e);
  }
  const list = [...by.entries()]
    .map(([variant, e]) => ({
      variant,
      label: e.label,
      platforms: [...e.platforms].sort(),
      games: e.games,
      wins: e.wins,
      losses: e.losses,
      draws: e.draws,
      scoreWhite: e.white.n ? Math.round((e.white.score / e.white.n) * 100) : null,
      scoreBlack: e.black.n ? Math.round((e.black.score / e.black.n) * 100) : null,
    }))
    .sort((a, b) => b.games - a.games || a.label.localeCompare(b.label));
  return { total: variants.length, list };
}
