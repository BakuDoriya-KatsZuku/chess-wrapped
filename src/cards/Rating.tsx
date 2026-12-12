import type { CSSProperties } from 'react';
import type { CardProps } from '../story/types';
import type { RatingLine, Stats } from '../stats/types';
import { Meme } from '../story/chrome';
import { monthName, monthShort } from '../data/year';
import { Hero } from './kit';
import { PLATFORM_NAME } from '../app/run';
import { delay, fmtDay, fmtN, fmtSigned } from '../ui/format';
import './kit.css';
import './Rating.css';

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const DAY_MS = 86_400_000;

interface Dims { w: number; h: number; left: number; right: number; top: number; bottom: number; r: number; labelH: number }
const MOBILE: Dims = { w: 306, h: 184, left: 40, right: 296, top: 18, bottom: 162, r: 4.5, labelH: 20 };
const DESKTOP: Dims = { w: 543, h: 330, left: 48, right: 532, top: 26, bottom: 306, r: 6, labelH: 22 };
const CHAR_W = 7.8; // 13px mono

const f1 = (n: number) => n.toFixed(1);

function niceStep(span: number): number {
  return [50, 100, 200, 250, 500, 1000].find((s) => span / s <= 5) ?? 1000;
}

function lineText(l: RatingLine): string {
  return (
    `${PLATFORM_NAME[l.platform]} ${l.speed} rating went from ${l.start} to ${l.end}` +
    `${l.net === 0 ? '' : l.net > 0 ? `, up ${l.net}` : `, down ${Math.abs(l.net)}`}. ` +
    `Low ${l.low.rating} on ${fmtDay(l.low.ms)}. Peak ${l.peak.rating} on ${fmtDay(l.peak.ms)}.`
  );
}

