# Milestone 70 verification: the Mountain Pass in the 3D look

Verifier: Claude Sonnet (a different model from the implementers). Worktree
`tarpit-m63-verify`, branch `m70-verify`, at 0c09002; reviewed
`4e7be3e..0c09002` (fd93856, dcdfb83, 673a250, 0c09002). Nothing was fixed.

**Verdict: ready with minor issues.** One scope-row gap (no iPhone frame times).

## Proved by running

- `npm run lint`: clean. `npm run typecheck`: clean.
- `npm test`: 174 files, 3,802 tests, all passed.
- `npm run build`: ok. `npm run check:size`: 3D look 6.45 MB of 10 MB; dist without the 3D look 17.08 MB of 20 MB; Old Keep art 8.07 MB of 10 MB; `pass-kit` 1.23 MB in the build (1,285,680 bytes source). `npm run check:assets`: 469 rows, all listed.
- `git diff 4e7be3e 0c09002 -- src/sim package.json package-lock.json`: empty.
- `npm run sim` at 0c09002 against a scratch worktree at 4e7be3e: identical (diff clean, 493 lines).
- Playwright, single files, one worker, port 4175:
  - look3d-pass: 3 passed (goat-track Wolves landscape and portrait; painted track pixels).
  - look3d-parity + look3d-boards + look3d-boards-phone: 35 passed together (14.7 min). Parity hashes on the Pass: spike 6,959 ticks, 80 kills; six-tower 9,518 ticks, 240 kills.
- Blender 4.5.11 was installed and quick (about 2 s): `m70_pass_kit.py --out <scratch>` gives a file with the same SHA-1 as `assets/art-3d/pass-kit.glb` (45ebc43a...). Rebuild is byte-identical. Scratch output removed.

## Concluded by reading

1. **Camera and sight tests exist and are broad (note).** `src/game/look3d/lens.test.ts` builds the Pass in every layout (six layouts, each landscape camera candidate, full-bleed, whole page, three floating phones; `passCases`). For each: a tap at every build cell centre returns that cell, including the 11 high cells, and matches the drawing camera within 0.01 px; no buildable cell lies behind a slab's middle; a tap on a slab face returns the high cell above it, and a tap just below the foot returns the ground cell. `boards.test.ts` runs `cellsBehindSlabs` per board with `BEHIND_THE_SLABS = {}`, so the Pass needs no cell to step aside. A negative test shows the slab test can fail. Browser: `look3d-boards-phone` "pass on its side" taps each kind of cell, crest steps included (`PASS_TAPS`, e2e/look3d.ts:20).
2. **Crest heights match the coordinator rule.** `pass.ts:630`: `rise: { height: 34, ends: [11, 22], crag: true }`; lens.test.ts pins slabs 11, 22, 34 (x7), 22, 11.
3. **The raised crest is drawing only.** The sim diff is empty, and `highSites` / the 1.1 range rule live in `src/sim`. In `rise.ts`, `camera.ts`, `view.ts`, `fx.ts` and `machines.ts` the height only changes where things are placed and drawn (tower position, ring and mark y, shot origin y, tap-to-cell). Range rings take their radius from the sim's value; only their y moves. Enemy health bars come from the view's own projection (`barAnchor`), and enemies do not walk on high cells. Parity (item 4) shows the same state and event hash with a Longbow on high cell (15,1), which is in `BOARD_CELLS.pass`.
4. **Parity change (0c09002) is sound.** Only the opening level and the "fired" list changed. `ticks`, `state` and `hash` assertions are unchanged and still compare Classic with 3D. Before, Classic opened `CAST_LEVEL` and 3D opened `castLevel(board)`; after 0c09002, `castLevel('pass')` sends the second file by the goat track, and the old Classic input would have differed from 3D on the Pass. Now both run the same level object. The exclusion of the Cannon from the "fired" list is applied to Classic's list only, and any 3D difference would still show in the state and hash equality. Cost: the Cannon's 3D machine and shots are not exercised by the parity test on the Pass (the `drawn` check still expects 4 machines). It is a coverage limit, not a hiding risk.
5. **Assets.** MANIFEST row present (MIT, "Tarpit agents", source script `scripts/art/m70_pass_kit.py`). The script imports only the project's own `m60_meadow_kit`, `m62_switchback_kit` and `meadow` modules; no URLs or downloads seen. No `package.json` change.
6. **Goat track is painted on every Pass level.** `pass.ts:74` `goatLine` falls back to `PASS_GOAT_TRACK`'s road when a map has no `otherRoads`; boards.test.ts runs both "pass" and "pass with the goat track". The contrast spec samples the painted pixels (deltaE from turf min 11.8 on the track, 21.2 on the road).

