# Verification of the Specials batch (Claude Sonnet), 2026-12-07

At `ae436e3` (tip of `m61b-towers`), worktree `tarpit-m63-verify`, branch
`m61b-verify`. Range `842f73a..ae436e3`, 7 commits. A different model from the
implementers. Nothing was fixed; this reports only.

**Verdict: ready with minor issues.** The sim is untouched and every check
passes. One browser test failed on my run (flaky under software GL), and
three of the brief's looks are only partly met (Guards' bars, Barricade size
and cracks, how well the archers read).

## Proved by running

- `npm run lint` clean; `npm run typecheck` clean.
- `npm test`: 171 files, 3,500 tests, all passed (144 s).
- `npm run build` ok. `npm run check:size`: 3D look 5.23 MB (5,480,341 bytes)
  of 10 MB; the rest 17.07 MB of 20 MB. `npm run check:assets`: 468 rows ok.
- `npm run sim`: 479 lines, **identical** to the output at `842f73a` (scratch
  worktree, `diff` empty). `git diff 842f73a ae436e3 -- src/sim package.json
  package-lock.json` is empty.
- Browser, `--workers=1 --project=look3d`, port 4175:
  - blockers (6), part-a (10), specials (9): **24 passed, 1 failed** (finding 1).
  - parity (7): all passed, 5.0 min. The every-enemy run reports 25,019
    ticks, specials keg, fireArrows, guards, barricade, tarBarrel, sha256
    `1902fe81522bf387...0043a`, Classic equal to 3D.
- Tick measure (finding 1): a scratch spec (removed) counted ticks in 2.5 s
  after choosing the Fire Arrows in play at 844 x 390, three runs each:
  `842f73a` 11, 11, 12; `efb5e67` 11, 8, 11; `ae436e3` 8, 10, 12.

## Brief items

| Item | Result | Evidence |
| --- | --- | --- |
| Keg: shaders ready at load, soft fire and smoke, blast light, tint | Met | `fx.ts` `warm()` (:242, :503-521); spec "every Special's shader is ready" passed (adds no program); `specials.test.ts` kegLight; `keg-*` pictures show flash, ring, scorch |
| Barricade: drop, cracks, splinters | Met in code and test, weak to the eye | `blockers.ts:116-171`; `look3d-blockers` passed; in `barricade-cracks-*` the cracks cannot be seen (finding 4) |
| Guards marching | Met | 20-tick march, salute held 24 ticks; `guards-march-*` shows the file. Bars pile up (finding 3) |
| Aiming previews | Met | `aim-on-the-road-*`: four rings, a bar across the road, red mark and "Aim closer to the trail."; spec passed |
| Fire Arrows: denser volley | Met | 60 more arrows (`wall: 60`), `volley.test.ts`; `fireArrows-volley-*` shows a wall |
| Fire Arrows: more visible archers | Partly | ARCHER 2.5 to 2.9, tips 3x, banners. At 844 x 390 the archers read as an orange diagonal of tips at the east edge, partly behind the town (the README admits it) |
| FIRE lettering replaced | Met | `blazeStands`; the great flame is visible in volley frames 6 to 9 |
| Thin the stacked health bars | Partly | enemies: `enemies.ts:195-203`, `barThin.test.ts`. Guards' bars not thinned (finding 3) |
| Hit label nearer the blast | Met | `draw/specials.ts` lift halved; test `draw/specials.test.ts:35-42`; label sits just above the ring in `keg-*` |
| Tidy damage numbers | Met in code | `HitGate`, `GameScene.ts:1404`, unit test in `barThin.test.ts`; not visible in a picture |
| Tar and feather | Met | `feathers.ts`; `tarBarrel-*` frames 4 to 7 show the sack, feathers in the air, on the pool, on the wading |
| **Archers' leave timing unchanged** | **Met, proved by diff** | `VOLLEY.archersStay: 60, archersGo: 20` are identical at `a0010bf` (before the third-batch commit `973a8da`) and `ae436e3`; the `stay` line `1 - clamp01((age - archersStay) / archersGo)` in `poseArchers` is identical. A `diff` of the whole function between the two commits shows only `word` renamed `blaze`, bigger tips, a second tip mesh and the banners; nothing touching `stay`, `after` or `up`. (`volley.ts` is new in `efb5e67`, inside the range, so the reference is `a0010bf`.) |

