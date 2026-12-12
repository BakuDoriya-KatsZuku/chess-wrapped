import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import type { AccountData, Platform } from '../data/types';
import type { Stats } from '../stats/types';
import { accountErrorText, cleanUsername, fetchAccounts, PLATFORM_NAME, validateUsername } from '../app/run';
import { computeStats } from '../stats/compute';
import { Frame, useLayout } from '../story/Frame';
import { CloseIcon, Wordmark } from '../story/chrome';
import { fmtN } from '../ui/format';
import type { ChallengePayload } from './challenge';
import { challengeView } from './challenge';
import { compareRows, headToHead, sideFromChallenge, sideFromStats, verdict, type CompareRow, type HeadToHead, type SideStats } from './compareRows';
import { styleMatch, type StyleMatchResult } from './styleMatch';
import '../screens/shared.css';
import '../screens/Landing.css';
import './share.css';
import './Compare.css';

export interface CompareProps {
  stats: Stats;
  onClose: () => void;
  /** The player's fetched accounts, for the head-to-head record. Missing in demo mode. */
  accounts?: AccountData[];
  /** A challenge link the player arrived with: opens on "You vs @friend (from their link)". */
  challenge?: ChallengePayload | null;
}

type Tab = 'link' | 'friend';
type Friend =
  | { state: 'idle' }
  | { state: 'loading'; label: string }
  | { state: 'error'; text: string }
  | { state: 'done'; platform: Platform; side: SideStats; h2h: HeadToHead | null; hasPlatform: boolean; match: StyleMatchResult | null };

const FOCUSABLE = 'button:not([disabled]), input:not([disabled]), select:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])';

