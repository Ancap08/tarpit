# Citadel stills, round three: B1 made good-looking

Kyle picked B1 in round two. This round is a quality pass on that one design,
not new options. Rounds one and two are unchanged in `../` and `../round-2/`.

| File | What it is |
|---|---|
| `B1-landscape-1688x780.jpg` | The game's landscape camera (sideways), at twice phone size |
| `B1-portrait-780x1688.jpg` | The game's portrait camera (upright), at twice phone size |
| `citadel-wide-B1-1920x1080.jpg` | Establishing still from the south-west: bridge and ravine side on |
| `before-after-landscape.jpg` | Round two B1 beside round three, at 844 x 390 |
| `before-after-portrait.jpg` | The same at 390 x 844 |
| `costs.json` | Triangles, export sizes, sight and reach, as measured by the script |
| `citadel_b1.py` | Builds and renders the scene (Blender 4.5, headless) |
| `make_sheets.py` | Applies the shipped grade, writes the JPEGs and the sheets |

To rebuild, from the repo root:

    B=/Applications/Blender.app/Contents/MacOS/Blender
    $B -b --factory-startup -P docs/review/citadel-stills/round-3/citadel_b1.py -- OUT --wide
    python3 docs/review/citadel-stills/round-3/make_sheets.py OUT

## What changed from round two

1. **B2's crag.** The snowy MountainCrag stands behind the top road leg, right
   of the gate, with pine groves behind it. It hides no cell, road or gate from
   either camera (ray check below).
2. **The bridge is the set piece.** The ravine is wider (x + y from 612 to 800,
   was 612 to 712) and the road now reaches the gate over a 146 px bridge
   (bridgehead to gate face, 182 px to the gate centre) on two tall piers and
   three round arches, with cutwaters, parapets and a string course. The ground
   south-west of the bridge is low turf, so the landscape camera sees the
   bridge's side and about 120 px of drop under the deck. The ravine walls are
   darker and cooler with depth. The deck has no braziers and no crowd; the
   front stops at the gate.
3. **One waterfall, with body.** It is a stepped fall from a culvert arch under
   the wall:
   - A stone spout at the top.
   - A curtain that bulges outward and widens as it falls. It is glassy at the
     lip and white below, with streaks running down it.
   - A rock basin on a shelf of the cliff, with foam and a little spray.
   - A second, wider fall from the basin into the gorge, landing in the stream
     on the ravine floor.

   The two flat streaked panels are gone.
4. **Everything else:**
   - *Painted ground.* The ground is painted in the manner of the shipped
     boards (`src/game/look3d/ground.ts`): turf patches, the road as trodden
     verge, bank, earth and crown with broken edges and ruts, stone patches
     (thicker at the foot of each terrace), flowers, and snow drifts that lie
     thicker as the ground climbs. Snow also lies along the cliff tops, so the
     ravine and terrace edges stand out from the turf.
   - *Tufts and stone.* There are 700 grass tufts in the shipped tufts' shape.
     The granite is laid in level beds, as the Pass's rock is.
   - *Walls.* Each wall has a battered plinth, buttresses, arrow slits, a
     shadow course under the crenellation and long swallow-tail banners. The
     main wall runs out of frame both ways and ends at drum towers.
   - *Gatehouse.* The gatehouse has an oversailing parapet on corbels, a stone
     arch ring, a lowered portcullis, banners on both drums, arrow slits and
     two cressets. Their warm light falls on the gate.
   - *Braziers.* Braziers are iron bowls of fire, not cones. Nine of them carry
     a warm point light.
   - *Snow on roofs.* Drum roofs carry a snow collar.
   - *Trees.* Pines stand in groves with clearings between, not as a carpet.
     The town has mostly slate roofs, so it does not pull the eye from the gate.
   - *Haze.* The landscape haze starts nearer (960 to 1660 px, was 1080 to
     1820), so tiers two to five fade back. The portrait haze starts at 2,624 px
     (was 2,750).
5. **Direction.** The King's camp with red banners is at the road's start.
   There are 13 enemies on the road, down from 24: two shieldbearers and a
   goblin at the gate, the bridge clear behind them, then a thin column back
   to the camp.

All three pictures carry the shipped colour grade (`src/game/look3d/grade.ts`,
full-quality setting). `make_sheets.py` applies it after rendering. Round two's
pictures in the before/after sheets have no grade, so part of the difference in
colour is the grade.

## Sight and reach

The ray check runs before the towers and enemies are placed. Each test point
casts a ray to the game camera; marks, road paint, tufts and spray are left out
of the test.

| | Landscape | Portrait |
|---|---|---|
| Build cells wholly seen | 10 of 10 | 10 of 10 |
| Road to the gate seen | 0.97 | 0.97 |
| Bridge deck seen | 1.0 | 1.0 |
| Bridge side seen (face toward that camera) | 0.73 (south-west face) | 0.70 (north-east face) |
| Gate seen | 1.0 | 1.0 |
| Yard behind the gate seen | 0.75 | 0.65 |

