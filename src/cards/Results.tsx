import type { CSSProperties } from 'react';
import type { CardProps } from '../story/types';
import { Meme } from '../story/chrome';
import { Odometer } from '../ui/Odometer';
import './Results.css';

const fmt = (n: number) => n.toLocaleString('en-US');
const pct1 = (n: number) => `${n.toFixed(1)}%`;
const RADIUS = 95;
const CIRC = 2 * Math.PI * RADIUS;

export default function ResultsCard({ stats, layout, line, tone }: CardProps) {
  const r = stats.results;
  const settled = r.wins + r.losses + r.draws;
  const diff = r.wins - r.losses;
  const diffText = diff > 0
    ? `${fmt(diff)} more than your losses.`
    : diff < 0 ? `${fmt(-diff)} fewer than your losses.` : 'Exactly as many as your losses.';
  const heroText = fmt(r.wins);

  const outcomes = [
    { key: 'win', label: 'Wins', n: r.wins, pct: r.winPct },
    { key: 'loss', label: 'Losses', n: r.losses, pct: r.lossPct },
    { key: 'draw', label: 'Draws', n: r.draws, pct: r.drawPct },
  ] as const;
  const topOutcome = outcomes.reduce((a, b) => (b.n > a.n ? b : a), outcomes[0]);

  const ends = [
    { key: 'resign', label: 'They resigned', spoken: 'resignation', pct: r.winsBy.resign },
    { key: 'mate', label: 'Checkmate', spoken: 'checkmate', pct: r.winsBy.checkmate },
    { key: 'time', label: 'On time', spoken: 'time', pct: r.winsBy.timeout },
    { key: 'other', label: 'Other', spoken: 'other', pct: r.winsBy.other },
  ].filter((e) => e.pct > 0);

  const sides = [
    { key: 'w', label: 'As White', piece: '♔', pct: r.winPctWhite },
    { key: 'b', label: 'As Black', piece: '♚', pct: r.winPctBlack },
  ];
  const better = r.winPctWhite === r.winPctBlack ? null : r.winPctWhite > r.winPctBlack ? 'w' : 'b';

  const rise = (ms: number) => ({ '--delay': `${ms}ms` }) as CSSProperties;
  const tag = <span className="cw-eyebrow cw-tag cw-anim-rise">Results</span>;
  const hero = (
    <h1 className="cw-hero cw-c-results-hero" data-len={Math.min(heroText.length, 7)} tabIndex={-1}>
      <Odometer value={heroText} />
    </h1>
  );
  const headline = `${r.wins === 1 ? 'win' : 'wins'}. ${diffText}`;
  const meme = <Meme line={line} tone={tone} style={{ '--meme-delay': '1000ms' } as CSSProperties} />;

  const sidesBlock = (
    <div className="cw-c-results-sides">
      {sides.map((s) => (
        <div key={s.key} className={`cw-c-results-side cw-c-results-side--${s.key}${better === s.key ? ' is-better' : ''}`}>
          <span className="cw-piece" aria-hidden="true">{s.piece}&#xFE0E;</span>
          <div><small>{s.label}</small><b>{pct1(s.pct)}</b></div>
        </div>
      ))}
    </div>
  );

  const endsBar = ends.length > 0 && (
    <>
      <div
        className="cw-c-results-ends"
        role="img"
        aria-label={`How your wins end: ${ends.map((e) => `${e.spoken} ${e.pct}%`).join(', ')}`}
      >
        {ends.map((e, i) => (
          <span key={e.key} className={`is-${e.key}`} style={{ '--p': e.pct, '--i': i } as CSSProperties}>
            {e.pct >= 10 ? `${e.pct}%` : ''}
          </span>
        ))}
      </div>
      <p className="cw-c-results-key" aria-hidden="true">
        {ends.map((e) => <span key={e.key}><i className={`is-${e.key}`} />{e.label}</span>)}
      </p>
    </>
  );

  if (layout === 'desktop') {
    let cum = 0;
    return (
      <>
        <div className="cw-deco cw-piece cw-c-results-king" aria-hidden="true">&#9818;&#xFE0E;</div>
        <main className="cw-stage cw-c-results">
          <div className="cw-c-results-col cw-c-results-col--left">
            {tag}
            {hero}
            <p className="cw-h2 cw-anim-rise" style={rise(200)}>{headline}</p>
            {meme}
          </div>
          <div className="cw-c-results-col cw-c-results-col--right">
            <section className="cw-sticker cw-c-results-panel cw-anim-rise" style={rise(200)} aria-label="Wins, losses and draws">
              <div className="cw-c-results-head">
                <h2>{fmt(settled)} {settled === 1 ? 'game' : 'games'}, settled</h2>
                <p>{stats.accounts.length > 1 ? 'Chess.com + Lichess' : stats.accounts[0]?.platform === 'lichess' ? 'Lichess' : 'Chess.com'}</p>
              </div>
              <div className="cw-c-results-donut-wrap">
                <div className="cw-c-results-donut" role="img" aria-label={`Win rate ${pct1(r.winPct)}`}>
                  <svg viewBox="0 0 240 240" aria-hidden="true">
                    <circle className="ring" cx="120" cy="120" r={RADIUS} />
                    {settled > 0 && outcomes.map((o, i) => {
                      const frac = o.n / settled;
                      const len = Math.max(0, frac * CIRC - 2);
                      const off = -cum * CIRC;
                      cum += frac;
                      if (o.n === 0) return null;
                      return (
                        <circle
                          key={o.key}
                          className={`arc is-${o.key}`}
                          cx="120"
                          cy="120"
                          r={RADIUS}
                          style={{ '--len': len.toFixed(1), '--off': off.toFixed(1), '--i': i } as CSSProperties}
                        />
                      );
                    })}
                  </svg>
                  <div className="cw-c-results-donut-mid"><b>{pct1(r.winPct)}</b><small>win rate</small></div>
                </div>
                <ul className="cw-c-results-leg">
                  {outcomes.map((o) => (
                    <li key={o.key} className={o === topOutcome ? 'is-top' : ''}>
                      <i className={`is-${o.key}`} /><span>{o.label}</span><b>{fmt(o.n)}</b><em>{pct1(o.pct)}</em>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
            <section className="cw-sticker cw-c-results-panel cw-anim-rise" style={rise(400)} aria-label="Win rate by color and how wins end">
              <div className="cw-c-results-detail">
                <div>
                  <div className="cw-c-results-head"><h2>Win % by color</h2></div>
                  {sidesBlock}
                </div>
                {endsBar && (
                  <div>
                    <div className="cw-c-results-head"><h2>How your wins end</h2></div>
                    {endsBar}
                  </div>
                )}
              </div>
            </section>
          </div>
        </main>
      </>
    );
  }

  return (
    <>
      <div className="cw-deco cw-piece cw-c-results-king" aria-hidden="true">&#9818;&#xFE0E;</div>
      <main className="cw-stage cw-c-results">
        {tag}
        {hero}
        <p className="cw-h2 cw-anim-rise" style={rise(200)}>{headline}</p>
        <section className="cw-sticker cw-c-results-panel cw-c-results-panel--tight cw-anim-rise" style={rise(300)} aria-label="Wins, losses and draws">
          <div
            className="cw-c-results-wld"
            role="img"
            aria-label={outcomes.map((o) => `${o.label.toLowerCase()} ${pct1(o.pct)}`).join(', ')}
          >
            {outcomes.filter((o) => o.n > 0).map((o, i) => (
              <span key={o.key} className={`is-${o.key}`} style={{ '--p': o.pct, '--i': i } as CSSProperties}>
                {o.pct >= 15 ? pct1(o.pct) : ''}
              </span>
            ))}
          </div>
          <div className="cw-c-results-legend">
            {outcomes.map((o) => (
              <div key={o.key}>
                <small><i className={`is-${o.key}`} />{o.label}</small>
                <b>{fmt(o.n)}</b>
                <em>{pct1(o.pct)}</em>
              </div>
            ))}
          </div>
        </section>
        <div className="cw-anim-rise" style={rise(400)}>{sidesBlock}</div>
        {endsBar && (
          <section className="cw-sticker cw-c-results-panel cw-c-results-panel--tight cw-anim-rise" style={rise(500)} aria-label="How your wins end">
            <div className="cw-c-results-head cw-c-results-head--tight"><h2>How your wins end</h2></div>
            {endsBar}
          </section>
        )}
        {meme}
      </main>
    </>
  );
}
