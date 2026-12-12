import type { CardId, Stats } from '../stats/types';
import type { PieceLetter } from '../analysis/types';
import { PLATFORM_NAME } from '../app/run';
import { cap, fmtN, fmtSigned } from '../ui/format';

/** What one card's share image says. Built from stats only (no DOM), so it is testable. */
export interface ImageContent {
  /** Small tag above the hero, e.g. "Games played". */
  tag: string;
  /** The giant stat. May be a word or two ("Night Owl"); the renderer shrinks it to fit. */
  hero: string;
  /** Plain headline under the hero. */
  caption: string;
  /** Up to three short facts, drawn as pills. */
  facts: string[];
  /** The card's meme line, only when it is safe to print on an image. */
  line: string | null;
  /** Usernames shown on the image (neutral cards 15 and 16). Never roasted. */
  names: string[];
}

const PIECE_NAME: Record<PieceLetter, string> = { P: 'pawn', N: 'knight', B: 'bishop', R: 'rook', Q: 'queen', K: 'king' };
const shortOpening = (family: string) => family.replace(/ (Game|Defen[sc]e|Opening)$/, '');
const plural = (n: number, one: string, many = `${one}s`) => (n === 1 ? one : many);

/** Cards whose images never carry a meme line (they show other players' usernames, neutral text only). */
const NO_LINE: ReadonlySet<CardId> = new Set<CardId>(['rivals', 'twin']);

/** Every opponent username the stats mention. A line that contains one is not printed on an image. */
export function opponentNames(stats: Stats): string[] {
  const out: Array<string | null | undefined> = [
    stats.rivals.nemesis?.name,
    stats.rivals.victim?.name,
    stats.giant.biggestUpset?.opponent,
    stats.twin?.name,
    stats.kryptonite?.person?.name,
    stats.bestGame?.opponent,
    stats.learn?.opponent,
    stats.shame?.shortestLoss?.opponent,
    stats.shame?.resignedWinning?.game?.opponent,
    stats.trophies?.fastestMate?.opponent,
    stats.trophies?.longestGame?.opponent,
  ];
  return [...new Set(out.filter((n): n is string => Boolean(n)))];
}

/** Share-safe rule: no opponent-naming line on an image, whatever the card. */
export function shareSafeLine(line: string | null | undefined, stats: Stats, card: CardId): string | null {
  if (!line || NO_LINE.has(card)) return null;
  const lower = line.toLowerCase();
  if (opponentNames(stats).some((n) => lower.includes(n.toLowerCase()))) return null;
  return line;
}

interface Body { tag: string; hero: string; caption: string; facts?: string[]; names?: string[] }

