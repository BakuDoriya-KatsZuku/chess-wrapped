import { describe, expect, it, vi } from 'vitest';
import { ALL_CARDS } from '../cards';
import { CONSOLE_COMMANDS, installConsoleEggs } from './console';
import { EGGS, EGG_IDS, eggForPlace } from './data';
import { BONGCLOUD, BRILLIANCY_GAME, CENTURY_GAME, IMMORTAL_GAME, LASKER_TRAP, OPERA_GAME, viewAt } from './games';
import {
  addFound, createTapCounter, DIYA_SEQUENCE, FOUND_KEY, readFound, SEQUENCE_STEP_MS, visibleFrames, type KeyValueStore,
} from './logic';
import { fetchViramRatings, formatRating, LICHESS_SNAPSHOT, parseChessCom, parseLichess } from './ratings';
import { discoverEgg, getJustFound } from './state';

function memoryStore(initial?: string): KeyValueStore & { data: Map<string, string> } {
  const data = new Map<string, string>(initial ? [[FOUND_KEY, initial]] : []);
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
}

describe('found-state storage', () => {
  it('reads empty for missing, broken or wrong-shaped data', () => {
    expect(readFound(memoryStore())).toEqual([]);
    expect(readFound(memoryStore('not json'))).toEqual([]);
    expect(readFound(memoryStore('{"a":1}'))).toEqual([]);
    expect(readFound(null)).toEqual([]);
  });

  it('adds ids in order without duplicates and persists them', () => {
    const store = memoryStore();
    expect(addFound('opera', store)).toEqual(['opera']);
    expect(addFound('jee', store)).toEqual(['opera', 'jee']);
    expect(addFound('opera', store)).toEqual(['opera', 'jee']);
    expect(JSON.parse(store.data.get(FOUND_KEY)!)).toEqual(['opera', 'jee']);
    expect(readFound(store)).toEqual(['opera', 'jee']);
  });

  it('drops non-strings, duplicates and unknown ids when a valid set is given', () => {
    const store = memoryStore('["opera",3,"opera","ghost","jee"]');
    expect(readFound(store)).toEqual(['opera', 'ghost', 'jee']);
    expect(readFound(store, EGG_IDS)).toEqual(['opera', 'jee']);
    expect(addFound('ghost', store, EGG_IDS)).toEqual(['opera', 'jee']);
  });

  it('keeps working when the store throws', () => {
    const broken: KeyValueStore = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('full'); } };
    expect(readFound(broken)).toEqual([]);
    expect(addFound('opera', broken)).toEqual(['opera']);
  });

  it('discoverEgg stores the id and remembers it as the latest find', () => {
    const store = memoryStore();
    expect(discoverEgg('diya', store)).toEqual(['diya']);
    expect(getJustFound()).toBe('diya');
    expect(discoverEgg('nope', store)).toEqual(['diya']);
    expect(getJustFound()).toBe('diya');
  });
});

describe('tap counter (triple-tap eggs)', () => {
  it('fires on the third tap inside the window and resets', () => {
    const tap = createTapCounter(3, 1000);
    expect([tap(0), tap(300), tap(600)]).toEqual([false, false, true]);
    expect([tap(700), tap(800)]).toEqual([false, false]);
    expect(tap(900)).toBe(true);
  });

  it('starts over when a tap comes too late', () => {
    const tap = createTapCounter(3, 1000);
    expect([tap(0), tap(500), tap(2000), tap(2400)]).toEqual([false, false, false, false]);
    expect(tap(2800)).toBe(true);
  });
});

describe('diya sequence', () => {
  it('is Diya, then Progress chart, then Smiley face', () => {
    expect(DIYA_SEQUENCE.map((f) => f.label)).toEqual(['Diya', 'Progress chart', 'Smiley face']);
    expect(DIYA_SEQUENCE.map((f) => f.glyph)).toEqual(['🪔', '📈', '🙂']);
  });

  it('shows one frame at a time, in order, and stops at the last', () => {
    const n = DIYA_SEQUENCE.length;
    expect(visibleFrames(n, 0)).toBe(1);
    expect(visibleFrames(n, SEQUENCE_STEP_MS - 1)).toBe(1);
    expect(visibleFrames(n, SEQUENCE_STEP_MS)).toBe(2);
    expect(visibleFrames(n, SEQUENCE_STEP_MS * 2)).toBe(3);
    expect(visibleFrames(n, 60_000)).toBe(3);
    expect(visibleFrames(0, 1000)).toBe(0);
    expect(visibleFrames(n, -5)).toBe(1);
  });
});