## Stills (viewed)

- **Peaks, snow:** yes. Snow-capped faceted mountains fill the north; the 1280x800 still shows a pale sky and haze between summits.
- **Horizon:** weak on the 844x390 phone still: the peak wall runs to the top edge with no visible sky line. Fine at 1280x800.
- **Rock pillars:** the far rows are better than pillars, but at 844x390 the back rows are many near-identical tall cones of similar width. Kyle may still read them as "pillars". Taste call.
- **Visible climb to the crest:** yes. A stepped stone shelf with strata sides and snow-dusted top; `pass-crest-844x390` shows the 11/22/34 steps and a cell marker on top; the wave still shows a Cannon and Musketeer standing on it. It is small and reads as a platform more than a climb.
- **Greyer ground:** yes (grey scree, cold green turf). **Still tarn:** yes (dark, flat; one tile pattern is visible on the 1280 still). **Goat track:** visible from the west edge to the join, with pointed-stone gate pieces; reads as a narrower road.
- **Hidden cells:** none seen. Six build markers visible in the landscape stills; the portrait still shows the crest's cell on the white slab at right. **Broken-looking:** nothing serious. Snow flecks on the crest read as a bit noisy.
- **Night:** consistent blue grade, track and crest readable.

## Findings

1. **Should fix (scope gap): no iPhone frame times.** Row 70 evidence names "Mac and iPhone frame times". `docs/review/m70/frames.md:20` says "An iPhone is not measured here." The Mac M4 headless figures are good (Pass 5.9 ms median / 10.2 p95 on full; 2.9 / 4.4 on light; equal to or below Meadow). Kyle's earlier iPhone readings on the 3D look (16 to 17 ms median with bloom) predate this board; the Pass has about 20 % more draw calls than Meadow, so a device run is still needed.
2. **Minor: the level-29 test starts from wave 2, not wave 1** (`look3d-pass.spec.ts`, `GOAT_WAVES = waves.slice(1)`). Wave 1 of level 29 is 58 Goblins on the road only (`actThreeLevels.ts:151`), so no goat-track behaviour is skipped. What is proven: only Wolves appear on the goat road, 12 Wolves seen from 6 px to 366 px of the 384 px approach, 607 bars checked, in landscape and portrait. Not proven: level 29 played from its true wave 1, or the later waves' mixed Harpy and Troll traffic, in 3D. The run also uses the every-enemy review scenario, because no hook starts a campaign level in 3D (stated in the spec header).
3. **Minor: review stills show "Level 61" and "Next: Road 30 Collector"** in the HUD (the review scenario, not a campaign level). Cosmetic, but Kyle should know the stills are not a campaign level's own screen.
4. **Minor/coverage: Cannon not in the Pass parity "fired" list** (item 4 above). Add a Cannon-reaching scenario if 3D Cannon parity on the Pass matters.
5. **Note: size caps.** `check:size` reports dist without the 3D look at 17.08 MB; counting the 6.45 MB look folder the full dist is about 23.5 MB, over the "dist ≤20 MB" figure if that is read as everything. The check script and scope text apparently treat the 3D look as its own 10 MB budget; flag it only if the coordinator meant a single 20 MB total. The Pass kit is 1.23 MB, within its 1.5 MB allowance.
6. **Note: vitest and the whole browser suite.** I did not run the full Playwright suite (implementer: 2,586 passed, 0 failed). The Playwright run was 38 tests across the four named files (3 + 35), all passed.

## Not checked

- iPhone or any real-device frame times; any Safari/WebKit behaviour.
- The full Playwright suite; other spec files (floating, contrast) were not run individually.
- The Mac frame figures in frames.md were not re-measured (read only).
- Level 29 played in 3D from its true wave 1; levels 26 to 28 and 30 in 3D.
- Visual inspection of the Blender preview and the 2x/3x device crops; stills viewed at the delivered resolution only.
- Classic and Painted stills of the Pass (milestones 67 and 69).

Co-Authored-By: Claude Sonnet <noreply@anthropic.com>
