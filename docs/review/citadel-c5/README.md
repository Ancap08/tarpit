# Citadel step C5: tier one's art on level 31

Level 31 (Rent Overdue, `?owner=1`) in the 3D look now shows round five's
look A: the walls, gatehouse, bastions, terraces, ravine and bridge, the
four houses in the yard, the tiers above and the mountain backdrop. The
relief, the cameras and the rules are unchanged. Levels 32 to 35 and every
other board are unchanged.

All stills are from the running game (a production build, Chrome on this
Mac's GPU), except round five's, which are Blender renders copied for
comparison from `docs/review/citadel-stills/round-5` (worktree
`tarpit-citadel`, read only).

## What was built

| Part | Where |
|---|---|
| Blender export of round five's scene, game mode | `scripts/art/c5_citadel_art.py`, `scripts/art/citadel/citadel_scene.py` (round five's `citadel_r5.py`, with a game mode), `stills_kit.py`, `citadel_plan.py`, `relief31.py`, `frames.json` |
| GLB packer: colours as bytes, flat meshes welded without normals, placements as accessors | `scripts/art/citadel/glb_pack.py` |
| The shared citadel kit (kit pieces, the Pass pieces tier one uses, two backdrop peaks) | `assets/art-3d/citadel-kit.glb`, 408,532 bytes |
| Tier one's own pieces, the rough tiers behind it, and where each kit piece stands | `assets/art-3d/citadel-t1.glb`, 190,524 bytes |
| Loading the layout file beside the kit | `src/game/look3d/assets.ts` |
| Drawing the art: one material, pieces instanced in 6 x 6 cell patches, shadows only near the board | `src/game/look3d/citadel/art.ts` |
| Level 31's own light: stronger sky light, a fill light from the camera's side, haze further off, the art drawn brighter (fix pass) | `src/game/look3d/citadel/look.ts`, `src/game/look3d/view.ts` |
| The painted ground: turf, snow, cliff-top rims, and the road the whole way, through the gate and across the yard | `src/game/look3d/citadel/paint.ts` |
| The bridge's road and the cell outlines | `src/game/look3d/citadel/mesh.ts` |
| The gate in timber, whole, worn, broken and fallen | `src/game/look3d/citadel/gate.ts` |
| Test hooks: rays at the art and the relief; drawn colours at board points | `src/game/look3d/view.ts` (`citadelSight`, `drawnColours`) |
| Browser tests | `e2e/look3d-citadel-art.spec.ts` |
| Size tests | `src/game/look3d/citadel/art.test.ts`, `scripts/size-budget.ts` (a "Citadel level 31 art" line in `check:size`) |
| Review captures and sheets (by hand, not in the suite) | `scripts/art/citadel/c5Capture.spec.ts`, `c5-capture.config.ts`, `c5_sheets.py`, `road_contrast.py`, `look_measure.py` |

To rebuild the art: `/Applications/Blender.app/Contents/MacOS/Blender -b
--factory-startup -P scripts/art/c5_citadel_art.py`. The export is
deterministic: two runs gave the same bytes.

## Stills

| File | What |
|---|---|
| `compare-upright-390x844.jpg` | Round five, the game on full, the game on light; round five's set-up (6 towers, 18 enemies, gate fallen) |
| `compare-sideways-844x390.jpg` | The same, sideways |
| `game-upright-780x1688-full.jpg`, `-light.jpg` | The game upright at twice phone size |
| `game-sideways-1688x780-full.jpg`, `-light.jpg` | The game sideways at twice phone size |
| `game-desktop-1280x800-full.jpg`, `-light.jpg` | The desktop |
| `game-bare-*.jpg` | Before the first wave, no figures |
| `yard-road-upright.jpg`, `yard-road-sideways.jpg` | The yard's road close: round five; the game with the same set-up; the game before the first wave |
| `gate-upright.jpg`, `gate-sideways.jpg` | The gate whole, broken (30% HP) and fallen |
| `marks-place-*.jpg`, `marks-select-*.jpg` | A Longbow being placed on the knoll (reach and cell mark); the Cannon on the top terrace selected |
| `busy-wave-*.jpg` | 40 enemies and 6 towers, full setting |
| `fixes-before-after-upright.jpg`, `-sideways.jpg` | Fix pass, before (c507028) and after, no figures: the yard's road; the tier-two cliff's foot (x + y = 168); the wall-foot cell marks |
| `reach-rings-sideways.jpg` | Fix pass: the Fire Pot's reach at (24, 8) and the Mortar's at (29, 6) over the terraces' lips, sideways |
| `other-boards-unchanged.jpg` | Meadow, Riverbend, Switchback and the Pass, upright and sideways, from this branch |
| `capture/frames.json` | The game's camera and view rects for these stills |
| `capture/busy.json`, `capture/busy-grey-main.json` | Busy-wave measures: this branch, and main's grey board |

