import { describe, expect, it } from 'vitest';
import { ALL_CARDS } from '../cards';
import { sampleStats } from '../stats/sample';
import type { CardId, Stats } from '../stats/types';
import { pickLines } from './pick';
import { POOL } from './pool';
import { SOURCES } from './sources';

const CARDS = ALL_CARDS.map((c) => c.id);

/** Terms no line or source title may contain (guardrails in /code/.plans/full-product-context.md). */
const BANNED = [
  /naroditsky/i, /toiletgate/i, /\bsimps?\b/i, /accent/i, /\bcheat/i, /\bfraud/i, /\bdoping\b/i, /\bengine help\b/i, /\bbeads?\b/i, /\bniemann\b/i,
  // appearance, gender, race, nationality, mental health
  /\b(ugly|fat|bald|skinny|handsome|beautiful|sexy|attractive|gorgeous|haircut|bodied)\b/i,
  /\b(girls?|boys?|bitch|slut|retard(ed)?|autis(t|tic)|psycho|insane|crazy|depress(ed|ion)|suicid\w*|mentally)\b/i,
  /\b(racist|racism|jewish|muslim|gay)\b/i,
];
/** B2 is the one line allowed to talk about a dress: it is the bank moment itself. */
const APPEARANCE_OK = new Set(['B2']);

const thin = (s: Stats): Stats => ({
  ...s,
  volume: { games: 12, hours: 1, busiestDay: null, byMonth: Array(12).fill(0) },
  versus: null,
  speeds: { counts: { bullet: 0, blitz: 12, rapid: 0, classical: 0, daily: 0 }, total: 12, top: 'blitz' },
  clock: { ...s.clock, byHour: Array(24).fill(0), afterMidnight: 0, blocks: s.clock.blocks.map((b) => ({ ...b, games: 0, perGame: null })) },
  results: { ...s.results, wins: 5, losses: 6, draws: 1, winPct: 41.7, lossPct: 50, drawPct: 8.3, lossesOnTime: 0, winsBy: { checkmate: 0, resign: 0, timeout: 0, other: 0 } },
  streaks: { longestWin: null, longestLoss: null, winPctAfterLoss: null, winPctAfterWin: null, quickRequeues: 0 },
  rating: { lines: [], bestMonth: null },
  giant: { biggestUpset: null, clutchWins: 0, avgOpp: { won: null, lost: null, drew: null } },
  openings: { whiteGames: 0, blackGames: 0, firstMoves: [], topWhite: null, topBlack: null, facedWhite: null, facedBlack: null },
  rivals: { nemesis: null, victim: null, uniqueOpponents: 0 },
  intro: { memberSinceYear: null },
  pieces: null, variants: null, trophies: null, shame: null, bestGame: null, learn: null, twin: null, kryptonite: null,
  champion: null, personality: null, puzzles: null, future: null, percentiles: null,
});

