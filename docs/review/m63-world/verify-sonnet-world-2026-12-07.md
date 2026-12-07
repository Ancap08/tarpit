# Verification of milestones 62 and 63 (world half), by Claude Sonnet

Checked at 842f73a against base 7dc3d57, in worktree `tarpit-m63-verify`.

**Verdict: ready with minor issues.**

## Proved by running

| Check | Result |
| --- | --- |
| `npm run lint` | exit 0 |
| `npm run typecheck` | exit 0 |
| `npm test` | 166 files, 3468 tests, all passed |
| `npm run build` | ok, 326 modules |
| `npm run check:size` | 3D look 5,454,413 B (5.20 MB) of 10 MB; dist without the 3D look 17,895,549 B (17.07 MB) of 20 MB; Old Keep art 8,074,772 of 10,000,000 |
| `npm run check:assets` | 468 rows, every file listed with an allowed license |
| `npm run sim` | exit 0, 139 "ok" lines, no failure |
| Sim against base | `npm run sim` at 7dc3d57 (own scratch worktree, not a switch of this one) and at 842f73a: outputs identical (empty diff, 479 lines each) |
| `git diff 7dc3d57 842f73a -- package.json package-lock.json` | empty: no new dependency |
| `git diff --stat 7dc3d57 842f73a -- src/sim` | empty: sim untouched |
| `PW_PORT=4175 npx playwright test e2e/look3d-world.spec.ts e2e/look3d-boards.spec.ts e2e/look3d-town.spec.ts --workers=1` | 19 passed |

## Scope: milestone 62

| Item | Verdict | Evidence |
| --- | --- | --- |
| Riverbend and Switchback as 3D boards, kits, town | Met | `boards/riverbend.ts`, `boards/switchback.ts`; kits `assets/art-3d/*-kit.glb` made by `scripts/art/m62_*_kit.py`; manifest rows MIT "Tarpit agents" in `assets/MANIFEST.md` |
| River moves and takes the light | Met by reading and test, not seen moving | `water.ts`; look3d-boards spec passed; a still cannot show motion (README says so) |
| Landscape and portrait camera that pass the camera test | Met | `lens.test.ts`; unit tests passed |
| Playable by `?look=3d&board=...` | Met | `boards.test.ts:235-242`, look3d-boards spec |
| Nothing buildable drawn as water or road | Met | `boards.test.ts:161`, `:166` |
| Nothing hides a build cell or the road, both layouts | Met, with a ruling | `boards.test.ts:198`, `:210`, and a "can fail" test at `:223`. The exit cottage is exempt (fades while placing), a coordinator ruling recorded in DECISIONS.md |
| Two boards at most 2 MB of the 3D cap | Met | 1,053,853 B added by the two boards (m62 README); kits 0.51 + 0.48 MB in the build |
| Evidence: stills at three sizes, frame times, bytes | Met except the iPhone link readout | 18 stills in `docs/review/m62`; the iPhone reading is declared not done |
| `src/sim` untouched | Met | empty diff |

## Scope: milestone 63, world track

| Item | Verdict | Evidence |
| --- | --- | --- |
| 5. Camera B, nothing hides cell or road, taps reach cells | Met | `look3d/camera.ts:36-45`: y 623, z 964 to 74 gives atan(623/890) = 35 degrees, lens 36; lens, boards and e2e tests passed |
| Camera: Kyle picks from pictures | Met | `docs/review/m63-camera` (all three boards, present, A, B, C) |
| 2. Lighting: lower warmer sun, contact shadows, rim light, readable night | Met by reading, stills and the browser spec (night spec passed) | `world.ts`, `contact.ts`, `sky.ts`; `lighting-night-sheet.jpg` looks as the README claims |
| 3. Ground: worn edges, tufts, colour variation | Met | `ground.ts`, `tufts.ts`; `ground-sheet.jpg`; world spec passed |
| 4. Motion in the world: sway, smoke | Met by reading and test; motion not seen | `sway.ts`, `smoke.ts`; reduced motion handled per README |
| 6. Bloom and grade, full setting only, behind a switch, iPhone decides | Met | `grade.ts` uses only three's own examples (EffectComposer, UnrealBloomPass, OutputPass); `?grade=0`; `world.test.ts:30-39` holds the step-down order (grade first, then light) |
| Town (cast half, shown in `m63-town`) | Partly, see finding 3 | `town.test.ts`; town spec passed |
| Not in the milestone: zoom, kill-cams | Held | none found |
| Limits: no new dependency, `src/sim` untouched, 3D under 10 MB | Met | see table above |

