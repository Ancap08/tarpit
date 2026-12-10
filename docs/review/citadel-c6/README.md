# Citadel step C6: moving water, glow and spray (level 31)

Branch `citadel-c6`, cut from `origin/main` 2c57740. Not pushed.

## What was built

All of it is in `src/game/look3d/citadel/ambience.ts` (new, made by code: no
downloads, no new GLB, no new dependency), wired in by `src/game/look3d/view.ts`.
Level 31 only; every other board gets `ambience: null`.

| Piece | What it is | Draws |
| --- | --- | --- |
| Stream | Riverbend's `Water` (same material, ripple map and drift) on the ravine floor, between the banks, under the bridge | 1 |
| Waterfall | A curtain from a culvert arch in the wall's foot west of the bridge, falling to the stream (the fall of picture rounds three and four) | 1 |
| Foam | White strips along both banks, rings and wakes round the bridge piers, a ring at the fall's foot; drifts with the water | 1 |
| Spray | 9 camera-facing puffs rising off the fall's foot (additive) | 1 |
| Flames | A small teardrop flame in each of the art's 33 braziers and 10 gatehouse cressets (found from the kit's coal colour, not placed by hand), flickering in the shader | 1 |
| Warm patches | 75 additive quads: under each free-standing brazier, on the wall face under each wall brazier, on the drum under each cresset | 1 |

No point lights, no shadows from any of it. Everything is timed in sim ticks
(the fixed effect clock Riverbend's water uses), so it holds still while the
game is paused and draws the same picture each time in a test.

## How each scope line is met

- **Water flows under the bridge and reads as water at phone size.** Upright
  and desktop show the stream east and west of the bridge. From the sideways
  camera the near lip hides the ravine floor, so the waterfall is what reads as
  water there; it shows from all three cameras. See `contact-*.jpg`,
  `before-after-*.jpg` and the recordings.
- **Spray where the art gives a reason; foam where water meets rock.** Spray at
  the fall's foot only (the piers' feet are hidden from every camera, so pier
  spray was built, seen to be invisible and removed). Foam on the banks, the
  piers and the fall's foot.
- **Flames that flicker and warm patches; no washing out of marks, rings, bars
  or the gate plate.** Flames are 4.6 x 14 px with colours about 1.15, just
  over the bloom threshold, so they glow without blobbing. The patches sit on
  stone, never on a build cell or the road. The sight test now also casts at
  the flames, the fall and the spray: no cell top and no road point is hidden
  (upright and sideways, both settings, GPU and `PW_GPU=0`).
- **Reduced motion and pause, as Riverbend.** Riverbend's 3D water keeps
  flowing under reduced motion; only wind sway stops. Here: the stream, the
  fall and the foam flow; the flames hold still (no flicker); there is no
  spray. Pause: nothing moves, because every effect is timed in ticks.
- **Light setting order: spray, then foam motion, then flicker.** The light
  setting drops the spray (the grade/bloom was already off on light). When the
  speed gauge still finds the light setting too slow, each further step sheds
  the foam's motion, then the flicker (`view.shedNext()`, a readout line
  "foam off at N s", "flicker off at N s"). Choosing a setting resets the
  steps. See `light-*.jpg`.
- **Deterministic tests stay deterministic, with real margins.** No pin was
  loosened. Contrast (outside/yard) now, against pins:
  - GPU: upright full 41.2/56.1, light 37.7/51.7; sideways full 41.4/53.3, light 38.2/49.7. Pins 36/46, 33/46, 37/48, 34/44 (C5 recorded upright full 41.4/56.3).
  - `PW_GPU=0`: upright full 41.2/55.8, light 37.6/51.3; sideways full 41.1/53.1, light 37.7/49.1.
  - Sight: every cell 63 or 64 of 63 or 64 points seen, road hidden none, yard seen from 158.1 (upright) and 90.8 (sideways), unchanged.
- **Other boards unchanged.** Meadow, Pass, Riverbend and Switchback, upright and
  sideways, captured on main and on this branch: 0 differing pixels in all 8.
  `e2e/look3d-boards.spec.ts` now asserts `ambience` is null on them. The
  Classic level 31 and levels 32 to 35 do not use the citadel art and are
  covered by the unchanged e2e and screenshot suites.

## Tests added

- `src/game/look3d/citadel/ambience.test.ts` (8): the shed order; stream inside
  the ravine; piers on the bridge line; the fall's lip and foot; the fall more
  than 2 cells from every build cell and the road; one flame per brazier and two
  per gatehouse from the kit's real vertex order.
- `e2e/look3d-citadel-art.spec.ts`, three new tests (not `@smoke3d`): the
  effects on full, light's shed of spray, `shedNext` shedding foam motion then
  flicker, stillness without ticks; reduced motion; live play where the gauge
  steps full graded -> full -> light [spray] -> [spray, foam] -> [spray, foam,
  flicker]. The existing `@smoke3d` sight test covers the new standing pieces.

