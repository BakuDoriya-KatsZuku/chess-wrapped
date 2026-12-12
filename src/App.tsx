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

const TONE_KEY = 'cw-tone';
const TONES: Tone[] = ['mild', 'spicy', 'unhinged'];

function storedTone(): Tone {
  try {
    const t = localStorage.getItem(TONE_KEY) as Tone | null;
    return t && TONES.includes(t) ? t : 'spicy';
  } catch {
    return 'spicy';
  }
}

function readQuery(): { values: LandingValues; autorun: boolean; demo: boolean } {
  const q = new URLSearchParams(window.location.search);
  const now = new Date().getFullYear();
  const y = Number(q.get('y'));
  const t = q.get('t') as Tone | null;
  // Unhinged (18+) needs the confirm step. A shared link may ask for it, but it only applies
  // when this device already confirmed it; otherwise the run starts in Spicy.
  const urlTone: Tone | null = t && TONES.includes(t) ? (t === 'unhinged' && storedTone() !== 'unhinged' ? 'spicy' : t) : null;
  const values: LandingValues = {
    chesscom: validateUsername('chesscom', q.get('cc') ?? '') ? '' : q.get('cc') ?? '',
    lichess: validateUsername('lichess', q.get('li') ?? '') ? '' : q.get('li') ?? '',
    year: Number.isInteger(y) && y >= 2008 && y <= now ? y : now,
    tone: urlTone ?? storedTone(),
  };
  return { values, autorun: Boolean(values.chesscom || values.lichess), demo: q.has('demo') };
}

function writeQuery(v: LandingValues | null) {
  const url = new URL(window.location.href);
  url.search = '';
  if (v) {
    if (v.chesscom) url.searchParams.set('cc', cleanUsername(v.chesscom));
    if (v.lichess) url.searchParams.set('li', cleanUsername(v.lichess));
    url.searchParams.set('y', String(v.year));
    url.searchParams.set('t', v.tone);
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
  const [tone, setToneState] = useState<Tone>(initial.values.tone);
  const [replay, setReplay] = useState(0);
  const [screen, setScreen] = useState<Screen>(() =>
    initial.demo
      ? { name: 'story', stats: sampleStats(initial.values.year) }
      : { name: 'landing', errors: {}, notice: null },
  );
  const abortRef = useRef<AbortController | null>(null);

  const setTone = useCallback((t: Tone) => {
    setToneState(t);
    setValues((v) => ({ ...v, tone: t }));
    try { localStorage.setItem(TONE_KEY, t); } catch { /* private mode */ }
  }, []);

  const start = useCallback(async (v: LandingValues) => {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setValues(v);
    setTone(v.tone);
    writeQuery(v);
    const cc = cleanUsername(v.chesscom);
    const li = cleanUsername(v.lichess);
    setScreen({ name: 'loading', phase: 'fetching', progress: {}, rateLimitWait: {}, note: null, stats: null });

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
      if (withGames.length === 0) {
        const onlyVariants = res.accounts.some((a) => a.variants.length > 0);
        const names = res.accounts.map((a) => `@${a.profile.username}`).join(' and ');
        setScreen({
          name: 'landing',
          errors: {},
          notice: onlyVariants
            ? `No standard games for ${names} in ${v.year}. We only count standard chess for now.`
            : `No games for ${names} in ${v.year}.`,
        });
        return;
      }
      const empty: AccountData[] = res.accounts.filter((a) => a.games.length === 0);
      const note = empty.length
        ? `No ${v.year} games on ${PLATFORM_NAME[empty[0].profile.platform]}. We used ${PLATFORM_NAME[withGames[0].profile.platform]}.`
        : null;
      const stats = computeStats(withGames, v.year);
      update(() => ({ phase: 'ready', stats, note }));
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return;
      setScreen({ name: 'landing', errors: {}, notice: 'Something went wrong while reading your games. Try again.' });
    }
  }, [setTone]);

  // A shared link (?cc=...&li=...) reruns the same story.
  useEffect(() => {
    if (initial.autorun && !initial.demo) void start(initial.values);
    return () => abortRef.current?.abort();
  }, [initial, start]);

  const toLanding = useCallback(() => {
    abortRef.current?.abort();
    if (!initial.demo) writeQuery(null);
    setScreen({ name: 'landing', errors: {}, notice: null });
  }, [initial.demo]);

  const stats = screen.name === 'story' ? screen.stats : null;
  const cards = useMemo(() => (stats ? cardsFor(stats) : ALL_CARDS), [stats]);
  const lines = useMemo(
    () => (stats ? pickLines(stats, cards.map((c) => c.id), { tone, replay }) : {}),
    [stats, cards, tone, replay],
  );
  const actions = useMemo(() => ({
    replay: () => setReplay((r) => r + 1),
    setTone,
    startOver: toLanding,
  }), [setTone, toLanding]);

  if (screen.name === 'landing') {
    return <Landing initial={values} errors={screen.errors} notice={screen.notice} onSubmit={start} />;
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
        tone={tone}
        onReady={() => screen.stats && setScreen({ name: 'story', stats: screen.stats })}
        onCancel={toLanding}
      />
    );
  }
  return (
    <StoryActionsContext.Provider value={actions}>
      <Story key={replay} stats={screen.stats} cards={cards} lines={lines} tone={tone} onClose={toLanding} />
    </StoryActionsContext.Provider>
  );
}
