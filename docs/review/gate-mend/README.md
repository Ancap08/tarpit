# The gate mends itself between waves (level 31)

Date: 2026-12-10. Branch `gate-mend`. Scope: `docs/SCOPE-v5.md`, "The gate
mends itself between waves (Kyle, 2026-12-10)". The numbers are provisional
until Kyle has played the level.

## The rule as built

- When a wave clears into setup (a break) and the gate stands damaged, the
  gate gets this break's share to mend: the level's `mendShare` times the
  gate's full health (`src/sim/gate.ts`, `startMending`).
- The rules keep ticking in a break (the game loop runs setup ticks; that is
  what counts down Guards and the No loitering clock). Each setup tick adds
  share / 240, so a whole share comes back evenly over 4 seconds
  (`GATE_MEND_TICKS`). The 240th tick mends all that is left of the share,
  so the break's mending ends on exactly that tick for any share (a share
  that does not divide into 240 float steps used to leave about 1e-11 HP and
  mend for a 241st tick; fixed after verification). The plate's health therefore rises in the rules
  themselves; the drawing only shows the state, so it needs no animation of
  its own.
- It stops for the rest of the break when the gate is full, when the share is
  used, or when the gate takes damage (`movement.ts` zeroes what is left on any
  hit to the gate). Waiting longer mends no more.
- Starting the next wave ends the break: **the unused part of the share is
  lost**. An early call has no break, so nothing mends across it. The last
  wave's clear is a win, not a break.
- A fallen gate never mends.
- Repair is unchanged (same price, same amount, setup only). Before, during
  or after the mending: a partial Repair leaves the share running on top; a
  Repair that fills the gate ends the break's mending. Mending does not count
  as a bought repair, so Not a nail is kept.
- Level 31's share is 0.1 (480 HP of 4,800, 2 HP a tick). Levels 32 to 35
  carry an explicit share of 0. Levels 1 to 30 have no gate.

### Damage in a break

No enemy moves in setup, and a wave cannot end with walkers at the gate, so in
today's game nothing damages the gate in a break. "Stops when attacked" is
still a rule in the one place damage reaches the gate (the movement step) and
has a unit test that hits a mending gate through that step.

## Choices left to the builder

| Point | Choice | Why |
|---|---|---|
| How it runs in time | In the rules, on setup ticks, 4 s for a whole share | Rules time does advance in a break; this keeps it deterministic and makes the plate's rise real state, not a picture |
| Unused share at the next wave | Lost | The scope's "the break has no clock a player could sit out" |
| Share | 0.1 | See the retune below |
| Rate | share / 240 per setup tick | Long enough to watch, short enough that a player rarely starts the wave mid-mend |
| The sign on the plate | The label reads "Mending" in place of "Gate 55%" (new interface), "Gate mending" in place of "Gate" (old interface's siege plate); the bar rises. No percentage while it mends | Text only: the plate and Repair do not move, which the browser tests check. "Mending 55%" was hidden on an upright phone (see below) |
| Test players | Good and Person wait in setup until the mending stops, then decide on a Repair (`runBot`) | A player sees the bar rise; deciding before it would buy Repairs the mending covers. Only active where a gate is mending, so no other level's runs change |

## Retune (level 31 only)

Measured with `npm run sim:keep` (`src/sim/checkKeep.ts`, the step C2 test
players) and a trace of the gate's HP each time a player considers a Repair.

| Number | Before | After |
|---|---|---|
| Level 31 gate mend share | (no rule) | 0.1 (480 HP a break, over 4 s) |
| Levels 32 to 35 gate mend share | (no rule) | 0 |
| Start gold, gate HP, Repair, troll counts | 290; 4,800; 1,300 HP for 45; 4/8/10 | unchanged |

| Test player on 31 | Before | After |
|---|---|---|
| Good | 3/20, gate low 2,397, 1 Repair; gate ends at 3,697 | 3/20, gate low 2,397, 1 Repair; gate ends full (4,800) |
| Good, gate HP when it decides on a Repair after waves 0 to 5 | 4800, 4800, 2397 R, 3697, 3697, 3697 | 4800, 4800, 2877 R, 4657, 4800, 4800 |
| Good playing for the feat (W5) | 3/20, 2 Repairs | 3/20, 1 Repair |
| Person | 2/17, gate falls in wave 2 | the same |
| Beginner | 0 stars (loses) | the same |

`checkKeep` misses: **before W2, W3, W7, W9; after W2, W3, W7, W9.** Every
pinned row in `checkKeep-verifier.test.ts` is unchanged. W9's text for 31 (F1
and the nudges) is word for word the same.

