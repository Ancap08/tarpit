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
  - GPU (after the owner's review): upright full 41.4/56.3, light 37.7/51.7; sideways full 41.5/53.6, light 38.2/49.7. Pins 36/46, 33/46, 37/48, 34/44 (C5 recorded upright full 41.4/56.3).
  - `PW_GPU=0` (after the owner's review): upright full 41.2/55.8, light 37.6/51.3; sideways full 41.4/53.3, light 37.7/49.1.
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

**Added cost on this Mac:** about 1.6k triangles and 5 to 7 draw calls (one
per piece; the spray is hidden on light). Frame time: not measurable beyond
run-to-run noise. The table's differences (-0.3 to +0.4 ms) are within what two
runs of the same build differ by; the checker's interleaved re-runs found the
same (C6 minus main, full: +0.2, +0.1 upright, -0.3, +0.3 sideways). A Mac's
GPU does not show what a phone's pays for, so this says little about the phone.

### On the owner's iPhone (`?perf=1`, level 31, read by Kyle)

| View | Before C6 | With C6 (ed4ccb4) |
| --- | --- | --- |
| Sideways, full | about 17 ms median | 19.0 ms median, 26.0 ms 95th, 327k triangles |
| Upright, grade stepped off | | 16.0 ms median, 22.0 ms 95th |

The earlier reference (sideways full 372k triangles, 17.0/26.0 ms; upright
17.0/19.0 ms) was read on another day, at another moment of play.

### What the effects cost a GPU: pixels shaded (a phone's cost proxy)

A phone's GPU pays per pixel shaded, and most for see-through layers stacked on
one pixel. `BoardView.ambienceCoverage()` (test support, ambience.ts
`coverage`) draws each effect group off screen with a counting material over
the rest of the picture's depth and counts every fragment that passes the
depth test (overlaps counted each time), at the canvas's own size (2x, the
iPhone's cap). Same mid-game moment as the stills (six towers, 16 enemies);
`MODE=cover` in `c6Capture.spec.ts`; raw files in `perf/cover/`.

Sideways 844 x 390, full setting (canvas 1,316,640 px; the rest of the picture
shades 1,341,333 fragments, 1.02 per pixel):

| Group | Kind | Fragments before cuts | After | Deepest stack |
| --- | --- | --- | --- | --- |
| Stream | opaque | 2,590 | 2,590 | 1 |
| Fall | opaque | 8,840 | 8,840 | 2 |
| Foam | blended | 5,366 | 5,366 | 2 |
| Spray | blended (additive) | 8,173 | 5,324 | 5 -> 4 |
| Flames | opaque | 450 | 450 | 1 |
| Warm patches | blended (additive) | 5,813 | 4,480 | 2 |
| **All effects** | | **31,232 (2.37 % of the canvas)** | **27,050 (2.05 %)** | |
| **Blended effects** | | **19,352 (1.47 %)** | **15,170 (1.15 %)** | |

Other views, all effects / blended effects, fragments as a share of the canvas,
before -> after the cuts:

| View, setting | All effects | Blended effects |
| --- | --- | --- |
| Sideways 844 x 390, light | 1.75 % -> 1.65 % | 0.85 % -> 0.75 % |
| Sideways 667 x 375, full | 2.80 % -> 2.43 % | 1.71 % -> 1.34 % |
| Sideways 667 x 375, light | 2.05 % -> 1.95 % | 0.96 % -> 0.86 % |
| Upright 390 x 844, full | 5.55 % -> 5.16 % | 2.63 % -> 2.24 % |
| Upright 390 x 844, light | 4.97 % -> 4.79 % | 2.06 % -> 1.88 % |

The effects' CPU work each frame (`pose`: offsets and the spray's nine cards)
measures under 1 µs.

**What this says.** Sideways, the effects shade about 27k to 31k pixels' worth a
frame, 2 % of the picture, and their see-through layers about 1 %. That is too
little fill to cost a phone 2 ms; by this proxy the effects are not what moved
the sideways median from about 17 to 19 ms. I did not find another cost in the
effects either: +6 draws, +1.6k triangles, no shadow-pass work, no lights, no
per-pixel loops (the flicker is three sines in the vertex shader, and one
multiply per pixel), five more shader programs compiled once at load. Likely
candidates outside the effects: the moment of play and the number of enemies
on screen (327k triangles against 372k in the reference), and the phone's
thermal state. Not proven: only the phone can say.

**What was cut** (`ambience.ts`), the biggest blended layers sideways:
- The spray's cards and the warm patches were squares around a round soft
  picture; they are now twelve-sided fans just round the circle, so the square's
  empty corners (about a fifth of each card) are not shaded. The spray's cards
  also stop where its picture has faded under 3 % (its outer 12 %).
- Result: blended effect fragments -22 % sideways (19.4k -> 15.2k), spray -35 %,
  patches -23 %; the spray's deepest stack 5 -> 4.

Not cut, and why: the fall is opaque (one layer, no blending) and is the
approved look; the foam is mostly hidden by the near lip sideways (5.4k
fragments); the stream is opaque and mostly hidden sideways.

**The look.** Unchanged to the eye (`cut-upright.png`, `cut-sideways.png`, the
same moment before and after). Pixel check against the same stills: sideways
full, 192 of 1.3M pixels differ by more than 4 levels of 255 and 63 by more
than 8, all along the fall's edge where the spray's card rim used to meet it;
upright full 77 and 17; on light (patches only) at most 41 pixels by more than 4.

**Reading each group's cost on the phone.** `&fxoff=` leaves groups out of the
picture for the visit: `stream`, `fall`, `foam`, `spray`, `flames`, `patches`,
or `all`, comma separated (for example `?perf=1&fxoff=all`). The `?perf=1`
readout shows a line `fx off: ...` when it is on. Test support only: no menu
offers it. To settle where the 2 ms went: on level 31 sideways at one moment,
read the median with no switch, then with `&fxoff=all`; if they match, the
effects are not the cost.

## Owner's review: the fall and the stream toned down

The owner kept the waterfall but found it close to pure white, pulling the eye
from the road. Changes, all in `ambience.ts`:

- **Fall:** its picture is now pale streaks over the stream's blue-green
  (`#7fa8ab` with `#c4d8d8` and `#4d7c84` streaks, was `#c9e2e6` with white).
  Its colours run 0.6 at the lip to 0.95 at most below (they ran up to 1.1, over
  the bloom threshold), and it is shaded toward its edges (0.72 at the edge) so
  it reads round. It no longer blooms.
- **Spray:** colour `#7d9396` (was `#c8d6da`), a faint mist.
- **Foam:** colour `#b4c6c7` (was `#dfe8ea`).
- **Stream:** it was more saturated than the shaded stone round it could
  carry: mean chroma C* 22.5 upright against the stone's 9 to 11. Brought
  toward the stone: deep `#3a5f67` (was `#2c7286`), shallow `#7f9a9c` (was
  `#73b2b6`), glint `#dfeae9`. Now C* 16.8 upright, 15.1 desktop, darker by about
  10 L*; still reads as water.

Measured on the full-setting stills at the same tick (`perf/tone-measure.json`,
`scripts/art/citadel/c6_measure.py`). CIE L*. The fall's pixels are where the
picture differs from the same moment with the fall and its spray hidden; the
first cut's figures include its bloom halo.

| View | Fall mean L*, before -> after | Fall peak L* | Fall 99th | Near-white share of picture (all channels >= 245) | Near-white px in fall | Foam mean / 99th L* |
| --- | --- | --- | --- | --- | --- | --- |
| Upright | 69.0 -> 62.1 | 100 -> 84.5 | 100 -> 79.1 | 0.386 % -> 0.127 % | 3,410 -> 0 | 72.6 / 98.8 -> 61.7 / 79.7 |
| Sideways | 70.9 -> 59.8 | 100 -> 81.5 | 100 -> 77.0 | 1.262 % -> 0.873 % | 5,111 -> 0 | 80.2 / 99.7 -> 68.0 / 80.7 |
| Desktop | 72.2 -> 61.0 | 100 -> 81.0 | 100 -> 76.9 | 0.616 % -> 0.417 % | 2,032 -> 0 | 72.3 / 97.0 -> 61.6 / 79.4 |

(The "before" fall mean is its body, pixels changed by more than 40; over all
its changed pixels, halo and hidden stone included, it was 51 to 52.)

For comparison, at the same moment: the road's cream averages L* 85 to 87, its
brightest tenth 95; the snow averages 90 to 96, its brightest tenth 100. The
fall now peaks at 81 to 85 and averages about 61, clearly under both. The
near-white left in the picture is the snow and effects; none is in the fall.
The foam's peak still reads 99 to 100 because of a handful of stray pixels a
moving effect draws differently between the two captures, so the 99th
percentile is the figure. Sideways, where the fall is the only water in view,
it still reads plainly (`tone-sideways.jpg`). See `tone-*.jpg` for the first
cut against the toned version from each camera.

The light-setting ladder is as built (the owner's decision 2 below).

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
- `before-after-*.jpg`: main and C6 (toned) at the same tick, full setting.
- `cut-upright.png`, `cut-sideways.png`: before and after the phone cuts
  (twelve-sided spray cards and patches), full setting.
- `tone-*.jpg`: C6's first cut and the toned-down fall and stream.
- `perf/`: busy-wave JSON for both builds (measured on the first cut; the
  toning changed colours only, not meshes or draws), the `@nightly` output,
  the effect states on each setting, and `tone-measure.json`.

Remake: `MODE=stills|record|busy OUT=<dir> npx playwright test -c scripts/art/citadel/c6-capture.config.ts`
against a running preview on 4173, then `python3 scripts/art/citadel/c6_sheets.py <after> <before> <out> [<first cut>]`
and `python3 scripts/art/citadel/c6_measure.py <dir> ...`.

## Not verified

- On a real iPhone: the look of the water and flames at phone size, and the
  frame times. Everything above is this Mac (Metal) and headless Chromium.
- That the stream reads as water from the sideways camera: it mostly does not,
  because the ravine floor is hidden there; the fall carries it.
- The automatic step past light in live play is checked with forced slow
  frames, not on a slow device.

## Owner decisions

1. **The waterfall.** Decided: kept, toned down (above).
2. **The shed ladder.** Decided: stays as built. The light setting drops the
   spray; past that, automatic stepping sheds foam motion, then flicker.
3. **Spray at the fall only**, not at the piers (hidden from every camera).
4. **The water colour**: Riverbend's material, greyed toward the ravine's stone
   after the owner's review (deep `#3a5f67`, shallow `#7f9a9c`, against
   Riverbend's `#3f86ad` and `#86c6c8`). Open if the owner wants it bluer or greyer.
