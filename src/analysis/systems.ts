/**
 * Named White systems that the opening table files under "Queen's Pawn Game" and friends (spec v2 card 9).
 * Name match on the move pattern: White's first eight moves, any order. Moves are SAN without check marks.
 */
export function whiteSystem(moves: string[]): string | null {
  const w = new Set<string>();
  for (let i = 0; i < moves.length && i < 16; i += 2) w.add(moves[i]);
  const has = (...ms: string[]) => ms.every((m) => w.has(m));
  const early = new Set<string>();
  for (let i = 0; i < moves.length && i < 10; i += 2) early.add(moves[i]);
  if (has('d4', 'Bf4', 'e3', 'Nf3') && !w.has('c4')) return 'London System';
  if (['d4', 'Nc3', 'Bf4'].every((m) => early.has(m)) && !early.has('e3') && !w.has('c4')) return 'Jobava London';
  if (moves[0] === 'd4' && moves[2] === 'Bg5' && moves[1] === 'Nf6') return 'Trompowsky Attack';
  if (has('d4', 'e3', 'Nf3', 'Bd3') && !w.has('c4') && !w.has('Bf4')) return 'Colle System';
  if (has('d4', 'e3', 'Bd3', 'f4') && !w.has('c4')) return 'Stonewall Attack';
  if (has('d4', 'c4', 'g3', 'Bg2')) return 'Catalan Opening';
  if (has('Nf3', 'g3', 'Bg2', 'd3') && !w.has('d4') && !w.has('c4')) return "King's Indian Attack";
  return null;
}
