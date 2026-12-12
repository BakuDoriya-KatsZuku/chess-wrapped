import { useEffect, useMemo, useState } from 'react';
import { Chess } from 'chess.js';
import type { CardProps } from '../story/types';
import type { PiecesStats } from '../stats/sections';
import type { PieceLetter } from '../analysis/types';
import { Meme } from '../story/chrome';
import { Board } from '../ui/Board';
import { useReducedMotion } from '../ui/useReducedMotion';
import { Hero } from './kit';
import { delay, fmtN } from '../ui/format';
import './kit.css';
import './CardsA.css';
import './Pieces.css';

const GLYPH: Record<PieceLetter, string> = { K: '♚', Q: '♛', R: '♜', B: '♝', N: '♞', P: '♟' };
const NAME: Record<PieceLetter, string> = { K: 'king', Q: 'queen', R: 'rook', B: 'bishop', N: 'knight', P: 'pawn' };
const PLURAL: Record<PieceLetter, string> = { K: 'kings', Q: 'queens', R: 'rooks', B: 'bishops', N: 'knights', P: 'pawns' };
const LABEL: Record<PieceLetter | 'castle', string> = { P: 'Pawns', N: 'Knights', B: 'Bishops', R: 'Rooks', Q: 'Queens', K: 'King', castle: 'Castling' };

const Glyph = ({ piece, className }: { piece: PieceLetter; className?: string }) => (
  <span className={`cwa-glyph ${className ?? ''}`} aria-hidden="true">{GLYPH[piece]}&#xFE0E;</span>
);

/** The Dubov vs Nepomniachtchi game from the 2023 World Blitz: only knight moves, then the knights are home again. */
export const DANCE_MOVES =
  'Nf3 Nf6 Nd4 Nd5 Nb3 Nb6 Nc3 Nc6 Ne4 Ne5 Ng5 Ng4 Nf3 Nf6 Ng1 Ng8 Nc5 Nc4 Na4 Na5 Nc3 Nc6 Nb1 Nb8 Nf3'.split(' ');

interface Frame { fen: string; last: [string, string] | null }

/** Position before the first move, then after every ply. */
export function danceFrames(): Frame[] {
  const game = new Chess();
  const frames: Frame[] = [{ fen: game.fen(), last: null }];
  for (const san of DANCE_MOVES) {
    const m = game.move(san);
    frames.push({ fen: game.fen(), last: [m.from, m.to] });
  }
  return frames;
}

const moveLabel = (ply: number) => {
  const n = Math.floor(ply / 2) + 1;
  return `${n}${ply % 2 === 0 ? '.' : '...'}${DANCE_MOVES[ply]}`;
};

const PLY_MS = 500;
const START_MS = 900;
const HOLD_MS = 2400;

/** Steps 0..25 = plies played, 26 = the final position with the draw stamp. Static (step 0) with reduced motion. */
function useDance(frames: number, reduced: boolean) {
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (reduced) return;
    const wait = step === 0 ? START_MS : step > frames ? HOLD_MS : PLY_MS;
    const t = window.setTimeout(() => setStep((s) => (s > frames ? 0 : s + 1)), wait);
    return () => window.clearTimeout(t);
  }, [step, frames, reduced]);
  return reduced ? 0 : step;
}