describe('egg catalogue', () => {
  it('has exactly one egg for every story card, one for landing and loader, and the console eggs', () => {
    for (const card of ALL_CARDS) {
      expect(EGGS.filter((e) => e.place === card.id), card.id).toHaveLength(1);
    }
    expect(eggForPlace('landing')).toBeDefined();
    expect(eggForPlace('loader')).toBeDefined();
    expect(EGGS.filter((e) => e.place === 'console')).toHaveLength(Object.keys(CONSOLE_COMMANDS).length);
    expect(new Set(EGGS.map((e) => e.id)).size).toBe(EGGS.length);
  });

  it('gives every spot an accessible name, a trigger and a position inside the frame', () => {
    for (const e of EGGS.filter((x) => x.place !== 'console')) {
      expect(e.hint.length, e.id).toBeGreaterThan(0);
      expect(e.glyph.length, e.id).toBeGreaterThan(0);
      for (const [layout, w, h] of [['mobile', 390, 844], ['desktop', 1440, 900]] as const) {
        const p = e.pos[layout];
        const x = p.left ?? (p.right != null ? w - p.right - 24 : NaN);
        const y = p.top ?? (p.bottom != null ? h - p.bottom - 24 : NaN);
        expect(x, `${e.id} ${layout} x`).toBeGreaterThanOrEqual(0);
        expect(y, `${e.id} ${layout} y`).toBeGreaterThanOrEqual(0);
        expect(x + 24, `${e.id} ${layout} x`).toBeLessThanOrEqual(w);
        expect(y + 24, `${e.id} ${layout} y`).toBeLessThanOrEqual(h);
      }
    }
  });

  it('includes Viram’s required eggs', () => {
    const find = (id: string) => EGGS.find((e) => e.id === id);
    expect(find('ratings')?.body.kind).toBe('ratings');
    expect(find('brilliancy')?.body.kind).toBe('board');
    expect(JSON.stringify(find('jee'))).toContain('23');
    expect(find('diya')?.body.kind).toBe('sequence');
    expect(find('codestars')?.glyph).toBe('CodeStars');
    expect(JSON.stringify(EGGS)).toMatch(/Samay Raina/);
    expect(JSON.stringify(EGGS)).toMatch(/Sagar Shah/);
  });

  it('keeps to the guardrails', () => {
    const all = JSON.stringify(EGGS);
    for (const banned of [/naroditsky/i, /toiletgate/i, /\bsimps?\b/i, /cheat/i]) expect(all).not.toMatch(banned);
  });

  it('is deterministic: the same egg for the same card every time', () => {
    for (const card of ALL_CARDS) expect(eggForPlace(card.id)).toBe(eggForPlace(card.id));
  });
});