const sample = sampleStats(2026);
/** Text of a line, or '' when its trigger does not fire (a line's text may assume its trigger). */
const textOf = (l: (typeof POOL)[number], s: Stats) => (l.when && !l.when(s) ? '' : l.text(s));
const bad = /undefined|NaN|\[object|null|Infinity/;

describe('line pool', () => {
  it('has 100-200 lines with unique ids', () => {
    expect(POOL.length).toBeGreaterThanOrEqual(100);
    expect(POOL.length).toBeLessThanOrEqual(200);
    expect(new Set(POOL.map((l) => l.id)).size).toBe(POOL.length);
  });

  it('covers many different references on every card', () => {
    expect(new Set(POOL.map((l) => l.memeRef)).size).toBeGreaterThanOrEqual(100);
    for (const card of CARDS) {
      expect(new Set(POOL.filter((l) => l.card === card).map((l) => l.memeRef)).size, card).toBeGreaterThanOrEqual(2);
    }
  });

  it('gives every line a source with an https URL and a title', () => {
    for (const l of POOL) {
      expect(l.source, l.id).toBeTruthy();
      expect(l.source.ref).toBe(l.memeRef);
      expect(l.source.url, l.id).toMatch(/^https:\/\/[^\s]+$/);
      expect(l.source.title.length, l.id).toBeGreaterThan(3);
      expect(['youtube', 'reddit', 'image', 'article', 'game']).toContain(l.source.kind);
      if (l.source.kind === 'youtube') expect(l.source.url).toMatch(/youtube\.com\/watch\?v=|youtu\.be\//);
    }
    for (const src of Object.values(SOURCES)) expect(src.url).toMatch(/^https:\/\//);
  });

  it('has an always-true line on every card, whose reference no other card uses', () => {
    for (const card of CARDS) {
      const fallbacks = POOL.filter((l) => l.card === card && !l.when);
      expect(fallbacks.length, `${card} has no always-true line`).toBeGreaterThan(0);
      const exclusive = fallbacks.some((f) => !POOL.some((l) => l.card !== card && l.memeRef === f.memeRef));
      expect(exclusive, `${card} has no always-true line with a reference of its own`).toBe(true);
    }
  });

  it('keeps the guardrails: banned terms never appear in a line or a source title', () => {
    for (const l of POOL) {
      for (const re of BANNED) expect(l.source.title, l.id).not.toMatch(re);
    }
    // Render every line on several stat sets, including thin data.
    for (const stats of [sample, thin(sample)]) {
      for (const l of POOL) {
        if (l.when && !l.when(stats)) continue;
        const text = l.text(stats);
        for (const re of BANNED) expect(text, l.id).not.toMatch(re);
      }
    }
    // The appearance rule has one exception, and it is the bank moment.
    for (const l of POOL.filter((x) => !APPEARANCE_OK.has(x.memeRef))) {
      expect(textOf(l, sample), l.id).not.toMatch(/\bdress\b/i);
    }
  });

  it('keeps Nice game. Nice dress. as one of several summary lines', () => {
    const dress = POOL.filter((l) => l.card === 'summary' && /Nice dress/.test(textOf(l, sample)));
    expect(dress.length).toBeGreaterThanOrEqual(1);
    expect(POOL.filter((l) => l.card === 'summary').length).toBeGreaterThan(dress.length);
  });

  it('never accuses anybody and keeps opponent-naming lines neutral and off share images', () => {
    expect(POOL.some((l) => /Elon|beads|vibrating|where the moves came from/i.test(textOf(l, sample)))).toBe(false);
    for (const l of POOL.filter((x) => x.namesOpponent)) {
      expect(l.shareSafe).toBe(false);
      expect(l.card).toBe('rivals');
    }
  });

  it('renders every triggered line without "undefined", "NaN" or "null" on the sample stats', () => {
    for (const l of POOL) {
      if (l.when && !l.when(sample)) continue;
      const text = l.text(sample);
      expect(text.length, l.id).toBeGreaterThan(0);
      expect(text, l.id).not.toMatch(bad);
    }
  });

  it('renders every triggered line without "undefined", "NaN" or "null" on thin stats', () => {
    const t = thin(sample);
    for (const l of POOL) {
      let on = true;
      try { on = l.when ? l.when(t) : true; } catch { throw new Error(`${l.id}: when() threw on thin stats`); }
      if (!on) continue;
      const text = l.text(t);
      expect(text, l.id).not.toMatch(bad);
    }
  });

  it('keeps every line short enough for the sticker on a phone (3 lines)', () => {
    for (const l of POOL) {
      if (l.when && !l.when(sample)) continue;
      expect(l.text(sample).length, l.id).toBeLessThanOrEqual(120);
    }
  });

  it('keeps bank facts that were corrected by the source check', () => {
    const all = POOL.map((l) => textOf(l, sample)).join('\n');
    expect(all).not.toMatch(/mates in under 17/i);
    expect(all).not.toMatch(/Fressinet resign/);
  });
});

describe('pickLines', () => {
  const lines = pickLines(sample, CARDS);

  it('picks a line with a source for every card, on sample and thin stats', () => {
    for (const stats of [sample, thin(sample)]) {
      const out = pickLines(stats, CARDS);
      for (const c of CARDS) {
        expect(out[c], c).toBeTruthy();
        expect(out[c]!.source, c).toBeTruthy();
        expect(out[c]!.text).not.toMatch(bad);
      }
    }
  });

  it('uses each memeRef at most once per story', () => {
    const refs = CARDS.map((c) => lines[c]!.source!.ref);
    expect(new Set(refs).size).toBe(refs.length);
  });

  it('gives the same accounts the same Wrapped, in any account order, run after run', () => {
    expect(pickLines(sample, CARDS)).toEqual(lines);
    const swapped = { ...sample, accounts: [...sample.accounts].reverse() };
    expect(pickLines(swapped, CARDS)).toEqual(lines);
    const upper = { ...sample, accounts: sample.accounts.map((a) => ({ ...a, username: a.username.toUpperCase() })) };
    expect(pickLines(upper, CARDS)).toEqual(lines);
  });

  it('does not depend on the clock or on randomness', () => {
    const realNow = Date.now;
    const realRandom = Math.random;
    try {
      Date.now = () => 1;
      Math.random = () => 0.123;
      expect(pickLines(sample, CARDS)).toEqual(lines);
    } finally {
      Date.now = realNow;
      Math.random = realRandom;
    }
  });

  it('picks from the top band by trigger strength', () => {
    const picked = pickLines(sample, ['clock'], {}).clock!;
    const line = POOL.find((l) => l.card === 'clock' && l.text(sample) === picked.text)!;
    const scores = POOL.filter((l) => l.card === 'clock' && (!l.when || l.when(sample))).map((l) => (l.strength?.(sample) ?? 0) + l.priority);
    expect((line.strength?.(sample) ?? 0) + line.priority).toBeGreaterThanOrEqual(Math.max(...scores) - 0.1);
  });

  it('fires the Jeansgate line for many after-midnight games', () => {
    expect(pickLines(sample, ['clock']).clock?.text).toContain('pajamas');
    expect(pickLines(sample, ['clock']).clock?.source?.ref).toBe('A1');
  });

  it('can differ between different accounts with the same stats', () => {
    const outs = new Set<string>();
    for (const suffix of ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']) {
      const other = { ...sample, accounts: sample.accounts.map((x) => ({ ...x, username: x.username + suffix })) };
      outs.add(JSON.stringify(CARDS.map((c: CardId) => pickLines(other, CARDS)[c]?.text)));
    }
    expect(outs.size).toBeGreaterThan(1);
  });
});
