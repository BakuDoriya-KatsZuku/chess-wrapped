import { describe, expect, it } from 'vitest';
import { sampleStats } from '../stats/sample';
import {
  buildChallenge, challengeFromHash, challengeUrl, challengeView, decodeChallenge, encodeChallenge, encodeCompact,
  MAX_LINK_PAYLOAD_CHARS, validateChallenge, type ChallengePayload,
} from './challenge';

const sample: ChallengePayload = {
  v: 1, y: 2026, a: [['c', 'knightrider42'], ['l', 'knight_rider42']], g: 2879, w: 494, s: 14, k: [1436, 1784],
  p: 'caffeinated-tactician', c: 'alekhine', b: 12,
};

describe('challenge codec', () => {
  it('round-trips the full payload', () => {
    expect(decodeChallenge(encodeChallenge(sample), 2026)).toEqual(sample);
  });

  it('round-trips under 200 characters (the spec example is 157 JSON characters, 210 in base64url)', () => {
    expect(JSON.stringify(sample).length).toBeLessThan(MAX_LINK_PAYLOAD_CHARS);
    expect(encodeChallenge(sample).length).toBeGreaterThanOrEqual(MAX_LINK_PAYLOAD_CHARS);
    const enc = encodeCompact(sample);
    expect(enc.length).toBeLessThan(MAX_LINK_PAYLOAD_CHARS);
    const { p: _personality, ...rest } = sample;
    expect(decodeChallenge(enc, 2026)).toEqual(rest);
  });

  it('uses only url-safe characters (base64url, no padding)', () => {
    expect(encodeChallenge(sample)).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it('builds the payload from the sample stats and the link carries it in the fragment', () => {
    const payload = buildChallenge(sampleStats(2026));
    expect(payload).not.toBeNull();
    expect(payload).toMatchObject({ v: 1, y: 2026, g: 2879, w: 494, s: 14, k: [1436, 1784] });
    const url = challengeUrl(payload!, 'https://example.app/play?cc=x');
    const u = new URL(url);
    expect(u.search).toBe('');
    expect(u.hash.startsWith('#c=')).toBe(true);
    expect(u.hash.length - 3).toBeLessThan(MAX_LINK_PAYLOAD_CHARS);
    const { p: _personality, ...rest } = payload!;
    expect(challengeFromHash(u.hash, 2026)).toEqual(rest);
  });

  it('drops optional fields so the longest usernames stay under 200 characters', () => {
    const long: ChallengePayload = { ...sample, a: [['c', 'a'.repeat(25)], ['l', 'b'.repeat(30)]] };
    expect(encodeChallenge(long).length).toBeGreaterThanOrEqual(MAX_LINK_PAYLOAD_CHARS);
    const enc = encodeCompact(long);
    expect(enc.length).toBeLessThan(MAX_LINK_PAYLOAD_CHARS);
    const back = decodeChallenge(enc, 2026);
    expect(back?.a).toEqual(long.a);
    expect(back?.g).toBe(long.g);
  });

  it('ignores bad payloads', () => {
    const bad = (o: unknown) => validateChallenge(o, 2026);
    expect(decodeChallenge('', 2026)).toBeNull();
    expect(decodeChallenge('not base64 !!!', 2026)).toBeNull();
    expect(decodeChallenge('e30', 2026)).toBeNull(); // {}
    expect(decodeChallenge('bm90IGpzb24', 2026)).toBeNull(); // "not json"
    expect(decodeChallenge('x'.repeat(500), 2026)).toBeNull();
    expect(bad({ ...sample, v: 2 })).toBeNull();
    expect(bad({ ...sample, y: 1999 })).toBeNull();
    expect(bad({ ...sample, y: 2099 })).toBeNull();
    expect(bad({ ...sample, a: [] })).toBeNull();
    expect(bad({ ...sample, a: [['x', 'name']] })).toBeNull();
    expect(bad({ ...sample, a: [['c', 'bad name!']] })).toBeNull();
    expect(bad({ ...sample, a: [['c', 'one'], ['c', 'two']] })).toBeNull();
    expect(bad({ ...sample, g: -1 })).toBeNull();
    expect(bad({ ...sample, w: 1001 })).toBeNull();
    expect(bad({ ...sample, w: 5.5 })).toBeNull();
    expect(bad({ ...sample, k: [99999] })).toBeNull();
    expect(bad({ ...sample, p: '<script>' })).toBeNull();
    expect(bad({ ...sample, b: 'many' })).toBeNull();
    expect(bad(null)).toBeNull();
    expect(bad('text')).toBeNull();
    expect(bad(sample)).toEqual(sample);
  });

  it('reads #c= from a hash and ignores a broken one', () => {
    const enc = encodeChallenge(sample);
    expect(challengeFromHash(`#c=${enc}`, 2026)).toEqual(sample);
    expect(challengeFromHash(`#x=1&c=${enc}`, 2026)).toEqual(sample);
    expect(challengeFromHash('#c=%%%', 2026)).toBeNull();
    expect(challengeFromHash('', 2026)).toBeNull();
    expect(challengeFromHash('#other', 2026)).toBeNull();
  });

  it('describes the challenger for the banner', () => {
    const v = challengeView(sample);
    expect(v).toMatchObject({ name: 'knightrider42', platform: 'chesscom', winPct: 49.4, games: 2879, peak: 1784, champion: 'Alekhine', year: 2026 });
    expect(challengeView({ ...sample, c: 'ju-wenjun', k: [0, 0] })).toMatchObject({ champion: 'Ju Wenjun', peak: null });
  });
});