describe('board eggs replay cleanly', () => {
  const games = { OPERA_GAME, IMMORTAL_GAME, CENTURY_GAME, LASKER_TRAP, BONGCLOUD, BRILLIANCY_GAME };
  for (const [name, g] of Object.entries(games)) {
    it(`${name}: every move is legal and start/end are in range`, () => {
      expect(g.start).toBeGreaterThan(0);
      expect(g.end).toBeGreaterThanOrEqual(g.start);
      expect(g.end).toBeLessThanOrEqual(g.moves.length);
      expect(viewAt(g, g.moves.length).san).toBe(g.moves[g.moves.length - 1].replace(/[+#]$/, '') + (g.moves[g.moves.length - 1].match(/[+#]$/)?.[0] ?? ''));
    });
  }

  it('Opera Game, Immortal Game, Game of the Century and the brilliancy end in checkmate on the last stepped ply', () => {
    for (const g of [OPERA_GAME, IMMORTAL_GAME, CENTURY_GAME, BRILLIANCY_GAME]) {
      expect(viewAt(g, g.end).mate).toBe(true);
      expect(viewAt(g, g.start).mate).toBe(false);
    }
    expect(OPERA_GAME.moves).toHaveLength(33);
    expect(IMMORTAL_GAME.moves).toHaveLength(45);
    expect(CENTURY_GAME.moves).toHaveLength(82);
  });

  it('the brilliancy is a queen sacrifice that mates in two', () => {
    const g = BRILLIANCY_GAME;
    expect(g.moves.slice(g.start)).toEqual(['Qxh2+', 'Qxh2', 'Rxh2#']);
    const before = viewAt(g, g.start);
    expect(before.label).toBe('24.Rg1');
    expect(viewAt(g, g.start + 1).label).toBe('24...Qxh2+');
    expect(viewAt(g, g.end).label).toBe('25...Rxh2#');
    expect(g.url).toBe('https://lichess.org/Vv98P4tp/black#47');
  });

  it('the Lasker trap ends with the knight underpromotion giving check', () => {
    const v = viewAt(LASKER_TRAP, LASKER_TRAP.end);
    expect(v.san).toBe('fxg1=N+');
    expect(v.check).toBe('e2');
  });

  it('never throws on a bad move list', () => {
    const v = viewAt({ moves: ['e4', 'e5', 'Zz9', 'Nf3'] }, 4);
    expect(v.san).toBe('e5');
  });
});

describe('Viram’s ratings', () => {
  const lichessJson = { id: 'uzuha_sasuto', perfs: { bullet: { games: 10179, rating: 2230 }, blitz: { games: 165, rating: 1870, prov: true }, rapid: { games: 457, rating: 1940 }, classical: { games: 0, rating: 1500, prov: true } } };
  const chesscomJson = { chess_rapid: { last: { rating: 1500 } }, chess_blitz: { last: { rating: 1400 } }, chess_bullet: { last: { rating: 1300 } }, chess_daily: { last: { rating: 1200 } } };

  it('parses the Lichess profile', () => {
    const r = parseLichess(lichessJson)!;
    expect([r.bullet, r.blitz, r.rapid]).toEqual([2230, 1870, 1940]);
    expect(r.provisional).toEqual(['blitz']);
    expect(formatRating(r, 'blitz')).toBe('1870?');
    expect(formatRating(r, 'bullet')).toBe('2230');
    expect(parseLichess({})).toBeNull();
    expect(parseLichess(null)).toBeNull();
  });

  it('parses the Chess.com stats', () => {
    const r = parseChessCom(chesscomJson)!;
    expect([r.bullet, r.blitz, r.rapid]).toEqual([1300, 1400, 1500]);
    expect(parseChessCom({ message: 'Not found' })).toBeNull();
  });

  it('keeps a Lichess snapshot taken from the live profile', () => {
    expect(LICHESS_SNAPSHOT).toEqual({ bullet: 2223, blitz: 1863, rapid: 1938, provisional: ['blitz'] });
  });

  const ok = (body: unknown) => ({ ok: true, json: async () => body }) as Response;

  it('uses live numbers for both sites when both answer', async () => {
    const fetchFn = vi.fn(async (url: RequestInfo | URL) => ok(String(url).includes('lichess') ? lichessJson : chesscomJson));
    const r = await fetchViramRatings(fetchFn as unknown as typeof fetch);
    expect(r.live).toEqual({ lichess: true, chesscom: true });
    expect(r.chesscom?.rapid).toBe(1500);
    expect(fetchFn).toHaveBeenCalledTimes(2);
  });

  it('falls back per site: Lichess to the snapshot, Chess.com to nothing', async () => {
    const blocked = vi.fn(async (url: RequestInfo | URL) => {
      if (String(url).includes('chess.com')) return { ok: false, status: 403, json: async () => ({}) } as Response;
      throw new TypeError('offline');
    });
    const r = await fetchViramRatings(blocked as unknown as typeof fetch);
    expect(r.live).toEqual({ lichess: false, chesscom: false });
    expect(r.lichess).toEqual(LICHESS_SNAPSHOT);
    expect(r.chesscom).toBeNull();
  });
});

describe('console eggs', () => {
  it('every command points at a console egg', () => {
    for (const cmd of Object.values(CONSOLE_COMMANDS)) {
      expect(EGG_IDS.has(cmd.egg)).toBe(true);
      expect(EGGS.find((e) => e.id === cmd.egg)?.place).toBe('console');
      expect(cmd.lines.length).toBeGreaterThan(0);
    }
    expect(CONSOLE_COMMANDS.enPassant.lines[0]).toBe('Holy hell.');
  });

  it('installs nothing and throws nothing without a browser', () => {
    expect(() => installConsoleEggs()).not.toThrow();
  });
});
