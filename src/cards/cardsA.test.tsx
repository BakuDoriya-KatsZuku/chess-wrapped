import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeAll, describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { sampleStats } from '../stats/sample';
import type { Stats } from '../stats/types';
import { ALL_CARDS } from './index';
import { DANCE_MOVES, danceFrames } from './Pieces';
import { cabinet } from './Trophies';
import { shameLines } from './Shame';
import { titleLines } from './Personality';
import { blockLabel } from './Future';

const long = 'AVeryLongUsernameThatNeverEndsAndKeepsGoing_1234567890';

beforeAll(() => {
  // useReducedMotion reads window.matchMedia; the tests run in node.
  (globalThis as unknown as { window: unknown }).window = {
    matchMedia: () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }),
  };
});

describe('Dance of the Knights', () => {
  it('is 25 legal knight moves, 26 frames with the last move highlighted', () => {
    expect(DANCE_MOVES).toHaveLength(25);
    expect(DANCE_MOVES.every((m) => m.startsWith('N'))).toBe(true);
    const frames = danceFrames();
    expect(frames).toHaveLength(26);
    expect(frames[0].last).toBeNull();
    expect(frames[1].last).toEqual(['g1', 'f3']);
    expect(new Chess(frames[25].fen).isGameOver()).toBe(false);
  });
});

describe('cabinet', () => {
  const badge = (id: number, unlocked: boolean, legendary = false) => ({ id, key: `b${id}`, name: `Badge ${id}`, rule: 'r', unlocked, count: unlocked ? 1 : 0, legendary });
  const all = Array.from({ length: 30 }, (_, i) => badge(i + 1, i < 12));

  it('shows unlocked badges, three locked teasers and a "+N more" tile', () => {
    const { tiles, more } = cabinet(all);
    expect(tiles).toHaveLength(15);
    expect(tiles.filter((t) => !t.badge.unlocked)).toHaveLength(3);
    expect(more).toEqual({ kind: 'more', n: 15, locked: true });
  });
  it('puts legendary first and caps at 15 slots', () => {
    const many = Array.from({ length: 30 }, (_, i) => badge(i + 1, true, i === 29));
    const { tiles, more } = cabinet(many);
    expect(tiles[0].badge.id).toBe(30);
    expect(tiles).toHaveLength(15);
    expect(more).toEqual({ kind: 'more', n: 15, locked: false });
  });
  it('has no more-tile when everything fits', () => {
    expect(cabinet([badge(1, true), badge(2, false)]).more).toBeNull();
  });
});

describe('shame lines', () => {
  const s = sampleStats(2026).shame!;
  it('hides lines with 0 or null', () => {
    const lines = shameLines({ ...s, queensHung: 0, stalematedWon: 0, lostToSf1: null, resignedWinning: null });
    expect(lines.map((l) => l.key)).toEqual(['short']);
    expect(shameLines({ ...s, shortestLoss: null, queensHung: 0, stalematedWon: 0, lostToSf1: 0, resignedWinning: { count: 0, checked: 4, bestMateIn: null, game: null } })).toEqual([]);
  });
  it('keeps the order queens, shortest loss, resigned, stalemate, Stockfish', () => {
    expect(shameLines(s).map((l) => l.key)).toEqual(['queens', 'short', 'resigned', 'stalemate', 'sf1']);
  });
});

describe('personality and future helpers', () => {
  it('packs the persona title into stickers', () => {
    expect(titleLines('The Caffeinated Tactician')).toEqual(['The', 'Caffeinated', 'Tactician']);
    expect(titleLines('The Owl')).toEqual(['The Owl']);
  });
  it('labels the worst 4-hour block', () => {
    expect(blockLabel(0)).toBe('12-4 AM');
    expect(blockLabel(22)).toBe('10 PM-2 AM');
    expect(blockLabel(12)).toBe('12-4 PM');
  });
});

describe('cards render with thin or empty data', () => {
  const render = (id: string, layout: 'mobile' | 'desktop', mutate: (s: Stats) => void, line: string | null = 'A line') => {
    const s = structuredClone(sampleStats(2026));
    mutate(s);
    const card = ALL_CARDS.find((c) => c.id === id)!;
    return renderToStaticMarkup(createElement(card.Component, { stats: s, layout, line, tone: 'unhinged' }));
  };
  const layouts = ['mobile', 'desktop'] as const;

  it('renders every card from the sample data', () => {
    for (const id of ['pieces', 'variants', 'trophies', 'shame', 'personality', 'future']) {
      for (const l of layouts) expect(render(id, l, () => {})).toContain('cw-stage');
    }
  });
  it('pieces: no tiles, no castling, non-knight MVP', () => {
    for (const l of layouts) {
      const html = render('pieces', l, (s) => {
        const p = s.pieces!;
        p.shares = { P: 40, N: 8, B: 10, R: 21, Q: 12, K: 6, castle: 3 };
        p.topCapturer = null; p.mostHunted = null; p.matingPiece = null;
        p.castling = { kingside: { share: 0, winPct: 0, games: 0 }, queenside: { share: 0, winPct: 0, games: 0 }, never: { share: 0, winPct: 0, games: 0 } };
      }, null);
      expect(html).toContain('rook moves');
      expect(html).not.toContain('Castling habits');
      expect(html).not.toContain('Hunted most');
    }
  });
  it('variants: one variant with a null colour score and a long label', () => {
    const html = render('variants', 'mobile', (s) => {
      s.variants = { total: 1, list: [{ variant: 'fromPosition', label: long, platforms: ['chesscom'], games: 1, wins: 0, losses: 1, draws: 0, scoreWhite: null, scoreBlack: 0 }] };
    });
    expect(html).toContain(long);
    expect(html).not.toContain('>White<');
  });
  it('trophies: no badge list falls back to pips; no records hides them', () => {
    for (const l of layouts) {
      const html = render('trophies', l, (s) => { s.trophies!.badges = []; s.trophies!.fastestMate = null; s.trophies!.longestGame = null; });
      expect(html).toContain('cw-c-trophies-pips');
      expect(html).not.toContain('Fastest mate');
    }
  });
  it('trophies: game links open in a new tab safely', () => {
    const html = render('trophies', 'mobile', () => {});
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
  });
  it('shame: only the lines with data show', () => {
    const html = render('shame', 'desktop', (s) => {
      s.shame = { shortestLoss: null, queensHung: 3, stalematedWon: 0, lostToSf1: null, resignedWinning: null };
    });
    expect(html).toContain('queens hung');
    expect(html).not.toContain('Stalemated a win');
    expect(html).not.toContain('Stockfish');
  });
  it('personality: a long title and trait never throw', () => {
    for (const l of layouts) {
      const html = render('personality', l, (s) => {
        s.personality = { title: 'The Antidisestablishmentarianist Extraordinaire', slug: 'x', blurb: '', traits: [{ key: 'odd', name: long, blurb: long, score: 1 }] };
      });
      expect(html).toContain(long);
    }
  });
  it('future: no prediction, no study, no what-if', () => {
    for (const l of layouts) {
      const html = render('future', l, (s) => { s.future = { tips: [{ key: 'a', title: 'Fix it', detail: 'Now.', games: 30 }], study: [], prediction: null, whatIf: null }; });
      expect(html).toContain('Fix it.');
      expect(html).not.toContain('What if');
    }
  });
  it('future: a prediction without any rating history still draws', () => {
    expect(render('future', 'mobile', (s) => { s.rating.lines = []; })).toContain('cw-c-future-chart');
  });
});
