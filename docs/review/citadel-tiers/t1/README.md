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

## Map sketch (reshaped in the fix round, from the rules, 30 x 15 cells)

`.` open ground, `=` road (too close), `#` castle, `~` ravine, `/` too steep,
`W` wall spot. The yard shelf is the open ground inside the wall (rows 0 to 4).

```
###########....###############   row 0   plateau 96; keep's ward 168 (x 264..352)
###########....###############   row 1   yard shelf (open) x 352..480
########==#....###############   row 2
########==#...............####   row 3   the ward's ramp (x 288), yard shelf to x 832
########========..........####   row 4   the yard's run (y 160)
########========##############   row 5   behind the wall: castle
#######W##W##W==W#############   row 6   the wall; spots (7,6) (10,6) (13,6) (16,6); gate (480, 208)
........========..........~~~~   row 7   berm, height 48
........========..........~~~~   row 8   the berm's run (y 256) to the stair
........==................~~~~   row 9
////////============//////~~~~   row 10  bank 48 -> 24; ramp at x 288
........============......~~~~   row 11  middle shelf, height 24; its run (y 352)
..................==......~~~~   row 12
====================//////~~~~   row 13  bank 24 -> 8; ramp at x 608
====================......~~~~   row 14  low ground, 8 -> 0 toward the south; road in at (0, 448)
```

Road, 1,660 px: in from the west along the low ground (0, 448) to (608, 448);
up a ramp to the middle shelf (24) and back west to (288, 352) (first
switchback); up a ramp to the berm (48) and back east to (480, 256) (second
switchback); up the stair to the gate at (480, 208), 1,360 px in (96). The
yard, 300 px: north to (480, 160), west along the wall to (288, 160) (its last
72 px rise to 120), then up the ward's ramp to the keep's door at (288, 100)
on the ward (168, 72 px over the plateau).

145 open cells: 4 wall spots, 37 on the yard shelf, 104 below the wall. The
pillow windows' houses stand on the plateau west of the ward, (28, 118) and
(180, 30).

## Design choices

- **Map shape (reshape).** A tiered mountain: the road climbs three shelves
  in two switchbacks to a wall at row 6 (about 28% down the screen sideways,
  accepted), and the yard behind it ramps up to the keep's ward, a terrace
  over the plateau. The yard is deep on the page because it climbs toward the
  camera's far edge: the ward is 72 px over the plateau (the aim was about 48;
  at 48 the yard measured 53 px deep at 667x375, short of 60, so it was raised).
  The yard's run rises 24 px over its last 72 px and the ward's ramp 48 px over
  56 px, so a walker climbs no faster than 1 px per px.
- **Castle and yard shelf.** The castle is the wall, row 5 behind it, the
  plateau west of x 352 (the ward among it), rows 0 to 2 east of x 480 and
  rows 3 and 4 east of x 832. The rest of the plateau is the yard shelf, open
  ground. The castle's top right is where the gate plate and Repair go in
  landscape, and the plateau's west is where the houses' window buttons go;
  that is what lets every control stay off every open cell.
- **Ravine.** Along the board's east edge, columns 26 to 29 (its east bank
  past the edge). Narrower, it left open cells at the board's east end, under
  the gate pair upright.
- **Shelves.** Two flat shelves beside the road (berm, middle shelf) and the
  gently sloping low ground (rise 3.75 px per cell, under the limit). The
  banks between them are too steep and take nothing.
- **Steepness limit: 8 px** rise inside one cell. The case table pins 8 as
  allowed and 8.1 as steep.
- **Wall spots.** Four on the wall walk: (13, 6) and (16, 6) flank the gate,
  (7, 6) and (10, 6) stand over the yard's run and the ward's ramp.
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
  on the page and off every part of every open cell in every view, and off
  the yard's road and a walker on it on a phone on its side and on the
  desktop; the gate plate keeps clear of them (found by a search over the
  Classic and 3D layouts). Upright in 3D no place in the castle keeps both
  buttons off the yard and the open cells: window 1's button covers the
  yard's last 16 px (pinned in the yard spec).
- **Gate plate and Repair.** Where no corner is clear the pair takes, of its
  usual eight places, the one where Repair covers the fewest cells and then
  the plate the fewest (`gatePlace.ts`). After the reshape a clear corner
  exists in every layout (table below).
- **The yard road in 3D** (fix round). The yard's road is light warm sand
  (0xe3c88e, edge 0x9c8660) on a cool slate plateau (0x767982); the road
  outside is unchanged. Drawn colour difference, road against the plateau
  beside it (CIE76, as level 31 measures it): 48 to 51 full, 40 to 41 light, in
  every view; the old tones measured 9.6. After the reshape the yard runs
  beside the yard shelf's turf, the ward and its ramp: 34.8 to 35.7 full, 28.5
  to 29.2 light (pinned 32/26); the road outside 24.8 to 25.8 and 20.5 to 21.6.

## Covered cells (by footprint; reshape)

A cell counts as covered when its centre or any point 10% in from a corner is
under the control on the page. Measured by
`e2e/look3d-citadel-two-cover.spec.ts` at setup (`e2e/citadelTwo.ts
STILL_COVERED`, now empty).

