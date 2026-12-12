import type { TwinStats } from '../../stats/sections';
import type { StyleProfile } from '../types';
import type { Candidate } from './opponents';
import { compareProfiles, type Norms } from './similarity';

export const MIN_TWIN_GAMES = 30;
export const MIN_TWIN_PROFILES = 3;
export const MIN_TWIN_MATCH = 60;

export interface FetchedOpponent {
  candidate: Candidate;
  profile: StyleProfile;
}

/**
 * Twin rule (spec v2 section 5): among opponents with 30+ fetched games, the best style match; shown
 * only when 3+ opponents have profiles and the best match is 60% or more. Both sides are standardized
 * against the online norms. Time of day is UTC, so the shared trait reads "play at the same hours".
 */
export function pickTwin(user: StyleProfile, opponents: FetchedOpponent[], norms: Norms): TwinStats | null {
  const eligible = opponents.filter((o) => o.profile.games >= MIN_TWIN_GAMES);
  if (eligible.length < MIN_TWIN_PROFILES) return null;
  let best: { o: FetchedOpponent; match: number; traits: string[] } | null = null;
  for (const o of eligible) {
    const cmp = compareProfiles(user, norms, o.profile, norms, true);
    if (!best || cmp.match > best.match) best = { o, match: cmp.match, traits: cmp.traits };
  }
  if (!best || best.match < MIN_TWIN_MATCH) return null;
  const { candidate, profile } = best.o;
  return {
    name: candidate.name,
    platform: candidate.platform,
    match: best.match,
    traits: best.traits,
    games: profile.games,
    vsGames: candidate.games,
  };
}
