import { beforeAll, describe, expect, it } from 'vitest';
import { cardsFor } from '../cards';
import type { AccountData, Game } from '../data/types';
import { computeStats } from '../stats/compute';
import { sampleStats } from '../stats/sample';
import type { Stats } from '../stats/types';
import { DANCE_MOVES } from './badges';
import { getReplay, getReplays, runAnalysis } from '.';
import { computePersonality } from './personality';
import { computePieces } from './pieces';
import { emptyReplay, replayGame } from './replay';
import { computeShame, shameLineCount } from './shame';
import { computeTrophies, longestDayRun } from './trophies';
import { computeVariants } from './variants';
import { account, FOOL, mkContext, mkGame, SCHOLAR } from './testKit';
import type { ReplayMap } from './util';

beforeAll(() => { process.env.TZ = 'UTC'; });

const replaysOf = (games: Game[]): ReplayMap => new Map(games.map((g) => [g.id, replayGame(g)]));
const at = (day: number, hour = 12) => new Date(Date.UTC(2026, 2, day, hour)).toISOString();

describe('variants (card C2)', () => {
  it('merges the spellings of one variant and scores by colour', () => {
    const v = computeVariants([
      { platform: 'lichess', variant: 'kingOfTheHill', color: 'white', result: 'win' },
      { platform: 'chesscom', variant: 'kingofthehill', color: 'black', result: 'loss' },
      { platform: 'lichess', variant: 'atomic', color: 'white', result: 'draw' },
      { platform: 'lichess', variant: 'atomic', color: 'white', result: 'win' },
      { platform: 'lichess', variant: 'atomic', color: 'black', result: 'loss' },
      { platform: 'chesscom', variant: 'fromPosition', color: 'black', result: 'win' },
      { platform: 'lichess', variant: 'racingKings', color: 'white', result: 'win' },
      { platform: 'chesscom', variant: 'bughouse', color: 'white', result: 'win' },
      { platform: 'lichess', variant: 'threeCheck', color: 'white', result: 'win' },
      { platform: 'lichess', variant: 'crazyhouse', color: 'white', result: 'win' },
      { platform: 'lichess', variant: 'horde', color: 'white', result: 'win' },
      { platform: 'lichess', variant: 'antichess', color: 'white', result: 'win' },
      { platform: 'chesscom', variant: 'chess960', color: 'white', result: 'win' },
    ])!;
    expect(v.total).toBe(13);
    const labels = v.list.map((e) => e.label);
    expect(labels[0]).toBe('Atomic');
    expect(labels).toEqual(expect.arrayContaining(['King of the Hill', 'Chess960', 'Three-check', 'Racing Kings', 'Custom position', 'Bughouse', 'Crazyhouse', 'Horde', 'Antichess']));
    const atomic = v.list[0];
    expect(atomic).toMatchObject({ games: 3, wins: 1, losses: 1, draws: 1, scoreWhite: 75, scoreBlack: 0, platforms: ['lichess'] });
    const koth = v.list.find((e) => e.label === 'King of the Hill')!;
    expect(koth.platforms).toEqual(['chesscom', 'lichess']);
    expect(koth.scoreWhite).toBe(100);
    expect(koth.scoreBlack).toBe(0);
    expect(v.list.find((e) => e.label === 'Chess960')!.scoreBlack).toBeNull();
    expect(computeVariants([])).toBeNull();
  });
});

describe('pieces (card 10)', () => {
  it('summarises moves, captures and castling; needs 10 games', () => {
    const castleGame = 'e4 e5 Nf3 Nc6 Bc4 Bc5 O-O Nf6 d3 O-O'.split(' ');
    const games = [
      ...Array.from({ length: 8 }, () => mkGame({ moves: SCHOLAR, result: 'win' })),
      mkGame({ moves: castleGame, result: 'loss' }),
      mkGame({ moves: castleGame, result: 'win' }),
      mkGame({ moves: 'e4 a6 e5 d5 exd6'.split(' '), result: 'win' }),
    ];
    const p = computePieces(games, replaysOf(games))!;
    expect(Object.values(p.shares).reduce((a, b) => a + b, 0)).toBe(100);
    expect(p.mostMoved.piece).toBe('Q');
    expect(p.topCapturer).toEqual({ piece: 'Q', captures: 8 });
    expect(p.matingPiece).toEqual({ piece: 'Q', mates: 8 });
    expect(p.mostHunted?.piece).toBe('P');
    expect(p.pawnsCaptured).toBe(9);
    expect(p.enPassant).toBe(1);
    expect(p.castling.kingside).toMatchObject({ games: 2, winPct: 50 });
    expect(p.castling.never.games).toBe(9);
    expect(p.oppositeSideGames).toBe(0);
    expect(computePieces(games.slice(0, 9), replaysOf(games.slice(0, 9)))).toBeNull();
  });
});

