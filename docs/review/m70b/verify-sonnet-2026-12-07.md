# Verifier report: m63-world at b82b8e5 (commits since 7929074)

Verifier: Sonnet 5.5, worktree tarpit-m70b-verify (branch m70b-verify, from b82b8e5). Game code not edited.

## Verdict: ready with minor issues

No defect that blocks. Two weak spots in test coverage and two cosmetic nits (below).

## Checks and results

| Check | Result | Evidence |
|---|---|---|
| lint, typecheck | pass | `npm run lint` and `npm run typecheck` exit 0 |
| unit tests | pass | `npm test`: 181 files, 3864 tests passed |
| build, size, assets | pass | `npm run build` OK; `check:size` exit 0; `check:assets` 469 rows OK |
| `git diff 7929074 b82b8e5 -- src/sim` | empty | 0 lines |
| Targeted e2e (look3d project, 2 workers asked, config pins look3d to 1) | pass | look3d-pass, -floating, -parity, -specials, -blockers: 51 passed, 0 failed (23.6 min) |
| Barricade/Guards phone specs | pass | barricade-phone, guards-phone: 4 passed |
| Crest 51 / steps 34, 17; no cell hidden | pass | `pass.ts` rise `{height 51, ends [17, 34]}`; lens.test.ts and boards.test.ts (in the 3864) and look3d-floating "pass: taps build on each kind of cell" (3 phones) all pass, including `hiddenCells: 0` |
| Longbow-on-crest parity | pass | look3d-parity spec passed |
| `Layout3d.onMap` | pass | see below |
| Slab lip and rubble | pass | see below |
| Gauge rule | pass | see below |
| `stepped:` readout | pass | see below |
| Barricade | pass | see below |
| Guards | pass | see below |
| Merge b82b8e5 | pass | `git merge-tree` of the two parents gives a tree identical to b82b8e5: no conflicts, nothing lost from either side |

### onMap (camera.ts:166)
Own verifier spec `e2e/look3d-onmap-verifier.spec.ts` (6 tests, all pass): on 3 phone pages (844x390, 782x360, 844x300) x Pass and Meadow, every canvas pixel was sampled.
- 844x300 Pass: 4177 px above the map box are "on map", all on a slab (0 with no slab); every one has a cell.
- Other pages and Meadow: 0 px above the box count as on map (unchanged).
- No control rect from `uiRects()` has a single pixel counted as on map above the box, and none has a cell, on any page.
So a control cannot land on the board, and a tap above the box off any slab is still null.
Caveat: only the controls visible at rest were checked (not an open tower panel, held reward, or build-confirm). The crest sits at x about 500 to 960 canvas px, clear of the corner plates.

### Slabs (slabs.ts)
lens.test.ts holds every side-face vertex: y at most slab height plus LIP only within 5 px of the south edge; z at most south + FOOT (10); x inside the crest. Road edge is 76 (road y 96, half-width 20); crag bottom 64 + FOOT 10 = 74, so rubble stays 2 px off the road. Taps use the analytic slab test, not the mesh, so the lip changes nothing for taps or towers. Pictures `pass-crest51-*-v2.jpg` read as grey strata stone; closeup shows the lip and no stockade look.

### Gauge (gauge.ts)
Temporarily set `SLOW_AT_ALL = 2` in my worktree: 5 tests fail (4 in gauge.test.ts: the three burst tests and "one frame in ten", plus world.test.ts "Special-sized burst"). Reverted (`git status` clean). Sustained slowness: world.test.ts "sustained jank steps full to full without the grade, then to light" passes, and the existing browser test "floating: a slow device loses bloom and the grade before the full setting" passed (`full graded`, `full`, `light`).
Logic read: median rule 2 in a row; any-slow rule 3 in a row (p95-slow then median-slow now needs a third slow window).

### `stepped:` readout
No test covers it. My verifier `e2e/look3d-stepped-verifier.spec.ts` (CPU throttle 6x, ?perf=1): no `stepped:` line before; after, two lines appear, `stepped: grade off at 12 s: median 224.3 95th 566.7, 0 enemies 0 towers 0 shots` then `stepped: light at 20 s: ...`; format matches the documented one.

### Barricade
GLB node `Barricade`: x -0.75..0.75 (1.5 units x 32 = 48 px span), y 0.8 (x 32 x 2.5 = 64 px), z depth 0.53 (about 42.6 px). Span unchanged from before, so the reach into a build cell is as before (8 px where the road is cell-centred; the unit test checks `(48-32)/2 <= 8`). Cracks: `barrierCracks` boundaries 0.75/0.5/0.25, unit test and e2e (`cracks [0,1,2,3]`). Chips: `BARRIER_CHIPS.every` 15 ticks at 60 ticks/s = 0.25 s, code gates on `tick - chipAt >= 15`; buffer of 2 bursts covers the 22-tick flight. In-play and cracks pictures read clearly.

### Guards
Sim ids come in blocks of 4 (`nextGuardId++` per guard, ordered slot 0 = placed point, slot i = distance - 12 i). Slot 3 (nearest the spawn, where enemies arrive) gets `along = 0`, i.e. keeps the sim's place; each earlier slot is 11 px further toward the town. Squad bar: one bar, four 12 px segments; its position uses all four slots from any live man (min y of the four feet), so it does not move when a man falls. Unit test places squads every 6 px on all roads of all 3 maps: footprints on the road.

## Findings (ranked)

1. Low, test gap: nothing tests the `stepped:` readout (src/game/look3d/view.ts:1383, 1398). My verifier spec does; keep or port it.
2. Low, test gap: the chip rate limit (`BARRIER_CHIPS.every`) is never tested; the e2e only checks chips > 0 and the unit test only checks `chipPlace`. The 64 in `chipPlace` test is a literal, not the real `top` measured from the model. The barricade height test uses constants (0.8 units), not the GLB.
3. Cosmetic, orphan comment at src/game/GameScene.ts:470: "Where the 3D look stands a guard ..." now sits above nothing (the const was moved into the class at about line 544).
4. Cosmetic, wrong comment at src/game/draw/guards.ts (drawSquadBar): "slot j stands GUARD_SPACING px further up the road than slot j - 1"; the code (correct) puts slot j further back toward the spawn.
5. Observation, not a defect: in `in-play-day-844x390.jpg` the four guards still overlap heavily as a bunch (spacing 11 px extra along the road); the squad bar is clear. The README's "weak point (eased)" is accurate, not solved.
6. Info: the merge had no textual conflicts, so "conflict resolution" amounted to a clean auto-merge; the GameScene `guardSpot3d` move to a class member is a semantic fix-up and is fine.

## Not checked
iPhone/Safari behaviour and real GPU frame times; the full e2e suite (as instructed); open tower panel, held reward and build-confirm overlap with a crest slab above the box on 844x300; other-board looks beyond Meadow in the onMap spec; night/light variants of the pictures (viewed only crest day 844x390 and 1280x800, closeup, in-play-day, barricade-cracks-day, guards-on-the-road-switchback); the wave/after-hit Barricade stills in motion; the sim determinism beyond the empty diff.

## Files added by the verifier
- e2e/look3d-onmap-verifier.spec.ts
- e2e/look3d-stepped-verifier.spec.ts
- this report
