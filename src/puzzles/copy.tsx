import type { ReactNode } from 'react';
import { fmtN } from '../ui/format';
import { THEME_LABEL } from './pack';
import { solvedCount } from './session';
import type { PuzzleGame } from './usePuzzleGame';

export const side = (orientation: 'white' | 'black') => (orientation === 'white' ? 'White' : 'Black');
const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`);

export interface SolveCopy {
  title: string;
  /** Short line under the title. */
  sub: ReactNode;
}

/** The words for each moment of a puzzle. */
export function solveCopy(g: PuzzleGame): SolveCopy {
  const tried = g.session.log.length;
  const score = tried > 0 ? <> &middot; solved {solvedCount(g.session)} of {tried}</> : null;
  const me = side(g.orientation);
  const rated = g.puzzle ? <>Puzzle <b>{fmtN(g.puzzle.rating)}</b></> : null;
  switch (g.status) {
    case 'loading':
      return { title: 'Loading puzzles.', sub: 'Picking one near your rating.' };
    case 'error':
      return { title: 'No puzzles right now.', sub: 'The puzzle pack did not load.' };
    case 'opening':
      return { title: 'Get ready.', sub: <>{me === 'White' ? 'Black' : 'White'} moves first{score}</> };
    case 'playing':
      return { title: 'Your move.', sub: <>{me} to play &middot; {rated}{score}</> };
    case 'replying':
      return { title: 'Good move.', sub: <>Keep going &middot; {rated}{score}</> };
    case 'solved':
      return { title: 'Solved.', sub: <>{g.delta !== null && `${signed(g.delta)} rating`}{themes(g)}{score}</> };
    case 'wrong':
      return { title: 'Not quite.', sub: <>{g.delta !== null && `${signed(g.delta)} rating. `}Here is the move{themes(g)}{score}</> };
  }
}

function themes(g: PuzzleGame): string {
  const names = (g.puzzle?.themes ?? []).map((t) => THEME_LABEL[t]).filter(Boolean);
  return names.length > 0 ? ` · ${names.join(', ')}` : '';
}