describe('trophies (card 11)', () => {
  const stats = (over: Partial<Stats> = {}): Stats => ({ ...sampleStats(2026), ...over });
  const shuffle = (plies: number) => Array.from({ length: plies }, (_, i) => ['Nf3', 'Nf6', 'Ng1', 'Ng8'][i % 4]);

  it('unlocks the right badges and finds the fastest mate and the longest game', () => {
    const games = [
      mkGame({ moves: SCHOLAR, endReason: 'checkmate', at: at(1) }),
      mkGame({ moves: 'e4 a6 e5 d5 exd6'.split(' '), at: at(2) }),
      mkGame({ moves: shuffle(200), at: at(3) }),
      mkGame({ moves: DANCE_MOVES, result: 'draw', endReason: 'draw', at: at(4) }),
      ...Array.from({ length: 8 }, (_, i) => mkGame({ moves: FOOL, color: 'black', result: 'loss', endReason: 'checkmate', at: at(5 + i) })),
    ];
    const t = computeTrophies(games, replaysOf(games), stats({ streaks: { ...sampleStats().streaks, longestWin: { length: 12, startMs: 0, endMs: 1 } } }))!;
    const unlocked = t.badges.filter((b) => b.unlocked).map((b) => b.id).sort((a, b) => a - b);
    expect(t.total).toBe(30);
    expect(t.badges).toHaveLength(30);
    expect(unlocked).toEqual(expect.arrayContaining([1, 9, 10, 18, 20, 22, 24]));
    expect(unlocked).not.toContain(7);
    expect(t.unlocked).toBe(unlocked.length);
    expect(t.badges.find((b) => b.id === 20)?.legendary).toBe(true);
    expect(t.badges.find((b) => b.id === 1)?.game?.id).toBe(games[1].id);
    expect(t.fastestMate).toMatchObject({ id: games[0].id, moves: 4 });
    expect(t.longestGame).toMatchObject({ id: games[2].id, moves: 100 });
    expect(computeTrophies(games.slice(0, 9), replaysOf(games), stats())).toBeNull();
  });

  it('counts the whole-year badges: night owl, bullet, marathon, peacemaker, correspondent, daily habit', () => {
    const games: Game[] = [];
    for (let d = 0; d < 31; d++) games.push(mkGame({ at: at(1 + d) })); // March 1 - April 1: 31 days
    for (let i = 0; i < 100; i++) games.push(mkGame({ speed: 'bullet', at: at(1, 8) }));
    for (let i = 0; i < 30; i++) games.push(mkGame({ result: 'draw', endReason: 'draw', at: at(1, 9) }));
    games.push(mkGame({ speed: 'daily', at: at(2, 9) }));
    const night = stats({ clock: { ...sampleStats().clock, tag: 'Night Owl', afterMidnight: 40 } });
    const t = computeTrophies(games, replaysOf(games), night)!;
    const ids = (t.badges.filter((b) => b.unlocked).map((b) => b.id));
    expect(ids).toEqual(expect.arrayContaining([25, 26, 28, 29, 30]));
    expect(ids).not.toContain(27);
    expect(t.badges.find((b) => b.id === 30)?.game?.speed).toBe('daily');
    const many = Array.from({ length: 2000 }, () => mkGame());
    expect(computeTrophies(many, replaysOf(many), stats())?.badges.find((b) => b.id === 27)?.unlocked).toBe(true);
    expect(longestDayRun(games)).toBe(31);
  });

  it('Fork Lord needs 50 forks in total', () => {
    const game = mkGame({ moves: SCHOLAR });
    const r = replayGame(game);
    const forkGames = Array.from({ length: 10 }, () => mkGame({ moves: SCHOLAR }));
    const map: ReplayMap = new Map(forkGames.map((g) => [g.id, { ...r, knightForks: 5 }]));
    expect(computeTrophies(forkGames, map, stats())?.badges.find((b) => b.id === 11)?.unlocked).toBe(true);
    const few: ReplayMap = new Map(forkGames.map((g) => [g.id, { ...r, knightForks: 4 }]));
    expect(computeTrophies(forkGames, few, stats())?.badges.find((b) => b.id === 11)?.unlocked).toBe(false);
  });
});

