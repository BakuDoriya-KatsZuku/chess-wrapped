import { useMemo, useState, type CSSProperties } from 'react';
import type { CardProps } from '../story/types';
import type { LearnStats } from '../stats/types';
import { Meme } from '../story/chrome';
import { PLATFORM_NAME } from '../app/run';
import { delay, fmtDay, cap, keepKeys } from '../ui/format';
import { Hero } from './kit';
import { MiniBoard, type Mark } from './MiniBoard';
import { FallbackState, WaitState } from './Wait';
import { useWaiting } from './useWaiting';
import { accepts, fenInfo, legalTargets, moveLabel, ownsSquare, parseUci, pieceAt, play, resolveSan } from './boardMove';
import './kit.css';
import './Learn.css';

const svgProps = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2.5, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const;
const BulbIcon = () => <svg {...svgProps}><path d="M9 18h6M10 21h4M12 3a6 6 0 00-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0012 3z" /></svg>;
const EyeIcon = () => <svg {...svgProps}><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></svg>;
const LinkIcon = () => <svg {...svgProps}><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h5" /></svg>;

/**
 * Pause the story while the player works on the puzzle, with the story's own Space shortcut
 * (no change to the story shell). Does nothing when the story is already paused.
 */
const holdStory = () => {
  if (document.querySelector('.cw-progress.is-paused')) return;
  window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ' }));
};

type Status = 'play' | 'found' | 'revealed';

/** Card 14: game to learn from. Waits for the engine, then shows the puzzle, or a short fallback. */
export default function LearnCard(props: CardProps) {
  const { stats, line, tone } = props;
  const engineBusy = stats.background.engine === 'pending' || stats.background.engine === 'running';
  const waiting = useWaiting(!stats.learn && engineBusy);
  if (stats.learn) return <Puzzle {...props} learn={stats.learn} />;
  return (
    <main className="cw-stage cw-c-learn cw-c-learn--empty">
      {waiting ? (
        <WaitState eyebrow="Game to learn from" title="Checking your best games..." progress={stats.background.engineProgress} />
      ) : (
        <FallbackState
          eyebrow="Game to learn from"
          title="No turning point found."
          text="No game had a won position slip away. That is a good sign."
          line={line}
          tone={tone}
        />
      )}
    </main>
  );
}

