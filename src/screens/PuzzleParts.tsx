import { side } from '../puzzles/copy';
import { solvedCount } from '../puzzles/session';
import type { PuzzleGame } from '../puzzles/usePuzzleGame';
import { Board } from '../ui/Board';

/** Pieces for the promotion choice, in the order a player expects. */
const PROMO: Array<{ piece: 'q' | 'r' | 'b' | 'n'; glyph: string; name: string }> = [
  { piece: 'q', glyph: '♛', name: 'Queen' },
  { piece: 'r', glyph: '♜', name: 'Rook' },
  { piece: 'b', glyph: '♝', name: 'Bishop' },
  { piece: 'n', glyph: '♞', name: 'Knight' },
];

const FLAME = 'M12.5 1.5c.6 3.6 4.9 5.6 4.9 11a5.4 5.4 0 01-10.8 0c0-2.7 1.4-4.3 2.6-5.4.1 1.9.9 3 2 3.3.6-2.7-.5-5.4 1.3-8.9z';

export function PuzzleBoard({ g }: { g: PuzzleGame }) {
  const label = g.puzzle
    ? `Puzzle board. You play ${side(g.orientation)}.${g.status === 'playing' ? ' Pick a piece, then a square.' : ''}`
    : 'Puzzle board, loading';
  return (
    <Board
      fen={g.fen}
      lastMove={g.lastMove}
      check={g.check}
      label={label}
      orientation={g.orientation}
      onSquareClick={g.onSquare}
      selected={g.selected}
      targets={g.targets}
      hint={g.hint}
      locked={g.status !== 'playing'}
    />
  );
}

export function StreakPill({ n, long }: { n: number; long?: boolean }) {
  if (n < 2) return null;
  return (
    <span className="cw-pz-streak" data-component-id="puzzle-streak" aria-label={`Streak: ${n} in a row`}>
      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={FLAME} /></svg>
      {n} <small>{long ? 'in a row' : 'streak'}</small>
    </span>
  );
}

const HintIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M9 18h6M10 21h4M12 3a6 6 0 00-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0012 3z" />
  </svg>
);
const SkipIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M5 5v14l9-7zM15 5v14l9-7z" transform="translate(-2 0)" /></svg>
);
const PlayIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l13-7.5z" /></svg>
);

/** Hint, Skip and Watch while playing; Next puzzle and Watch once the puzzle is over; the piece choice on a promotion. */
export function SolveActions({ g, onWatch }: { g: PuzzleGame; onWatch: () => void }) {
  if (g.promo) {
    return (
      <div className="cw-pz-actions cw-pz-actions--promo" role="group" aria-label="Promote to">
        {PROMO.map(({ piece, glyph, name }) => (
          <button key={piece} type="button" className="cw-ghost cw-pz-promo" onClick={() => g.choosePromotion(piece)} aria-label={`${name} (${piece.toUpperCase()})`} autoFocus={piece === 'q'}>
            <span aria-hidden="true">{glyph}&#xFE0E;</span>
          </button>
        ))}
      </div>
    );
  }
  const over = g.status === 'wrong' || g.status === 'solved';
  return (
    <div className="cw-pz-actions">
      {over ? (
        <button type="button" className="cw-ghost cw-pz-primary" onClick={g.next} data-component-id="puzzle-next"><SkipIcon />Next puzzle</button>
      ) : (
        <>
          <button type="button" className="cw-ghost" onClick={g.hintMove} disabled={g.status !== 'playing'} data-component-id="puzzle-hint"><HintIcon />Hint</button>
          <button type="button" className="cw-ghost" onClick={g.skip} disabled={g.status !== 'playing' && g.status !== 'opening'} data-component-id="puzzle-skip"><SkipIcon />Skip</button>
        </>
      )}
      <button type="button" className="cw-ghost" onClick={onWatch} data-component-id="puzzle-to-watch"><PlayIcon />Watch</button>
    </div>
  );
}

export function PuzzleCredit({ id }: { id: string | null }) {
  return (
    <p className="cw-pz-credit">
      Puzzles from the{' '}
      <a href="https://database.lichess.org/#puzzles" target="_blank" rel="noopener noreferrer" data-component-id="puzzle-credit">Lichess open database</a>
      {id && (
        <>
          {' '}&middot;{' '}
          <a href={`https://lichess.org/training/${id}`} target="_blank" rel="noopener noreferrer" data-component-id="puzzle-source-game">this puzzle</a>
        </>
      )}
    </p>
  );
}

/** Dots of the session on desktop: green solved, red missed, yellow the one in progress. */
export function SessionDots({ g }: { g: PuzzleGame }) {
  const { log } = g.session;
  const shown = log.slice(-12);
  const solved = solvedCount(g.session);
  const playing = g.status === 'playing' || g.status === 'opening' || g.status === 'replying';
  return (
    <div className="cw-pz-dots" role="img" aria-label={`Results: ${solved} solved, ${log.length - solved} missed${playing ? ', 1 in progress' : ''}`}>
      {shown.map((r, i) => <i key={`${r.id}-${i}`} className={r.solved ? 'ok' : 'no'} />)}
      {playing && <i className="now" />}
    </div>
  );
}
