# Citadel tiers, step T4: tune of levels 32 to 35

Status, 2026-12-11: last round done (see "Last round" at the end). Level
35's roads now join near the siege ramp's foot and 35 is retuned; W6 passes
on 35. Level 33 is unchanged at tune A: its Royal Survey could not be made
to cost the Good bot without breaking W6 or the reach test. Open: W7
(12.40 against 12.30), W12 on 33, and W2, W9, W16 as accepted before.

Earlier status, 2026-12-10: tune A is committed (the coordinator's option 1,
`8286aef3`), then level 34's Quartering moved to the Good bot's first wall
spot with 34 retuned for it (`6c42d587`). The coordinator accepted as
misses, each with its numbers below: W7 (since passed again), the W9
margins on 34 and 35, W3 on 34 (since passed again), and W2 and W16 (the
bots' repair thresholds). No check's threshold is changed. Level 35's join
was not moved: it cannot reach about 250 px with the siege ramp kept (the
options are at the end).

Level 33's wave 1 was not softened: the Beginner bot builds along one road,
and any Goblin of the other road that reaches the gate overruns it after 60
seconds of contact, so the gate falls in wave 1 in every variant tried (ten,
from 6 to 15 east Goblins, later and slower). The ones that leave the
Beginner 8 lives or more (10 to 12 lost) drop the Good bot to 1 star or a
loss.

## How the numbers were measured

- `npm run sim:keep` (`checkKeep`) before and after each candidate.
- A local harness ran the same bots (`runBot`, the run limit of
  `checkKeep`) and added the gate damage per wave: the sum of the gate's HP
  drops while each wave runs (mending and Repair are in the breaks).
- Candidates came from a seeded random search over gate HP, Repair HP,
  start gold, enemy health (32 only, which must come down to 1.35 for
  `checkLevel`'s L7) and per-group counts and harpy flights, scored against
  the targets below, then checked with `checkKeep` itself.
- `npm run sim` was identical and level 31's `checkKeep` row was identical
  for every candidate measured.

## Before (head `fcf57a26`)

Gate damage is in HP per wave, waves 1 to 6.

| Level | Bot | Result | Lives | Gate low | Gate damage by wave |
|---|---|---|---|---|---|
| 32 | Good | won, 3 stars | 20 | 3,688 / 5,600 | 0, 0, 1347, 1124, 215, 635 |
| 32 | Person | won, 1 star | 10 | 948 | 0, 0, 2521, 1381, 1377, 1051 |
| 32 | Beginner | lost in wave 2 | 0 | fell | 0, 5600 |
| 33 | Good | won, 3 stars | 15 | 2,405 / 10,000 | 0, 5039, 6556, 0, 4736, 0 |
| 33 | Person | won, 1 star | 6 | 3,011 | 0, 3075, 3664, 0, 3249, 0 |
| 33 | Beginner | **lost in wave 1** | 0 | fell | 10000 |
| 34 | Good | won, 2 stars (3 with the feat) | 20 | 1,999 / 5,600 | 0, 3601, 539, 0, 2244, 2872 |
| 34 | Person | **won, 2 stars** | **17** | 741 | 0, 2970, 2448, 0, 2047, 0 |
| 34 | Beginner | lost in wave 2 | 0 | fell | 0, 5600 |
| 35 | Good | won, 3 stars | 19 | 6,250 / 16,900 | 0, 10649, 5221, 0, 633, 0 |
| 35 | Person | won, 1 star | 10 | 11,865 | 0, 5035, 920, 0, 0, 0 |
| 35 | Beginner | lost in wave 2 | 0 | fell | 0, 16900 |

`checkKeep` before: misses W2, W3, W6 (33, 34, 35), W9 (32 L7; 33 P1, V1,
L1m, F1, L6; 34 L5; 35 V1, L6, L8), W10, W12 (34), W16.

## Tune A (committed in `8286aef3`)

| Level | What changed |
|---|---|
| 32 | Enemy health 1.5 to 1.35 (L7's limit), gold 300 to 285; wave 2 shieldbearers 34 to 29; wave 3 trolls 6 to 7 and harpy flights 4 to 6; wave 4 wolves 31 to 26 and harpies 34 to 44; wave 5 shieldbearers 38 to 44, trolls 10 to 9; wave 6 trolls 6+14 to 5+12, shieldbearers 22 to 29. Gate unchanged (5,600). |
| 33 | Gate 10,000 to 8,000, Repair 3,000 to 2,400; wave 1 east goblins 28 to 15 (from 8 s), west 24 to 20, one harpy flight; wave 2 flights 8 to 7 and shieldbearers 26 to 30; wave 3 shieldbearers 30 to 26, flights 9 to 7; wave 4 east wolves 30 to 39, flights 11 to 12; wave 5 trolls 11+10 to 14+9, flights 6 to 4. |
| 34 | Gate 5,600 to 5,000, Repair 1,900 to 1,700 (enemy health unchanged at 1.1); wave 1 west goblins 24 to 17, one harpy flight; wave 2 trolls 6 to 4; wave 3 shieldbearers 35 to 25, flights 8 to 9; wave 4 east wolves 24 to 28, flights 8 to 9; wave 5 trolls 11+15 to 8+13, flights 7 to 9; wave 6 shieldbearers 41+32 to 47+27, trolls 24 to 28, flights 9 to 7. |
| 35 | Gate 16,900 to 10,000, Repair 4,300 to 2,500, gold 295 to 280, the ram 400 to 260 a second at the gate; wave 1 west goblins 26 to 30, one harpy flight; wave 2 shieldbearers 34 to 39, harpies 28 to 36; wave 3 trolls 9 to 10, flights 7 to 8; wave 4 flights 8 to 7; wave 5 west trolls 10 to 13, flights 6 to 7; wave 6 shieldbearers 28+22 to 24+19. |

The ram at 260 keeps W11 in the middle of its window on the 10,000 gate:
alone at the gate, the ignored ram breaks it at 240 to 300 a second and the
tarred and feathered ram leaves 1,824 / 1,143 / 462 HP at 240 / 260 / 280;
at 300 and over the feathered ram also breaks it.

| Level | Bot | Result | Lives | Gate low | Gate damage by wave |
|---|---|---|---|---|---|
| 32 | Good | won, 3 stars | 20 | 2,888 / 5,600 | 0, 0, 2513, 758, 0, 0 |
| 32 | Person | won, 2 stars | 14 | 927 | 0, 0, 3920, 1313, 416, 0 |
| 32 | Beginner | lost in wave 3 | 0 | fell | 0, 5600 |
| 33 | Good | won, 3 stars | 20 | 1,965 / 8,000 | 0, 4841, 2973, 0, 5419, 0 |
| 33 | Person | won, 2 stars, after a breach | 12 | fell | 0, 3810, 4989, 0, 0, 0 |
| 33 | Beginner | lost in wave 2 (19 lives lost in wave 1) | 0 | fell | 8000 |
| 34 | Good | won, 2 stars (3 with the feat, 14 lives) | 14 | fell | 0, 3435, 1761, 0, 1718, 3484 |
| 34 | Person | won, 1 star | 10 | 1,678 / 5,000 | 0, 2700, 1122, 0, 0, 875 |
| 34 | Beginner | lost in wave 2 | 0 | fell | 0, 5000 |
| 35 | Good | won, 3 stars | 20 | 831 / 10,000 | 0, 9169, 3275, 0, 2129, 0 |
| 35 | Person | won, 1 star, after a breach | 11 | fell | 0, 10000 |
| 35 | Beginner | lost in wave 2 | 0 | fell | 0, 10000 |

`checkKeep` with tune A: W1, W4, W5, W10, W11, W13 to W15 pass; misses W2,
W3, W6 (35), W7, W9, W12, W16.

| Check | Before | Tune A | Why |
|---|---|---|---|
| W2 | miss (0 of 5) | miss (1 of 5: 33) | The Good bot repairs at 60 % with 70 gold spare; only on 33 does going without Repair cost it the gate. On 32 and 34 its gate either holds without Repair or Repair costs the feat star, which W2 counts against it. |
| W3 | miss | miss | Person now wins after a breach on 33 and 35 (with 31), but the Good bot's gate falls on 34. |
| W6 | miss on 33, 34, 35 | **pass on 33 and 34**, miss on 35 | 35: the roads share 688 px before the gate and the approaches are 480 and 672 px, so one road's cells still cover the shared stretch. It needs the roads to join nearer the gate (a map change). |
| W7 | pass (13.80 to 12.00) | **miss** (12.80) | The Person mean over 31 to 35 must fall to 12.30; 31 is fixed at 17, so 32 to 35 must average 11.1 lives. |
| W9 | 32 L7; 33 P1 V1 L1m F1 L6; 34 L5; 35 V1 L6 L8 | 32 V1; 33 L6; 34 L1m L5 L6; 35 V1 L1m F1 L5 L6 | 32 and 33 improve; 34 and 35 become fragile: with 10 more gold the Good bot drops to 1 star on 35 and with 15 % less to 0 on 34. L5 on 34 and 35: the Person loses 2 lives to wave 1's new harpy flight. V1: a single Longbow (32) or Musketeer (35) still wins 2 to 3 stars. |
| W10 | miss | **pass** | Without windows the Good bot repairs and loses the feat star on 32. |
| W12 | miss on 34 | miss on 33 and 34 | The Good bot never pays the Quartering: even when the spot (16, 6) is free it does not build there, so its price changes no score. 33's Survey stopped mattering with the new waves. |
| W13 | pass | pass | |
| W16 | miss | miss | The Person bot repairs only under 30 %; on 32 it repairs once and loses the feat star for no lives; on 34 it does not repair. |

Partial commits do not work: keeping only 32 and 33 (34 and 35 as before)
measured W3 pass, W10 pass, but W7 miss (14.00) and W13 miss (the Person
bot then takes the No-nails feat on both 32 and 34).

## Level 34: Quartering on the Good bot's first spot (committed in `6c42d587`)

The tax was on (16, 6), which no bot built on, so paying it changed no
score (W12). With all five wall spots free the Good bot builds (19, 6)
first, so the tax moved there. Five wall spots and the reach test are
unchanged. Unpaid, the Good bot settles for (22, 6), late, needs a Repair
and loses the feat star (2 stars, gate low 500); paying 80 for the spot it
keeps the feat (3 stars, no Repair). That is the choice W12 asks for.

Retune, only as far as the move needed: gold 285 to 300; wave 1 loses its
harpy flight; wave 2 flights 4 to 5; wave 3 shieldbearers 25 to 29, trolls
9 to 8, flights 9 to 8; wave 4 wolves 30+28 to 26+24, flights 9 to 8; wave 6
east shieldbearers 27 to 23, trolls 28 to 24. Gate 5,000 / 1,700 as tune A.

The spot is next to the gate, and its tap chip (1.3 cells each way along the
wall) covered the gate and its passage road. A chip beside the gate now
moves along the wall away from the passage and fits between the passage and
the next open spot, measured at the projected corners of both wall-row
edges (in the upright 3D view the cells slant along the wall). Upright in
3D at 390 x 844 it is 33 x 54 px. Siege-verifier and level 34 cover specs
pass at every size.

## Committed numbers (head `6c42d587`)

Gate is the HP at the end of the run (the Good bot's low for `checkKeep` is
in its row: 32 2,888, 33 1,965, 34 500, 35 831).

| Level | Bot | Result | Lives | Gate at end | Gate damage by wave | Repairs |
|---|---|---|---|---|---|---|
| 32 | Good | won, 3 stars | 20 | 2,888 / 5,600 | 0, 0, 2513, 758, 0, 0 | 0 |
| 32 | Person | won, 2 stars (3 with the feat) | 14 | 927 | 0, 0, 3920, 1313, 416, 0 | 1 |
| 32 | Beginner | lost in wave 3 | 0 | fell | 0, 5600 | 0 |
| 33 | Good | won, 3 stars | 20 | 1,965 / 8,000 | 0, 4841, 2973, 0, 5419, 0 | 3 |
| 33 | Person | won, 2 stars, after a breach | 12 | fell | 0, 3810, 4989, 0, 0, 0 | 0 |
| 33 | Beginner | lost in wave 2 (19 lives lost in wave 1) | 0 | fell | 8000 | 0 |
| 34 | Good | won, 2 stars (3 with the feat, paying the tax) | 18 | 500 / 5,000 | 0, 2368, 697, 0, 460, 4499 | 1 |
| 34 | Person | won, 1 star | 7 | 2,466 | 0, 1929, 1106, 0, 0, 522 | 0 |
| 34 | Beginner | lost in wave 2 | 0 | fell | 0, 5000 | 0 |
| 35 | Good | won, 3 stars | 20 | 831 / 10,000 | 0, 9169, 3275, 0, 2129, 0 | 3 |
| 35 | Person | won, 1 star, after a breach | 11 | fell | 0, 10000 | 0 |
| 35 | Beginner | lost in wave 2 | 0 | fell | 0, 10000 | 0 |

Before and after, stars / lives (head `fcf57a26` against `6c42d587`):

| Level | Good | Person | Beginner |
|---|---|---|---|
| 32 | 3/20 to 3/20 | 1/10 to 2/14 | wave 2 to wave 3 |
| 33 | 3/15 to 3/20 | 1/6 to 2/12 | wave 1 to wave 2 |
| 34 | 2/20 to 2/18 | 2/17 to 1/7 | wave 2 to wave 2 |
| 35 | 3/19 to 3/20 | 1/10 to 1/11 | wave 2 to wave 2 |

`checkKeep` at `6c42d587`: W1, W3, W4, W5, W7 (13.80 to 12.20), W10, W11,
W13, W14, W15 pass. Misses:

- W2: 1 of 5 levels (33) benefit from Repair (accepted).
- W6 on 35 only: west road alone 3 stars, 20 lives, gate low 3,773 (33 and
  34 pass; on 34 the east road alone wins 2/15 with the gate fallen, the west
  road alone loses).
- W9: 32 V1 (a Longbow alone 3/20); 33 L6; 34 P1 (Person 7 lives, siege
  levels need 8), V1 (a Longbow alone 3/12); 35 V1 (a Musketeer or Longbow
  alone 2/17), L1m, F1, L5, L6 (Good drops to 1/8 with 10 more gold).
  Accepted as margins on 34 and 35.
- W12 on 33 only: the Survey changes no score with tune A's waves (with and
  without it 3/20). 34 passes. Not in the accepted list: open.
- W16: the Person bot repairs only under 30 % (accepted).

`npm run sim` and level 31's `checkKeep` row are identical to before.

Tune A also put a Harpy flight in 35's wave 1, so the upright preview reads
"Next: East 31 Collector, 4 Harpy · West 30 Collector" on two lines; at
390 x 664 it fell to 10 CSS px. Two-line siege previews now close up by
2 px and keep 20 px (`153f9cad`).

## The conflicts

1. **34: the Good bot holding the gate (W3) against one road losing (W6).**
   Among the best-scoring 34 candidates of three searches (750 draws), every one that kept Good's gate standing also let Good
   win from the east road alone; every one where the east road alone lost
   had Good's gate fall.
2. **34 and 35: Person 1 star with lives clearly lost against the W9
   margins (L1m, L6, F1).** Candidates with the Person at 8 to 11 lives
   flip the Good bot by a star or more for ±10 gold or ±5 % health; the
   bot results are not smooth in these numbers (one harpy flight more or
   less in wave 1 moves 35's Good from 3 stars and 20 lives to 1 star and 9).
3. **W7 against rising difficulty from a 2-star 32.** With 31 fixed at 17,
   a 2-star 32 (12+ lives) leaves 33 to 35 at about 10.6 lives on average,
   which is the 1-star band, so 33 cannot also be 2 stars.

## Ram roll-back

The bots never meet the ram at the gate in a full run (wave 6 gate damage
is 0 for every bot, before and with tune A), so a bigger roll-back changes
no bot result either way. Feathering the ram becomes a real choice only if
the ram reaches the gate in play, which needs a tougher or escorted ram,
not a longer roll-back. No rule change is proposed.

## Level 35: the join (not moved; options)

The roads share 688 px before the gate: the east road joins at (576, 352),
then the shared road climbs the berm at x 800, runs west to the siege ramp's
foot at x 768, up the ramp (x 768 to 528, berm 48 to plateau 96) and over
the landing to the gate at (480, 208). From the ramp's foot to the gate is
288 + 48 = 336 px, so with this ramp no join can share less than 336 px.
About 250 px needs the join at x 682 or west, which is on the ramp's slope
(height about 65 there, against the berm's 48).

1. **Shorter, steeper ramp.** The ramp's foot moves to x 664 or west (136 px
   long, about 1 in 2.8, against 240 px now). The west road comes up the
   middle shelf to x 680 and onto the berm; the east road crosses the low
   ground to x 800, climbs to the berm and runs west to join at (680, 256).
   Shared about 248 px. The gate distance falls from 1,360 to about 1,120,
   so the tests pinning 1,360 / 1,660 / 1,468 and the window stretch "992 to
   1,360 px" change, the stills are retaken, and 35 is retuned. Whether W6
   then passes is unknown until built. Footing on a 1 in 2.8 slope is not
   yet checked.
2. **Join at the ramp's foot.** The east road arrives from the south at
   (768, 256); ramp unchanged. Shared 336 px (half of now). Smaller map
   change; W6 unknown.
3. **Join on the ramp's slope with a side ramp.** The ramp is unchanged; the
   east road climbs a short side ramp onto the slope. It meets the slope with
   a 17 to 25 px height step, which needs footing work. Shared about 250 px.

Recommended: 2 first (smallest change, measures whether halving the shared
stretch is enough for W6); 1 if it is not. 35 stays at tune A until then.

## Last round (2026-12-11)

### Level 35: join at the ramp's foot (option 2)

- The east road now comes in from the east along the berm:
  (960, 448) to (840, 448), up to the berm at (840, 256), and joins the west
  road at (800, 256), which is the shared road's turn above the ramp's foot.
  The roads share **368 px** to the gate, not 336. The join cannot be at
  the foot itself (768, 256) unless the west road climbs at x 768, and that
  shortens the gate distance from 1,360 to 1,296. The ramp, the west road,
  the gate distance (1,360) and the window stretch are unchanged. Road
  lengths: west 1,660, east 1,020.
- The east climbs are at x 840. At x 864 and 856 the upright Repair plate
  covered the climb (siege-verifier "repair covers an approach"). At x 840
  the clearance is 16 px.
- The east ravine is columns 27 to 29 (x 864 up). With column 27 open, the
  gate plate covered open cells 27,7 to 27,9.
- Reach test (with its failing control), the yard at four sizes, zero
  covered cells and footing all pass (`citadelFive.test.ts`,
  `look3d-citadel-two*`, siege-verifier).
- Retune: gate 9,500 (was 10,000), Repair 2,400, gold 260, the ram 240 a
  second at the gate. Wave counts are in `keepLevels.ts`. W11 window on
  this gate: the ignored ram alone breaks it from 220 to 280 a second; the
  feathered ram leaves 2,006 / 643 / 0 HP at 220 / 260 / 280. Wave 6's
  shieldbearers are 34 east and 13 west, not 35 and 12: the wide-metric
  wave preview wrapped and hid at 960 x 580 and 390 x 656 with 35 + 12, and
  at 1024 x 768 with 34 + 12. No count with 12 west fits at every size. With
  34 + 13 the Person bot keeps its gate (327 HP left, 3 stars, 12 lives)
  instead of winning 2 stars after a breach. Every other bot result and
  every W status is the same. Spacing, harpy timing, ram and Grumblemaw
  delays (504 variants) did not bring the breach back with a count that
  fits.
- **W6 passes on 35.** East road alone: 2 stars, 15 lives, gate fell. West
  road alone: 2 stars, 20 lives, gate fell.

### Level 33: Royal Survey (W12)

The Good bot's own wall spots are (10, 6) first, then (13, 6). Of the 15
Survey pairs that keep 6 wall spots, 12 pass the reach test for the spots
that stay open. The table shows each pair measured on the best retune
(gate 9,500 / 2,900, gold 285):

| Survey closes | Good with / without Survey | Person | Reach | W6 on 33 | W12 |
|---|---|---|---|---|---|
| (10, 6), (13, 6) | 3/17 / 3/20 | 1/10 | **fails** (yard x 352 to 416 out of reach) | ok | ok |
| (10, 6), (16, 6) | 3/17 / 3/20 | 1/10 | ok | **miss** (each road alone 3/20) | ok |
| (10, 6), (19, 6) or (22, 6) | 3/17 / 3/20 | 3/15 | ok | **miss** | ok |
| any pair without (10, 6) | no cost | | | | **miss** |

No pair passes reach, W6 and W12 together. 33 stays at tune A (Survey
(10, 6), (19, 6)). W12 on 33 is open. This is a decision for Kyle: accept
W12 on 33, or change the reach test or the wall spots.

Beginner, wave 1 on 33: one more search weighted for it (on every Survey
variant) still lost 15 to 19 lives in wave 1 every time. Not softened.

### Committed numbers (last round)

| Level | Bot | Result | Lives | Gate low / end | Gate damage by wave | Repairs |
|---|---|---|---|---|---|---|
| 32 | Good | won, 3 stars | 20 | 2,888 / 5,600 | 0, 0, 2513, 758, 0, 0 | 0 |
| 32 | Person | won, 2 stars | 14 | 927 | 0, 0, 3920, 1313, 416, 0 | 1 |
| 32 | Beginner | lost in wave 3 | 0 | fell | 0, 5600 | 0 |
| 33 | Good | won, 3 stars | 20 | 1,965 / 8,000 | 0, 4841, 2973, 0, 5419, 0 | 3 |
| 33 | Person | won, 2 stars, after a breach | 12 | fell | 0, 3810, 4989, 0, 0, 0 | 0 |
| 33 | Beginner | lost in wave 2 (19 lives lost in wave 1) | 0 | fell | 8000 | 0 |
| 34 | Good | won, 2 stars (3 with the feat, paying the tax) | 18 | 500 / 5,000 | 0, 2368, 697, 0, 460, 4499 | 1 |
| 34 | Person | won, 1 star | 7 | 2,466 | 0, 1929, 1106, 0, 0, 522 | 0 |
| 34 | Beginner | lost in wave 2 | 0 | fell | 0, 5000 | 0 |
| 35 | Good | won, 3 stars | 20 | 309 / 9,500 | 0, 9192, 1759, 0, 1661, 7080 | 3 |
| 35 | Person | won, 3 stars | 12 | 327 | 0, 6304, 338, 0, 1791, 4533 | 0 |
| 35 | Beginner | lost in wave 2 | 0 | fell | 0, 9500 | 0 |

Feat bots on 35: Good 3 stars, 20 lives (4 repairs); Person 3 stars, 12.

Before (head `fcf57a26`) and now, stars / lives:

| Level | Good | Person | Beginner |
|---|---|---|---|
| 32 | 3/20 to 3/20 | 1/10 to 2/14 | wave 2 to wave 3 |
| 33 | 3/15 to 3/20 | 1/6 to 2/12 | wave 1 to wave 2 |
| 34 | 2/20 to 2/18 | 2/17 to 1/7 | wave 2 to wave 2 |
| 35 | 3/19 to 3/20 | 1/10 to 3/12 | wave 2 to wave 2 |

### `checkKeep` (last round)

| Check | Result | Note |
|---|---|---|
| W1 | ok | |
| W2 | miss | 1 of 5 levels (33) benefit from Repair (accepted) |
| W3 | ok | Good holds on 31 to 35; Person wins after a breach on 31 and 33 (35 no longer: see wave 6 above) |
| W4 | ok | |
| W5 | ok | featGood 3 stars on 31, 33, 35 |
| W6 | ok | 33, 34 and now 35 |
| W7 | **miss** | Person mean 12.40 against 12.30 (35's Person is 3/12) |
| W9 | miss | 31 F1 (as before T4); 32 V1; 33 L6; 34 P1, V1; 35 V1, F1, L5, L6, L8 (Good gate low 3.2 %) |
| W10 | ok | |
| W11 | ok | feathered ram leaves 1,324 HP; ignored breaks the gate |
| W12 | **miss on 33** | 34 ok; 33 see above |
| W13 to W15 | ok | |
| W16 | miss | Person bot repairs only under 30 % (accepted) |

`npm run sim` and level 31's `checkKeep` row are identical to before.

Stills of the new map: `35-3d-yard-844x390.png`, `35-3d-yard-390x844.png`,
`35-classic-setup-960x580.png` in this folder (taken with
`CITADEL_REVIEW=1`; level 35's stills now go to `t4/`).

## Fix round: tax chips in the 3D look (2026-12-11)

Tap area on the page, width x height in CSS px, before and after (3D look):

| Level, chip | 390 x 664 | 390 x 844 | 844 x 390 |
|---|---|---|---|
| 33, first | 45.0 x 40.9 to 45.0 x 44.5 | 44.3 x 46.9 (same) | 60.5 x 44.8 (same) |
| 33, second | 45.0 x 41.9 to 45.0 x 44.5 | 44.3 x 50.1 (same) | 60.5 x 39.8 to 60.5 x 44.2 |
| 34 | 44.5 x 37.9 to **44.5 x 31.3** | 44.3 x 45.0 to **44.3 x 42.4** | 60.5 x 44.2 (same) |

Level 34's "80" shows at every size now (it was hidden at 390 x 656 and
664). Classic is unchanged: every chip is 44 px or more both ways.

**Open: level 34 upright.** The chip stands on the wall between the open spot
(16, 6) and the gate's passage. Upright in 3D the wall runs down the screen,
and the room between the spot's drawn box and the passage is 62 to 66 game
units along it: 31.3 CSS px at 390 x 664 and 42.4 at 390 x 844 (88 and 69 units
would be 44 px). Before this round the tap area reached 13 units into the
passage, where a tap aims a Special at the road; it now stops at it. 44 px
tall needs one of: letting the tap area over the passage, over the edge of
(16, 6), a different spot for the Quartering, or a closer upright camera
(the camera batch). The new 3D test pins 34's height at these values.
