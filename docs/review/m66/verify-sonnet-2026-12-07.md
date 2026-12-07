# Verifier report: milestones 66 to 68, tip 5b4daf5 (Claude Sonnet, 2026-12-07)

Verdict: ready with minor issues. Nothing blocking.

## Checks run (all on 5b4daf5 in the m66-verify worktree)

| Check | Result |
| --- | --- |
| `npm run lint` | clean |
| `npm run typecheck` | clean |
| `npm test` | 158 files, 3150 tests passed, 0 failed (321.7 s). This run began before my own test file existed, so it excludes it. |
| `src/sim/keepStars.verifier.test.ts` (mine) | 3 tests: 2 passed, 1 expected fail (`it.fails`, see finding 1) |
| `npm run build` | built, service worker version f83f2533c68e |
| `npm run check:size` | dist without the 3D look 17.05 MB of 20; 3D look 1.46 MB of 10 |
| `npm run check:assets` | 453 manifest rows, all listed |
| `npm run sim` | exit 0, 493 lines. "Twenty levels ... P1-P2, L1-L8, T1-T3, F1-F3, V1, S1 and R6 pass". "Thirty levels: every campaign rule passes. Act Three: Person mean 13.80 to 12.30, a step of 1.50 against 1.5. The act is harder". "S1 over levels 11 to 30: largest drop 5". |

## Findings

1. **Should fix (note for testers), `src/sim/campaignProgress.ts:91` (`parseProgress`) and `serializeProgress`.**
   A new-build save is read by the old build and rewritten: the old build keeps
   every id >= 1 (its `isLevelId`), drops the `keepFrom` marker on write, so the
   new build then sees an unmarked save and moves Act Three stars at 21 to 25
   onto the Keep at 31 to 35 (keeping the better of two). Act Three stars
   are lost and the Keep's stars can rise. Proved by running
   `src/sim/keepStars.verifier.test.ts`, test "a new save, rewritten by the old build...", written with `it.fails` so the suite stays green while this behaviour exists.
   This follows from the scope's own choice of a marker rather than a version bump, so it is inherent. It only matters if a tester switches back and forth between builds after playing 21 or later. Suggest a line in the tester notes, not a code change.
2. **Minor, `src/sim/actThreeLevels.ts` level 21, `docs/review/m68/README.md:98`.** The accepted gold band (minus 7% to plus 10%) has a hole inside it: start gold 173 fails L6 (the m68 README says so). Not reopened; noted.
3. **Minor, `scripts/simulate.ts` output.** The act's step over Act Two is 1.50 against a limit of exactly 1.5, so there is no margin; any later tuning of 21 to 30 can flip it. Test `src/sim/actThree.test.ts` "is harder..." pins Act Two at 13.8 and uses `>=`.
4. **Note, process.** I ran `pkill -f vitest` once to clear my own leftover run. That pattern is machine-wide and could have stopped another agent's vitest. If another run died around 06:15 on 2026-12-07, that was me.

## Scope, row by row (read from the diff and tests unless marked run)

- Row 66, campaign frame: four acts and title paging met (`TitleScene.ts`, `campaignMap.ts` `CAMPAIGN_ACTS`, `actLevels`); Keep renumbered 31 to 35 met (`keepLevels.ts` `KEEP_FIRST_LEVEL`, `checkKeep.ts`); save migration met with finding 1; tips met (`seenTips.ts`, `names.ts`); levels 21 to 25 met (map, feats, ideas pinned in `actThree.test.ts` "holds each level to the idea"; gate per level run and passing); `checkCampaign` over 21 to 30 run and passing; Act Three harder than Act Two met (step 1.50); W8 tests unchanged and green (below); migration tests exist (`keepStars.test.ts`, `game/campaignProgress.test.ts`); `npm run sim` run, exit 0. Browser run with the switch off: not run by me.
- Row 67, the Pass in rules and Classic: map in `src/sim/map.ts` matches the scope's waypoints, tarn (416,192,224x288), crags fenced out of `buildSites`, `highSites` along row 1; tests `src/sim/pass.test.ts`, `src/game/pass.test.ts`; Classic stills in `docs/review/m67/` at three layouts (not viewed by me). Pass is not in `MAP_IDS` so not in Free play (`isMapId` unchanged). Painted falls back to Classic for the Pass (`TitleScene.startGame`), as the scope allows until milestone 69.
- Row 68, levels 26 to 30: met. Names, feats (maxTowers 4, noLeaks, noSpecials, noLeaks, noSpecials), Curfew on 28, Grumblefoot at wave 5 and Grumblemaw at the end of 30 pinned in `actThree.test.ts`; roads test `src/sim/passRoads.test.ts`.
- Campaign shape: new levels in their own list (`ACT_THREE_LEVELS`, not in `LEVELS`) met; Pass campaign only met; Act Four = Keep behind the switch met.
- Levels 21 to 25 list: met. Third-star feats match the scope (noLeaks, noSpecials, noLeaks, maxTowers 5, noSpecials).
- The Mountain Pass list: met. Where the implementer says it moved a waypoint or rectangle: not checked beyond the scope's coordinates matching the code.

