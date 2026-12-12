import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';
import { FAMOUS_GAMES } from './famousGames';

describe('famous games', () => {
  it('has the games the loader promises', () => {
    const ids = FAMOUS_GAMES.map((game) => game.id);
    for (const id of ['double-bongcloud', 'dance-of-the-knights', 'oh-no-my-queen', 'opera-game', 'immortal-game', 'game-of-the-century', 'fools-mate']) {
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
});
