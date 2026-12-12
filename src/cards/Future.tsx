import type { CSSProperties, ReactNode } from 'react';
import type { CardProps } from '../story/types';
import type { RatingLine, Stats } from '../stats/types';
import type { FutureStats } from '../stats/sections';
import { Meme } from '../story/chrome';
import { PLATFORM_NAME } from '../app/run';
import { monthShort } from '../data/year';
import { delay, fmtN, fmtSigned } from '../ui/format';
import './kit.css';
import './Future.css';

const MAX_POINTS = 40;
const MAX_TIPS = 3;
const GLYPHS = ['♝', '♛', '♞', '♜'];

interface Dims { w: number; h: number; left: number; right: number; top: number; bottom: number }
const MOBILE: Dims = { w: 342, h: 96, left: 8, right: 334, top: 12, bottom: 76 };
const DESKTOP: Dims = { w: 572, h: 170, left: 8, right: 564, top: 16, bottom: 148 };
const f1 = (n: number) => n.toFixed(1);

const hourName = (h: number) => {
  const x = ((h % 24) + 24) % 24;
  return { n: x % 12 === 0 ? 12 : x % 12, ap: x < 12 ? 'AM' : 'PM' };
};
/** 0 -> "12-4 AM", 22 -> "10 PM-2 AM". */
export function blockLabel(start: number): string {
  const a = hourName(start);
  const b = hourName(start + 4);
  return a.ap === b.ap ? `${a.n}-${b.n} ${b.ap}` : `${a.n} ${a.ap}-${b.n} ${b.ap}`;
}

const sentence = (t: string) => (/[.!?]$/.test(t.trim()) ? t.trim() : `${t.trim()}.`);

function sample<T>(items: T[], max: number): T[] {
  if (items.length <= max) return items;
  const out: T[] = [];
  for (let i = 0; i < max - 1; i++) out.push(items[Math.round((i * (items.length - 1)) / (max - 1))]);
  out.push(items[items.length - 1]);
  return out;
}

interface ChartProps { stats: Stats; p: NonNullable<FutureStats['prediction']>; whatIf: number | null; desktop: boolean; alt: string }

function Chart({ stats, p, whatIf, desktop, alt }: ChartProps) {
  const d = desktop ? DESKTOP : MOBILE;
  const line: RatingLine | undefined = stats.rating.lines.find((l) => l.platform === p.platform && l.speed === p.speed);
  const pts = sample(line?.points ?? [], MAX_POINTS);
  const t0 = pts.length > 0 ? pts[0].ms : new Date(stats.year, 0, 1).getTime();
  const nowMs = pts.length > 0 ? pts[pts.length - 1].ms : t0;
  const t1 = new Date(stats.year + 1, 11, 31).getTime();
  const span = Math.max(t1 - t0, 1);
  const x = (ms: number) => d.left + ((d.right - d.left) * (Math.min(Math.max(ms, t0), t1) - t0)) / span;

  const vals = [...pts.map((q) => q.rating), p.from, p.to, ...(whatIf != null ? [whatIf] : [])];
  const lo = Math.min(...vals);
  const hi = Math.max(...vals);
  const pad = Math.max(10, (hi - lo) * 0.12);
  const y = (r: number) => d.bottom - ((d.bottom - d.top) * (r - (lo - pad))) / (hi + pad - (lo - pad));

  const xNow = x(nowMs);
  const gridY = [0.25, 0.5, 0.75].map((k) => d.top + (d.bottom - d.top) * k);
  const first = pts.length > 0 ? new Date(pts[0].ms) : new Date(stats.year, 0, 1);
  const label = (m: Date) => `${monthShort(m.getMonth()).toUpperCase()} ${String(m.getFullYear()).slice(2)}`;

  return (
    <svg className="cw-c-future-chart" viewBox={`0 0 ${d.w} ${d.h}`} width={d.w} height={d.h} role="img" aria-label={alt}>
      {gridY.map((gy) => <line key={gy} x1={d.left} x2={d.right} y1={gy} y2={gy} stroke="var(--cw-paper)" strokeOpacity="0.15" strokeWidth="1" />)}
      {pts.length > 1 && (
        <polyline
          className="cw-c-future-actual"
          pathLength={1}
          points={pts.map((q) => `${f1(x(q.ms))},${f1(y(q.rating))}`).join(' ')}
          fill="none" stroke="var(--cw-paper)" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round"
        />
      )}
      <path className="cw-c-future-proj" d={`M${f1(xNow)},${f1(y(p.from))} L${f1(d.right)},${f1(y(p.to))}`} fill="none" stroke="var(--cw-lime)" strokeWidth="4" strokeDasharray="2 9" strokeLinecap="round" />
      {whatIf != null && (
        <>
          <line x1={f1(xNow)} x2={f1(xNow)} y1={f1(y(p.from))} y2={f1(y(whatIf))} stroke="var(--cw-cyan)" strokeWidth="2" strokeDasharray="3 4" />
          <circle className="cw-c-future-pt" cx={f1(xNow)} cy={f1(y(whatIf))} r="6" fill="var(--cw-ink)" stroke="var(--cw-cyan)" strokeWidth="3" />
        </>
      )}
      <circle cx={f1(xNow)} cy={f1(y(p.from))} r="6" fill="var(--cw-paper)" stroke="var(--cw-ink)" strokeWidth="2" />
      <circle className="cw-c-future-pt" cx={f1(d.right)} cy={f1(y(p.to))} r="9" fill="var(--cw-lime)" stroke="var(--cw-ink)" strokeWidth="3" />
      {xNow - d.left > 60 && <text className="cw-c-future-tick" x={d.left} y={d.h - 4}>{label(first)}</text>}
      <text className="cw-c-future-tick" x={f1(Math.min(Math.max(xNow, d.left + 24), d.right - 24))} y={d.h - 4} textAnchor="middle">NOW</text>
      <text className="cw-c-future-tick" x={d.right} y={d.h - 4} textAnchor="end">{label(new Date(stats.year + 1, 11, 1))}</text>
    </svg>
  );
}