Shares tried (gate HP after wave 2's break, Good's Repairs):

| Share | Good's gate when it decides | Good's Repairs | Person, Beginner |
|---|---|---|---|
| 0 | 2,397 (49.9%) | 1 | unchanged |
| 0.1 | 2,877 (59.9%) | 1 | unchanged |
| 0.2 | 3,357 (69.9%) | 0 | unchanged |
| 0.3 | 3,837 | 0 | unchanged |

Gate HP 5,400, 6,000 and 7,200 were also tried with shares 0, 0.1 and 0.2:
Person's gate still fell in wave 2 every time, and Good stopped buying a
Repair from share 0.1 up.

Why 0.1: it is the largest round share at which Good, the one test player
that repairs, still buys its Repair (the threshold is 60%; 59.9% is close to
it, so a later change to the level may tip it). A clean wave after the
damage visibly helps: Good's gate goes 4,177 to 4,657 to full over the next
two breaks. Nothing gets easier for the average test player: on level 31
only wave 2 (the trolls) reaches the gate for these players, Person and
Beginner lose the gate inside that wave, and a gate that has fallen does not
mend, so their results are identical. No other number needed to change.

What this means for Kyle: with these waves the rule mostly rewards a player
who already holds the gate through wave 2. Making it matter to a player who
nearly loses the gate would need gate damage spread over more waves (a
change to the waves), which is outside this step.

Levels 1 to 30: `npm run sim` prints 493 lines, identical before (8e1c613)
and after. Levels 32 to 35: identical rows in `checkKeep` and in the pinned
`checkKeep-verifier.test.ts`.

## What is not verified

- Damage to a mending gate in a break cannot happen in today's game; the rule
  is tested through the movement step only.
- The 3D gate model and the Classic gate drawing follow the gate's HP as
  before. A mend that crosses a damage stage (one third or two thirds) shows
  the stage change the drawing already has for a Repair; this was not looked
  at separately, and the hammer sound that follows a stage rise was not
  listened to.
- Tablets: not checked with a mending gate.
- Kyle has not played it.

## After verification (Sonnet, 2026-12-10)

- **The mending label was hidden on an upright phone (390 x 844, new
  interface, Classic and 3D).** Why: the new plate fits its label
  symmetrically around the label's centre, and the label is centred 10 px
  right of the plate's middle, 15 px left of the text area's middle. So on
  an upright phone the label gets about 164 canvas px (twice the 82 px to
  the icon side, after the 2 CSS px inset), not the area's 200; and with
  Inter loaded the fit does not shrink the font, it hides the label.
  "Gate 100%" is 142 px and fits; "Mending 2%" is 166 and "Mending 100%"
  196. Measured candidates: "Mends 100%" 171, "Gate 100% ▲" 170, "Mend
  100%" 156, "Mending" 115. The label is now the plain word "Mending" with
  no percentage (the bar shows the rise), so it has no longer worst case;
  the plate, its label position and Repair do not move. New browser tests
  (`e2e/gate-mend-phone.spec.ts`, and "on phones" in
  `e2e/look3d-gate-mend.spec.ts`) check the label is visible while mending,
  also one tick from full, at 390 x 844, 844 x 390 and 667 x 375 in both
  interfaces and both looks. They failed on the code before the fix
  (Classic and 3D, new interface, 390 x 844: "Mending 50% is hidden").
- **Classic look, known behaviour for Kyle:** when mending carries the gate
  across a damage stage (one third or two thirds of full), the Classic
  drawing plays its existing repair transition (`src/game/draw/siege.ts`,
  the stage-down "repair" moment: hammering and a patch over 1,050 ms). It is silent: the
  hammer sound plays only on a bought Repair. Left as it is; say if the
  self-mend should look different.
- The README's `npm run sim` line count was wrong (494); it is 493, the
  same before and after.

## Stills

`{classic,3d}-{old,new}-{1-mending-starts,2-mending-halfway,3-mending-done}.png`,
960 x 580, from `e2e/gate-mend.spec.ts` and `e2e/look3d-gate-mend.spec.ts`
with `GATE_MEND_REVIEW=1`: wave 1 cleared with the gate at 50%, then 2 s and
4 s into the break (at 4 s the label is back to "Gate 60%" or "Gate").
`{classic,3d}-{new,old}-390x844-mending.png`: an upright phone while the
gate mends, in CSS pixels.
