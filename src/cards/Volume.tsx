import type { CSSProperties } from 'react';
import type { CardProps } from '../story/types';
import { monthName, monthShort } from '../data/year';
import { Meme } from '../story/chrome';
import { Odometer } from '../ui/Odometer';
import { PLATFORM_NAME } from '../app/run';
import { delay, fmtDay, fmtN } from '../ui/format';
import { beats, topShare } from './percentile';
import './Volume.css';

export default function VolumeCard({ stats, layout, line, tone }: CardProps) {
  const { games, hours, busiestDay, byMonth } = stats.volume;
  const hoursLabel = `${fmtN(Math.round(hours))} ${Math.round(hours) === 1 ? 'hour' : 'hours'} on the board.`;
  const days = hours / 24;
  const busiestLabel = busiestDay ? fmtDay(busiestDay.ms) : '';

  const pc = stats.percentiles;
  const gamesPct = pc?.games ?? null;
  const topMonthValue = Math.max(0, ...byMonth);
  const topMonth = topMonthValue > 0 ? byMonth.indexOf(topMonthValue) : -1;

  const tag = (
    <span className="cw-eyebrow cw-tag cw-anim-rise">{stats.inProgress ? 'Games so far' : 'Games played'}</span>
  );
  const hero = (
    <h1 className="cw-hero cw-c-volume-hero" data-len={Math.min(fmtN(games).length, 7)} tabIndex={-1}>
      <Odometer value={fmtN(games)} />
    </h1>
  );
  const meme = <Meme line={line} tone={tone} style={{ '--meme-delay': '1000ms' } as CSSProperties} />;

  if (layout === 'desktop') {
    const chartLabel = `Games per month. ${byMonth.map((n, m) => `${monthName(m)} ${fmtN(n)}`).join(', ')}.`
      + (topMonth >= 0 ? ` Busiest month ${monthName(topMonth)} with ${fmtN(topMonthValue)} games.` : '');
    return (
      <main className="cw-stage cw-c-volume">
        <div className="cw-c-volume-left">
          {tag}
          {hero}
          <p className="cw-h1 cw-c-volume-lead cw-anim-rise" style={delay(200)}>games. {hoursLabel}</p>
          {meme}
        </div>
        <div className="cw-c-volume-right">
          <section className="cw-sticker cw-c-volume-chart cw-anim-rise" style={delay(200)} aria-label="Games per month">
            <div className="cw-c-volume-chart__h">
              <h2>Every month</h2>
              <span>{stats.accounts.length > 1 ? 'Both sites' : PLATFORM_NAME[stats.accounts[0]?.platform ?? 'chesscom']}</span>
            </div>
            <div className="cw-c-volume-bars" role="img" aria-label={chartLabel}>
              {byMonth.map((n, m) => (
                <div key={m} className={`cw-c-volume-bar${m === topMonth ? ' is-top' : ''}${n === 0 ? ' is-zero' : ''}`}>
                  <span className="cw-c-volume-bar__v">{fmtN(n)}</span>
                  <div
                    className="cw-c-volume-bar__stack"
                    style={{ '--h': topMonthValue ? n / topMonthValue : 0, '--delay': `${300 + m * 50}ms` } as CSSProperties}
                  />
                  <span className="cw-c-volume-bar__m">{monthShort(m)}</span>
                </div>
              ))}
            </div>
          </section>
          <div className="cw-c-volume-tiles">
            {busiestDay && (
              <div className="cw-sticker cw-c-volume-tile">
                <b>{fmtN(busiestDay.games)}</b>
                <span>games on {busiestLabel}, your busiest day</span>
              </div>
            )}
            {hours >= 24 && (
              <div className="cw-sticker cw-c-volume-tile">
                <b>{days.toFixed(1)} days</b>
                <span>of chess, nonstop</span>
              </div>
            )}
            {gamesPct != null ? (
              <div className="cw-sticker cw-c-volume-tile cw-c-volume-tile--pink" data-component-id="volume-percentile">
                <b>Top {topShare(gamesPct)}%</b>
                <span>More games than {beats(gamesPct)}% of players</span>
              </div>
            ) : topMonth >= 0 && (
              <div className="cw-sticker cw-c-volume-tile cw-c-volume-tile--pink">
                <b>{monthShort(topMonth)}</b>
                <span>{fmtN(topMonthValue)} games, your busiest month</span>
              </div>
            )}
          </div>
          {gamesPct != null && pc?.source && <p className="cw-c-volume-bench">{pc.source}</p>}
        </div>
      </main>
    );
  }

  const split = stats.accounts.length > 1 && stats.accounts.every((a) => a.games > 0)
    ? stats.accounts.slice(0, 2)
    : null;
  const splitTotal = split ? split[0].games + split[1].games : 0;

  return (
    <>
      <div className="cw-deco cw-piece cw-c-volume-pawn" aria-hidden="true">&#9823;&#xFE0E;</div>
      {gamesPct != null && (
        <div className="cw-deco cw-c-volume-pct" role="img" aria-label={`${beats(gamesPct)}% of players played fewer games than you`}>
          <b>{beats(gamesPct)}%</b><span>of players<br />played less</span>
        </div>
      )}
      <main className="cw-stage cw-c-volume">
        {tag}
        {hero}
        <p className="cw-h2 cw-anim-rise" style={delay(200)}>games. {hoursLabel}</p>
        {(busiestDay || hours >= 24) && (
          <div className="cw-c-volume-tiles">
            {busiestDay && (
              <div className="cw-sticker cw-c-volume-tile">
                <b>{fmtN(busiestDay.games)}</b>
                <span>games on {busiestLabel}, your busiest day</span>
              </div>
            )}
            {hours >= 24 && (
              <div className="cw-sticker cw-c-volume-tile">
                <b>{days.toFixed(1)}</b>
                <span>days, nonstop, if played in one go</span>
              </div>
            )}
          </div>
        )}
        {split && (
          <div
            className="cw-c-volume-split"
            role="img"
            aria-label={split.map((a) => `${PLATFORM_NAME[a.platform]} ${fmtN(a.games)} games`).join(', ')}
          >
            <div className="cw-c-volume-split__bar">
              {split.map((a) => (
                <i key={a.platform} className={`is-${a.platform}`} style={{ width: `${(a.games / splitTotal) * 100}%` }} />
              ))}
            </div>
            <div className="cw-c-volume-split__lbl" aria-hidden="true">
              {split.map((a) => <span key={a.platform}>{PLATFORM_NAME[a.platform]} {fmtN(a.games)}</span>)}
            </div>
          </div>
        )}
        {gamesPct != null && pc?.source && <p className="cw-c-volume-bench">{pc.source}</p>}
        {meme}
      </main>
    </>
  );
}
