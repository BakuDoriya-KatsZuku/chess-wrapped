import { describe, expect, it } from 'vitest';
import { sampleStats } from '../stats/sample';
import { clearLocalKeys, STORAGE_PREFIX } from './clearData';
import { compareRows, headToHead, sideFromChallenge, sideFromStats, verdict } from './compareRows';
import type { ChallengePayload } from './challenge';

const stats = sampleStats(2026);
const you = sideFromStats(stats, 'you');
const link: ChallengePayload = { v: 1, y: 2026, a: [['l', 'forkqueen_88']], g: 2140, w: 520, s: 9, k: [1612], c: 'alekhine', b: 11 };

describe('compare rows', () => {
  it('reads the challenger from the link and marks higher values', () => {
    const them = sideFromChallenge(link);
    expect(them).toMatchObject({ name: 'forkqueen_88', games: 2140, winPct: 52, streak: 9, peak: 1612, champion: 'Alekhine', badges: 11, opening: null });
    const rows = compareRows(you, them);
    const by = Object.fromEntries(rows.map((r) => [r.key, r]));
    expect(by.games).toMatchObject({ you: '2,879', them: '2,140', winner: 'you' });
    expect(by.win).toMatchObject({ you: '49.4%', them: '52%', winner: 'them' });
    expect(by.streak.winner).toBe('you');
    expect(by.peak).toMatchObject({ you: '1,784', them: '1,612', winner: 'you' });
    expect(by.champion.text).toBe(true);
    expect(by.opening.them).toBe('-');
  });

  it('leaves rows out when neither side has the value, and never picks a winner for a tie', () => {
    const a = { ...you, streak: null, badges: null, champion: null, opening: null, peak: 1500, games: 10, winPct: 50 };
    const b = { ...a, name: 'b' };
    const rows = compareRows(a, b);
    expect(rows.map((r) => r.key)).toEqual(['games', 'win', 'peak']);
    expect(rows.every((r) => r.winner === null)).toBe(true);
  });

  it('says who leads on win rate', () => {
    const them = sideFromChallenge(link);
    expect(verdict(you, them)).toBe('They lead your win rate by 2.6 points.');
    expect(verdict({ ...you, winPct: 55 }, them)).toBe('You beat their win rate by 3 points.');
    expect(verdict({ ...you, winPct: 52 }, them)).toBe('Same win rate. Rematch?');
  });
});

describe('head to head', () => {
  const g = (name: string, result: 'win' | 'loss' | 'draw') => ({ opponent: { name }, result });
  it('counts only games against the friend, ignoring case', () => {
    const games = [g('Friend_1', 'win'), g('friend_1', 'loss'), g('FRIEND_1', 'draw'), g('friend_1', 'win'), g('other', 'win')];
    expect(headToHead(games, 'friend_1')).toEqual({ wins: 2, losses: 1, draws: 1, games: 4 });
    expect(headToHead(games, 'nobody')).toEqual({ wins: 0, losses: 0, draws: 0, games: 0 });
  });
});

describe('clear saved data', () => {
  it('removes only cw- keys', () => {
    const store = new Map<string, string>([['cw-loader-mode', 'solve'], ['cw-eggs', '[1]'], ['other', 'x'], ['cwx', 'y']]);
    const fake = {
      get length() { return store.size; },
      key: (i: number) => [...store.keys()][i] ?? null,
      removeItem: (k: string) => void store.delete(k),
    };
    expect(STORAGE_PREFIX).toBe('cw-');
    expect(clearLocalKeys(fake)).toBe(2);
    expect([...store.keys()]).toEqual(['other', 'cwx']);
  });
});
