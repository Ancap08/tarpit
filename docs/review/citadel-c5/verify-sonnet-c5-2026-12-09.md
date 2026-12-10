# Citadel C5 verification: `citadel-c5` at `c507028` (Sonnet 5.5, 2026-12-09)

Checkout: `tarpit-citadel-c1-verify`, detached at `c507028`, `npm ci`. Everything below was run
by me on this Mac (Chrome, Metal GPU unless stated). Images are in `verify-sonnet/`.

## Verdict

The art works and looks right in play. Two things should change before merge:
one test asserts the wrong direction (must-fix), and the merge-gate contrast test has a very thin margin.

## Must-fix

1. **The cell-top assertion in `e2e/look3d-citadel-art.spec.ts` is backwards, so it cannot fail when art covers a cell.**
   `measureSight` counts points that are *visible* (`if (!seen.art[i]) row.art++`), then the test asserts
   `expect(row.art).toBeLessThanOrEqual(row.grey)`: art-visible <= grey-visible. That passes when the art
   hides everything. It should be `>=` (or compare hidden counts).
   Mutation (made locally, reverted; `git status` clean afterwards): added a 100-unit box over cell (12,6) to
   `solids` in `art.ts`. Result: the log showed `"12,6":{"of":63,"art":0,"grey":63}` and the upright test
   **passed** (the sideways test failed only because the box also lengthened `yardSeenFrom` to 150.2).
   The road and yard assertions do work: a box over road point 3 failed both orientations
   (`roadHidden` listed 35 and 48 points). So claim 3's "0 of 638" is true today (my own run gives art == grey
   visible count for all ten cells, both settings, both orientations) but the cell-top half is not protected by the test.

## Should-fix

2. **Merge-gate margins on the contrast test are thin.** I ran the two `@smoke3d` contrast tests in software
   (`PW_GPU=0`, the path CI uses; they passed, 8 to 9 s each, 35.8 s for all four). Software gave upright full
   39.4/32.1, light 35.4/33.9, sideways full 41.1/44.2, light 37.1/40.6. Slack against the pins:
   sideways full yard 44.2 vs pin 43 (1.2); upright full yard/outside = 32.1/39.4 = 0.815 against the 0.80 rule
   (about 1.5%). The yard figure is a median of only 11 samples upright (17 sideways). A different CI GPU
   or a small art change could trip it. Suggest a slightly wider margin, or pin only the 0.8 rule on a larger sample.
