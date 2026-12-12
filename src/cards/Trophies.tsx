import type { CSSProperties, ReactNode } from 'react';
import type { CardProps } from '../story/types';
import type { Badge, GameRef } from '../stats/sections';
import { Meme } from '../story/chrome';
import { PLATFORM_NAME } from '../app/run';
import { Odometer } from '../ui/Odometer';
import { Hero } from './kit';
import { delay, fmtDay, fmtN, keepKeys } from '../ui/format';
import './kit.css';
import './CardsA.css';
import './Trophies.css';

const css = (v: Record<string, string | number>) => v as CSSProperties;

/** Slots in the cabinet before the "+N more" tile (desktop hides that tile: the hero line carries the number). */
const SLOTS = 15;
const TEASERS = 3;
const COLORS = ['var(--cw-lime)', 'var(--cw-cyan)', 'var(--cw-pink)', 'var(--cw-yellow)', 'var(--cw-orange)', 'var(--cw-violet)', 'var(--cw-red)'];

const Lock = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
    <rect x="5" y="11" width="14" height="10" rx="2" />
    <path d="M8 11V8a4 4 0 018 0v3" />
  </svg>
);
const Moon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20 15.5A8.5 8.5 0 018.5 4a8.5 8.5 0 1011.5 11.5z" /></svg>
);
const Up = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20V5M5 11l7-7 7 7" /></svg>
);
const Redo = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.5-5.8" /><path d="M4 3v5h5" /></svg>
);
const ArrowUpRight = () => (
  <svg className="cwa-link__go" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 17L17 7M8 7h9v9" /></svg>
);
const G = ({ c }: { c: string }) => <span className="cwa-glyph" aria-hidden="true">{c}&#xFE0E;</span>;
const T = ({ t }: { t: string }) => <span className="cw-c-trophies-txt">{t}</span>;

/** Medal face per badge number (the 30 badges of spec v2 card 11). Unknown ids fall back to the first letters of the name. */
const FACE: Record<number, ReactNode> = {
  1: <T t="e.p." />, 2: <G c="♞" />, 3: <T t="=R" />, 4: <G c="♚" />, 5: <T t="2×" />, 6: <G c="♟" />, 7: <G c="♞" />, 8: <G c="♜" />,
  9: <G c="♛" />, 10: <T t="17" />, 11: <G c="♞" />, 12: <T t="8×" />, 13: <G c="♛" />, 14: <G c="♜" />, 15: <Redo />, 16: <T t="½" />,
  17: <G c="♚" />, 18: <G c="♜" />, 19: <G c="♝" />, 20: <G c="♞" />, 21: <T t="1s" />, 22: <T t="100" />, 23: <Up />, 24: <T t="10" />,
  25: <Moon />, 26: <T t="100" />, 27: <T t="2K" />, 28: <T t="30" />, 29: <T t="15%" />, 30: <T t="1d" />,
};
const initials = (name: string) => name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();

interface Tile { kind: 'badge'; badge: Badge }
interface More { kind: 'more'; n: number; locked: boolean }

/** Unlocked badges (legendary first), then up to three locked teasers, capped at SLOTS. */
export function cabinet(badges: Badge[]): { tiles: Tile[]; more: More | null } {
  const unlocked = badges.filter((b) => b.unlocked).sort((a, b) => Number(!!b.legendary) - Number(!!a.legendary) || a.id - b.id);
  const locked = badges.filter((b) => !b.unlocked).sort((a, b) => a.id - b.id);
  const ordered = [...unlocked, ...locked.slice(0, TEASERS)];
  const shown = ordered.slice(0, SLOTS);
  const rest = badges.filter((b) => !shown.includes(b));
  const tiles: Tile[] = shown.map((badge) => ({ kind: 'badge', badge }));
  return { tiles, more: rest.length > 0 ? { kind: 'more', n: rest.length, locked: rest.every((b) => !b.unlocked) } : null };
}

const countText = (b: Badge) => (b.count > 1 ? `${fmtN(b.count)}×` : 'unlocked');
const gameAlt = (g: GameRef) => `${fmtDay(g.ms)}, ${g.speed}, on ${PLATFORM_NAME[g.platform]}`;

function BadgeTile({ b, i, desktop }: { b: Badge; i: number; desktop: boolean }) {
  const locked = !b.unlocked;
  const medal = (
    <span className="cw-c-trophies-medal" style={css({ '--m': COLORS[b.id % COLORS.length] })}>
      {locked ? <Lock /> : FACE[b.id] ?? <T t={initials(b.name)} />}
    </span>
  );
  const body = (
    <>
      {medal}
      <p className="cw-c-trophies-name">{b.name}</p>
      <p className="cw-c-trophies-count">{locked ? 'locked' : b.legendary ? 'legendary' : countText(b)}</p>
    </>
  );
  const cls = `cw-c-trophies-b${locked ? ' is-locked' : ''}${b.legendary && !locked ? ' is-legendary' : ''}`;
  const style = css({ '--delay': `${250 + i * 60}ms` });
  const label = `${b.name}: ${b.rule} ${locked ? 'Locked.' : b.legendary ? 'Unlocked, legendary tier.' : `Unlocked${b.count > 1 ? `, ${b.count} times` : ''}.`}`;
  if (desktop && !locked && b.game) {
    return (
      <li className={`${cls} cw-c-trophies-b--link`} style={style}>
        <a
          className="cw-c-trophies-tilelink cwb-live"
          href={b.game.url}
          target="_blank"
          rel="noopener noreferrer"
          onKeyDown={keepKeys}
          aria-label={`${label} First earned ${gameAlt(b.game)}. Opens the game in a new tab.`}
        >
          {body}
        </a>
      </li>
    );
  }
  return <li className={cls} style={style} aria-label={label}>{body}</li>;
}