function body(card: CardId, s: Stats): Body {
  const first = s.accounts[0];
  switch (card) {
    case 'intro':
      return {
        tag: s.inProgress ? 'Your year so far' : 'Your year in chess',
        hero: String(s.year),
        caption: first ? `was a big year on the board for @${first.username}.` : 'was a big year on the board.',
        facts: s.volume.games > 0 ? [`${fmtN(s.volume.games)} games`] : [],
      };
    case 'volume':
      return {
        tag: s.inProgress ? 'Games so far' : 'Games played',
        hero: fmtN(s.volume.games),
        caption: `games. ${fmtN(Math.round(s.volume.hours))} ${plural(Math.round(s.volume.hours), 'hour')} at the board.`,
        facts: s.volume.busiestDay ? [`Busiest day: ${fmtN(s.volume.busiestDay.games)} games`] : [],
      };
    case 'versus': {
      const sides = s.versus?.sides ?? [];
      const lead = [...sides].sort((a, b) => b.share - a.share)[0];
      return {
        tag: 'Site vs site',
        hero: lead ? `${lead.share}%` : '-',
        caption: lead ? `of your games were on ${PLATFORM_NAME[lead.platform]}.` : 'Chess.com vs Lichess.',
        facts: sides.map((x) => `${PLATFORM_NAME[x.platform]}: ${x.winPct}% wins`),
      };
    }
    case 'speeds': {
      const top = s.speeds.top;
      const pct = s.speeds.total > 0 ? Math.round((s.speeds.counts[top] / s.speeds.total) * 100) : 0;
      return { tag: 'Speeds', hero: `${pct}%`, caption: `of your games were ${top}.`, facts: [`${fmtN(s.speeds.counts[top])} ${top} games`] };
    }
    case 'clock': {
      const n = s.clock.afterMidnight;
      return n > 0
        ? { tag: 'Clock habits', hero: fmtN(n), caption: `${plural(n, 'game')} started after midnight.`, facts: [s.clock.tag] }
        : { tag: 'Clock habits', hero: s.clock.tag, caption: 'is your clock persona.', facts: [] };
    }
    case 'results':
      return {
        tag: 'Results',
        hero: `${s.results.winPct}%`,
        caption: 'win rate.',
        facts: [`${fmtN(s.results.wins)} W`, `${fmtN(s.results.losses)} L`, `${fmtN(s.results.draws)} D`],
      };
    case 'streaks': {
      const w = s.streaks.longestWin;
      const l = s.streaks.longestLoss;
      return w && (!l || w.length >= l.length)
        ? { tag: 'Streaks and tilt', hero: fmtN(w.length), caption: `${plural(w.length, 'win')} in a row. Longest streak.`, facts: l ? [`Longest slump: ${l.length}`] : [] }
        : { tag: 'Streaks and tilt', hero: fmtN(l?.length ?? 0), caption: `${plural(l?.length ?? 0, 'loss', 'losses')} in a row. Longest slump.`, facts: [] };
    }
    case 'rating': {
      const line = s.rating.lines[0];
      if (!line) return { tag: 'Rating journey', hero: '-', caption: 'No rated games.' };
      const second = line.secondary;
      return {
        tag: 'Rating journey',
        hero: fmtSigned(line.net),
        caption: `${line.speed} rating on ${PLATFORM_NAME[line.platform]}, ${fmtN(line.start)} to ${fmtN(line.end)}.`,
        facts: [`Peak ${fmtN(line.peak.rating)}`, ...(second ? [`${cap(second.speed)}: ${fmtSigned(second.net)}`] : [])],
      };
    }
    case 'giant': {
      const up = s.giant.biggestUpset;
      return up
        ? { tag: 'Giant-slayer', hero: `+${fmtN(up.gap)}`, caption: 'rating points higher. Your biggest upset win.', facts: [`${fmtN(s.giant.clutchWins)} clutch ${plural(s.giant.clutchWins, 'win')}`] }
        : { tag: 'Giant-slayer', hero: fmtN(s.giant.clutchWins), caption: `clutch ${plural(s.giant.clutchWins, 'win')} with seconds to spare.` };
    }
    case 'openings': {
      const cands = [s.openings.topWhite, s.openings.topBlack].filter((o) => o != null).sort((a, b) => b.games - a.games);
      const top = cands[0];
      return top
        ? { tag: 'Your openings', hero: shortOpening(top.family), caption: `${fmtN(top.games)} games, ${top.winPct}% wins.`, facts: s.openings.firstMoves[0] ? [`1.${s.openings.firstMoves[0].move}: ${s.openings.firstMoves[0].share}% of White games`] : [] }
        : { tag: 'Your openings', hero: '-', caption: 'Opening of the year.' };
    }
    case 'pieces': {
      const p = s.pieces;
      if (!p) return { tag: 'Pieces', hero: '-', caption: 'Your favourite piece.' };
      const name = PIECE_NAME[p.mostMoved.piece];
      return { tag: 'Pieces', hero: `${p.mostMoved.share}%`, caption: `of your moves were with the ${name}.`, facts: p.topCapturer ? [`Top capturer: ${PIECE_NAME[p.topCapturer.piece]}`] : [] };
    }
    case 'variants': {
      const v = s.variants;
      const top = v?.list[0];
      return { tag: 'Variants', hero: fmtN(v?.total ?? 0), caption: `${plural(v?.total ?? 0, 'game')} of variant chess.`, facts: top ? [`Most played: ${top.label}`] : [] };
    }
    case 'trophies':
      return { tag: 'Trophy cabinet', hero: `${s.trophies?.unlocked ?? 0}/${s.trophies?.total ?? 30}`, caption: 'badges unlocked.', facts: s.trophies?.fastestMate ? [`Fastest mate: ${s.trophies.fastestMate.moves} moves`] : [] };
    case 'shame': {
      const sh = s.shame;
      if (sh && sh.queensHung > 0) return { tag: 'Hall of shame', hero: fmtN(sh.queensHung), caption: `${plural(sh.queensHung, 'queen')} hung.`, facts: sh.shortestLoss ? [`Shortest loss: ${sh.shortestLoss.moves} moves`] : [] };
      if (sh?.shortestLoss) return { tag: 'Hall of shame', hero: fmtN(sh.shortestLoss.moves), caption: `${plural(sh.shortestLoss.moves, 'move')}. Your shortest loss.` };
      return { tag: 'Hall of shame', hero: '0', caption: 'queens hung.' };
    }
    case 'best': {
      const b = s.bestGame;
      if (!b) return { tag: 'Best game', hero: '-', caption: 'Your best game.' };
      return b.accuracy != null
        ? { tag: 'Best game', hero: `${Math.round(b.accuracy)}%`, caption: 'accuracy in your best game.', facts: [`${b.moves} moves`, ...(b.brilliant ? ['Brilliant move'] : [])] }
        : { tag: 'Best game', hero: fmtN(b.moves), caption: `${plural(b.moves, 'move')}. Your best game of the year.`, facts: b.opening ? [b.opening] : [] };
    }
    case 'learn':
      return s.learn
        ? { tag: 'Game to learn from', hero: s.learn.bestSan, caption: 'was the move to find.', facts: s.learn.opening ? [s.learn.opening] : [] }
        : { tag: 'Game to learn from', hero: '-', caption: 'One game to learn from.' };
    case 'rivals': {
      const n = s.rivals.nemesis;
      const v = s.rivals.victim;
      const pick = n ?? v;
      return {
        tag: 'Rivals',
        hero: fmtN(s.rivals.uniqueOpponents),
        caption: pick ? `different opponents. Most-played rival: @${pick.name}, ${pick.games} games (${pick.wins} W, ${pick.losses} L, ${pick.draws} D).` : 'different opponents.',
        facts: [],
        names: pick ? [pick.name] : [],
      };
    }
    case 'twin': {
      const t = s.twin;
      const k = s.kryptonite;
      if (t) {
        return {
          tag: 'Style twin',
          hero: `${t.match}%`,
          caption: `style match with @${t.name}.`,
          facts: [...t.traits.slice(0, 2), ...(k ? [`Kryptonite: ${k.style}`] : [])].slice(0, 3),
          names: [t.name],
        };
      }
      return k
        ? { tag: 'Kryptonite', hero: `-${k.belowExpectedPct}%`, caption: `below expected against ${k.style}.`, facts: [`${fmtN(k.games)} games`] }
        : { tag: 'Style twin', hero: '-', caption: 'Your style twin.' };
    }
    case 'champion': {
      const c = s.champion;
      return c
        ? { tag: 'Champion match', hero: `${c.best.match}%`, caption: `style match with ${c.best.name}.`, facts: c.best.traits.slice(0, 3) }
        : { tag: 'Champion match', hero: '-', caption: 'Your champion match.' };
    }
    case 'personality': {
      const p = s.personality;
      return { tag: 'Your personality', hero: p?.title ?? '-', caption: p?.blurb ?? '', facts: p ? p.traits.slice(0, 3).map((t) => t.name) : [] };
    }
    case 'puzzles': {
      const p = s.puzzles;
      return { tag: 'While you waited', hero: p ? `${p.solved}/${p.tried}` : '-', caption: 'puzzles solved while the games loaded.', facts: p ? [`Puzzle rating ${fmtN(p.rating)}`] : [] };
    }
    case 'future': {
      const f = s.future;
      const pred = f?.prediction;
      return pred
        ? { tag: `Your ${s.year + 1}`, hero: fmtN(pred.to), caption: `predicted ${pred.speed} rating on ${PLATFORM_NAME[pred.platform]}, from ${fmtN(pred.from)}.`, facts: f?.tips[0] ? [f.tips[0].title] : [] }
        : { tag: `Your ${s.year + 1}`, hero: f?.tips[0]?.title ?? `${s.year + 1}`, caption: 'is the plan.', facts: [] };
    }
    case 'summary': {
      const line = s.rating.lines[0];
      return {
        tag: 'Summary',
        hero: fmtN(s.volume.games),
        caption: 'games. Here is the year in one card.',
        facts: [`${s.results.winPct}% wins`, ...(line ? [`Peak ${fmtN(line.peak.rating)}`] : []), ...(s.streaks.longestWin ? [`${s.streaks.longestWin.length}-win streak`] : [])],
      };
    }
  }
}

export function imageContent(card: CardId, stats: Stats, line: string | null | undefined): ImageContent {
  const b = body(card, stats);
  return {
    tag: b.tag,
    hero: b.hero,
    caption: b.caption,
    facts: (b.facts ?? []).slice(0, 3),
    line: shareSafeLine(line, stats, card),
    names: b.names ?? [],
  };
}
