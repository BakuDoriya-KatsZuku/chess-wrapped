import type { CSSProperties, ReactNode } from 'react';
import type { CardProps } from '../story/types';
import { SPEEDS, type Speed } from '../data/types';
import { Meme } from '../story/chrome';
import { Odometer } from '../ui/Odometer';
import { cap, delay, fmtN } from '../ui/format';
import { beats, topShare } from './percentile';
import './Speeds.css';

const HINT: Record<Speed, string> = {
  bullet: 'under 3 min',
  blitz: '3 to 9 min',
  rapid: '10 min and up',
  classical: 'Lichess, 30 min and up',
  daily: 'Daily + Correspondence',
};

const BOLT = 'M13.5 2L4 13.5h6.5L9 22l11-12.5h-6.8L13.5 2z';
const svgStroke = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2.5, strokeLinecap: 'round', 'aria-hidden': true } as const;
const ICON: Record<Speed, ReactNode> = {
  bullet: (
    <svg {...svgStroke}><circle cx="15" cy="12" r="5" fill="currentColor" /><path d="M2 9h6M4 12h4M2 15h6" /></svg>
  ),
  blitz: (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={BOLT} /></svg>
  ),
  rapid: (
    <svg {...svgStroke}><circle cx="12" cy="13.5" r="7.5" /><path d="M12 13.5V9.5M10 2.5h4M18.5 6l1.5-1.5" /></svg>
  ),
  classical: (
    <svg {...svgStroke} strokeLinejoin="round"><path d="M6 3h12M6 21h12M7 3c0 5 10 6 10 9s-10 4-10 9M17 3c0 5-10 6-10 9s10 4 10 9" /></svg>
  ),
  daily: (
    <svg {...svgStroke}><rect x="3.5" y="5" width="17" height="15.5" rx="2.5" /><path d="M3.5 10h17M8 2.5v4M16 2.5v4" /></svg>
  ),
};

const pctOf = (n: number, total: number) => (total > 0 ? Math.round((n / total) * 100) : 0);
const pctLabel = (n: number, total: number) => (n > 0 && pctOf(n, total) === 0 ? '<1%' : `${pctOf(n, total)}%`);

