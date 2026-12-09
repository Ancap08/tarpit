# Citadel stills: three takes on tier one (level 31)

Rough pictures for Kyle to pick from. No game code, level data or other file
was changed. Everything here is made by the Blender scripts in this folder.

![Landscape takes](contact-landscape.jpg)
![Portrait takes](contact-portrait.jpg)

## How to read them

- Cameras are the game's own (`src/game/look3d/camera.ts`): landscape 35
  degrees up through a 36 degree lens over 844 x 390; portrait 60 degrees up
  from past the east edge, its lens spanning the board's width. Rendered at
  2x (1688 x 780 and 780 x 1688). The portrait frame shows the whole 390 x 844
  screen, so the parts under the top bar and the buttons show too.
- Light is the game's day sky (`sky.ts`): the low warm sun from the
  south-west, the light from behind, the haze colour. Level 31 is "dusk", which
  the 3D look draws as day. No bloom or colour grade.
- Pines, rocks, snow peaks and houses are the shipped models from
  `assets/art-3d/pass-kit.glb`. Towers and enemies are the shipped models at
  the game's 1.4 figure size. Walls, gates, bastions and cliffs are new, made by
  `stills_kit.py` in the same flat-shaded low-poly style and palette.
- White squares are build cells. Cells on top of a round bastion are wall
  spots (high ground). The road is drawn as a mesh here; the game paints it.

## Level 31's rules, which every take keeps

Level 31 ("Rent Overdue"): one road (east), dusk, a gate with 9,580 health,
repairs for 90 gold, a yard of 275 px behind the gate, and 10 build cells of
which 4 are wall spots (`src/sim/keepLevels.ts`, `keepSite.json`). The player
**defends** the gate: enemies batter it, the player repairs it, and when it
breaks the last stand is fought in the yard. The star feat is "unbroken".

## Finding that applies to all three

The two cameras look from different sides: landscape from the south, portrait
from the east. Anything tall between a cell and a camera hides it. So:

- The upper tiers must step up toward the **north-west**. That is the top-left
  in landscape and the top in portrait, behind the play in both.
- Every gate faces **south-east**, so both cameras see it at 45 degrees. The
  gatehouse towers must not stand ahead of the gate's face, or they hide it.
- Walls on the cameras' side of a cell must stay low.

`citadel_stills.py` measures this with rays from each cell, the road and the
gate to each camera. The results are in `costs.json` under `sight`.

## The takes

### A. Today's map, walled

Level 31's road and 10 cells exactly as they are, with a ward wall around the
yard, the gatehouse where the road meets it, and tier two's cliff over the
board's empty west third. The cheapest take: no level-data change.

It works least well. The map was drawn for a painted backdrop, so the cells
sit hard against the gate. The gatehouse hides cell (25,5) from the landscape
camera and one of its towers stands on cell (22,10). Three more cells are
partly hidden in one camera or the other. The gate sits mid-right and reads
less clearly. A real version would move two or three cells.

### B. Switchbacks to a cleft

More mountain, less masonry. The road climbs two rock terraces in switchbacks
to a short wall and gatehouse that plug a cleft at the top left, with tier two
right behind. Wall spots are two bastions by the gate, a crag and a knoll.
Every cell and the gate are in view of both cameras (one cell is 80% seen).

Costs: a new road twice as long as today's (1,642 px against 846), so level 31
would need rebalancing. The terraces put cells up to 86 px above the ground.
The Pass crest, the highest ground built so far, is 51 px, so taps on raised
ground need checking at that height. In portrait the terraces are hard to tell
apart.

### C. The bridge gate (recommended)

More masonry. A ravine cuts the board on the diagonal. The road winds through
the field, runs along the near lip under the bastions, then turns across a
stone bridge to the gatehouse on the far lip. Tier two's cliff rises right
behind. Every cell and the gate are fully in view of both cameras, and 87% of
the road is in view.

## Recommendation: C

The gate is the clearest thing on the screen in both orientations. It sits at
the end of the bridge with enemies stacked in front of it, which is the fight.
The wall spots are plainly "on the wall", and the field cells are plainly
ground. Nothing hides a cell. The ravine gives the drama of height without
raising any cell, because the drop goes **down**, not up. It also leads
straight into the climb above.

