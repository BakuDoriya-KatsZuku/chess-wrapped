import type { CardId, Stats } from '../stats/types';
import type { Layout } from '../story/types';

/**
 * Hidden easter egg for one story card (owner: easter-egg work package).
 * Rendered by Story inside the frame, above the card body. Must stay subtle and non-obvious,
 * must not block the tap zones except on its own small hit area, and opens the credits page.
 */
export function CardEgg(_props: { cardId: CardId; layout: Layout; stats: Stats }) {
  return null;
}
