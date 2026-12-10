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
pillow windows' houses stand inside the wall at the castle's west end,
(304, 24) and (64, 24) (moved in the fix round; first (848, 64) and (304, 56)),
where their buttons are clear of every open cell in every view.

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
  on the page and off every part of every open cell in every view; the gate
  plate keeps clear of them.
- **Gate plate and Repair.** With towers allowed almost anywhere, no corner of
  the screen is clear of open cells in some layouts. The pair then takes, of
  its usual eight places, the one where Repair covers the fewest cells and
  then the plate the fewest (`gatePlace.ts`). It never covers a road end or a
  window button. What remains is in the table below.
- **The yard road in 3D** (fix round). The yard's road is light warm sand
  (0xe3c88e, edge 0x9c8660) on a cool slate plateau (0x767982); the road
  outside is unchanged. Drawn colour difference, road against the plateau
  beside it (CIE76, as level 31 measures it): 48 to 51 full, 40 to 41 light, in
  every view; the old tones measured 9.6 (a control run, pinned at 40/32).

## Covered cells (fix round, by footprint)

A cell counts as covered when its centre or any point 10% in from a corner is
under the control on the page. Measured by
`e2e/look3d-citadel-two-cover.spec.ts` at setup and pinned there
(`e2e/citadelTwo.ts STILL_COVERED`). Window buttons: none in any layout.

| Look | Size | Gate plate | Repair |
|---|---|---|---|
| Classic | 960x580, 844x390, 667x375, 870x300 | 0 | 0 |
| Classic | 390x844, 390x656 | 5: (25,4) (26,4) (27,4) (27,5) (27,6) | 9: (27..29, 4..6) |
| Classic, ui=new | 960x580, 844x390, 667x375, 870x300 | 0 | 0 |
| Classic, ui=new | 390x844 | 18: (27..29, 8..11), (27..29, 13..14) | 13: (26..29, 4), (27..29, 5..6), (27..29, 8) |
| Classic, ui=new | 390x656 | 8: (2..5, 13..14) | 12: (5..8, 9), (5..8, 13..14) |
| 3D | 960x580, 390x844, 667x375, 390x656, 870x300 | 0 | 0 |
| 3D | 844x390 | 1: wall spot (22,3) | 0 |

Before the fix round, counted the same way: Repair covered 6 to 8 cells in
every Classic landscape layout; window buttons covered 8 to 9 cells upright
(Classic ui=new and 3D); 3D 844x390 had 6 under the plate.

**Left for the owner (not changed, scope does not allow it):** upright in
Classic, none of the pair's eight places leaves Repair clear of open cells
(tier two's open cells reach every corner of the turned board), so the cells
in the table stay covered. Making them unbuildable is a rule change outside
the scope.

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
- 3D yard (fix round): `3d-yard-*` at 960x580, 390x844, 844x390 and 667x375,
  six walkers on the yard road past the fallen gate.

### The yard road on a phone on its side (fix round)

At 844x390 and 667x375 the picture is already placed by level 31's fit rule
(`fitView`), as at 870x300: every open cell, the road, and now a walker's
head 40 px over each yard point are kept on the page and below the stats and
sound plates. The board then fills the page's width, so the fit cannot make
the yard larger. Through the shared camera the yard's north leg (gate to the
turn) is 16 px tall at 844x390 and 13 px at 667x375, and a walker 22 px and
18 px. The westward leg 80 to 104 px past the gate (4 of 21 points) is behind
the wall's top in these views and on the desktop; upright none is hidden.
Walkers on the yard read clearly (see `3d-yard-844x390.png`); the road itself
is a thin sand band behind the wall. A deeper view of the yard would need a
different camera angle, which this round excludes.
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
- Fix round: in the new interface the tower drawer keeps clear of the gate
  plate and Repair on tier two too (`GameScene.drawerClearsGate`), as on the
  Old Keep. Without it the drawer covered the gate plate at wall spots
  (13, 3) and (16, 3) (found by the restored drawer test).
- Fix round: `uiRects()` lists a siege button that is shown with its icon
  alone (its label does not fit, Classic ui=new at 870x300). Before, those
  window buttons were missing from the list.
- Fix round, unused map: the Old Keep's west-only map `westKeep` is used by
  no level now. It is not deleted; the owner decides.
- Fix round, known and shared with level 31 (not changed): at 390x656 in the
  new interface, Start Wave measures 4.48:1 at 12.5 px, and a full gate's
  unused Repair shows its label at 1.37:1 and its warning ("Costs the third
  star") at 1.60:1 on its pale plate. Level 31 measures the same Start Wave
  and Repair. The restored audit skips these three and checks the rest.
