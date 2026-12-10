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
| `reach-edge-before-after-upright.jpg`, `-sideways.jpg` | Recheck: a Longbow's reach while placing it on (13, 5), (16, 2), (20, 11) and (19, 8), before (7c37502) and after |
| `snow-before-after.jpg` | Recheck: tier two's snow behind the far wall (upright) and the crag (sideways): round five, before (7c37502), after |
| `framing-870x300-844x390.jpg` | Recheck: level 31 and the Meadow (level 1) at 870 x 300 and 844 x 390; green: a point on screen and clear of the interface, red: not; yellow: the interface's rects |
| `capture/framing.json` | The camera, view rects and interface rects for those four stills (`scripts/art/citadel/framing.py` reads it) |
| `sideways-c-in-game-844x390.jpg`, `sideways-c-in-game-870x300.jpg` | Level 31 sideways through the chosen camera c, ten Longbows built, in the running game (2026-12-09) |
| `lcam-sideways-844x390.jpg`, `lcam-sideways-870x300.jpg` | Sideways cameras that were under review: today's (a) and b, c and d, round five's mid-game set-up, at 844 x 390 and at 870 x 300 (the owner's Safari with its tab bar) |
| `capture/lcam.json` | The camera, view rect and interface rects of each, before the first wave, at 844 x 390, 870 x 300, 932 x 430 and 667 x 375 |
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
  brighter than their colours. So that nothing burns out (recheck): the
  snow on the ground is painted greyer, and the art's pieces' brightest
  colours (snow on roofs, crags and drums) climb at half speed above a knee
  (`CITADEL_LOOK.highlights`), so their shading shows. See "Light and
  colour" under Measures for numbers.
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
figures. Before = c507028 (Mac GPU), after = this branch after the recheck on the Mac's GPU
and in software (`PW_GPU=0`), and the pin in
`e2e/look3d-citadel-art.spec.ts`:

| | Outside: before | after GPU / software | pin | Yard: before | after GPU / software | pin |
|---|---|---|---|---|---|---|
| Upright, full | 39.4 | 41.4 / 41.2 | 36 | 32.2 | 56.3 / 55.9 | 46 |
| Upright, light | 35.6 | 37.7 / 37.6 | 33 | 34.3 | 51.7 / 51.3 | 46 |
| Sideways, full | 41.6 | 41.8 / 41.5 | 37 | 45.6 | 53.1 / 53.1 | 47 |
| Sideways, light | 37.5 | 38.5 / 38.2 | 34 | 41.9 | 48.9 / 48.7 | 44 |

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

### Light and colour (fix pass and recheck)

Median colour (sRGB, and CIE L*) of the outside road, the turf 40 px beside
it, and the outer wall's face along the yard; the mean of the board's area
(the camera's view rect); and the share of that area's pixels with every
channel at 245 or more (near white). Round five's still, and the game on
full with round five's set-up: c507028, the fix pass (7c37502) and after
the recheck (`scripts/art/citadel/look_measure.py`):

| Upright | Round five | c507028 | 7c37502 | Recheck |
|---|---|---|---|---|
| Road | (210, 206, 191) L* 82.7 | (147, 149, 149) 61.6 | (177, 180, 177) 73.2 | (177, 180, 177) 72.9 |
| Turf | (117, 123, 98) 50.6 | (104, 106, 79) 44.0 | (110, 116, 94) 47.8 | (109, 116, 93) 47.7 |
| Wall stone | (83, 92, 101) 38.4 | (41, 48, 49) 19.4 | (80, 83, 87) 35.0 | (78, 81, 85) 34.1 |
| Board mean | (124, 128, 118) 52.9 | (102, 102, 88) 42.8 | (116, 117, 108) 48.9 | L* 46.2 |
| Near white | 1.42% | 0.07% | 1.43% | 0.01% |

| Sideways | Round five | c507028 | 7c37502 | Recheck |
|---|---|---|---|---|
| Road | (234, 231, 204) L* 91.2 | (156, 159, 156) 65.3 | (209, 189, 159) 77.6 | (209, 188, 159) 77.4 |
| Turf | (121, 125, 98) 51.5 | (104, 107, 80) 44.3 | (115, 119, 98) 49.2 | (114, 118, 97) 48.7 |
| Wall stone | (87, 95, 105) 40.1 | (45, 50, 52) 20.4 | (97, 100, 104) 42.2 | (95, 98, 102) 41.4 |
| Board mean | (101, 104, 99) 43.7 | (82, 81, 70) 34.2 | (98, 99, 92) 41.6 | L* 40.5 |
| Near white | 1.24% | 0.46% | 1.15% | 0.80% |

| Desktop (1280 x 800) | Round five | c507028 | 7c37502 | Recheck |
|---|---|---|---|---|
| Near white | (no still) | 0.41% | 1.15% | 0.75% |

Round five's near-white pixels are mostly the white road-edge posts beside
the outside road and its cell marks, which the game does not draw that way;
its snow is bright but shaded. At 7c37502 the game's near white was nearly
all snow: tier two's snow behind the far wall upright, the crag's caps
sideways. After the recheck the snow keeps its shading
(`snow-before-after.jpg`) and the road, turf and wall stone moved by at
most 1 L*. The verifier measured 0.13%, 1.58% and 0.40% to 1.16% on its own
crop of the board area; these figures are on the camera's view rect.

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
| Art, upright, light | 279,939 | 282 | 16.7 ms | 18.2 ms |
| Art, sideways, full | 319,241 | 353 | 16.7 ms | 17.8 ms |
| Art, sideways, light | 302,196 | 321 | 16.7 ms | 17.2 ms |
| Owner's iPhone, grey board (reference) | 234k | | 17 ms | |
| Owner's iPhone, art, sideways, full, 40 enemies 6 towers | 372k | | 17.0 ms | 26.0 ms |
| Owner's iPhone, art, sideways, full (auto) | 355k | | 16.0 ms | 22.0 ms |
| Owner's iPhone, art, sideways, after auto stepped the grade off once at 40 s (5 enemies, 4 towers) | | | 20.0 ms | 25.0 ms |
| Owner's iPhone, art, upright, 22 enemies 6 towers | 301k | | 17.0 ms | 19.0 ms |

The art adds 14% to 30% to the grey board's triangles (round five estimated
15% to 24%). The first build drew 645k; see DEVLOG.md. This Mac draws every
frame inside its 60 Hz display, so its frame times show only that it keeps
up; they say nothing about the iPhone. The owner's iPhone figures above are
his own readings (display 16.0 ms a frame); they were not measured here.
Sideways on full his phone draws more triangles than this Mac (372k against
319k) and its 95th percentile frame is 26 ms.

### Framing on a short screen (recheck)

The owner's iPhone in Safari on its side with the tab bar showing gives
about 870 x 300 CSS px. Level 31 and the Meadow (campaign level 1, the same
interface), before the first wave, at 870 x 300 and 844 x 390
(`c5Capture.spec.ts` MODE=framing; `scripts/art/citadel/framing.py`
projects each point with the game's camera and checks it is on the page and
under no interface rect):

| | On screen and clear | Not |
|---|---|---|
| Level 31, 844 x 390 | all 61 points: ten cells (centre and four corners each), the road's start, the bridge (both ends and middle), the gate, the yard's road (5 points) | none |
| Level 31, 870 x 300 | 56 of 61 | the east bastion (17, 1): centre and all four corners above the top of the screen (page y -15 to -25) |
| Meadow, 844 x 390 | all 12: its road's points, the board's four corners | none |
| Meadow, 870 x 300 | all 12 | none |

At 870 x 300 both boards get the same view rect (826 x 413 px, its top 158
px above the screen): the layout fits the camera's view to the page's width
and lets a short page cut its top. On the Meadow the cut falls on the trees
beyond the board's far edge. On level 31 the board fills the view to its far
edge, so the cut takes the east bastion, and leaves the gate, the bridge's
gate end and the yard's road in the top 30 px (`framing-870x300-844x390.jpg`).
The road's start runs off the right edge on both sizes, as it is drawn on
every size: the road comes in from the board's east edge. The camera and the
layout are shared and are not this step's to change (the brief keeps the
chosen cameras), so this is not fixed here; see "Not verified". Not
simulated: Safari's own safe-area insets on a notched phone on its side.