| Look | Sizes | Gate plate | Repair | Window buttons |
|---|---|---|---|---|
| Classic | 960x580, 390x844, 844x390, 667x375, 390x656, 870x300 | 0 | 0 | 0 |
| Classic, ui=new | the same six | 0 | 0 | 0 |
| 3D | the same six | 0 | 0 | 0 |

Before the reshape: upright Classic 5 under the plate and 9 under Repair;
upright Classic ui=new 18 and 13 (390x844), 8 and 12 (390x656); 3D 844x390 one
wall spot under the plate.

## Reach behind the wall

`src/sim/citadelTwo.test.ts`, "reach behind the wall": every point of the
yard road (301 points, 1 px apart, gate to door) is in range of at least two
Musketeers on the wall spots; open cells on the yard shelf reach every point at
least once; together at least two. A control moving the wall spots to (1, 6)
and (28, 6) leaves points in range of none, so the test can fail. Open cells
from which a Musketeer (range 110) reaches some of the yard: 27, of them 14 on
the yard shelf, the 4 wall spots and 9 more below the wall.

## Tune (first pass; full tuning is step T4)

| | Old Keep | First tier-two shape | Reshape |
|---|---|---|---|
| Start gold | 240 | 300 | 300 |
| Gate HP | 4,800 | 5,600 | 5,600 |
| Gate mends per break | 0 | 0.1 | 0.1 |
| Enemy health scale | 1.12 | 1.12 | 1.5 |
| Wave 2 harpy flights | 9 | 3 | 4 |
| Wave 3 trolls / harpy flights | 9 / 8 | 6 / 4 | 6 / 4 |

Test players (`npm run sim:keep`):

| Player | First shape | Reshape, old numbers | Reshape, retuned |
|---|---|---|---|
| Good | won, 3 stars, 20 lives, gate low 1,382 | won, 3 stars, 20 lives, gate low 5,567 | won, 3 stars, 20 lives, gate low 3,688 |
| Person | won, 1 star, 9 lives | won, 3 stars, 16 lives | won, 1 star, 10 lives (all 10 lost in wave 2), gate low 948 |
| Beginner | lost in wave 2 | lost in wave 6 | lost in wave 2 |

On the longer road the old numbers were too easy (Person kept 3 stars).
Good's gate at each wave's end, retuned: 5,600, 5,600, 4,253, 3,688, 3,688,
3,688: damage in waves 3 and 4. Nearby settings: health 1.45 leaves Good
4,161 and Person 1 star; 1.55 drops Person's gate (lost after a breach);
5 flights in wave 2 leaves Person 7 lives.

Act targets: the same five miss as before the reshape (W2, W3, W9, W10, W16);
W7 passes (Person's mean 13.80 to 11.80). Rows 31, 33, 34 and 35 are
identical to the base (`src/sim/checkKeep-verifier.test.ts`), and `npm run
sim` is identical to the base.

## Stills

In this folder, written by the browser tests with `CITADEL_REVIEW=1`:

- 3D: `3d-setup-*`, `3d-built-*`, `3d-wave-*` at 960x580 (desktop),
  390x844 (upright), 844x390 and 870x300 (sideways).
- 3D yard: `3d-yard-*` at 960x580, 390x844, 844x390 and 667x375, six walkers
  on the yard road past the fallen gate.
- Classic: `classic-setup-*`, `classic-built-*` at 960x580, 390x844, 844x390
  and 667x375.

### The yard on the page (reshape)

The yard's depth on the page, CSS px, from the gate's foot to the keep's door
(each at its own height), measured by `e2e/look3d-citadel-two-yard.spec.ts`
and pinned at 60 or more sideways:

| View | Yard depth | A walker's height | Yard points hidden | Under a control |
|---|---|---|---|---|
| 844x390 | 81 | 25 | 0 of 38 | none |
| 667x375 | 74 | 23 | 0 of 38 | none |
| 960x580 | 78 | 24 | 0 of 38 | none |
| 390x844 | 115 | 13 | 0 of 38 | the last 16 px under window 1 |

Before the reshape the yard's north leg was 16 px tall at 844x390 and 13 px at
667x375, and 4 of its 21 points were behind the wall.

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
  This is a deliberate change to the test hook on the Old Keep too: at
  870x300 levels 33 to 35 now list `window:0` and `window:1` (and `wallSite`
  on level 34), which the base did not; the pixels are identical. The Old
  Keep specs that read `uiRects()` on levels 33 to 35 pass unchanged.
- Recheck of cece8b5: the yard contrast check now also compares the yard's
  road with the plateau and the ward beside it (the yard shelf's turf alone
  let a road in the plateau's own tone pass). Median 37.7 to 56.4 full and
  32.5 to 44.7 light over 50 to 62 samples; pinned at 30 and 26. With the
  yard road in the plateau's tone (yard 0x777a84, yardEdge 0x757880, plateau
  0x767982) all four views fail (1.8 to 8.4). A sim test pins that a spent
  window cannot fire again.
- Fix round, unused map: the Old Keep's west-only map `westKeep` is used by
  no level now. It is not deleted; the owner decides.
- Fix round, known and shared with level 31 (not changed): at 390x656 in the
  new interface, Start Wave measures 4.48:1 at 12.5 px, and a full gate's
  unused Repair shows its label at 1.37:1 and its warning ("Costs the third
  star") at 1.60:1 on its pale plate. Level 31 measures the same Start Wave
  and Repair. The restored audit skips these three and checks the rest.
