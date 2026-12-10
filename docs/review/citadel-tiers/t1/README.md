# Citadel tiers, step T1: roads and rules in grey (level 32)

Branch `citadel-tiers`. Level 32, Feather Beds, moves from the Old Keep to
its own board, `citadel2` (tier two), in grey. Levels 33 to 35 stay on the
Old Keep; level 31 and its ten cells do not change.

## What was built

- **Free placement on shaped ground** (`src/sim/shapedGround.ts`). One
  module answers "how high is the ground here" and "may a tower stand on
  this cell". The rules (`grid.ts`), the 3D taps and the 3D drawing all read
  it. A cell outside the wall takes a tower when:
  - its centre is at least 36 px from the road (the rule of levels 1 to 30);
  - it is not in the castle or the ravine;
  - it is not steep: of 9 samples (3 x 3, at 1, 16 and 31 px into the
    cell), the highest is at most **8 px** above the lowest.
  Inside the wall only the named wall spots take towers, with the existing
  high-ground range bonus (x1.1).
- **Tier two's board** (`src/sim/citadelTwo.ts`), with exact-value tests in
  `src/sim/citadelTwo.test.ts`.
- **3D look in grey** (`src/game/look3d/citadel/tierTwo.ts`,
  `tierTwoMesh.ts`): the rules' heights laid on a lattice (8 px on the
  board); taps and figures read the same lattice. Plain shaded shapes for
  the wall, bastions, houses and keep door. No art file and no kit piece is
  laid; the board fetches the shared citadel kit without tier one's layout.
- **Classic drawing** (`src/game/draw/citadelTwo.ts`). Classic and Painted
  players see it, as on level 31.

## Map sketch (from the rules, 30 x 15 cells)

`.` open ground, `=` road (too close), `#` castle, `~` ravine, `/` too steep,
`W` wall spot.

```
##############################   row 0   castle plateau, height 96
#############======###########   row 1   the yard road (y 64)
#############======###########   row 2
#############W##W==W##W#######   row 3   the wall; gate between (16,3) and (19,3)
.................==...........   row 4   berm, height 48
.................==......~~...   row 5   ravine x 800..864 from y 160
.................==......~~...   row 6
/////////////////==//////~~///   row 7   bank 48 -> 24
.................==......~~...   row 8   middle shelf, height 24
.................==......~~...   row 9
===================......~~...   row 10  the road comes in from the west (y 352)
===================......~~...   row 11
/////////////////////////~~///   row 12  bank 24 -> 8
.........................~~...   row 13  low ground, 8 -> 0 toward the south
.........................~~...   row 14
```

Road: (0, 352) east to (576, 352), north up a ramp (24 to 48) and a stair
(48 to 96) to the gate at (576, 112), then west along the yard to the keep's
door at (464, 64). Length 976 px; gate 816 px in; yard 160 px.

206 open cells and 4 wall spots, (13, 3), (16, 3), (19, 3), (22, 3). The
pillow windows' houses stand inside the wall at (848, 64), over the stair,
and (304, 56), over the yard.

## Design choices

- **Map shape.** An L road, as in the five-tier sketch. The castle is a band
  across the north (rows 0 to 3) with a low wall (walk 16 px over the
  plateau), so the shared cameras see the yard over it.
- **Shelves.** Two flat shelves beside the road (berm, middle shelf) and the
  gently sloping low ground (rise 3.75 px per cell, under the limit). The
  banks between them are too steep and take nothing.
- **Steepness limit: 8 px** rise inside one cell. The case table pins 8 as
  allowed and 8.1 as steep.
- **Wall spots.** Four, two flanking the gate and one further along each
  side.
- **How allowed ground is shown.** As on levels 1 to 30, with nothing new:
  - the green or red cell mark and ghost tower when you hover or arm a cell;
  - the scattered tower-spot marks in the new interface;
  - the touch assist (a tap near an open cell helps to that cell).
  In 3D the wall spots are outlined on the bastions' tops, as level 31's
  cells are. In Classic the bastions are drawn as round towers in the wall.
- **Cameras.** The shared board cameras on the desktop, upright and on a
  phone on its side. One small fit: on a phone on its side the shared frame
  put the wall spots above the top of a short page (870 x 300, Safari with
  its tab bar). There the picture (same camera) is placed by level 31's fit
  rule (`sideways.ts fitView`). No new camera.
- **Pillow windows** stand on houses inside the wall. Their buttons are kept
  on the page and off open cells in every view; the gate plate keeps clear
  of them.
- **Gate plate.** With towers allowed almost anywhere, no corner of the
  screen is clear of open cells in two layouts. The plate then takes the
  corner covering the fewest (`gatePlace.ts`): 15 cells upright in Classic
  (the berm's west end), 6 cells at 844 x 390 in 3D (the low ground's
  south-east corner). None elsewhere. The plate never covers a road end or a
  window button.

## Reach behind the wall

`src/sim/citadelTwo.test.ts`, "reach behind the wall": every point of the
yard road (161 points, 1 px apart, gate to door) is in range of at least two
Musketeers on the wall spots; open cells on the berm reach every point at
least once; together at least two. A control moving the wall spots to (4, 3)
and (27, 3) leaves points in range of none, so the test can fail.

## Tune (first pass; full tuning is step T4)

| | Before (Old Keep) | After (tier two) |
|---|---|---|
| Start gold | 240 | 300 |
| Gate HP | 4,800 | 5,600 |
| Gate mends per break | 0 | 0.1 |
| Wave 2 harpy flights | 9 | 3 |
| Wave 3 trolls / harpy flights | 9 / 8 | 6 / 4 |

Test players (`npm run sim:keep`):

| Player | Before | After |
|---|---|---|
| Good | won, 2 stars, 13 lives, gate low 437 | won, 3 stars, 20 lives, gate low 1,382 |
| Person | won, 2 stars, 17 lives | won, 1 star, 9 lives, gate low 1,943 |
| Beginner | lost | lost in wave 2 |

Good's gate at each wave's end: 5,600, 5,600, 3,854, 4,069, 3,453, 1,382.
Damage lands in waves 3 to 6, and mending lifts it after wave 3.

Act targets: W7 now passes (Person's mean falls to 11.60). W10 and W16 now
miss on level 32: with no windows Good's gate low is 1,174, so the windows
change no star for the test players yet, and Repair changes no score. W2,
W3 and W9 missed before and still miss. Rows 31, 33, 34 and 35 are
byte-identical to the base.

## Stills

In this folder, written by the browser tests with `CITADEL_REVIEW=1`:

- 3D: `3d-setup-*`, `3d-built-*`, `3d-wave-*` at 960x580 (desktop),
  390x844 (upright), 844x390 and 870x300 (sideways).
- Classic: `classic-setup-*`, `classic-built-*` at 960x580, 390x844, 844x390.

## Other changes this step needed

- Browser tests that used level 32 as "an Old Keep level" (`?keep=32`) now
  use the first level still on the Old Keep, 33 (`e2e/campaignOrder.ts
  oldKeepId`). Tests of level 32's own Old Keep picture (the apron footing,
  its "West road" banner) lost that case; levels 33 to 35 keep theirs.
  `?keep=32` no longer opens a game, as `?keep=31` does not.
- A pillow window's button is kept whole on the canvas
  (`siegeControls.ts`); on the Old Keep this changes nothing.
- No screenshot baseline covers level 32, so none needs regenerating.