function Chart({ stats, desktop }: { stats: Stats; desktop: boolean }) {
  const d = desktop ? DESKTOP : MOBILE;
  const { lines, bestMonth } = stats.rating;
  const t0 = new Date(stats.year, 0, 1).getTime();
  const lastMs = Math.max(...lines.flatMap((l) => l.points.map((p) => p.ms)), t0 + DAY_MS);
  const t1 = stats.inProgress ? lastMs : new Date(stats.year + 1, 0, 1).getTime();
  const x = (ms: number) => d.left + ((d.right - d.left) * (Math.min(ms, t1) - t0)) / (t1 - t0);

  const all = lines.flatMap((l) => [l.low.rating, l.peak.rating, l.start, l.end]);
  const lo = Math.min(...all);
  const hi = Math.max(...all);
  const pad = Math.max(10, (hi - lo) * 0.08);
  const dLo = lo - pad;
  const dHi = hi + pad;
  const y = (r: number) => d.bottom - ((d.bottom - d.top) * (r - dLo)) / (dHi - dLo);
  const step = niceStep(dHi - dLo);
  const ticks: number[] = [];
  for (let v = Math.ceil(dLo / step) * step; v <= dHi; v += step) ticks.push(v);

  const months = Array.from({ length: 12 }, (_, m) => m).filter((m) => new Date(stats.year, m, 1).getTime() < t1);
  const monthMid = (m: number) => {
    const a = new Date(stats.year, m, 1).getTime();
    const b = Math.min(new Date(stats.year, m + 1, 1).getTime(), t1);
    return x((a + b) / 2);
  };

  let band: { x: number; w: number } | null = null;
  if (bestMonth) {
    const a = new Date(stats.year, bestMonth.month, 1).getTime();
    const b = new Date(stats.year, bestMonth.month + 1, 1).getTime();
    if (a < t1) band = { x: x(a), w: x(b) - x(a) };
  }
  const bandLabel = desktop
    ? `Best month: ${bestMonth ? monthShort(bestMonth.month) : ''}${bestMonth?.net != null ? `, ${fmtSigned(bestMonth.net)}` : ''}`
    : 'Best month';

  const label = (text: string, cx: number, cy: number, side: 'left' | 'right' | 'below-left') => {
    const w = text.length * CHAR_W + 14;
    let rx = side === 'right' ? cx + d.r + 3.5 : cx - d.r - 3.5 - w;
    if (side === 'right' && rx + w > d.w) rx = cx - d.r - 3.5 - w;
    if (side === 'left' && rx < d.left) rx = cx + d.r + 3.5;
    const ry = side === 'below-left' ? cy + 11 : Math.min(Math.max(cy - d.labelH / 2, d.top - 4), d.bottom + 4 - d.labelH);
    return { w, rx, ry };
  };

  const alt =
    `${lines.some((l) => l.speed !== lines[0].speed) ? 'Rating' : `${cap(lines[0].speed)} rating`} through ${stats.year}. ` +
    lines.map(lineText).join(' ') +
    (bestMonth ? ` Best month ${monthName(bestMonth.month)}.` : '');

  return (
    <svg className="cw-c-rating-chart" viewBox={`0 0 ${d.w} ${d.h}`} role="img" aria-label={alt}>
      {band && <rect className="cw-c-rating-band" x={f1(band.x)} y={d.top} width={f1(band.w)} height={d.bottom - d.top} rx={4} />}
      {ticks.map((v) => (
        <g key={v}>
          <line className="cw-c-rating-grid" x1={d.left} x2={d.right} y1={f1(y(v))} y2={f1(y(v))} />
          <text className="cw-c-rating-ylab" x={d.left - 8} y={y(v) + 4} textAnchor="end">{v}</text>
        </g>
      ))}
      {months.map((m) => (
        <text key={m} className={`cw-c-rating-xlab${bestMonth?.month === m ? ' is-best' : ''}`} x={f1(monthMid(m))} y={d.h - 4} textAnchor="middle">
          {desktop ? monthShort(m) : monthShort(m).charAt(0)}
        </text>
      ))}
      {[...lines].reverse().map((l) => (
        <path
          key={`${l.platform}-${l.speed}`}
          className={`cw-c-rating-line cw-c-rating-line--${l.platform === 'chesscom' ? 'cc' : 'li'}`}
          pathLength={1}
          d={l.points.map((p, i) => `${i ? 'L' : 'M'}${f1(x(p.ms))},${f1(y(p.rating))}`).join('')}
        />
      ))}
      {lines.map((l, li) => {
        const first = l.points[0];
        const last = l.points[l.points.length - 1];
        const cls = l.platform === 'chesscom' ? 'cc' : 'li';
        const mk = (kind: 'low' | 'peak' | 'end' | 'start', i: number, ms: number, rating: number, text: string | null, side: 'left' | 'right' | 'below-left') => {
          const cx = x(ms);
          const cy = y(rating);
          const lab = text ? label(text, cx, cy, side) : null;
          return (
            <g key={kind} className={`cw-c-rating-mk cw-c-rating-mk--${kind} cw-c-rating-mk--${cls}`} style={{ '--i': li * 4 + i } as CSSProperties}>
              {lab && text && (
                <>
                  <rect className="cw-c-rating-mkbg" x={f1(lab.rx)} y={f1(lab.ry)} width={f1(lab.w)} height={d.labelH} rx={6} />
                  <text x={f1(lab.rx + 7)} y={f1(lab.ry + d.labelH / 2 + 4.7)} fontSize={13}>{text}</text>
                </>
              )}
              <circle cx={f1(cx)} cy={f1(cy)} r={d.r} />
            </g>
          );
        };
        return (
          <g key={`${l.platform}-${l.speed}`}>
            {mk('low', 0, l.low.ms, l.low.rating, desktop ? `Low ${l.low.rating} · ${fmtDay(l.low.ms)}` : String(l.low.rating), 'right')}
            {mk('peak', 1, l.peak.ms, l.peak.rating, desktop ? `Peak ${l.peak.rating} · ${fmtDay(l.peak.ms)}` : String(l.peak.rating), 'left')}
            {last && mk('end', 2, last.ms, l.end, desktop ? String(l.end) : null, 'below-left')}
            {first && mk('start', 3, first.ms, l.start, null, 'right')}
          </g>
        );
      })}
      {band && (
        <text className="cw-c-rating-bandlab" x={f1(Math.min(band.x + band.w + 18, d.right))} y={d.top - 4} textAnchor="end">{bandLabel}</text>
      )}
    </svg>
  );
}