function Table({ rows, them, linkNote }: { rows: CompareRow[]; them: SideStats; linkNote?: boolean }) {
  return (
    <table className="cw-cmp-table">
      <caption className="cw-sr">Side by side: you and @{them.name}</caption>
      <thead>
        <tr>
          <th scope="col"><span className="cw-sr">Stat</span></th>
          <th scope="col" className="cw-cmp-col cw-cmp-col--you">You</th>
          <th scope="col" className="cw-cmp-col cw-cmp-col--them">
            <span className="cw-cmp-name">@{them.name}</span>
            {linkNote && <span className="cw-cmp-from">from their link</span>}
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.key}>
            <th scope="row">{r.label}</th>
            <td className={`${r.winner === 'you' ? 'is-win' : ''}${r.text ? ' is-text' : ''}`.trim() || undefined}>{r.you}{r.winner === 'you' && <span className="cw-sr"> (higher)</span>}</td>
            <td className={`${r.winner === 'them' ? 'is-win' : ''}${r.text ? ' is-text' : ''}`.trim() || undefined}>{r.them}{r.winner === 'them' && <span className="cw-sr"> (higher)</span>}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default function Compare({ stats, onClose, accounts, challenge = null }: CompareProps) {
  const layout = useLayout();
  const uid = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [tab, setTab] = useState<Tab>(challenge ? 'link' : 'friend');
  const mainPlatform = stats.mainPlatform;
  const [platform, setPlatform] = useState<Platform>(mainPlatform);
  const [name, setName] = useState('');
  const [touched, setTouched] = useState(false);
  const [friend, setFriend] = useState<Friend>({ state: 'idle' });
  const abortRef = useRef<AbortController | null>(null);
  const you = sideFromStats(stats, 'you');

  // Focus the dialog on open and give focus back on close.
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    rootRef.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus();
    return () => {
      abortRef.current?.abort();
      before?.focus?.();
    };
  }, []);

  const clean = cleanUsername(name);
  const formatError = touched ? validateUsername(platform, name) : null;
  const own = stats.accounts.some((a) => a.platform === platform && a.username.toLowerCase() === clean.toLowerCase());
  const busy = friend.state === 'loading';

  const run = async () => {
    setTouched(true);
    if (!clean || validateUsername(platform, name)) return;
    if (own) {
      setFriend({ state: 'error', text: 'That is your own account. Type a friend.' });
      return;
    }
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setFriend({ state: 'loading', label: 'Fetching their games' });
    try {
      const res = await fetchAccounts(
        { [platform]: clean, year: stats.year },
        (p) => !ctrl.signal.aborted && setFriend({ state: 'loading', label: p.label || 'Fetching their games' }),
        (_p, secs) => !ctrl.signal.aborted && setFriend({ state: 'loading', label: `${PLATFORM_NAME[platform]} asked us to wait ${secs}s` }),
        ctrl.signal,
      );
      if (ctrl.signal.aborted) return;
      const err = res.errors[platform];
      if (err) {
        setFriend({ state: 'error', text: accountErrorText(err, clean) });
        return;
      }
      const acct = res.accounts[0];
      if (!acct || acct.games.length === 0) {
        setFriend({ state: 'error', text: `No ${stats.year} games for @${clean} on ${PLATFORM_NAME[platform]}.` });
        return;
      }
      // Base tier only: no engine, no opponent fetch.
      const theirs = computeStats([acct], stats.year);
      const mine = accounts?.find((a) => a.profile.platform === platform);
      const h2h = mine ? headToHead(mine.games, acct.profile.username) : null;
      setFriend({ state: 'loading', label: 'Comparing styles' });
      const match = await styleMatch(accounts ?? [], acct, ctrl.signal).catch(() => null);
      if (ctrl.signal.aborted) return;
      setFriend({ state: 'done', platform, side: sideFromStats(theirs, acct.profile.username), h2h, hasPlatform: stats.accounts.some((a) => a.platform === platform), match });
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return;
      setFriend({ state: 'error', text: 'Something went wrong while reading their games. Try again.' });
    }
  };

  const onKeyDown = (e: KeyboardEvent) => {
    // Keep keys away from the story underneath (it pages and pauses on arrows, Enter and Space).
    e.stopPropagation();
    if (e.key === 'Escape') {
      onClose();
      return;
    }
    if (e.key !== 'Tab') return;
    const items = [...(rootRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])];
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };

  // ---------- views ----------
  const view = challenge ? challengeView(challenge) : null;
  const linkSide = challenge ? sideFromChallenge(challenge) : null;

  const linkView = challenge && linkSide && view && (
    <section className="cw-cmp-card cw-anim-rise" aria-labelledby={`${uid}-h`}>
      <span className="cw-eyebrow cw-tag">You vs @{view.name}</span>
      <h2 className="cw-h2 cw-cmp-h" id={`${uid}-h`}>{verdict(you, linkSide)}</h2>
      <Table rows={compareRows(you, linkSide)} them={linkSide} linkNote />
      <p className="cw-caption cw-cmp-note">Their numbers come from the link, so we cannot verify them. We did not fetch their games.</p>
    </section>
  );

  const friendForm = (
    <form
      className="cw-cmp-form"
      aria-label="Compare with a friend"
      onSubmit={(e) => {
        e.preventDefault();
        void run();
      }}
    >
      <div role="radiogroup" aria-label="Platform" className="cw-cmp-seg">
        {(['chesscom', 'lichess'] as Platform[]).map((p) => (
          <label key={p} className={platform === p ? 'is-on' : undefined}>
            <input type="radio" name={`${uid}-site`} checked={platform === p} onChange={() => { setPlatform(p); if (friend.state !== 'loading') setFriend({ state: 'idle' }); }} />
            <span className={`cw-lp-dot ${p === 'chesscom' ? 'cw-lp-dot--cc' : 'cw-lp-dot--li'}`} aria-hidden="true" />
            {PLATFORM_NAME[p]}
          </label>
        ))}
      </div>
      <div>
        <label className="cw-lp-label" htmlFor={`${uid}-name`}>Friend&apos;s username</label>
        <div className={`cw-lp-input${formatError || friend.state === 'error' ? ' is-error' : ''}`}>
          <span className="cw-lp-input__at" aria-hidden="true">@</span>
          <input
            id={`${uid}-name`}
            value={name}
            onChange={(e) => { setName(e.target.value); if (friend.state === 'error') setFriend({ state: 'idle' }); }}
            onBlur={() => setTouched(true)}
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            aria-invalid={formatError || friend.state === 'error' ? true : undefined}
            aria-describedby={formatError || friend.state === 'error' ? `${uid}-err` : undefined}
          />
        </div>
        {(formatError || friend.state === 'error') && (
          <p className="cw-lp-err" id={`${uid}-err`} role="alert">
            <span>{formatError ?? (friend.state === 'error' ? friend.text : '')}</span>
          </p>
        )}
      </div>
      <button className="cw-cta cw-cmp-go" type="submit" disabled={busy}>
        {busy ? 'Fetching...' : 'Compare'}
      </button>
      {friend.state === 'loading' && <p className="cw-caption cw-cmp-note" role="status">{friend.label}. Base stats only, no engine.</p>}
    </form>
  );

  let h2h: ReactNode = null;
  if (friend.state === 'done') {
    const site = PLATFORM_NAME[friend.platform];
    if (!friend.hasPlatform) h2h = `You have no ${site} account in this Wrapped, so there is no head-to-head.`;
    else if (friend.h2h && friend.h2h.games > 0) {
      const r = friend.h2h;
      h2h = <>Head to head on {site} in {stats.year}: <b>{fmtN(r.wins)} W, {fmtN(r.losses)} L, {fmtN(r.draws)} D</b> over {fmtN(r.games)} {r.games === 1 ? 'game' : 'games'}.</>;
    } else if (friend.h2h) h2h = `No games against each other on ${site} in ${stats.year}.`;
  }

  const friendResult = friend.state === 'done' && (
    <section className="cw-cmp-card cw-anim-rise" aria-labelledby={`${uid}-fh`}>
      <span className="cw-eyebrow cw-tag">You vs @{friend.side.name}</span>
      <h2 className="cw-h2 cw-cmp-h" id={`${uid}-fh`}>{verdict(you, friend.side)}</h2>
      <Table rows={compareRows(you, friend.side)} them={friend.side} />
      {h2h && <p className="cw-cmp-h2h">{h2h}</p>}
      {friend.match && (
        <p className="cw-cmp-h2h">Style match: <b>{friend.match.match}%</b>{friend.match.traits.length > 0 && <> ({friend.match.traits.join(', ')})</>}</p>
      )}
    </section>
  );

  const showTabs = Boolean(challenge);
  const body = (
    <>
      {showTabs && (
        <div className="cw-cmp-tabs" role="group" aria-label="Comparison">
          <button type="button" className={`cw-lp-chip${tab === 'link' ? ' is-on' : ''}`} aria-pressed={tab === 'link'} onClick={() => setTab('link')}>
            vs @{view?.name}
          </button>
          <button type="button" className={`cw-lp-chip${tab === 'friend' ? ' is-on' : ''}`} aria-pressed={tab === 'friend'} onClick={() => setTab('friend')}>
            Someone else
          </button>
        </div>
      )}
      {tab === 'link' && linkView}
      {tab === 'friend' && (
        <div className="cw-cmp-friend">
          {friendResult || (
            <div className="cw-cmp-intro">
              <span className="cw-eyebrow cw-tag">Compare with a friend</span>
              <h2 className="cw-h2 cw-cmp-h">Put a friend side by side with your {stats.year}.</h2>
              <p className="cw-body cw-cmp-lede">We fetch their public games for {stats.year} and match them with yours. Nothing is posted anywhere.</p>
            </div>
          )}
          {friend.state === 'done' ? (
            <button type="button" className="cw-ghost cw-cmp-again" onClick={() => { setName(''); setTouched(false); setFriend({ state: 'idle' }); }}>
              Compare another friend
            </button>
          ) : friendForm}
        </div>
      )}
    </>
  );

  return (
    <div className="cw-cmp-root" role="dialog" aria-modal="true" aria-label={tab === 'link' ? 'You versus your challenger' : 'Compare with a friend'} ref={rootRef} onKeyDown={onKeyDown}>
      <Frame layout={layout} gradient="night" tone="dark" className="cw-cmp">
        <header className="cw-header">
          <Wordmark year={stats.year} />
          <div className="cw-header__actions">
            <button className="cw-iconbtn" type="button" aria-label="Close" onClick={onClose}><CloseIcon /></button>
          </div>
        </header>
        <main className="cw-stage cw-cmp-stage">{body}</main>
      </Frame>
    </div>
  );
}