function Dance({ desktop }: { desktop: boolean }) {
  const frames = useMemo(() => danceFrames(), []);
  const plies = DANCE_MOVES.length;
  const reduced = useReducedMotion();
  const step = useDance(plies, reduced);
  const played = Math.min(step, plies);
  const frame = frames[played];
  const done = step > plies;
  const rows = Array.from({ length: Math.ceil(plies / 2) }, (_, i) => i);

  return (
    <div className="cw-c-pieces-dance cw-anim-rise" style={delay(250)}>
      <div className="cw-c-pieces-boardbox">
        <Board
          fen={frame.fen}
          lastMove={frame.last}
          label={`Mini board looping the Dance of the Knights: ${plies} knight moves, then the knights are back home`}
        />
        {done && <span className="cw-c-pieces-stamp" aria-hidden="true">0-0</span>}
      </div>
      <div className="cwa-panel cwa-panel--ink cw-c-pieces-side">
        <div>
          <p className="cwa-kicker">Now looping</p>
          <p className="cw-c-pieces-title">Dance of the Knights</p>
        </div>
        {desktop ? (
          <>
            <p className="cwa-cap cwa-mutedPaper">
              Dubov vs Nepomniachtchi, World Blitz 2023. Only knight moves, so the arbiter scored it <span className="cw-c-pieces-nw">0-0</span>.
            </p>
            <ol className="cw-c-pieces-mlist" aria-hidden="true">
              {rows.map((r) => (
                <li key={r}>
                  <em>{r + 1}.</em>
                  {[2 * r, 2 * r + 1].map((p) =>
                    p < plies ? <span key={p} className={played === p + 1 ? 'is-on' : undefined}>{DANCE_MOVES[p]}</span> : <span key={p} />,
                  )}
                </li>
              ))}
            </ol>
          </>
        ) : (
          <>
            <p className="cw-c-pieces-tick" aria-hidden="true">{done ? 'Draw. 0-0' : played === 0 ? '1.Nf3 Nf6 ...' : moveLabel(played - 1)}</p>
            <p className="cwa-cap cwa-mutedPaper">Dubov vs Nepo, World Blitz 2023. Knights only.</p>
          </>
        )}
        <p className="cw-sr">
          Dubov vs Nepomniachtchi, World Blitz 2023: {DANCE_MOVES.join(' ')}. Only knight moves, then both sides' knights were home again. Scored 0-0.
        </p>
      </div>
    </div>
  );
}

