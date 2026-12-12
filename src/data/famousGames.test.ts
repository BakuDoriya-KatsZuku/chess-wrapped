import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';
import { END_HOLD_MS, FAMOUS_GAMES, FAST_MS, MOVE_MS, START_HOLD_MS, playbackDelay } from './famousGames';

describe('famous games', () => {
  it('has the games the loader promises', () => {
    const ids = FAMOUS_GAMES.map((game) => game.id);
    for (const id of ['double-bongcloud', 'dance-of-the-knights', 'oh-no-my-queen', 'opera-game', 'immortal-game', 'game-of-the-century', 'fools-mate', 'carlsen-nepo-6', 'short-timman', 'legals-mate', 'scholars-mate']) {
      expect(ids).toContain(id);
    }
    expect(new Set(ids).size).toBe(ids.length);
  });

  describe.each(FAMOUS_GAMES)('$title', (game) => {
    it('plays every move legally', () => {
      const chess = new Chess();
      game.moves.forEach((san, i) => {
        expect(() => chess.move(san), `ply ${i + 1}: ${san}`).not.toThrow();
      });
      expect(chess.history()).toEqual(game.moves);
    });

    it('ends the way the data says', () => {
      const chess = new Chess();
      for (const san of game.moves) chess.move(san);
      if (game.end === 'checkmate') expect(chess.isCheckmate()).toBe(true);
      if (game.end === 'repetition') expect(chess.isThreefoldRepetition()).toBe(true);
      if (game.end === 'other') expect(chess.isGameOver()).toBe(false);
    });

    it('has a usable skip point and captions', () => {
      if (game.keyPly !== undefined) {
        expect(game.keyPly).toBeGreaterThan(0);
        expect(game.keyPly).toBeLessThan(game.moves.length);
      }
      expect(game.caption.mild.length).toBeGreaterThan(0);
      expect(game.caption.spicy.length).toBeGreaterThan(0);
    });
  });

  it('paces playback: holds on the start and end, fast through the quiet middle of long games', () => {
    const short = FAMOUS_GAMES.find((g) => g.id === 'fools-mate')!;
    expect(playbackDelay(short, 0)).toBe(START_HOLD_MS);
    expect(playbackDelay(short, 2)).toBe(MOVE_MS);
    expect(playbackDelay(short, short.moves.length)).toBe(END_HOLD_MS);

    const long = FAMOUS_GAMES.find((g) => g.id === 'carlsen-nepo-6')!;
    expect(long.moves.length).toBe(271);
    expect(playbackDelay(long, 20)).toBe(FAST_MS);
    expect(playbackDelay(long, long.keyPly!)).toBe(MOVE_MS);
    expect(playbackDelay(long, long.keyPly! + 3)).toBe(MOVE_MS);
    expect(playbackDelay(long, 250)).toBe(FAST_MS);
    expect(playbackDelay(long, long.moves.length)).toBe(END_HOLD_MS);
  });

  it('plays every game in under three minutes', () => {
    for (const game of FAMOUS_GAMES) {
      let ms = 0;
      for (let ply = 0; ply <= game.moves.length; ply++) ms += playbackDelay(game, ply);
      expect(ms, game.id).toBeLessThan(180_000);
    }
  });

  it('keeps captions free of the removed "meanwhile" copy', () => {
    for (const game of FAMOUS_GAMES) {
      expect(`${game.caption.mild} ${game.caption.spicy}`).not.toMatch(/meanwhile/i);
    }
  });
});