![The whole citadel, take C](citadel-wide-take-C-1920x1080.jpg)

`citadel-wide-take-C-1920x1080.jpg` shows where it leads: five tiers up the
mountain, each with a wall, a gatehouse facing south-east, and a ramp up the
next cliff.

What C costs beyond the art:

- **New level data.** A new road (1,243 px against 846) and new cells. Level 31
  must be rebalanced.
- **The ravine.** The 3D ground is one flat painted plane today. A cut in it is
  new renderer work. The Pass's tarn, a mesh laid over the ground, is the
  nearest thing that exists now.
- **Range.** The wall spots are 120 to 129 px from the nearest road (measured,
  cell centre to road centre line). On high ground (`towers.ts`, range times
  1.1) the Musketeer reaches 165 px, but the Longbow reaches only 121 px and the
  Cannon about 116 px. So most towers on the wall would barely reach the road.
  Moving the lip road closer or narrowing the ravine would fix this.
- **The yard.** It is hidden behind the wall from the landscape camera. A last
  stand fought there would need the camera move already planned for the wow
  moments, or a lower wall.

## Rough cost in 3D files

Measured by exporting each take's new geometry from Blender as a `.glb`
(flat-coloured materials, no textures, no compression). Shipped models that are
reused (pines, rocks, houses, towers, enemies) are not counted.

| | Tier one: triangles | Tier one: bytes | Tiers two to five: triangles | Tiers two to five: bytes |
|---|---|---|---|---|
| A | 2,086 | 124 KB | 6,046 | 382 KB |
| B | 1,291 | 94 KB | 6,046 | 382 KB |
| C | 4,169 | 286 KB | 6,046 | 382 KB |

The whole of take C is about 0.67 MB. The 3D files today come to about 6.8 MB
against the 10 MB cap, so C would bring the total to about 7.5 MB. This is a
rough version. A finished tier with more detail (broken gates, stone courses,
more rock faces) might be two to three times as large, about 1 to 2 MB for all
five tiers. That still fits under the cap. The game-weight concept in
`docs/review/finale-citadel/` measured 1.5 MB for three detailed tiers.

## Not shown or not verified

- **Nothing ran in the game or in three.js.** These are Blender EEVEE renders,
  close to what three.js draws, not captures. No bloom or grade.
- **Tiers two to five are one backdrop, not playable tiers.** Their roads,
  cells and gates are not laid out for levels 32 to 35. The tier-one wall in
  the wide shot stops short at each end.
- **The rules were not run.** The cell, road and gate positions for B and C
  were checked only for clearance (each cell's centre at least 38 px from the
  road's centre line) and for being in view. Their balance, path lengths,
  ranges and the 275 px yard were not tested in the sim.
- **Tap mapping on raised cells** (B's terraces and every take's 51 px wall
  spots) was not tested.
- **Phone frame time** was not measured. The triangle counts are small next to
  the boards that already ship.
- **Dusk, night and dawn light** for levels 32 to 35 are not shown.
- **Broken gate, fire and the camera moves** are not shown.

## Files and how to render again

| File | What it is |
|---|---|
| `stills_kit.py` | Mesh builders (walls, drums, bastions, gatehouses, faceted rock, roads, cell marks), the palette, the game's cameras and light, and placement of the shipped models |
| `citadel_stills.py` | The three layouts, the tiers above, the camera sight check, the cost export and the renders |
| `make_sheets.py` | The JPEGs and the two contact sheets (needs Pillow) |
| `costs.json` | Triangles, bytes, road length, cell clearance and sight results per take |

From the repo root (`SCRATCH` is any folder for the PNGs). The scripts take
about 6 seconds in all on this M4:

    B=/Applications/Blender.app/Contents/MacOS/Blender
    $B -b --factory-startup -P docs/review/citadel-stills/citadel_stills.py -- SCRATCH A B C --wide C
    python3 docs/review/citadel-stills/make_sheets.py SCRATCH