3. **Yard road upright reads weaker than the figure says (owner's "as clearly as outside").** See claim 4: the
   number (82%) is honest, but by eye the yard stretch is cool grey-blue and misty, while the outside road is
   warm tan with a dashed centre line (`verify-sonnet/yard-road-vs-outside-upright.jpg`). Owner's call; I would not call it met upright.
4. **Saw-teeth on terrace lips are still there with a reach ring on the art** (claim 6). See below.

## Notes

- The thin bright line across the yard (claim 4): not a gap. Hiding pieces and then single ground meshes
  (`verify-sonnet/thin-line-variants.jpg`) shows it sits at x+y about 168 (matched with `worldToPage`; `TIER_TWO.edge`
  is 167.9), where the yard's turf (tier-one ground mesh) ends against the tier-two cliff face. It goes away when
  the tier-one ground mesh is hidden; no sky shows through (hiding the ground reveals tier two's pale snow turf behind it).
  It is a sunlit sliver of painted ground at the cliff foot, a minor cosmetic artefact, and it is not in round five's stills. It is static (no flicker).
  I did not find which texel or face causes it; I did not look at the painted-ground code path beyond `paint.ts`.
- Specials inside the yard behind the gatehouse (e.g. at (384,68)) are hidden by the gatehouse (guards and barricade
  nearly invisible). That is the existing sight limit (grey relief hides the same stretch, 168 px upright); not a regression.
- The two wall-foot cell marks show a pale diagonal streak inside the white square (bare board, upright). Cosmetic.
- `check:size` prints the 3D total as 7,421,838; README table says 7,421,840 (README also quotes both). Trivial.
- No time budget issue: the four new `@smoke3d` tests are 1.4 to 2.1 s on GPU and 8 to 9 s in software. The `@nightly`
  busy-wave tests (about 18 s each) are tagged `@nightly` and excluded from the merge gate (`ci.yml` uses `--grep-invert "@keep-cost|@nightly|@webkit"` for the 2D projects and only `@smoke3d` for 3D).

## Per claim

1. **Confirmed.** `git diff de7d84d c507028 --stat`: no `src/sim`, no `relief.ts`, no camera file touched.
   `view.ts` diff: citadel art/painting hooks, `casts` for shadows, two test hooks; `tables.ts` adds `'citadelKit'`;
   `assets.ts` adds a layout loader; `boards.test.ts` adds the kit file name. Art on full and light, upright, sideways
   and desktop: seen in my own captures (`mid-fallen-*`). Upright/sideways 390x844 / 844x390 at 2x, desktop 1280x800.
2. **Confirmed.** `dist` sizes: 408,532 + 190,524 = 599,056 (`npm run check:size`: "Citadel level 31 art 599056 bytes of 754992").
   Pinned in `art.test.ts` and in `size-budget.ts`. Blender 4.5.11 rerun to a scratch dir: both files byte-identical
   (sha256 `17d24e02...` kit, `cf851190...` t1), `git status` clean.
3. **Confirmed for roads and yard, not proven for cell tops.** Reproduced: 0 road points hidden, yard in sight from 158.1 px
   upright (grey 168) and 94.8 px sideways (grey 94.8), all ten cells art == grey. Mutation results under Must-fix 1.
   Caveat: `citadelSight` tests only the art meshes and the relief, not the gate, bridge road or cell outlines.
4. **Numbers confirmed, claim of "clearly" only partly.** Contrast reproduced on GPU exactly (39.4/32.2, 35.6/34.3;
   sideways full and light in the 3D run too). Method: road centre vs ground 36 px to each side, level and in
   sight, CIE76 on drawn pixels, median, taking the less contrasting side. It is sound and conservative in side
   choice, but small N (11 yard samples upright) and it is a lightness-heavy measure; it does not capture that the yard road is cool and
   hazy while the outside road is warm. With my own eyes at 390x844 (`yard-enemies-upright.jpg`): an enemy standing on the
   yard road (a goblin and a troll in my capture) is easy to follow, and the road strip reads as a path, but only about
   100 screen px of it are in sight behind the gatehouse and it is the faintest road on the board. The thin line:
   see Notes.
5. **Confirmed.** Pixel diff, branch vs a build of `de7d84d` (`git archive`, separate outDir), 2x captures with `was=motion`:
   Meadow, Riverbend, Switchback, Pass, upright and sideways: 0 differing pixels in all 8. Levels 32 to 35 (they have no 3D
   look; default look) and Classic 31, and Classic 32 to 35, upright: 0 differing pixels in all 9. (Level 32 to 35 in
   `look=3d` do not load frames, so I compared the default look.)
6. **Mostly confirmed; saw-teeth not fixed.** Cell taps on all ten cells: the existing and new e2e tests pass
   (`every cell builds by tap`, `look3d-citadel.spec.ts`). Screenshots in the running game (six towers, 12 enemies, gate
   whole, worn, broken and fallen, upright, sideways, desktop; full and light): figures stand on the ground, shots and
   marks are on it, nothing floating or sunk, gate's four stages draw correctly. Specials (keg, tar barrel, fire arrows,
   guards, barricade) at the low road, a terrace, the bridge (520,162) and (555,192) and the yard: placed and drawn
   correctly (`verify-sonnet/specials-*.jpg`), except the yard behind the gatehouse is occluded (Notes). Flicker: six
   screenshots 120 ms apart each orientation, 0 pixels changed by more than 12 grey levels (static camera; z-fighting
   from other camera angles not checked). **Saw-teeth**: with the Fire Pot at (24,8) selected, sideways, the terrace's
   vertical lip face shows pale spikes across the face inside the ring; the same face without a ring is clean
   (`saw-teeth-24-8-with-ring.jpg` vs `-no-ring.jpg`). So the draped reach/selection fill still tears on the lip. Cell (29,6) is mostly
   covered by the tower panel in my capture (faint hatching on its lip, not certain); I did not take a clean capture.
7. **Confirmed.** `test:3d` nightly tests printed: upright full 293,569 triangles / 318 calls / 16.7 ms median / 18.1 p95;
   upright light 280,484; sideways full 319,786 / 357 / 16.6 ms; sideways light 302,741 to 313,123 / 16.7 ms. I did not
   re-measure main's 245k grey figure myself (builder's number); I did not use `?perf=1` separately, the in-suite gauge is the same one.
