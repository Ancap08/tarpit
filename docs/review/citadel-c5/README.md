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
| The painted ground: turf, snow, cliff-top rims, and the road the whole way, through the gate and across the yard | `src/game/look3d/citadel/paint.ts` |
| The bridge's road and the cell outlines | `src/game/look3d/citadel/mesh.ts` |
| The gate in timber, whole, worn, broken and fallen | `src/game/look3d/citadel/gate.ts` |
| Test hooks: rays at the art and the relief; drawn colours at board points | `src/game/look3d/view.ts` (`citadelSight`, `drawnColours`) |
| Browser tests | `e2e/look3d-citadel-art.spec.ts` |
| Size tests | `src/game/look3d/citadel/art.test.ts`, `scripts/size-budget.ts` (a "Citadel level 31 art" line in `check:size`) |
| Review captures and sheets (by hand, not in the suite) | `scripts/art/citadel/c5Capture.spec.ts`, `c5-capture.config.ts`, `c5_sheets.py`, `road_contrast.py` |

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
| `other-boards-unchanged.jpg` | Meadow, Riverbend, Switchback and the Pass, upright and sideways, from this branch |
| `capture/frames.json` | The game's camera and view rects for these stills |
| `capture/busy.json`, `capture/busy-grey-main.json` | Busy-wave measures: this branch, and main's grey board |

## Differences from round five, and why

- **Yard road (owner's decision 2).** Round five laid a pale paving strip
  and a ribbon in the yard; from the upright camera it read weaker than the
  road outside. The game paints the road with the same bands the whole way,
  through the passage and across the yard. In the yard the snow keeps
  further off it, the turf beside it is trodden darker, and its earth is a
  little paler, because the wall's shade falls on it. Nothing new stands on
  the yard: the yard's road is in sight from 158.1 px past the gate upright
  and 94.8 px sideways, the same as round five's art.
- **The gate leaf** is the game's own gate (it has to fall and break), now
  drawn in round five's gate timber with three iron bands, not round five's
  Blender leaf.
- **Backdrop peaks.** Only two peak kinds (`PeakSaddle`, `PeakHorn`), as
  round five's byte count assumed; its stills placed five kinds.
- **The Cottage** on tier two is `HouseB` (one house kind fewer to ship).
- **Not exported:** tufts, mist, round five's cell marks and road ribbons
  (the game draws its own cell outlines, marks and bridge road), and the
  figures (the game's own).
- **Light and colour.** The game's day light and haze, not Blender's. The
  art came out about a third darker than round five's renders; its two
  materials are drawn 1.3 times brighter. The in-game picture is still a
  little darker and hazier than round five's (mean brightness of the board
  area: 102 against 123 upright, 86 against 110 sideways), and the outside
  road is less creamy.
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
| 3D look in all (`check:size`) | 7,421,840 | | 10,000,000 |

The rest of the two files (about 58 KB) is glTF JSON and placement data.
`art.test.ts` pins the file sizes and holds each part to round five's
figure.

### Sight (rays from the camera, `citadelSight`)

The same samples as round five's check: 8 x 8 points on each cell top, the
road every 4 px to the gate, the yard's road every 2 px.

| | Upright | Sideways |
|---|---|---|
| Cell-top points the art hides that the grey relief shows | 0 of 638 | 0 of 638 |
| Road points to the gate hidden | 0 | 0 |
| Yard's road in sight from (px past the gate) | 158.1 (grey relief: 168.0) | 94.8 (grey: 94.8) |

The same on both settings.

### Road contrast (CIE76 colour difference, drawn pixels)

The road's centre against the ground 36 px to its side, level with it and in
sight, every 12 px; the median. Before the first wave, no figures.

| | Outside the wall | Yard |
|---|---|---|
| Upright, full | 39.4 | 32.2 |
| Upright, light | 35.6 | 34.3 |
| Sideways, full | 41.6 | 45.6 |
| Sideways, light | 37.5 | 41.9 |

Upright on full, the yard's far end lies in the wall's shade: there the
yard reads at 82% of the outside road. Everywhere else it reads at least as
plainly.

Before and after, the same measure on the stills
(`scripts/art/citadel/road_contrast.py`, no sight test, so figures count):

| | Outside | Yard |
|---|---|---|
| Round five, upright (with figures) | 37.9 | 15.8 |
| Game, upright, same set-up, full | 24.8 | 22.6 |
| Game, upright, before the first wave | 40.7 | 26.5 |
| Round five, sideways (with figures) | 39.0 | 24.0 |
| Game, sideways, same set-up, full | 28.6 | 32.4 |
| Game, sideways, before the first wave | 40.4 | 34.0 |

With figures on it the game's outside road reads lower than round five's:
the game's road is less pale under the game's light.

### A busy wave: 40 enemies, 6 towers (round five's six), this Mac

Triangles drawn per frame (camera and shadow passes), and the frame gaps the
game's gauge measures over 8 to 10 seconds on the live loop.

| | Triangles | Draw calls | Median frame | 95th percentile |
|---|---|---|---|---|
| Grey board on main, upright and sideways, full | 245,175 | 207 | 16.6 to 16.7 ms | 17.6 to 17.9 ms |
| Grey board on main, light | 245,160 to 255,542 | 318 | 16.7 ms | 17.7 to 18.0 ms |
| Art, upright, full | 293,569 | 318 | 16.7 ms | 17.6 ms |
| Art, upright, light | 280,484 to 290,866 | 412 | 16.7 ms | 17.7 ms |
| Art, sideways, full | 319,786 | 357 | 16.7 ms | 18.0 ms |
| Art, sideways, light | 302,741 to 313,123 | 451 | 16.6 ms | 18.4 ms |
| Owner's iPhone, grey board (reference) | 234k | | 17 ms | |

The art adds 14% to 30% to the grey board's triangles (round five estimated
15% to 24%). The first build drew 645k; see DEVLOG.md. This Mac draws every
frame inside its 60 Hz display, so its frame times show only that it keeps
up; they say nothing about the iPhone.

