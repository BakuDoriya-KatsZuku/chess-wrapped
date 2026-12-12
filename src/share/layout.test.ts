import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ALL_CARDS } from '../cards';
import { sampleStats } from '../stats/sample';
import type { Stats } from '../stats/types';
import { contrastRatio, gradientStops, hexToRgb } from './image';
import { imageContent, opponentNames, shareSafeLine } from './content';
import {
  CONTENT_W, IMAGE_H, IMAGE_W, LAST_Y, SAFE_TOP, SIDE, fitText, imageFileName, layoutImage, wrapWords, type Measure,
} from './layout';

/** Fake measurer: every glyph is 0.62 em wide (about Inter/Unbounded average, a bit wider than Inter). */
const measure: Measure = (font, text) => text.length * font.size * (font.kind === 'display' ? 0.78 : 0.6);

const stats = sampleStats(2026);
const accounts = stats.accounts.map((a) => ({ platform: a.platform, username: a.username }));

describe('image geometry', () => {
  it('is 1080 x 1920 with a 120 px top and 240 px bottom safe area', () => {
    expect(IMAGE_W).toBe(1080);
    expect(IMAGE_H).toBe(1920);
    expect(SAFE_TOP).toBe(120);
    expect(LAST_Y).toBe(1920 - 240);
  });

  it.each(ALL_CARDS.map((c) => c.id))('card %s keeps everything inside the safe area and the stack apart', (id) => {
    const content = imageContent(id, stats, 'Nice game. Nice dress. You played 2,879 of them and still hung the queen on move 9.');
    const l = layoutImage(content, 2026, accounts, measure);
    expect(l.wordmark.y).toBeGreaterThanOrEqual(SAFE_TOP);
    expect(l.bottom).toBeLessThanOrEqual(LAST_Y);
    for (const block of [l.hero, l.caption]) {
      expect(block.x).toBeGreaterThanOrEqual(SIDE);
      const widest = Math.max(...block.lines.map((t) => measure(block.font, t)));
      expect(widest).toBeLessThanOrEqual(CONTENT_W);
      expect(block.y).toBeGreaterThanOrEqual(SAFE_TOP);
    }
    for (const f of l.facts) expect(f.x + f.w).toBeLessThanOrEqual(SIDE + CONTENT_W);
    for (const c of l.chips) {
      expect(c.x + c.w).toBeLessThanOrEqual(SIDE + CONTENT_W);
      expect(c.y + c.h).toBeLessThanOrEqual(LAST_Y);
    }
    // vertical order: tag < hero < caption < facts < meme < chips, no overlaps
    const heroBottom = l.hero.y + l.hero.lines.length * l.hero.lineHeight;
    expect(l.hero.y).toBeGreaterThanOrEqual(l.tag.y + l.tag.h);
    expect(l.caption.y).toBeGreaterThanOrEqual(heroBottom);
    const capBottom = l.caption.y + l.caption.lines.length * l.caption.lineHeight;
    const factsBottom = l.facts.length ? Math.max(...l.facts.map((f) => f.y + f.h)) : capBottom;
    expect(factsBottom).toBeGreaterThanOrEqual(capBottom);
    if (l.meme) expect(l.meme.y).toBeGreaterThanOrEqual(factsBottom + 20);
    if (l.meme && l.chips.length) expect(l.meme.y + l.meme.h).toBeLessThanOrEqual(l.chips[0].y);
  });

  it('survives long usernames and a missing line', () => {
    const acc = [{ platform: 'chesscom' as const, username: 'a'.repeat(25) }, { platform: 'lichess' as const, username: 'b'.repeat(30) }];
    const l = layoutImage(imageContent('summary', stats, null), 2026, acc, measure);
    expect(l.meme).toBeNull();
    for (const c of l.chips) expect(c.x + c.w).toBeLessThanOrEqual(SIDE + CONTENT_W);
    expect(l.bottom).toBeLessThanOrEqual(LAST_Y);
  });

  it('wraps words and trims with an ellipsis', () => {
    const f = { kind: 'body' as const, weight: 700, size: 10 };
    expect(wrapWords('aa bb cc dd', 40, f, measure)).toEqual(['aa bb', 'cc dd']);
    expect(fitText('abcdefghij', 30, f, measure).endsWith('…')).toBe(true);
    expect(fitText('abc', 30, f, measure)).toBe('abc');
  });
});