## Performance (this Mac, busy wave: 40 enemies, 6 towers)

Two measures. "Unthrottled" turns off vsync (`UNLOCK=1 MODE=busy` in
`scripts/art/citadel/c6Capture.spec.ts`) so a frame's time is its cost; the
game walks at 60 ticks a second. Two runs each, both shown; triangles are the
median sample (they vary a little with enemy poses).

| View, setting | main: tris / draws / median / 95th (ms) | C6: tris / draws / median / 95th (ms) |
| --- | --- | --- |
| Upright, full | 296.0k / 327 / 3.7, 3.7 / 8.4, 8.8 | 297.6k / 332 / 4.0, 4.0 / 8.2, 8.1 |
| Upright, light | 285.8k / 293 / 1.9, 1.9 / 2.2, 2.2 | 287.2k / 298 / 2.0, 2.0 / 2.3, 2.4 |
| Sideways, full | 295.2k / 327-328 / 3.9, 3.9 / 12.1, 12.0 | 296.8k / 334 / 4.3, 4.1 / 12.7, 12.2 |
| Sideways, light | 283.5k / 294 / 2.2, 2.2 / 2.6, 2.6 | 285.0k / 299 / 2.2, 2.2 / 2.6, 2.7 |

The repo's own `@nightly` busy-wave test (vsync on, so it reads the 60 Hz
frame): main 16.6-16.7 ms median, 18.0-19.0 ms 95th; C6 16.7-16.8 ms median,
17.7-18.3 ms 95th, on both settings and both views. Raw files in `perf/`.

**Added cost:** about 1.6k triangles and 5 to 7 draw calls (one per piece;
the spray is hidden on light), +0.1 to +0.4 ms median on full and about +0.1 ms
on light on this Mac; no change in the 95th beyond run-to-run noise.

Not measured on the iPhone. The reference there (sideways full 372k triangles,
17.0/26.0 ms; upright 17.0/19.0 ms) leaves 0.4 % more triangles and ~2 % more
draws to absorb.

## Sizes

- No GLB changed: citadel art 599,056 bytes of its 754,992 budget (unchanged);
  tier one's own pieces unchanged at 151 KB.
- 3D look 7.09 MB of 10 MB (`dist/assets/look3d` 7,304 KB vs 7,292 KB on
  main). The look3d chunk grows 12.3 KB raw, 4.1 KB gzip.
- `npm run check:size` passes.

## Files here

- `recording-upright-390x844.mp4`, `recording-sideways-844x390.mp4`: H.264,
  12.0 s, 30 fps, full setting, mid-game with enemies crossing the bridge.
  Encoded at device pixels (780x1688 and 1688x780, the phone's 2x).
- `contact-upright.jpg`, `contact-sideways.jpg`: 8 frames, 1.5 s apart.
- `light-upright.jpg`, `light-sideways.jpg`, `light-desktop.jpg`: full, light
  (no spray, no bloom) and stepped all the way down (foam and flames still).
  The foam's and flicker's loss is motion, so the third still looks like the
  second; the recording and the e2e test show the difference.
- `before-after-*.jpg`: main and C6 at the same tick, full setting.
- `perf/`: busy-wave JSON for both builds, the `@nightly` output, and the
  effect states on each setting.

Remake: `MODE=stills|record|busy OUT=<dir> npx playwright test -c scripts/art/citadel/c6-capture.config.ts`
against a running preview on 4173, then `python3 scripts/art/citadel/c6_sheets.py <after> <before> <out>`.

## Not verified

- On a real iPhone: the look of the water and flames at phone size, and the
  frame times. Everything above is this Mac (Metal) and headless Chromium.
- That the stream reads as water from the sideways camera: it mostly does not,
  because the ravine floor is hidden there; the fall carries it.
- The automatic step past light in live play is checked with forced slow
  frames, not on a slow device.

## Owner decisions

1. **The waterfall.** Not in the C6 brief by name; I brought back the fall from
   picture rounds three and four so water reads from the sideways camera
   without raising the water (which would hide Specials and shots landing on the
   ravine floor). It is one mesh and removable.
2. **The shed ladder.** Read as: the light setting drops the spray; past that,
   automatic stepping sheds foam motion, then flicker. A player who picks light
   by hand keeps foam motion and flicker. If light should drop all three, it is
   a one-line change in `shedOf`.
3. **Spray at the fall only**, not at the piers (hidden from every camera).
4. **The water colour**: Riverbend's material with a darker, greener deep
   (`#2c7286` against Riverbend's `#3f86ad`) and shallow (`#73b2b6` against
   `#86c6c8`), to sit in a shadowed ravine of grey stone.
