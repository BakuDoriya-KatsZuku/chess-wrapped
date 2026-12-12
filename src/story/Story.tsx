import { useCallback, useEffect, useRef, useState } from 'react';
import type { Stats, Tone } from '../stats/types';
import { Frame, useLayout } from './Frame';
import { Accounts, ArrowIcon, FooterHint, Header, Progress } from './chrome';
import type { CardDef } from './types';
import { useReducedMotion } from '../ui/useReducedMotion';

const CARD_MS = 7000;
const HOLD_MS = 250;

export interface StoryProps {
  stats: Stats;
  cards: CardDef[];
  /** Picked line per card id. */
  lines: Partial<Record<string, string | null>>;
  tone: Tone;
  onClose: () => void;
  onShare?: (card: CardDef) => void;
  /** Start index, for replay or deep links. */
  startAt?: number;
}

export function Story({ stats, cards, lines, tone, onClose, onShare, startAt = 0 }: StoryProps) {
  const layout = useLayout();
  const [index, setIndex] = useState(startAt);
  const [paused, setPaused] = useState(false);
  const [hidden, setHidden] = useState(false);
  const reduced = useReducedMotion();
  const remaining = useRef(CARD_MS);
  const startedAt = useRef(0);
  const holdTimer = useRef<number | null>(null);
  const heldRef = useRef(false);
  const headlineRef = useRef<HTMLDivElement>(null);

  const card = cards[index];
  const isLast = index === cards.length - 1;
  const running = !paused && !hidden && !isLast;

  const go = useCallback((delta: number) => {
    setIndex((i) => Math.max(0, Math.min(cards.length - 1, i + delta)));
  }, [cards.length]);

  // Reset the timer on every card change.
  useEffect(() => {
    remaining.current = CARD_MS;
    startedAt.current = Date.now();
    headlineRef.current?.querySelector<HTMLElement>('h1, .cw-hero, .cw-h1')?.focus({ preventScroll: true });
  }, [index]);

  // Auto-advance with pause support.
  useEffect(() => {
    if (!running) return;
    startedAt.current = Date.now();
    const t = window.setTimeout(() => go(1), remaining.current);
    return () => {
      window.clearTimeout(t);
      remaining.current = Math.max(0, remaining.current - (Date.now() - startedAt.current));
    };
  }, [running, index, go]);

  // Pause when the tab is hidden.
  useEffect(() => {
    const on = () => setHidden(document.visibilityState === 'hidden');
    document.addEventListener('visibilitychange', on);
    return () => document.removeEventListener('visibilitychange', on);
  }, []);

  // Keyboard: arrows/Enter navigate, Space pauses, Esc closes.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      // Enter and Space activate the focused button or link; they do not navigate or pause.
      const onControl = e.target instanceof Element && e.target.closest('button, a, [role=radio], select') != null;
      if ((e.key === 'Enter' || e.key === ' ') && onControl && !(e.target as Element).classList.contains('cw-tapzone')) return;
      if (e.key === 'ArrowRight' || e.key === 'Enter') { e.preventDefault(); go(1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
      else if (e.key === ' ') { e.preventDefault(); setPaused((p) => !p); }
      else if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, onClose]);

  const bonusPositions = cards.map((c, i) => (c.bonus ? i + 1 : 0)).filter(Boolean);

  // Mobile press-and-hold pauses; a short tap navigates.
  const onPointerDown = () => {
    heldRef.current = false;
    holdTimer.current = window.setTimeout(() => {
      heldRef.current = true;
      setPaused(true);
    }, HOLD_MS);
  };
  const onPointerUp = (dir: 'prev' | 'next') => {
    if (holdTimer.current) window.clearTimeout(holdTimer.current);
    if (heldRef.current) {
      heldRef.current = false;
      setPaused(false);
      return;
    }
    go(dir === 'next' ? 1 : -1);
  };

  const onPointerCancel = () => {
    if (holdTimer.current) window.clearTimeout(holdTimer.current);
    if (heldRef.current) {
      heldRef.current = false;
      setPaused(false);
    }
  };

  const Card = card.Component;
  return (
    <Frame
      layout={layout}
      gradient={card.gradient}
      tone={card.frameTone}
      className={`${reduced ? 'cw-reduced' : ''} cw-card-${card.id}`}
    >
      <Progress n={index + 1} total={cards.length} bonusPositions={bonusPositions} paused={!running} />
      <Header
        year={stats.year}
        paused={paused}
        onShare={onShare ? () => onShare(card) : undefined}
        onPause={() => setPaused((p) => !p)}
        onClose={onClose}
      />
      {layout === 'mobile' ? (
        <>
          <button
            className="cw-tapzone cw-tapzone--prev"
            type="button"
            aria-label="Previous card"
            onPointerDown={onPointerDown}
            onPointerUp={() => onPointerUp('prev')}
            onPointerCancel={onPointerCancel}
          />
          <button
            className="cw-tapzone cw-tapzone--next"
            type="button"
            aria-label="Next card"
            onPointerDown={onPointerDown}
            onPointerUp={() => onPointerUp('next')}
            onPointerCancel={onPointerCancel}
          />
        </>
      ) : (
        <>
          <button className="cw-arrow cw-arrow--prev" type="button" aria-label="Previous card" aria-disabled={index === 0} onClick={() => go(-1)}>
            <ArrowIcon dir="prev" />
          </button>
          <button className="cw-arrow cw-arrow--next" type="button" aria-label="Next card" aria-disabled={isLast} onClick={() => go(1)}>
            <ArrowIcon dir="next" />
          </button>
        </>
      )}
      <div ref={headlineRef} key={card.id} className="cw-card-root">
        <Card stats={stats} layout={layout} line={lines[card.id] ?? null} tone={tone} />
      </div>
      {layout === 'mobile' ? (
        <div className="cw-platform-row"><Accounts accounts={stats.accounts} /></div>
      ) : (
        <footer className="cw-footer">
          <Accounts accounts={stats.accounts} />
          <FooterHint />
          <span className="cw-footer__count">
            {String(index + 1).padStart(2, '0')} / {String(cards.length).padStart(2, '0')}
          </span>
        </footer>
      )}
    </Frame>
  );
}
