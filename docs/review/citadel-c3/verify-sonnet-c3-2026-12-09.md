# Citadel C2 and C3: independent verification (Sonnet 5.5)

Checkout: detached at f14c902 (commits 41fcde9, 61d2da1, 3473c3c, f14c902 over 370f2b3). Review only: nothing in src/ or e2e/ was changed (mutations reverted, temporary specs removed). Ports: PW_PORT=4180.

## Verdict

C2 (retune) and the gate-plate fix are verified. C3 (grey 3D level 31) is solid for ground height of figures and bars, taps, cameras, the gate and performance, with **one must-fix**: the Specials' ground effects (Keg ring, Tar Barrel pool, Fire Arrows burning ground) are drawn at height 0 and not on the raised road. One should-fix: no test covers `&cam=` isolation (a mutation survives).

## Findings

### Must-fix
1. **Special effects are not lifted onto the relief** (src/game/look3d/specials.ts:593, 544-545, 571, 608-633). The tar and fire zone group is placed at a fixed height of 1.15 and the Keg's ring and flash at about 0; none of them read `lift`. On level 31 the road is at 24 or 48 px over most of its length, so the effects are buried under the terrace or drawn down in the ravine. Evidence: `docs/review/citadel-c3/verify/sp-keg.png` (the Keg's ring sits in the moat, about 25 px below the bridge it was aimed at, at (590,222) height 48) and `sp-tarBarrel.png` (Tar Barrel at (700,320), height 24: no pool visible, only debris far from the point). The rules are right; this is drawing only. The criterion "figures, bars, shots and effects sit on the ground along the whole road" fails for these three Specials. Figures, bars, hit bursts, the barricade and the Guards looked right in the same pictures. The unit tests and the e2e do not look at Special effects on level 31.

### Should-fix
2. **`&cam=` isolation is untested** (src/game/look3d/index.ts:99, 112). Mutation: apply the upright citadel camera to the sideways layout. All vitest tests and all five tests in look3d-citadel.spec.ts still pass. By reading, the code is right (the choice only reaches `portrait`, and `portrait` only uses it when `relief` is set), but nothing protects it. Add a test that the sideways and desktop camera on level 31 is the same with `&cam=c`, `&cam=zzz` and no `cam`, and that other levels ignore it.

### Notes
3. Selecting a tower by tapping its drawn body fails on some raised cells in desktop and sideways (desktop: (12,6), (19,8), (24,8), (13,5); sideways: (12,6)). Same behaviour on the Meadow board (a tap 14 px above the ground selects 3 to 6 of 9 sample points, 22 px above none), so it is the existing rule that the tap is read on the ground, not a C3 regression. Taps on the cell top (the drawn spot at height +8) were right everywhere.
4. A tap on the face of a wall-foot platform or bastion selects that platform's own cell. In a scan of every third pixel in each view, 620 to 1,647 hits fell outside my approximate hull of a cell; all belonged to the four wall-foot cells (12,6), (13,5), (16,2), (17,1) and to their own blocks. No other cell was reported from outside its own hull.
5. Two ramp heights differ from my estimate by about 3 px ((560,344): 21.3 against 24; (880,276): 31.1 against 28). My figures were rough; flats are exact (0, 24, 48). Not a defect.
6. `e2e/citadel.ts:104` has a 300 ms `waitForTimeout`. It is only in the review-stills helper, which does nothing without `CITADEL_REVIEW`. Every real test sets a 240 s timeout and calls `finishDrawing`.
7. The shots' start (tower top) and end (enemy chest) heights, and the effects other than the Specials, were checked by reading (view.ts:927, 951, 1187; fx.ts:292, 416, 483-487), not measured in the browser.

## Evidence by item

**1. Rules.** `git diff 370f2b3 f14c902 -- src/sim` is only the retune. Bot hash comparison with origin/main: levels 1-30, 32-35 and Free play identical. `npm run sim:keep` misses exactly W2, W3, W7, W9; `MISSES` matches; level 31 row is `[31, 3, 20, 2397, 2, 17, 0]`. `npm run sim` exits 0 with 0 MISS lines.

