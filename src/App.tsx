import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ALL_CARDS, cardsFor } from './cards';
import { accountErrorText, cleanUsername, fetchAccounts, PLATFORM_NAME, validateUsername } from './app/run';
import type { AccountData, FetchProgress, Platform } from './data/types';
import { isCurrentYear } from './data/year';
import { pickLines } from './lines/pick';
import { computeStats } from './stats/compute';
import { sampleStats } from './stats/sample';
import type { Stats, Tone } from './stats/types';
import { StoryActionsContext } from './story/actions';
import { Story } from './story/Story';
import Landing, { type LandingValues } from './screens/Landing';
import Loader, { type LoaderPhase } from './screens/Loader';
import type { StageContext } from './app/pipeline';
import { runAnalysis } from './analysis';
import { runEngine, warmUpEngine } from './analysis/engine';
import { runStyle } from './analysis/style';
import type { CardDef } from './story/types';
import { shareCard, shareChallenge } from './share';
import { challengeFromHash } from './share/challenge';
import Compare from './share/Compare';
import Credits from './eggs/Credits';

/** The app plays one tone: the most unhinged one. Kept as a value so the line engine stays tone-aware. */
const TONE: Tone = 'unhinged';

function readQuery(): { values: LandingValues; autorun: boolean; demo: boolean } {
  const q = new URLSearchParams(window.location.search);
  const now = new Date().getFullYear();
  // A challenge link (#c=...) preselects the challenger's year unless the query sets one.
  const y = Number(q.get('y') ?? challengeFromHash(window.location.hash)?.y);
  const values: LandingValues = {
    chesscom: validateUsername('chesscom', q.get('cc') ?? '') ? '' : q.get('cc') ?? '',
    lichess: validateUsername('lichess', q.get('li') ?? '') ? '' : q.get('li') ?? '',
    year: Number.isInteger(y) && y >= 2008 && y <= now ? y : now,
  };
  return { values, autorun: Boolean(values.chesscom || values.lichess), demo: q.has('demo') };
}

/** Loader puzzles start at the busiest account's best current rating in blitz/rapid/bullet. */
function puzzleStartRating(progress: Partial<Record<Platform, FetchProgress>>): number | undefined {
  for (const p of Object.values(progress)) {
    const r = p?.ratings;
    const pick = r?.blitz ?? r?.rapid ?? r?.bullet ?? r?.classical ?? r?.daily;
    if (pick) return pick;
  }
  return undefined;
}

function writeQuery(v: LandingValues | null) {
  const url = new URL(window.location.href);
  url.search = '';
  if (v) {
    if (v.chesscom) url.searchParams.set('cc', cleanUsername(v.chesscom));
    if (v.lichess) url.searchParams.set('li', cleanUsername(v.lichess));
    url.searchParams.set('y', String(v.year));
  }
  window.history.replaceState(null, '', url);
}

type Screen =
  | { name: 'landing'; errors: Partial<Record<Platform, string>>; notice: string | null }
  | {
    name: 'loading';
    phase: LoaderPhase;
    progress: Partial<Record<Platform, FetchProgress>>;
    rateLimitWait: Partial<Record<Platform, number>>;
    note: string | null;
    stats: Stats | null;
  }
  | { name: 'story'; stats: Stats };

