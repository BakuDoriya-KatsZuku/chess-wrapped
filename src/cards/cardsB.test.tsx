import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeAll, describe, expect, it } from 'vitest';
import { sampleStats } from '../stats/sample';
import type { Stats } from '../stats/types';
import type { CardId } from '../stats/types';
import type { Layout } from '../story/types';
import { ALL_CARDS } from './index';

beforeAll(() => {
  // useReducedMotion reads window.matchMedia; the tests run in node.
  (globalThis as unknown as { window: unknown }).window = {
    matchMedia: () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }),
  };
});

const render = (id: CardId, stats: Stats, layout: Layout = 'mobile', line: string | null = 'A line.') => {
  const def = ALL_CARDS.find((c) => c.id === id)!;
  return renderToStaticMarkup(createElement(def.Component, { stats, layout, line, tone: 'unhinged' }));
};
const base = () => sampleStats(2026);
const BOTH: Layout[] = ['mobile', 'desktop'];

describe('card 13 best game', () => {
  it('shows accuracy with the engine and drops it without', () => {
    const s = base();
    s.bestGame = { ...s.bestGame!, fenBefore: 'r1bq1rk1/ppp2ppp/2np1n2/2b1p3/2B1P3/2PP1N2/PP3PPP/RNBQ1RK1 w - - 0 7', keyMoveSan: 'Bxf7+' };
    for (const l of BOTH) expect(render('best', s, l)).toContain('accuracy');
    s.bestGame = { ...s.bestGame, engine: false, accuracy: null };
    for (const l of BOTH) {
      const html = render('best', s, l);
      expect(html).not.toContain('accuracy');
      expect(html).toContain('was the key moment');
      expect(html).toContain('7.Bxf7+');
    }
  });
  it('survives an illegal key move', () => {
    const s = base();
    s.bestGame = { ...s.bestGame!, keyMoveSan: 'Zz9' };
    expect(() => render('best', s)).not.toThrow();
  });
  it('renders nothing without data', () => {
    const s = base();
    s.bestGame = null;
    expect(render('best', s)).toBe('');
  });
});

describe('card 14 game to learn from', () => {
  it('renders the puzzle with a Hint and a Reveal button', () => {
    for (const l of BOTH) {
      const html = render('learn', base(), l);
      expect(html).toContain('Find the move you missed');
      expect(html).toContain('Hint');
      expect(html).toContain('Reveal');
      expect(html).toContain('Black to move');
    }
  });
  it('shows the wait state with progress while the engine runs', () => {
    const s = base();
    s.learn = null;
    s.background = { ...s.background, engine: 'running', engineProgress: { done: 6, total: 12 } };
    const html = render('learn', s);
    expect(html).toContain('Checking your best games...');
    expect(html).toContain('6 of 12');
  });
  it('shows the short fallback once the engine is done', () => {
    const s = base();
    s.learn = null;
    const html = render('learn', s);
    expect(html).toContain('No turning point found');
    expect(html).not.toContain('Checking');
  });
});

describe('card 16 twin and kryptonite', () => {
  it('shows both panels and the traits as "Both ..."', () => {
    for (const l of BOTH) {
      const html = render('twin', base(), l);
      expect(html).toContain('Your chess twin');
      expect(html).toContain('Both open 1.e4');
      expect(html).toContain('Your kryptonite');
    }
  });
  it('shows the kryptonite style alone when no person qualifies', () => {
    const s = base();
    s.twin = null;
    s.kryptonite = { ...s.kryptonite!, person: null };
    const html = render('twin', s);
    expect(html).not.toContain('danger');
    expect(html).toContain('London System');
  });
  it('shows the twin alone when there is no kryptonite', () => {
    const s = base();
    s.kryptonite = null;
    const html = render('twin', s);
    expect(html).toContain('Your chess twin');
    expect(html).not.toContain('Your kryptonite');
  });
  it('waits, then falls back', () => {
    const s = base();
    s.twin = null;
    s.kryptonite = null;
    s.background = { ...s.background, opponents: 'running', opponentsProgress: { done: 4, total: 15 } };
    expect(render('twin', s)).toContain('4 of 15');
    s.background = { ...s.background, opponents: 'done' };
    expect(render('twin', s)).toContain('No style twin this year');
  });
});

