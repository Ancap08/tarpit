# Milestone 75: a faster merge gate

Scope: "Milestone 75" at the end of `docs/SCOPE-v5.md`. Nothing was run on GitHub for this change; the workflows run only there (see the last section).

## The gate's jobs, before and after

Times are job wall-clock from two green CI runs on pull requests: run 48194399366 (m73, 00:15 to 00:56 UTC, 40.8 min start to `ci`) and run 48183159292 (m72, 23:05 to 23:43 UTC, 37.7 min).

| Job | Before (run 1 / run 2) | After |
|---|---|---|
| lint, types, build, size | 1 / 1 min | same |
| unit 1/2, 2/2 | 4 / 5 min | same |
| sim | 8 / 8 min | same |
| e2e 1/5 to 5/5 | 9 to 17 / 9 to 20 min (shard 4 slowest) | same shards, 8 fewer tests (below) |
| e2e 3D 1/4 to 4/4 | 32, 18, 30, 37 / 32, 34, 37, 23 min | one job, `e2e 3D smoke`, expected about 4 min |
| e2e WebKit and keep cost | 1 / 2 min | `e2e WebKit`, same minus keep-cost |
| `ci` | needs all of the above | needs `static, unit, sim, e2e, e2e-3d, e2e-alone` (job ids unchanged; required check name `ci` unchanged) |

The 3D shards set the gate's time (37 and 38 min). Without them the slowest job is e2e shard 4 (17 to 20 min), so the expected gate time is about 20 min, down from 38 to 41. I did not rebalance the 5 e2e shards (not in scope); doing so would bring it nearer 12 to 15 min.

## The smoke set (`@smoke3d`)

`npm run test:e2e:smoke3d` = `playwright test --project=look3d --grep @smoke3d`. CI runs that script. The selection is the tag, in the test titles, like `@nightly` and `@keep-cost`.

| Test | File | CI time (run 48194399366, software) |
|---|---|---|
| the 3D look loads its own canvas under a transparent game canvas and draws a frame | look3d.spec.ts | 10.4 s |
| a tap on the far row and on the near row reaches the cell under it | look3d.spec.ts | 8.5 s |
| a fresh player gets 3D, the new interface and layout A, and nothing is stored for them (boot path of the default look) | look3d-default.spec.ts | 12.9 s |
| in play the Keg leaves the 3D board showing: no flat colour over it (`look=3d&towers=all`) (one Special, in live play) | look3d-specials.spec.ts | 10.5 s |
| portrait taps reach their cells in the new interface | look3d-phone.spec.ts | 84 s |

Sum 126 s, plus about 1.5 min for checkout, `npm ci`, browser install and build: a job of about 4 min. Locally in software (PW_GPU=0, PW_PORT=4175) the five passed in 1.0 min (62 s wall including the build).

Only the Keg and the portrait test carry the tag on one variant (the other query / the old interface stay in the full project).

**Reward card test: not in the set yet.** `e2e/look3d-reward-cards.spec.ts` exists only on `m74-reward-cards`. This branch cannot tag a file it does not have. When m74 merges, add `{ tag: '@smoke3d' }` to one fast test in it (candidates by name: "a tapped held-reward chip lights on screen", "a touch device shows the keys once a key is pressed"; pick by its CI time). The gate then picks it up with no workflow change. Until then the gate has no reward-card test.

## What moved to the nightly workflow

- The whole look3d project: 151 tests in 23 files, in software, four shards (52, 25, 39, 35), `fail-fast: false`. Before, the nightly 3D part ran only the 9 `@nightly` 3D tests, and the gate (called by the nightly) ran the other 142.
- `@keep-cost` (`e2e/keep-cost-phone.spec.ts`, 2 tests): a step after the `@nightly` step in the nightly job, one worker, as before. Removed from the gate.
- Other tests that compare measured times, found by searching `e2e` for `performance.now`, `Date.now`, `elapsed`, `duration`. Tagged `@nightly` (title only; no assertion, timeout or body changed):
  - `e2e/perf.spec.ts`: three 120-enemy cases (median frame under 33 ms; the three cases run in chromium and the packed one also in phone; with the two below, the 8 tests that left the gate shards).
  - `e2e/live.spec.ts`: "live loop ticks, spawns enemies, and 2x runs faster" (`rate2x >= 1.5 * rate1x`, a ratio of two measured rates).
  - `e2e/painted-verifier.spec.ts`: D6, the 25 s limit (`Date.now() - t0` must fall between 24.5 s and 28.5 s).