describe('shame (card 12)', () => {
  it('finds the shortest loss, hung queens, Stockfish level 1 and stalemates', () => {
    const lose = (over: Parameters<typeof mkGame>[0] = {}) => mkGame({ moves: FOOL.slice(0, 4), result: 'loss', endReason: 'checkmate', ...over });
    const short = lose({ at: at(2) });
    const longer = mkGame({ moves: 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Na5'.split(' '), result: 'loss', endReason: 'resign', at: at(1) });
    const sf1 = mkGame({ moves: ['e4', 'e5'], result: 'loss', endReason: 'resign', opponent: { name: 'Stockfish', rating: null, isComputer: true, aiLevel: 1 } });
    const sf3 = mkGame({ moves: ['e4', 'e5'], result: 'loss', endReason: 'resign', opponent: { name: 'Stockfish', rating: null, isComputer: true, aiLevel: 3 } });
    const hung = mkGame({ moves: 'e4 e5 Qh5 Nc6 Qxe5+ Nxe5 d4 Nc6'.split(' '), result: 'loss', endReason: 'resign' });
    const stale = mkGame({ moves: ['e4', 'e5'], result: 'draw', endReason: 'draw' });
    const games = [short, longer, sf1, sf3, hung, stale];
    const rs = replaysOf(games);
    rs.set(stale.id, { ...emptyReplay(), plies: 60, materialTrack: Int8Array.from({ length: 60 }, () => 6), stalemateByUser: true });
    const s = computeShame(games, rs, true)!;
    expect(s.shortestLoss).toMatchObject({ id: short.id, moves: 2 });
    expect(s.queensHung).toBe(1);
    expect(s.lostToSf1).toBe(1);
    expect(s.stalematedWon).toBe(1);
    expect(s.resignedWinning).toBeNull();
    expect(shameLineCount(s)).toBe(4);
    // No Lichess account: no Stockfish line. A stalemate with only +4 does not count.
    rs.set(stale.id, { ...emptyReplay(), plies: 60, materialTrack: Int8Array.from({ length: 60 }, () => 4), stalemateByUser: true });
    const noLi = computeShame(games, rs, false)!;
    expect(noLi.lostToSf1).toBeNull();
    expect(noLi.stalematedWon).toBe(0);
    expect(computeShame([mkGame()], replaysOf([mkGame()]), false)).toBeNull();
  });
});

describe('personality (card 18)', () => {
  const games = Array.from({ length: 30 }, () => mkGame());
  const base = (over: Partial<Stats> = {}): Stats => {
    const s = sampleStats(2026);
    return {
      ...s,
      mainSpeed: 'rapid',
      speeds: { counts: { bullet: 0, blitz: 5, rapid: 25, classical: 0, daily: 0 }, total: 30, top: 'rapid' },
      clock: { ...s.clock, tag: 'Daylight Player', peakWindowStart: 14 },
      results: { ...s.results, winsBy: { checkmate: 5, resign: 80, timeout: 15, other: 0 }, drawPct: 4, wins: 14 },
      streaks: { ...s.streaks, longestWin: { length: 3, startMs: 0, endMs: 1 } },
      rating: { ...s.rating, lines: [{ ...s.rating.lines[0], net: 20 }] },
      giant: { biggestUpset: null, clutchWins: 0, avgOpp: { won: null, lost: null, drew: null } },
      ...over,
    };
  };
  const title = (s: Stats, pieces = null as ReturnType<typeof computePieces>) => computePersonality(games, s, pieces, null)!.title;

  it('needs 20 games', () => {
    expect(computePersonality(games.slice(0, 19), base(), null, null)).toBeNull();
  });

  it('follows the adjective rules in order', () => {
    const counts = (bullet: number, blitz: number) => ({ counts: { bullet, blitz, rapid: 30 - bullet - blitz, classical: 0, daily: 0 }, total: 30, top: 'blitz' as const });
    const owl = { clock: { ...base().clock, tag: 'Night Owl' as const, peakWindowStart: 22 } };
    expect(title(base({ ...owl, speeds: counts(10, 14), mainSpeed: 'blitz' }))).toMatch(/Caffeinated/);
    expect(title(base({ speeds: counts(16, 4), mainSpeed: 'bullet' }))).toMatch(/Lightning/);
    expect(title(base({ speeds: counts(2, 20), mainSpeed: 'blitz' }))).toMatch(/Quick-Fire/);
    expect(title(base())).toMatch(/Patient/);
    expect(title(base({ mainSpeed: 'daily' }))).toMatch(/Thoughtful/);
    // Night Owl without 75% bullet+blitz is not Caffeinated.
    expect(title(base({ ...owl, speeds: counts(2, 10), mainSpeed: 'rapid' }))).not.toMatch(/Caffeinated/);
  });

  it('follows the noun rules in order', () => {
    const wins = (checkmate: number) => ({ results: { ...base().results, winsBy: { checkmate, resign: 100 - checkmate, timeout: 0, other: 0 } } });
    expect(title(base(wins(25)))).toMatch(/Tactician$/);
    expect(title(base(), { ...sampleStatsPieces(), shares: { ...sampleStatsPieces().shares, N: 30 } })).toMatch(/Tactician$/);
    expect(title(base({ results: { ...base().results, drawPct: 12 } }))).toMatch(/Diplomat$/);
    expect(title(base({ rating: { ...base().rating, lines: [{ ...base().rating.lines[0], net: 100 }] } }))).toMatch(/Climber$/);
    expect(computePersonality(Array.from({ length: 1000 }, () => mkGame()), base(), null, null)!.title).toMatch(/Grinder$/);
    expect(title(base())).toMatch(/Strategist$/);
    expect(computePersonality(games, base(), null, null)!.slug).toBe('patient-strategist');
  });

  it('picks three traits, with the new Giant-Slayer, Comeback Kid and Clutch', () => {
    const trophies = { ...sampleStats().trophies!, badges: [{ id: 15, key: 'comeback-kid', name: 'Comeback Kid', rule: '', unlocked: true, count: 2 }] };
    const s = base({
      giant: { biggestUpset: { gap: 620, userRating: 1200, opponent: 'x', opponentRating: 1820, ms: 0, platform: 'lichess', speed: 'blitz' }, clutchWins: 7, avgOpp: { won: null, lost: null, drew: null } },
    });
    const p = computePersonality(games, s, null, trophies)!;
    expect(p.traits).toHaveLength(3);
    expect(p.traits.map((t) => t.key).sort()).toEqual(['clutch', 'comeback-kid', 'giant-slayer']);
    expect(p.traits.map((t) => t.score)).toEqual([...p.traits.map((t) => t.score)].sort((a, b) => b - a));
    // With nothing special, filler traits still give three.
    expect(computePersonality(games, base(), null, null)!.traits).toHaveLength(3);
    expect(p.blurb.length).toBeGreaterThan(20);
  });
});

function sampleStatsPieces() {
  return sampleStats(2026).pieces!;
}

describe('runAnalysis', () => {
  const variantsOnly: AccountData = {
    profile: { platform: 'lichess', username: 'vv', joinedMs: 0, ratings: {} },
    games: [],
    variants: [
      { platform: 'lichess', variant: 'atomic', color: 'white', result: 'win' },
      { platform: 'lichess', variant: 'kingOfTheHill', color: 'black', result: 'loss' },
    ],
  };

  it('survives 0 standard games (variant-only story: cards 1, C2, 20)', async () => {
    const stats = computeStats([variantsOnly], 2026);
    expect(stats.volume.games).toBe(0);
    const { ctx, current } = mkContext([variantsOnly], stats);
    await runAnalysis(ctx);
    expect(current().variants?.total).toBe(2);
    expect(current().pieces).toBeNull();
    expect(current().trophies).toBeNull();
    expect(current().personality).toBeNull();
    expect(cardsFor(current()).map((c) => c.id)).toEqual(['intro', 'variants', 'summary']);
  });

  it('fills the replay sections for a normal player and exposes the replays', async () => {
    const games: Game[] = Array.from({ length: 60 }, (_, i) => mkGame({
      moves: i % 3 === 0 ? SCHOLAR : i % 3 === 1 ? FOOL : 'e4 e5 Nf3 Nc6 Bc4 Bc5 O-O Nf6 d3 O-O'.split(' '),
      color: i % 3 === 1 ? 'black' : 'white',
      result: i % 3 === 0 ? 'win' : i % 3 === 1 ? 'loss' : 'draw',
      endReason: i % 3 === 2 ? 'draw' : 'checkmate',
      at: at(1 + (i % 28), 8 + (i % 10)),
    }));
    const acc = account('lichess', games);
    const stats = computeStats([acc], 2026);
    const { ctx, current, abort } = mkContext([acc], stats);
    await runAnalysis(ctx);
    abort();
    const s = current();
    expect(getReplays().size).toBe(60);
    expect(getReplay(games[0])?.mateBy).toBe('Q');
    expect(s.pieces).not.toBeNull();
    expect(s.trophies?.unlocked).toBeGreaterThan(0);
    expect(s.shame?.shortestLoss?.moves).toBe(2);
    expect(s.personality?.traits).toHaveLength(3);
    expect(s.variants).toBeNull();
  });

  it('keeps resignedWinning set by the engine stage', async () => {
    const games = Array.from({ length: 12 }, () => mkGame({ moves: FOOL, color: 'black', result: 'loss', endReason: 'checkmate' }));
    const acc = account('lichess', games);
    const stats = { ...computeStats([acc], 2026), shame: { shortestLoss: null, queensHung: 0, stalematedWon: 0, lostToSf1: null, resignedWinning: { count: 2, checked: 8, bestMateIn: 3, game: null } } };
    const { ctx, current, abort } = mkContext([acc], stats);
    await runAnalysis(ctx);
    abort();
    expect(current().shame?.resignedWinning?.count).toBe(2);
  });
});
