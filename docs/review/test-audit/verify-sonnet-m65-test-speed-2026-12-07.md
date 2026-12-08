# Verification: milestone 65 and the test-speed branch, 2026-12-07

Verifier: Claude Sonnet 5.5 (not the author of either piece). Worktree `tarpit-m70b-verify`, branch `test-speed` at b39d506, on `m63-world` d5da83d. Nothing pushed, merged, deployed or deleted. No game code or test code changed.

## Verdicts

- **A. Milestone 65 (5b9d539 + 7570054, 7485635, 747bfd6, d5da83d): READY to merge.** No blocker. Three should-fix items and some notes below.
- **B. Branch test-speed (090d3a6 to b39d506): READY to merge.** No blocker. Two should-fix items and notes below.

## Checks I ran (on b39d506)

| Check | Result |
|---|---|
| `npm run lint` | clean |
| `npm run typecheck` | clean |
| `npm test` | 182 files, 3,866 tests passed, 96 s (loaded machine) |
| `npm run build` | ok, sw.js version 4edd8f932b2c |
| `npm run sim` | all 30 levels pass; "Thirty levels: every campaign rule passes" |
| `npm run check:size` | 3D look 6.48 MB of 10; rest 17.09 MB of 20 |
| `npm run check:assets` | 469 rows, all licensed |
| `PW_PORT=4175 npm run test:e2e` (full) | **2,590 passed, 11 skipped, 0 failed, 0 flaky; suite 15.3 min**; keep-cost then 2 passed in 26.3 s; total wall time 947 s (15.8 min), build included. Matches Opus's counts. The machine was busy (load about 10). |
| One targeted offline probe (temporary spec, deleted, never committed) | see A4 |

Test accounting for B (`playwright test --list`): 2,639 tests in all. Minus 36 `@nightly` and 2 `@keep-cost` is 2,601 in the default run = 2,590 passed + 11 skipped. The "2,607 to 2,601" comparison spans two different bases: the 2,607 run was on b82b8e5, before m65 added 18 default-run tests. 2,619 (2,607 passed + 12 skipped) + 18 - 36 = 2,601. The 36 nightly tests: 24 width-sweep (12 paper-pages sweep + 12 "boot, Painted progress" sweep, each 4 factors x 3 projects), 6 parity (Riverbend, Switchback, Pass x 2 scenarios), 4 contrast, 1 drag probe, 1 ten-wave leak run. The leak run was a skip before (12 skipped to 11), so the default run lost 35 passes and 1 skip.

## Part A findings