## Findings

1. **Should fix (record).** DECISIONS.md has no entry for Kyle's camera B pick or for keeping bloom and the grade. `git diff 7dc3d57 842f73a -- DECISIONS.md` is empty. The only record is the README of `docs/review/m63-world` ("Kyle's pick", "kept it") and DEVLOG.md. CLAUDE.md says design decisions go in DECISIONS.md. I take the instruction's statement that Kyle chose B as given; I could not check it against Kyle.
2. **Note (the pick costs playable space).** `docs/review/m63-camera/README.md` itself says B shows less board (34.6% of the screen at 1280 x 800, against 43.5% for the old angle and 51.0% for C) and that the brief's aim ("less unplayable forest") runs the other way. `camera-b-sheet.jpg` bears this out: a third or more of each landscape picture is wood. Kyle chose B knowing this, so it is a choice, not a defect. Portrait is unchanged.
3. **Minor (evidence).** `docs/review/m63-town/town-{day,night}-{1280x800,844x390}-untouched-scuffed-battered-taken-won.png` show only three of the five states: the fourth and fifth panels are the page's cream band (checked: day 1280 x 800, day 844 x 390). The "taken" (banner) and "won" (cheer) states are visible only in the 390 x 844 sheets (night checked) and are covered by `e2e/look3d-town.spec.ts` (passed). The README's weak point on the result panel hiding the east end in landscape is consistent with this.
4. **Minor (m62 README is stale).** `docs/review/m62` stills were made at the old 45-degree camera; its README says the 3D folder is 2,588,858 B, now 5,454,413 B. This is a dated record, not an error, but a reader of m62 will not see camera B or the lighting. Night on the two new boards was "not captured" in m62; m63-world's night sheet covers it.
5. **Note (frame time, not mine to close).** iPhone numbers are Kyle's reading, quoted in the README: median 16 to 17 ms, 95th about 23 to 24 ms with jumps toward 30, limit 33 ms. This is within the target but with little room, and the README says so. The Mac frame table has two rows marked as disturbed by another job (Riverbend 844 x 390 light, 88.4 and 69.0 ms at the 95th), so they say nothing about the board. The software-renderer figures in `frames.json` are declared unusable. I did not measure frame time.
6. **Note (cottage and bridge).** Riverbend's bridge was made 6% smaller (README) to clear cells at camera B. This is a visible art change to the kit; it is held by the test at `boards.test.ts:198`.

## Art and licensing

All new `.glb` files in the diff (`assets/art-3d/*`) have a script under `scripts/art/m62_*` or `m63_*` and a manifest row ("Tarpit agents", MIT); `check:assets` passes. No downloaded asset found in the diff; the post-processing comes from `three` already in `package.json`. Bloom and grade use no new package.

## Not checked

- Anything on an iPhone, Safari or Firefox; GPU memory; frame times (all taken from the READMEs).
- The full browser suite (only three spec files, 19 tests). The rest of the `look3d-*` specs, the cast area and layout A are for the other verifiers.
- Water, sway and smoke in motion (stills only).
- That Kyle in fact chose camera B and kept bloom (stated in the instruction; recorded only in READMEs).
- The m63-cast, `m63-archer` and `m63-musketeer` review folders.
- Whether every kit rebuilds byte-identical in Blender (Blender not run).