## Sideways cameras for level 31 (chosen: c, 2026-12-09)

**Decision, 2026-12-09: the owner chose c.** Camera c, with its fit rule for
short screens, is now the one camera of level 31 on a phone on its side (the
floating layout, which has a frame). The `&lcam=` switch and candidates b and
d are removed from the code; `&lcam=` in the address changes nothing. The
desktop and tablets (no frame) and the upright phone keep their cameras. The
rest of this section is the review as it was put to him, kept as history; the
links below no longer do anything. Code: `SIDEWAYS_CAMERA` in
`src/game/look3d/citadel/sideways.ts`; `viewOf()` in `board.ts`. In-game stills
through c, ten towers built: `sideways-c-in-game-844x390.jpg` and
`sideways-c-in-game-870x300.jpg`. Level 31's art checks (`e2e/look3d-citadel-art.spec.ts`)
now measure c: yard's road in sight from 90.8 px past the gate, contrast pins
re-set (sideways full 37 / 48, light 34 / 44).

Follow-up to the framing above. Level 31 on a phone on its side had
three cameras of its own under review beside today's. One was picked in the
address; nothing was stored:

| Link | Camera |
|---|---|
| `?owner=1` or `?owner=1&lcam=a` | a: today's shared camera (any unknown value gives a too) |
| `?owner=1&lcam=b` | b |
| `?owner=1&lcam=c` | c (recommended) |
| `?owner=1&lcam=d` | d |

