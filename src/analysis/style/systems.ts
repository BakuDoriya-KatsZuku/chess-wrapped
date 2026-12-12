import type { Color } from '../../data/types';

/**
 * Named set-up systems (spec v2 card 9), detected from the player's own first ten moves. The Lichess
 * openings table files the London under "Queen's Pawn Game", so the family name is not enough.
 * Only White systems are detected: a system is a set-up the player chooses, whatever Black does.
 */
export const SYSTEMS = [
  'Jobava London',
  'London System',
  'Trompowsky Attack',
  'Colle System',
  'Stonewall Attack',
  'Catalan',
  "King's Indian Attack",
] as const;
export type SystemName = (typeof SYSTEMS)[number];

const OWN_MOVES = 10;

/** Name of the system the player used, or null. Moves are SAN (check marks are ignored). */
export function detectSystem(moves: string[], color: Color): SystemName | null {
  if (color !== 'white') return null;
  const own: string[] = [];
  for (let i = 0; i < moves.length && own.length < OWN_MOVES; i += 2) own.push(moves[i].replace(/[+#]/g, ''));
  const has = (m: string) => own.includes(m);
  const idx = (m: string) => own.indexOf(m);
  const early = (m: string, by: number) => idx(m) >= 0 && idx(m) < by;
  const d4 = own[0] === 'd4';
  if (d4 && has('Bf4') && early('Nc3', 5) && !has('e3')) return 'Jobava London';
  if (d4 && early('Bf4', 6) && (has('e3') || has('Nf3')) && !early('c4', 3)) return 'London System';
  if (d4 && own[1] === 'Bg5') return 'Trompowsky Attack';
  if (d4 && has('c4') && has('g3') && has('Bg2')) return 'Catalan';
  if (d4 && has('e3') && has('Bd3') && has('Nf3') && !has('Bf4') && !has('c4') && !has('Bg5')) {
    return has('f4') ? 'Stonewall Attack' : 'Colle System';
  }
  if (d4 && has('f4') && has('e3') && has('Bd3')) return 'Stonewall Attack';
  if (!d4 && !has('d4') && has('g3') && has('Bg2') && has('Nf3') && has('d3') && !has('c4')) return "King's Indian Attack";
  return null;
}
