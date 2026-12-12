import type { CSSProperties } from 'react';
import type { PuzzleSessionStats } from '../stats/types';
import type { CardProps } from '../story/types';
import { BonusTag, Meme } from '../story/chrome';
import { Odometer } from '../ui/Odometer';
import { delay, fmtN } from '../ui/format';
import './Puzzles.css';

type Piece = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
const GLYPH: Record<Piece, string> = { p: '♟', n: '♞', b: '♝', r: '♜', q: '♛', k: '♚' };
/** The grid holds nine tiles; a longer session shows its last nine. */
const MAX_TILES = 9;

interface Tile {
  n: number;
  solved: boolean;
  piece: Piece;
}

/** Tiles from the session log. Without a log (old or demo data) the misses go last. */
function tilesOf(p: PuzzleSessionStats): Tile[] {
  const all: Tile[] = p.log
    ? p.log.map((r, i) => ({ n: i + 1, solved: r.solved, piece: r.piece }))
    : Array.from({ length: p.tried }, (_, i) => ({ n: i + 1, solved: i < p.solved, piece: 'n' as Piece }));
  return all.slice(-MAX_TILES);
}

const CHECK = <path d="M5 12.5l4.5 4.5L19 7.5" />;
const CROSS = <path d="M7 7l10 10M17 7L7 17" />;

function sideText(missed: number): string {
  if (missed === 0) return 'Loader puzzles solved. Not one missed.';
  if (missed === 1) return 'Loader puzzles solved. The one you missed is waiting in your 2027.';
  return `Loader puzzles solved. The ${missed} you missed are waiting in your 2027.`;
}

/** Card C3 "While you waited" (bonus): the puzzles solved on the loading screen. */
export default function PuzzlesCard({ stats, layout, line, tone }: CardProps) {
  const p = stats.puzzles;
  if (!p) return null;
  const desktop = layout === 'desktop';
  const tiles = tilesOf(p);
  const missed = p.tried - p.solved;

  const tagrow = (
    <div className="cw-tagrow cw-anim-rise">
      <span className="cw-eyebrow cw-tag">While you waited</span>
      <BonusTag />
    </div>
  );
  const head = <h1 className="cw-c-puz-head cw-anim-rise" style={delay(80)}>You trained while we loaded your year.</h1>;
  const hero = (
    <p className="cw-hero cw-c-puz-hero cw-anim-pop" style={delay(200)} tabIndex={-1} aria-label={`${p.solved} of ${p.tried} puzzles solved`}>
      <Odometer value={`${p.solved}/${p.tried}`} />
    </p>
  );
  const meme = <Meme line={line} tone={tone} />;
  const tileList = (
    <ul className="cw-c-puz-tiles" aria-label={`Loader puzzles: ${p.solved} solved, ${missed} missed`}>
      {tiles.map((t, i) => (
        <li
          key={t.n}
          className={`cw-c-puz-tile ${t.solved ? 'is-ok' : 'is-miss'}`}
          style={{ '--i': i } as CSSProperties}
          aria-label={`Puzzle ${t.n}: ${t.solved ? 'solved' : 'missed'}`}
        >
          <span className="cw-c-puz-tile__n">#{t.n}</span>
          <span className="cw-c-puz-tile__icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              {t.solved ? CHECK : CROSS}
            </svg>
          </span>
          <span className="cw-c-puz-tile__glyph cw-piece" aria-hidden="true">{GLYPH[t.piece]}&#xFE0E;</span>
        </li>
      ))}
    </ul>
  );
  const rating = (
    <section className="cw-c-puz-rating cw-anim-rise" style={delay(900)} aria-label="Puzzle rating today">
      <div className="cw-c-puz-rating__l">
        <span className="cw-c-puz-k">Puzzle rating today</span>
        <span className="cw-c-puz-cap">
          {p.bestRating !== null && p.bestRating > p.rating ? `Best ${fmtN(p.bestRating)}. ` : ''}Puzzles from the Lichess open database
        </span>
      </div>
      <span className="cw-c-puz-big">{fmtN(p.rating)}</span>
    </section>
  );

  if (desktop) {
    return (
      <main className="cw-stage cw-c-puz">
        <div className="cw-c-puz-l">
          {tagrow}
          {head}
          {hero}
          <p className="cw-c-puz-glass cw-anim-rise" style={delay(300)}>{sideText(missed)}</p>
          {meme}
        </div>
        <div className="cw-c-puz-r">
          {tileList}
          {rating}
        </div>
      </main>
    );
  }
  return (
    <main className="cw-stage cw-c-puz">
      {tagrow}
      {head}
      <div className="cw-c-puz-heroline">
        {hero}
        <span className="cw-c-puz-herosub">puzzles<br />solved</span>
      </div>
      {tileList}
      {rating}
      {meme}
    </main>
  );
}
