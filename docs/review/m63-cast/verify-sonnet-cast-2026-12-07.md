# Verification of the cast and the Specials (Claude Sonnet), 2026-12-07

At `842f73a` (diff base `7dc3d57`), worktree `tarpit-m63-verify`, branch
`m63-verify`. A different model from the implementer (Claude Fable). Nothing
was fixed; this reports only.

**Verdict: the cast and the three redrawn Specials are sound and do what the
notes say, with gaps in evidence and in the old Painted-state list.** Nothing
blocks. One scope limit (parity over every enemy kind) is only partly met.

## Proved by running

- Shared checks (run by another verifier, file `m63-shared-checks.md`): lint,
  typecheck, 3,468 unit tests in 166 files, build, size (3D look 5.20 MB of
  10 MB), manifest, sim, empty `package.json` and lockfile diff.
- Browser, `PW_PORT=4178 --workers=1 --project=look3d`: 20 tests, all passed.
  - `look3d-blockers` (2): Guards strike and stand down; Barricade and wreck.
  - `look3d-specials` (6): Keg, Fire Arrows, Tar Barrel, light setting, and
    "in play the Keg leaves the 3D board showing" in both interfaces.
  - `look3d-towers` (9): all six placed and drawn; machines turn, move, and
    every shot is foreseen with none late or missed; upgrades; ghost;
    sale; reduce-motion; specials; aim circle; far-half puddle.
  - `look3d-contrast` (2, day and night) and `look3d-enemies` (1: every
    kind walks and falls, flat bodies hidden).
- Contrast, as the spec printed it today: Musketeer 44.0 / 39.2 (day grass,
  road), Guard 44.7, Barricade 29.4 day and 27.1 night, all over the floor 18.
- Pictures looked at (Read): m63-cast play-day 1280, enemies-day, close-day;
  m63-specials keg-day, fireArrows-night, tarBarrel-day; m63-archer close-390;
  m63-musketeer close-1280; m61b level-3. They match the claims.

## Concluded by reading

- `src/sim` has no diff against the base; `package.json` and the lockfile have
  no diff. Every new model has a Blender script and a MANIFEST row.
- The 3D look draws and does not decide. The only sim function it calls is
  `tick`, in `lookahead.ts:89`, on a structured clone (`lookahead.ts:11`). No
  `Math.random` in look3d. Specials take point, radius and time from the
  sim's event and zone (`specials.ts:3-6`, `zoneAge` at `:126`).
- The ESLint rule only stops `src/sim` importing `src/game`; it does not
  stop the reverse. The reverse is held only by the reading above.

## Scope items

| Item | Result | Where |
| --- | --- | --- |
| 61b six towers moving, shots land on the sim tick | Met | `look3d-towers.spec.ts:47-91` (ran) |
| 61b upgrades, ghost, range, sell, specials | Met | specs at `:93`, `:116`, `:138`, `:173` (ran) |
| 61b "every state Painted shows" | Partly | Findings 3 and 4 |
| 63 bolder archer as a model | Met | `longbow-archer.glb`, MANIFEST row; picture matches |
| 63 Musketeer figure | Met | `musketeer.glb`; contrast 44.0 vs 47.3 in notes |
| 63 gun crews (Cannon, Mortar) and stokers | Met | `machines.ts`; `look3d-towers.spec.ts:47` |
| 63 enemies at 1.4 | Met | `tables.ts:344` `ENEMY_UNIT = 30 * FIGURE_SIZE`; test covers the Goblin only |
| 63 Guards and Barricade | Met | `blockers.ts`; `look3d-blockers.spec.ts` (ran) |
| 63 item 1 contrast, a floor a test holds | Met | `look3d-contrast.spec.ts`, floor 18 (ran) |
| 63 item 4 hit flash, tints, sticking arrows, Keg shake | Met | `tint.ts`, `stick.ts`, `shake.ts`; `look3d-towers.spec.ts:78-87` |
| Keg fix, Fire Arrows, Tar Barrel, Guards, Barricade redrawn | Met | `specials.ts`; `look3d-specials.spec.ts` (ran) |
| 61 limit: parity grows to all six towers and every enemy kind | Partly | Finding 1 |
| Frame time holds iPhone target with the cast | Not shown | Finding 2 |

