# Verification of citadel step C1 (commit 370f2b3)

Verifier: Claude Sonnet 5.5. Review only; nothing in `src/` or `e2e/` was changed (temporary mutations and two temporary specs were reverted or deleted; `git status` clean apart from this report and `verify/`).

## Verdict

C1 holds: no must-fix. The rules for levels 1-30, 32-35 and Free play are bit-identical to origin/main, the citadel's numbers match the approved layout, the checks pass. Two should-fix layout faults in the new interface and several notes.

## Findings

### Must-fix
None.

### Should-fix
1. **The Repair button covers part of high-ground cell (14,12) in setup, new interface, every landscape size** (desktop 960x580, 1280x800, phone sideways 844x390, tablet 1024x768; 24 of 30 new-interface combinations in my matrix). Found by comparing `uiRects().repair` with each cell's page rectangle. At 960x580 the button's right edge is at page x 466 and the cell spans about 449-481, so a corner of about 17 x 7 px is under the button. The cell centre is outside the button and taps still built there, so this is cosmetic. Cause: `src/game/ui/gateHud.ts:~40-47` (`covers`) tests only the road's end, never the cells. Picture: `verify/classic-new-desktop-built.jpg`. Hidden during the wave (Repair shows in setup only).
2. **Upright phone, new interface: the Repair button sits 7.6 px above the road's end** (end at page (327, 206), button bottom at y 198, road half-width about 16 px on screen), so the end of the road is partly under the button during setup. All six upright new-interface combinations flag it (my check was road end within 20 px). Picture: `verify/classic-new-phone-upright-built.jpg`. Same cause as 1: the relocation is done for landscape only (`covers` requires `!portrait`).

### Notes
3. `e2e/siege-verifier-cases.ts:221` still holds the "The gate holds walkers..." check for `keepId(1)`; it is now dead code because the loop uses `OLD_KEEP_LEVELS`. Nothing tests that text in play on the citadel (the card still shows it: `act-three-frame.spec.ts:288`). The citadel in Classic has no in-game rule banner, so the in-game hint for level 31 is gone. Also the header comment of that file still says `?keep=31 to ?keep=35`.
4. Stale pointers to `?keep=31`: `docs/DESIGN.md:2913` ("`?keep=31` through `?keep=35`"), `e2e/rent-overdue.ts:11` (skipped), `scripts/art/m59-review.ts:26` (`level >= 21`, already stale from the 21-25 renumbering). Nothing in the game opens on `?keep=31` any more (measured: `?keep=31`, with `act3=1`, with `owner=1&act3=1`: title screen, no game, no keep). `?keep=32` still opens the Old Keep as on main.
5. The Rent Overdue paint code (`oldKeep.ts` `rentOverdue`, `roadBanners.ts`, `sharp.ts` keyed on `KEEP_FIRST_LEVEL`) and its art are now unreachable and untested; the e2e art checks are skipped with a reason (`rent-overdue.ts`, `rent-keep-composition.ts`). Justified: the page they open no longer exists. Dead art still ships in the bundle (check:size 17.10 of 20 MB; 3D look 6.48 of 10 MB).
6. The citadel cells, road points and flags are not written in `docs/DESIGN.md` (only the 284 yard, road length and gate position are). `designSpec.test.ts` cannot guard them; `citadel.test.ts` does.
7. The `MISSES` comment in `checkKeep-verifier.test.ts` cites "DEVLOG.md, 2026-12-08"; the entry is dated 2026-12-09. The "about 5,000 settings tried" claim is not checkable from the repo.
8. Level 31 on the citadel: the Good bot loses the gate in wave 2 (gate low 0, 2 stars, no Unbroken third star), so the third star is not reachable by the bot. This is the declared C2 retune; level 31 is hidden.
9. The crash fix: on main the crash cannot be reproduced (main plays level 31 on the Old Keep with the siege plate). It reproduces here when both `gateHud.ts` `siege || clean` and `hud.ts` `siegeScreens || !!citadelExit` are reverted; `e2e/citadel.spec.ts` "default look" test then times out and fails. Reverting only the gateHud half survives (the hud half already creates the bar), so the two halves are redundant with each other; harmless.
10. Four `m55c-visual-fixes.spec.ts` "boss entrance" tests failed in the big parallel run (not touched by the diff) and pass alone on both main and this commit (4/4 each): load flakiness, not a regression.

