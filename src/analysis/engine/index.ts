import type { StageContext } from '../../app/pipeline';

/**
 * Engine stage (owner: engine work package): cards 13 Best game, 14 Game to learn from and the
 * "resigned in a winning position" line of card 12. Runs in the background after "ready".
 * Must set background.engine to 'running' / 'done' / 'unavailable'.
 */
export async function runEngine(ctx: StageContext): Promise<void> {
  ctx.update({ background: { ...ctx.getStats().background, engine: 'unavailable' } });
}
