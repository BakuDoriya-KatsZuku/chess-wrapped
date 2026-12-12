import type { CardId, Stats } from '../stats/types';
import type { MemeSource } from '../story/Meme';
import { monthName } from '../data/year';
import { fmtDay, fmtN, fmtSigned } from '../ui/format';
import { SOURCES } from './sources';

/**
 * One meme line. The app has one tone: Unhinged. Every line is a real chess moment from the meme bank
 * (/code/.plans/meme-bank.md and /code/.plans/memes/*.md) and the facts in the text match the bank
 * (as corrected by the source check in /code/.plans/meme-sources.md). `memeRef` is the bank id; `source` is where to watch
 * or read the moment (src/lines/sources.ts).
 *
 * Guardrails: roast only the player's own stats; lines that name an opponent stay neutral and never reach a share image;
 * no line says or hints that a real person cheated; no jokes on appearance, gender, race, nationality or mental health.
 */
export interface Line {
  id: string;
  card: CardId;
  /** Meme bank id, e.g. "A1". */
  memeRef: string;
  /** True when the line fits these stats. Omitted = always true (fallback). */
  when?: (s: Stats) => boolean;
  /** 0-1: how strongly the trigger fires. Omitted = 0. */
  strength?: (s: Stats) => number;
  /** Bank tier weight, 0-0.3. */
  priority: number;
  text: (s: Stats) => string;
  /** Safe for a share image (no opponent name). */
  shareSafe: boolean;
  namesOpponent: boolean;
  source: MemeSource;
}

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
/** Maps value from [from, to] to [0, 1]. */
const ramp = (v: number, from: number, to: number) => clamp01((v - from) / (to - from));
const plural = (n: number, one: string, many = `${one}s`) => (n === 1 ? one : many);
const mainLine = (s: Stats) => s.rating.lines[0] ?? null;
const winStreak = (s: Stats) => s.streaks.longestWin?.length ?? 0;
const lossStreak = (s: Stats) => s.streaks.longestLoss?.length ?? 0;
const share = (s: Stats, n: number) => Math.round((n / Math.max(1, s.speeds.total)) * 100);
const hourLabel = (h: number) => {
  const hh = ((h % 24) + 24) % 24;
  return `${hh % 12 === 0 ? 12 : hh % 12} ${hh < 12 ? 'AM' : 'PM'}`;
};
const sideOf = (s: Stats, platform: 'lichess' | 'chesscom') => s.versus?.sides.find((x) => x.platform === platform) ?? null;
const topOpening = (s: Stats) => s.openings.topWhite ?? s.openings.topBlack;
const firstMove = (s: Stats, move: string) => s.openings.firstMoves.find((m) => m.move === move) ?? null;
const variantOf = (s: Stats, re: RegExp) => s.variants?.list.find((v) => re.test(`${v.variant} ${v.label}`)) ?? null;
const championName = (s: Stats) => s.champion?.best.name ?? '';

type Def = {
  card: CardId;
  ref: string;
  when?: Line['when'];
  strength?: Line['strength'];
  priority?: number;
  text: Line['text'];
  namesOpponent?: boolean;
};

const counters = new Map<string, number>();
const L = (d: Def): Line => {
  const n = (counters.get(d.ref) ?? 0) + 1;
  counters.set(d.ref, n);
  const source = SOURCES[d.ref];
  if (!source) throw new Error(`No source for meme ref ${d.ref}`);
  return {
    id: `${d.ref}-${n}`,
    card: d.card,
    memeRef: d.ref,
    when: d.when,
    strength: d.strength,
    priority: d.priority ?? 0,
    text: d.text,
    namesOpponent: d.namesOpponent ?? false,
    shareSafe: !d.namesOpponent,
    source,
  };
};