8. **Confirmed.** All run at `c507028`:
   - `npm run lint`: clean. `npm run typecheck`: clean.
   - `npm test`: 190 files, **3,991 passed**.
   - `npm run build`: built. `npm run check:size`: passed (art 599,056 of 754,992; 3D 7,421,838 of 10,000,000; site 17,941,391 of 20,000,000; Old Keep art 8,074,772).
   - `PW_PORT=4173 npm run test:3d -- --retries=0`: **210 passed, 1 skipped, 0 failed** (3.1 min).
   - `PW_PORT=4173 npm run test:e2e -- --retries=0`: **2,611 passed, 82 skipped, 0 failed** (16.6 min).
   - Extra: the four `@smoke3d` art tests in software: 4 passed.
   - Not run by me: `check:assets`, `npm run sim` (outside the list I was given).
9. **Confirmed.** `git diff de7d84d c507028 -- package.json package-lock.json`: empty. No `e2e/__screenshots__` in the diff.
   No file named with "final". Three commits each end with `Co-Authored-By: Claude Opus 5.5`. `DEVLOG.md` has a
   2026-12-09 C5 entry; `assets/MANIFEST.md` lists both files as generated by the script (no downloaded art).
   I did not review the licence of the Mountain Pass pieces copied from `pass-kit.glb` (the same repo's files).

## What I did not check

Safari/WebKit, any phone, main's 245k triangle figure, the yard's z-fighting from other camera angles, a clean
saw-teeth capture at (29,6), the exact cause of the thin line, `check:assets`, `npm run sim`.

---

# Recheck of 7c37502 (Sonnet 5.5, 2026-12-09)

Checkout detached at `7c37502` (four commits on top of `c507028`), `npm ci`. Same method as above. Images:
`verify-sonnet/recheck-*.jpg`. No change to `package.json` or the lockfile (diff empty).

## Must-fix

None.

## Should-fix

1. **The reach ring's rim band still stands up cliff faces.** The saw-teeth fix drops steep triangles of the
   unclipped *disc* only (`Drape.dropSteep`, discs with `!clip`); the ring's *band* is untouched. While placing a tower
   on the wall-foot cells (16,2) sideways, a bright vertical bar runs down the ravine's cliff face from the platform
   (`recheck-ring-band-bar-16-2.jpg`); upright the same bar shows at (13,5) and (16,2) in
   `recheck-place-rings-upright.jpg` (bottom row), and thin white lines elsewhere in the ravine. I did not check whether this
   exists at `c507028` (the drape diff only touches discs, so probably yes). It is not in the builder's claim list, but it is the same family of artefact.
2. **Level 31 is now over-bright in places.** Share of near-white pixels (all channels >= 245) in the board area of the
   same set-up (six towers, gate fallen, full setting): upright 0.13% -> 1.58%, sideways 0.46% -> 1.16%, desktop 0.40% -> 1.16%.
   Visible burnt-out: tier two's snow behind the far wall upright is a blown white glare patch
   (`recheck-yard-upright-glare.jpg`), and the snow-capped crag sideways is nearly flat white
   (`recheck-mid-sideways.jpg`, top right). The outside road's crown is cream-white at the top of its range. Not a fault of the light code
   (below); a tuning call (for instance ground 1.18 and haze). Detail still reads, so I rate it should-fix, not must-fix.

## Notes

- Tower comparison (Meadow vs level 31): on Meadow only the Longbow and Mortar (in my rig) got built, since the free-placement cells I
  chose were mostly refused; those two read the same on both boards, and all six on level 31 (Musketeer, Cannon, Tar Pit, Longbow, Mortar,
  Fire Pot) look correct, no wash-out, nothing wrong with enemies in the busy shots (`recheck-towers-meadow-vs-31.jpg`,
  `recheck-mid-sideways.jpg`). The interface is Phaser, not lit, and unchanged. Weak comparison: I did not match the same six
  towers on both boards.
- Ring crossing the terraces and ramps (placing a Longbow at (24,8), (29,6), (19,8), (20,11); selecting Fire Pot / Mortar / Cannon / Tar Pit):
  the discs are whole on the flat parts, cut only where they would climb a lip face, and lay on the ground past it
  (`recheck-place-rings-upright.jpg`, `recheck-rings-24-8-29-6-sideways.jpg`). I saw no hole on a ramp. I could not judge the bridge:
  a ring from the wall-foot cells mostly shows as a line, not a fill, over it.

## Per item

1. **Confirmed.** Cell mutation (100-unit box over cell (12,6), runtime hard-coded, reverted): both orientations fail with
   `cell 12,6: points the art hides that the grey shows, Expected <= 1, Received 63` (`art` 0 of 63 visible). Yard-road mutation (box over
   `CITADEL_PATH[13]`, in the yard): both fail on `yardSeenFrom` (252.9 upright against 158.1, 138.3 sideways against 94.8). I did not repeat a
   road-before-the-gate mutation (that assertion is unchanged from my first pass, where it failed as it should). Allowance of 1 point:
   real runs show `lost` 0 everywhere. `git status` clean after each.
2. **Confirmed.** GPU: upright full outside 40.4, yard 52.0 (samples 89 / 41); sideways full 41.3 / 52.5 (90 / 63). Software gives
   40.6 / 51.5 and 41.0 / 52.6. Yard seen from 158.1 px upright and 94.8 px sideways; grey 168 / 94.8. By eye at 390x844 and 844x390
   (`recheck-yard-vs-outside-upright.jpg`, `recheck-mid-sideways.jpg`): the yard road now has the same warm bands and centre dashes, stands out
   from the turf, and an enemy on it is easy to follow. Upright it reads as clearly as the outside road, arguably brighter. The "pale glow" caveat: it is
   slightly whiter than the outside road at the visible end.
3. **Confirmed for scope; brightness see should-fix 2.** The code is gated on `layout.relief` in `view.ts` (`light()`: ambient x1.35 and the fill
   light; fog `hazeScale`); `art.ts` and `paint.ts` are used only by the citadel; `look.ts` is imported only by `view.ts` and `art.ts`; `sky.ts` is untouched
   (diff shows no change). The drape change is also citadel only (`new Drape` exists only when `layout.relief`). Pixel diff against a build of `de7d84d`
   (2x, `was=motion`): Meadow, Riverbend, Switchback, Pass, upright and sideways: 0 differing pixels in all 8; the Pass with a Cannon selected
   (ring), upright and sideways: 0; Classic level 31 and Classic 32 to 35, and the default look of 32 to 35: 0 differing pixels in all 9. (The ring
   test did not complete on Meadow, Riverbend and Switchback, whose free-placement cells my rig used wrongly; their plain stills did.)
4. **Confirmed.** GPU (`test:3d`): upright full 40.4 / 52.0, light 37.4 / 51.7; sideways full 41.3 / 52.5, light 38.6 / 48.9. Software
   (`PW_GPU=0 ... --grep @smoke3d`): 4 passed, 38.7 s (8.8 to 10.1 s each); upright full 40.6 / 51.5, light 37.3 / 51.3; sideways full 41.0 / 52.6,
   light 38.2 / 48.7. Pins 36/46, 33/46, 37/47, 34/44: slack of about 4 to 6 against the measured values on both paths, and the new rule
   (yard >= outside) holds with 8 to 14 points to spare. Better than before (it was 1.2).
5. **Confirmed.** No bright line across the yard (`recheck-yard-upright-glare.jpg`); cell marks on the wall-foot platforms at (13,5) and (16,2)
   are clean squares upright and sideways (`recheck-mid-sideways.jpg`).
6. **Confirmed for the saw teeth; band bar not fixed.** With a Fire Pot at (24,8) and a Mortar at (29,6) selected sideways, the lip faces under the ring are clean
   (`recheck-rings-24-8-29-6-sideways.jpg`); the same at (19,8) and (20,11). The unit test (`effects.test.ts`) passes in `npm test`. See should-fix 1 for the band.
7. **Confirmed, and the failure did not reproduce.** `lint`, `typecheck` clean; `npm test` 190 files, **3,992 passed**; `npm run build`; `check:size`
   art 599,056 of 754,992 and 3D look 7,422,519 of 10,000,000; `test:3d` **210 passed, 1 skipped, 0 failed**; `test:e2e` on `7c37502`
   **2,611 passed, 82 skipped, 0 failed** (16.6 min). The `look3d-world.spec.ts` "?was= turns the ground..." test: 5 of 5 passed alone on this branch
   and 5 of 5 on `de7d84d`; it also passed inside both full runs. A full run on `de7d84d`: **2,603 passed, 82 skipped, 0 failed** (16.4 min), so
   main has the 8 fewer tests this branch adds. I cannot say the builder's one failure was load, only that I could not make it fail on either side in two full runs
   and 10 solo runs. The test reads `drawCalls` from the view's snapshot, which depends on the gauge's quality setting; a loaded machine stepping quality down is plausible,
   not proven.
8. **Confirmed.** Busy wave in the `test:3d` run: 293,024 triangles upright full, 319,241 sideways full (light 279,939 to 290,321 and 302,196);
   median 16.7 ms upright, 16.6 sideways, on both settings; p95 17.2 to 17.9 ms.

## What I did not check in the recheck

Safari/WebKit and phones; a ring over the bridge's deck as a filled disc; the same six towers on Meadow; `check:assets`, `npm run sim`; z-fighting from other
cameras (the camera is fixed on this level); whether the band bar exists at `c507028`.

---

# Recheck of b26fea5 (Sonnet 5.5, 2026-12-09)

Checkout detached at `b26fea5` (11 commits since `de7d84d`), `npm ci`. Images: `verify-sonnet/recheck2-*.jpg`.
Build comparisons were made against `git archive` builds of `de7d84d`, `7c37502` and `0fea089` in a scratch directory (served on other ports).

## Must-fix

None.

## Should-fix

None that blocks. See notes for two things worth a decision.

## Notes

- **Yard road at the edge on the smallest page.** At 667x375 the yard road's far end is 17 px from the left edge of the screen and the round tower
  at the west wall is cut by it (`yardEnd` at x = 17; in view, not under any plate). Fine for play (the end of the road is where enemies leave
  the board), but it is the tightest point of the fit.
- **Tower panel over Repair.** At 844x390 and 667x375 a selected tower's panel covers part of the Repair plate (for example the Musketeer's panel on (13,5)). The
  interface rectangles did not change in this step (the gate and Repair plates are in the same place as before), so I treat this as existing
  behaviour; I did not compare it with the shared camera.
