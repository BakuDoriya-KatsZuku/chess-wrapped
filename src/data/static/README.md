# Static data built offline

Files in this folder are built by scripts in `scripts/` and shipped with the app. They hold numbers only:
no games, no usernames. The style code (`src/analysis/style/`) loads them lazily with dynamic `import()`.

| File | Built by | Source and licence | Content |
|------|----------|--------------------|---------|
| `benchmark-2026.json` | `scripts/build-benchmark.mjs` | Lichess open database, standard rated games, CC0 (https://database.lichess.org/) | 101 quantiles each of games per day and hours per day |
| `style-norms.json` | `scripts/build-style-norms.mjs` (reads the player sample the benchmark script writes) | Same | Mean and sd of the 35 style features over online players |
| `champions.json` | `scripts/build-champions.mjs` | Lichess broadcast database (CC BY-SA 4.0) and games played before 1931 (public domain; Unlicense PGN collections thechessdog/pawn and thechessdog/knight) | Style profile (28 non-tempo features) and reign years per champion, pool norms, credit text |

## How the numbers were built

Feature definitions live in `src/analysis/style/features.ts`. The scripts bundle that file with the
replay (`rolldown`, see `scripts/lib/style-bundle.mjs`), so the app, the norms and the champion profiles use
the same code.

### benchmark-2026.json (percentile lines on cards 2 and 3)

A full month of the Lichess database is about 30 GB compressed, so the script reads the first days of
`lichess_db_standard_rated_2026-11.pgn.zst` (see the header of `scripts/build-benchmark.mjs` for the
command). For every non-bot player it counts games per day over the covered days and estimates hours per
day from the clocks (time used by both sides = 2 x base + increment x plies - final clocks). The file stores
the 101 quantiles (0..100) of those per-player rates among players with at least one game.

At run time the user's rate (games so far / days elapsed in the year window) is looked up in the same
table, so the line works for a finished year and for "so far". The sample is a few days, not a year, so:

- it compares rates, not yearly totals;
- the population is players active in the sampled days;
- win streak, busiest day and top-speed share have no fair comparison with a few days of play (a few days
  is far more concentrated in one speed than a year, and the longest streak or busiest day grows with the
  window), so `percentiles.longestWinStreak`, `busiestDay` and `topSpeedShare` stay `null` and those lines
  do not show;
- `percentiles.source` says it is a sample ("Benchmark: sample of the Lichess open database, Nov 2026").

### style-norms.json

Players with 30+ games in the same sample (a 4% hash sample of players, at most 100 games each) get a style
profile with the app's feature code. The file stores mean and sd of each feature. Both the user and
opponents are standardized against these norms.

### champions.json

Champion pool = undisputed world champions and women's world champions with 100+ standard games
(20+ plies, deduplicated) in the free sources. Matching is by exact name (and FIDE id when the source has one);
the roster is `scripts/lib/champion-roster.mjs`. The file stores about 28 numbers per champion (no tempo
features: online hours and clocks do not describe over-the-board play), the pool's mean and sd, and the
credit text. Pool and game counts are in the file (`champions[].games`, `sources`).