## W8 and levels 1 to 20 (rule W8)

- `git diff 11d35ef 5b4daf5` shows no change to `src/sim/levels.ts`, `bots*`, or `featherParity.test.ts` (the golden hash test for levels 1 to 20). All pass in the full run.
- Test files that changed: `checkKeep-verifier.test.ts`, `siegeRules-verifier.test.ts`, `names-verifier.test.ts`, `town-verifier.test.ts`, `keep/names.test.ts`, `siege-verifier.test.ts` change only Keep numbering (21-25 to 31-35) or add Act Three ids; I read the diffs.
- Shared sim code touched: `game.ts` (`levelMap(level)` instead of `resolveMap(level?.map ?? options.map, level?.keepRoads)`: same result for levels 1 to 20 and for Free play), `checkLevel.ts` (`validLevel` adds `namedRoadsExist`, true when no group names a road; L8 scoped to the first 20 stops, same result for the 20-level list, covered by a new test), `map.ts` (additions only), `campaignProgress.ts` (a save with only levels 1 to 20 serializes byte for byte as before, tested). I found no change that could alter outcomes for levels 1 to 20; this is a reading conclusion backed by the unchanged golden test passing.

## Save migration (read plus test)

Run once or twice: idempotent (my test "running the move twice"). Marker corrupt, null or an array: treated as no marker, so stars move (passes). Missing stars table: returns `{}`. Both old Keep and new Act Three stars in one unmarked save: collapses to the better one at 31 to 35 (this is finding 1). Version stays 2; unknown versions are still refused (`keepStars.test.ts`). `ownerStars` gets the same marker (`game/campaignProgress.ts`). Existing tests cover the main paths well.

## The `?act3=1` switch off

`campaignLevels(false)` returns `LEVELS`; `campaignOpen` keeps its old branch when the switch is off; the title uses `lastAct = 2` and a single act button when off (`TitleScene.ts` around the `lastAct` line). Existing and updated specs (`e2e/act-three-frame.spec.ts`, `owner-link.spec.ts`) target this, not run by me. Conclusion by reading.

## Level 29 goat track

Small: `validLevel` gained `namedRoadsExist` (7 lines) and accepts `pass`; `levelMap` opens `PASS_GOAT_TRACK` only when a group names a road. Tested in `passRoads.test.ts` (rejects an unknown road with L7, accepts `goat`, lines up road distances, takes no build site) and `actThree.test.ts` (wolves by the goat track cost at least 3 lives against the coil route).

## Rulings confirmed in code

- L8 applied to levels 1 to 20 only: `GATE_LIMITS.meanLivesDropStops: 20` and `scoped = checked.slice(0, 20)` in `checkLevel.ts`; test "L8 covers the first twenty stops only".
- Level 21 band: start gold 178, `hpScale: 1.236`; its documented band is minus 7% to plus 10% (m68 README, ruling 2). I read the code against that text; I did not rerun the 20-point gold sweep.

## Not checked

- No browser tests (the full Playwright run is scheduled separately; I ran no spec).
- I did not view any still or screenshot in `docs/review/`.
- I did not diff `npm run sim` output for levels 1 to 20 against `11d35ef`; I relied on the golden hash test.
- I did not re-run the per-level sensitivity tables or the m68 start-gold sweep.
- No play of levels 21 to 30 by a person; all difficulty numbers are bots'.
- Painted and 3D looks on the Pass; `check:size` only covers bytes.
- Words (names, notices) were not judged; they are drafts.