- **The Special menu covers the east end of the board.** At 870x300 and 667x375 the open menu hides the right part of the board: the low road's start and the
  lowest cells (`recheck2-special-menu-870x300-667x375.jpg`). The same menu rectangle as before; the picture is now placed differently under it.
- **First-run flake in my capture, not the code.** In the 39-still comparison one still (level 32, default look, 844x390) differed (25,374 pixels) on the branch's first capture; three
  later captures (branch twice, main twice) are pixel-identical. The Old Keep levels carry time-based animation.
- Nothing other than `src/game/look3d/citadel/*` and the `Layout3d` `view` parameter (undefined for every other caller) changed in shared code.
  `?camera=` candidates are used only by `candidates.ts` and tests of other boards; no e2e test used them on level 31.

## Per item

1. **Confirmed.** Towers placed (Longbow) and selected (Musketeer on (13,5), Cannon (16,2), Mortar (19,8), Fire Pot (24,8), Mortar (29,6)) on all five cells,
   upright and sideways (`recheck2-place-rings-*.jpg`, `recheck2-selected-rings-sideways.jpg`): no bright bar down a cliff, no saw teeth on any lip, rings
   whole on flat ground and over the ramps. The wall-foot cells' rings are mostly a thin arc (the ring falls in the ravine). The old bar at (16,2) is gone.