export const POOL: Line[] = [
  // ---------------------------------------------------------------- 1 Intro
  L({
    card: 'intro', ref: 'C14', priority: 0.2, strength: () => 0.6,
    when: (s) => s.intro.memberSinceYear === 2020 || s.intro.memberSinceYear === 2021,
    text: (s) => `Joined in ${s.intro.memberSinceYear}. The Queen's Gambit got you. The losing streaks kept you.`,
  }),
  L({
    card: 'intro', ref: 'ST33', priority: 0.15, strength: () => 0.5,
    when: (s) => s.intro.memberSinceYear === 2022 || s.intro.memberSinceYear === 2023,
    text: (s) => `Joined in ${s.intro.memberSinceYear}. ChessTok sent you. The algorithm owns you now.`,
  }),
  L({
    card: 'intro', ref: 'B3', priority: 0.2,
    when: (s) => s.intro.memberSinceYear != null && s.intro.memberSinceYear <= s.year - 8,
    strength: (s) => ramp(s.year - (s.intro.memberSinceYear ?? s.year), 8, 15),
    text: (s) => `Member since ${s.intro.memberSinceYear}. Gukesh has to call you Vishy Sir.`,
  }),
  L({
    card: 'intro', ref: 'PR17', priority: 0.1, strength: () => 0.3,
    when: (s) => s.intro.memberSinceYear != null && s.year - s.intro.memberSinceYear >= 3 && s.year - s.intro.memberSinceYear < 8,
    text: (s) => `Member for ${s.year - (s.intro.memberSinceYear ?? s.year)} years. Judit Polgar became the youngest grandmaster ever, at the time, at 15. Take your time.`,
  }),
  L({
    card: 'intro', ref: 'D-lasker27',
    text: (s) => `${fmtN(s.volume.games)} games in ${s.year}. Lasker held the world title for 27 years. Your reign of terror is just starting.`,
  }),

  // ---------------------------------------------------------------- 2 Volume
  L({
    card: 'volume', ref: 'C12', priority: 0.15,
    when: (s) => s.volume.games >= 1000, strength: (s) => ramp(s.volume.games, 1000, 4000),
    text: (s) => `${fmtN(s.volume.games)} games. "I hate chess." Sure you do.`,
  }),
  L({
    card: 'volume', ref: 'C13', priority: 0.1,
    when: (s) => (s.volume.busiestDay?.games ?? 0) >= 25, strength: (s) => ramp(s.volume.busiestDay?.games ?? 0, 25, 80),
    text: (s) => `${s.volume.busiestDay!.games} games on ${fmtDay(s.volume.busiestDay!.ms)}. Chess.com's record is 31.7 million games in a day (Jan 2023). Servers sweated. You helped.`,
  }),
  L({
    card: 'volume', ref: 'ST24', priority: 0.1,
    when: (s) => (s.volume.busiestDay?.games ?? 0) >= 40, strength: (s) => ramp(s.volume.busiestDay?.games ?? 0, 40, 120),
    text: (s) => `${s.volume.busiestDay!.games} games in one day. Chessbrah streamed for 24 hours straight in 2016. You had no audience and no excuse.`,
  }),
  L({
    card: 'volume', ref: 'IN30', priority: 0.1,
    when: (s) => Math.max(0, ...s.volume.byMonth) >= 100, strength: (s) => ramp(Math.max(0, ...s.volume.byMonth), 100, 400),
    text: (s) => {
      const best = Math.max(...s.volume.byMonth);
      return `${fmtN(best)} games in ${monthName(s.volume.byMonth.indexOf(best))}. A Global Chess League team has six players. You are a team of one, overworked.`;
    },
  }),
  L({
    card: 'volume', ref: 'LO32',
    text: (s) => `${fmtN(Math.round(s.volume.hours))} hours at the board. Nikolic and Arsovic once needed 20 hours 15 minutes for one game. It was a draw.`,
  }),

  // ---------------------------------------------------------------- C1 Versus
  L({
    card: 'versus', ref: 'C10', priority: 0.2,
    when: (s) => (sideOf(s, 'lichess')?.share ?? 0) >= 55, strength: (s) => ramp(sideOf(s, 'lichess')?.share ?? 0, 55, 90),
    text: (s) => `${sideOf(s, 'lichess')!.share}% on Lichess. The horsey wins. The pawn is crying in a corner.`,
  }),
  L({
    card: 'versus', ref: 'C10', priority: 0.2,
    when: (s) => (sideOf(s, 'chesscom')?.share ?? 0) >= 55, strength: (s) => ramp(sideOf(s, 'chesscom')?.share ?? 0, 55, 90),
    text: (s) => `${sideOf(s, 'chesscom')!.share}% on Chess.com. The pawn wins. The horsey is sulking.`,
  }),
  L({
    card: 'versus', ref: 'LO12', priority: 0.25,
    when: (s) => {
      const li = sideOf(s, 'lichess')?.peak;
      const cc = sideOf(s, 'chesscom')?.peak;
      return li != null && cc != null && li.speed === cc.speed && Math.abs(li.rating - cc.rating) >= 150;
    },
    strength: (s) => ramp(Math.abs((sideOf(s, 'lichess')?.peak?.rating ?? 0) - (sideOf(s, 'chesscom')?.peak?.rating ?? 0)), 150, 500),
    text: (s) => `Lichess peak ${fmtN(sideOf(s, 'lichess')!.peak!.rating)}, Chess.com peak ${fmtN(sideOf(s, 'chesscom')!.peak!.rating)}. Different pools, same you. One of these numbers is lying.`,
  }),
  L({
    card: 'versus', ref: 'LO12',
    text: () => 'Two sites, two rating pools. Lichess usually runs higher. Both ratings are yours and both are lying.',
  }),

  // ---------------------------------------------------------------- 3 Speeds
  L({
    card: 'speeds', ref: 'A6', priority: 0.3, strength: () => 0.7,
    when: (s) => s.speeds.counts.classical === 0 && s.speeds.total >= 20,
    text: () => '0 classical games. Carlsen turned down the 2024 Candidates: "I don\'t enjoy it." Same energy.',
  }),
  L({
    card: 'speeds', ref: 'LO6', priority: 0.1,
    when: (s) => s.speeds.counts.bullet / Math.max(1, s.speeds.total) >= 0.4,
    strength: (s) => ramp(s.speeds.counts.bullet / Math.max(1, s.speeds.total), 0.4, 0.9),
    text: (s) => `${fmtN(s.speeds.counts.bullet)} bullet games. A Lichess forum is still arguing about premoves. You are exhibit A.`,
  }),
  L({
    card: 'speeds', ref: 'ST31', priority: 0.15,
    when: (s) => s.speeds.counts.bullet >= 200, strength: (s) => ramp(s.speeds.counts.bullet, 200, 1500),
    text: (s) => `${fmtN(s.speeds.counts.bullet)} bullet games. Samay Raina won 32 in one hour at the 2021 Botez Bullet Invitational. Check your pace.`,
  }),
  L({
    card: 'speeds', ref: 'IN19', priority: 0.1,
    when: (s) => s.speeds.counts.bullet / Math.max(1, s.speeds.total) >= 0.25,
    strength: (s) => ramp(s.speeds.counts.bullet / Math.max(1, s.speeds.total), 0.25, 0.8),
    text: (s) => `${share(s, s.speeds.counts.bullet)}% bullet. Arjun won the 2022 Junior Speed Chess final with a 6.5-1.5 bullet set. Your finals are Tuesday nights.`,
  }),
  L({
    card: 'speeds', ref: 'IN13', priority: 0.1,
    when: (s) => (s.speeds.counts.bullet + s.speeds.counts.blitz) / Math.max(1, s.speeds.total) >= 0.7,
    strength: (s) => ramp((s.speeds.counts.bullet + s.speeds.counts.blitz) / Math.max(1, s.speeds.total), 0.7, 1),
    text: (s) => `${share(s, s.speeds.counts.bullet + s.speeds.counts.blitz)}% bullet and blitz. Anand was the Lightning Kid. You are the lightning. The title is pending.`,
  }),
  L({
    card: 'speeds', ref: 'IN13',
    text: (s) => `Top speed: ${s.speeds.top}, ${share(s, s.speeds.counts[s.speeds.top])}% of your games. Anand got the Lightning Kid nickname for his speed. Yours is just a setting.`,
  }),

  // ---------------------------------------------------------------- 4 Clock habits
  L({
    card: 'clock', ref: 'A1', priority: 0.3,
    when: (s) => s.clock.afterMidnight >= 30, strength: (s) => ramp(s.clock.afterMidnight, 30, 500),
    text: (s) => `${fmtN(s.clock.afterMidnight)} games in pajamas. FIDE fined Carlsen $200 for jeans. You owe $${fmtN(s.clock.afterMidnight * 200)} and no pairing for round 9.`,
  }),
  L({
    card: 'clock', ref: 'LO31', priority: 0.15,
    when: (s) => s.clock.afterMidnight >= 40, strength: (s) => ramp(s.clock.afterMidnight, 40, 600),
    text: (s) => `"One more game." ${fmtN(s.clock.afterMidnight)} games after midnight. Player 100 sends respect.`,
  }),
  L({
    card: 'clock', ref: 'B8', priority: 0.1,
    when: (s) => s.clock.byHour.slice(1, 5).reduce((a, b) => a + b, 0) >= 10,
    strength: (s) => ramp(s.clock.byHour.slice(1, 5).reduce((a, b) => a + b, 0), 10, 400),
    text: (s) => `${fmtN(s.clock.byHour.slice(1, 5).reduce((a, b) => a + b, 0))} games between 1 AM and 5 AM. Carlsen once played Lichess as DrDrunkenstein. You are DrSleepless.`,
  }),
  L({
    card: 'clock', ref: 'B8',
    text: (s) => `${s.clock.tag}. Peak hours: ${hourLabel(s.clock.peakWindowStart)} to ${hourLabel(s.clock.peakWindowStart + 3)}. Carlsen's old Lichess name was DrDrunkenstein. Names are free, sleep is not.`,
  }),

  // ---------------------------------------------------------------- 5 Results
  L({
    card: 'results', ref: 'B5', priority: 0.2,
    when: (s) => s.results.drawPct >= 15, strength: (s) => ramp(s.results.drawPct, 15, 40),
    text: (s) => `${Math.round(s.results.drawPct)}% draws. Anish Giri is proud and also asleep.`,
  }),
  L({
    card: 'results', ref: 'A7', priority: 0.25,
    when: (s) => s.results.lossesOnTime >= 25, strength: (s) => ramp(s.results.lossesOnTime, 25, 400),
    text: (s) => `Lost ${fmtN(s.results.lossesOnTime)} games on time. Even shirtless Magnus made it to the board, late, in 2020.`,
  }),
  L({
    card: 'results', ref: 'LO26', priority: 0.15,
    when: (s) => s.results.lossesOnTime >= 10, strength: (s) => ramp(s.results.lossesOnTime, 10, 300),
    text: (s) => `${fmtN(s.results.lossesOnTime)} losses on time. Veenstra ran out of chess time in the first chess boxing title fight. At least he threw punches.`,
  }),
  L({
    card: 'results', ref: 'A10', priority: 0.1,
    when: (s) => s.results.winsBy.checkmate >= 20, strength: (s) => ramp(s.results.winsBy.checkmate, 20, 70),
    text: (s) => `${s.results.winsBy.checkmate}% of your wins were checkmates. Nakamura tossed Gukesh's king into the crowd after one. Hands to yourself.`,
  }),
  L({
    card: 'results', ref: 'IN22', priority: 0.1,
    when: (s) => s.results.winsBy.timeout >= 12, strength: (s) => ramp(s.results.winsBy.timeout, 12, 40),
    text: (s) => `${s.results.winsBy.timeout}% of your wins came on time. Moorthy Anna declared a win in Jailer 2 without a checkmate. Same confidence.`,
  }),
  L({
    card: 'results', ref: 'ST35', priority: 0.05,
    when: (s) => Math.abs(s.results.wins - s.results.losses) <= Math.max(5, s.results.wins * 0.06),
    strength: () => 0.2,
    text: (s) => `${fmtN(s.results.wins)} wins, ${fmtN(s.results.losses)} losses. Nakamura beat So 11-10 in the 2025 Speed Chess Championship. Your coin flip had a longer season.`,
  }),
  L({
    card: 'results', ref: 'ST2', priority: 0.05,
    when: (s) => s.results.winPct >= 40, strength: () => 0.15,
    text: (s) => `${fmtN(s.results.wins)} wins. "Two GMs Blundering" won an award in 2019. You took the same route.`,
  }),
  L({
    card: 'results', ref: 'D-alphazero',
    text: (s) => `${fmtN(s.results.wins)} wins, ${fmtN(s.results.losses)} losses, ${fmtN(s.results.draws)} draws. AlphaZero went 28-0-72 against Stockfish 8. Different league, same spreadsheet.`,
  }),

  // ---------------------------------------------------------------- 6 Streaks and tilt
  L({
    card: 'streaks', ref: 'A11', priority: 0.25,
    when: (s) => lossStreak(s) >= 5, strength: (s) => ramp(lossStreak(s), 5, 15),
    text: (s) => `Lost ${lossStreak(s)} in a row. Magnus slammed one table. You owe us ${lossStreak(s)}.`,
  }),
  L({
    card: 'streaks', ref: 'B12', priority: 0.15,
    when: (s) => lossStreak(s) >= 5, strength: (s) => ramp(lossStreak(s), 5, 15),
    text: (s) => `Lost ${lossStreak(s)} in a row. "I literally don't care." (You cared.)`,
  }),
  L({
    card: 'streaks', ref: 'ST1', priority: 0.1,
    when: (s) => lossStreak(s) >= 4, strength: (s) => ramp(lossStreak(s), 4, 12),
    text: (s) => `Lost ${lossStreak(s)} in a row. Eric Hansen threw a chair on stream and won an award for it. You got nothing for yours.`,
  }),
  L({
    card: 'streaks', ref: 'IN21', priority: 0.1,
    when: (s) => lossStreak(s) >= 3, strength: (s) => ramp(lossStreak(s), 3, 12),
    text: (s) => `${lossStreak(s)} losses in a row. Aamir Khan recreated Carlsen's table slam in a reel. You can have the original.`,
  }),
  L({
    card: 'streaks', ref: 'B16', priority: 0.2,
    when: (s) => s.streaks.quickRequeues >= 10, strength: (s) => ramp(s.streaks.quickRequeues, 10, 300),
    text: (s) => `Legend says Nimzowitsch climbed on a table after losing. You requeued in 30 seconds, ${fmtN(s.streaks.quickRequeues)} times.`,
  }),
  L({
    card: 'streaks', ref: 'IN20', priority: 0.1,
    when: (s) => s.streaks.quickRequeues >= 5, strength: (s) => ramp(s.streaks.quickRequeues, 5, 300),
    text: (s) => `Gukesh laughed ten minutes at the Carlsen table-slam meme. You requeued ${fmtN(s.streaks.quickRequeues)} times in 30 seconds. Laugh later.`,
  }),
  L({
    card: 'streaks', ref: 'PR20', priority: 0.15,
    when: (s) => winStreak(s) >= 4, strength: (s) => ramp(winStreak(s), 4, 20),
    text: (s) => `${winStreak(s)} wins in a row. Ju Wenjun won four straight to take her 2025 world title. Where is yours?`,
  }),
  L({
    card: 'streaks', ref: 'IN8', priority: 0.2,
    when: (s) => winStreak(s) >= 5 && lossStreak(s) >= 4, strength: (s) => ramp(Math.min(winStreak(s), lossStreak(s)), 4, 10),
    text: (s) => `Lost ${lossStreak(s)} in a row, then won ${winStreak(s)} in a row. Vaishali lost four, then won five straight at the 2024 Women's Candidates.`,
  }),
  L({
    card: 'streaks', ref: 'D-magnus125',
    text: (s) => `Best run ${winStreak(s)}, worst run ${lossStreak(s)}. Carlsen once went 125 classical games without a loss. Your sample is smaller.`,
  }),

  // ---------------------------------------------------------------- 7 Rating journey
  L({
    card: 'rating', ref: 'B3', priority: 0.2,
    when: (s) => (mainLine(s)?.net ?? 0) >= 50, strength: (s) => ramp(mainLine(s)?.net ?? 0, 50, 300),
    text: (s) => `${fmtSigned(mainLine(s)!.net)} this year. That is drip. Skibidi, even.`,
  }),
  L({
    card: 'rating', ref: 'B18', priority: 0.2,
    when: (s) => (mainLine(s)?.net ?? 0) >= 100, strength: (s) => ramp(mainLine(s)?.net ?? 0, 100, 400),
    text: (s) => `Gukesh became the youngest undisputed champion at 18. You are ${fmtSigned(mainLine(s)!.net)}. Same chapter, different book.`,
  }),
  L({
    card: 'rating', ref: 'B15', priority: 0.1,
    when: (s) => (mainLine(s)?.net ?? 0) < 0, strength: (s) => ramp(-(mainLine(s)?.net ?? 0), 0, 200),
    text: (s) => `${fmtSigned(mainLine(s)!.net)} this year. Anand drove 40 hours to Sofia in 2010 and still won the title. Get back on the road.`,
  }),
  L({
    card: 'rating', ref: 'D-magnus2882', priority: 0.05, strength: () => 0.2,
    when: (s) => mainLine(s) != null,
    text: (s) => `Peak ${fmtN(mainLine(s)!.peak.rating)}. Carlsen's peak is 2,882, set in May 2014. The gap is just a number. A big one.`,
  }),
  L({
    card: 'rating', ref: 'D-magnus2882',
    text: () => 'Ratings are vibes with decimals. Carlsen peaked at 2,882 in May 2014 and still queues up.',
  }),

  // ---------------------------------------------------------------- 8 Giant-slayer
  L({
    card: 'giant', ref: 'A2', priority: 0.3,
    when: (s) => (s.giant.biggestUpset?.gap ?? 0) >= 150, strength: (s) => ramp(s.giant.biggestUpset?.gap ?? 0, 150, 500),
    text: (s) => `Beat a player ${s.giant.biggestUpset!.gap} points higher. "Chess speaks for itself."`,
  }),
  L({
    card: 'giant', ref: 'ST8', priority: 0.2,
    when: (s) => (s.giant.biggestUpset?.gap ?? 0) >= 300, strength: (s) => ramp(s.giant.biggestUpset?.gap ?? 0, 300, 600),
    text: (s) => `Beat a player ${s.giant.biggestUpset!.gap} higher. Rosen beat Magnus in bullet on a new account and only checked the name afterwards.`,
  }),
  L({
    card: 'giant', ref: 'ST21', priority: 0.15,
    when: (s) => (s.giant.biggestUpset?.gap ?? 0) >= 300 && s.giant.biggestUpset?.speed === 'blitz',
    strength: (s) => ramp(s.giant.biggestUpset?.gap ?? 0, 300, 600),
    text: (s) => `A +${s.giant.biggestUpset!.gap} blitz win. Witty Alien beat Magnus in a 5-minute game in 2026. Chat is still screaming.`,
  }),
  L({
    card: 'giant', ref: 'ST25', priority: 0.1,
    when: (s) => (s.giant.biggestUpset?.gap ?? 0) >= 150, strength: (s) => ramp(s.giant.biggestUpset?.gap ?? 0, 150, 500),
    text: (s) => `+${s.giant.biggestUpset!.gap}. Hansen beat Magnus at the 2022 Airthings Masters after Magnus blundered. Favorites blunder.`,
  }),
  L({
    card: 'giant', ref: 'PR18', priority: 0.15,
    when: (s) => (s.giant.biggestUpset?.gap ?? 0) >= 200, strength: (s) => ramp(s.giant.biggestUpset?.gap ?? 0, 200, 500),
    text: (s) => `${s.giant.biggestUpset!.gap} points of disrespect. Judit Polgar did it to world No. 1 Kasparov in 2002. He did not see it coming.`,
  }),
  L({
    card: 'giant', ref: 'IN11', priority: 0.1,
    when: (s) => (s.giant.biggestUpset?.gap ?? 0) >= 100, strength: (s) => ramp(s.giant.biggestUpset?.gap ?? 0, 100, 400),
    text: (s) => `Upset of +${s.giant.biggestUpset!.gap}. Pragg beat Carlsen with Black at 16, in 39 moves. Your upset had fewer cameras.`,
  }),
  L({
    card: 'giant', ref: 'IN18', priority: 0.1,
    when: (s) => (s.giant.biggestUpset?.gap ?? 0) >= 100 && s.giant.biggestUpset?.speed === 'blitz',
    strength: (s) => ramp(s.giant.biggestUpset?.gap ?? 0, 100, 400),
    text: (s) => `A +${s.giant.biggestUpset!.gap} blitz win. Arjun Erigaisi took Carlsen down in 20 moves with Black in Kolkata in 2024. Same genre.`,
  }),
  L({
    card: 'giant', ref: 'B7', priority: 0.25,
    when: (s) => s.giant.clutchWins >= 1, strength: (s) => ramp(s.giant.clutchWins, 1, 20),
    text: (s) => `${s.giant.clutchWins} ${plural(s.giant.clutchWins, 'win')} with under 2.13 seconds left. Hikaru saw it coming.`,
  }),
  L({
    card: 'giant', ref: 'PR18',
    text: () => 'Underdog energy. Judit Polgar beat world No. 1 Kasparov in a 2002 rapid game.',
  }),

  // ---------------------------------------------------------------- 9 Openings
  L({
    card: 'openings', ref: 'C15', priority: 0.3, strength: () => 0.8,
    when: (s) => /^London/.test(s.openings.topWhite?.family ?? '') && s.openings.topWhite!.games / Math.max(1, s.openings.whiteGames) >= 0.4,
    text: (s) => `${Math.round((s.openings.topWhite!.games / s.openings.whiteGames) * 100)}% London System. We know who you are.`,
  }),
  L({
    card: 'openings', ref: 'D-e4', priority: 0.15,
    when: (s) => s.openings.firstMoves[0]?.move === 'e4' && s.openings.firstMoves[0].share >= 50,
    strength: (s) => ramp(s.openings.firstMoves[0]?.share ?? 0, 50, 95),
    text: (s) => `1.e4 in ${s.openings.firstMoves[0].share}% of games as White. Fischer: "Best by test." You tested. The results are in.`,
  }),
  L({
    card: 'openings', ref: 'ST3', priority: 0.3,
    when: (s) => (firstMove(s, 'f3')?.share ?? 0) >= 3, strength: (s) => ramp(firstMove(s, 'f3')?.share ?? 0, 3, 30),
    text: (s) => `1.f3 in ${firstMove(s, 'f3')!.share}% of your games. Ben Finegold has a rule about that: never play f3. He is typing.`,
  }),
  L({
    card: 'openings', ref: 'ST12', priority: 0.3,
    when: (s) => (firstMove(s, 'e3')?.share ?? 0) >= 3, strength: (s) => ramp(firstMove(s, 'e3')?.share ?? 0, 3, 30),
    text: (s) => `1.e3 in ${firstMove(s, 'e3')!.share}% of your games. That is The Cow, which Anna Cramling invented in 2023. Moo.`,
  }),
  L({
    card: 'openings', ref: 'ST10', priority: 0.25, strength: () => 0.6,
    when: (s) => /Stafford/i.test(s.openings.topBlack?.family ?? ''),
    text: (s) => `${s.openings.topBlack!.family}, ${fmtN(s.openings.topBlack!.games)} times. Eric Rosen mated a grandmaster with the Stafford Gambit in 14 moves at the 2024 World Blitz.`,
  }),
  L({
    card: 'openings', ref: 'B6', priority: 0.3, strength: () => 0.7,
    when: (s) => /Bongcloud/i.test(`${s.openings.topWhite?.family ?? ''} ${s.openings.topBlack?.family ?? ''}`),
    text: () => 'Bongcloud in your top openings. Carlsen and Nakamura played a double Bongcloud in 2021. Disrespect, but organized.',
  }),
  L({
    card: 'openings', ref: 'D-e4',
    text: (s) => {
      const m = s.openings.firstMoves[0];
      return m
        ? `1.${m.move} is your favorite first move. Fischer said 1.e4 is "best by test". Your tests say otherwise.`
        : 'Fischer said 1.e4 is "best by test". Your opening repertoire has not been tested yet.';
    },
  }),
  L({
    card: 'openings', ref: 'D-opera', priority: 0.05, strength: () => 0.1,
    when: (s) => topOpening(s) != null,
    text: (s) => `${topOpening(s)!.family}, ${fmtN(topOpening(s)!.games)} times. Morphy mated a duke and a count at the opera on move 17 in 1858. You, on move 17: hope.`,
  }),

  // ---------------------------------------------------------------- 15 Rivals (lines that name an opponent stay neutral)
  L({
    card: 'rivals', ref: 'D-1972', priority: 0.2, namesOpponent: true,
    when: (s) => (s.rivals.nemesis?.games ?? 0) >= 10, strength: (s) => ramp(s.rivals.nemesis?.games ?? 0, 10, 50),
    text: (s) => `You vs @${s.rivals.nemesis!.name}: ${s.rivals.nemesis!.games} games. Fischer and Spassky needed 21 in 1972. Your own Cold War.`,
  }),
  L({
    card: 'rivals', ref: 'LO28', priority: 0.15, namesOpponent: true,
    when: (s) => (s.rivals.nemesis?.games ?? 0) >= 8, strength: (s) => ramp(s.rivals.nemesis?.games ?? 0, 8, 40),
    text: (s) => `${s.rivals.nemesis!.wins} wins, ${s.rivals.nemesis!.losses} losses, ${s.rivals.nemesis!.draws} draws against @${s.rivals.nemesis!.name}. Lasker beat Tarrasch 8-3 in 1908. Rematches are tradition.`,
  }),
  L({
    card: 'rivals', ref: 'D-kk84', priority: 0.15, namesOpponent: true,
    when: (s) => (s.rivals.nemesis?.games ?? 0) >= 30, strength: (s) => ramp(s.rivals.nemesis?.games ?? 0, 30, 100),
    text: (s) => `${s.rivals.nemesis!.games} games against @${s.rivals.nemesis!.name}. Karpov and Kasparov were stopped after 48 in 1985. Nobody has stopped yours.`,
  }),
  L({
    card: 'rivals', ref: 'ST34', priority: 0.1, namesOpponent: true,
    when: (s) => (s.rivals.nemesis?.games ?? 0) >= 25, strength: (s) => ramp(s.rivals.nemesis?.games ?? 0, 25, 80),
    text: (s) => `${s.rivals.nemesis!.wins} wins to ${s.rivals.nemesis!.losses} against @${s.rivals.nemesis!.name}. Finegold beat Williams 15.5-10.5 in a 2017 Death Match. Yours has no end date.`,
  }),
  L({
    card: 'rivals', ref: 'IN12', priority: 0.2, namesOpponent: true,
    when: (s) => s.rivals.nemesis != null && s.rivals.nemesis.wins === 0 && s.rivals.nemesis.games >= 10,
    strength: (s) => ramp(s.rivals.nemesis?.games ?? 0, 10, 40),
    text: (s) => `0 wins in ${s.rivals.nemesis!.games} games against @${s.rivals.nemesis!.name}. Anand won no games in the 2013 match either. The rematch is open.`,
  }),
  L({
    card: 'rivals', ref: 'D-1972',
    text: (s) => `${fmtN(s.rivals.uniqueOpponents)} opponents. Fischer needed one, Spassky, to change chess in 1972. Who is yours?`,
  }),

  // ---------------------------------------------------------------- 10 Pieces
  L({
    card: 'pieces', ref: 'A12', priority: 0.25,
    when: (s) => (s.pieces?.knightsHome ?? 0) >= 10, strength: (s) => ramp(s.pieces?.knightsHome ?? 0, 10, 80),
    text: (s) => `Your knights went home ${s.pieces!.knightsHome} times. Dubov and Nepomniachtchi did it in 2023 and the arbiter gave both 0-0.`,
  }),
  L({
    card: 'pieces', ref: 'C1', priority: 0.2,
    when: (s) => (s.pieces?.enPassant ?? 0) >= 1, strength: (s) => ramp(s.pieces?.enPassant ?? 0, 1, 15),
    text: (s) => `${s.pieces!.enPassant} en passant${s.pieces!.enPassant === 1 ? '' : 's'}. "Google en passant." "Holy hell."`,
  }),
  L({
    card: 'pieces', ref: 'C5', priority: 0.15,
    when: (s) => s.pieces?.leastMoved?.piece === 'B', strength: () => 0.5,
    text: (s) => `Bishops: ${s.pieces!.leastMoved!.share}% of your moves. The bishop took a vacation and never came back.`,
  }),
  L({
    card: 'pieces', ref: 'B10', priority: 0.15,
    when: (s) => s.pieces?.leastMoved?.piece === 'R', strength: () => 0.5,
    text: (s) => `Rooks: ${s.pieces!.leastMoved!.share}% of your moves. GothamChess wants you to SACRIFICE THE ROOOOOK. You never do.`,
  }),
  L({
    card: 'pieces', ref: 'B4', priority: 0.15,
    when: (s) => (s.pieces?.pawnsCaptured ?? 0) >= 50, strength: (s) => ramp(s.pieces?.pawnsCaptured ?? 0, 50, 3500),
    text: (s) => `${fmtN(s.pieces!.pawnsCaptured)} captures. Anish Giri says he only pockets the pawns and returns them for money or favors.`,
  }),
  L({
    card: 'pieces', ref: 'B11', priority: 0.1,
    when: (s) => (s.pieces?.topCapturer?.captures ?? 0) >= 50, strength: (s) => ramp(s.pieces?.topCapturer?.captures ?? 0, 50, 4000),
    text: (s) => `${fmtN(s.pieces!.topCapturer!.captures)} captures by your top piece. Takes, takes, takes, takes. Hikaru is calculating in your head.`,
  }),
  L({
    card: 'pieces', ref: 'D-1851', priority: 0.1,
    when: (s) => s.pieces?.matingPiece != null && (s.pieces.matingPiece.piece === 'N' || s.pieces.matingPiece.piece === 'B'),
    strength: () => 0.4,
    text: (s) => `${fmtN(s.pieces!.matingPiece!.mates)} mates with a minor piece. Anderssen gave up his queen and both rooks in 1851 and mated with the small ones. Respect.`,
  }),
  L({
    card: 'pieces', ref: 'D-kasp99', priority: 0.1,
    when: (s) => s.pieces != null && s.pieces.shares.K <= 7, strength: () => 0.4,
    text: (s) => `Only ${s.pieces!.shares.K}% king moves. Topalov's king marched from b6 to d1 against Kasparov in 1999. It did not end well.`,
  }),
  L({
    card: 'pieces', ref: 'A9', priority: 0.1,
    when: (s) => s.pieces != null && s.pieces.shares.K >= 8 && s.pieces.shares.K < 12, strength: () => 0.35,
    text: (s) => `${s.pieces!.shares.K}% of your moves were king moves. Vidit once played Ke3 into check against Nakamura at the 2019 Tata Steel India Blitz. Check the checks.`,
  }),
  L({
    card: 'pieces', ref: 'LO18', priority: 0.1,
    when: (s) => s.pieces != null && s.pieces.shares.K >= 12, strength: () => 0.4,
    text: (s) => `${s.pieces!.shares.K}% of your moves were king moves. Legend says Alekhine told border guards: "This is my cat. Her name is Chess. I need no passport."`,
  }),
  L({
    card: 'pieces', ref: 'D-1851',
    text: () => 'Anderssen gave up a bishop, both rooks and the queen in 1851 and still mated. Your pieces are cowards.',
  }),

  // ---------------------------------------------------------------- C2 Variants
  L({
    card: 'variants', ref: 'IN28', priority: 0.2,
    when: (s) => (variantOf(s, /chess960|960|fischer/i)?.games ?? 0) >= 1, strength: (s) => ramp(variantOf(s, /chess960|960|fischer/i)?.games ?? 0, 1, 40),
    text: (s) => `${fmtN(variantOf(s, /chess960|960|fischer/i)!.games)} Chess960 games. Vidit won the Paris freestyle qualifier without a single tiebreak. No homework needed.`,
  }),
  L({
    card: 'variants', ref: 'PR11', priority: 0.15,
    when: (s) => (variantOf(s, /chess960|960|fischer/i)?.games ?? 0) >= 1, strength: (s) => ramp(variantOf(s, /chess960|960|fischer/i)?.games ?? 0, 1, 40),
    text: (s) => `${fmtN(variantOf(s, /chess960|960|fischer/i)!.games)} Chess960 games. Carlsen won the 2025 Paris Freestyle Grand Slam without a tiebreak. You needed a rematch.`,
  }),
  L({
    card: 'variants', ref: 'ST11', priority: 0.3,
    when: (s) => (variantOf(s, /duck/i)?.games ?? 0) >= 1, strength: () => 0.6,
    text: (s) => `${fmtN(variantOf(s, /duck/i)!.games)} Duck Chess games. Eric Rosen made it famous. Chess.com added it in October 2022. The duck has no comment.`,
  }),
  L({
    card: 'variants', ref: 'PR11',
    text: (s) => `${fmtN(s.variants?.total ?? 0)} variant games. Carlsen won the 2025 Paris Freestyle Grand Slam without a tiebreak. Variants are legit.`,
  }),
  L({
    card: 'variants', ref: 'D-chaturanga',
    text: () => 'Chess began as Chaturanga in India around the sixth century. You are playing variants of a variant.',
  }),

  // ---------------------------------------------------------------- 11 Trophy cabinet
  L({
    card: 'trophies', ref: 'PR2', priority: 0.2,
    when: (s) => (s.trophies?.longestGame?.moves ?? 0) >= 60, strength: (s) => ramp(s.trophies?.longestGame?.moves ?? 0, 60, 150),
    text: (s) => {
      const m = s.trophies!.longestGame!.moves;
      return m > 136
        ? `Longest game: ${m} moves. The longest world title game ever took 136 (Carlsen vs Nepo, 2021). You beat it.`
        : `Longest game: ${m} moves. The longest world title game ever took 136 (Carlsen vs Nepo, 2021). Almost.`;
    },
  }),
  L({
    card: 'trophies', ref: 'ST32', priority: 0.2,
    when: (s) => s.trophies?.fastestMate != null && s.trophies.fastestMate.moves <= 12, strength: (s) => ramp(14 - (s.trophies?.fastestMate?.moves ?? 14), 0, 10),
    text: (s) => `Fastest mate: ${s.trophies!.fastestMate!.moves} moves. Cr1tikal mated xQc in six at PogChamps. Chat called it iconic.`,
  }),
  L({
    card: 'trophies', ref: 'D-marshall',
    text: (s) => `${fmtN(s.trophies?.unlocked ?? 0)} badges. Legend says fans threw gold coins on the board after Marshall's Qg3!! in 1912. We have badges.`,
  }),

  // ---------------------------------------------------------------- 12 Hall of shame
  L({
    card: 'shame', ref: 'LO15', priority: 0.25,
    when: (s) => s.shame?.shortestLoss != null && s.shame.shortestLoss.moves <= 8, strength: (s) => ramp(10 - (s.shame?.shortestLoss?.moves ?? 10), 0, 6),
    text: (s) => {
      const m = s.shame!.shortestLoss!.moves;
      return m <= 4
        ? `Shortest loss: ${m} moves. Welcome to the Kraidman club. GM Yair Kraidman lost in 4 at the 2013 Vienna Open.`
        : `Shortest loss: ${m} moves. GM Yair Kraidman lost in 4 at the 2013 Vienna Open. You still have room to improve.`;
    },
  }),
  L({
    card: 'shame', ref: 'PR6', priority: 0.15,
    when: (s) => s.shame?.shortestLoss != null && s.shame.shortestLoss.moves <= 10, strength: (s) => ramp(12 - (s.shame?.shortestLoss?.moves ?? 12), 0, 6),
    text: (s) => `Shortest loss: ${s.shame!.shortestLoss!.moves} moves. Hou Yifan resigned one after 5 at Gibraltar 2017. You were not making a statement.`,
  }),
  L({
    card: 'shame', ref: 'A8', priority: 0.25,
    when: (s) => (s.shame?.queensHung ?? 0) >= 3, strength: (s) => ramp(s.shame?.queensHung ?? 0, 3, 30),
    text: (s) => `Hung your queen ${s.shame!.queensHung} times. Botez's viewers call that the Botez Gambit. You are a franchise.`,
  }),
  L({
    card: 'shame', ref: 'PR12', priority: 0.2,
    when: (s) => (s.shame?.stalematedWon ?? 0) >= 1, strength: (s) => ramp(s.shame?.stalematedWon ?? 0, 1, 6),
    text: (s) => `Stalemated a won position ${s.shame!.stalematedWon} ${plural(s.shame!.stalematedWon, 'time')}. Kasparov missed a mate in two and stalemated Georgiev in 1988. Elite company.`,
  }),
  L({
    card: 'shame', ref: 'LO9', priority: 0.15,
    when: (s) => (s.shame?.lostToSf1 ?? 0) >= 1, strength: (s) => ramp(s.shame?.lostToSf1 ?? 0, 1, 6),
    text: (s) => `Stockfish level 1 beat you ${s.shame!.lostToSf1} ${plural(s.shame!.lostToSf1!, 'time')}. Lichess has a thread called "level 1 too hard for me". You are in it.`,
  }),
  L({
    card: 'shame', ref: 'LO13', priority: 0.1,
    when: (s) => (s.shame?.lostToSf1 ?? 0) >= 1, strength: (s) => ramp(s.shame?.lostToSf1 ?? 0, 1, 6),
    text: (s) => `Level 1 bot beat you ${s.shame!.lostToSf1} ${plural(s.shame!.lostToSf1!, 'time')}. Mittens had a rating of 1 and beat grandmasters. Ratings are decorative.`,
  }),
  L({
    card: 'shame', ref: 'A17', priority: 0.1,
    when: (s) => (s.shame?.lostToSf1 ?? 0) >= 1, strength: (s) => ramp(s.shame?.lostToSf1 ?? 0, 1, 6),
    text: (s) => `Lost to a computer ${s.shame!.lostToSf1} ${plural(s.shame!.lostToSf1!, 'time')}. Deep Blue beat Kasparov in 1997. At least it took a six-game match.`,
  }),
  L({
    card: 'shame', ref: 'PR25', priority: 0.3,
    when: (s) => s.shame?.resignedWinning?.bestMateIn === 1, strength: () => 0.9,
    text: () => 'Resigned with mate in one on the board. Chirila did the same at the 2024 World Blitz. Fressinet says thanks.',
  }),
  L({
    card: 'shame', ref: 'LO17', priority: 0.2,
    when: (s) => (s.shame?.resignedWinning?.count ?? 0) >= 1, strength: (s) => ramp(s.shame?.resignedWinning?.count ?? 0, 1, 6),
    text: (s) => `Resigned a winning position ${s.shame!.resignedWinning!.count} ${plural(s.shame!.resignedWinning!.count, 'time')}. Georg Marco did it in 1902, and it is still the most famous example.`,
  }),
  L({
    card: 'shame', ref: 'PR26', priority: 0.15,
    when: (s) => (s.shame?.resignedWinning?.count ?? 0) >= 1, strength: (s) => ramp(s.shame?.resignedWinning?.count ?? 0, 1, 6),
    text: (s) => `Resigned a winning position ${s.shame!.resignedWinning!.count} ${plural(s.shame!.resignedWinning!.count, 'time')}. Santos Latasa did it at León 2018, when taking a rook won. Check your mouse.`,
  }),
  L({
    card: 'shame', ref: 'A13',
    text: () => 'Hall of shame. Kramnik walked into a mate in one against Deep Fritz in 2006. You are in elite company.',
  }),

  // ---------------------------------------------------------------- 13 Best game
  L({
    card: 'best', ref: 'B19', priority: 0.25,
    when: (s) => s.bestGame?.brilliant === true, strength: () => 0.8,
    text: () => "Brilliant move in your best game. Sindarov's queen sac won Game 12 of the 2026 World Championship. Yours won rating.",
  }),
  L({
    card: 'best', ref: 'LO10', priority: 0.15,
    when: (s) => s.bestGame?.brilliant === true, strength: () => 0.7,
    text: () => 'A Brilliant in your best game. Chess.com awards that for a sound sacrifice. Somewhere a rook is still angry.',
  }),
  L({
    card: 'best', ref: 'D-opera', priority: 0.2,
    when: (s) => s.bestGame?.byMate === true, strength: () => 0.5,
    text: () => 'Your best game ended in checkmate. Morphy mated a duke and a count on move 17 at the opera in 1858. Take a bow.',
  }),
  L({
    card: 'best', ref: 'D-fischer13',
    text: (s) => `Your best game of ${s.year}. Fischer's "Game of the Century" came at 13. No pressure.`,
  }),

  // ---------------------------------------------------------------- 14 Game to learn from
  L({
    card: 'learn', ref: 'A14', priority: 0.3,
    when: (s) => s.learn != null && s.learn.winPctBefore - s.learn.winPctAfter >= 25, strength: (s) => ramp((s.learn?.winPctBefore ?? 0) - (s.learn?.winPctAfter ?? 0), 25, 70),
    text: (s) => `${s.learn!.winPctBefore}% to ${s.learn!.winPctAfter}% in one move. Ding's 55.Rf2 did that to a drawn endgame in 2024. A very 55.Rf2 moment.`,
  }),
  L({
    card: 'learn', ref: 'B13', priority: 0.15,
    when: (s) => s.learn != null, strength: () => 0.3,
    text: (s) => `You played ${s.learn!.playedSan}. The engine wanted ${s.learn!.bestSan}. Insert Nepo face.`,
  }),
  L({
    card: 'learn', ref: 'B13',
    text: () => 'The game to learn from. Your worst blunder. Insert Nepo face.',
  }),

  // ---------------------------------------------------------------- 16 Twin and kryptonite
  L({
    card: 'twin', ref: 'PR1', priority: 0.2,
    when: (s) => (s.twin?.vsGames ?? 0) >= 1, strength: (s) => ramp(s.twin?.vsGames ?? 0, 1, 10),
    text: (s) => `Played your twin ${s.twin!.vsGames} ${plural(s.twin!.vsGames, 'time')}. Carlsen and Caruana drew all 12 classical games in 2018. Mirror matches drag.`,
  }),
  L({
    card: 'twin', ref: 'C15', priority: 0.15,
    when: (s) => /London/i.test(s.kryptonite?.style ?? ''), strength: () => 0.5,
    text: (s) => `Your kryptonite is ${s.kryptonite!.style}. Same setup every game, on autopilot. The meme writes itself.`,
  }),
  L({
    card: 'twin', ref: 'D-turk',
    text: () => 'Every style has a twin. The Mechanical Turk hid a human in a cabinet. Yours has an account.',
  }),

  // ---------------------------------------------------------------- 17 Champion match
  L({
    card: 'champion', ref: 'LO28', priority: 0.2,
    when: (s) => /Lasker/i.test(championName(s)), strength: () => 0.6,
    text: (s) => `${s.champion!.best.match}% Lasker. He beat Tarrasch 8 wins to 3 in the 1908 title match. Your opponents have been warned.`,
  }),
  L({
    card: 'champion', ref: 'LO18', priority: 0.2,
    when: (s) => /Alekhine/i.test(championName(s)), strength: () => 0.6,
    text: (s) => `${s.champion!.best.match}% Alekhine. Legend says he told border guards: "This is my cat. Her name is Chess. I need no passport."`,
  }),
  L({
    card: 'champion', ref: 'LO19', priority: 0.2,
    when: (s) => /Steinitz/i.test(championName(s)), strength: () => 0.6,
    text: (s) => `${s.champion!.best.match}% Steinitz. Legend says he would give God pawn and move odds. There is no evidence, only energy.`,
  }),
  L({
    card: 'champion', ref: 'LO23', priority: 0.2,
    when: (s) => /Capablanca/i.test(championName(s)), strength: () => 0.6,
    text: (s) => `${s.champion!.best.match}% Capablanca. Legend says: "If you could beat me, I would know you." Nobody knows you yet.`,
  }),
  L({
    card: 'champion', ref: 'D-kasp99', priority: 0.2,
    when: (s) => /Kasparov/i.test(championName(s)), strength: () => 0.6,
    text: (s) => `${s.champion!.best.match}% Kasparov. His 1999 king hunt dragged Topalov's king from b6 to d1. Subtle he is not.`,
  }),
  L({
    card: 'champion', ref: 'PR11', priority: 0.2,
    when: (s) => /Carlsen/i.test(championName(s)), strength: () => 0.6,
    text: (s) => `${s.champion!.best.match}% Carlsen. He won the 2025 Paris Freestyle Grand Slam without a tiebreak. Your tiebreaks are a lifestyle.`,
  }),
  L({
    card: 'champion', ref: 'B15', priority: 0.2,
    when: (s) => /Anand/i.test(championName(s)), strength: () => 0.6,
    text: (s) => `${s.champion!.best.match}% Anand. In 2010 volcanic ash grounded his flights and he drove 40 hours to Sofia to play for the title. Dedication.`,
  }),
  L({
    card: 'champion', ref: 'B1', priority: 0.2,
    when: (s) => /Ding/i.test(championName(s)), strength: () => 0.6,
    text: (s) => `${s.champion!.best.match}% Ding Liren. He sat alone in the players' lounge in 2023 and the internet named it Ding Chilling. Iconic.`,
  }),
  L({
    card: 'champion', ref: 'PR20', priority: 0.2,
    when: (s) => /Ju Wenjun/i.test(championName(s)) || /Ju Wenjun/i.test(s.champion?.runnerUp?.name ?? ''), strength: () => 0.5,
    text: (s) => `${/Ju Wenjun/i.test(championName(s)) ? s.champion!.best.match : s.champion!.runnerUp!.match}% Ju Wenjun. She won four straight games on the way to her fifth world title in 2025. Stack some wins.`,
  }),
  L({
    card: 'champion', ref: 'B18', priority: 0.2,
    when: (s) => /Gukesh/i.test(championName(s)), strength: () => 0.6,
    text: (s) => `${s.champion!.best.match}% Gukesh. He became the youngest undisputed world champion at 18 in 2024.`,
  }),
  L({
    card: 'champion', ref: 'B19', priority: 0.2,
    when: (s) => /Sindarov/i.test(championName(s)), strength: () => 0.6,
    text: (s) => `${s.champion!.best.match}% Sindarov. His queen sac won Game 12 of the 2026 World Championship.`,
  }),
  L({
    card: 'champion', ref: 'WC-kramnik', priority: 0.2,
    when: (s) => /Kramnik/i.test(championName(s)), strength: () => 0.6,
    text: (s) => `${s.champion!.best.match}% Kramnik. He beat Kasparov in London in 2000 with two wins, 13 draws and zero losses. The Berlin Wall held.`,
  }),
  L({
    card: 'champion', ref: 'WC-euwe', priority: 0.2,
    when: (s) => /Euwe/i.test(championName(s)), strength: () => 0.6,
    text: (s) => `${s.champion!.best.match}% Euwe. A mathematician who took the title from Alekhine in 1935. Then he ran FIDE.`,
  }),
  L({
    card: 'champion', ref: 'WC-hou', priority: 0.2,
    when: (s) => /Hou Yifan/i.test(championName(s)), strength: () => 0.6,
    text: (s) => `${s.champion!.best.match}% Hou Yifan. She is the youngest player ever to win the Women's World Championship, at 16.`,
  }),
  L({
    card: 'champion', ref: 'WC-zhu', priority: 0.2,
    when: (s) => /Zhu Chen/i.test(championName(s)), strength: () => 0.6,
    text: (s) => `${s.champion!.best.match}% Zhu Chen. She won the 2001 final against Kosteniuk in the rapid tiebreaks.`,
  }),
  L({
    card: 'champion', ref: 'WC-kosteniuk', priority: 0.2,
    when: (s) => /Kosteniuk/i.test(championName(s)), strength: () => 0.6,
    text: (s) => `${s.champion!.best.match}% Kosteniuk. She beat a 14-year-old Hou Yifan in the 2008 final in Nalchik.`,
  }),
  L({
    card: 'champion', ref: 'WC-stefanova', priority: 0.2,
    when: (s) => /Stefanova/i.test(championName(s)), strength: () => 0.6,
    text: (s) => `${s.champion!.best.match}% Stefanova. She won the 2004 Women's World Championship in Elista.`,
  }),
  L({
    card: 'champion', ref: 'WC-ushenina', priority: 0.2,
    when: (s) => /Ushenina/i.test(championName(s)), strength: () => 0.6,
    text: (s) => `${s.champion!.best.match}% Ushenina. She won the 2012 knockout. The defending champion, Hou Yifan, went out in round two.`,
  }),
  L({
    card: 'champion', ref: 'WC-muzychuk', priority: 0.2,
    when: (s) => /Muzychuk/i.test(championName(s)), strength: () => 0.6,
    text: (s) => `${s.champion!.best.match}% Mariya Muzychuk. She won the 64-player knockout in Sochi in 2015.`,
  }),
  L({
    card: 'champion', ref: 'WC-tan', priority: 0.2,
    when: (s) => /Tan Zhongyi/i.test(championName(s)), strength: () => 0.6,
    text: (s) => `${s.champion!.best.match}% Tan Zhongyi. She won the 2017 final in the rapid tiebreaks.`,
  }),
  L({
    card: 'champion', ref: 'A16',
    text: (s) => `${s.champion?.best.match ?? 0}% ${championName(s)}. Fischer is not in the data: he forfeited a game over cameras in 1972 and still won.`,
  }),

  // ---------------------------------------------------------------- 18 Personality
  L({
    card: 'personality', ref: 'LO31', priority: 0.1,
    when: (s) => s.personality?.traits[0]?.key === 'night-owl', strength: () => 0.4,
    text: () => 'Top trait: Night Owl. "One more game." Player 100 is nodding.',
  }),
  L({
    card: 'personality', ref: 'PR20', priority: 0.1,
    when: (s) => s.personality?.traits[0]?.key === 'streaker', strength: () => 0.4,
    text: () => 'Top trait: Streaker. Ju Wenjun won four straight games on her way to a world title. Keep stacking.',
  }),
  L({
    card: 'personality', ref: 'B18', priority: 0.1,
    when: (s) => s.personality?.traits[0]?.key === 'climber', strength: () => 0.4,
    text: () => 'Top trait: Climber. Gukesh became the youngest undisputed champion at 18. You are still climbing. Different mountain.',
  }),
  L({
    card: 'personality', ref: 'ST27',
    text: (s) => `${s.personality?.title ?? 'Your personality'}. Tyler1 won Best Chess Streamer and said he couldn't care any less. Same energy.`,
  }),
  L({
    card: 'personality', ref: 'C6',
    text: () => 'Your personality, in Game Review labels: Book, Book, Book, Blunder. Then one Brilliant. Once.',
  }),

  // ---------------------------------------------------------------- C3 While you waited (puzzles)
  L({
    card: 'puzzles', ref: 'LO14', priority: 0.1,
    when: (s) => s.puzzles != null && s.puzzles.solved >= 3, strength: (s) => ramp(s.puzzles?.solved ?? 0, 3, 9),
    text: (s) => `${s.puzzles!.solved} puzzles solved. TikTok once made a blogger a chess genius for five moves. Yours lasted longer.`,
  }),
  L({
    card: 'puzzles', ref: 'D-tartakower',
    text: (s) => `${s.puzzles ? `${s.puzzles.solved} of ${s.puzzles.tried} solved. ` : ''}Tartakower: the winner is the player who makes the next-to-last mistake. Pick your mistake.`,
  }),

  // ---------------------------------------------------------------- 19 Your 2027
  L({
    card: 'future', ref: 'PR5', priority: 0.1,
    when: (s) => s.future?.prediction != null && s.future.prediction.to > s.future.prediction.from, strength: () => 0.3,
    text: (s) => `Predicted ${fmtN(s.future!.prediction!.to)} by next year. Sindarov won the 2026 Candidates without a loss. Your target is smaller. Probably.`,
  }),
  L({
    card: 'future', ref: 'PR3',
    text: (s) => `Your ${s.year + 1} plan. Carlsen skipped defending his title in 2022: "not motivated". Do the opposite.`,
  }),
  L({
    card: 'future', ref: 'IN15',
    text: () => "Retirement? ChessBase India's Vidit retirement story was an April Fools prank. Your 2027 resolutions are too.",
  }),

  // ---------------------------------------------------------------- 20 Summary
  L({
    card: 'summary', ref: 'B2', priority: 0.2, strength: () => 0.3,
    text: () => 'Nice game. Nice dress.',
  }),
  L({
    card: 'summary', ref: 'B2', priority: 0.2, strength: () => 0.3,
    text: (s) => `Your ${s.year}, in one card. Nice game. Nice dress.`,
  }),
  L({
    card: 'summary', ref: 'B2', priority: 0.2, strength: () => 0.3,
    text: (s) => `${fmtN(s.volume.games)} games. Nice game. Nice dress. See you in ${s.year + 1}.`,
  }),
  L({
    card: 'summary', ref: 'B14', priority: 0.2, strength: () => 0.3,
    when: (s) => s.results.wins > s.results.losses,
    text: () => 'Blunder, panic, win anyway. Comedians on Board energy.',
  }),
  L({
    card: 'summary', ref: 'ST16', priority: 0.2, strength: () => 0.3,
    text: (s) => `${fmtN(s.volume.games)} games and no trophy. Samay Raina won Super PogChamps and donated all $10,000. Donate your rating points.`,
  }),
  L({
    card: 'summary', ref: 'IN9', priority: 0.2, strength: () => 0.3,
    text: (s) => `${fmtN(s.volume.games)} games. Arjun Erigaisi scored 10 out of 11 at the 2024 Olympiad and took board gold. You get this card.`,
  }),
  L({
    card: 'summary', ref: 'IN10', priority: 0.2, strength: () => 0.3,
    when: (s) => s.results.wins >= 1,
    text: (s) => `${fmtN(s.results.wins)} wins. Pragg's mum went viral for watching him at the 2023 World Cup. Send this card to yours.`,
  }),
];

/** Kept for call sites that want to know how many references the pool covers. */
export const POOL_REFS = [...new Set(POOL.map((l) => l.memeRef))];