## 1. Levels 1-30, 32-35, Free play unchanged

Script `cmp.mjs` (kept in the scratchpad) loads the sim with Vite on each tree, runs `runBot` with six bots (good, person, beginner, goodFeat, personFeat, feathers) on every level except 31 and on the 9 Free play map/difficulty pairs, and hashes the full final state JSON and the full action log. 259 lines (34 levels x 6 + 9 x 6 + header). `diff old.txt new.txt`: identical, including phase, wave, lives, gold, tick. `npm run sim` exits 0 (its own SHA-256 gate and all targets ok, no MISS lines). `src/sim/campaignProgress.ts` and `src/game/campaignProgress.ts` are untouched by the diff.

## 2. isSiegeLevel

Replaced checks (all correct): `sim/bots.ts` x3 (siegeGate, unbroken repair, siege stats), `sim/game.ts` (moveEnemies siege flag), `sim/checkLevel.ts` x2 (validLevel, checkLevel siege and the F2 check), `hud.ts` preview move, `campaignScreens.ts` rule list, `printCard.ts` card layout, `GameScene.ts` ground/gate marker. `isSiegeLevel` is "has a gate"; a game carries its gate, so the exhibition counts. Checks that still test the `keep` map and rightly mean Old Keep art: `GameScene` siegeScreens, rentOverdue, `clean`; `hud.ts:805` tag; `fx/moments.ts:158`; `keep/switch.ts`; `look3d/index.ts:83`; thumbnails; TitleScene start path. I found no place that should mean "has a gate" and still tests `keep`, nor the reverse. Levels 32-35 on the Old Keep: all siege, keep, Rent Overdue (levels 32-35), paper-page and owner specs pass (see 8).

## 3. The citadel map

Independent recomputation (`reach.py`, own geometry, ranges read from `TOWER_DEFS`/`TOWER_PATHS`): road 1,608.84 px, gate at 1,324.84 px = (451.64, 103.81), yard 284. Path points and the ten cells equal `citadel_plan.py` (branch citadel-stills) with only the first point moved from x 1000 to the east edge 960. High (12,6), (17,1), (29,6), (14,12); ground (20,11), (19,8), (24,8), (28,14), (13,5), (16,2). Cell-centre distances to the road centreline are 40 px or more (road half-width 20); nearest is (28,14) at 40. All road points lie within 0-960 x 0-480. Gate distances: (12,6) 116.3, (17,1) 121.9, (13,5) 74.8, (16,2) 80.0 px: all four match. Reach table (base/upgraded/third path, high x1.1): (12,6) musketeer, longbow, mortar; third adds tarpit, firepot. (17,1) base longbow, mortar; upgraded and third add musketeer (third adds tarpit, firepot). (13,5) and (16,2) all six towers. The other six cells reach nothing (296 to 585 px away). Identical to the implementer's table (cannon at (12,6): 105 x 1.1 = 115.5 < 116.3, so no). Walking test (no towers): goblin and troll walk 1,608 px, grind the gate to 0, it falls, they exit, 1 life lost. Harpy flies past, gate stays 9,580, 1 life lost.

## 4. Saves

Stars are keyed by level id and the progress code is unchanged. Browser tests on this build: a main-format save (levels 1-30, 31 = 3 stars, 32 = 2, `keepFrom: 31`) loads with 31 = 3, 32 = 2 and 32 entries; a level-12 mid-campaign save loads with 12 entries; no console errors. The game stores no in-progress level state (only the in-memory restart `resume`); I rotated the phone mid-wave on level 31 (844x390 to 390x844): tick, wave 1, map `citadel`, 12 enemies and gate HP all kept, no errors.

