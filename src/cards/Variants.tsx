import type { CSSProperties, ReactNode } from 'react';
import type { CardProps } from '../story/types';
import type { VariantsStats } from '../stats/sections';
import { BonusTag, Meme } from '../story/chrome';
import { PLATFORM_NAME } from '../app/run';
import { Hero } from './kit';
import { delay, fmtN } from '../ui/format';
import './kit.css';
import './CardsA.css';
import './Variants.css';

type Item = VariantsStats['list'][number];
const MAX_CARDS = 3;

const G = ({ c }: { c: string }) => <span className="cwa-glyph" aria-hidden="true">{c}&#xFE0E;</span>;

/** Square art per variant (mockup: Chess960 fan, Atomic blast, Crazyhouse drop). Others get a piece or a symbol. */
function art(key: string, desktop: boolean): { cls: string; node: ReactNode } {
  switch (key) {
    case 'chess960':
      return desktop
        ? {
            cls: 'cw-c-variants-vis--960 cw-c-variants-vis--wide',
            node: (
              <div className="cw-c-variants-rank" aria-hidden="true">
                {['♝', '♜', '♞', '♚', '♛', '♞', '♜', '♝'].map((p, i) => <span key={i} className="cwa-glyph">{p}&#xFE0E;</span>)}
                {['♝', '♜', '♞', '♚', '♛', '♞', '♜', '♝'].map((p, i) => <span key={i + 8} className="cwa-glyph cw-c-variants-pw">{p}&#xFE0E;</span>)}
              </div>
            ),
          }
        : {
            cls: 'cw-c-variants-vis--960',
            node: (
              <div className="cw-c-variants-fan" aria-hidden="true">
                <span className="cwa-glyph">♜&#xFE0E;</span><span className="cwa-glyph">♚&#xFE0E;</span><span className="cwa-glyph">♞&#xFE0E;</span>
              </div>
            ),
          };
    case 'atomic':
      return {
        cls: 'cw-c-variants-vis--atomic',
        node: (
          <svg viewBox="0 0 64 64" aria-hidden="true">
            <path className="cw-c-variants-boom" d="M32 3l5 13 11-8-3 13 14-1-10 10 12 7-14 3 6 12-13-5-2 14-6-12-8 11-1-14-13 5 7-12-13-5 13-5-8-11 14 3-1-14 10 9z" fill="var(--cw-yellow)" stroke="var(--cw-ink)" strokeWidth="2.5" strokeLinejoin="round" />
            <circle cx="32" cy="33" r="11" fill="var(--cw-orange)" stroke="var(--cw-ink)" strokeWidth="2.5" />
            <text x="32" y="35" textAnchor="middle" dominantBaseline="middle" fontSize="16" fontFamily="DejaVu Sans, Segoe UI Symbol, Noto Sans Symbols 2, sans-serif" fill="var(--cw-ink)">♞&#xFE0E;</text>
          </svg>
        ),
      };
    case 'crazyhouse':
      return {
        cls: 'cw-c-variants-vis--zh',
        node: (
          <div className="cw-c-variants-drop" aria-hidden="true">
            <span className="cwa-glyph">♞&#xFE0E;</span><i /><b>+1</b>
          </div>
        ),
      };
    case 'kingofthehill':
      return { cls: 'cw-c-variants-vis--yellow', node: <span className="cw-c-variants-sym"><G c="♚" /></span> };
    case 'threecheck':
      return { cls: 'cw-c-variants-vis--lime', node: <span className="cw-c-variants-sym">+3</span> };
    case 'antichess':
      return { cls: 'cw-c-variants-vis--orange', node: <span className="cw-c-variants-sym"><G c="♟" /></span> };
    case 'horde':
      return { cls: 'cw-c-variants-vis--violet', node: <span className="cw-c-variants-sym cw-c-variants-sym--sm"><G c="♟" /><G c="♟" /><G c="♟" /></span> };
    case 'racingkings':
      return { cls: 'cw-c-variants-vis--cyan', node: <span className="cw-c-variants-sym"><G c="♚" /></span> };
    case 'bughouse':
      return { cls: 'cw-c-variants-vis--lime', node: <span className="cw-c-variants-sym cw-c-variants-sym--sm"><G c="♞" /><G c="♞" /></span> };
    default:
      return { cls: 'cw-c-variants-vis--paper', node: <span className="cw-c-variants-sym">?</span> };
  }
}

const norm = (v: string) => v.toLowerCase().replace(/[^a-z0-9]/g, '');
const score = (n: number) => Math.round(n);

function VariantCard({ v, i, desktop }: { v: Item; i: number; desktop: boolean }) {
  const a = art(norm(v.variant), desktop);
  const rows: Array<{ side: string; pct: number; color: string }> = [];
  if (v.scoreWhite != null) rows.push({ side: 'White', pct: v.scoreWhite, color: 'var(--cw-paper)' });
  if (v.scoreBlack != null) rows.push({ side: 'Black', pct: v.scoreBlack, color: 'var(--cw-ink)' });
  const alt = `${v.label}: ${fmtN(v.games)} ${v.games === 1 ? 'game' : 'games'}, ${v.wins} won, ${v.draws} drawn, ${v.losses} lost${rows.map((r) => `, ${score(r.pct)}% score as ${r.side}`).join('')}`;
  const site = v.platforms.length === 1 ? PLATFORM_NAME[v.platforms[0]] : null;
  return (
    <article className="cwa-panel cw-c-variants-card cw-anim-rise" style={delay(250 + i * 150)} aria-label={alt}>
      <div className={`cw-c-variants-vis ${a.cls}${site ? ' has-site' : ''}`}>
        <div className="cw-c-variants-art">{a.node}</div>
        {site && <span className={`cw-c-variants-site cw-c-variants-site--${v.platforms[0]}`}>{site}</span>}
      </div>
      <div className="cw-c-variants-body">
        <div className="cw-c-variants-head">
          <p className="cw-c-variants-name">
            {v.label}
          </p>
          <p className="cw-c-variants-games"><b>{fmtN(v.games)}</b> {v.games === 1 ? 'game' : 'games'}</p>
        </div>
        {rows.length > 0 && (
          <div className="cw-c-variants-rows" aria-hidden="true">
            {rows.map(({ side, pct, color }, k) => (
              <div key={side} className="cw-c-variants-row">
                <span>{side}</span>
                <span className="cwa-bar"><i style={{ '--w': `${score(pct)}%`, '--c': color, '--delay': `${400 + i * 150 + k * 120}ms` } as CSSProperties} /></span>
                <span className="cw-c-variants-p">{score(pct)}%</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </article>
  );
}

export default function VariantsCard({ stats, layout, line, tone }: CardProps) {
  const vs = stats.variants;
  if (!vs || vs.total <= 0) return null;
  const desktop = layout === 'desktop';

  const list = [...vs.list].filter((v) => v.games > 0).sort((a, b) => b.games - a.games);
  const shown = list.slice(0, MAX_CARDS);
  const hidden = list.slice(MAX_CARDS);
  const hiddenGames = hidden.reduce((n, v) => n + v.games, 0);

  // Biggest White/Black score gap among variants with both colours played.
  const gap = list
    .flatMap((v) => (v.scoreWhite != null && v.scoreBlack != null ? [{ v, white: v.scoreWhite, black: v.scoreBlack, pts: Math.abs(v.scoreWhite - v.scoreBlack) }] : []))
    .sort((a, b) => b.pts - a.pts)[0];

  const tagrow = (
    <div className="cw-tagrow cw-anim-rise">
      <span className="cw-eyebrow cw-tag">Variants</span>
      <BonusTag />
    </div>
  );
  const side = vs.total === 1 ? 'variant game. Normal chess was not enough.' : 'variant games. Normal chess was not enough.';
  const cards = (
    <>
      <div className="cw-c-variants-list">
        {shown.map((v, i) => <VariantCard key={v.variant} v={v} i={i} desktop={desktop} />)}
      </div>
      {hidden.length > 0 && (
        <p className="cwa-cap cw-c-variants-more cw-anim-rise" style={delay(750)}>
          +{hidden.length} more {hidden.length === 1 ? 'variant' : 'variants'}, {fmtN(hiddenGames)} {hiddenGames === 1 ? 'game' : 'games'}: {hidden.map((v) => v.label).join(', ')}
        </p>
      )}
    </>
  );

  if (desktop) {
    return (
      <main className="cw-stage">
        <div className="cwa-col cwa-l">
          {tagrow}
          <Hero text={fmtN(vs.total)} />
          <p className="cwa-heroSide">{side}</p>
          <Meme line={line} tone={tone} />
        </div>
        <div className="cwa-col cwa-r">
          {cards}
          {gap && gap.pts >= 5 && (
            <section className="cwa-panel cwa-panel--ink cw-c-variants-best cw-anim-rise" style={delay(850)} aria-label="Biggest colour gap">
              <span className="cwa-num">{score(gap.pts)}<small> pts</small></span>
              <p>
                <b>Biggest colour gap: {gap.v.label}.</b> {score(gap.white)}% as White, {score(gap.black)}% as Black.
              </p>
            </section>
          )}
        </div>
      </main>
    );
  }
  return (
    <main className="cw-stage cwa-stage">
      {tagrow}
      <div className="cwa-heroRow">
        <Hero text={fmtN(vs.total)} />
        <p className="cwa-heroSide">{side}</p>
      </div>
      {cards}
      <Meme line={line} tone={tone} />
    </main>
  );
}
