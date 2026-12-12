import { useState, type KeyboardEvent } from 'react';
import './Board.css';

const GLYPH: Record<string, string> = {
  k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟',
};
const NAME: Record<string, string> = { k: 'king', q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn' };
const FILES = 'abcdefgh';

interface BoardProps {
  /** Piece placement of a FEN (the first field is enough). White is at the bottom by default. */
  fen: string;
  /** Squares of the last move, e.g. ['e2', 'e4']. Highlighted yellow. */
  lastMove?: [string, string] | null;
  /** Square of a king in check. Highlighted red. */
  check?: string | null;
  /** Text equivalent of the position (the board itself is a picture). */
  label: string;
  /** Which side is at the bottom. Default white. */
  orientation?: 'white' | 'black';
  /**
   * Makes the board playable: every square becomes a button (arrow keys move between squares,
   * Enter or Space picks one). The parent decides what a click means.
   */
  onSquareClick?: (square: string) => void;
  /** Picked-up piece: lime square. */
  selected?: string | null;
  /** Legal destinations of the picked-up piece: [square, isCapture]. A dot, or a ring for captures. */
  targets?: ReadonlyArray<readonly [string, boolean]>;
  /** Square to draw attention to (the hint): the piece there pulses. */
  hint?: string | null;
  /** Interactive board that currently ignores input (opponent moving, puzzle over). */
  locked?: boolean;
}

function parse(fen: string): Array<Array<string | null>> {
  return fen.split(' ')[0].split('/').map((row) => {
    const cells: Array<string | null> = [];
    for (const ch of row) {
      if (/\d/.test(ch)) for (let i = 0; i < Number(ch); i++) cells.push(null);
      else cells.push(ch);
    }
    return cells;
  });
}

/**
 * A small chess board: CSS grid and Unicode pieces. Size comes from --sq (default 36px).
 * Read-only unless `onSquareClick` is given.
 */
export function Board({ fen, lastMove, check, label, orientation = 'white', onSquareClick, selected, targets, hint, locked }: BoardProps) {
  const rows = parse(fen);
  const flip = orientation === 'black';
  const interactive = Boolean(onSquareClick);
  const [focusSq, setFocusSq] = useState<string | null>(null);
  const dots = new Map(targets ?? []);

  const squares: Array<{ name: string; piece: string | null; r: number; c: number }> = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const row = flip ? 7 - r : r;
      const col = flip ? 7 - c : c;
      squares.push({ name: `${FILES[col]}${8 - row}`, piece: rows[row]?.[col] ?? null, r, c });
    }
  }
  const tabStop = focusSq && squares.some((s) => s.name === focusSq) ? focusSq : selected ?? squares[0].name;

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const d: Record<string, [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
    const step = d[e.key];
    const at = (e.target as HTMLElement).closest<HTMLElement>('[data-sq]')?.dataset.sq;
    if (!step || !at) return;
    const i = squares.findIndex((s) => s.name === at);
    const r = Math.min(7, Math.max(0, Math.floor(i / 8) + step[0]));
    const c = Math.min(7, Math.max(0, (i % 8) + step[1]));
    const next = squares[r * 8 + c].name;
    e.preventDefault();
    setFocusSq(next);
    e.currentTarget.querySelector<HTMLElement>(`[data-sq="${next}"]`)?.focus();
  };

  const cells = squares.map(({ name, piece, r, c }) => {
    const classes = ['cw-board__sq'];
    if ((r + c) % 2 === 1) classes.push('is-dark');
    if (lastMove?.includes(name)) classes.push('is-last');
    if (check === name) classes.push('is-check');
    if (selected === name) classes.push('is-sel');
    if (dots.has(name)) classes.push(dots.get(name) ? 'has-cap' : 'has-dot');
    const pieceEl = piece && (
      <span
        className={`cw-board__pc ${piece === piece.toUpperCase() ? 'is-white' : 'is-black'}${hint === name ? ' is-pulse' : ''}`}
        aria-hidden="true"
      >
        {GLYPH[piece.toLowerCase()]}&#xFE0E;
      </span>
    );
    const coords = (
      <>
        {c === 0 && <span className="cw-board__co is-rank">{name[1]}</span>}
        {r === 7 && <span className="cw-board__co is-file">{name[0]}</span>}
      </>
    );
    if (!interactive) {
      return (
        <span key={name} className={classes.join(' ')}>
          {coords}
          {pieceEl}
        </span>
      );
    }
    const what = piece ? `${piece === piece.toUpperCase() ? 'white' : 'black'} ${NAME[piece.toLowerCase()]}` : 'empty';
    return (
      <button
        key={name}
        type="button"
        data-sq={name}
        className={classes.join(' ')}
        tabIndex={name === tabStop ? 0 : -1}
        aria-label={`${name}, ${what}${selected === name ? ', selected' : ''}${dots.has(name) ? ', can move here' : ''}`}
        aria-disabled={locked || undefined}
        onFocus={() => setFocusSq(name)}
        onClick={() => !locked && onSquareClick?.(name)}
      >
        {coords}
        {pieceEl}
      </button>
    );
  });

  if (interactive) {
    return (
      <div className="cw-board is-interactive" role="group" aria-label={label} onKeyDown={onKeyDown}>
        {cells}
      </div>
    );
  }
  return (
    <div className="cw-board" role="img" aria-label={label}>
      {cells}
    </div>
  );
}
