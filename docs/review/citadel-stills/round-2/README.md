# Citadel stills, round two: take B reworked (B1 and B2)

Kyle liked round one's take B best and C second. This round reworks B and
borrows C's best parts. These are pictures only. No game code, level data or
round-one file was changed.

![Landscape](contact-landscape.jpg)
![Portrait](contact-portrait.jpg)

- **B1. Switchbacks, then the bridge.** The road climbs B's two terraces, then
  crosses a stone bridge over a ravine to the gate in the castle wall. Two
  waterfalls drop from under the wall into the ravine, with mist below.
- **B2. Switchbacks to the cleft gate.** The same climb with no ravine. The
  gate stands in the same wall on the plateau edge, between a snow crag and the
  plateau. A waterfall drops off the plateau's cliff into a pool on the low
  ground.

I recommend **B1**. The wide still below shows where it leads.

![The whole citadel, B1](citadel-wide-B1-1920x1080.jpg)

## What changed from round one

- **Which way the enemies go.** In round one every figure faced backwards. The
  shipped models face Blender's +Y (three.js -Z; see `yawTo` in
  `src/game/look3d/figures.ts`), and round one's script assumed -Y. That is
  probably most of why the column looked as if it came out of the castle. It is
  fixed here. Other changes make the direction plain:
  - The road starts at a camp off the east edge: tents, a wagon, two of the
    King's red banners and a signpost.
  - One column is strung along the whole road from the camp to the gate, each
    figure facing the way it walks. A Troll and Shieldbearers are at the gate.
  - Every tower faces the nearest stretch of road.
- **The castle wall from C.** One long wall with banners and braziers runs
  along the plateau edge, across the board's left side and off both ends. Two
  bastions on it are wall spots. The gatehouse is in the wall.
- **Empty ground filled:**
  - The left side holds the wall, the ravine (B1) or the plateau cliff (B2), and
    the town and pines behind the wall.
  - The terrace tops have snow patches, scree, scrub and a few boulders. Only
    low things stand on the board, so nothing hides a cell.
  - Pines and the camp fill the edges.
- **The tiers above** are closer and lower. Tiers two and three now loom over
  the gate at the top-left of the landscape view.
- **One wow feature per take:** waterfalls into the ravine (B1); a fall off the
  plateau into a pool (B2). Both have braziers along the walls and the keep on
  top.

## Checks (in `costs.json`)

Rays run from every build cell, the road and the gate to each game camera. The
results are the same for B1 and B2:

| | Landscape | Portrait |
|---|---|---|
| Build cells fully in view | 10 of 10 | 10 of 10 |
| Road from the board edge to the gate in view | 93% | 92% |
| Gate in view | 100% | 100% |
| Yard behind the gate in view | 60% | 65% |

- **Each cell's centre is at least 40 px from the road's centre line.**
- **Wall spots and the Longbow's reach.** A Longbow on high ground reaches
  121 px. Distances are from each cell's centre to the road:

  | Wall spot | What it is | To the road |
  |---|---|---|
  | (12,6) | Bastion on the wall | 106 px |
  | (17,1) | Bastion on the wall | 120 px, at the very edge |
  | (29,6) | Crag on the top terrace | 76 px |
  | (14,10) | Low knoll on the bottom terrace | 96 px |

  **Where reach is not possible:** only these two bastions can be on the wall.
  The switchback legs are about 240 px from it, so any wall spot further along
  the wall could not reach the road. More bastions are drawn as towers only.
- **The road is longer.** It runs 1,374 px from the board edge to the gate,
  plus a 281 px yard. Today's level 31 has 571 px to the gate and a 275 px
  yard. Kyle said a longer road is fine.

## Rough cost in 3D files

Measured by exporting the new geometry as `.glb` (flat-coloured materials, no
compression). Reused shipped models are not counted.

| | Tier one and the camp | Tiers two to five |
|---|---|---|
| B1 | 6,913 triangles, 479 KB | 6,249 triangles, 394 KB |
| B2 | 6,253 triangles, 434 KB | 6,249 triangles, 394 KB |

B1 in all is about 0.87 MB, which takes the 3D files from about 6.8 to about
7.7 MB against the 10 MB cap. A finished version with more detail might be
1.5 to 2.5 MB, still under the cap. The triangle count is small next to the
boards that already ship.

## Why B1

- The bridge over the ravine is the last stretch before the gate, so the climb
  ends on a clear threshold.
- The waterfalls and the deep cut give the landscape view its wow feature
  without raising any cell.
- B2 reads almost as well and needs no ravine, so it is the cheaper version to
  build.
- The weak spot in both: in the landscape view the bridge itself is mostly
  covered by the bastion, its tower and the enemies at the gate. It shows
  clearly in portrait and in the wide still.

## What B1 would need in the game

- **New level data for level 31:**
  - the road: 1,374 px to the gate and a 281 px yard
  - the 10 cells, of which 4 are high ground
  - rebalanced waves, because the road is more than twice as long
- **A 3D board for the citadel:**
  - terraces at 24 and 48 px and wall spots up to 99 px high. The Pass crest
    tops out at 51 px, so taps on higher ground need checking.
  - a ravine cut into the ground mesh. The ground is one flat painted plane
    today.
  - the waterfalls, mist and braziers as simple animated meshes
- **The camp at the road's start.** A board piece, like the town at the end of
  every other road.
- **The yard.** It is 60 to 65% in view. A last stand there may need the camera
  move already planned for the wow moments.

## Not verified

- **Nothing ran in the game or in three.js.** These are Blender EEVEE renders
  in the game's day light, with no bloom or colour grade. Level 31's dusk is not
  shown.
- **The new road, cells and ranges were not run in the sim.** No balance, path
  timing or yard rules were tested.
- **Tap mapping** on raised cells was not tested.
- **Phone frame time** was not measured.
- **Tiers two to five are a backdrop.** They are not laid out as levels 32 to
  35. Tier one's wall stops short at each end in the wide still.
- **Broken gate, fire and the camera moves** are not shown. The waterfalls are
  flat streaked panels and would need motion.

## Files and how to render again

| File | What it is |
|---|---|
| `citadel_b.py` | B1 and B2: layout, wall, ravine, bridge, waterfalls, camp, filling, tiers above, sight check, costs and renders. Uses round one's `../stills_kit.py`, unchanged |
| `make_sheets.py` | The JPEGs and the two contact sheets (needs Pillow) |
| `costs.json` | Triangles, bytes, road lengths, wall-spot reach and sight results |

From the repo root (`SCRATCH` is any folder for the PNGs). The scripts take
about 10 seconds in all:

    B=/Applications/Blender.app/Contents/MacOS/Blender
    $B -b --factory-startup -P docs/review/citadel-stills/round-2/citadel_b.py -- SCRATCH B1 B2 --wide B1
    python3 docs/review/citadel-stills/round-2/make_sheets.py SCRATCH