## Differences from round five, and why

- **Yard road (owner's decision 2).** Round five laid a pale paving strip
  and a ribbon in the yard; from the upright camera it read weaker than the
  road outside. The game paints the road with the same bands, colour and
  centre dashes the whole way, through the passage and across the yard. In
  the yard the snow keeps further off it and the turf beside it is trodden
  darker. Copies standing on tier two cast no shadows, so the wall's and
  drums' shade no longer falls on the yard's road (fix pass). Nothing new
  stands on the yard: the yard's road is in sight from 158.1 px past the
  gate upright and 94.8 px sideways, the same as round five's art.
- **The gate leaf** is the game's own gate (it has to fall and break), now
  drawn in round five's gate timber with three iron bands, not round five's
  Blender leaf.
- **Backdrop peaks.** Only two peak kinds (`PeakSaddle`, `PeakHorn`), as
  round five's byte count assumed; its stills placed five kinds.
- **The Cottage** on tier two is `HouseB` (one house kind fewer to ship).
- **Not exported:** tufts, mist, round five's cell marks and road ribbons
  (the game draws its own cell outlines, marks and bridge road), and the
  figures (the game's own).
- **Light and colour.** The game's day light, colour grade and haze colour
  are shared by every board and unchanged. On level 31 only (fix pass,
  `citadel/look.ts`): the sky light is 1.35 times stronger, a fill light
  stands low on the camera's side (it lights the walls' faces, which are in
  the sun's shade on this board), the haze starts and ends 1.6 times further
  off, the art's pieces are drawn 1.1 times and its ground 1.18 times
  brighter than their colours, and the snow is painted a little greyer so
  it does not burn out. See "Light and colour" under Measures for numbers.
- **Shadows.** Only pieces on the board or within a cell of it cast
  shadows; the Pass kit's houses, trees and rocks cast them on the full
  setting only; the tiers behind tier one cast none. Trees thin on the light
  setting, as on the other boards.
- **No water, glow or spray** (owner's decision 3): the ravine floor is plain
  and still.

## Measures

### Sizes (bytes)

| | Built | Round five's figure | Cap |
|---|---|---|---|
| `citadel-kit.glb` + `citadel-t1.glb` | 599,056 | 754,992 | 754,992 (`check:size`) |
| Kit pieces (mesh data) | 59,432 | 163,744 | |
| Tier one's own and the tiers behind (mesh data) | 151,236 | 168,396 | 250,000 (the layout file: 190,524) |
| Pass pieces (mesh data) | 231,604 | 297,116 | |
| Backdrop peaks (mesh data) | 97,972 | 125,736 | |
| 3D look in all (`check:size`) | 7,422,519 | | 10,000,000 |

The rest of the two files (about 58 KB) is glTF JSON and placement data.
`art.test.ts` pins the file sizes and holds each part to round five's
figure.

### Sight (rays from the camera, `citadelSight`)

The same samples as round five's check: 8 x 8 points on each cell top, the
road every 4 px to the gate, the yard's road every 2 px.

| | Upright | Sideways |
|---|---|---|
| Cell-top points the art hides that the grey relief shows | 0 on every cell | 0, except 1 corner point of (13, 5) |
| Road points to the gate hidden | 0 | 0 |
| Yard's road in sight from (px past the gate) | 158.1 (grey relief: 168.0) | 94.8 (grey: 94.8) |

The same on both settings. Sideways, a merlon takes one corner point of the
wall-foot cell (13, 5) while the grey relief hides a different one; the test
allows 1 point of 64 per cell and requires the art to show at least as many
points of each cell as the grey.

**The tests can fail (fix pass).** The first cell-top test counted the
wrong way round and could not fail. Each assertion was checked by adding a
box to the art (`solids` in `art.ts`), running the two `@smoke3d` sight
tests, then reverting:

| Box added | Upright | Sideways |
|---|---|---|
| 0.6 x 6 x 0.6 cells over cell (12, 6) | fails: 29 of 64 points of (12, 6) hidden | fails: 30 hidden |
| On the road at (22.5, 0.6, 13.25) cells | fails: road points hidden | fails: road points hidden |
| On the yard's road at (7.8, 2.0, 1.25) cells | fails: yard in sight from 252.9 px (limit 158.1) | fails: 223.3 px (limit 94.8) |
| None | passes | passes |

### Road contrast (CIE76 colour difference, drawn pixels)

The road's centre against the ground 36 px to its side, level with it and in
sight; the median. Every 12 px outside the wall; every 3 px in the yard
(fix pass: 41 yard samples upright, 63 sideways). Before the first wave, no
figures. Before = c507028 (Mac GPU), after = this branch on the Mac's GPU
and in software (`PW_GPU=0`), and the pin in
`e2e/look3d-citadel-art.spec.ts`:

| | Outside: before | after GPU / software | pin | Yard: before | after GPU / software | pin |
|---|---|---|---|---|---|---|
| Upright, full | 39.4 | 40.4 / 40.6 | 36 | 32.2 | 52.0 / 51.5 | 46 |
| Upright, light | 35.6 | 37.4 / 37.3 | 33 | 34.3 | 51.7 / 51.3 | 46 |
| Sideways, full | 41.6 | 41.3 / 41.0 | 37 | 45.6 | 52.5 / 52.6 | 47 |
| Sideways, light | 37.5 | 38.6 / 38.2 | 34 | 41.9 | 48.9 / 48.7 | 44 |

Pins are about 10% under the lower of the two. The test also requires the
yard's road to read at least as plainly as the road outside; it does in all
four.

The same measure on the stills (`scripts/art/citadel/road_contrast.py`, no
sight test, so figures and their shadows count):

| | Outside | Yard |
|---|---|---|
| Round five, upright (with figures) | 37.9 | 15.8 |
| Game, upright, same set-up, full: before / after | 24.8 / 29.4 | 22.6 / 21.6 |
| Round five, sideways (with figures) | 39.0 | 24.0 |
| Game, sideways, same set-up, full: before / after | 28.6 / 29.2 | 32.4 / 24.4 |

With figures on it the yard's road is mostly figures in this set-up (22
samples); the bare-road figures above are the ones the test pins.

### Light and colour (fix pass)

Median colour (sRGB, and CIE L*) of the outside road, the turf 40 px beside
it, and the outer wall's face along the yard; and the mean of the board's
area. Round five's still, and the game on full with round five's set-up,
before (c507028) and after (`scripts/art/citadel/look_measure.py`):

| Upright | Round five | Before | After |
|---|---|---|---|
| Road | (210, 206, 191) L* 82.7 | (147, 149, 149) 61.6 | (177, 180, 177) 73.2 |
| Turf | (117, 123, 98) 50.6 | (104, 106, 79) 44.0 | (110, 116, 94) 47.8 |
| Wall stone | (83, 92, 101) 38.4 | (41, 48, 49) 19.4 | (80, 83, 87) 35.0 |
| Board mean | (124, 128, 118) 52.9 | (102, 102, 88) 42.8 | (116, 117, 108) 48.9 |

| Sideways | Round five | Before | After |
|---|---|---|---|
| Road | (234, 231, 204) L* 91.2 | (156, 159, 156) 65.3 | (209, 189, 159) 77.6 |
| Turf | (121, 125, 98) 51.5 | (104, 107, 80) 44.3 | (115, 119, 98) 49.2 |
| Wall stone | (87, 95, 105) 40.1 | (45, 50, 52) 20.4 | (97, 100, 104) 42.2 |
| Board mean | (101, 104, 99) 43.7 | (82, 81, 70) 34.2 | (98, 99, 92) 41.6 |

Before the first wave (no figures) the painted road is cream, (255, 234,
198) L* 93.4 upright. What is left of the gap is shared with every board
and was not changed: upright, the road samples lie mostly in the figures'
long shadows, cast by the game's low day sun (`sky.ts`, 34 degrees up) and
tinted blue by its sky light, where round five's Blender sun stood higher;
the haze colour (`sky.ts` `haze`, 0xBFD2C6) and the colour grade
(`grade.ts`) are the game's own.

### A busy wave: 40 enemies, 6 towers (round five's six), this Mac

Triangles drawn per frame (camera and shadow passes), and the frame gaps the
game's gauge measures over 8 to 10 seconds on the live loop.

| | Triangles | Draw calls | Median frame | 95th percentile |
|---|---|---|---|---|
| Grey board on main, upright and sideways, full | 245,175 | 207 | 16.6 to 16.7 ms | 17.6 to 17.9 ms |
| Grey board on main, light | 245,160 to 255,542 | 318 | 16.7 ms | 17.7 to 18.0 ms |
| Art, upright, full | 293,024 | 314 | 16.7 ms | 17.5 ms |
| Art, upright, light | 279,939 to 290,321 | 408 | 16.7 ms | 17.4 ms |
| Art, sideways, full | 319,241 | 353 | 16.7 ms | 18.6 ms |
| Art, sideways, light | 302,196 to 312,578 | 447 | 16.7 ms | 18.5 ms |
| Owner's iPhone, grey board (reference) | 234k | | 17 ms | |

The art adds 14% to 30% to the grey board's triangles (round five estimated
15% to 24%). The first build drew 645k; see DEVLOG.md. This Mac draws every
frame inside its 60 Hz display, so its frame times show only that it keeps
up; they say nothing about the iPhone.

## Tests

`e2e/look3d-citadel-art.spec.ts`, upright 390 x 844 and sideways 844 x 390,
both settings:

- `@smoke3d` the art hides no more of any cell top than the grey relief (at
  most 1 point of 64), no road to the gate, and no more of the yard than
  round five (158.1 and 94.8 px);
- `@smoke3d` the road and the yard's road against the ground beside them,
  pinned about 10% under the figures above, and the yard at least as plain
  as the outside road;
- every cell builds by tap on the art;
- `@nightly` the busy wave: 40 enemies, 6 towers, under 340k triangles and a
  median frame gap of at most 19 ms on both settings.

The existing level 31 3D tests (`e2e/look3d-citadel.spec.ts`: builds on
every cell by tap and plays to the result, upright, sideways and desktop;
bars, effects, Specials, reach and marks on the ground's own height; the
gate plate and Repair clear of the cells) pass on the art unchanged.

The four other 3D boards, upright and sideways, drew pixel-identical stills
on main's build and on this branch (`c5Capture.spec.ts`, MODE=boards).

## Checks (2026-12-09, this Mac, after the fix pass)

| Check | Result |
|---|---|
| `npm run lint` | clean |
| `npm run typecheck` | clean |
| `npm test` | 190 files, 3,992 tests passed |
| `npm run build` | built |
| `npm run check:size` | passed: citadel art 599,056 of 754,992; 3D look 7,422,519 of 10,000,000; site 17,941,391 of 20,000,000 |
| `npm run check:assets` | passed |
| `PW_PORT=4173 npm run test:3d -- --retries=0` | 210 passed, 1 skipped (the C3 review stills, which need `CITADEL_REVIEW=1`), 0 failed |
| `PW_PORT=4173 npm run test:e2e -- --retries=0` | 2,610 passed, 82 skipped, 1 failed (16.5 min): see below |
| `@smoke3d` art tests with `PW_GPU=0` | 4 passed (values in the contrast table) |
| Other boards against main (de7d84d) | 8 stills (Meadow, Riverbend, Switchback, Pass; upright and sideways), 0 pixels differ |

The one failure in the full run was `e2e/look3d-world.spec.ts` "?was= turns
the ground and the motion back": the Meadow's draw calls read 57 on the
present look and 136 with `?was=`, the wrong way round. It passed in
`test:3d` and 24 times of 24 run alone (12 with `PW_GPU=1`, 12 without).
It draws the Meadow, whose stills are pixel-identical to main's; no code it
draws changed. Most likely the full suite's load made the view's
auto-quality step down before the first reading. Not fixed here.

## Not verified

- **The owner's iPhone.** No frame times on a phone. On this Mac the frame
  times are at the display's 60 Hz on both settings.
- **Safari / WebKit.** Only Chrome was run.
- **Levels 32 to 35** were not imaged: no code they use changed.
- **Classic** level 31 was not imaged: no Classic code changed.
- The light is closer to round five but not the same (see "Light and
  colour"); the remaining gap is in the shared day light and grade, which
  the owner would have to decide to change for every board.