**A1. should-fix. The production test-hook list is no longer checked on the new default.** `e2e/test-hooks-gate.spec.ts:30` asserts the exact key list of `window.__tarpit` on a live page, but the spec is now pinned to Painted (7570054, line 5). On the 3D default `src/game/testMode.ts:181-190` adds `look3d`, `look3dQuality`, `look3dFrameGap`, `look3dBar`, `look3dRings`, `look3dCast` and `look3dContrast` to the live global, because `playsIn3d()` is now true for every default visit (before m65 only `?look=3d` got them). The pin hides this change. The hooks are harmless (they affect only the visitor's own session), but the gate test no longer describes what ships. Fix: add a 3D-default case with its own expected key list, or drop the hooks from the non-test global.

**A2. should-fix. Other live-loop specs pinned to Painted leave 3D without a counterpart:** pause under real time and page-hidden (`pause-verifier.spec.ts`, `pause.ts`), the live tick rate (`live.spec.ts`), Play again/Menu restart and leaks (`effects-verifier`), result screens, siege sound, and the installed offline relaunch with 3D files cached (`install.spec.ts`). Each pin keeps what its test was written to check, and none of them hides a failing 3D test. But none of these flows is run on the default look. The 3D view is torn down and rebuilt on every restart (`GameScene.ts:818-824`), so a WebGL resource leak is the likeliest silent regression. This adds to the two recorded gaps (no 3D sound/mute test, no 3D horde cap test). Other gaps:
- no 3D test of storage that throws or is blocked (the `?look=` carry on reload, `TitleScene.ts` selectLook);
- no 3D test of page-hidden or pause;
- no test of Painted plus the new interface plus layout A on a real Painted load beyond "painted is active" (the no-WebGL test does not check how it looks).

**A3. should-fix. A WebGL 2 failure after the probe is a dead end.** `supported()` (`look3d/index.ts:39`) only asks a throwaway canvas for a `webgl2` context. `look3d.view(...)` (`GameScene.ts:818`) creates the real renderer with no try/catch and no context-lost handler, so if that fails (or the context is lost) the game scene errors instead of falling back. The scope lists "no WebGL 2" and "a failed 3D file" only, and both are covered (look3d-default tests). Out of scope, but worth knowing.

**A4. Offline first launch (the question you asked).** Shown with a run, not just read. The expected answer, "falls back to Painted", is **not quite right: it falls to Classic**, and it is playable.
- `vite.config.ts:41` puts the 3D JS chunk at `assets/look3d/look3d-[hash].js`. `scripts/sw-build.ts:55` excludes `assets/look3d/`, `assets/painted/` and Inter from the precache, so on a first visit the cache holds 16 files, none of them 3D or Painted (measured).
- Offline, Play calls `import('./look3d/index')` (`TitleScene.ts` start3d). The chunk request fails, the catch sets `no3d = true` and calls `startGame` again as Painted (console: "The 3D look could not start; playing in Painted").
- Painted's files are on demand too (`assets/painted/`), so they also fail. `loadPainted` returns nothing, `paintedFallback` is true, and the game shows the line "Painted art could not load. Playing Classic." (screenshot read).
- Result in the run: new interface and layout A, Classic board, HUD and tower bar up, ticks advancing, Start Wave moved the phase from `setup` to `wave`. The title still showed 3D selected.
- Inter was also not cached by then (it was cached in this run only because the online title showed the new interface; the fonts list shows it cached). Not an issue here.
- The scope sentence "falls back as above" is met in spirit, but it is Classic, not Painted, and `install.spec` has no test of this path. Cite: `TitleScene.ts` start3d/startGame, `sw-build.ts:55`, `vite.config.ts:41`.

**A5. note. Scope checklist.**
- Default look 3D with the new interface and layout A: `look.ts` default '3d', `newInterface()` and `floatingRequested()` follow `playsIn3d()`. Covered by look3d-default tests.
- `?test=1` stays Classic: `look.ts:27`, covered by `look.test.ts` and a spec.
- `?look=` for one visit: `fromAddress` is never stored; spec covers `?look=painted` only. `?look=3d` still opens the review scenario with the old interface (as before m65). Reading "still applies for one visit" as unchanged behaviour is right, but Kyle may expect the full 3D game. Say so if unclear.
- Reload when the look crosses 3D: `selectLook` (`TitleScene.ts`). I traced the cases (storage working, storage blocked, from address); the logic holds. Tested for Painted/3D; the blocked-storage path is untested.
- Home Screen start address: manifest `start_url` is `./`, unchanged; spec asserts it and the 3D title.
- Fallbacks: no WebGL 2, failed `.glb`, and the Old Keep (both the `?keep=` link and the campaign Keep level) are covered by specs. A failed JS chunk is covered only by my one-off probe.
- Stored choices kept: covered for Painted and Classic. `look3dChosen` and `LookStore` unit tests agree.

**A6. note.** A fallback after a 3D failure lasts the visit (`no3d` is module state); the title keeps 3D selected, as the scope says.

## Part B findings

**B1. should-fix (wording). `look3dFrameGap` is reachable in a production build without the test gate.** It sits in the `always` object (`testMode.ts:181-190`), exposed on `window.__tarpit` for any visit in 3D, with or without `?test=1` (`testMode.ts:238-240`). That is the same pattern as the existing `look3dQuality`. Effect: only the visitor's own speed gauge, in the console. The claim in the brief that it is "unreachable" is false; the claim in the changes doc that "nothing else reads it" is true. Same fix as A1.

**B2. should-fix. Parity on three boards left the gate.** Classic-vs-3D sim-record parity now runs only on Meadow per merge; Riverbend, Switchback and the Pass (the board with the goat track) run nightly. A 3D picking or placement bug specific to one of those boards (look3d-boards specs cover clicks, not event records) could merge and be found a night later. Cheap middle path: keep the Pass spike scenario in the gate. Everything else moved is fine: the width sweep keeps 1.12 and the `platformWideFactor` tests (1.06 on Linux, `campaignFont.ts:4`); the contrast measurement and drag probe assert art, not behaviour; the leak run was already a skip.

**B3. note. Everything else in the brief checks out.**
- GPU flags: `playwright.config.ts` sets `GPU = PW_GPU ? PW_GPU==='1' : !CI && darwin`; flags only in the look3d project. CI keeps software.
- Order and workers: look3d first, `workers` 2 on GPU, 1 in software. Observed in the full run.
- webServer: `npm run build && npm run preview` (builds first). Confirmed by the run.
- `failOnFlakyTests: !!CI` with `retries` 1 on CI. Config loads (list run).
- `PW_REQUIRE_WEBKIT=1` removes the skip, so a missing WebKit fails at `webkit.launch()`.
- CI split: every earlier step still runs: lint, assets, typecheck, build, size (static); vitest (2 shards, same `vitest run`); all e2e projects (chromium/tablet/phone in 5 shards, look3d in 4); WebKit and keep-cost (`e2e-alone`). `sim` is new. The `ci` job has `if: always()` and fails on any non-success, including skipped. `nightly.yml` calls `ci.yml` through `workflow_call`, which `ci.yml` declares. CI itself has not run this branch (stated by Opus), so shard balance and the 4-way 3D split are unproven.
- Dropped push-to-main run: `deploy.yml` has no `needs`/`workflow_run` on CI (it never gated on it). A direct push to main is tested only at 07:17 UTC. Note for Kyle.
- Unit changes: all moved tests are verbatim in `src/sim/shippedCampaign.test.ts`, including the removed 12 `gate-verifier` lines (the ten-level recheck and the 9 L3 omissions). The matrix hash moved into `balance.suite.ts`, same digests, same `digest` algorithm (`JSON.stringify` per run, sha256); it runs once per map. Test count stays 3,866. Coverage kept. Minor: the C4 hash is now in a shared suite called by three files, one run per map, which is correct.

## Proposed AGENTS.md changes (not applied)

- The checks line: agree. Add that `npm run test:e2e` builds first and that keep-cost runs after it.
- "Run lint and typecheck after editing any e2e spec": agree, and cheap. Playwright does not typecheck specs.
- "@nightly when it measures or repeats a default case at more settings": agree, with one addition: a tag that removes a per-board or per-project case from the gate should be named in the report (B2 shows why).
- Add one line on pins: a spec pinned to a look must say which test covers the default look for the same behaviour (A1, A2).

## Not checked

- CI itself (no run of the new workflows; YAML read only, not linted by a tool).
- Kyle's iPhone Home Screen app, real Safari, a real GPU other than the Mac's Metal in the full run.
- The m65 stills in `docs/review/m65/` (not opened); the title layout at the three sizes beyond what the specs assert.
- Offline play after 3D files were cached online (no spec, not run).
- WebGL context loss and a failing renderer after `supported()` (A3 read from code, not run).
- The software-renderer path for the 3D project (the CI configuration): my full run used the Metal GPU. I did not run `PW_GPU=0`.
- Pixel baselines (skipped locally by config).

## Addendum: the fix batch (fec2416, fbdc426, eda2632), verified at eda2632

**Verdict: all three fixes hold. A and B stay ready to merge. No blocker, no new should-fix.**

1. **B1, A1, B2 resolved.**
   - B1: `look3dFrameGap` is now added only when `isTestMode() || isPerfMode()` (`testMode.ts:185-186`); a plain page does not have it (the part-a test asserts `'look3dFrameGap' in window.__tarpit` is false).
   - A1: `test-hooks-gate.spec.ts:8` pins the exact key list on the 3D default (18 live hooks + `look3d`, `look3dBar`, `look3dCast`, `look3dContrast`, `look3dQuality`, `look3dRings`); the Painted cases are kept under `describe('on Painted')`, unchanged.
   - B2: the Pass spike parity test is untagged (`look3d-parity.spec.ts:47-54`) and ran green with Meadow x 3 and Pass spike. Pass all-towers, Riverbend and Switchback stay nightly.
2. **Part-a reorder: one small weakening, note.** The step-down, the "full graded, full, light" order and "keeps light, auto, not graded" are all kept, now on `?look=3d&perf=1`. The old last line (no `[data-look3d-perf]` readout after the step-down on a plain page) is now checked only before the step-down, on a separate plain page. After a step-down on a player's page there is no readout check. It cannot be re-added, because a plain page can no longer be stepped down by the hook.
3. **`?perf=1` is reachable by any visitor, and it is a deliberate mode.** It is the documented review switch (m65 scope lists `&perf=1`; part-a has "?perf=1 shows the frame time on the device and can load 40 enemies and 6 towers"; the readout spec covers it). It already gave `spawnHorde` (pinned by `test-hooks-gate`). Adding `look3dFrameGap` there gives a visitor nothing beyond affecting their own session's speed gauge. Acceptable.
4. **The offline test proves 3D drew.** `look3d-default.spec.ts` (new test) asserts offline: title look `3d`, `look3d` state present, `frames > 2`, and `{look3d: true, painted: false, newInterface: true, floating: true, canvas3d: true}`, as well as no "could not start" warning. A Classic fallback has no `look3d` state and no 3D canvas, so the warning check is not carrying it alone. It also checks, online, that the chunk and a `.glb` are in the cache first. It passed.
5. **A4 proposal numbers match `dist/`.** Precache is 15 files, 1.85 MB (doc: about 1.8). Cache after one game: chunk + 15 non-kit `.glb` + the Meadow kit = 4,473,353 bytes raw (4.5), 1,402,062 gzipped (1.4) (doc: 16 `.glb`, 4.5 MB, 1.4 MB). Unplayed kits: 0.54, 0.50, 1.29 MB (doc: 0.5, 0.5, 1.3). `assets/look3d/` is 6,795,769 bytes (6.8). Precache plus chunk plus Meadow set is 6.32 MB (doc: 6.3). One wording slip: "The whole 3D folder would be 8.6 MB" is precache plus the whole folder (1.85 + 6.80 = 8.64); the folder alone is 6.8. Not checked: the gzip claim for GitHub Pages, the prefetch option's code.

Run: `npm run lint` and `npm run typecheck` clean. `--list`: 2,604 default + 35 nightly + 2 keep-cost = 2,641 = the earlier 2,639 plus the two new tests. Touched specs (`test-hooks-gate`, `look3d-part-a`, `-floating`, `-readout`, `-default`, `-parity`, nightly excluded), one worker, only browser job, PW_PORT=4175: 51 passed, 0 failed, 75 s. No full run: the changes touch hooks and 3D specs only, and the full run on b39d506 is unchanged.

## Addendum 2: the background 3D fetch (ea28dd6, c100e57, 0bd7a23), verified at 0bd7a23

**Verdict: ready to merge. No blocker, no should-fix. Two notes.**

1. **ea28dd6 is docs only.** `git diff 46e71bd ea28dd6` touches `DECISIONS.md`, `DEVLOG.md` and `docs/SCOPE-v5.md` only. 0bd7a23 touches only `changes-2026-12-07.md`.
2. **Conditions hold.** `prefetch3d.ts` returns unless the page plays in 3D (`playsIn3d()`, so never for a stored Classic or Painted choice, `?look=` or `?keep=`), a service worker exists, and `saveData` is not true. After the title's first render it waits for worker control, then idle (`requestIdleCallback`, 5 s limit, 1 s timer in Safari), and checks `shouldPrefetch3d` again with WebGL 2 and a controlling worker before posting a message. The title never waits on it, and every failure path is `.catch(() => undefined)`. Specs `no 3D prefetch with a stored Painted / Classic choice / save-data set` pass (zero 3D requests, empty cache). Note: the fetch is one file at a time, but it does not know a game has started. A game started while it runs fetches its own files in parallel and the prefetch carries on with the other boards' kits (up to about 2.3 MB). On a slow link that competes with the game's load. Not measured; the scope's "never delays a game start" is true for the code path, not proven for bandwidth.
3. **The list is from the build.** `swManifest` returns `look3d: look3dPrefetchList(files)` (everything under `assets/look3d/`, the chunk first); the worker gets it as `__SW_LOOK3D__`. The offline test compares the cache with `readdirSync(dist/assets/look3d)` (20 files), so every board's kit (Meadow, Riverbend, Switchback, the Pass) is included, and plays Meadow, Riverbend and the Pass (level 26) offline in 3D. Switchback's kit is cached by the same list but has no offline play of its own.
4. **Precache unchanged.** Same filter as before; I measured 15 files, 1,847,184 bytes (1.85 MB). `look3d` is returned separately and never joins `precache`. The unit test pins it.
5. **Worker safety.** Files go into this build's own `CACHE`, which is named by the build hash, so another version never sees them; old caches are still deleted in `activate` (unchanged). The list is fixed by the build, so the cache cannot grow beyond it. The names are content-hashed, so a hit cannot be stale. `cache.put` runs only after a complete answer; a cut download is skipped. If the worker is stopped part way, the next title asks again and it skips what is there. A page request for a file being fetched waits for that download, falls to the network if it failed. Cost to know: each deploy gives a new cache, so every 3D player downloads about 6.8 MB again, once per deploy (the HTTP cache may soften it). Note, not a fault.
6. **The offline test proves the fetch.** I put `return` at the top of `prefetch3dAfterTitle` (a temporary edit, restored with `git checkout`; the tree is clean) and ran the test. It failed at `expect.poll(cached3d).toEqual(LOOK3D_FILES)` (the cache stayed empty). With the source restored it passes. The same test plays all three boards offline with 3D state, frames and the 3D canvas asserted, and no "could not start/load" warning.
7. **Kill switch.** With `TARPIT_SW=off`, `writeServiceWorker` writes `RETIRE_SW` before the manifest is computed, so no list or message handler ships; the page registers nothing and retires any worker. `prefetch3d.ts` does not read the switch, but with no worker (`controller` null) it does nothing, and the retire worker ignores messages. Not run as a build: I read it, and the existing switch-off specs in `owner-link.spec.ts` ran green. One theoretical race: a page that meets a still-controlling worker built before this change has no handler, so nothing happens; a worker built after it, retired in the same moment, could re-create its cache after deletion. The page's own `retire()` deletes own caches too. Very small window; note only.
8. **New finding, note: tower-bar icons offline.** The 3D start also loads the tower icons from `assets/painted/` (`loadClassicTowerIcons`), which the prefetch does not fetch (Painted files stay on demand). In a title-only install, offline 3D starts with no `classicTowerIcons` (probe: `icons: false`, 0 Painted files cached) and the tower bar uses the fallback glyphs (screenshot read: blue/grey/red/green shapes with prices; usable). It plays; the icons just differ from an online start. The scope and the test do not mention icons. Say so to Kyle; fixing it means adding the icon sheets to the list.

**Run.** `npm run lint`, `typecheck` clean. `npm test`: 182 files, 3,869 tests passed (3 new). `npm run build` ok. `check:size`: 3D look 6.48 MB of 10, rest 17.09 MB of 20. `check:assets`: 469 rows ok. Specs `look3d-default`, `install`, `install-verifier`, `owner-link` (all projects they run in), one worker, only browser job, PW_PORT=4175: 99 passed, 0 failed, 262 s. I did not do a full run (Opus's 2,596 passed, 0 failed, 11 skipped, 17.3 min is theirs and unrepeated; the change touches the worker, the title start and a few specs). The two temporary probe specs and the mutation were removed; the tree is clean.

Not checked: GitHub Pages' gzip of `.glb`; a real phone's Home Screen install; bandwidth contention in note 2; Switchback offline play.

## Addendum 3: the tower bar's pictures in the background fetch (43256bd), verified at 43256bd

**Verdict: ready to merge. No finding.** This closes note 8 of addendum 2.

1. **Those two files are all a 3D game loads from Painted.** Probe (temporary spec, deleted): online 3D games with the background fetch switched off by save-data, so only the game's own requests show: free play on Meadow, Riverbend and Switchback (each with all five Specials selected and a wave run), then Pass level 26 from the campaign. Every one requested exactly `layout-CJ8mkHjQ.json` and `tower-icons-BglWCVa7.webp`, nothing else from `assets/painted/`; the title requested none. (The Specials were selected through the scene's own method, not cast.)
2. **The test fails without them.** I removed the Painted files from the list (temporary edit, restored, tree clean). First check: `expect(cachedPainted).toEqual(TOWER_PICTURES)` failed. With that line also removed, the next check failed: `expect(pictures).toMatchObject({ sheets: true })` (no icon sheets offline). With the source restored the test passes. The build also throws "no tower pictures" if either file is missing (unit-tested).
3. **Precache unchanged.** `swManifest(dist)`: 15 precache files, none from `painted/` or `look3d/`; the background list has 22 entries (chunk, the two Painted files, then the 3D models). The precache bytes differ from before only by the hashed app files that changed.

Run: lint and typecheck clean; `npm test` 182 files, 3,871 tests passed; `look3d-default`, `install`, `install-verifier`, `owner-link` specs, one worker, only browser job, PW_PORT=4175: 99 passed, 0 failed, 255 s. No full run.