describe('file name', () => {
  it('follows chess-wrapped-<year>-<username>-<card>.png', () => {
    expect(imageFileName(2026, 'knightrider42', 'volume')).toBe('chess-wrapped-2026-knightrider42-volume.png');
    expect(imageFileName(2025, 'knight_rider-42', 'best')).toBe('chess-wrapped-2025-knight_rider-42-best.png');
  });
  it('sanitizes odd names', () => {
    expect(imageFileName(2026, '../etc/pass wd', 'x')).toBe('chess-wrapped-2026-etcpasswd-x.png');
    expect(imageFileName(2026, undefined, 'summary')).toBe('chess-wrapped-2026-player-summary.png');
  });
});

describe('share-safe content', () => {
  it('has content for all 23 cards', () => {
    expect(ALL_CARDS).toHaveLength(23);
    for (const c of ALL_CARDS) {
      const x = imageContent(c.id, stats, null);
      expect(x.hero.length, c.id).toBeGreaterThan(0);
      expect(x.tag.length, c.id).toBeGreaterThan(0);
    }
  });

  it('never prints a line that names an opponent', () => {
    const names = opponentNames(stats);
    expect(names).toContain('pawnstorm_99');
    expect(shareSafeLine('Lost to pawnstorm_99 again. Classic.', stats, 'results')).toBeNull();
    expect(shareSafeLine('Lost to PAWNSTORM_99 again.', stats, 'results')).toBeNull();
    expect(shareSafeLine('642 games after midnight.', stats, 'clock')).toBe('642 games after midnight.');
    expect(shareSafeLine(null, stats, 'clock')).toBeNull();
  });

  it('rivals and twin images carry no meme line, usernames only in neutral text', () => {
    const rivals = imageContent('rivals', stats, 'A line about anything.');
    expect(rivals.line).toBeNull();
    expect(rivals.caption).toContain('@pawnstorm_99');
    expect(rivals.caption).not.toMatch(/nemesis|victim|cheat/i);
    const twin = imageContent('twin', stats, 'A line.');
    expect(twin.line).toBeNull();
    expect(twin.caption).toContain('@tactic_tortoise');
  });

  it('kryptonite shows the style, never the person', () => {
    const noTwin: Stats = { ...stats, twin: null };
    const c = imageContent('twin', noTwin, null);
    const text = JSON.stringify(c);
    expect(text).toContain('London');
    expect(text).not.toContain('pawnstorm_99');
    const withTwin = JSON.stringify(imageContent('twin', stats, null));
    expect(withTwin).not.toContain('pawnstorm_99');
  });
});

describe('contrast (WCAG AA)', () => {
  const tokens = readFileSync(new URL('../styles/tokens.css', import.meta.url), 'utf8');
  const token = (name: string) => new RegExp(`${name}:\\s*([^;]+);`).exec(tokens)?.[1].trim() ?? '';
  const ink = token('--cw-ink');
  const paper = token('--cw-paper');
  const mix = (a: string, b: string, t: number) => {
    const [r1, g1, b1] = hexToRgb(a);
    const [r2, g2, b2] = hexToRgb(b);
    const h = (n: number) => Math.round(n).toString(16).padStart(2, '0');
    return `#${h(r1 + (r2 - r1) * t)}${h(g1 + (g2 - g1) * t)}${h(b1 + (b2 - b1) * t)}`;
  };

  it.each(ALL_CARDS.map((c) => [c.id, c.gradient, c.frameTone] as const))('card %s: large text on the %s gradient', (_id, gradient, tone) => {
    const stops = gradientStops(token(`--cw-grad-${gradient}`));
    expect(stops.length).toBeGreaterThanOrEqual(2);
    const fg = tone === 'dark' ? paper : ink;
    let min = Infinity;
    for (let i = 0; i <= 20; i++) min = Math.min(min, contrastRatio(fg, mix(stops[0].color, stops[1].color, i / 20)));
    // Hero, headline and wordmark are all "large text" (24 px bold and up at 1080 px wide): 3:1.
    expect(min).toBeGreaterThanOrEqual(3);
  });

  it('solid pills, chips and the meme sticker pass 4.5:1', () => {
    expect(contrastRatio(ink, paper)).toBeGreaterThanOrEqual(4.5);
  });
});
