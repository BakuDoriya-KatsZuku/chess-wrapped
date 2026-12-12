import './Board.css';

const GLYPH: Record<string, string> = {
  k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟',
};
const FILES = 'abcdefgh';

interface BoardProps {
  /** Piece placement of a FEN (the first field is enough). White is at the bottom. */
  fen: string;
  /** Squares of the last move, e.g. ['e2', 'e4']. Highlighted yellow. */
  lastMove?: [string, string] | null;
  /** Square of a king in check. Highlighted red. */
  check?: string | null;
  /** Text equivalent of the position (the board itself is a picture). */
  label: string;
}

/** A small read-only chess board: CSS grid and Unicode pieces. Size comes from --sq (default 36px). */
export function Board({ fen, lastMove, check, label }: BoardProps) {
  const rows = fen.split(' ')[0].split('/').map((row) => {
    const cells: Array<string | null> = [];
    for (const ch of row) {
      if (/\d/.test(ch)) for (let i = 0; i < Number(ch); i++) cells.push(null);
      else cells.push(ch);
    }
    return cells;
  });
  return (
    <div className="cw-board" role="img" aria-label={label}>
      {rows.map((cells, r) =>
        cells.map((piece, c) => {
          const name = `${FILES[c]}${8 - r}`;
          const classes = ['cw-board__sq'];
          if ((r + c) % 2 === 1) classes.push('is-dark');
          if (lastMove?.includes(name)) classes.push('is-last');
          if (check === name) classes.push('is-check');
          return (
            <span key={name} className={classes.join(' ')}>
              {c === 0 && <span className="cw-board__co is-rank">{8 - r}</span>}
              {r === 7 && <span className="cw-board__co is-file">{FILES[c]}</span>}
              {piece && (
                <span className={`cw-board__pc ${piece === piece.toUpperCase() ? 'is-white' : 'is-black'}`} aria-hidden="true">
                  {GLYPH[piece.toLowerCase()]}&#xFE0E;
                </span>
              )}
            </span>
          );
        }),
      )}
    </div>
  );
}
