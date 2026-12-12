import type { CardProps } from '../story/types';
import type { Speed } from '../data/types';
import type { AccountSummary, Stats } from '../stats/types';
import { Meme } from '../story/chrome';
import './Intro.css';

const SITE: Record<AccountSummary['platform'], string> = { chesscom: 'Chess.com', lichess: 'Lichess' };
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** The speed an account plays most: from the site-vs-site block when there are two, else the overall main speed. */
function playsMostly(stats: Stats, a: AccountSummary): Speed | null {
  return stats.versus?.sides.find((s) => s.platform === a.platform)?.topSpeed ?? stats.mainSpeed;
}

function YearDigits({ year }: { year: number }) {
  return (
    <>
      <span className="cw-c-intro-year" aria-hidden="true">
        {Array.from(String(year)).map((ch, i) => (
          <span key={i} style={{ '--delay': `${400 + i * 80}ms` } as React.CSSProperties}>{ch}</span>
        ))}
      </span>
      <span className="cw-sr">{year}</span>
    </>
  );
}

function AccountCard({ stats, account, index }: { stats: Stats; account: AccountSummary; index: 0 | 1 }) {
  const speed = playsMostly(stats, account);
  const since = account.joinedMs != null ? new Date(account.joinedMs).getFullYear() : null;
  return (
    <section
      className={`cw-c-intro-acct cw-c-intro-acct--${account.platform} cw-c-intro-acct--n${index}`}
      aria-label={`${SITE[account.platform]} account`}
    >
      <p className="cw-c-intro-acct__site">{SITE[account.platform]}</p>
      <p className={`cw-c-intro-acct__user${account.username.length > 16 ? ' is-long' : ''}`}>@{account.username}</p>
      <p className="cw-c-intro-acct__big">{account.games.toLocaleString('en-US')}</p>
      <dl>
        {since != null
          ? <><dt>Member since</dt><dd>{since}</dd></>
          : <><dt>Games in {stats.year}</dt><dd>{account.games.toLocaleString('en-US')}</dd></>}
        {speed && <><dt>Plays mostly</dt><dd>{cap(speed)}</dd></>}
      </dl>
    </section>
  );
}

const ACTS = ['Hello', 'Results', 'Your chess', 'Your people', 'Who you are'];

export default function IntroCard({ stats, layout, line, tone }: CardProps) {
  const main = stats.accounts.find((a) => a.platform === stats.mainPlatform) ?? stats.accounts[0];
  const name = main?.username ?? '';
  const facts = [
    `${stats.accounts.length} ${stats.accounts.length === 1 ? 'account' : 'accounts'}`,
    stats.intro.memberSinceYear != null ? `Member since ${stats.intro.memberSinceYear}` : null,
    stats.inProgress ? `${stats.year} so far` : null,
  ].filter((f): f is string => f != null);

  const hello = (
    <span className="cw-eyebrow cw-tag cw-anim-rise cw-c-intro-hi" style={{ '--delay': '300ms' } as React.CSSProperties}>
      Hi, @{name}
    </span>
  );
  const hero = (
    <h1 className="cw-hero cw-c-intro-hero" tabIndex={-1}>
      <YearDigits year={stats.year} />
    </h1>
  );

  if (layout === 'desktop') {
    return (
      <main className="cw-stage cw-c-intro">
        <div className="cw-c-intro-left">
          {hello}
          {hero}
          <p className="cw-h1 cw-c-intro-lead cw-anim-rise" style={{ '--delay': '700ms' } as React.CSSProperties}>
            was a big year on the board.
          </p>
          <Meme line={line} tone={tone} style={{ '--meme-delay': '1100ms' } as React.CSSProperties} />
        </div>
        <div className="cw-c-intro-right">
          <span className="cw-piece cw-c-intro-pc cw-c-intro-pc--king cw-c-intro-pc--mini" aria-hidden="true">&#9818;&#xFE0E;</span>
          {stats.accounts.slice(0, 2).map((a, i) => <AccountCard key={a.platform} stats={stats} account={a} index={i === 0 ? 0 : 1} />)}
          {stats.accounts.length > 1 && <span className="cw-c-intro-plus" aria-hidden="true">+</span>}
          <section className="cw-sticker cw-c-intro-program" aria-label="What's in your story">
            <p className="cw-c-intro-program__h"><b>Tonight&rsquo;s program</b></p>
            <ol>{ACTS.map((a) => <li key={a}>{a}</li>)}</ol>
          </section>
        </div>
      </main>
    );
  }

  return (
    <>
      <div className="cw-deco cw-checker cw-c-intro-ribbon" aria-hidden="true" />
      <div className="cw-c-intro-pile" aria-hidden="true">
        <span className="cw-piece cw-c-intro-pc cw-c-intro-pc--queen">&#9813;&#xFE0E;</span>
        <span className="cw-piece cw-c-intro-pc cw-c-intro-pc--king">&#9818;&#xFE0E;</span>
        <span className="cw-piece cw-c-intro-pc cw-c-intro-pc--knight">&#9822;&#xFE0E;</span>
      </div>
      <main className="cw-stage cw-c-intro">
        {hello}
        {hero}
        <p className="cw-h2 cw-anim-rise" style={{ '--delay': '700ms' } as React.CSSProperties}>was a big year on the board.</p>
        <div className="cw-c-intro-facts cw-anim-rise" style={{ '--delay': '800ms' } as React.CSSProperties}>
          {facts.map((f) => <span key={f} className="cw-c-intro-fact">{f}</span>)}
        </div>
        <Meme line={line} tone={tone} style={{ '--meme-delay': '1100ms' } as React.CSSProperties} />
      </main>
    </>
  );
}
