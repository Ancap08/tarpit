# Citadel tiers, step T2: levels 33 and 34 in grey

Branch `citadel-tiers`. Level 33 (Both Roads, the Royal Survey) moves from
the Old Keep to tier three, `citadel3` ("Citadel III"); level 34
(Quartering) to tier four, `citadel4` ("Citadel IV"). Both are on level 32's
pattern (`src/sim/citadelTier.ts`): the same bands and heights, the wall
along row 6 with the gate in it, the castle's plateau and the keep's raised
ward behind, a switchback approach, free placement below the wall, named
wall spots on the wall-walk and the shaped-ground rules of
`src/sim/shapedGround.ts`. Level 35 stays on the Old Keep (step T3).

Open them with the owner's link: `?keep=33` and `?keep=34`, in either look
(`&look=classic` for Classic; the stored look otherwise, 3D grey included).

## How each differs from level 32

- **Level 33:** two roads, one from each bottom corner, each climbing its own
  half of the board by two ramps, with a dry ravine down the middle between
  them; they meet at the foot of the gate's stair. Level 32 has one road.
- **Level 34:** the two roads meet head on along the bottom, and one shared
  road climbs the whole middle shelf east and back west on the berm to a gate
  east of the middle; ravines cut both ends of the shelves, and the yard runs
  west along the wall to a keep in the middle of the castle.

## Boards (from the rules, 30 x 15 cells)

`.` open ground, `=` road (too close), `#` castle, `~` ravine, `/` too steep,
`W` wall spot.

```
citadel3                                  citadel4
###########....###############   row 0   ##############################
###########....###############   row 1   ##############################
########==#....###############   row 2   ##############==##############
########==#...............####   row 3   ##############==#.........####
########========..........####   row 4   ##############========....####
########========##############   row 5   ##############========########
#######W##W##W==W##W##W#######   row 6   #############W##W##W==W##W####
..========================~~~~   row 7   ~~~~................======~~~~
..========================~~~~   row 8   ~~~~................======~~~~
..==....................==~~~~   row 9   ~~~~....................==~~~~
//=========//~~~~=========~~~~   row 10  ~~~~///////===============~~~~
..=========..~~~~=========~~~~   row 11  ~~~~.......===============~~~~
.........==..~~~~==.......~~~~   row 12  ~~~~.......==.............~~~~
===========//~~~~=============   row 13  ==============================
===========..~~~~=============   row 14  ==============================
```

- **33:** west road (0, 448), (320, 448), (320, 352), (96, 352), (96, 256),
  (480, 256), the gate (480, 208), then level 32's yard to the keep's door
  (288, 100). East road (960, 448), (576, 448), (576, 352), (800, 352),
  (800, 256), joining at (480, 256). Both 1,468 px; the gate 1,168 px in, a
  300 px yard. 93 open cells: 6 wall spots, 37 on the yard shelf, 50 below
  the wall. The Royal Survey closes wall spots (10, 6) and (19, 6).
- **34:** west road (0, 448), (384, 448), (384, 352), (800, 352), (800, 256),
  (672, 256), the gate (672, 208), (672, 160), (480, 160), the keep's door
  (480, 100); 1,468 px, the gate 1,168 px in. East road (960, 448) to the
  join at (384, 448); 1,660 px. 97 open cells: 5 wall spots, 13 on the yard
  shelf, 79 below the wall. Quartering holds wall spot (16, 6) until paid (80).

Both have a ravine at the east end (x 832 to 960, y 224 to 416), as level 32
has. It is where the gate plate and Repair stand when the board is upright:
without it no corner of an upright phone was clear of open cells.

## Rules and checks

- **Reach behind the wall** (`src/sim/citadelTiers.test.ts`): with
  musketeers on every wall spot the tax leaves and every open yard-shelf
  cell, every point of the yard road (301 points from 1,168 px) is in range
  of at least two towers, on both levels. From the wall spots alone, at
  least one. A control that moves the spots to the board's ends fails.
- **The gate mends** a share of 0.1 on both (`gateMend.test.ts`).
- **The taxes act on wall spots:** the Survey's spots refuse a tower; the
  Quartered spot refuses one until paid, then takes one (unit tests and the
  Classic and 3D specs, by pressing the coin chip).
- **Which road:** before each wave the next-wave line names each road's
  groups ("Next: East 28 Collector · West 24 Collector" on level 33). The
  specs check that it is on the page in every layout. The Old Keep's signs at
  the road mouths are not used on the tiers; they covered open cells.

## First-pass tune (full tuning is step T4)

Level 33: health x0.95 (was 1.08), 300 gold (was 275), gate 10,000 with
Repair 3,000 for 70, 11 and 10 trolls in wave 5 (was 15 and 14). Level 34:
health x1.1 (was 1), 285 gold, gate 5,600 with Repair 1,900 for 66.

