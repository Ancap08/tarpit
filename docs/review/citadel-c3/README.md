# Citadel step C3: level 31 in grey in the 3D look

Date: 2026-12-09. Branch `citadel-c1`. Pictures taken in the game (headless
Chrome on this Mac, GPU drawing), from `e2e/look3d-citadel.spec.ts` with
`CITADEL_REVIEW=1`; the upright sheet and the gate strip were put together
from those stills. The test gives itself gold for all ten cells, so the
pictures show 4,600 gold; the level starts with 290.

## What you are looking at

Level 31 played on the citadel in the 3D look, drawn in plain grey blocks:
the low ground, the two road terraces (24 and 48 px up), the ravine
(115 px deep), the bridge, the castle plateau (48 px), the wall (walk at
112 px), the two bastions (118 px), the two wall-foot platforms, the crag,
the knoll, the gatehouse and a stub of the stair to tier two. No art, no
textures, no water and no glow yet. The heights are round four's.

Towers, enemies, health bars, shots and effects stand on that ground: one
height module (`src/game/look3d/citadel/relief.ts`) serves the drawing,
the figures, the bars, the shots, the effects and the taps. The rules still
see no heights, only the high-ground flag.

Classic and Painted players keep the Classic drawing of the citadel.
Levels 32 to 35 are unchanged. Level 31 is still reached only with the Act
Four switch.

## The pictures

| File | What it shows |
|---|---|
| `sideways-844x390.jpg` | A phone on its side (layout A), all ten cells built, wave 1 on the road. |
| `upright-abc-390x844.jpg` | The upright phone under the three cameras, side by side, all ten cells built: a, b, c. |
| `upright-b-c-d-390x844.jpg` | The upright phone under b, c and d, all ten cells built, the gate fallen and five goblins in the yard (42, 94, 146, 198 and 250 px past the gate). |
| `desktop-960x580.jpg` | The desktop, wave 1 on the road. |
| `gate-fallen-sideways-844x390.jpg` | The gate fallen during a wave (the "Gate fallen" plate, enemies through). |
| `gate-whole-broken-fallen.jpg` | The gate close up: whole, broken (leaning, darker) and fallen (lying in the passage). |
| `specials-bridge-terrace-960x580.jpg` | Each Special on the bridge (top row, 48 px up) and on the first terrace (bottom row, 24 px up), desktop crops: the Keg's blast and ring, the Tar Barrel's pool, the Fire Arrows' burning ground, the Guards, the Barricade. Added after the verifier's must-fix (below). |

## The upright camera: d, chosen on 2026-12-09

**Decision (2026-12-09): the owner chose camera d.** Level 31 upright always
uses d. The `&cam=a|b|c|d` review switch is gone, and `&cam=` in the address
has no effect. Cameras a, b and c are no longer in the code; the history of
how they and d were found is kept below, with the pictures.

Kyle found both earlier stills too far overhead. Four cameras were put to
him, each chosen on the phone with `&cam=` while the switch lasted:

| | Angle above the ground | Lens | Notes |
|---|---|---|---|
| a | 60 degrees | 26 | The game's standard upright camera. The citadel sits in the lower two thirds; the top third is empty plateau. |
| b | 60 degrees | 26 | Round four's camera: a moved 120 px east. Same height, board a little lower on screen. |
| c | 42 degrees | 20 | Lower and turned 16 degrees to look up the road from the south-east toward the gate. Cells are drawn larger (about 35 px against 28). |

Camera c: position (2250, 1639, 722), target (500, 0, 220), lens 20
degrees. It was found by a search over angle (40 to 48 degrees), turn (0 to
20 degrees), lens, distance and aim, keeping only cameras where the whole
road, every cell with a tower on it and the gatehouse are on screen, every
cell top can be tapped, and the gate plate and Repair fit above every tower
and the road. Of those, 42 degrees and 16 degrees drew the smallest cell
largest. Being lower, it sees less of the yard behind the wall (the last
stretch of road after the gate): 6 of the test's 9 sample points there
are behind the wall, against 4 for a and b and 3 on the desktop and
sideways. No build cell
and no part of the road before the gate is hidden.

### Camera d (chosen): c tuned to show more of the yard

Camera d: position (2277, 2075, 397), target (480, 0, 240), lens 20
degrees: 49 degrees above the horizon, turned 5 degrees. Found by the same
kind of search around c (angle 44 to 50, turn 0 to 12, distance and aim),
keeping the same conditions plus every cell's whole top inside the view's
sides, and taking the camera that hides least of the yard.

No camera that looks up the road at 50 degrees or less sees the whole yard.
The gatehouse stands 116 px over the plateau (its drums 144), and the road
leaves its back face straight away from such a camera, so the first stretch
behind it is always hidden: from 65 px past the gate to 100 px or more.
A camera looking along the wall from the north-east sees all of it, but no
such camera in the search fitted the road and the cells into the upright
frame. A camera from the south comes closest that does fit (hiding 65 to
100 px), and it draws the cells at about 20 px, smaller than a's 28.