describe('card 17 champion', () => {
  it('shows the match, the runner-up and the data credit', () => {
    for (const l of BOTH) {
      const html = render('champion', base(), l);
      expect(html).toContain('Alexander Alekhine');
      expect(html).toContain('Ju Wenjun');
      expect(html).toContain(base().champion!.credit.slice(0, 20));
    }
  });
  it('works without a runner-up', () => {
    const s = base();
    s.champion = { ...s.champion!, runnerUp: null };
    for (const l of BOTH) expect(render('champion', s, l)).not.toContain('Runner-up');
  });
  it('reads an open reign as "since"', () => {
    expect(render('champion', base())).toContain('World Champion 1927-35, 1937-46');
    const s = base();
    s.champion = { ...s.champion!, best: { ...s.champion!.best, list: 'women', reign: '2018-' } };
    expect(render('champion', s)).toContain("Women&#x27;s World Champion since 2018");
  });
});

describe('card 20 summary', () => {
  it('has no tone panel and has every action and the credit line', () => {
    for (const l of BOTH) {
      const html = render('summary', base(), l);
      expect(html).not.toContain('Change tone');
      expect(html).not.toContain('Joke tone');
      for (const t of ['Share', 'Replay', 'Start over']) expect(html).toContain(t);
      expect(html).toMatch(/Challenge/);
      expect(html).toMatch(/Compare/);
      expect(html).toMatch(/Download/);
      expect(html).toContain('Built with love by');
      expect(html).toContain('href="https://x.com/UzuHa_NaruSuke"');
      expect(html).toContain('href="https://vorflux.com/"');
      expect(html).toContain('rel="noopener noreferrer"');
      expect(html).toContain('target="_blank"');
    }
  });
  it('credit line text is exact', () => {
    const text = render('summary', base()).replace(/<[^>]+>/g, '');
    expect(text).toContain('Built with love by Viram using Vorflux');
  });
  it('shows a tile for each source and hides tiles whose source is null', () => {
    const full = render('summary', base());
    for (const t of ['Win rate', 'Best streak', 'Peak Chess.com', 'Peak Lichess', 'Top opening', 'Top piece', 'Badges', 'Plays like', 'Chess personality']) {
      expect(full).toContain(t);
    }
    const s = base();
    s.pieces = null;
    s.trophies = null;
    s.champion = null;
    s.personality = null;
    s.streaks = { ...s.streaks, longestWin: null };
    const thin = render('summary', s);
    for (const t of ['Top piece', 'Badges', 'Plays like', 'Chess personality', 'Best streak']) expect(thin).not.toContain(t);
    expect(thin).toContain('Win rate');
  });
});

describe('percentile lines (cards 2 and 3) and the rating note (card 7)', () => {
  it('volume shows the percentile on both layouts and hides it when null', () => {
    for (const l of BOTH) {
      expect(render('volume', base(), l)).toMatch(/94%/);
    }
    expect(render('volume', base(), 'desktop')).toContain('Top 6%');
    const s = base();
    s.percentiles = null;
    expect(render('volume', s, 'desktop')).not.toContain('Top 6%');
    expect(render('volume', s)).not.toContain('played less');
  });
  it('speeds shows the share percentile and the source, and hides both when null', () => {
    for (const l of BOTH) {
      const html = render('speeds', base(), l);
      expect(html).toContain('share beats 61% of players');
      expect(html).toContain('Benchmark:');
    }
    const s = base();
    s.percentiles = null;
    for (const l of BOTH) expect(render('speeds', s, l)).not.toContain('Benchmark:');
  });
  it('rating shows the second-speed note per account and hides it when null', () => {
    const s = base();
    s.rating.lines.forEach((l, i) => { l.secondary = { speed: i === 0 ? 'bullet' : 'rapid', net: i === 0 ? 84 : -31, games: 612, peak: 1500 }; });
    for (const l of BOTH) {
      const html = render('rating', s, l);
      expect(html).toContain('Chess.com Bullet');
      expect(html).toContain('+84');
      expect(html).toContain('612');
      expect(html).toContain('Lichess Rapid');
    }
    s.rating.lines.forEach((l) => { l.secondary = null; });
    expect(render('rating', s)).not.toContain('Second speed');
  });
});