"Bridge side" samples points just off the face, from the deck down to 80 px
below the low ground. The rest is below the near lip, as intended for a deep
drop.

| High site | Distance to road | Longbow on high ground (121 px) |
|---|---|---|
| (12, 6) bastion | 112.8 px | in reach |
| (17, 1) bastion | 112.7 px | in reach |
| (29, 6) crag | 77.3 px | in reach |
| (14, 12) knoll (was (14, 10)) | 93.4 px | in reach |

Round two's (17, 1) was at 120 px, on the edge. Both bastions now sit about 8 px
inside reach, because the bridge runs on the line from the gate through the
old top-leg corner.

Layout changes to keep cells clear of the wider ravine:
- The knoll moved from (14, 10) to (14, 12).
- The top-terrace cells moved from (19, 7) and (24, 7) to (19, 8) and (24, 8).
- The top road leg moved 22 px south.

The nearest cell is 40 px from the road centre, as before. The road to the
gate is 1,364 px, with a 284 px yard (today's level 31: 571 px and 275 px).

## Costs

These are measured as GLB exports of the new geometry (flat-shaded, no
textures).

| Part | Triangles | GLB | Round two |
|---|---|---|---|
| Tier one, the bridge, the waterfall and the camp | 13,646 | 928 KB | 6,913 / 479 KB |
| Tiers two to five and the keep | 10,012 | 610 KB | 6,249 / 394 KB |
| Grass tufts (instanced in the game, as today) | 3,500 | none | none |
| Spray (see-through) | 252 | in tier one | none |

Together the new files add about 1.5 MB to the roughly 6.8 MB of 3D files,
against the 10 MB cap. Most of the growth is wall detail repeated along long
walls: slits, buttresses, merlons and banners. In a game kit those would be
one wall-segment piece copied along the line, which would cut the file size
sharply. The ground is painted at run time in the game, as the shipped boards
are, so it needs no file. Here it is a 3600 x 2550 picture.

## What the game build would need

### New renderer work (code in `src/game/look3d`)

- **Ground below zero.** The ravine needs a hole in the painted ground patch,
  rock walls going down to a floor at -115 px, and the stream on that floor.
  Today's ground is one patch at or above zero.
- **A road that climbs.** Figures walk at the terrace heights (0, 24, 48 px)
  along the path, up the two ramps, and over the bridge deck at 48 px. The road
  paint is projected onto every level from above. Check this against what
  `rise.ts` and `slabs.ts` already do for the Pass crest before counting it as
  wholly new.
- **The waterfall moving.** A still cannot show this. The fall needs:
  - its texture or vertex colours scrolling down the curtain (about one
    fall-height a second), the glassy lip scrolling slower;
  - foam blobs that swell and shrink out of step;
  - spray puffs that rise, grow and fade on a loop;
  - a few white flecks drifting down the stream.

  `water.ts` drifts flat water only.
- **Warm point lights at braziers.** There are nine, and the cost on phones is
  unmeasured. A cheaper version is an additive glow decal on the ground and
  wall under each brazier, with the flame flickering by scale. The light
  setting could drop the lights entirely.
- **Alpha-blended spray** with no shadow pass.

### Art and data (no new renderer code)

- **Kit pieces:**
  - the bridge, as one piece;
  - wall segment, buttress, drum, bastion and gatehouse with portcullis and
    cressets;
  - waterfall curtain, basin and foam;
  - brazier, camp tents, wagon, King's banners.
- **The citadel's settings:**
  - a ground recipe: snow by height, snow on cliff tops, stone patches at the
    terrace feet;
  - haze for the landscape camera at 960 to 1660 px;
  - grove positions for the trees.
- **Placements.** MountainCrag at (838, 28) on the top terrace, scaled to 4.6
  cells tall. The Pass kit's peaks behind the citadel.

## What is unverified

- **Not seen in the game.** These are Blender (EEVEE) renders through the
  game's camera numbers, sun and haze. The game's lighting, ambient occlusion
  and shadow softness differ, so how close it can get is unproven.
- **The grade is approximate.** It is redone in numpy from the shader in
  `grade.ts`. The bloom is approximated with three blurs, not the bloom pass's
  mip chain.
- **Phone performance** of the lights, the spray and the larger triangle
  counts.
- **Level 31's rules are unchanged** (gate HP, repair cost, feat). The layout
  here is a different map from today's `keepSite.json`: a longer road, a
  bridge and moved cells. Adopting it is a design decision, not a step in the
  build.
- **Reach is measured from the cell centre to the road's centre line.** It
  does not come from the game's own targeting code.
- **The tier-two ramp** still shows as a plain grey wedge in the establishing
  still. It is hidden in both game cameras and was left as it was.