export default function FutureCard({ stats, layout, line, tone }: CardProps) {
  const f = stats.future;
  if (!f) return null;
  const desktop = layout === 'desktop';
  const next = stats.year + 1;
  const tips = f.tips.slice(0, MAX_TIPS);
  const pred = f.prediction;
  const what = f.whatIf && Number.isFinite(f.whatIf.rating) ? f.whatIf : null;
  const scope = pred ? `${PLATFORM_NAME[pred.platform]} ${pred.speed}` : '';
  const delta = pred ? pred.to - pred.from : 0;

  const heroText = pred ? fmtN(pred.to) : String(tips.length);
  const alt = pred
    ? `${scope} rating: ${fmtN(pred.from)} now, projected ${fmtN(pred.to)} by December ${next}${what ? `. What if: ${fmtN(what.rating)} now without games in the ${blockLabel(what.blockStart)} block` : ''}.`
    : '';

  const eyebrow = <p className="cw-eyebrow cw-tag cw-anim-rise">Your {next}</p>;
  const hero = (
    <p className="cw-c-future-hero cw-anim-pop" style={{ '--delay': '200ms' } as CSSProperties} tabIndex={-1}>
      {heroText}
    </p>
  );

  const chart = pred && <Chart stats={stats} p={pred} whatIf={what ? what.rating : null} desktop={desktop} alt={alt} />;
  const tipList = (
    <ol className="cw-c-future-tips" aria-label={`${tips.length === 1 ? 'Tip' : 'Tips'} for ${next}`}>
      {tips.map((t, i) => (
        <li key={t.key} className="cw-c-future-tip" style={delay(600 + i * 120)}>
          <span><b>{sentence(t.title)}</b> {t.detail}</span>
        </li>
      ))}
    </ol>
  );
  const whatIfBox: ReactNode = what && (
    <div className="cw-c-future-whatif cw-anim-rise" style={delay(900)} aria-label="What if">
      <span className="cw-c-future-body"><b>What if</b> you skipped the {blockLabel(what.blockStart)} block? You would be</span>
      <span className="cw-c-future-big">{fmtN(what.rating)}</span>
    </div>
  );
  const study = f.study.length > 0 && (
    <section className="cw-c-future-panel cw-anim-rise" style={delay(900)} aria-label="Study list">
      <span className="cw-c-future-k">Study these</span>
      <ul className="cw-c-future-study" aria-label="Players to study">
        {f.study.slice(0, 3).map((s, i) => (
          <li key={s.name}>
            <span className="cw-c-future-glyph cwa-glyph" aria-hidden="true">{GLYPHS[i % GLYPHS.length]}&#xFE0E;</span>
            <span className="cw-c-future-sname"><b>{s.name}</b><span>{s.why}</span></span>
          </li>
        ))}
      </ul>
    </section>
  );

  if (desktop) {
    return (
      <main className="cw-stage cw-c-future-stage">
        <div className="cw-c-future-l">
          {eyebrow}
          <h1 className="cw-c-future-head cw-anim-rise" style={delay(80)} tabIndex={-1}>
            {pred ? `At this pace, Dec ${next}:` : `${tips.length === 1 ? 'One thing' : `${tips.length} things`} to fix:`}
          </h1>
          {pred ? hero : null}
          {pred && (
            <p className="cw-c-future-body cw-c-future-glass cw-anim-rise" style={delay(300)}>
              {scope}. You are {fmtN(pred.from)} today, {fmtSigned(delta)} by then.
            </p>
          )}
          <Meme line={line} tone={tone} />
        </div>
        <div className="cw-c-future-r">
          {chart && <section className="cw-c-future-panel cw-c-future-panel--ink" aria-label="Rating projection">{chart}</section>}
          {whatIfBox}
          <div className={`cw-c-future-duo${study ? '' : ' is-one'}`}>
            <section aria-label="Tips">{tipList}</section>
            {study}
          </div>
        </div>
      </main>
    );
  }
  return (
    <main className="cw-stage cw-c-future-stage">
      {eyebrow}
      <div className="cw-c-future-heroline cw-anim-rise" style={delay(100)}>
        {hero}
        <span className="cw-c-future-cap">
          {pred ? <>{scope}<br />by Dec {next}</> : tips.length === 1 ? 'thing to fix before the year starts.' : 'things to fix before the year starts.'}
        </span>
      </div>
      {chart}
      {tipList}
      {whatIfBox}
      <Meme line={line} tone={tone} />
    </main>
  );
}
