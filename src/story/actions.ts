import { createContext, useContext } from 'react';
import type { Tone } from '../stats/types';

/** Actions the summary card (and later share sheets) can call without refetching. */
export interface StoryActions {
  /** Restart the story with a new line rotation. */
  replay: () => void;
  /** Re-pick lines in another tone. Unhinged needs the confirm step (the caller asks first). */
  setTone: (tone: Tone) => void;
  /** Back to the landing screen. */
  startOver: () => void;
}

const noop = () => {};
export const StoryActionsContext = createContext<StoryActions>({ replay: noop, setTone: noop, startOver: noop });
export const useStoryActions = () => useContext(StoryActionsContext);
