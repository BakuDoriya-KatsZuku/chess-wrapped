import type { StageContext } from '../../app/pipeline';

/**
 * Style stage (owner: style work package): percentile lines (static benchmark), card 17 Champion
 * match (static champion profiles), card 16 Twin (opponent fetch) and kryptonite.
 * Must set background.opponents to 'running' / 'done' / 'unavailable'.
 */
export async function runStyle(ctx: StageContext): Promise<void> {
  ctx.update({ background: { ...ctx.getStats().background, opponents: 'unavailable' } });
}