- Looked at and left in the gate, because they cannot fail from a slow runner (a lower bound on a deliberate delay, or an upper bound that a slower runner only makes easier): `inter-loading.spec.ts` (`elapsed >= 990` for a held font), `portrait-phone.spec.ts` and `portrait-verifier-phone.spec.ts` (ticks no more than real time allows), `look3d-time.spec.ts` and `look3d-sound.spec.ts` (fake clocks). `phone-fixes-perf-verifier-phone.spec.ts` was already `@nightly`. WebKit stays on the gate (`inter-loading.spec.ts`, `@webkit`; it is not a timing test).
- `npm run test:e2e` (local) still runs keep-cost after the suite and excludes `@nightly`, so it also skips the three tests above. Not changed.

Counts (`npx playwright test --list`):

| Selection | Before | After |
|---|---|---|
| look3d, gate (CI) | 142 (all but `@nightly`) | 5 (`@smoke3d`) |
| look3d, nightly | 9 (`@nightly`), 142 via the called gate | 151 (every look3d test; shards sum to 151) |
| look3d, smoke inside nightly set | n/a | 5 of 151 (they run in both) |
| chromium+tablet+phone gate shards | 2503 | 2495 |
| chromium+tablet+phone `@nightly` | 26 | 34 |
| `@keep-cost` | 2 (gate) | 2 (nightly) |

The nightly workflow still calls the gate (`ci.yml`) first, so the smoke set runs twice on a nightly night. That is deliberate (the gate on main stays tested) and costs about 4 min of one runner.

## Local: `npm run test:3d`

`PW_GPU=1 playwright test --project=look3d`. Playwright's web server builds before it serves, so no separate build step is needed. Run on this Mac (M-series GPU, PW_PORT=4175): 151 passed in 2.0 min (2:01 wall). Use `PW_PORT=...` as AGENTS.md already says.

### Proposed wording for AGENTS.md (coordinator to apply; I may not edit it)

Add to the "Checks" section, after the `PW_PORT=4173 npm run test:e2e` block:

    Before a push that touches src/game/look3d, the interface, or e2e/look3d*,
    also run the whole 3D project on the Mac's GPU (about 2 minutes):

        PW_PORT=4173 npm run test:3d

    CI runs only a small 3D smoke set (@smoke3d) on pull requests; the whole 3D
    project runs on CI every night. A change to the 3D look is not checked on
    the merge gate beyond that, so this run is its check.

(`CLAUDE.md` could carry the same line next to its `npm run test:e2e` entry.)

## What a nightly failure looks like, and who sees it

The Nightly workflow (`nightly.yml`, 07:17 UTC daily on main, or by hand) has these jobs: `gate` (the whole merge gate), `nightly tests (desktop, tablet, phone)` (`@nightly` plus keep-cost), and `nightly 3D n/4`. All use `fail-fast: false`, so one failure does not hide the others. Any failed job turns the run red on the Actions tab and the run's status becomes `failure`. Failed jobs upload `playwright-report/` and `test-results/` (traces, screenshots) as artifacts for 14 days (`nightly`, `nightly-3d-n`). Nothing posts to a channel by itself: GitHub emails the person who last changed the workflow's schedule line (and, if they have it on, anyone watching Actions failures), and the run shows red in the Actions tab and with `gh run list --workflow Nightly`. As the 3D checks no longer sit on pull requests, someone should look at that list each morning until a notification route exists (not built here; it would be a new external mutation).

## Not checked locally

- The workflow files run only on GitHub. Checked locally: both parse as YAML (`actionlint` is not installed), I read them against `ci.yml`'s old shape, and `ci`'s `needs` names match the job ids present.
- The 4 min estimate for the smoke job comes from summing CI per-test times from run 48194399366 plus a setup estimate; it was not run on a CI runner.
- The nightly run by hand (the milestone's evidence) is not dispatched: not allowed for this task.
- Mac GPU timings (2.0 min whole project) are not CI numbers; the smoke set in software ran in 62 s on the Mac against 126 s of test time on CI.