Then Campaign, level 31, as usual. The switch acts only on level 31 on a
phone on its side (the floating layout). The desktop, tablets, the upright
phone and every other board ignore it (`sideways.test.ts`,
`e2e/look3d-citadel.spec.ts`). Code: `src/game/look3d/citadel/sideways.ts`;
`viewOf()` in `board.ts`; `index.ts` reads `lcam`.

**How each is framed (the fit rule; citadel only).** Today every board is
drawn in a 2:1 box as wide as the canvas with its foot on the dock, and a
short page cuts its top. For b, c and d the camera's picture is instead
scaled and placed so that it is as large as possible while every build cell
(centre and corners), a tower standing on each (60 px), the whole road and
the gatehouse's top are on the canvas, below the gold/lives plate and the
mute/pause plate where they are under them, above the dock's whole strip
(tower cards, Next line, Special, Start Wave, speed), and clear of the gate
plate and Repair's place above the tower cards (bottom left, where
`gatePlace.ts` puts them). `fitSideways()` does this. One rule serves every
page size. On a short page it draws the picture smaller and does not cut
it. The interface, its frame and every other board's fit are unchanged.
Only the camera's picture moves (a new optional `view` on `Layout3d`).

**How they were found.** Search over tilt 33 to 52 degrees, turn 6 degrees
west to 9 east, lens 18 to 36 degrees and four aim points. Kept: cameras
that pass every per-view check at 844 x 390, 870 x 300, 932 x 430 and 667 x
375. Then rays past the art in the running game (`citadelSight`) for each
survivor: kept those that hide no cell top or road the grey relief shows and
see the yard's road from no further past the gate than today. Below about
37 degrees the yard's houses and wall hide the yard's road out to 220 to
260 px past the gate. The first three picks (35, 33 and 49 degrees)
passed with the grey relief but failed this, so the art test caught them.
Of what was left: the largest cells (c), the most road on screen (b), and
the one closest to the upright camera (d).