function Puzzle({ layout, line, tone, learn }: CardProps & { learn: LearnStats }) {
  const desktop = layout === 'desktop';
  const info = useMemo(() => fenInfo(learn.fen), [learn.fen]);
  const best = useMemo(() => parseUci(learn.bestUci), [learn.bestUci]);
  const played = useMemo(() => resolveSan(learn.fen, learn.playedSan), [learn.fen, learn.playedSan]);
  const [status, setStatus] = useState<Status>('play');
  const [fen, setFen] = useState(learn.fen);
  const [selected, setSelected] = useState<string | null>(null);
  const [hint, setHint] = useState(false);
  const [wrong, setWrong] = useState<{ san: string; to: string } | null>(null);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);

  const playedLabel = moveLabel(info, learn.playedSan);
  const bestLabel = moveLabel(info, learn.bestSan);
  const sideName = info.turn === 'white' ? 'White' : 'Black';
  const dots = status === 'play' && selected ? legalTargets(fen, selected) : [];

  const marks: Record<string, Mark> = {};
  if (hint && status === 'play' && best) marks[best.from] = 'hint';
  if (wrong) marks[wrong.to] = 'wrong';
  if (status === 'revealed' && best) { marks[best.from] = 'last'; marks[best.to] = 'last'; }
  if (status === 'found' && lastMove) { marks[lastMove.from] = 'right'; marks[lastMove.to] = 'right'; }

  const pick = (sq: string) => {
    if (status !== 'play') return;
    holdStory();
    setWrong(null);
    if (selected && selected !== sq && legalTargets(fen, selected).includes(sq)) {
      const r = play(fen, selected, sq);
      setSelected(null);
      if (!r) return;
      if (accepts(learn.acceptUci, r.uci)) {
        setFen(r.fenAfter);
        setLastMove({ from: r.from, to: r.to });
        setStatus('found');
      } else {
        setWrong({ san: r.san, to: r.to });
      }
      return;
    }
    setSelected(ownsSquare(fen, sq) && sq !== selected ? sq : null);
  };

  const reveal = () => {
    holdStory();
    setSelected(null);
    setWrong(null);
    setStatus('revealed');
  };
  const showHint = () => {
    holdStory();
    setHint(true);
  };

  const hintPiece = best ? pieceAt(learn.fen, best.from) : null;
  const message =
    status === 'found' ? `Found it. ${bestLabel} is the move you missed.` :
    status === 'revealed' ? `Better was ${bestLabel}. You played ${playedLabel}.` :
    wrong ? `${wrong.san} is not it. Try again, or reveal.` :
    hint && best ? `Hint: move the ${hintPiece ?? 'piece'} on ${best.from}.` :
    desktop ? 'Tap a piece, then a square.' : '';

  const boardLabel = `Puzzle, ${sideName} to move, move ${info.moveNo}. ${status === 'play' ? 'Pick a piece, then a square.' : message}`;
  const meta = `${fmtDay(learn.ms)} · ${PLATFORM_NAME[learn.platform]} ${learn.speed} · vs @${learn.opponent}`;

  const board = (
    <div className="cw-c-learn-boardrow">
      <div className="cw-c-learn-boardwrap">
        <MiniBoard
          fen={fen}
          label={boardLabel}
          flip={info.turn === 'black'}
          marks={marks}
          dots={dots}
          selected={selected}
          ghost={status === 'play' && !wrong && !selected ? played?.to ?? null : null}
          arrow={status === 'revealed' ? best : null}
          onPick={status === 'play' ? pick : undefined}
        />
        <span className="cw-c-learn-badge">Your move</span>
      </div>
    </div>
  );

  const done = status !== 'play';
  const actions = done ? (
    <div className="cw-c-learn-actions cw-c-learn-actions--done">
      <a className="cwb-btn cwb-btn--secondary cwb-live" href={learn.url} target="_blank" rel="noopener noreferrer" onKeyDown={keepKeys}>
        <LinkIcon /><span>View game</span>
      </a>
    </div>
  ) : (
    <div className="cw-c-learn-actions">
      <button className="cwb-btn cwb-btn--secondary cwb-live" type="button" onClick={showHint} onKeyDown={keepKeys} disabled={hint}>
        <BulbIcon /><span>Hint</span>
      </button>
      <button className="cwb-btn cwb-btn--dark cwb-live" type="button" onClick={reveal} onKeyDown={keepKeys}>
        <EyeIcon /><span>Reveal</span>
      </button>
    </div>
  );
  const status$ = (
    <p className={`cw-c-learn-msg${status === 'found' ? ' is-good' : ''}`} role="status" aria-live="polite">{message}</p>
  );

  const heroText = `${Math.round(learn.winPctBefore)}%`;
  const heroSide = `win chance, down to ${Math.round(learn.winPctAfter)}% after ${playedLabel}?`;
  const eyebrow = <span className="cw-eyebrow cw-tag cw-anim-rise">Game to learn from</span>;
  const hero = (
    <div className="cw-c-learn-herorow">
      <Hero text={heroText} />
      <p className="cw-c-learn-herosd">{heroSide}</p>
    </div>
  );
  const bar = (pct: number, delayMs: number) => (
    <span className="cw-c-learn-evbar"><i style={{ '--h': `${Math.max(2, Math.min(100, pct))}%`, '--delay': `${delayMs}ms` } as CSSProperties} /></span>
  );

  if (desktop) {
    return (
      <main className="cw-stage cw-c-learn">
        <div className="cwb-col cw-c-learn-l">
          {eyebrow}
          {hero}
          <div className="cw-c-learn-chips">
            {[fmtDay(learn.ms), `${PLATFORM_NAME[learn.platform]} ${learn.speed}`, `You had ${cap(learn.color)}`, `vs @${learn.opponent}`].map((c) => (
              <span key={c} className="cw-c-learn-chip" title={c}>{c}</span>
            ))}
          </div>
          <Meme line={line} tone={tone} />
        </div>
        <div className="cw-c-learn-r">
          {board}
          <section className="cw-c-learn-side cw-anim-rise" style={delay(300)} aria-label="Puzzle">
            <p className="cw-c-learn-kicker">{sideName} to move · move {info.moveNo}</p>
            <h2 className="cw-c-learn-q">Find the move you missed.</h2>
            <p className="cw-c-learn-body">
              {learn.opening ? `${learn.opening}. ` : ''}After {playedLabel}? your win chance fell from {Math.round(learn.winPctBefore)}% to {Math.round(learn.winPctAfter)}%.
            </p>
            <div className="cw-c-learn-evals" role="img" aria-label={`Win chance before ${Math.round(learn.winPctBefore)}%, after ${Math.round(learn.winPctAfter)}%`}>
              <div className="cw-c-learn-ev">{bar(learn.winPctBefore, 600)}<span className="cwb-mono">{Math.round(learn.winPctBefore)}%</span></div>
              <span className="cw-c-learn-evarrow" aria-hidden="true">→</span>
              <div className="cw-c-learn-ev">{bar(learn.winPctAfter, 900)}<span className="cwb-mono">{Math.round(learn.winPctAfter)}%</span></div>
            </div>
            {status$}
            {actions}
          </section>
        </div>
      </main>
    );
  }
  return (
    <main className="cw-stage cw-c-learn">
      {eyebrow}
      {hero}
      <section className="cw-c-learn-prompt cw-anim-rise" style={delay(250)} aria-label="Puzzle">
        <p className="cw-c-learn-kicker">{sideName} to move · move {info.moveNo}</p>
        <h2 className="cw-c-learn-q">Find the move you missed.</h2>
        <p className="cw-c-learn-meta cwb-wrap">{meta}</p>
      </section>
      {board}
      {message && status$}
      {actions}
      <Meme line={line} tone={tone} />
    </main>
  );
}
