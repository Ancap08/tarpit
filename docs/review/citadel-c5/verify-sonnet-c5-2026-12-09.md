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