| | a (today) | b | c | d |
|---|---|---|---|---|
| Tilt (degrees above the horizon) | 35 | 39 | 36 | 51 |
| Turn | 0 | 6 (camera west of south) | 1.5 | 3 |
| Lens (vertical) | 36 | 36 | 18 | 18 |
| Position / target (sim px; y is height) | (480, 623, 964) / (480, 0, 74) | (507, 872, 1290) / (620, 0, 220) | (600, 1670, 2598) / (660, 0, 300) | (566, 2208, 2086) / (660, 0, 300) |
| Smallest cell, 844 x 390 (canvas px / CSS px) | 33.4 / 18.7 | 44.8 / 25.1 | **46.7 / 26.1** | 42.2 / 23.6 |
| Smallest cell, 870 x 300 | 34.5 / 19.3, but the east bastion (17, 1) is off the top | 32.7 / 18.3 | **34.1 / 19.1** | 30.9 / 17.3 |
| Smallest cell, 932 x 430 / 667 x 375 (CSS px) | 20.7 / 14.8 (cell (28, 14) under the dock) | 28.1 / 23.3 | 29.3 / 25.0 | 26.5 / 22.6 |
| Yard's road in sight from (px past the gate, art; the road ends at 284) | 94.8 | 92.8 | **90.8** | 92.8 |
| Road (40 px band) share of the screen, 844 / 870 | 6.5% / 8.7% (cut) | **9.7%** / 6.5% | 8.7% / 5.9% | 9.1% / 6.1% |
| Road and cells' outline share of the screen, 844 / 870 | 25% / 31% (cut) | 38% / 26% | 36% / 25% | 35% / 23% |
| Road contrast, outside / yard, full (light) | 41.8 / 53.1 (38.5 / 48.9) | 40.7 / 54.1 (37.9 / 50.0) | 41.5 / 53.6 (38.2 / 49.7) | 41.3 / 53.0 (38.4 / 49.9) |
| All on screen and clear of the plates at all four sizes | no: 870 x 300 and 667 x 375 | yes | yes | yes |