export default function App() {
  const initial = useMemo(() => readQuery(), []);
  const [values, setValues] = useState<LandingValues>(initial.values);
  const tone = TONE;
  const [replay, setReplay] = useState(0);
  const [screen, setScreen] = useState<Screen>(() =>
    initial.demo
      ? { name: 'story', stats: sampleStats(initial.values.year) }
      : { name: 'landing', errors: {}, notice: null },
  );
  const abortRef = useRef<AbortController | null>(null);
  /** Stats patched by background stages while the story plays. */
  const [liveStats, setLiveStats] = useState<Stats | null>(null);
  const [creditsOpen, setCreditsOpen] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  /** Challenge link the visitor arrived with (#c=...). Invalid payloads are ignored. */
  const challenge = useMemo(() => challengeFromHash(window.location.hash), []);
  /** The player's fetched accounts, for the head-to-head record in Compare. */
  const accountsRef = useRef<AccountData[]>([]);

  const start = useCallback(async (v: LandingValues) => {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setValues(v);
    writeQuery(v);
    const cc = cleanUsername(v.chesscom);
    const li = cleanUsername(v.lichess);
    setScreen({ name: 'loading', phase: 'fetching', progress: {}, rateLimitWait: {}, note: null, stats: null });
    // Load the 7 MB engine while the games download, so it is ready when the story starts.
    void Promise.resolve().then(warmUpEngine).catch(() => {});

    const update = (fn: (s: Extract<Screen, { name: 'loading' }>) => Partial<Extract<Screen, { name: 'loading' }>>) =>
      setScreen((s) => (s.name === 'loading' && !ctrl.signal.aborted ? { ...s, ...fn(s) } : s));

    try {
      const res = await fetchAccounts(
        { chesscom: cc || undefined, lichess: li || undefined, year: v.year },
        (p) => update((s) => ({ progress: { ...s.progress, [p.platform]: p } })),
        (platform, secs) => update((s) => ({ rateLimitWait: { ...s.rateLimitWait, [platform]: secs } })),
        ctrl.signal,
      );
      if (ctrl.signal.aborted) return;
      const failed = Object.entries(res.errors) as Array<[Platform, NonNullable<(typeof res.errors)[Platform]>]>;
      if (failed.length) {
        const errors: Partial<Record<Platform, string>> = {};
        for (const [platform, err] of failed) errors[platform] = accountErrorText(err, platform === 'chesscom' ? cc : li);
        writeQuery(null);
        setScreen({ name: 'landing', errors, notice: null });
        return;
      }
      update(() => ({ phase: 'crunching' }));
      const withGames = res.accounts.filter((a) => a.games.length > 0);
      const onlyVariants = withGames.length === 0 && res.accounts.some((a) => a.variants.length > 0);
      if (withGames.length === 0 && !onlyVariants) {
        const names = res.accounts.map((a) => `@${a.profile.username}`).join(' and ');
        setScreen({ name: 'landing', errors: {}, notice: `No games for ${names} in ${v.year}.` });
        return;
      }
      const empty: AccountData[] = res.accounts.filter((a) => a.games.length === 0);
      const note = empty.length && withGames.length
        ? `No ${v.year} games on ${PLATFORM_NAME[empty[0].profile.platform]}. We used ${PLATFORM_NAME[withGames[0].profile.platform]}.`
        : null;
      const used = onlyVariants ? res.accounts.filter((a) => a.variants.length > 0) : withGames;
      // Variant-only accounts still feed card C2 when the other account has standard games.
      const all = onlyVariants ? used : res.accounts.filter((a) => a.games.length > 0 || a.variants.length > 0);
      accountsRef.current = all;
      let current = computeStats(used, v.year);
      const ctx: StageContext = {
        accounts: all,
        year: v.year,
        signal: ctrl.signal,
        getStats: () => current,
        update: (patch) => {
          if (ctrl.signal.aborted) return;
          current = { ...current, ...patch, background: { ...current.background, ...patch.background } };
          setLiveStats(current);
        },
      };
      await runAnalysis(ctx);
      if (ctrl.signal.aborted) return;
      update(() => ({ phase: 'ready', stats: current, note }));
      // Engine and opponent work continue in the background while the story plays.
      void runEngine(ctx);
      void runStyle(ctx);
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return;
      setScreen({ name: 'landing', errors: {}, notice: 'Something went wrong while reading your games. Try again.' });
    }
  }, []);

  // A shared link (?cc=...&li=...) reruns the same story.
  useEffect(() => {
    if (initial.autorun && !initial.demo) void start(initial.values);
    return () => abortRef.current?.abort();
  }, [initial, start]);

  const toLanding = useCallback(() => {
    abortRef.current?.abort();
    setLiveStats(null);
    if (!initial.demo) writeQuery(null);
    setScreen({ name: 'landing', errors: {}, notice: null });
  }, [initial.demo]);

  const stats = screen.name === 'story' ? (liveStats ?? screen.stats) : null;
  const cards = useMemo(() => (stats ? cardsFor(stats) : ALL_CARDS), [stats]);
  // Lines are picked once per card list, so a card keeps its line while background work patches stats.
  const lines = useMemo(
    () => (stats ? pickLines(stats, cards.map((c) => c.id), { tone }) : {}),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cards, tone],
  );
  const actions = useMemo(() => ({
    replay: () => setReplay((r) => r + 1),
    startOver: toLanding,
    shareCard: (card: CardDef) => void shareCard(card, stats, lines[card.id]?.text ?? null),
    challenge: () => void shareChallenge(stats),
    compare: () => setCompareOpen(true),
    openCredits: () => setCreditsOpen(true),
  }), [toLanding, stats, lines]);

  if (screen.name === 'landing') {
    return (
      <>
        <Landing initial={values} errors={screen.errors} notice={screen.notice} onSubmit={start} onCredits={() => setCreditsOpen(true)} challenge={challenge} />
        {creditsOpen && <Credits onClose={() => setCreditsOpen(false)} />}
      </>
    );
  }
  if (screen.name === 'loading') {
    const accounts = ([['chesscom', values.chesscom], ['lichess', values.lichess]] as Array<[Platform, string]>)
      .filter(([, u]) => cleanUsername(u))
      .map(([platform, u]) => ({ platform, username: cleanUsername(u) }));
    return (
      <Loader
        year={values.year}
        inProgress={isCurrentYear(values.year)}
        accounts={accounts}
        phase={screen.phase}
        progress={screen.progress}
        rateLimitWait={screen.rateLimitWait}
        note={screen.note}
        startRating={puzzleStartRating(screen.progress)}
        onReady={(puzzles) => {
          if (!screen.stats) return;
          const withPuzzles = puzzles ? { ...(liveStats ?? screen.stats), puzzles } : (liveStats ?? screen.stats);
          setLiveStats(withPuzzles);
          setScreen({ name: 'story', stats: withPuzzles });
        }}
        onCancel={toLanding}
      />
    );
  }
  return (
    <StoryActionsContext.Provider value={actions}>
      <Story key={replay} stats={stats!} cards={cards} lines={lines} tone={tone} onClose={toLanding} onShare={actions.shareCard} />
      {creditsOpen && <Credits onClose={() => setCreditsOpen(false)} />}
      {compareOpen && <Compare stats={stats!} accounts={accountsRef.current} challenge={challenge} onClose={() => setCompareOpen(false)} />}
    </StoryActionsContext.Provider>
  );
}
