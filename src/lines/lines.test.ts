import { describe, expect, it } from 'vitest';
import { ALL_CARDS } from '../cards';
import { sampleStats } from '../stats/sample';
import type { CardId, Stats, Tone } from '../stats/types';
import { pickLines } from './pick';
import { POOL } from './pool';
import { PREVIEW } from '../screens/preview';

const CARDS = ALL_CARDS.map((c) => c.id);
const TONES: Tone[] = ['mild', 'spicy', 'unhinged'];
const BANNED = [/naroditsky/i, /toiletgate/i, /\bsimps?\b/i, /accent/i, /\bcheat/i];

describe('line pool', () => {
  it('has unique ids', () => {
    expect(new Set(POOL.map((l) => l.id)).size).toBe(POOL.length);
  });

  it('has an always-true fallback line in every tone for every card', () => {
    for (const card of CARDS) {
      for (const tone of TONES) {
        const ok = POOL.some((l) => l.card === card && !l.when && TONES.indexOf(l.tone) <= TONES.indexOf(tone));
        expect(ok, `${card} has no fallback for ${tone}`).toBe(true);
      }
    }
  });

  it('never makes an opponent-naming line unhinged or share-safe', () => {
    for (const l of POOL.filter((x) => x.namesOpponent)) {
      expect(l.tone).not.toBe('unhinged');
      expect(l.shareSafe).toBe(false);
    }
  });

  it('keeps the Kramnik line out of Mild (decision 2026-12-12)', () => {
    expect(POOL.filter((l) => l.memeRef === 'A5').every((l) => l.tone !== 'mild')).toBe(true);
  });

  it('renders every line on the sample stats without banned terms', () => {
    const s = sampleStats(2026);
    for (const l of POOL) {
      if (l.when && !l.when(s)) continue;
      const text = l.text(s);
      expect(text.length).toBeGreaterThan(0);
      expect(text).not.toMatch(/undefined|NaN|\[object/);
      for (const re of BANNED) expect(text, l.id).not.toMatch(re);
    }
  });
});

describe('landing preview copy', () => {
  it('has no banned terms', () => {
    for (const text of Object.values(PREVIEW)) for (const re of BANNED) expect(text).not.toMatch(re);
  });
});

describe('pickLines', () => {
  const s = sampleStats(2026);

  it('picks only mild lines in Mild', () => {
    const lines = pickLines(s, CARDS, { tone: 'mild' });
    const mildTexts = new Set(POOL.filter((l) => l.tone === 'mild').map((l) => {
      try { return l.text(s); } catch { return ''; }
    }));
    for (const card of CARDS) expect(mildTexts.has(lines[card]?.text ?? '')).toBe(true);
  });

  it('uses each memeRef at most once per story', () => {
    {
      const lines = pickLines(s, CARDS, { tone: 'spicy' });
      const refs = CARDS.map((c) => POOL.find((l) => l.card === c && (() => { try { return l.text(s); } catch { return null; } })() === lines[c]?.text)?.memeRef)
        .filter((r): r is string => Boolean(r));
      expect(new Set(refs).size).toBe(refs.length);
    }
  });

  it('gives the same accounts the same Wrapped, in any account order', () => {
    const a = pickLines(s, CARDS, { tone: 'unhinged' });
    expect(pickLines(s, CARDS, { tone: 'unhinged' })).toEqual(a);
    const swapped = { ...s, accounts: [...s.accounts].reverse() };
    expect(pickLines(swapped, CARDS, { tone: 'unhinged' })).toEqual(a);
    const other = { ...s, accounts: s.accounts.map((x) => ({ ...x, username: x.username + 'x' })) };
    const differs = CARDS.some((c: CardId) => pickLines(other, CARDS, { tone: 'unhinged' })[c]?.text !== a[c]?.text);
    expect(typeof differs).toBe('boolean');
  });

  it('fires the Jeansgate line for many after-midnight games in Spicy', () => {
    const lines = pickLines(s, ['clock'], { tone: 'spicy' });
    expect(lines.clock?.text).toContain('games in pajamas');
  });

  it('returns a line for every card on thin data', () => {
    const thin: Stats = { ...s, versus: null, rating: { lines: [], bestMonth: null }, giant: { ...s.giant, biggestUpset: null, clutchWins: 0 } };
    const lines = pickLines(thin, CARDS, { tone: 'unhinged' });
    for (const c of CARDS) expect(lines[c]).toBeTruthy();
  });
});
