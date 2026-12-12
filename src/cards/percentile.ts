/**
 * Percentile copy shared by cards 2 and 3 (cards-B package).
 * A percentile p means "more than p% of players", so the top share is 100 - p (never 0%, never above 99%).
 */
export const topShare = (p: number) => Math.max(1, Math.min(99, 100 - Math.round(p)));
export const beats = (p: number) => Math.max(1, Math.min(99, Math.round(p)));
