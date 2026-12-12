import { afterEach, describe, expect, it } from 'vitest';
import { chesscomResult, fillRatingBefore, monthsForYear, normalizeChesscomGame } from './chesscom';
import type { Game } from './types';

type CcGame = Parameters<typeof normalizeChesscomGame>[0];

const base: CcGame = {
  url: 'https://www.chess.com/game/live/1',
  uuid: 'u1',
  end_time: Date.UTC(2026, 10, 3, 15, 20, 0) / 1000,
  rated: true,
  time_class: 'blitz',
  rules: 'chess',
  initial_setup: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
  white: { username: 'Alice', rating: 1500, result: 'win' },
  black: { username: 'bob', rating: 1600, result: 'checkmated' },
  pgn: '[UTCDate "2026.11.03"]\n[UTCTime "15:15:10"]\n\n1. e4 {[%clk 0:02:59]} 1... e5 {[%clk 0:02:58]} 2. Qh5 {[%clk 0:00:01.5]} 2... Nc6 {[%clk 0:02:50]} 1-0',
};

describe('chesscomResult', () => {
  it('maps win, draw and loss codes', () => {
    expect(chesscomResult('win', 'timeout')).toEqual({ result: 'win', endReason: 'timeout' });
    expect(chesscomResult('repetition', 'repetition')).toEqual({ result: 'draw', endReason: 'draw' });
    expect(chesscomResult('timevsinsufficient', 'timeout')).toEqual({ result: 'draw', endReason: 'draw' });
    expect(chesscomResult('resigned', 'win')).toEqual({ result: 'loss', endReason: 'resign' });
    expect(chesscomResult('abandoned', 'win')).toEqual({ result: 'loss', endReason: 'abandon' });
  });
});

describe('normalizeChesscomGame', () => {
  it('normalizes a standard game from the user side (case-insensitive)', () => {
    const g = normalizeChesscomGame(base, 'alice') as Game;
    expect(g.color).toBe('white');
    expect(g.result).toBe('win');
    expect(g.endReason).toBe('checkmate');
    expect(g.startMs).toBe(Date.UTC(2026, 10, 3, 15, 15, 10));
    expect(g.durationSec).toBe(290);
    expect(g.opponent).toEqual({ name: 'bob', rating: 1600, ratingApprox: true, isComputer: false });
    expect(g.clocksCs).toEqual([17900, 17800, 150, 17000]);
    expect(g.userRatingAfter).toBe(1500);
    expect(g.userFinalClockSec).toBe(1.5);
    expect(g.moves).toEqual(['e4', 'e5', 'Qh5', 'Nc6']);
  });

  it('returns a variant record for custom positions and other rules', () => {
    expect(normalizeChesscomGame({ ...base, initial_setup: 'bqnrkrnb/pppppppp/8/8/8/8/PPPPPPPP/BQNRKRNB w KQkq - 0 1' }, 'alice'))
      .toEqual({ platform: 'chesscom', variant: 'fromPosition', color: 'white', result: 'win' });
    expect(normalizeChesscomGame({ ...base, rules: 'chess960' }, 'alice')).toMatchObject({ variant: 'chess960' });
    expect(normalizeChesscomGame({ ...base, rules: 'bughouse' }, 'alice')).toMatchObject({ variant: 'bughouse' });
  });

  it('ignores games the user did not play', () => {
    expect(normalizeChesscomGame(base, 'carol')).toBeNull();
  });

  it('has no duration for daily games', () => {
    expect((normalizeChesscomGame({ ...base, time_class: 'daily' }, 'alice') as Game).durationSec).toBeNull();
  });
});

describe('fillRatingBefore', () => {
  it('uses the previous rated game in the same speed', () => {
    const mk = (speed: Game['speed'], after: number, rated = true) =>
      ({ speed, rated, userRatingAfter: after, userRatingBefore: null, opponent: { name: 'x', rating: null, isComputer: false } }) as Game;
    const games = [mk('blitz', 1500), mk('bullet', 1300), mk('blitz', 1510), mk('blitz', 1490, false), mk('blitz', 1505)];
    fillRatingBefore(games);
    expect(games.map((g) => g.userRatingBefore)).toEqual([null, null, 1500, null, 1510]);
  });
  it('estimates the opponent pre-game rating from the user change', () => {
    const g = { speed: 'blitz', rated: true, userRatingAfter: 1508, userRatingBefore: null, opponent: { name: 'o', rating: 1592, isComputer: false } } as Game;
    const prev = { speed: 'blitz', rated: true, userRatingAfter: 1500, userRatingBefore: null, opponent: { name: 'p', rating: null, isComputer: false } } as Game;
    fillRatingBefore([prev, g]);
    expect(g.opponent.rating).toBe(1600);
  });
});

describe('monthsForYear', () => {
  const tz = process.env.TZ;
  afterEach(() => { process.env.TZ = tz; });
  const archives = ['2025/11', '2025/12', '2026/01', '2026/06', '2026/12', '2027/01'].map(
    (m) => `https://api.chess.com/pub/player/alice/games/${m}`,
  );

  it('adds the previous December east of UTC', () => {
    process.env.TZ = 'Asia/Kolkata';
    expect(monthsForYear(2026, archives)).toEqual(['2025/12', '2026/01', '2026/06', '2026/12']);
  });
  it('adds the next January west of UTC', () => {
    process.env.TZ = 'America/New_York';
    expect(monthsForYear(2026, archives)).toEqual(['2026/01', '2026/06', '2026/12', '2027/01']);
  });
  it('uses only the year in UTC', () => {
    process.env.TZ = 'UTC';
    expect(monthsForYear(2026, archives)).toEqual(['2026/01', '2026/06', '2026/12']);
  });
});
