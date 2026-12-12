import { userProfile } from '../analysis/style';
import { loadStyleNorms } from '../analysis/style/champion';
import { compareProfiles } from '../analysis/style/similarity';
import type { AccountData } from '../data/types';

export interface StyleMatchResult {
  /** round(50 + 50 x cosine), 0-100. */
  match: number;
  /** Up to three shared traits as plain labels. */
  traits: string[];
}

/** Below this many games a style profile is too thin to compare (same bar as the twin card). */
export const MIN_MATCH_GAMES = 30;

/**
 * Style match between the player and a friend: the twin card's function (spec v2 section 5), with
 * both sides standardized against the online norms. Null when either side has fewer than 30 games
 * or the norms file is missing; the Compare overlay then leaves the match out.
 */
export async function styleMatch(mine: AccountData[], friend: AccountData, signal: AbortSignal): Promise<StyleMatchResult | null> {
  const myGames = mine.flatMap((a) => a.games);
  if (myGames.length < MIN_MATCH_GAMES || friend.games.length < MIN_MATCH_GAMES) return null;
  const norms = await loadStyleNorms();
  if (!norms) return null;
  const [a, b] = [await userProfile(myGames, signal), await userProfile(friend.games, signal)];
  if (signal.aborted || a.games < MIN_MATCH_GAMES || b.games < MIN_MATCH_GAMES) return null;
  const { match, traits } = compareProfiles(a, norms, b, norms, true);
  return { match, traits };
}
