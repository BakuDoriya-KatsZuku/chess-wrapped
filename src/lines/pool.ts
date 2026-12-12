import type { CardId, Stats, Tone } from '../stats/types';
import type { MemeSource } from '../story/Meme';
import { monthName } from '../data/year';
import { fmtDay, fmtN } from '../ui/format';

/**
 * One meme line. Facts in templates must match /code/.plans/meme-bank.md (memeRef = bank id).
 * Guardrails (see meme-bank "Risk notes"): roast only the player's own stats; lines that name an
 * opponent stay neutral and are never unhinged; no line says or hints that a real person cheated.
 */
export interface Line {
  id: string;
  card: CardId;
  memeRef: string | null;
  tone: Tone;
  /** True when the line fits these stats. Omitted = always true (fallback). */
  when?: (s: Stats) => boolean;
  /** 0-1: how strongly the trigger fires. Omitted = 0. */
  strength?: (s: Stats) => number;
  /** Bank tier weight, 0-0.3. */
  priority: number;
  text: (s: Stats) => string;
  /** Safe for the default share image (Spicy or lower and no opponent name). */
  shareSafe: boolean;
  namesOpponent: boolean;
  /** The chess reference behind the line (required for every line in the final pool). */
  source?: MemeSource;
}

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
/** Maps value from [from, to] to [0, 1]. */
const ramp = (v: number, from: number, to: number) => clamp01((v - from) / (to - from));
const speedName = (s: string) => (s === 'daily' ? 'daily' : s);
const topSpeedPct = (s: Stats) => Math.round((s.speeds.counts[s.speeds.top] / Math.max(1, s.speeds.total)) * 100);
const mainLine = (s: Stats) => s.rating.lines[0] ?? null;
const winStreak = (s: Stats) => s.streaks.longestWin?.length ?? 0;
const lossStreak = (s: Stats) => s.streaks.longestLoss?.length ?? 0;
const hourLabel = (h: number) => {
  const hh = ((h % 24) + 24) % 24;
  const suffix = hh < 12 ? 'AM' : 'PM';
  return `${hh % 12 === 0 ? 12 : hh % 12} ${suffix}`;
};

type Def = Omit<Line, 'shareSafe' | 'namesOpponent' | 'priority'> & Partial<Pick<Line, 'shareSafe' | 'namesOpponent' | 'priority'>>;
const L = (d: Def): Line => ({
  priority: 0,
  namesOpponent: false,
  ...d,
  shareSafe: d.shareSafe ?? (d.tone !== 'unhinged' && !d.namesOpponent),
});

