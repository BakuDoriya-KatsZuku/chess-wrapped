import type { AccountData } from '../data/types';
import type { Stats } from '../stats/types';

/**
 * Context for the work that runs after the base fetch. Stages read the fetched games and patch
 * the stats. Patches are merged by App and re-render the story while it plays.
 */
export interface StageContext {
  accounts: AccountData[];
  year: number;
  signal: AbortSignal;
  /** Current stats (after earlier patches). */
  getStats: () => Stats;
  /** Merge a patch into the stats. `background` is merged field by field. */
  update: (patch: Partial<Stats>) => void;
}

/** A stage: resolves when its work is done. It must not throw (set its background state to 'unavailable'). */
export type Stage = (ctx: StageContext) => Promise<void>;
