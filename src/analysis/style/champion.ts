import type { ChampionPick, ChampionStats } from '../../stats/sections';
import type { StyleProfile } from '../types';
import { FEATURE_COUNT } from './features';
import { compareProfiles } from './similarity';
import type { Norms } from './similarity';

/**
 * Champion match (spec v2 section 5). The static pool is built offline (scripts/build-champions.mjs):
 * about 35 numbers per champion plus pool norms, no games.
 */
export interface ChampionEntry {
  id: string;
  name: string;
  list: 'open' | 'women';
  /** Years as world champion, e.g. "1927-35, 1937-46". */
  reign: string;
  /** Games behind the profile. */
  games: number;
  /** Where the games come from: broadcast, pre1931 or both. */
  sources: string[];
  /** Style profile (src/analysis/style/features.ts order, no tempo features). */
  f: number[];
}

export interface ChampionData {
  version: 1;
  credit: string;
  /** Mean and sd of each feature over the champion pool. */
  norms: Norms;
  champions: ChampionEntry[];
}

/** Online-player norms (style-norms.json): the user and opponents are standardized against these. */
export interface StyleNormsData extends Norms {
  version: 1;
  sample: { month: string; players: number; note: string };
}

export const MIN_CHAMPION_GAMES = 50;

/** Champion files carry the non-tempo features only; the missing tempo features read as average. */
const padFeatures = (f: number[]): number[] => (f.length >= FEATURE_COUNT ? f : [...f, ...new Array<number>(FEATURE_COUNT - f.length).fill(NaN)]);

/** Best match overall and the best from the other list as runner-up. */
export function matchChampions(user: StyleProfile, onlineNorms: Norms, data: ChampionData): ChampionStats | null {
  if (user.games < MIN_CHAMPION_GAMES || data.champions.length === 0) return null;
  const picks: ChampionPick[] = data.champions.map((c) => {
    const cmp = compareProfiles(user, onlineNorms, { version: 1, games: c.games, f: padFeatures(c.f) }, { mean: padFeatures(data.norms.mean), sd: padFeatures(data.norms.sd) }, false);
    return { id: c.id, name: c.name, list: c.list, match: cmp.match, traits: cmp.traits, reign: c.reign };
  });
  picks.sort((a, b) => b.match - a.match || a.name.localeCompare(b.name));
  const best = picks[0];
  const runnerUp = picks.find((p) => p.list !== best.list) ?? null;
  return { best, runnerUp, credit: data.credit };
}

export async function loadChampions(): Promise<ChampionData | null> {
  try {
    const mod = await import('../../data/static/champions.json');
    return (mod.default ?? mod) as unknown as ChampionData;
  } catch {
    return null;
  }
}

export async function loadStyleNorms(): Promise<StyleNormsData | null> {
  try {
    const mod = await import('../../data/static/style-norms.json');
    return (mod.default ?? mod) as unknown as StyleNormsData;
  } catch {
    return null;
  }
}