/** No badge list yet: one pip per badge, filled for the unlocked ones. */
function Pips({ unlocked, total }: { unlocked: number; total: number }) {
  return (
    <div className="cw-c-trophies-pips" role="img" aria-label={`${unlocked} of ${total} badges unlocked`}>
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className={`cw-c-trophies-pip${i < unlocked ? '' : ' is-locked'}`}
          style={css({ '--m': COLORS[i % COLORS.length], '--delay': `${250 + i * 40}ms` })}
        />
      ))}
    </div>
  );
}

function RecordPanel({ kicker, game, label }: { kicker: string; game: GameRef & { moves: number }; label: string }) {
  return (
    <a
      className="cwa-panel cwa-link cw-c-trophies-rec cwb-live"
      href={game.url}
      target="_blank"
      rel="noopener noreferrer"
      onKeyDown={keepKeys}
      aria-label={`${label}: ${game.moves} moves, ${gameAlt(game)}. Opens the game in a new tab.`}
    >
      <p className="cwa-kicker cw-c-trophies-reck">{kicker}</p>
      <span className="cwa-num cw-c-trophies-recnum">{fmtN(game.moves)}<small> moves</small></span>
      <p className="cwa-cap cw-c-trophies-recc">{fmtDay(game.ms)}, {game.speed}.</p>
      <ArrowUpRight />
    </a>
  );
}

export default function TrophiesCard({ stats, layout, line, tone }: CardProps) {
  const t = stats.trophies;
  if (!t) return null;
  const desktop = layout === 'desktop';
  const hiding = Math.max(0, t.total - t.unlocked);

  const { tiles, more } = t.badges.length > 0 ? cabinet(t.badges) : { tiles: [], more: null };
  const grid =
    t.badges.length > 0 ? (
      <ul className="cw-c-trophies-grid" aria-label={`Badges: ${t.unlocked} unlocked of ${t.total}`}>
        {tiles.map((x, i) => <BadgeTile key={x.badge.id} b={x.badge} i={i} desktop={desktop} />)}
        {more && (
          <li className="cw-c-trophies-b is-locked cw-c-trophies-b--more" style={css({ '--delay': `${250 + tiles.length * 60}ms` })}>
            <span className="cw-c-trophies-big">+{more.n}</span>
            <p className="cw-c-trophies-count">{more.locked ? 'more locked' : 'more'}</p>
          </li>
        )}
      </ul>
    ) : (
      <Pips unlocked={t.unlocked} total={t.total} />
    );

  const records = (t.fastestMate || t.longestGame) && (
    <div className="cw-c-trophies-recs cw-anim-rise" style={delay(1100)}>
      {t.fastestMate && <RecordPanel kicker="Fastest mate" game={t.fastestMate} label="Fastest mate" />}
      {t.longestGame && <RecordPanel kicker="Longest game" game={t.longestGame} label="Longest game" />}
    </div>
  );

  const eyebrow = <span className="cw-eyebrow cw-tag cw-anim-rise">Trophy cabinet</span>;

  if (desktop) {
    return (
      <main className="cw-stage cw-c-trophies-stage">
        <div className="cwa-col cwa-l">
          {eyebrow}
          <p className="cw-hero cwb-hero" tabIndex={-1}>
            <HeroNumber n={t.unlocked} />
            <span className="cw-c-trophies-of" aria-hidden="true">/{t.total}</span>
          </p>
          <p className="cwa-heroSide">badges unlocked.{hiding > 0 && ` ${hiding} still hiding.`}</p>
          <Meme line={line} tone={tone} />
        </div>
        <div className="cwa-col cwa-r">
          {grid}
          {records}
        </div>
      </main>
    );
  }
  return (
    <main className="cw-stage cwa-stage cw-c-trophies-stage">
      {eyebrow}
      <div className="cwa-heroRow">
        <Hero text={fmtN(t.unlocked)} />
        <p className="cwa-heroSide">of {t.total} badges unlocked.</p>
      </div>
      {grid}
      {records}
      <Meme line={line} tone={tone} />
    </main>
  );
}

/** The odometer without its own <p>, so the "/30" can sit in the same hero line. */
function HeroNumber({ n }: { n: number }) {
  return <Odometer value={fmtN(n)} />;
}