/** Text-equivalent bars for every piece, used when the top piece is not the knight. */
function ShareBars({ shares }: { shares: PiecesStats['shares'] }) {
  const order: Array<PieceLetter | 'castle'> = ['P', 'N', 'B', 'R', 'Q', 'K', 'castle'];
  const max = Math.max(...order.map((k) => shares[k] ?? 0), 1);
  return (
    <section className="cwa-panel cw-c-pieces-bars cw-anim-rise" style={delay(250)} aria-label="Share of your moves by piece">
      <p className="cwa-kicker">Where your moves went</p>
      <ul className="cw-c-pieces-brows">
        {order.map((k, i) => (
          <li key={k}>
            <span>{LABEL[k]}</span>
            <span className="cwa-bar">
              <i style={{ '--w': `${((shares[k] ?? 0) / max) * 100}%`, '--c': i === 0 ? 'var(--cw-lime)' : 'var(--cw-violet)', '--delay': `${400 + i * 90}ms` } as React.CSSProperties} />
            </span>
            <b>{Math.round(shares[k] ?? 0)}%</b>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function PiecesCard({ stats, layout, line, tone }: CardProps) {
  const p = stats.pieces;
  if (!p) return null;
  const desktop = layout === 'desktop';

  // MVP: the busiest piece that is not a pawn (spec: the card is about the piece, pawns always lead).
  const mvp = (['N', 'B', 'R', 'Q', 'K'] as const).reduce<PieceLetter>((best, k) => ((p.shares[k] ?? 0) > (p.shares[best] ?? 0) ? k : best), 'N');
  const mvpShare = Math.round(p.shares[mvp] ?? 0);
  const knight = mvp === 'N';

  const tiles: Array<{ key: string; piece: PieceLetter; kicker: string; value: string; cap: string }> = [];
  if (p.topCapturer && p.topCapturer.captures > 0) {
    tiles.push({ key: 'cap', piece: p.topCapturer.piece, kicker: 'Captures', value: fmtN(p.topCapturer.captures), cap: `by your ${PLURAL[p.topCapturer.piece]}` });
  }
  if (p.mostHunted && p.mostHunted.captured > 0) {
    tiles.push({ key: 'hunt', piece: p.mostHunted.piece, kicker: 'Hunted most', value: fmtN(p.mostHunted.captured), cap: `${PLURAL[p.mostHunted.piece]} taken` });
  }
  if (p.matingPiece && p.matingPiece.mates > 0) {
    tiles.push({ key: 'mate', piece: p.matingPiece.piece, kicker: 'Mates with', value: fmtN(p.matingPiece.mates), cap: `with the ${NAME[p.matingPiece.piece]}` });
  }

  const castle = ([
    { key: 'kingside', label: 'Kingside', color: 'var(--cw-lime)', ...p.castling.kingside },
    { key: 'never', label: 'Never', color: 'var(--cw-pink)', ...p.castling.never },
    { key: 'queenside', label: 'Queenside', color: 'var(--cw-cyan)', ...p.castling.queenside },
  ] as const).filter((c) => c.games > 0 && c.share > 0);
  const castleAlt = castle.map((c) => `${c.label} ${Math.round(c.share)} percent, ${Math.round(c.winPct)} percent wins`).join(', ');

  const eyebrow = <span className="cw-eyebrow cw-tag cw-anim-rise">Your MVP piece</span>;
  const heroText = `${mvpShare}%`;
  const heroSide = <p className="cwa-heroSide">of your moves were {NAME[mvp]} moves.</p>;

  const rest = (
    <>
      {knight ? <Dance desktop={desktop} /> : <ShareBars shares={p.shares} />}
      {tiles.length > 0 && (
        <div className="cw-c-pieces-tiles cw-anim-rise" style={{ ...delay(500), '--n': tiles.length } as React.CSSProperties}>
          {tiles.map((t) => (
            <div key={t.key} className="cwa-panel cw-c-pieces-tile">
              <div className="cw-c-pieces-top">
                <Glyph piece={t.piece} className="cw-c-pieces-tglyph" />
                <p className="cwa-kicker">{t.kicker}</p>
              </div>
              <span className="cw-c-pieces-big">{t.value}</span>
              <p className="cwa-cap">{t.cap}</p>
            </div>
          ))}
        </div>
      )}
      {castle.length > 0 && (
        <section className="cwa-panel cw-c-pieces-castle cw-anim-rise" style={delay(650)} aria-label={`Castling habits: ${castleAlt}`}>
          <p className="cwa-kicker">Castling habits</p>
          <div className="cw-c-pieces-stack" role="img" aria-label={castleAlt}>
            {castle.map((c) => (
              <i key={c.key} style={{ flexGrow: c.share, background: c.color }} />
            ))}
          </div>
          <ul className="cw-c-pieces-legend">
            {castle.map((c) => (
              <li key={c.key}>
                <i style={{ background: c.color }} />
                <div>{c.label} {Math.round(c.share)}%<span>{Math.round(c.winPct)}% wins</span></div>
              </li>
            ))}
            {p.oppositeSideGames > 0 && (
              <li className="cw-c-pieces-foot">
                <div>Opposite sides<span>{fmtN(p.oppositeSideGames)} games of chaos</span></div>
              </li>
            )}
          </ul>
        </section>
      )}
    </>
  );

  if (desktop) {
    return (
      <main className="cw-stage cw-c-pieces-stage">
        <div className="cwa-col cwa-l">
          {eyebrow}
          <Hero text={heroText} />
          {heroSide}
          <Meme line={line} tone={tone} />
        </div>
        <div className="cwa-col cwa-r">{rest}</div>
      </main>
    );
  }
  return (
    <main className="cw-stage cwa-stage cw-c-pieces-stage">
      {eyebrow}
      <div className="cwa-heroRow">
        <Hero text={heroText} />
        {heroSide}
      </div>
      {rest}
      <Meme line={line} tone={tone} />
    </main>
  );
}