**2. Plate and Repair.** Measured in the page: the plate and Repair cover no cell's centre square, no road end, no road sample on the road in setup (empty), setup (ten towers built) and mid-wave, in these views: desktop 960 and 1280, sideways 844x390 and 667x375, upright 390x844, 360x640, 430x932, tablet both ways; new and old interface. Classic: 18 configurations; 3D: 30 (upright under cams a, b, c). Zero overlaps, zero off-canvas, no console errors. Tower columns in 3D: none covered. Old Keep 32-35: `gate` and `repair` rects identical to origin/main in 72 configurations (9 sizes x 2 interfaces x 4 levels). Stale `?keep=31` pointers are gone (DESIGN.md, siege-verifier-cases.ts, m59-review.ts).

**3. 3D ground and taps.** Heights along the road match the relief module (see note 5). Taps (five views: desktop, sideways, upright a, b, c): the whole-view scan found no cell reported away from its own block (note 4); inside each cell's top the tap reached the right cell on all but one to two samples out of 250-600 (a 1 px edge); taps just outside the cells built nothing (4 to 9 points per view, 0 towers). Upgrade (cost 30) and sell (refund 70) through the real panel worked on a bastion and on the low cell (touch views). The gate stands, shakes, breaks and falls (look3d-citadel.spec.ts and mutation 3 below). Walkers stopping at the gate, flyers ignoring it and Repair costing 45 are the unchanged rules (hash comparison and the siege tests).

**4. Cameras.** At 390x844, 360x640 and 430x932 under a, b and c: every cell, the whole road up to the gate, the gate and the plate are on screen and clear of the header and the dock (all 144 sample points inside the playfield; 0 hidden by walls on the road before the gate; the yard behind the wall is hidden, as expected). Camera c shows the wall and gate best. Screenshots (nine, 1.0 MB for all with the two Special pictures) are in `docs/review/citadel-c3/verify/`.

**5. Unchanged.** 3D stills of Meadow, Riverbend, Switchback and Pass at 960x580 and 390x844 are byte-identical to origin/main (8 of 8). Classic and Painted level 31 and the hidden status of level 31 are covered by the e2e below (all green).

**6. Performance** (Mac GPU, upright camera c, 10 Longbows, 40 enemies). Frames 16.7 ms median and p95 both idle and in the heavy wave. CPU time to draw: 0.8 ms idle, 1.9 ms heavy. Draw calls 93 idle, 240 heavy; triangles 80k idle, 274k heavy (Meadow for comparison: 812k idle, 1.0M heavy). `cellAt` costs 0.012 ms per call. Code: `heightAtXY` and `under` allocate nothing (shared scratch object); the ray-march runs only per pointer event, not per enemy per frame. A phone was not measured.

**7. Mutations** (each reverted with `git checkout`):

| # | Mutation | Result |
|---|---|---|
| 1 | `T2 = 24` in relief.ts | killed: relief.test.ts (road walkable ground), and 5 of 5 tests in look3d-citadel.spec.ts |
| 2 | cell tap box shifted one column in `cellOfHit` | killed: 3 vitest tests, and the desktop e2e |
| 3 | gate never reaches the fallen stage | killed: 5 of 5 look3d-citadel e2e (vitest alone does not) |
| 4 | upright citadel camera applied sideways | **survived** (finding 2) |
| 5 | plate moved over cell (14,12) | killed: gatePlace.test.ts (6 "covers no cell" cases), and 5 of 5 e2e |

**8. Reruns, `--retries=0`.** lint, check:assets, typecheck: pass. `npm test`: 186 files, 3,941 tests, all pass. build and check:size pass (3D look 6.50 MB of 10; rest 17.11 MB of 20; Old Keep art 8.07 MB of 10). `npm run sim`: exit 0. e2e on chromium, phone and tablet (siege, keep, rent, act-three, act-four, owner, sharp, citadel, paper, m55c, test-hooks): 643 passed, 73 skipped, 0 failed. `npm run test:3d`: 174 passed, 1 skipped, 0 failed.

