import type { CSSProperties, ReactNode } from 'react';
import type { CardProps } from '../story/types';
import { Meme } from '../story/chrome';
import { delay } from '../ui/format';
import './kit.css';
import './Personality.css';

const MAX_LINE = 13;

/** "The Caffeinated Tactician" -> ["The", "Caffeinated", "Tactician"]: words packed into stickers of at most ~13 characters. */
export function titleLines(title: string): string[] {
  const out: string[] = [];
  for (const w of title.trim().split(/\s+/).filter(Boolean)) {
    const last = out[out.length - 1];
    if (last && last.length + 1 + w.length <= MAX_LINE) out[out.length - 1] = `${last} ${w}`;
    else out.push(w);
  }
  return out;
}

const Svg = ({ children, fill = 'currentColor' }: { children: ReactNode; fill?: string }) => (
  <svg viewBox="0 0 24 24" fill={fill} stroke={fill === 'none' ? 'currentColor' : undefined} strokeWidth={fill === 'none' ? 2.75 : undefined} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);
const Glyph = ({ c }: { c: string }) => <span className="cwa-glyph" aria-hidden="true">{c}&#xFE0E;</span>;

/** Round icon per trait key; unknown keys get a pawn. */
function traitIcon(key: string): ReactNode {
  switch (key) {
    case 'night-owl': return <Svg><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" /></Svg>;
    case 'streaker': return <Svg><path d="M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3 0-3-1-6 1-9.5z" /></Svg>;
    case 'climber':
    case 'giant-slayer': return <Svg fill="none"><path d="M12 20V5M5 11l7-7 7 7" /></Svg>;
    case 'comeback-kid': return <Svg fill="none"><path d="M4 12a8 8 0 1 0 2.5-5.8" /><path d="M4 3v5h5" /></Svg>;
    case 'knight-rider': return <Glyph c="♞" />;
    case 'castle-never': return <Glyph c="♜" />;
    case 'bongcloud': return <Glyph c="♚" />;
    default: return <Glyph c="♟" />;
  }
}

function Emblem({ slug, size, className, style }: { slug: string; size: number; className?: string; style?: CSSProperties }) {
  const coffee = slug.includes('caffeinated');
  return (
    <svg className={`cw-c-personality-emblem ${className ?? ''}`} width={size} height={size} style={style} viewBox="0 0 200 200" aria-hidden="true">
      <circle cx="100" cy="100" r="94" fill="var(--cw-paper)" stroke="var(--cw-ink)" strokeWidth="6" />
      <circle cx="100" cy="100" r="78" fill="none" stroke="var(--cw-ink)" strokeWidth="2" strokeDasharray="4 7" />
      {coffee && (
        <>
          <path className="cw-c-personality-steam" d="M128 70 q-8 -12 0 -24 q8 -12 0 -24" fill="none" stroke="var(--cw-ink)" strokeWidth="5" strokeLinecap="round" />
          <path className="cw-c-personality-steam is-2" d="M146 74 q-8 -12 0 -24 q8 -12 0 -24" fill="none" stroke="var(--cw-ink)" strokeWidth="5" strokeLinecap="round" />
          <rect x="116" y="82" width="44" height="52" rx="8" fill="var(--cw-violet)" stroke="var(--cw-ink)" strokeWidth="5" />
          <path d="M160 94 h8 a10 10 0 0 1 0 22 h-8" fill="none" stroke="var(--cw-ink)" strokeWidth="5" />
        </>
      )}
      <text x={coffee ? 78 : 100} y="150" textAnchor="middle" fontSize="104" fontFamily="DejaVu Sans, Segoe UI Symbol, sans-serif" fill="var(--cw-ink)">♞&#xFE0E;</text>
    </svg>
  );
}

export default function PersonalityCard({ stats, layout, line, tone }: CardProps) {
  const p = stats.personality;
  if (!p) return null;
  const desktop = layout === 'desktop';
  const lines = titleLines(p.title);
  // A stat shown at the end of a trait row, when the replay stage provides one (for example "31%").
  const statOf = (t: unknown) => (t as { stat?: string | number | null }).stat;

  const persona = (
    <h1 className={`cw-c-personality-persona${lines.length > 3 || lines.some((l) => l.length > MAX_LINE) ? ' is-long' : ''}`} tabIndex={-1} aria-label={p.title}>
      {lines.map((l, i) => (
        <span key={i} style={delay(400 + i * 120)} aria-hidden="true">{l}</span>
      ))}
    </h1>
  );

  const traits = p.traits.length > 0 && (
    <>
      {desktop && <p className="cw-c-personality-k cw-c-personality-glass">Built from {p.traits.length === 3 ? 'three' : p.traits.length} {p.traits.length === 1 ? 'habit' : 'habits'}</p>}
      <ul className="cw-c-personality-traits" aria-label={`Your ${p.traits.length === 1 ? 'trait' : 'traits'}`}>
        {p.traits.map((t, i) => (
          <li key={t.key} className="cw-c-personality-trait" style={delay(1000 + i * 150)}>
            <span className="cw-c-personality-ticon">{traitIcon(t.key)}</span>
            <div className="cw-c-personality-ttext">
              <h3>{t.name}</h3>
              <p className="cw-c-personality-cap">{t.blurb}</p>
            </div>
            {statOf(t) != null && <span className="cw-c-personality-tstat">{String(statOf(t))}</span>}
          </li>
        ))}
      </ul>
    </>
  );

  if (desktop) {
    return (
      <main className="cw-stage cw-c-personality-stage">
        <div className="cw-c-personality-l">
          <p className="cw-eyebrow cw-tag cw-anim-rise">Your chess personality</p>
          <p className="cw-c-personality-head cw-anim-rise" style={delay(150)}>You are...</p>
          {persona}
          {p.blurb && <p className="cw-c-personality-body cw-anim-rise" style={delay(300)}>{p.blurb}</p>}
          <Meme line={line} tone={tone} />
        </div>
        <div className="cw-c-personality-r">
          <Emblem slug={p.slug} size={200} className="cw-c-personality-emblem--d" />
          {traits}
        </div>
      </main>
    );
  }
  return (
    <main className="cw-stage cw-c-personality-stage">
      <Emblem slug={p.slug} size={132} className="cw-c-personality-emblem--m" />
      <p className="cw-eyebrow cw-tag cw-anim-rise">Your chess personality</p>
      <p className="cw-c-personality-head cw-anim-rise" style={{ ...delay(150), marginTop: 4 }}>You are...</p>
      {persona}
      {traits}
      <Meme line={line} tone={tone} />
    </main>
  );
}