## 5. Browser matrix (my temporary spec, deleted)

Level 31, 3D default / Painted / Classic x new / old interface x desktop 960x580, 1280x800 (mouse), phone sideways 844x390, phone upright 390x844, tablet 1024x768 (touch, two taps per cell) x win and lose = 60 tests. In every one: map `citadel`, a tower built by tap on all 10 cells, a wave starts, the gate plate shows, no cell covered by the plate, no road point covered by the plate or Repair, win and lose result screens appear, no console or page errors. The only misses are findings 1 and 2 (new interface only; all 30 old-interface tests are clean). Screenshots in `docs/review/citadel-c1/verify/` (6 files, 219 KB).

## 6. Hidden as on main

Public campaign map has no Act Four without the switch (`act-three-open`, `act-four-off`, `owner-link` pass). `?keep=31` opens the title (finding 4). Level 31 remains behind `act3=1`/owner as before; nothing in the diff touches the gate on that switch.

## 7. Tests changed or skipped

- Rent Overdue art checks skipped (`rent-overdue.ts`, `rent-keep-composition.ts`): justified, the keep for level 31 is unreachable (finding 5).
- Removed text check for level 31: see finding 3 (dead code). Coverage on the citadel is lost, not replaced.
- Other edits (`keepId(2)`, `KEEP_IDS.slice(1)`, `OLD_KEEP_LEVELS`, `sharp-roster` skip of citadel, `act-three*` retargets to `'citadel'`, `names.test.ts`): each follows from `?keep=31` closing or the new map id; justified.
- `MISSES = ['W1','W2','W3','W5','W7','W9']` and row `[31, 2, 18, 0, 2, 16, 0]`: `npm run sim:keep` prints MISS for exactly W1, W2, W3, W5, W7, W9 and `31 good 2 stars/18 lives/gate 0, person 2/16, beginner 0`. Exact, no more, no less (main: W2, W3, W9).
- Mutations (each reverted with `git checkout`): cell (20,11) moved onto the road (row 13): killed (`citadel.test.ts` ten-cells test). Yard 284 to 275 (9 px shorter): killed (2 tests: gate position, reach table). Level 32 given `map: 'citadel'`: killed (board test). High flag (14,12) dropped: killed. `isSiegeLevel` false for the citadel: killed (siege check test). Gate-plate crash revert: killed by the e2e default-look test (finding 9). Survivors: none. All kills were checked only against the named unit file (`citadel.test.ts`) or the citadel e2e spec, not the whole suite.

## 8. Reruns at 370f2b3

- `npm run lint`: clean. `npm run check:assets`: 469 rows ok. `npm run typecheck`: clean.
- `npm test`: 184 files, 3,894 tests passed.
- `npm run build` ok; `npm run check:size`: dist 17.10 MB of 20 MB without the 3D look, 3D look 6.48 of 10 MB.
- `npm run sim`: exit 0.
- e2e (`PW_PORT=4180`, `--retries=0`, specs matching siege|keep|rent|act-three|act-four|owner|sharp|citadel|paper|m55c|test-hooks, projects chromium, phone, tablet): 639 passed, 73 skipped, 4 failed (finding 10; the 4 pass alone on both main and this commit).
- `PW_GPU=1 npx playwright test --project=look3d --retries=0`: 169 passed.

## Not checked

CI (Linux, no GPU) behaviour; the iPhone; other e2e specs outside the filter above (for example the other look3d-free specs of chromium/phone/tablet); the Painted siege screens of levels 32-35 visually (tests only); the `scripts/art` tools; whether 5,000 balance settings were really tried; the 3D look of the citadel (not built until C3); Classic drawing quality beyond the six screenshots; nightly-only specs.