export const POOL: Line[] = [
  // 1 Intro
  L({ id: 'intro-m1', card: 'intro', memeRef: null, tone: 'mild', text: (s) => `${s.year}: you vs the 64 squares. Let us see who won.` }),
  L({ id: 'intro-s1', card: 'intro', memeRef: null, tone: 'spicy', text: (s) => `${fmtN(s.volume.games)} games. Your screen time report is in another app. This one is worse.` }),
  L({ id: 'intro-u1', card: 'intro', memeRef: null, tone: 'unhinged', text: (s) => `${fmtN(s.volume.games)} games of chess. Touch grass? Not in the opening book.` }),
  L({
    id: 'C14-s1', card: 'intro', memeRef: 'C14', tone: 'spicy', priority: 0.2,
    when: (s) => s.intro.memberSinceYear === 2020, strength: () => 0.6,
    text: () => 'Joined in 2020. Netflix made you do it.',
  }),
  L({
    id: 'B3-s2', card: 'intro', memeRef: 'B3', tone: 'spicy', priority: 0.2,
    when: (s) => s.intro.memberSinceYear != null && s.intro.memberSinceYear <= s.year - 8,
    strength: (s) => ramp(s.year - (s.intro.memberSinceYear ?? s.year), 8, 15),
    text: (s) => `Member since ${s.intro.memberSinceYear}. Gukesh has to call you Vishy Sir.`,
  }),

  // 2 Volume
  L({ id: 'volume-m1', card: 'volume', memeRef: null, tone: 'mild', text: (s) => `${fmtN(s.volume.hours)} hours at the board. That is ${fmtN(Math.round(s.volume.hours / 24))} full days of chess.` }),
  L({ id: 'volume-s1', card: 'volume', memeRef: null, tone: 'spicy', text: (s) => `${fmtN(s.volume.games)} games. Your other hobbies have filed a missing person report.` }),
  L({ id: 'volume-u1', card: 'volume', memeRef: null, tone: 'unhinged', text: (s) => `${fmtN(s.volume.hours)} hours of chess. Your chair filed for overtime.` }),
  L({
    id: 'C13-s1', card: 'volume', memeRef: 'C13', tone: 'spicy', priority: 0.1,
    when: (s) => (s.volume.busiestDay?.games ?? 0) >= 25,
    strength: (s) => ramp(s.volume.busiestDay?.games ?? 0, 25, 80),
    text: (s) => `${s.volume.busiestDay!.games} games on ${fmtDay(s.volume.busiestDay!.ms)}. You are why the servers crashed.`,
  }),
  L({
    id: 'C12-s1', card: 'volume', memeRef: 'C12', tone: 'spicy', priority: 0.15,
    when: (s) => s.volume.games >= 1000, strength: (s) => ramp(s.volume.games, 1000, 4000),
    text: (s) => `${fmtN(s.volume.games)} games. "I hate chess." Sure you do.`,
  }),

  // C1 Versus
  L({ id: 'versus-m1', card: 'versus', memeRef: null, tone: 'mild', text: () => 'Two sites. One you. Zero rest days.' }),
  L({ id: 'versus-s1', card: 'versus', memeRef: null, tone: 'spicy', text: () => 'Two accounts. Twice the games. Twice the excuses.' }),
  L({ id: 'versus-u1', card: 'versus', memeRef: null, tone: 'unhinged', text: () => 'Two accounts, one sleep schedule, zero survivors.' }),
  L({
    id: 'C10-s1', card: 'versus', memeRef: 'C10', tone: 'spicy', priority: 0.2,
    when: (s) => (s.versus?.sides.find((x) => x.platform === 'lichess')?.share ?? 0) >= 55,
    strength: (s) => ramp(s.versus?.sides.find((x) => x.platform === 'lichess')?.share ?? 0, 55, 90),
    text: (s) => `${s.versus!.sides.find((x) => x.platform === 'lichess')!.share}% on Lichess. The horsey wins.`,
  }),
  L({
    id: 'C10-s2', card: 'versus', memeRef: 'C10', tone: 'spicy', priority: 0.2,
    when: (s) => (s.versus?.sides.find((x) => x.platform === 'chesscom')?.share ?? 0) >= 55,
    strength: (s) => ramp(s.versus?.sides.find((x) => x.platform === 'chesscom')?.share ?? 0, 55, 90),
    text: (s) => `${s.versus!.sides.find((x) => x.platform === 'chesscom')!.share}% on Chess.com. The pawn wins. The horsey is sulking.`,
  }),

  // 3 Speeds
  L({ id: 'speeds-m1', card: 'speeds', memeRef: null, tone: 'mild', text: (s) => `Top speed: ${speedName(s.speeds.top)}. ${topSpeedPct(s)}% of your games.` }),
  L({ id: 'speeds-s1', card: 'speeds', memeRef: null, tone: 'spicy', text: (s) => `${topSpeedPct(s)}% ${speedName(s.speeds.top)}. Your second favourite speed is panic.` }),
  L({ id: 'speeds-u1', card: 'speeds', memeRef: null, tone: 'unhinged', text: (s) => `${topSpeedPct(s)}% ${speedName(s.speeds.top)}. Your mouse has asked for a lawyer.` }),
  L({
    id: 'A6-s1', card: 'speeds', memeRef: 'A6', tone: 'spicy', priority: 0.3,
    // No rapid and no classical games means no game with base + 40 x increment >= 1500 s.
    when: (s) => s.speeds.counts.classical === 0 && s.speeds.counts.rapid === 0 && s.speeds.total >= 20,
    strength: () => 0.7,
    text: () => '0 classical games. You and Magnus both do not enjoy the format.',
  }),
  L({
    id: 'speeds-bullet-s1', card: 'speeds', memeRef: null, tone: 'spicy', priority: 0.1,
    when: (s) => s.speeds.counts.bullet / Math.max(1, s.speeds.total) >= 0.4,
    strength: (s) => ramp(s.speeds.counts.bullet / Math.max(1, s.speeds.total), 0.4, 0.9),
    text: (s) => `${Math.round((s.speeds.counts.bullet / s.speeds.total) * 100)}% bullet. Thinking is optional. Premoves are mandatory.`,
  }),
  L({
    id: 'speeds-daily-m1', card: 'speeds', memeRef: null, tone: 'mild', priority: 0.1,
    when: (s) => s.speeds.top === 'daily', strength: () => 0.5,
    text: () => 'Daily is your top speed. You reply to moves slower than to texts.',
  }),

  // 4 Clock habits
  L({ id: 'clock-m1', card: 'clock', memeRef: null, tone: 'mild', text: (s) => `Peak hours: ${hourLabel(s.clock.peakWindowStart)} to ${hourLabel(s.clock.peakWindowStart + 3)}. The board knows your schedule.` }),
  L({ id: 'clock-s1', card: 'clock', memeRef: null, tone: 'spicy', text: (s) => `${s.clock.tag}. Your sleep schedule plays the Bongcloud.` }),
  L({ id: 'clock-u2', card: 'clock', memeRef: null, tone: 'unhinged', text: (s) => `${s.clock.tag}. Your circadian rhythm is in time trouble.` }),
  L({
    id: 'clock-u1', card: 'clock', memeRef: null, tone: 'unhinged',
    when: (s) => s.clock.afterMidnight >= 5, text: (s) => `${fmtN(s.clock.afterMidnight)} games after midnight. Your sleep schedule resigned on move 1.`,
  }),
  L({
    id: 'A1-s1', card: 'clock', memeRef: 'A1', tone: 'spicy', priority: 0.3,
    when: (s) => s.clock.afterMidnight >= 30, strength: (s) => ramp(s.clock.afterMidnight, 30, 500),
    text: (s) => `${fmtN(s.clock.afterMidnight)} games in pajamas. FIDE fined you $${fmtN(s.clock.afterMidnight * 200)} and refuses to pair you for round 9.`,
  }),
  L({
    id: 'A1-m1', card: 'clock', memeRef: 'A1', tone: 'mild', priority: 0.1,
    when: (s) => s.clock.afterMidnight >= 30, strength: (s) => ramp(s.clock.afterMidnight, 30, 500),
    text: () => 'Dress code: comfy.',
  }),
  L({
    id: 'clock-early-m1', card: 'clock', memeRef: null, tone: 'mild', priority: 0.1,
    when: (s) => s.clock.tag === 'Early Bird', strength: () => 0.5,
    text: () => 'Most games before 10 AM. Coffee, then 1.e4.',
  }),

  // 5 Results
  L({ id: 'results-m1', card: 'results', memeRef: null, tone: 'mild', text: (s) => `${fmtN(s.results.wins)} wins, ${fmtN(s.results.losses)} losses, ${fmtN(s.results.draws)} draws. Every one a lesson. Most of them painful.` }),
  L({ id: 'results-s1', card: 'results', memeRef: null, tone: 'spicy', text: (s) => `${s.results.winPct.toFixed(1)}% wins. The other ${(100 - s.results.winPct).toFixed(1)}% was character development.` }),
  L({ id: 'results-u1', card: 'results', memeRef: null, tone: 'unhinged', text: (s) => `${fmtN(s.results.losses)} losses. Each one was the Wi-Fi's fault. Obviously.` }),
  L({
    id: 'B5-s1', card: 'results', memeRef: 'B5', tone: 'spicy', priority: 0.2,
    when: (s) => s.results.drawPct >= 15, strength: (s) => ramp(s.results.drawPct, 15, 40),
    text: (s) => `${Math.round(s.results.drawPct)}% draws. Anish Giri is proud and also asleep.`,
  }),
  L({
    id: 'A7-s1', card: 'results', memeRef: 'A7', tone: 'spicy', priority: 0.25,
    when: (s) => s.results.lossesOnTime >= 25, strength: (s) => ramp(s.results.lossesOnTime, 25, 400),
    text: (s) => `Lost ${fmtN(s.results.lossesOnTime)} games on time. Even shirtless Magnus made it to the board faster.`,
  }),
  L({
    id: 'results-color-m1', card: 'results', memeRef: null, tone: 'mild', priority: 0.05,
    when: (s) => s.results.winPctWhite - s.results.winPctBlack >= 8,
    strength: (s) => ramp(s.results.winPctWhite - s.results.winPctBlack, 8, 25),
    text: (s) => `${s.results.winPctWhite.toFixed(1)}% wins as White, ${s.results.winPctBlack.toFixed(1)}% as Black. Going first suits you.`,
  }),

  // 6 Streaks and tilt
  L({ id: 'streaks-m1', card: 'streaks', memeRef: null, tone: 'mild', text: (s) => `Longest win streak: ${winStreak(s)}. Ride the wave.` }),
  L({ id: 'streaks-s1', card: 'streaks', memeRef: null, tone: 'spicy', text: (s) => `Best run: ${winStreak(s)} wins. Worst run: ${lossStreak(s)} losses. Balance, like all things should be.` }),
  L({ id: 'streaks-u2', card: 'streaks', memeRef: null, tone: 'unhinged', text: (s) => `Best run ${winStreak(s)}, worst run ${lossStreak(s)}. Your rating has mood swings and so do you.` }),
  L({ id: 'streaks-u1', card: 'streaks', memeRef: null, tone: 'unhinged', when: (s) => s.streaks.quickRequeues >= 3, text: (s) => `${fmtN(s.streaks.quickRequeues)} instant requeues after a loss. Your rating watched, helpless.` }),
  L({
    id: 'A5-s1', card: 'streaks', memeRef: 'A5', tone: 'spicy', priority: 0.3,
    when: (s) => winStreak(s) >= 10, strength: (s) => ramp(winStreak(s), 10, 25),
    text: (s) => `${winStreak(s)} wins in a row. Kramnik is writing a 40-page probability report.`,
  }),
  L({
    id: 'A3-u1', card: 'streaks', memeRef: 'A3', tone: 'unhinged', priority: 0.3,
    when: (s) => winStreak(s) >= 10, strength: (s) => ramp(winStreak(s), 10, 25),
    text: (s) => `${winStreak(s)} wins in a row. Elon has questions about where the moves came from.`,
  }),
  L({
    id: 'A15-s1', card: 'streaks', memeRef: 'A15', tone: 'spicy', priority: 0.2,
    when: (s) => lossStreak(s) >= 6, strength: (s) => ramp(lossStreak(s), 6, 15),
    text: (s) => `Lost ${lossStreak(s)} in a row. Korchnoi blamed the yogurt. What is your excuse?`,
  }),
  L({
    id: 'A11-s1', card: 'streaks', memeRef: 'A11', tone: 'spicy', priority: 0.25,
    when: (s) => lossStreak(s) >= 5, strength: (s) => ramp(lossStreak(s), 5, 15),
    text: (s) => `Lost ${lossStreak(s)} in a row. Magnus slammed one table. You owe us ${lossStreak(s)}.`,
  }),
  L({
    id: 'B12-s1', card: 'streaks', memeRef: 'B12', tone: 'spicy', priority: 0.15,
    when: (s) => lossStreak(s) >= 5, strength: (s) => ramp(lossStreak(s), 5, 15),
    text: (s) => `Lost ${lossStreak(s)} in a row. "I literally don't care." (You cared.)`,
  }),
  L({
    id: 'B16-s1', card: 'streaks', memeRef: 'B16', tone: 'spicy', priority: 0.2,
    when: (s) => s.streaks.quickRequeues >= 10, strength: (s) => ramp(s.streaks.quickRequeues, 10, 300),
    text: (s) => `After a loss, Nimzowitsch climbed a table. You queued again within 30 seconds. ${fmtN(s.streaks.quickRequeues)} times.`,
  }),
  L({
    id: 'tilt-s1', card: 'streaks', memeRef: null, tone: 'spicy', priority: 0.1,
    when: (s) => s.streaks.winPctAfterLoss != null && s.streaks.winPctAfterWin != null && s.streaks.winPctAfterWin - s.streaks.winPctAfterLoss >= 5,
    strength: (s) => ramp((s.streaks.winPctAfterWin ?? 0) - (s.streaks.winPctAfterLoss ?? 0), 5, 20),
    text: (s) => `After a loss you win ${s.streaks.winPctAfterLoss}%. After a win, ${s.streaks.winPctAfterWin}%. Tilt is real.`,
  }),

  // 7 Rating journey
  L({ id: 'rating-m1', card: 'rating', memeRef: null, tone: 'mild', text: (s) => `Peak ${fmtN(mainLine(s)?.peak.rating ?? 0)}. Screenshot it before it goes.` }),
  L({ id: 'rating-u1', card: 'rating', memeRef: null, tone: 'unhinged', text: (s) => `Peak ${fmtN(mainLine(s)?.peak.rating ?? 0)}. Frame it. Hang it. It is not coming back.` }),
  L({
    id: 'B3-s1', card: 'rating', memeRef: 'B3', tone: 'spicy', priority: 0.2,
    when: (s) => (mainLine(s)?.net ?? 0) >= 50, strength: (s) => ramp(mainLine(s)?.net ?? 0, 50, 300),
    text: (s) => `+${mainLine(s)!.net} this year. That is drip. Skibidi, even.`,
  }),
  L({
    id: 'B18-s1', card: 'rating', memeRef: 'B18', tone: 'spicy', priority: 0.2,
    when: (s) => (mainLine(s)?.net ?? 0) >= 100, strength: (s) => ramp(mainLine(s)?.net ?? 0, 100, 400),
    text: (s) => `Gukesh was champ at 18. You are +${mainLine(s)!.net}. Same chapter. Different book.`,
  }),
  L({
    id: 'B17-m1', card: 'rating', memeRef: 'B17', tone: 'mild', priority: 0.15,
    when: (s) => s.rating.bestMonth != null, strength: () => 0.4,
    text: (s) => `Somewhere, a mom is proud of ${monthName(s.rating.bestMonth!.month)}.`,
  }),
  L({
    id: 'rating-down-s1', card: 'rating', memeRef: null, tone: 'spicy', priority: 0.1,
    when: (s) => (mainLine(s)?.net ?? 0) < 0, strength: (s) => ramp(-(mainLine(s)?.net ?? 0), 0, 200),
    text: (s) => `${mainLine(s)!.net} this year. Stocks go down too. Then they go up. Sometimes.`,
  }),
  L({
    id: 'rating-down-u1', card: 'rating', memeRef: null, tone: 'unhinged', priority: 0.1,
    when: (s) => (mainLine(s)?.net ?? 0) < 0, strength: (s) => ramp(-(mainLine(s)?.net ?? 0), 0, 200),
    text: (s) => `${mainLine(s)!.net}. Your rating graph is a ski slope and you forgot the skis.`,
  }),

  // 8 Giant-slayer
  L({ id: 'giant-m1', card: 'giant', memeRef: null, tone: 'mild', text: (s) => s.giant.biggestUpset ? `Biggest upset: +${s.giant.biggestUpset.gap}. David sends his regards.` : 'Every win counts. Some count double.' }),
  L({ id: 'giant-u1', card: 'giant', memeRef: null, tone: 'unhinged', text: (s) => s.giant.biggestUpset ? `${s.giant.biggestUpset.gap} points of pure disrespect. The rating system wants a word.` : 'Underdog energy. Mostly the dog part.' }),
  L({
    id: 'A2-s1', card: 'giant', memeRef: 'A2', tone: 'spicy', priority: 0.3,
    when: (s) => (s.giant.biggestUpset?.gap ?? 0) >= 150, strength: (s) => ramp(s.giant.biggestUpset?.gap ?? 0, 150, 500),
    text: (s) => `Beat a player ${s.giant.biggestUpset!.gap} points higher. Chess speaks for itself.`,
  }),
  L({
    id: 'B7-s1', card: 'giant', memeRef: 'B7', tone: 'spicy', priority: 0.25,
    when: (s) => s.giant.clutchWins >= 1, strength: (s) => ramp(s.giant.clutchWins, 1, 20),
    text: (s) => `${s.giant.clutchWins} ${s.giant.clutchWins === 1 ? 'win' : 'wins'} with under 2.13 seconds left. Hikaru saw it coming.`,
  }),

  // 9 Openings
  L({
    id: 'openings-m1', card: 'openings', memeRef: null, tone: 'mild',
    text: (s) => s.openings.topWhite ? `${s.openings.topWhite.family} as White, ${fmtN(s.openings.topWhite.games)} times. Comfort food.` : `${s.openings.topBlack!.family} as Black, ${fmtN(s.openings.topBlack!.games)} times. Comfort food.`,
  }),
  L({
    id: 'openings-s1', card: 'openings', memeRef: null, tone: 'spicy',
    text: (s) => `Opening prep: ${(s.openings.topWhite ?? s.openings.topBlack)!.family}. Middlegame prep: vibes.`,
  }),
  L({
    id: 'openings-u1', card: 'openings', memeRef: null, tone: 'unhinged',
    text: (s) => `${(s.openings.topWhite ?? s.openings.topBlack)!.family}, ${fmtN((s.openings.topWhite ?? s.openings.topBlack)!.games)} times. Theory ends on move 6. So does hope.`,
  }),
  L({
    id: 'C15-s1', card: 'openings', memeRef: 'C15', tone: 'spicy', priority: 0.3,
    when: (s) => /^London/.test(s.openings.topWhite?.family ?? '') && s.openings.topWhite!.games / Math.max(1, s.openings.whiteGames) >= 0.4,
    strength: () => 0.8,
    text: (s) => `${Math.round((s.openings.topWhite!.games / s.openings.whiteGames) * 100)}% London System. We know who you are.`,
  }),
  L({
    id: 'fischer-e4-m1', card: 'openings', memeRef: 'D-fischer-e4', tone: 'mild', priority: 0.15,
    when: (s) => s.openings.firstMoves[0]?.move === 'e4' && s.openings.firstMoves[0].share >= 50,
    strength: (s) => ramp(s.openings.firstMoves[0]?.share ?? 0, 50, 95),
    text: (s) => `1.e4 in ${s.openings.firstMoves[0].share}% of games as White. "Best by test." Fischer agrees.`,
  }),
  L({
    id: 'sicilian-s1', card: 'openings', memeRef: null, tone: 'spicy', priority: 0.1,
    when: (s) => s.openings.topBlack?.family === 'Sicilian Defense', strength: () => 0.4,
    text: (s) => `Sicilian as Black, ${fmtN(s.openings.topBlack!.games)} games. You chose violence.`,
  }),

  // 15 Rivals (lines that name an opponent stay neutral; never unhinged)
  L({ id: 'rivals-m1', card: 'rivals', memeRef: null, tone: 'mild', text: (s) => `${fmtN(s.rivals.uniqueOpponents)} different opponents this year. A few of them, many times.` }),
  L({ id: 'rivals-s1', card: 'rivals', memeRef: null, tone: 'spicy', when: (s) => s.rivals.nemesis != null, text: (s) => `${fmtN(s.rivals.uniqueOpponents)} opponents. Most of them forgot you. One of them did not.` }),
  L({ id: 'rivals-s2', card: 'rivals', memeRef: null, tone: 'spicy', text: (s) => `${fmtN(s.rivals.uniqueOpponents)} opponents. Most were one-night stands. On the board.` }),
  L({ id: 'rivals-u2', card: 'rivals', memeRef: null, tone: 'unhinged', text: (s) => `${fmtN(s.rivals.uniqueOpponents)} opponents. You collect rating points like ex-friends.` }),
  L({ id: 'rivals-u1', card: 'rivals', memeRef: null, tone: 'unhinged', when: (s) => s.rivals.nemesis != null, text: (s) => `${fmtN(s.rivals.uniqueOpponents)} opponents and you still found one to lose to on repeat.` }),
  L({
    id: 'D1972-s1', card: 'rivals', memeRef: 'D-1972', tone: 'spicy', priority: 0.2, namesOpponent: true,
    when: (s) => (s.rivals.nemesis?.games ?? 0) >= 10, strength: (s) => ramp(s.rivals.nemesis?.games ?? 0, 10, 50),
    text: (s) => `You vs @${s.rivals.nemesis!.name}: ${s.rivals.nemesis!.games} games. Your own Cold War.`,
  }),

  // 20 Summary
  L({ id: 'summary-m1', card: 'summary', memeRef: null, tone: 'mild', text: (s) => `That is a wrap on ${s.year}. See you on the board in ${s.year + 1}.` }),
  L({ id: 'summary-u1', card: 'summary', memeRef: null, tone: 'unhinged', text: (s) => `${fmtN(s.volume.games)} games. ${s.year + 1} is already scared.` }),
  L({
    id: 'B2-s1', card: 'summary', memeRef: 'B2', tone: 'spicy', priority: 0.2, strength: () => 0.3,
    text: (s) => `Your ${s.year}, in one card. Nice game. Nice dress.`,
  }),
  L({
    id: 'summary-s1', card: 'summary', memeRef: null, tone: 'spicy', priority: 0.2, strength: () => 0.3,
    text: (s) => `${fmtN(s.volume.games)} games. Your ${s.year} in one card. Screenshot it before your rating changes.`,
  }),
  L({
    id: 'D1912-m1', card: 'summary', memeRef: 'D-1912', tone: 'mild', priority: 0.1, strength: () => 0.2,
    text: () => 'Fans threw gold coins on the board for Marshall. We can offer this card.',
  }),
];