export default function SpeedsCard({ stats, layout, line, tone }: CardProps) {
  const { counts, total, top } = stats.speeds;
  const rows = SPEEDS.map((s, i) => ({ speed: s, n: counts[s] ?? 0, i }));
  const used = rows.filter((r) => r.n > 0);
  const second = [...used].filter((r) => r.speed !== top).sort((a, b) => b.n - a.n)[0];
  const maxN = Math.max(1, ...rows.map((r) => r.n));
  const topPct = pctOf(counts[top] ?? 0, total);
  const pc = stats.percentiles;
  const sharePct = pc?.topSpeedShare ?? null;

  const barLabel = `Share of games: ${used.map((r) => `${r.speed} ${pctLabel(r.n, total)}`).join(', ')}`;
  const headline = `of your games were ${top}.${second ? ` ${cap(second.speed)} came second.` : ''}`;

  const tag = <span className="cw-eyebrow cw-tag cw-anim-rise">Speeds</span>;
  const hero = <h1 className="cw-hero cw-c-speeds-hero" data-len={String(topPct).length} tabIndex={-1}>
      <Odometer value={`${topPct}%`} />
    </h1>;
  const meme = <Meme line={line} tone={tone} style={{ '--meme-delay': '1000ms' } as CSSProperties} />;

  const bar = (
    <div className="cw-c-speeds-bar" role="img" aria-label={barLabel}>
      {used.map((r, k) => {
        const p = pctOf(r.n, total);
        return (
          <span key={r.speed} className={`cw-c-speeds-seg is-${r.speed}`} style={{ '--p': r.n, '--i': k } as CSSProperties}>
            {p >= 30 ? `${cap(r.speed)} ${p}%` : p >= 8 ? `${p}%` : ''}
          </span>
        );
      })}
    </div>
  );

  const list = (wide: boolean) => (
    <ul className="cw-c-speeds-rows">
      {rows.map((r) => (
        <li
          key={r.speed}
          className={`cw-c-speeds-row${r.speed === top ? ' is-top' : ''}${r.n === 0 ? ' is-zero' : ''}`}
          style={{ '--i': r.i } as CSSProperties}
        >
          <span className={`cw-c-speeds-ic is-${r.speed}`}>{ICON[r.speed]}</span>
          <span className="cw-c-speeds-name"><b>{cap(r.speed)}</b><small>{HINT[r.speed]}</small></span>
          {wide && (
            <span className="cw-c-speeds-share">
              <i className={`is-${r.speed}`} style={{ '--w': r.n / maxN } as CSSProperties} />
            </span>
          )}
          <span className="cw-c-speeds-num">{fmtN(r.n)}</span>
          <span className="cw-c-speeds-pct">{pctLabel(r.n, total)}</span>
        </li>
      ))}
    </ul>
  );

  if (layout === 'desktop') {
    return (
      <>
        <div className="cw-deco cw-c-speeds-bolt" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="currentColor"><path d={BOLT} /></svg>
        </div>
        <main className="cw-stage cw-c-speeds">
          <div className="cw-c-speeds-col cw-c-speeds-col--left">
            {tag}
            {hero}
            <p className="cw-h2 cw-anim-rise" style={delay(200)}>{headline}</p>
            <p className="cw-c-speeds-sub cw-anim-rise" style={delay(300)}>
              {fmtN(total)} games across {used.length} {used.length === 1 ? 'speed' : 'speeds'}.
            </p>
            {meme}
          </div>
          <div className="cw-c-speeds-col">
            <section className="cw-sticker cw-c-speeds-panel cw-c-speeds-panel--wide cw-anim-rise" style={delay(200)} aria-label="Games per time control">
              <div className="cw-c-speeds-head">
                <h2>Games per speed</h2>
                <p>{stats.accounts.length > 1 ? 'Chess.com + Lichess' : stats.accounts[0]?.platform === 'lichess' ? 'Lichess' : 'Chess.com'}</p>
              </div>
              {bar}
              <div className="cw-c-speeds-thead" aria-hidden="true">
                <span /><span>Speed</span><span>Share</span><span>Games</span><span>%</span>
              </div>
              {list(true)}
            </section>
            {sharePct != null && (
              <section className="cw-sticker cw-c-speeds-meter cw-anim-rise" style={delay(400)} aria-label={`${cap(top)} share percentile`} data-component-id="speeds-percentile">
                <div className="cw-c-speeds-head">
                  <h2>Your {top} share beats {beats(sharePct)}% of players</h2>
                  <p>Top {topShare(sharePct)}%</p>
                </div>
                <div className="cw-c-speeds-mtrack" role="img" aria-label={`${beats(sharePct)}th percentile`} style={{ '--at': `${beats(sharePct)}%` } as CSSProperties}>
                  <span className="cw-c-speeds-pin"><b>You, {topPct}% {top}</b><i /></span>
                </div>
                <div className="cw-c-speeds-mscale" aria-hidden="true"><span>0</span><span>50th</span><span>100th percentile</span></div>
                {pc?.source && <p className="cw-c-speeds-bench">{pc.source}</p>}
              </section>
            )}
          </div>
        </main>
      </>
    );
  }

  return (
    <main className={`cw-stage cw-c-speeds${sharePct != null ? ' has-pct' : ''}`}>
      {tag}
      <div className="cw-c-speeds-hero-row">
        {hero}
        {topPct < 100 && (
          <span className="cw-c-speeds-bolt cw-c-speeds-bolt--inline" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="currentColor"><path d={BOLT} /></svg>
          </span>
        )}
      </div>
      <p className="cw-h2 cw-anim-rise" style={delay(200)}>{headline}</p>
      <section className="cw-sticker cw-c-speeds-panel cw-anim-rise" style={delay(300)} aria-label="Games per time control">
        {bar}
        {list(false)}
        {sharePct != null && (
          <p className="cw-c-speeds-pctl" data-component-id="speeds-percentile">
            <b>Top {topShare(sharePct)}%</b>
            <span>Your {top} share beats {beats(sharePct)}% of players.{pc?.source && <small>{pc.source}</small>}</span>
          </p>
        )}
      </section>
      {meme}
    </main>
  );
}
