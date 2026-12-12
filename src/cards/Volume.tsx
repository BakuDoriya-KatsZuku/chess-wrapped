import type { CSSProperties } from 'react';
import type { CardProps } from '../story/types';
import { monthName, monthShort } from '../data/year';
import { Meme } from '../story/chrome';
import { Odometer } from '../ui/Odometer';
import './Volume.css';

const fmt = (n: number) => n.toLocaleString('en-US');
const SITE = { chesscom: 'Chess.com', lichess: 'Lichess' } as const;

export default function VolumeCard({ stats, layout, line, tone }: CardProps) {
  const { games, hours, busiestDay, byMonth } = stats.volume;
  const hoursLabel = `${fmt(Math.round(hours))} ${Math.round(hours) === 1 ? 'hour' : 'hours'} on the board.`;
  const days = hours / 24;
  const busiest = busiestDay ? new Date(busiestDay.ms) : null;
  const busiestLabel = busiest ? `${monthShort(busiest.getMonth())} ${busiest.getDate()}` : '';

  const topMonthValue = Math.max(0, ...byMonth);
  const topMonth = topMonthValue > 0 ? byMonth.indexOf(topMonthValue) : -1;

  const tag = (
    <span className="cw-eyebrow cw-tag cw-anim-rise">{stats.inProgress ? 'Games so far' : 'Games played'}</span>
  );
  const hero = (
    <h1 className="cw-hero cw-c-volume-hero" data-len={Math.min(fmt(games).length, 7)} tabIndex={-1}>
      <Odometer value={fmt(games)} />
    </h1>
  );
  const rise = (ms: number) => ({ '--delay': `${ms}ms` }) as CSSProperties;
  const meme = <Meme line={line} tone={tone} style={{ '--meme-delay': '1000ms' } as CSSProperties} />;

  if (layout === 'desktop') {
    const chartLabel = `Games per month. ${byMonth.map((n, m) => `${monthName(m)} ${fmt(n)}`).join(', ')}.`
      + (topMonth >= 0 ? ` Busiest month ${monthName(topMonth)} with ${fmt(topMonthValue)} games.` : '');
    return (
      <main className="cw-stage cw-c-volume">
        <div className="cw-c-volume-left">
          {tag}
          {hero}
          <p className="cw-h1 cw-c-volume-lead cw-anim-rise" style={rise(200)}>games. {hoursLabel}</p>
          {meme}
        </div>
        <div className="cw-c-volume-right">
          <section className="cw-sticker cw-c-volume-chart cw-anim-rise" style={rise(200)} aria-label="Games per month">
            <div className="cw-c-volume-chart__h">
              <h2>Every month</h2>
              <span>{stats.accounts.length > 1 ? 'Both sites' : SITE[stats.accounts[0]?.platform ?? 'chesscom']}</span>
            </div>
            <div className="cw-c-volume-bars" role="img" aria-label={chartLabel}>
              {byMonth.map((n, m) => (
                <div key={m} className={`cw-c-volume-bar${m === topMonth ? ' is-top' : ''}${n === 0 ? ' is-zero' : ''}`}>
                  <span className="cw-c-volume-bar__v">{fmt(n)}</span>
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
                <b>{fmt(busiestDay.games)}</b>
                <span>games on {busiestLabel}, your busiest day</span>
              </div>
            )}
            {hours >= 24 && (
              <div className="cw-sticker cw-c-volume-tile">
                <b>{days.toFixed(1)} days</b>
                <span>of chess, nonstop</span>
              </div>
            )}
            {topMonth >= 0 && (
              <div className="cw-sticker cw-c-volume-tile cw-c-volume-tile--pink">
                <b>{monthShort(topMonth)}</b>
                <span>{fmt(topMonthValue)} games, your busiest month</span>
              </div>
            )}
          </div>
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
      <main className="cw-stage cw-c-volume">
        {tag}
        {hero}
        <p className="cw-h2 cw-anim-rise" style={rise(200)}>games. {hoursLabel}</p>
        {(busiestDay || hours >= 24) && (
          <div className="cw-c-volume-tiles">
            {busiestDay && (
              <div className="cw-sticker cw-c-volume-tile">
                <b>{fmt(busiestDay.games)}</b>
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
            aria-label={split.map((a) => `${SITE[a.platform]} ${fmt(a.games)} games`).join(', ')}
          >
            <div className="cw-c-volume-split__bar">
              {split.map((a) => (
                <i key={a.platform} className={`is-${a.platform}`} style={{ width: `${(a.games / splitTotal) * 100}%` }} />
              ))}
            </div>
            <div className="cw-c-volume-split__lbl" aria-hidden="true">
              {split.map((a) => <span key={a.platform}>{SITE[a.platform]} {fmt(a.games)}</span>)}
            </div>
          </div>
        )}
        {meme}
      </main>
    </>
  );
}
