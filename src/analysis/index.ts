import type { StageContext } from '../app/pipeline';

/**
 * Base analysis stage (owner: replay work package): board replay of every standard game,
 * then cards 10 Pieces, C2 Variants, 11 Trophies, 12 Hall of shame (replay lines),
 * 18 Personality and 19 Your 2027. Runs before "Your Wrapped is ready".
 */
export async function runAnalysis(_ctx: StageContext): Promise<void> {}