export default function RatingCard({ stats, layout, line, tone }: CardProps) {
  const desktop = layout === 'desktop';
  const { lines, bestMonth } = stats.rating;
  if (lines.length === 0) return <main className="cw-stage"><Meme line={line} tone={tone} /></main>;

  const primary = lines.find((l) => l.platform === stats.mainPlatform) ?? lines[0];
  const other = lines.find((l) => l !== primary) ?? null;
  const sameSpeed = lines.every((l) => l.speed === lines[0].speed);
  const title = sameSpeed ? `${cap(lines[0].speed)} rating` : 'Rating';

  const otherText = other &&
    (other.net > 0 ? `${PLATFORM_NAME[other.platform]} added ${fmtSigned(other.net)}` :
      other.net < 0 ? `${PLATFORM_NAME[other.platform]} lost ${Math.abs(other.net)}` :
        `${PLATFORM_NAME[other.platform]} stayed level`) + (other.speed !== primary.speed ? ` in ${other.speed}` : '') + '.';

  const bestSub = bestMonth && (
    `Best month: ${monthName(bestMonth.month)}. ${Math.round(bestMonth.winPct)}% wins` +
    (bestMonth.net != null ? `, ${fmtSigned(bestMonth.net)} on ${PLATFORM_NAME[primary.platform]}` : '') + '.'
  );

  const eyebrow = <span className="cw-eyebrow cw-tag cw-anim-rise">Rating journey</span>;
  const hero = (
    <>
      <Hero text={fmtSigned(primary.net)} />
      <p className="cw-h2 cw-anim-rise" style={delay(200)}>
        on {PLATFORM_NAME[primary.platform]} {primary.speed}. {otherText}
      </p>
    </>
  );

  const chartPanel = (
    <section className="cw-sticker cw-sticker--ink cwb-panel cw-c-rating-panel cw-anim-rise" style={delay(desktop ? 200 : 300)} aria-label={`${title}${lines.length > 1 ? ' on both sites' : ''}`}>
      <div className="cwb-panel-head">
        <h2 className="cwb-panel-title">{title}{desktop && lines.length > 1 ? ', both sites' : ''}</h2>
        <p className="cw-c-rating-legend" aria-hidden="true">
          {lines.map((l) => (
            <span key={`${l.platform}-${l.speed}`}>
              <i style={{ background: l.platform === 'chesscom' ? 'var(--cw-chesscom)' : 'var(--cw-lichess)' }} />
              {PLATFORM_NAME[l.platform]}{sameSpeed ? '' : ` ${l.speed}`}
            </span>
          ))}
        </p>
      </div>
      <Chart stats={stats} desktop={desktop} />
      {!desktop && <Table lines={lines} sameSpeed={sameSpeed} desktop={false} />}
    </section>
  );

  const queen = <div className="cw-deco cw-piece cw-c-rating-queen" aria-hidden="true">&#9819;&#xFE0E;</div>;

  if (desktop) {
    return (
      <>
        {queen}
        <main className="cw-stage">
          <div className="cwb-col cwb-col--left">
            {eyebrow}
            {hero}
            {bestSub && <p className="cwb-sub cw-anim-rise" style={delay(300)}>{bestSub}</p>}
            <Meme line={line} tone={tone} />
          </div>
          <div className="cwb-col cwb-col--right cw-c-rating-right">
            {chartPanel}
            <section className="cw-sticker cw-sticker--ink cw-c-rating-detail cw-anim-rise" style={delay(400)} aria-label="Rating milestones">
              <Table lines={lines} sameSpeed={sameSpeed} desktop />
            </section>
          </div>
        </main>
      </>
    );
  }
  return (
    <>
      {queen}
      <main className="cw-stage cwb-stage">
        {eyebrow}
        {hero}
        {chartPanel}
        <Meme line={line} tone={tone} />
      </main>
    </>
  );
}

function Table({ lines, sameSpeed, desktop }: { lines: RatingLine[]; sameSpeed: boolean; desktop: boolean }) {
  const cell = (value: number, ms: number) => (
    <td>
      {value}
      {desktop && (<><br /><small>{fmtDay(ms)}</small></>)}
    </td>
  );
  const table = (
    <table className="cw-c-rating-table">
      <thead>
        <tr>
          <th scope="col"><span className="cw-sr">Site</span></th>
          <th scope="col">Start</th>
          <th scope="col">Low</th>
          <th scope="col">Peak</th>
          <th scope="col">End</th>
          <th scope="col">Net</th>
        </tr>
      </thead>
      <tbody>
        {lines.map((l) => {
          const first = l.points[0]?.ms ?? l.low.ms;
          const last = l.points[l.points.length - 1]?.ms ?? l.peak.ms;
          return (
            <tr key={`${l.platform}-${l.speed}`}>
              <td>
                <span className={`cw-chip cw-chip--${l.platform}`}>
                  <span className="cw-chip__dot" aria-hidden="true" />
                  {PLATFORM_NAME[l.platform]}
                </span>
                {!sameSpeed && <small className="cw-c-rating-speed">{l.speed}</small>}
              </td>
              {cell(l.start, first)}
              {cell(l.low.rating, l.low.ms)}
              {cell(l.peak.rating, l.peak.ms)}
              {cell(l.end, last)}
              <td className="cw-c-rating-net">{fmtSigned(l.net)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
  const notes = lines.filter((l) => l.secondary != null);
  return (
    <>
      {table}
      {notes.length > 0 && (
        <ul className="cw-c-rating-notes" aria-label="Second speed">
          {notes.map((l) => {
            const sec = l.secondary as NonNullable<RatingLine['secondary']>;
            return (
              <li key={`${l.platform}-${sec.speed}`}>
                {lines.length > 1 ? `${PLATFORM_NAME[l.platform]} ` : ''}{cap(sec.speed)}: <b className={sec.net < 0 ? 'is-neg' : undefined}>{fmtSigned(sec.net)}</b> over {fmtN(sec.games)} games
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