2. **Mostly confirmed.** Near-white share (all channels >= 245), same six-tower set-up, gate fallen, full setting, `7c37502` -> `b26fea5`:
   upright 1.58% -> **0.00%** (claim 0.01), desktop 1.16% -> **0.76%** (claim 0.75), sideways 1.16% -> **1.02%** (claim 0.80, not reproduced: the sideways picture is now
   a different camera, and my box is the whole 1688x780 canvas including plates; the measure is not the same, and the direction is the same).
   Snow on the roof and crag is shaded, not blown (`look-bare-upright`: roof snow L* 92.2 -> 77.7, crag snow 75.3 -> 60.2). Same boxes, upright bare board:
   outside road L* 87.0 -> 87.0, turf 47.9 -> 47.8 (both within 1 L*); wall stone 40.4 -> 39.1 and a drum 49.8 -> 48.9 (about -1.3 and -1.0, a little over "within 1 L*"),
   cliff face in shadow 21.2 -> 18.5 (-2.7, darker, not claimed). Small boxes by hand, so treat as indicative.
3. **Confirmed for what I could check.**
   - Camera: upright and desktop and tablet are unchanged. Desktop 1280x800 and tablet sideways 1024x768, bare board and with the six-tower set-up: **0 differing pixels** against a build of `0fea089`
     (4 of 4). Upright 390x844 also 0 against `0fea089`. Sideways phone differs as intended (about 1.14 million pixels).
   - Geometry through `cellToPage`, `worldToPage` and `uiRects` at **844x390, 870x300, 932x430 and 667x375**: all ten cells inside the page and under no interface rectangle;
     road start, bridge head, gate, yard 1, yard 2 and yard end inside the page and under no rectangle (smallest margin: yard end at 17 px from the left edge at 667x375).
   - In the running game I built a Longbow by tap on **all ten cells at all four sizes** (BUILT 10 each, not only 870x300 and 667x375). Panels (a built tower's panel on (20,11) and on (12,6)),
     the pause panel and the Special menu all fit on screen at 870x300 and 667x375 and hide nothing that is not behind them in every layout (see notes for what they cover).
     The Special menu needed a started wave and charges to open; I did that by test hook.
   - `?camera=`: the shared review candidates still apply to the desktop and tablet; on a phone sideways level 31 ignores them and `&lcam=` (unit test and e2e `&lcam=` cases pass).
     Nothing else in `e2e` or `src` used them on level 31 (grep for `camera=` and `landscapeCamera`; the board tests use them for the other boards).
   - Yard seen from **90.8 px** past the gate sideways (grey 92.8): confirmed in the run below.
   - Not checked: the 932x430 panel/Special/pause screens (I took them at 870x300 and 667x375 only; at 844x390 I took the built and panel states).
4. **Confirmed.** Pixel diff against `de7d84d` at 844x390, 870x300 and 390x844: Meadow, Riverbend, Switchback, Pass, Classic 31, Classic 32 to 35 and the default look of 32 to 35: 39 stills, **0 differing pixels in 38**;
   the one difference was a one-off animation frame (notes) and is 0 on every re-run. The sideways phone camera is gated on `id === 'citadel'`, a landscape layout and a layout frame (`board.ts viewOf`).
5. **Confirmed.** `test:3d`: no cell top hidden beyond the allowance and no road point hidden, both settings and orientations; sideways the yard is seen from 90.8 px (grey 92.8), upright 158.1 (grey 168).
   Contrast GPU, outside/yard: upright full 41.4/56.3, light 37.7/51.7; **sideways full 41.5/53.6, light 38.2/49.7** (match the claim). Software (`PW_GPU=0`): upright full 41.2/55.9, light 37.6/51.3;
   **sideways full 41.4/53.3, light 37.7/49.1** (match). Pins are 37/48 and 34/44 for sideways. Mutation (a 100-unit box over cell (12,6), reverted): both orientations fail with
   `Expected <= 1, Received 63`, sideways included.
6. **Confirmed.** `test:3d` busy wave (40 enemies, 6 towers, this Mac): upright full 293,024 triangles, 314 calls, median 16.7 ms, p95 17.9; upright light 279,939 (max 290,321), 16.7 ms;
   **sideways full 292,662 triangles, 315 calls, median 16.7 ms, p95 18.2; sideways light 277,973, 283 calls, 16.7 ms, p95 17.7.** All under the 340k pin; the new camera draws about 27k fewer triangles
   than the old sideways one (319,241 at `7c37502`).
7. **Confirmed.** `lint`, `typecheck` clean. `npm test`: 191 files, **4,033 passed**. `npm run build`: built. `check:size`: art 599,056 of 754,992; 3D look under budget (unchanged files). `check:assets`: passed, 471 rows.
   `npm run sim`: ran to completion with the usual table; I did not capture its exit code (my shell printed `tail`'s). `test:3d`: **218 passed, 1 skipped**, 0 failed (3.3 min).
   `PW_GPU=0 ... --grep @smoke3d`: **10 passed** (1.7 min). `test:e2e`: **2,619 passed, 82 skipped, 0 failed** (16.7 min).
   Merge-gate smoke tests now (software, seconds each): art upright sight 9 and contrast 8.5; art sideways sight 9 and contrast 8.7; default look 7.7; phone portrait taps 27.1; reward cards 9.0; specials Keg 9.5;
   look3d load 6.9; far/near row tap 6.6. The four art tests are the only ones added by this branch, and their count and time are as in the first pass (8 to 10 s each). I did not time main's smoke set.
8. **Confirmed.** `package.json` and the lockfile unchanged since `de7d84d` (empty diff). No `e2e/__screenshots__` path and no file with "final" in its name in the diff. All 11 commits since `de7d84d`
   carry a `Co-Authored-By` trailer. DEVLOG has four new `## ` entries since `de7d84d`. No file under `src/sim` and no `relief.ts` in `git diff de7d84d b26fea5 --name-only`.

## What I did not check in this recheck

Safari/WebKit and any phone (the 870x300 case is a viewport, not Safari's real chrome); 932x430 beyond the geometry and the ten builds; the Special menu without test-hook charges; main's smoke-set times;
the exit code of `npm run sim`; the sideways near-white share on the same box as the builder's (0.80%); wall-stone L* with a better-chosen sample; whether the panel-over-Repair overlap is new.
