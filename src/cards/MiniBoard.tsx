import { useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import './MiniBoard.css';

/**
 * Card board for cards 13 and 14 (cards-B package). Grid of squares and Unicode pieces, with an optional
 * arrow, highlighted squares, legal-move dots, a "mover" animation, and an interactive mode.
 * Interactive mode: one tab stop; arrow keys move a cursor, Enter or Space picks a square. The squares
 * are real buttons marked `cwb-live` so, on mobile, they get taps instead of the story tap zones.
 */

const GLYPH: Record<string, string> = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
const NAME: Record<string, string> = { k: 'king', q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn' };
const FILES = 'abcdefgh';

export type Mark = 'last' | 'hint' | 'wrong' | 'right';

export interface MiniBoardProps {
  /** FEN (the placement field is enough). */
  fen: string;
  /** Text equivalent of the position. */
  label: string;
  /** Show Black at the bottom. */
  flip?: boolean;
  /** Squares drawn with a colour: last move (yellow), hint (lime), wrong (red), right (lime). */
  marks?: Partial<Record<string, Mark>>;
  /** Arrow from one square to another (the move to look at). */
  arrow?: { from: string; to: string } | null;
  /** Legal destination dots. */
  dots?: string[];
  /** Animate the piece on `from` sliding to `to` (it stays on `from` in the position). */
  mover?: { from: string; to: string } | null;
  /** Squares with a "?" target (the square the played move went to). */
  ghost?: string | null;
  /** Selected square (interactive mode). */
  selected?: string | null;
  /** Interactive mode: called with the square name when picked. */
  onPick?: (sq: string) => void;
}

function parse(fen: string): Map<string, string> {
  const map = new Map<string, string>();
  fen.split(' ')[0].split('/').forEach((row, r) => {
    let c = 0;
    for (const ch of row) {
      if (/\d/.test(ch)) c += Number(ch);
      else map.set(`${FILES[c++]}${8 - r}`, ch);
    }
  });
  return map;
}

const sqName = (file: number, rank: number) => `${FILES[file]}${rank}`;
const colOf = (sq: string) => FILES.indexOf(sq[0]);
const rowOf = (sq: string) => Number(sq[1]);

export function MiniBoard({ fen, label, flip = false, marks = {}, arrow, dots = [], mover, ghost, selected, onPick }: MiniBoardProps) {
  const pieces = parse(fen);
  const interactive = onPick != null;
  const [cursor, setCursor] = useState('e2');
  const cells = useRef<Map<string, HTMLButtonElement>>(new Map());
  const files = flip ? [...FILES].reverse().map((_, i) => 7 - i) : [0, 1, 2, 3, 4, 5, 6, 7];
  const ranks = flip ? [1, 2, 3, 4, 5, 6, 7, 8] : [8, 7, 6, 5, 4, 3, 2, 1];
  // Square centre in board units (0-8), for the arrow and the mover.
  const cx = (sq: string) => (flip ? 7 - colOf(sq) : colOf(sq)) + 0.5;
  const cy = (sq: string) => (flip ? rowOf(sq) - 1 : 8 - rowOf(sq)) + 0.5;

  const move = (e: KeyboardEvent, sq: string) => {
    const f = colOf(sq);
    const r = rowOf(sq);
    const step = flip ? -1 : 1;
    let nf = f;
    let nr = r;
    if (e.key === 'ArrowLeft') nf = f - step;
    else if (e.key === 'ArrowRight') nf = f + step;
    else if (e.key === 'ArrowUp') nr = r + step;
    else if (e.key === 'ArrowDown') nr = r - step;
    else return;
    // The story uses the arrow keys to change cards: on the board they move the cursor.
    e.stopPropagation();
    e.preventDefault();
    if (nf < 0 || nf > 7 || nr < 1 || nr > 8) return;
    const next = sqName(nf, nr);
    setCursor(next);
    cells.current.get(next)?.focus();
  };

  const squares = ranks.flatMap((rank, ri) =>
    files.map((file, fi) => {
      const sq = sqName(file, rank);
      const piece = pieces.get(sq);
      const dark = (file + rank) % 2 === 1;
      const classes = ['cw-mb__sq'];
      if (dark) classes.push('is-dark');
      const mark = marks[sq];
      if (mark) classes.push(`is-${mark}`);
      if (selected === sq) classes.push('is-selected');
      const isDot = dots.includes(sq);
      const isMover = mover?.from === sq;
      const inner = (
        <>
          {fi === 0 && <span className="cw-mb__co is-rank" aria-hidden="true">{rank}</span>}
          {ri === 7 && <span className="cw-mb__co is-file" aria-hidden="true">{FILES[file]}</span>}
          {isDot && <i className={`cw-mb__dot${piece ? ' is-cap' : ''}`} aria-hidden="true" />}
          {ghost === sq && <i className="cw-mb__ghost" aria-hidden="true">?</i>}
          {piece && (
            <span
              className={`cw-mb__pc ${piece === piece.toUpperCase() ? 'is-white' : 'is-black'}${isMover ? ' is-mover' : ''}`}
              style={isMover && mover ? ({ '--dx': cx(mover.to) - cx(mover.from), '--dy': cy(mover.to) - cy(mover.from) } as CSSProperties) : undefined}
              aria-hidden="true"
            >
              {GLYPH[piece.toLowerCase()]}&#xFE0E;
            </span>
          )}
        </>
      );
      if (!interactive) return <span key={sq} className={classes.join(' ')}>{inner}</span>;
      const spoken = `${sq}${piece ? `, ${piece === piece.toUpperCase() ? 'white' : 'black'} ${NAME[piece.toLowerCase()]}` : ''}`;
      return (
        <button
          key={sq}
          ref={(el) => { if (el) cells.current.set(sq, el); else cells.current.delete(sq); }}
          type="button"
          className={`${classes.join(' ')} cwb-live`}
          tabIndex={cursor === sq ? 0 : -1}
          aria-label={spoken}
          aria-pressed={selected === sq}
          onFocus={() => setCursor(sq)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') { e.stopPropagation(); return; }
            move(e, sq);
          }}
          onClick={() => onPick(sq)}
        >
          {inner}
        </button>
      );
    }),
  );

  return (
    <div
      className="cw-mb"
      role={interactive ? 'group' : 'img'}
      aria-label={label}
    >
      <div className="cw-mb__grid">{squares}</div>
      {arrow && <Arrow x1={cx(arrow.from)} y1={cy(arrow.from)} x2={cx(arrow.to)} y2={cy(arrow.to)} />}
    </div>
  );
}

/** A straight arrow with a triangular head, in board units. */
function Arrow({ x1, y1, x2, y2 }: { x1: number; y1: number; x2: number; y2: number }) {
  const len = Math.hypot(x2 - x1, y2 - y1) || 1;
  const ux = (x2 - x1) / len;
  const uy = (y2 - y1) / len;
  const head = 0.55;
  const half = 0.36;
  const bx = x2 - ux * head;
  const by = y2 - uy * head;
  const pts = `${x2},${y2} ${bx - uy * half},${by + ux * half} ${bx + uy * half},${by - ux * half}`;
  return (
    <svg className="cw-mb__arrow" viewBox="0 0 8 8" aria-hidden="true">
      <line x1={x1} y1={y1} x2={bx + ux * 0.05} y2={by + uy * 0.05} />
      <polygon points={pts} />
    </svg>
  );
}
