import type { Stats } from '../stats/types';
import type { CardDef } from '../story/types';

/** Share or download the 1080x1920 image of one card (owner: share work package). */
export async function shareCard(_card: CardDef, _stats: Stats | null): Promise<void> {}

/** Share or copy the challenge link (owner: share work package). */
export async function shareChallenge(_stats: Stats | null): Promise<void> {}