(Figures from `sideways.test.ts`'s measures, the art sight and contrast
tests' logs, and the review captures. The road shares at 870 x 300 are
lower than a's because a fills the screen by cutting the castle off.)

Trade-offs:

- **b**: today's lens, a little higher, turned to look up the road. Puts the
  most road on screen, a little more perspective (far cells smaller than
  near). Its cells are a third larger than today's at 844 x 390 and 5%
  smaller at 870 x 300.
- **c**: as low as today, through a long lens from further off. Flatter
  perspective, so far cells (the bastions, the gate) are nearly as large as
  near ones. Largest cells at every size (40% larger than today at 844 x
  390; at 870 x 300 the same as today, with nothing cut). Sees slightly more
  of the yard. The wall reads a little less tall.
- **d**: about the upright camera's tilt. Looks more down onto the board, the
  wall less of a backdrop, closest to the upright view. Smallest cells of
  the three (10% under today's at 870 x 300).

**Recommendation: c.** It keeps the low, tilted look with the wall and gate
behind. It draws the cells largest at every size. At 870 x 300 it shows
everything at today's cell size where today loses the bastion. It sees the
most of the yard. b is the pick if more road on the screen matters more than
cell size.

**Desktop and tablets: keep a (today's shared camera).** They use the
other interface (`CLEAN_LANDSCAPE`: header above, dock below, a 2:1 map
box): no plates float over the picture, nothing is cut, and every check
already passes there. The candidates and their fit rule are made for the
floating phone interface. Using one there needs its own fit and checks, and
it would change a view nobody complained about. The phone's change can be
carried over later if the owner wants it.

**The short page.** No separate camera at 870 x 300: the fit rule above
handles it. At 870 x 300 the canvas is 1,554 x 536 px. Under the plates
and over the dock this leaves about 440 px of height for the castle and road,
so the picture is height-limited. Cells stay about today's size there, and
grow on every taller page.

Checked for each of b, c and d:

- `relief.test.ts`, every existing per-view check at 844 x 390 and 870 x
  300: cell taps (centre, 3 px inside every edge and corner, 3 px outside),
  8 x 8 reach (each hides one far-corner sample of (13, 5) behind the west
  wall, as today's hides one of (12, 6) and one of (13, 5)), no build cell on
  the road, road hidden only past the gate, the whole road, every tower and
  the gatehouse in view, the gate seen in its passage, the gate plate and
  Repair clear of cells, the road's ends and the plates.
- `sideways.test.ts`: the switch (a, b, c, d, unknown, other views and
  boards), and at 844 x 390, 870 x 300, 932 x 430 and 667 x 375: every cell,
  tower, the road and the gatehouse's top on the canvas and under no plate;
  the gate plate and Repair clear of every cell, tower, plate and the road;
  cells a fifth larger than today's (at 870 x 300: at least 0.85 of today's,
  which cuts the bastion). The fit was checked to matter: with the shared frame
  in its place, 24 of these tests fail.
- `e2e/look3d-citadel.spec.ts`, the running game: towers built by tap on all
  ten cells with the gate plate and Repair clear, at 844 x 390 and 870 x
  300; `&lcam=a` and `&lcam=zzz` give today's camera; the desktop ignores
  `&lcam=c`.
- `e2e/look3d-citadel-art.spec.ts`: the art sight check (cell tops, road,
  yard) on full and light. The contrast pins and the `@smoke3d` tests stay
  on today's camera until one is chosen; each candidate's contrast is
  logged (table above) and clears today's sideways pins.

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

## Checks (2026-12-09, this Mac, after the recheck)

| Check | Result |
|---|---|
| `npm run lint` | clean |
| `npm run typecheck` | clean |
| `npm test` | 190 files, 3,993 tests passed |
| `npm run build` | built |
| `npm run check:size` | passed: citadel art 599,056 of 754,992; 3D look 7,423,010 of 10,000,000; site 17,941,391 of 20,000,000 |
| `npm run check:assets` | passed |
| `PW_PORT=4173 npm run test:3d -- --retries=0` | 210 passed, 1 skipped (the C3 review stills, which need `CITADEL_REVIEW=1`), 0 failed |
| `@smoke3d` art tests with `PW_GPU=0` | 4 passed (values in the contrast table) |
| Other boards against main (de7d84d) | 8 stills (Meadow, Riverbend, Switchback, Pass; upright and sideways), 0 pixels differ |

A full `test:e2e` was not rerun after the recheck: it changed only
`src/game/look3d/drape.ts`, `src/game/look3d/citadel/`, their tests, a
comment in `e2e/look3d-citadel-art.spec.ts` and the review scripts. At the
fix pass (7c37502) it gave 2,610 passed, 82 skipped and 1 failed here
(`e2e/look3d-world.spec.ts` "?was= turns the ground and the motion back":
the Meadow's draw calls read the wrong way round); it passed 24 of 24 times
alone, and the verifier's full run of 7c37502 gave 2,611 passed, 0 failed.

## Checks for the sideways cameras (2026-12-09, this Mac)

| Check | Result |
|---|---|
| `npm run lint` | clean |
| `npm run typecheck` | clean |
| `npm test` | 191 files, 4,084 tests passed |
| `PW_PORT=4173 npm run test:3d -- --retries=0` | 222 passed, 1 skipped (the C3 review stills, which need `CITADEL_REVIEW=1`), 0 failed |
| `@smoke3d` art tests with `PW_GPU=0` | 4 passed, the same values as before (sideways full 41.5 / 53.1, light 38.2 / 48.7; yard in sight from 94.8) |
| Other boards and today's level 31 against 0fea089 | 8 board stills (Meadow, Riverbend, Switchback, Pass; upright and sideways) and level 31 through `a` at 844 x 390 and 870 x 300 (before the first wave and mid-game): 0 pixels differ |
| `npm run build` | built |

A full `test:e2e` was not run: the change is in the 3D look's camera choice
for level 31 sideways, which `test:3d` covers.

## Not verified

- **The owner's iPhone.** No frame times on a phone. On this Mac the frame
  times are at the display's 60 Hz on both settings.
- **Safari / WebKit.** Only Chrome was run.
- **Levels 32 to 35** were not imaged: no code they use changed.
- **Classic** level 31 was not imaged: no Classic code changed.
- The light is closer to round five but not the same (see "Light and
  colour"); the remaining gap is in the shared day light and grade, which
  the owner would have to decide to change for every board.
- **Short screens.** At 870 x 300 (the owner's Safari on its side with the
  tab bar) today's shared camera cuts the top 158 px of the view; on level 31
  that hides the east bastion (17, 1) and crowds the gate and the yard's
  road against the top edge. Cameras b, c and d (`&lcam=`) do not cut it;
  which one, if any, is the owner's choice. Not run in Safari: its own
  safe-area insets on a notched phone on its side are not simulated.
- **The reach over the bridge** lies on the relief under the bridge's deck
  (the ravine), so the deck hides it there; only its edge shows beside the
  deck. Unchanged from c507028.
