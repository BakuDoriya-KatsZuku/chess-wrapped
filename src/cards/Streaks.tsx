import type { CSSProperties } from 'react';
import type { CardProps } from '../story/types';
import type { Streak } from '../stats/types';
import { Meme } from '../story/chrome';
import { Hero } from './kit';
import { delay, fmtN, fmtRange } from '../ui/format';
import './kit.css';
import './Streaks.css';

const MAX_CHIPS = 28;

function Chips({ kind, length, letters }: { kind: 'w' | 'l'; length: number; letters: boolean }) {
  const shown = Math.min(length, MAX_CHIPS);
  const label = `${length} ${kind === 'w' ? 'wins' : 'losses'} in a row`;
  return (
    <div className="cw-c-streaks-chips" role="img" aria-label={label}>
      {Array.from({ length: shown }, (_, i) => (
        <span key={i} className={`cw-c-streaks-chip cw-c-streaks-chip--${kind}`} style={{ '--i': i } as CSSProperties}>
          {letters ? (kind === 'w' ? 'W' : 'L') : null}
        </span>
      ))}
      {length > shown && <span className="cw-c-streaks-more">+{length - shown}</span>}
    </div>
  );
}

function StreakRow({ title, streak, kind, letters }: { title: string; streak: Streak; kind: 'w' | 'l'; letters: boolean }) {
  return (
    <div className="cw-c-streaks-streak">
      <div className="cw-c-streaks-head">
        <b>{title}</b>
        <span>{fmtRange(streak.startMs, streak.endMs)}</span>
        <em>{fmtN(streak.length)}</em>
      </div>
      <Chips kind={kind} length={streak.length} letters={letters} />
    </div>
  );
}

function TiltRow({ label, pct, kind, wait }: { label: string; pct: number; kind: 'w' | 'l'; wait: number }) {
  const style = { '--p': pct, '--delay': `${wait}ms` } as CSSProperties;
  return (
    <div className="cw-c-streaks-tilt-row">
      <span>{label}</span>
      <span className="cw-c-streaks-track" role="img" aria-label={`${pct}%`}>
        <i className={`cw-c-streaks-chip--${kind}`} style={style} />
      </span>
      <b>{pct}%</b>
    </div>
  );
}

export default function StreaksCard({ stats, layout, line, tone }: CardProps) {
  const desktop = layout === 'desktop';
  const { longestWin, longestLoss, winPctAfterLoss, winPctAfterWin, quickRequeues } = stats.streaks;
  const win = longestWin && longestWin.length >= 3 ? longestWin : null;
  const loss = longestLoss && longestLoss.length >= 3 ? longestLoss : null;
  // Hero is the win streak; a player with only a notable loss streak gets that one instead.
  const heroKind: 'w' | 'l' | null = win ? 'w' : loss ? 'l' : longestWin ? 'w' : longestLoss ? 'l' : null;
  const heroStreak = heroKind === 'w' ? longestWin : heroKind === 'l' ? longestLoss : null;
  const hasTilt = winPctAfterLoss != null || winPctAfterWin != null;
  const hasRequeue = quickRequeues > 0;

  const eyebrow = <span className="cw-eyebrow cw-tag cw-anim-rise">Streaks and tilt</span>;
  const hero = heroStreak && (
    <>
      <Hero text={fmtN(heroStreak.length)} />
      <p className="cw-h2 cw-anim-rise" style={delay(200)}>
        {heroKind === 'w' ? 'wins in a row' : 'losses in a row'}, {fmtRange(heroStreak.startMs, heroStreak.endMs, true)}.{' '}
        {heroKind === 'w' ? 'Untouchable.' : 'Ouch.'}
      </p>
    </>
  );

  const runs = (win || loss) && (
    <section className="cw-sticker cwb-panel cw-anim-rise" style={delay(desktop ? 200 : 300)} aria-label="Longest streaks">
      {win && <StreakRow title="Longest win streak" streak={win} kind="w" letters={desktop} />}
      {loss && <StreakRow title="Longest loss streak" streak={loss} kind="l" letters={desktop} />}
    </section>
  );

  const tilt = (hasTilt || hasRequeue) && (
    <section className="cw-sticker cwb-panel cw-anim-rise" style={delay(400)} aria-label="Tilt check">
      <div className="cwb-panel-head">
        <h2 className="cwb-panel-title">{desktop ? 'Tilt check: win % in your next game' : 'Win % in your next game'}</h2>
        {desktop && hasTilt && <p className="cwb-panel-note">All games</p>}
      </div>
      <div className="cw-c-streaks-tiltgrid">
        {hasTilt && (
          <div>
            {winPctAfterWin != null && <TiltRow label="After a win" pct={winPctAfterWin} kind="w" wait={700} />}
            {winPctAfterLoss != null && <TiltRow label="After a loss" pct={winPctAfterLoss} kind="l" wait={850} />}
          </div>
        )}
        {hasRequeue && (
          <p className="cw-c-streaks-requeue">
            <b>{fmtN(quickRequeues)}</b>
            <span>
              {quickRequeues === 1 ? 'time' : 'times'} you queued again within 30&nbsp;s of a loss
              {desktop ? '' : '.'}
            </span>
          </p>
        )}
      </div>
    </section>
  );

  const rook = (
    <div className="cw-deco cw-piece cw-c-streaks-rook" aria-hidden="true">
      &#9820;&#xFE0E;
    </div>
  );

  if (desktop) {
    return (
      <>
        {rook}
        <main className="cw-stage">
          <div className="cwb-col cwb-col--left">
            {eyebrow}
            {hero}
            <Meme line={line} tone={tone} />
          </div>
          <div className="cwb-col cwb-col--right">
            {runs}
            {tilt}
          </div>
        </main>
      </>
    );
  }
  return (
    <>
      {rook}
      <main className="cw-stage cwb-stage">
        {eyebrow}
        {hero}
        {runs}
        {tilt}
        <Meme line={line} tone={tone} />
      </main>
    </>
  );
}
