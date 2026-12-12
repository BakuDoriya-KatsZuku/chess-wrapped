import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { ENGINE_CREDIT, STOCKFISH_SOURCE_URL } from '../analysis/engine/credit';
import { Frame, useLayout } from '../story/Frame';
import { CloseIcon } from '../story/chrome';
import { EGGS, eggById, eggSummary, PLACE_LABEL } from './data';
import { VIRAM_URL, VORFLUX_URL } from './console';
import { clearJustFound, getJustFound, useFound } from './state';
import { holdStory } from './storyPause';
import './eggs.css';

const FOCUSABLE = 'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])';

/** The part of the engine credit before the word "source" (which becomes the link). */
const ENGINE_TEXT = ENGINE_CREDIT.replace(/source$/, '');

function Ext({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a className="cwe-link" href={href} target="_blank" rel="noopener noreferrer">
      {children}<span className="cw-sr"> (opens in a new tab)</span>
    </a>
  );
}

/** "Who built this" page (owner: easter-egg work package). */
export default function Credits({ onClose }: { onClose: () => void }) {
  const layout = useLayout();
  const uid = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const found = useFound();
  const total = EGGS.length;
  const justFound = useMemo(() => getJustFound(), []);
  const [selected, setSelected] = useState<string | null>(justFound ?? found[found.length - 1] ?? null);

  // Pause the story behind the page, move focus in, give it back on close.
  useEffect(() => {
    const release = holdStory();
    const before = document.activeElement as HTMLElement | null;
    rootRef.current?.querySelector<HTMLElement>('.cwe-close')?.focus({ preventScroll: true });
    return () => {
      release();
      clearJustFound();
      before?.focus?.({ preventScroll: true });
    };
  }, []);

  // Esc closes the page (not the story). Tab stays inside. Other keys never reach the story behind.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        onClose();
        return;
      }
      if (e.key === 'Tab') {
        const items = [...(rootRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])];
        if (!items.length) return;
        const first = items[0];
        const last = items[items.length - 1];
        const active = document.activeElement;
        const inside = rootRef.current?.contains(active) ?? false;
        if (!inside || (e.shiftKey && active === first)) { e.preventDefault(); (e.shiftKey ? last : first).focus(); }
        else if (!e.shiftKey && active === last) { e.preventDefault(); first.focus(); }
        return;
      }
      // Arrow keys, Enter and Space must not navigate the story behind this page. Default actions (a focused button) still run.
      e.stopImmediatePropagation();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  const foundSet = new Set(found);
  const current = selected && foundSet.has(selected) ? eggById(selected) : undefined;

  return (
    <div className="cwe-overlay" ref={rootRef} role="dialog" aria-modal="true" aria-labelledby={`${uid}-h`}>
      <Frame layout={layout} gradient="night" tone="dark" className="cwe-credits">
        <header className="cw-header">
          <span className="cw-tag">Credits</span>
          <button className="cw-iconbtn cwe-close" type="button" aria-label="Close credits" onClick={onClose}>
            <CloseIcon />
          </button>
        </header>
        <main className="cw-stage cwe-stage">
          <section className="cwe-lead-col">
            <h1 className="cw-h1 cwe-credit" id={`${uid}-h`}>
              Built with <span className="cwe-heart">love</span> by{' '}
              <Ext href={VIRAM_URL}>Viram</Ext> using <Ext href={VORFLUX_URL}>Vorflux</Ext>
            </h1>
            <ul className="cw-caption cwe-attrib" aria-label="Credits and licences">
              <li>
                {ENGINE_TEXT}
                <Ext href={STOCKFISH_SOURCE_URL}>source</Ext>
              </li>
              <li>
                <Ext href="https://database.lichess.org/">Lichess</Ext> open data (CC0) and broadcasts (CC BY-SA 4.0)
              </li>
              <li>
                <Ext href="https://github.com/jhlywa/chess.js">chess.js</Ext> (BSD-2)
              </li>
              <li>
                Openings: <Ext href="https://github.com/lichess-org/chess-openings">lichess-org/chess-openings</Ext> (CC0)
              </li>
            </ul>
          </section>
          <section className="cwe-eggs" aria-label="Hidden things">
            <div className="cwe-detail cw-sticker" aria-live="polite">
              <p className="cw-caption cwe-eyebrow">
                <b>{found.length} of {total}</b> hidden things found
              </p>
              {current ? (
                <>
                  <h2 className="cw-h3 cwe-title">
                    <span aria-hidden="true">{current.badge} </span>{current.title}
                    {current.id === justFound && <span className="cwe-new"> Just found</span>}
                  </h2>
                  <p className="cw-caption cwe-text">{eggSummary(current)}</p>
                  <p className="cw-caption cwe-where">Hides in: {PLACE_LABEL[current.place]}</p>
                </>
              ) : (
                <p className="cw-caption cwe-text">
                  {found.length === 0 ? 'There is a tiny secret on every card. Look closely.' : 'Pick a found one to read it again.'}
                </p>
              )}
            </div>
            <ul className="cwe-tiles" aria-label="All hidden things">
              {EGGS.map((egg, i) => {
                const isFound = foundSet.has(egg.id);
                const cls = `cwe-tile${isFound ? ' is-found' : ''}${egg.id === selected ? ' is-selected' : ''}${egg.id === justFound ? ' is-new' : ''}`;
                return (
                  <li key={egg.id}>
                    {isFound ? (
                      <button type="button" className={cls} aria-pressed={egg.id === selected} aria-label={`${egg.title}, found`} onClick={() => setSelected(egg.id)}>
                        <span aria-hidden="true">{egg.badge}</span>
                      </button>
                    ) : (
                      <span className={cls} role="img" aria-label={`Hidden thing ${i + 1}, not found yet`}>?</span>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        </main>
      </Frame>
    </div>
  );
}