| Level | Bot | Stars / lives | Gate low | Gate damage by wave (HP lost in the wave) | Lives lost by wave |
|---|---|---|---|---|---|
| 33 | Good | 3 / 15 | 2,405 | 0, 5,039, 6,557, 0, 4,736, 0 | 0, 5, 0, 0, 0, 0 |
| 33 | Person | 1 / 6 | 3,011 | 0, 3,075, 3,665, 0, 3,250, 0 | 0, 14, 0, 0, 0, 0 |
| 33 | Beginner | 0, lost in wave 1 | fell | 10,000 in wave 1 | 28 |
| 34 | Good | 2 / 20 (used Repair) | 1,999 | 0, 3,602, 540, 0, 2,245, 2,873 | none |
| 34 | Person | 2 / 17 | 741 | 0, 2,971, 2,449, 0, 2,048, 0 | 0, 3, 0, 0, 0, 0 |
| 34 | Beginner | 0, lost in wave 2 | fell | 5,600 in wave 2 | 22 in wave 2 |

Damage lands in waves 2, 3 and 5 on 33 and in waves 2, 3, 5 and 6 on 34. On
34 the Person bot does better than "scrapes through": raising enemy health to
1.14 to 1.25 makes the Good bot lose its gate (W3) before the Person bot drops
below two stars. That conflict is left for T4.

`npm run sim:keep` (checkKeep) before T2: misses W2, W3, W9, W10, W16. After:
W2, W6, W9, W10, W12, W16. W3 passes. W6 misses on 33 and 34 (defending one
road still wins). W12 misses on 34 (Quartering changes nothing for the Good
bot). W9 now names 33 (P1, V1, L1m, F1, L6) and 34 (L5). Rows 31, 32 and 35
are unchanged; `npm run sim` is identical to the branch head.

## 3D yard (the same test as level 32's)

`e2e/look3d-citadel-two-yard.spec.ts` now runs per level. Levels 33 and 34
keep their night storm grading, which greys every tone: the yard's road
against the ground beside it measures 24.9 (full) and 20.2 (light), 26.6 and
21.7 upright; the road outside 24.8 to 25.1 and 21.4 to 21.7; the yard's road
against the plateau and ward 33.0 to 52.9 and 26.4 to 42.3. Under the storm
the yard matches the outside road only on the full setting, so that relation
is checked there only. Drawn in the plateau's tone, the yard fails the stone
pin (10.9 and 12.1 against 30). Every yard point is in sight in every view;
upright, level 33's yard end lies under window 1 (6 points, as level 32).

## Drawing changes in this step

- The Quartering chip on a tier is a cell wide: "Pay 80" on one line on a
  landscape board, two lines upright (17 px there, the 9 CSS px floor at
  390x664). The Survey's closed spots carry the lock mark in the old
  interface too.
- Classic no longer traces the Old Keep's unpainted branch over a tier
  board: the tiers draw every road on their own ground.

## Old Keep specs moved to level 35

In step T1 these specs moved from 31/32 to 33 (the first Old Keep level then).
Since T2 they use `oldKeepId(1)` from `e2e/campaignOrder.ts`, which is 35
while 35 is the Old Keep; T3 moves them again:

- `e2e/keep-levels-phone.spec.ts` (the painted gate; the sky plates now follow
  35's sky: dawn, no strike plate)
- `e2e/keep-cost-phone.spec.ts`, `e2e/feathers.ts`,
  `e2e/siege-verifier-phone.spec.ts`, `e2e/act-three.spec.ts`
- `e2e/m55c-visual-fixes.spec.ts` and `e2e/m55c-audit-phone.spec.ts` (loops
  over `OLD_KEEP_IDS`)
- `e2e/act-three-restart.spec.ts` (siege replay, the direct link, map
  revisits; the revisit list is now 1 and 35)
- `e2e/keep-footing.spec.ts` (levels 35; the 33/34 rows went to the tier
  footing spec)
- `e2e/actThree.ts` (touch targets; the screens-fit check reads the level's
  own Repair price)
- `src/game/draw/siegeFormation.test.ts` (the first Old Keep level with both
  roads)

Skipped or reduced because no Old Keep level has the subject any more:

- `keep-footing.spec.ts` lamps and lightning: skip while no Old Keep level
  has the night storm.
- `m55c-visual-fixes.spec.ts` Royal Survey signs: skip while no Old Keep
  level has the Survey (the tier specs check the Survey's locks).
- `actThree.ts` touch targets: pays Quartering only if 35 has it (it does
  not; the tier specs pay it on 34).
- `act-three-restart.spec.ts` direct link without the Act Three switch:
  `test.fixme`. On 35 its setup decodes 4,320 bytes more after a restart
  (17,727,372 to 17,731,692); it fails the same way at e3fc69b with the level
  set to 35, so it is level 35's, left for T3.

The `westKeep` map: no level uses it now (33 was the last level with
`keepRoads: 'west'` on the Old Keep). Only `resolveMap('keep', 'west')` still
builds it.

## Stills

Per level (`33-` and `34-`): `3d-yard-844x390`, `3d-yard-667x375`,
`3d-yard-960x580`, `3d-yard-390x844`, `3d-setup-844x390`,
`3d-setup-390x844` (upright), `classic-setup-960x580`,
`classic-setup-390x844`.