## Follow-ups from the earlier verifier

1. Parity for every enemy kind and five Specials: done, Meadow only
   (Riverbend and Switchback keep the earlier six-tower record with Goblins).
   It runs under `test=1`, so play-only effects (slow moment, shake, horn)
   are not in the record.
2. Full-cast frame time: done (`cast-frames.json`), with limits (finding 6).
3. Test for the label: done, `draw/specials.test.ts`.
4. Dispose fixes: done (finding 7). `size.test.ts` loops every kind in
   `ENEMY_KINDS` (at least 7).

## Findings

1. **Should fix: the new play-mode Fire Arrows test is flaky.**
   `e2e/look3d-specials.spec.ts:288` (`tick > after.tick + 10` after 2 s)
   failed on my run (55, needed more than 57); it passed in the
   implementer's. Software GL gives about 4 frames and 4 ticks a second here,
   so 2 s gives 7 to 10 ticks; the assertion cannot show "the clock is back
   at its speed". The loosened wind-up assertion (`> chosen.tick + 3`) is
   fine: 8 to 12 ticks in 2.5 s at `842f73a`, `efb5e67` and `ae436e3` alike,
   so there is no regression. The old `> 10` was already unstable at
   `efb5e67` (8 in one run). The slowness is the software renderer, not the
   batch. Line 288 needs the same loosening, or a different check (read
   `scene.hush === null` and the clock's speed).
2. **Note: the triangle-count test.** `look3d-part-a.spec.ts:180,196` now
   steps 4 frames before counting. The warm-up draws spare pieces, too small
   to see, for 3 frames (`fx.ts:243, 521`), which inflates triangles; the
   steady-state check `back.triangles === full.triangles` still holds. The
   `light < 0.6 * full` check runs one frame after the change, so it is
   easier, not harder, to pass. No hidden problem; the three warm frames are a
   real, one-time cost.
3. **Should fix (look): the Guards' four health bars pile up.**
   `draw/guards.ts:177-190` draws its own bars, outside `thinBars`
   (`enemies.ts:195`). In `guards-march-*` the four overlap in a stair. The
   README lists it as a weak point; "thin the stacked bars" is met for
   enemies only.
4. **Should fix (look), the coordinator's read confirmed: the Barricade is
   small and its cracks do not read.** `tables.ts:431` gives it `scale: UNIT`
   (not the figures' 1.4); it is about one Goblin tall and stands on the
   road's far half in `barricade-*`. The two crack sets cannot be seen in
   `barricade-cracks-night-844x390`. It is across the road in direction (the
   aim bar is `PATH_WIDTH` wide). The spec checks the crack count, not that
   they can be seen.
5. **Minor: changed or removed assertions, each judged.**
   - `look3d-specials` Fire Arrows: `< 24` arrows, landed `24`, burning `24`
     became 60 and the wall, because the volley is now 60. Equal or stronger.
   - Light setting `arrows: 14, flames: 14` became `24, 24`, plus `wall: 12,
     archers: 12, blaze: false, dusk: 0`. Stronger.
   - Tar Barrel pooled check moved from 70 to 60 ticks, with sack and feather
     checks added. Fine.
   - `look3d-part-a` steps: finding 2. Fine.
   - `blockers.test.ts`: **removed** "a guard stands where the other looks
     stand him" (flat and 3D guard feet equal). Deliberate: the 3D men now
     stand on the road's crown (`guardFile.ts`); replaced by footprint-on-road
     tests at every 6 px of every road. The bar-over-man link is held by the
     e2e (0.75 px). Acceptable.
   - `specials.test.ts`: volley tests moved to `volley.test.ts` and
     strengthened; `barrelPlace` takes the town point and the test follows.
   - `look3d-blockers.spec.ts`: return shape extended, nothing weakened.
6. **Should fix (evidence): the frame claims are real but narrower than they
   read.** README numbers match `frames.json` and `cast-frames.json` exactly
   (full 7.8 / 7.6 / 13.3 / 26.9; no grade 4.4 / 5.0 / 6.7 / 15.0; light 3.3 /
   3.7 / 4.9 / 15.1; night 7.3 / 7.5 / 12.2 / 26.4; cast 7.3 / 12.0 / 15.5
   and 2.7 / 4.5 / 7.6). Scripts: `scripts/art/m63SpecialsFrames.ts` writes
   `frames.json`, `m63CastFrames.ts` writes `cast-frames.json`. Limits:
   - This Mac's GPU, 60 Hz limit off; not an iPhone.
   - The Specials row is 40 Goblins and six Longbows. The cast row has no
     Specials, no Wolf or Grumblefoot (`kinds`: goblin, grumblemaw, harpy,
     shieldbearer, troll), and two Guards, not four. The cast with the
     Specials together was not timed.
   - **Worst frame 26.9 ms against 33 ms leaves 6.1 ms (18 %).** It is one
     frame in 609 where the median is 7.6 ms and the 95th 13.3 ms; on a phone
     the same spike would be larger. It lands on a later Keg (README says so;
     not traced).
   - The README says the first 0.3 s after the first cast now costs 11 to
     15.5 ms, but `frames.json` records `worst of first 0.3 s` as 24.9 ms
     (day) and 17.2 ms (night). The README figure is from the earlier batch;
     the file is the later run. They disagree, and the file's is worse.
7. **Minor, confirmed: the dispose fixes.** `Specials.destroy`
   (`specials.ts:987-1016`) walks every pooled and spare piece, barrel and
   sack, and disposes geometries, materials and their maps. `release`
   (`figures.ts`) disposes only materials flagged `userData.own` by
   `ownSkins`. `dispose.test.ts` (2 tests) passed in the unit run: every
   geometry and material of a fresh `Specials` is disposed; the model's own
   material is not. Gap: the test builds `Specials` and does not cast, so
   zones live in `this.zones` at destroy time are covered by reading only
   (same code path as spare). `Blockers.destroy` releases figures only; its
   cracks, splinters and aim meshes are in the scene and go in the final
   traverse (`view.ts:1599`), untested.
8. **Minor: new per-cast allocations.** None found. In the batch's diff every
   `new THREE.*` is in a constructor, a load path, the zone view's builder
   (pooled in `spare`) or a reused scratch field. Barricade cracks, splinters
   and aim marks are made at load.
9. **Note: the slow moment is the one change that touches game timing.**
   `GameScene.ts:1777` scales the clock's delta for 0.3 s in play after the
   Fire Arrows (`hushNow`, `:2086`). The sim still takes whole ticks and is
   identical, so this changes when ticks run, not what they do. Test mode and
   reduce-motion switch it off, so parity does not exercise it (`volley.test.ts`
   does). Not played on a phone, as the README says.
10. **Note: pictures match the README** for the Keg, Fire Arrows (wind-up,
    volley, great flame), Tar Barrel (sack, feathers, drying pool), Guards
    (march, salute, files on the road) and the aim previews. The Barricade
    and the archers read weaker than the text says (findings 3 and 4). No
    picture shows the damage numbers or the dimmed sky clearly by day.

## Not checked

- iPhone, Safari, Firefox, a real phone GPU. Nothing was played by hand.
- The full browser suite and the other Playwright projects.
- Riverbend and Switchback for the Specials; the `guards-on-the-road-*`
  pictures for all three boards were not viewed.
- The 1280 x 800 pictures, the `-light` strips, the close-ups and the
  `play-*` pictures. Viewed at 844 x 390: keg (day, night), Fire Arrows
  volley (day, night) and wind-up (day), Tar Barrel (day, night), Barricade
  drop (day) and cracks (night), Guards march (day) and salute (night), aim
  (day, night).
- The horn's sound; whether the review scripts reproduce the pictures (the
  scripts were read, not rerun).
- Frame times were not re-measured; I compared the README with the JSON.

Co-Authored-By: Claude Sonnet <noreply@anthropic.com>