## Findings

1. **Should fix: parity covers six towers, the Keg and the Tar Barrel, but
   only Goblins.** `e2e/look3d-parity.spec.ts:60-100` plays `CAST_LEVEL`,
   which sends Goblins only (`castScenario.ts:18-19`). The scope limit says
   "every enemy kind". Wolf, Troll, Shieldbearer, Harpy and the bosses, the
   Fire Arrows, Guards and Barricade have no Classic-versus-3D event-record
   comparison. `look3d-enemies.spec.ts` checks drawing only. Reading found no
   path from drawing to rules, so the risk is low, but the check is not there.
2. **Should fix: no frame-time record for the cast.** The frame tables
   (`docs/review/m63-world/frames.json`, `m63-specials/frames.json`,
   `m61b/measurements.json`) use 18 Longbows or six towers with Goblins. The
   archer, Musketeer and cast notes give none. The gunners (2,816
   triangles each), four Guards, the 3,659-triangle Grumblemaw and the mixed
   wave are not timed. The scope asks for the iPhone target "with 40 enemies
   and 18 towers" for each item. The Specials' numbers are real and match
   `frames.json` (7.7 ms median with all three, worst frame 39.9 ms, once),
   but at 844 x 390 and six Longbows only.
3. **Should fix: no test for the label lift in the last commit.** `842f73a`
   (`draw/specials.ts:95-103`, `GameScene.ts`) lifts a Special's result label
   above the blast. It changes no test and the Specials pictures predate it:
   all show "8 hit" on the blast. The README's weak point ("hit label covers
   the middle of the blast") is now out of date.
4. **Note: the Painted-state list is stale and has open lines.**
   `docs/review/m61b/README.md` still says Musketeer stand only, Barricade
   and Guards "No", tints "No", Keg "No camera shake". Those were done later.
   Three lines were never closed: the unlocked-tower dashed square (the
   Phaser `dynamic` layer is hidden in 3D, `GameScene.ts:1095`), a tower
   dragged faint, and move keeps aim ("Not checked"). Feathered plumage and
   the quill turn remain "No".
5. **Note: no recorded answer to the archer question.** The archer notes say
   nothing else of the cast starts until Kyle answers. DECISIONS has his
   choice of style and size, but no entry for the bolder archer as built, and
   the cast followed. It may have been answered in chat; I could not check.
6. **Minor: contrast numbers in the notes are stale.** After the world merge
   the spec prints higher night figures (Musketeer night grass 41.8, notes
   31.8; Barricade night 27.1, notes 19.9). The floor holds with more room.
   Meadow only; Riverbend and Switchback are unmeasured, as the notes say.
7. **Minor: a few disposals are missed.** `Specials.destroy`
   (`specials.ts:606-617`) removes zone groups from the scene first, so the
   final scene traverse (`view.ts:1541-1549`) skips them. Their band
   geometries, the shared plane and ring geometries and the barrel's
   geometry and materials are never disposed. `release` (`figures.ts:72`)
   leaves each figure's cloned materials (`ownSkins`) alone. Figures and
   zone views are pooled, so this is bounded and does not grow in play;
   `renderer.forceContextLoss()` (`view.ts:1552`) frees the GPU side.
8. **Minor: the Keg-fix test covers the Keg only.** The notes say a boss
   arriving or going down had the same fault and the same fix; no test
   holds that. `size.test.ts` checks the Goblin's 1.4 and not the other
   enemies, which all use `ENEMY_UNIT`.
9. **Note: per-Special cost is shown only as medians.** The Specials add
   nothing visible to medians. The 39.9 ms worst frame was not traced
   (the notes say so, and guess a shader compile).

## Not checked

- iPhone, Safari, Firefox, a real GPU: not here, as the notes say too.
- The full browser suite; only 20 look3d tests ran, one worker.
- Riverbend and Switchback for the cast and the Specials.
- Frame time: I did not re-measure; I compared the notes with `frames.json`.
- Video files (.mp4) and most of the pictures; I viewed nine.
- Model triangle and byte counts, beyond the size check.
- Whether `m63Frames.ts` and the review scripts reproduce the pictures.

Co-Authored-By: Claude Sonnet <noreply@anthropic.com>