## Not checked
- Real phone or iPhone; frame times were measured on the Mac only.
- Shot start and end heights, and effects other than the Specials, in the browser (read only).
- Fire Arrows and Guards pictures were taken (not kept) and looked plausible; only the Keg and Tar Barrel pictures are kept as evidence.
- `&cam=` with bad values and on other levels by running (read only; finding 2).
- Full visual comparison of level 31 in 3D with Classic.

# Recheck at ecd7cec (Sonnet 5.5)

Checkout detached at ecd7cec (my report commit c9be65d is its parent); `citadel-c3-verify` now sits on it. Review only; temporary specs removed; PW_PORT=4180.

## Verdict

**Must-fix 1 is fixed. Should-fix 2 is fixed in `cameraOf` (one line of wiring is still untested).** Nothing new that must change. Four small notes. One label in the implementer's sheet is wrong.

## 1. The five Specials, level 31, desktop 960x580

Each Special cast at nine points (45 casts, a fresh page each, all `ok`): low road (700,424); first terrace (700,320, 24 px); top terrace (700,222, 48 px); two climbs (560,344 at 21 px and 880,276 at 31 px); the bridge middle (521,163); two points at the bridge's edge (532,150 and 510,176); the plateau inside the gate (384,68). I looked at every one, 14 ticks after the cast and (Tar Barrel, Fire Arrows, Keg) 75 ticks after.

- Keg: blast and ring sit on the road or deck at every point; on the bridge the ring stops at the deck. Nothing in the moat (the old picture `sp-keg.png`).
- Tar Barrel: the pool follows the road surface, stops at the terrace's lip and the deck's sides, climbs a ramp with the ramp, and does not hang over the ravine or climb a wall. Zoom on the bridge (`recheck-tar-bridge-zoom.jpg`): the pool darkens the deck and ends at its edges.
- Fire Arrows: burnt ground and flames stand on the road at every point; on the bridge they cover the deck only. A few embers drift past the deck's edge; that is the particle spread, not the mark.
- Guards and Barricade: stand on the road or deck at every point, including the plateau; none sink.
- Tar on feet: enemies wading in a pool on the first terrace, the top terrace and the bridge (`recheck-tar-feet.jpg`): the pool lies under them at their height. The tar Special feathers the enemies on this level, so the coat on their shins is hidden by feathers; not judged.
- Selection ring and reach ring on raised cells (12,6), (29,6), (14,12), (24,8) (`recheck-selection-reach.jpg`): both follow the ground. The reach ring is not clipped by design, so it runs up and down the wall faces and terrace lips. On the two terrace cells its translucent fill shows dark saw teeth along the terrace lips (note 3).

Not seen: a shot's blast from a tower and guards falling: a wave with Cannon, Mortar, Musketeer and Longbow towers on raised cells (seven screenshots) showed no blast or fallen guard in frame, and Tar Pit and Fire Pot are locked on level 31 (`tower-locked`), so tower-laid tar and fire marks do not exist there. Those pieces are covered only by the implementer's tests (`effects.test.ts`) and by my code reading of the `blockers.ts` and `fx.ts` diff (`this.g(...)` on guard position, fall, wreck, barrier and chips; puffs carry their ground).

**The label is wrong.** `specials-bridge-terrace-960x580.jpg` says "on the bridge (700,222), 48 px" in its top row. (700,222) is not on the bridge: the bridge deck runs from the bridgehead (590,222) to the gatehouse's front (about (480,132)), `relief.ts:33-44` and `:149-151`. (700,222) is the road on the top terrace, 110 px east of the bridgehead. The picture shows exactly that (the terrace road, with the bridge as the diagonal at the left edge). The 48 px is right; "bridge" should read "top terrace". The bridge itself is covered by my casts at (521,163), (532,150), (510,176).

## 2. Other boards unchanged

Against a fresh origin/main worktree (c1fb04a): Meadow, Riverbend, Switchback and Pass, at 960x580 and 390x844, each in setup and with a Keg, a Tar Barrel and a Fire Arrows cast at the same tick and position (30 steps into a wave of 8, cast at (300,240), 40 more steps): **32 of 32 screenshots byte-identical**; the casts do draw something (each differs from setup).

## 3. `&cam=`