The yard's road sampled every 2 px from the gate to its end (284 px; the
first 63 px run through the gatehouse's passage, under the arch):

| | Hidden | Open yard seen | Passage seen | Smallest cell |
|---|---|---|---|---|
| a (60 degrees) | 57 of 147 | from 130 px | to 18 px | 28 px |
| b (60 degrees) | 57 of 147 | from 134 px | to 22 px | 27 px |
| c (42 degrees) | 102 of 147 | from 261 px | nearly all | 35 px |
| d (49 degrees) | 66 of 147 | from 170 px | to 40 px | 32 px |

So d sees the last 114 px of the yard, where c sees the last 25 px, but
less of the passage than c, and its cells are a tenth smaller. The whole
picture is a little smaller: more empty plateau under the header, and the
lowest road point or cell 61 canvas px above the dock against c's 43.
The gate plate and Repair still go in the top-left corner, clear of every cell, tower and the road, at 360 x 640, 390 x 844
and 430 x 932 (`relief.test.ts`, `e2e/look3d-citadel.spec.ts`).

The phone on its side and the desktop keep the standard camera: no cell
and not the gate is hidden there.

## Taps

A tap meets the first thing in its line of sight (`relief.ts` `hit()` and
`cellOfHit()`). A bastion, platform, crag or knoll counts as its cell; a
wall, drum or the gatehouse counts as no cell. `relief.test.ts` checks, for
each of the ten cells under the three views (desktop, sideways, upright): the centre taps to the cell; points 3 px inside each edge and corner
do too; points 3 px outside do not; no point on the road finds a build
cell. What the walls hide, sampling each cell top 8 x 8:

- Desktop and sideways: one sample at the far corner of bastion (12, 6) and
  one of platform (13, 5), behind the west wall.
- Upright (camera d, the one in the game): none. Round four's camera b hid
  two samples at the far corner of bastion (17, 1), behind the short wall to
  the gatehouse; a and c hid none. They were measured while the switch lasted.

## The gate plate and Repair

They no longer cover any cell or either end of the road in any layout
(`src/game/ui/gatePlace.ts`). They try the corners of the board in turn,
Repair beside the plate and then under it, first keeping the whole road
clear too. In 3D the space a tower stands up into is kept clear as well.

## Frame times (measured while the cameras were under review; this Mac, `&perf=1`, GPU drawing, headless Chrome)

Idle, then with the readout's load (40 enemies, 6 towers), 12 s each:

| View | Idle median / 95th | Loaded median / 95th |
|---|---|---|
| Desktop 960 x 580 | 16.6 / 17.8 ms | 16.6 / 17.8 ms |
| Sideways 844 x 390 | 16.6 / 17.8 ms | 16.5 / 17.9 ms |
| Upright a | 16.8 / 17.5 ms | 16.6 / 17.8 ms |
| Upright b | 16.7 / 17.6 ms | 16.7 / 17.4 ms |
| Upright c | 16.8 / 18.1 ms | 16.5 / 17.6 ms |

Every case holds the display's 60 frames a second (16.6 ms); the readout
cannot show how much room is left under that. The grey citadel is about
3,000 triangles in one draw. The iPhone reading is Kyle's.

## Size

About 20 KB more code in the 3D chunk (8 KB compressed), no new files to
download (`npm run check:size`).

## Effects on the ground (the verifier's must-fix)

The verifier (`verify-sonnet-c3-2026-12-09.md`, finding 1, pictures in
`verify/sp-keg.png` and `verify/sp-tarBarrel.png`) found the Specials drawn
at height 0: the Keg's ring in the moat under the bridge, the Tar Barrel's
pool and the Fire Arrows' burning ground buried under the terraces. Now
every effect stands on the citadel's ground. A mark on the ground (a ring,
a pool, burnt ground, an aiming circle, a tower's reach) is laid on it
(`src/game/look3d/drape.ts`): it follows the ramps and stops at the first
step from its middle, so a pool on the bridge ends at the bridge's sides
and none hangs over the ravine or climbs a wall. A tower's reach is the one
mark that is not stopped: it follows the ground up and down every step, to
show the whole reach. Pieces, puffs, barrels, arrows, flames, the archers,
the guards and the barrier stand on the ground under them. The flat boards
are drawn exactly as before (same pixels).

Checked by `src/game/look3d/citadel/effects.test.ts` (the Specials, shot
marks, puffs, the tar on feet, the barrier's pieces, at a point on the low
road, a terrace, the bridge and the plateau) and the `every effect stands
on the ground` test in `e2e/look3d-citadel.spec.ts` (a tower's reach, the
selection ring, the cell mark, every shot's start and end, the guards, the
barrier, and the Specials' marks and pools as the view draws them, at the
same four places).

## Not checked

- How it looks and runs on a real iPhone (Kyle).
