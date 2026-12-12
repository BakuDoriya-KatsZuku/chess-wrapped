import { useMemo, type CSSProperties } from 'react';
import type { CardProps } from '../story/types';
import { Meme } from '../story/chrome';
import { PLATFORM_NAME } from '../app/run';
import { delay, fmtDay, cap } from '../ui/format';
import { Hero } from './kit';
import { MiniBoard } from './MiniBoard';
import { fenInfo, moveLabel, pieceAt, resolveSan } from './boardMove';
import './kit.css';
import './BestGame.css';

const PlayIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l13-7.5z" /></svg>
);

/** Card 13: best game. Hero is the engine accuracy; without the engine it is the key move. */
export default function BestGameCard({ stats, layout, line, tone }: CardProps) {
  const desktop = layout === 'desktop';
  const g = stats.bestGame;
  const info = useMemo(() => (g ? fenInfo(g.fenBefore) : null), [g]);
  const key = useMemo(() => (g ? resolveSan(g.fenBefore, g.keyMoveSan) : null), [g]);
  if (!g || !info) return null;

  const hasAcc = g.engine && g.accuracy != null;
  const label = moveLabel(info, g.keyMoveSan);
  const keyText = g.brilliant ? `${label}!!` : label;
  const heroText = hasAcc ? `${Math.round(g.accuracy as number)}%` : keyText;
  const heroSide = hasAcc ? `accuracy. Your best game of ${stats.year}.` : `was the key moment. Your best game of ${stats.year}.`;
  const sideAfter = g.moves - info.moveNo;
  const piece = key ? pieceAt(g.fenBefore, key.from) : null;
  const boardLabel = key
    ? `Key moment, move ${info.moveNo}: ${info.turn === 'white' ? 'White' : 'Black'} ${piece ?? 'piece'} from ${key.from} to ${key.to} (${g.keyMoveSan}).`
    : `Position before the key move, ${label}.`;

  const chips = [
    fmtDay(g.ms),
    `${PLATFORM_NAME[g.platform]} ${g.speed}`,
    `You had ${cap(g.color)}`,
    `vs @${g.opponent}`,
  ];
  const steps: Array<{ b: string; s: string; key?: boolean }> = [
    ...(g.opening ? [{ b: g.opening, s: 'the opening' }] : []),
    { b: keyText, s: g.brilliant ? 'brilliant sacrifice' : 'the key moment', key: true },
    { b: `${g.moves}. ${g.byMate ? 'Mate' : 'Win'}`, s: sideAfter > 0 ? `${sideAfter} ${sideAfter === 1 ? 'move' : 'moves'} later` : 'the finish' },
  ];

  const board = (
    <div className="cw-c-best-boardrow">
      <div className="cw-c-best-boardwrap">
        <MiniBoard
          fen={g.fenBefore}
          label={boardLabel}
          flip={g.color === 'black'}
          marks={key ? { [key.from]: 'last', [key.to]: 'last' } : {}}
          arrow={key}
          mover={key}
        />
        <span className="cw-c-best-badge">{keyText}</span>
      </div>
    </div>
  );
  const chipRow = (
    <div className="cw-c-best-chips">
      {chips.map((c) => <span key={c} className="cw-c-best-chip" title={c}>{c}</span>)}
    </div>
  );
  const stepList = (
    <ol className="cw-c-best-steps" aria-label="How the game went" style={{ '--n': steps.length } as CSSProperties}>
      {steps.map((s) => (
        <li key={s.b} className={s.key ? 'is-key' : undefined}>
          <b className="cwb-wrap">{s.b}</b>
          <span>{s.s}</span>
        </li>
      ))}
    </ol>
  );
  const hero = (
    <div className="cw-c-best-herorow">
      <div className={heroText.length > 5 ? 'cw-c-best-hero is-long' : 'cw-c-best-hero'}><Hero text={heroText} /></div>
      <p className="cw-c-best-herosd">{heroSide}</p>
    </div>
  );
  const eyebrow = <span className="cw-eyebrow cw-tag cw-anim-rise">Your best game</span>;

  if (desktop) {
    return (
      <main className="cw-stage cw-c-best">
        <div className="cwb-col cw-c-best-l">
          {eyebrow}
          {hero}
          {chipRow}
          <Meme line={line} tone={tone} />
        </div>
        <div className="cw-c-best-r">
          {board}
          <section className="cw-c-best-side cw-anim-rise" style={delay(500)} aria-label="The key moment">
            <p className="cw-c-best-kicker">The key moment</p>
            <p className="cw-c-best-lede">
              {g.brilliant ? `${keyText} was a sacrifice, and the engine agrees it was brilliant.` : `${keyText} was where the game turned.`}
              {' '}{g.byMate ? `The attack ends in mate on move ${g.moves}.` : `You won on move ${g.moves}.`}
            </p>
            {stepList}
            <a className="cwb-btn cwb-btn--secondary cwb-live cw-c-best-replay" href={g.url} target="_blank" rel="noopener noreferrer" onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') e.stopPropagation(); }}>
              <PlayIcon /><span>Replay game</span>
            </a>
          </section>
        </div>
      </main>
    );
  }
  return (
    <main className="cw-stage cw-c-best">
      {eyebrow}
      {hero}
      {board}
      {chipRow}
      {stepList}
      <Meme line={line} tone={tone} />
    </main>
  );
}