- `cameraOf.test.ts`: my surviving mutation (the citadel's sideways and desktop camera taking the upright choice) now fails it (2 tests), as does giving any other board the citadel choice (4 tests). Mutation 4c, which keeps `cameraOf` correct but bypasses it in `index.ts:112` (relief boards get the upright camera sideways), **still survives**: all 12 vitest tests and all 6 citadel 3D e2e pass. The unit test covers the function, not the call site (note 1).
- By running (22 pages): level 31 on the desktop and sideways projects four board points to the same pixels with no `cam` and with `cam=a`, `b`, `c`, `zzz` and `C`; upright, `a`, `zzz`, `C` and none are identical and `b` and `c` differ; Meadow upright is identical for none, `c`, `b` and `zzz`.

## 4. Cost of the new code

Reading: `drape.ts` makes its geometry once (typed arrays, dynamic usage) and re-lays it only when its key (position, size, height scale, clip) changes, so a settled pool, ring or reach circle costs one string compare per frame; a growing mark is re-laid each frame (about 430 vertices, each one `heightAt` over the block list, no allocation but the key string). Steps along each spoke are measured once per middle. `fx.ts`, `specials.ts`, `blockers.ts` and `machines.ts` add one `heightAt` call per spawned puff, piece or placed figure; the `Specials`, `Blockers` and `BoardFx` ground argument is null on the flat boards, so their paths are the old ones (the 32 identical pictures agree).

Measured (Mac GPU, 240 consecutive `step(1)` calls with 40 enemies, 10 Longbows, a Keg, a Tar Barrel and Fire Arrows active, and all three cast again twice; whole step = sim and draw, so the numbers are not the frame time of a 60 Hz run, which was 16.7 ms median and p95 before; the `?perf=1` gauge agreed within 0.2 ms):

| | before (f14c902) mean / p95 / max | after (ecd7cec) mean / p95 / max |
|---|---|---|
| Level 31, run 1 | 4.3 / 5.1 / 5.6 ms | 4.7 / 5.6 / 6.0 ms |
| Level 31, run 2 | 4.9 / 6.1 / 6.6 ms | 5.3 / 6.5 / 7.7 ms |
| Meadow, run 1 | 3.7 / 3.5 / 115.7 ms | 3.9 / 4.1 / 149.3 ms |
| Meadow, run 2 | 3.7 / 3.9 / 109.3 ms | 3.8 / 3.9 / 142.3 ms |

Level 31 costs about 0.4 ms more per step (puffs 117 against 75, 236k triangles against 222k) and stays at a third of a 60 Hz frame. Meadow: the same median (2.2 ms) and p95; the single 110 to 150 ms step is the first draw of the Specials (shader compile) and is in the old build too, slightly longer in the new (about 30 ms, two runs). A phone was not measured.

## 5. Reruns, `--retries=0`, at ecd7cec

lint, typecheck: pass. `npm test`: 188 files, 3,975 tests, pass. build and check:size: pass (3D look 6.51 MB of 10; the rest 17.11 MB of 20). e2e (siege, keep, rent, act-three, act-four, owner, sharp, citadel, paper, m55c, test-hooks) on chromium, phone, tablet: 643 passed, 73 skipped, 0 failed. `npm run test:3d`: 175 passed, 1 skipped, 0 failed.

## Findings

### Must-fix
None.

### Should-fix
None.

### Notes
1. `index.ts:112` calls `cameraOf`, and nothing tests that call. Mutation 4c survives. A one-line e2e (level 31 sideways: four projected points equal with and without `&cam=c`, as in my probe) would close it.
2. The sheet label "on the bridge (700,222)" should read "on the top terrace (700,222)" (section 1).
3. The reach ring's translucent fill shows dark saw teeth along terrace lips on the two terrace cells (24,8 and the cell near (29,6)): an artefact of an unclipped mark sampling the steps. Small and only on the selected tower.
4. Shot blasts, falling guards and the coat on wading feet were not seen in the browser (section 1).

## Not checked
A phone's frame times; tower-laid tar and fire marks (locked on this level); a visible coat of tar under the feathers; shot blasts and falling guards in pictures.

Screenshots (341 KB in all) are `docs/review/citadel-c3/verify/recheck-*.jpg`.
