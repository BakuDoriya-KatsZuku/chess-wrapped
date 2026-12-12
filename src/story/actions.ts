import { createContext, useContext } from 'react';
import type { CardDef } from './types';

/** Actions story cards can call without refetching. */
export interface StoryActions {
  /** Restart the story at card 1. The Wrapped stays the same (lines are deterministic). */
  replay: () => void;
  /** Back to the landing screen. */
  startOver: () => void;
  /** Share or download the image of one card (owner: share work package). */
  shareCard: (card: CardDef) => void;
  /** Copy or share a challenge link (owner: share work package). */
  challenge: () => void;
  /** Open compare-with-a-friend (owner: share work package). */
  compare: () => void;
  /** Open the credits page (owner: easter-egg work package). */
  openCredits: () => void;
}

const noop = () => {};
export const StoryActionsContext = createContext<StoryActions>({
  replay: noop, startOver: noop, shareCard: noop, challenge: noop, compare: noop, openCredits: noop,
});
export const useStoryActions = () => useContext(StoryActionsContext);