## Tests

`e2e/look3d-citadel-art.spec.ts`, upright 390 x 844 and sideways 844 x 390,
both settings:

- `@smoke3d` the art hides no cell top, no road to the gate, and no more of
  the yard than round five (158.1 and 94.8 px);
- `@smoke3d` the road and the yard's road against the ground beside them,
  pinned a little under the figures above, and the yard at least 80% of the
  outside road;
- every cell builds by tap on the art;
- `@nightly` the busy wave: 40 enemies, 6 towers, under 340k triangles and a
  median frame gap of at most 19 ms on both settings.

The existing level 31 3D tests (`e2e/look3d-citadel.spec.ts`: builds on
every cell by tap and plays to the result, upright, sideways and desktop;
bars, effects, Specials, reach and marks on the ground's own height; the
gate plate and Repair clear of the cells) pass on the art unchanged.

The four other 3D boards, upright and sideways, drew pixel-identical stills
on main's build and on this branch (`c5Capture.spec.ts`, MODE=boards).

## Checks (2026-12-09, this Mac)

| Check | Result |
|---|---|
| `npm run lint` | clean |
| `npm run typecheck` | clean |
| `npm test` | 190 files, 3,991 tests passed |
| `npm run build` | built |
| `npm run check:size` | passed: citadel art 599,056 of 754,992; 3D look 7,421,838 of 10,000,000; site 17,941,391 of 20,000,000; Old Keep art 8,074,772 of 10,000,000 |
| `npm run check:assets` | passed, 471 rows |
| `npm run sim` | ran, exit 0 |
| `PW_PORT=4173 npm run test:3d -- --retries=0` | 210 passed, 1 skipped (the C3 review stills, which need `CITADEL_REVIEW=1`), 0 failed |
| `PW_PORT=4173 npm run test:e2e -- --retries=0` | 2,611 passed, 82 skipped, 0 failed (16.9 min) |

No flaky test showed in these runs.

## Not verified

- **The owner's iPhone.** No frame times on a phone. On this Mac the frame
  times are at the display's 60 Hz on both settings.
- **Safari / WebKit.** Only Chrome was run.
- **Levels 32 to 35** were not imaged: no code they use changed.
- **Classic** level 31 was not imaged: no Classic code changed.
- The yard's road on the upright full setting is at 82% of the outside
  road's contrast, not 100% (see above). Owner's call whether that is clear
  enough.
