import type { Color, Game, Platform } from '../../data/types';
import type { KryptoniteStats } from '../../stats/sections';
import { clockUsedByMove20 } from './features';
import { detectSystem } from './systems';

/**
 * Kryptonite (spec v2 section 5): the opponent style you score worst against, and the person who
 * plays it against you. Computed from the user's own rated games with expected-score residuals;
 * the opponent fetch is not needed.
 */

export const MIN_TAG_GAMES = 30;
export const MAX_DELTA = -0.05;
export const MAX_Z = -2;
export const MIN_PERSON_GAMES = 5;
export const PERSON_TAG_SHARE = 0.5;

const COUNTER_GAMBIT = /counter ?gambit|benko|blumenfeld|englund|albin|latvian|elephant/i;
const DEFENCE = /defen[cs]e/i;

export interface Tag {
  id: string;
  label: string;
}

/** Elo expected score of the user (same account), 0-1. */
export function expectedScore(userRating: number, oppRating: number): number {
  return 1 / (1 + 10 ** ((oppRating - userRating) / 400));
}

const SCORE = { win: 1, draw: 0.5, loss: 0 } as const;

/** Tags of the opponent's style in one game. */
export function gameTags(g: Pick<Game, 'moves' | 'color' | 'openingFamily' | 'timeControl' | 'clocksCs'>): Tag[] {
  const tags: Tag[] = [];
  const oppColor: Color = g.color === 'white' ? 'black' : 'white';
  const parity = oppColor === 'white' ? 0 : 1;
  const own: string[] = [];
  for (let i = parity; i < g.moves.length; i += 2) own.push(g.moves[i]);

  const system = detectSystem(g.moves, oppColor);
  const family = g.openingFamily;
  if (system) tags.push({ id: `sys:${system}`, label: `the ${system}` });
  else if (family) {
    const isDefence = DEFENCE.test(family);
    const mine = oppColor === 'black' ? isDefence : !isDefence;
    if (mine && !/gambit/i.test(family)) tags.push({ id: `fam:${family}`, label: `the ${family}` });
  }
  if (family && /gambit/i.test(family)) {
    const counter = COUNTER_GAMBIT.test(family);
    if (oppColor === 'white' ? !counter : counter) tags.push({ id: 'gambit', label: 'gambits' });
  }
  if (own.slice(0, 6).some((m) => m.startsWith('Q'))) tags.push({ id: 'early-queen', label: 'early queen sorties' });
  const mySide = own.find((m) => m.startsWith('O-O'));
  const userParity = parity === 0 ? 1 : 0;
  let userSide: string | undefined;
  for (let i = userParity; i < g.moves.length; i += 2) {
    if (g.moves[i].startsWith('O-O')) {
      userSide = g.moves[i];
      break;
    }
  }
  if (mySide && userSide && (mySide.startsWith('O-O-O') !== userSide.startsWith('O-O-O'))) {
    tags.push({ id: 'opposite-castle', label: 'opposite-side castling' });
  }
  const used = clockUsedByMove20({ moves: g.moves, color: oppColor, result: 'draw', timeControl: g.timeControl, clocksCs: g.clocksCs });
  if (used != null && used < 0.3) tags.push({ id: 'fast-mover', label: 'fast movers' });
  return tags;
}

interface Acc {
  label: string;
  n: number;
  sumR: number;
  sumVar: number;
}

interface PersonAcc {
  name: string;
  platform: Platform;
  n: number;
  sumR: number;
  tagged: Map<string, number>;
}

/** Residuals use rated games with both ratings known and a human opponent. */
function usable(g: Game): g is Game & { userRatingBefore: number; opponent: Game['opponent'] & { rating: number } } {
  return g.rated && g.userRatingBefore != null && g.opponent.rating != null && !g.opponent.isComputer && !g.opponent.isAnonymous;
}

export function computeKryptonite(games: Game[]): KryptoniteStats | null {
  const tags = new Map<string, Acc>();
  const persons = new Map<string, PersonAcc>();
  for (const g of games) {
    if (!usable(g)) continue;
    const e = expectedScore(g.userRatingBefore, g.opponent.rating);
    const r = SCORE[g.result] - e;
    const gt = gameTags(g);
    const pkey = `${g.platform}:${g.opponent.name.toLowerCase()}`;
    let p = persons.get(pkey);
    if (!p) persons.set(pkey, (p = { name: g.opponent.name, platform: g.platform, n: 0, sumR: 0, tagged: new Map() }));
    p.n++;
    p.sumR += r;
    for (const t of gt) {
      let a = tags.get(t.id);
      if (!a) tags.set(t.id, (a = { label: t.label, n: 0, sumR: 0, sumVar: 0 }));
      a.n++;
      a.sumR += r;
      a.sumVar += e * (1 - e);
      p.tagged.set(t.id, (p.tagged.get(t.id) ?? 0) + 1);
    }
  }

  let bestId: string | null = null;
  let bestDelta = 0;
  for (const [id, a] of tags) {
    if (a.n < MIN_TAG_GAMES || a.sumVar <= 0) continue;
    const delta = a.sumR / a.n;
    const z = a.sumR / Math.sqrt(a.sumVar);
    if (delta <= MAX_DELTA && z <= MAX_Z && (bestId == null || delta < bestDelta)) {
      bestId = id;
      bestDelta = delta;
    }
  }
  if (bestId == null) return null;
  const tag = tags.get(bestId) as Acc;

  let person: KryptoniteStats['person'] = null;
  let personScore = 0;
  for (const p of persons.values()) {
    if (p.n < MIN_PERSON_GAMES) continue;
    const share = (p.tagged.get(bestId) ?? 0) / p.n;
    const delta = p.sumR / p.n;
    if (share < PERSON_TAG_SHARE || delta >= 0) continue;
    const score = delta * Math.sqrt(p.n);
    if (person == null || score < personScore) {
      personScore = score;
      person = { name: p.name, platform: p.platform, games: p.n, danger: dangerPercent(delta, p.n) };
    }
  }
  return { style: tag.label, belowExpectedPct: Math.max(1, Math.round(-bestDelta * 100)), games: tag.n, person };
}

/** Danger % = 100 x (0.5 - delta x n / (n + 10)), clamped to 50-95. */
export function dangerPercent(delta: number, n: number): number {
  const d = 100 * (0.5 - (delta * n) / (n + 10));
  return Math.round(Math.max(50, Math.min(95, d)));
}
