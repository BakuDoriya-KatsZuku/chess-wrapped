import type { CSSProperties, ReactNode } from 'react';
import type { CardProps } from '../story/types';
import type { Stats } from '../stats/types';
import { BonusTag, Meme } from '../story/chrome';
import { PLATFORM_NAME } from '../app/run';
import { cap, fmtN } from '../ui/format';
import './Versus.css';

type Side = NonNullable<Stats['versus']>['sides'][number];

/** 0 or 1 for the higher number, -1 on a tie. */
function higher(a: number, b: number): 0 | 1 | -1 {
  return a === b ? -1 : a > b ? 0 : 1;
}

interface Row {
  label: string;
  cells: [ReactNode, ReactNode];
  win: 0 | 1 | -1;
}

function buildRows(a: Side, b: Side): Row[] {
  const rows: Row[] = [
    { label: 'Games', cells: [fmtN(a.games), fmtN(b.games)], win: higher(a.games, b.games) },
    { label: 'Win %', cells: [`${a.winPct.toFixed(1)}%`, `${b.winPct.toFixed(1)}%`], win: higher(a.winPct, b.winPct) },
  ];
  if (a.peak || b.peak) {
    // Ratings from different speeds are not comparable, so only highlight when both are in the same speed.
    const same = a.peak && b.peak && a.peak.speed === b.peak.speed;
    const cell = (p: Side['peak']): ReactNode =>
      p ? (same ? p.rating : <>{p.rating} <small>{p.speed}</small></>) : '—';
    rows.push({
      label: same ? `${cap(a.peak!.speed)} peak` : 'Peak rating',
      cells: [cell(a.peak), cell(b.peak)],
      win: same ? higher(a.peak!.rating, b.peak!.rating) : -1,
    });
  }
  rows.push({ label: 'Top speed', cells: [cap(a.topSpeed), cap(b.topSpeed)], win: -1 });
  if (a.topOpening || b.topOpening) {
    rows.push({ label: 'Top opening', cells: [a.topOpening ?? '—', b.topOpening ?? '—'], win: -1 });
  }
  return rows;
}

const Cell = ({ win, children }: { win: boolean; children: ReactNode }) =>
  win ? <span className="cw-c-versus-win">{children}</span> : <>{children}</>;

export default function VersusCard({ stats, layout, line, tone }: CardProps) {
  if (!stats.versus) return null;
  const [a, b] = [...stats.versus.sides].sort((x, y) => (x.platform === y.platform ? 0 : x.platform === 'chesscom' ? -1 : 1));
  if (!a || !b) return null;

  const lead = b.share > a.share ? b : a;
  const rows = buildRows(a, b);
  const splitLabel = `${a.share}% of games on ${PLATFORM_NAME[a.platform]}, ${b.share}% on ${PLATFORM_NAME[b.platform]}`;

  const tags = (
    <div className="cw-tagrow">
      <span className="cw-eyebrow cw-tag">Site vs site</span>
      <BonusTag />
    </div>
  );
  const hero = <h1 className="cw-hero cw-c-versus-hero" tabIndex={-1}>{lead.share}%</h1>;
  const headline = `of your games were on ${PLATFORM_NAME[lead.platform]}.`;
  const split = (
    <div className="cw-c-versus-split" role="img" aria-label={splitLabel}>
      <div className="cw-c-versus-split__bar">
        {[a, b].map((s, i) => (
          <i key={s.platform} className={`is-${s.platform}`} style={{ flex: `${s.share} 1 0`, minWidth: "max-content" }}>
            {i === 0 && s.share >= 25 ? `${PLATFORM_NAME[s.platform]} ${s.share}%` : `${s.share}%`}
          </i>
        ))}
      </div>
    </div>
  );
  const meme = <Meme line={line} tone={tone} style={{ '--meme-delay': '1000ms' } as CSSProperties} />;

  if (layout === 'desktop') {
    const pa = a.peak;
    const pb = b.peak;
    const gapSame = pa && pb && pa.speed === pb.speed && pa.rating !== pb.rating;
    const [hi, lo] = gapSame ? (pa.rating > pb.rating ? [a, b] : [b, a]) : [a, b];
    const gap = gapSame ? Math.abs(pa.rating - pb.rating) : 0;
    return (
      <main className="cw-stage cw-c-versus">
        <div className="cw-c-versus-left">
          {tags}
          {hero}
          <p className="cw-h1 cw-c-versus-lead">{headline}</p>
          {meme}
        </div>
        <div className="cw-c-versus-right">
          {split}
          <div className="cw-c-versus-duo">
            {[a, b].map((s, i) => {
              return (
                <section key={s.platform} className={`cw-c-versus-side cw-c-versus-side--${s.platform}`} aria-label={PLATFORM_NAME[s.platform]}>
                  <p className="cw-c-versus-side__site">{PLATFORM_NAME[s.platform]}</p>
                  <p className="cw-c-versus-side__big">{fmtN(s.games)}</p>
                  <p className="cw-c-versus-side__cap">games &middot; @{s.username}</p>
                  <dl>
                    {rows.slice(1).map((row) => (
                      <div key={row.label} className="cw-c-versus-side__row">
                        <dt>{row.label}</dt>
                        <dd><Cell win={row.win === i}>{row.cells[i]}</Cell></dd>
                      </div>
                    ))}
                  </dl>
                </section>
              );
            })}
            <span className="cw-c-versus-vs" aria-hidden="true">VS</span>
          </div>
          {gapSame && pa && (
            <section className="cw-sticker cw-c-versus-gap">
              <b>+{gap}</b>
              <p>
                <strong>Same you, different rating pools.</strong>
                Your {PLATFORM_NAME[hi.platform]} {pa.speed} peak ({hi.peak?.rating}) sits {gap} above your {PLATFORM_NAME[lo.platform]} peak ({lo.peak?.rating}).
                The two sites rate on different scales.
              </p>
            </section>
          )}
        </div>
      </main>
    );
  }

  return (
    <>
      <div className="cw-deco cw-piece cw-c-versus-knight" aria-hidden="true">&#9822;&#xFE0E;</div>
      <main className="cw-stage cw-c-versus">
        {tags}
        {hero}
        <p className="cw-h2">{headline}</p>
        {split}
        <div className="cw-sticker cw-c-versus-cmp">
          <table>
            <caption className="cw-sr">{PLATFORM_NAME[a.platform]} versus {PLATFORM_NAME[b.platform]} in {stats.year}. Highlighted: the better number.</caption>
            <thead>
              <tr>
                <th scope="col"><span className="cw-sr">Stat</span></th>
                <th scope="col" className={`is-${a.platform}`}>{PLATFORM_NAME[a.platform]}</th>
                <th scope="col" className={`is-${b.platform}`}>{PLATFORM_NAME[b.platform]}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.label}>
                  <th scope="row">{row.label}</th>
                  <td><Cell win={row.win === 0}>{row.cells[0]}</Cell></td>
                  <td><Cell win={row.win === 1}>{row.cells[1]}</Cell></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {meme}
      </main>
    </>
  );
}
