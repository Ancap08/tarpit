# Citadel tiers, step T3: level 35 in grey

Branch `citadel-tiers`. Level 35 (The Final Notice) moves from the Old Keep to
tier five, `citadel5` ("Citadel V", `src/sim/citadelFive.ts`), on level 32's
pattern (`src/sim/citadelTier.ts`). What tier five adds (docs/SCOPE-v5.md,
batch one): a ramp up to the gate that the ram climbs; the ram's rules do not
change. After T3 no level is played on the Old Keep.

Open it with the owner's link: `?keep=35`, in either look (`&look=classic`
for Classic; the stored look otherwise, 3D grey included).

## How the board differs from 32 to 34

Instead of a stair at the gate, a long siege ramp runs along the foot of the
wall from the berm (48) up to the gate's landing (96); two roads meet on the
middle shelf; west of the gate the berm is open ground.

## Board (from the rules, 30 x 15 cells)

`.` open ground, `=` road (too close), `#` castle, `~` ravine, `/` too steep,
`W` wall spot.

```
###########....###############   row 0
###########....###############   row 1
########==#....###############   row 2
########==#...............####   row 3
########========..........####   row 4
########========##############   row 5
#######W##W##W==#W##W##W######   row 6
..............============~~~~   row 7
..............============~~~~   row 8
........................==~~~~   row 9
/////////=================~~~~   row 10
.........=================~~~~   row 11
.........==......==.......~~~~   row 12
===========//////=============   row 13
===========......=============   row 14
```

- West road (main): (0, 448), (320, 448), (320, 352), (576, 352), (800, 352),
  (800, 256), up the siege ramp to (528, 256), the landing to (480, 256), the
  gate (480, 208), then level 32's yard to the keep's door (288, 100).
  1,660 px; the gate 1,360 px in; a 300 px yard.
- East road: (960, 448) to (576, 448), joining the west road at (576, 352);
  1,468 px.
- Siege ramp: x 528 to 776, y 224 to 280, from 48 at x 768 to 96 at x 528
  (16 steps); landing x 456 to 528 at 96.
- Ravine at the east end (x 832 to 960, y 224 to 416), as on 32 to 34.
- Six wall spots: (7, 6), (10, 6), (13, 6), (17, 6), (20, 6), (23, 6). No tax.
- 132 open cells: 6 spots, 37 on the yard shelf, 89 below the wall.
- Pillow windows on tier two's houses: west road 992 to 1,360 and 1,380 to
  1,660.

## Checks

- **The ram climbs the ramp and rolls back when feathered.** Sim
  (`src/sim/citadelFive.test.ts`): the ram's height rises monotonically from
  48 to 96 along the ramp; feathered at 1,280 px it rolls back more than
  25 px (31.5 measured) and climbs again. 3D
  (`e2e/look3d-citadel-five-ram.spec.ts`, desktop and upright): the drawn
  ram rises over 32 on the ramp; pressing window 0 rolls it back over 20 px,
  its height drops over 3 and its facing changes under 0.05, then it climbs
  again. Stills: `35-3d-ram-top-*`, `35-3d-ram-back-*`. The 3D ram is a grey
  procedural model (`src/game/look3d/ram.ts`).
- **Reach behind the wall:** with musketeers on the wall spots and every
  open yard-shelf cell, every point of the yard (301 points) is in range of
  at least two towers; from the wall spots alone, at least one. A control
  that moves the spots to the board's ends fails.
- **The gate mends** a share of 0.1 (`gateMend.test.ts`).
- **`?keep=35`** opens in Classic and in 3D grey (`e2e/citadel-two.spec.ts`,
  `e2e/look3d-citadel-two.spec.ts`).
- **Yard visible** at 844x390, 667x375, 960x580 and 390x844
  (`e2e/look3d-citadel-two-yard.spec.ts`). Level 35 is at dawn, so the day
  grading applies: the yard's road 34.8 to 35.7 against the ground beside it
  (full setting), the road outside 24.8 to 25.8. Upright, window 1 lies over
  6 yard points (as on 32 and 33). **Mutation:** the yard drawn in the
  plateau's tone fails the stone pin in all four views (1.6 to 7.8 against
  30); reverted.
- **Zero covered cells** and **footing** pass in 3D and Classic at every
  layout (the tier specs' cover and footing cases on 35).
- **Quartering price fix (before T3, commit d2b52b0):** the tier specs read
  the chip's price text in 3D at 390x844 and 844x390 and check that the chip
  covers no open cell.

## First-pass tune (full tuning is step T4)

Enemy health x1.1 (was 1.25 on the Old Keep), 295 gold, gate 16,900 with
Repair 4,300 for 105, a 300 px yard (was 295), mend share 0.1 (was none), the
ram 400 a second at the gate (was 375: at 375 an ignored ram left the gate
125 HP and checkKeep W11 failed).

| Bot | Stars / lives | Gate low | Gate damage by wave (HP lost in the wave) | Lives lost by wave |
|---|---|---|---|---|
| Good | 3 / 19 | 6,250 | 0, 10,650, 5,222, 0, 633, 0 | 1 in wave 2 |
| Person | 1 / 10 | 11,865 | 0, 5,035, 921, 0, 0, 0 | 10 in wave 2 |
| Beginner | 0, lost in wave 2 | fell | 16,900 in wave 2 | - |

Also tried: health 1.25 (the Good bot's gate fell), 1.0 (Person 1 / 11), 0.9
(Person 3 / 12). Neither the Good nor the Person bot has the gate broken in
wave 6, the ram's wave.

`npm run sim:keep` (checkKeep) misses W2, W3, W6, W9, W10, W12, W16
(after T2: W2, W6, W9, W10, W12, W16). W11 passes at 400.

- **W3 (needs at least 2 levels where the Person bot wins after a breach)
  now misses.** On the Old Keep, 35 was one of them. On tier five the Person
  bot takes less gate damage than the Good bot, so 35 cannot supply one.
  Options: (1) accept the miss until T4; (2) look for the second case on 34,
  whose Person bot's gate low is 741.
- **W6** now also names 35 (defending one road still wins); **W9** names 35
  (V1, L6, L8).

`npm run sim` is identical to commit d2b52b0.

## Lamps and lightning

The tier boards draw no lamps and no lightning. In 3D the night storm is a
light grading only (`src/game/look3d/sky.ts`, `skyFor`: night or day); the
Classic tier drawing has neither. So there is nothing to test on 33 to 35
(35 is at dawn). The Old Keep's lamp and lightning checks
(`e2e/keep-footing.spec.ts`) skip, as they have since T2.

## The Old Keep specs that ran on level 35

The checks now take the Old Keep level from `OLD_KEEP_LEVEL`
(`e2e/campaignOrder.ts`): the level on the Old Keep, if any. There is none
after T3, so checks of the Old Keep's Act Four siege presentation skip with
the reason "no level is on the Old Keep since citadel step T3". They come
back if a level returns there. The exhibition (`?keep=1`) is not a substitute:
it draws the older look, without the siege screens, the moving camera, road
banners, siege sounds, the siege gate art, the gate footing or the crowd fan
(tried; these checks failed there or passed without testing anything).

**Moved to the tier (run on 35, tier five):**

- `act-three-restart.spec.ts`: restart from loss, win and pause; the Classic
  and Showpiece replays; the direct link with and without the Act Three
  switch (**the `test.fixme` is removed; it passes**); map revisits with five
  restarts; Showpiece pasture released on the finale and back on level 1; the
  first finale win through the ending and back. The frame check now knows
  that a tier level plays in plain Classic in every look.
- `actThree.ts` screens fit (the level 35 step) and the act broadsides route.
- `keep-levels-phone.spec.ts`: the finale's ram at the gate and the King in
  the yard. The Keep-range check of `?keep=26` and Act Three numbers is now
  its own test.
- `keep-cost-phone.spec.ts`, `feathers.ts`, the other
  `siege-verifier-cases.ts` cases: unchanged, on 35. **Corrected in the fix
  round:** this was wrong. `siege-verifier-cases.ts` and the private-level
  check in `keep-levels-phone.spec.ts` looped over the levels on map `keep`;
  after T3 that list was empty. Of the 56 level-35 tests that left the
  `--list` with no skip, 49 were siege verifier cases and one the
  private-level load (both now run on 32 to 35); the two Old Keep audits are
  replaced by the tier audit, and the four painted-roster entries leave tier
  levels out on purpose (they draw no painted art). The `@keep-cost` stage
  failed on the tier (it waited for the Old Keep's build sites). See "Fix
  round" below.
- `m55c-visual-fixes.spec.ts`: tower drawers clear the siege controls at tier
  five's six wall spots (new).
- `m55c-audit-phone.spec.ts`: level 35's type, targets and contrast on tier
  five, with level 32's known exceptions (Start Wave 4.48:1, the unused
  Repair 1.37:1).
- `siege-sound.spec.ts`: the first ending honours the mute choice; on the
  tier the HUD's ordinary mute stays on after the ending.

**Stay on the Old Keep map by direct construction:** `src/game/draw/
siegeFormation.test.ts` (`OLD_KEEP_BOTH`: level 35's data on map `keep`).

**Skipped because the subject is gone (now uncovered):**

- the gate footing: paving to the sill (4), apron registration in the live
  opening (2) and under the portrait camera (4), the camera listener removed
  on leaving (`keep-footing.spec.ts`);
- the night storm's lamps and lightning (4, since T2);
- the moving siege view: touch targets through both moves and pause (2), the
  camera fixed under test mode and reduced motion (2) (`actThree.ts`), and
  windows taking the tap on the moving view (`siege-verifier-phone.spec.ts`);
- the held crowd's fan at the painted gate and the keg that hits it
  (`act-three.spec.ts`), and the two-road fan's ID-stable feet
  (`keep-levels-phone.spec.ts`);
- the painted siege gate's frames through damage, repair and breach, and its
  sky plates (`keep-levels-phone.spec.ts`);
- the Lifted Keep finale's phone art budget with the magnifier
  (`act-three-restart.spec.ts`);
- a private (`?keep=`) Old Keep win that saves nothing; per-level private
  loads (`keep-levels-phone.spec.ts`);
- the siege frame for reward, pause and result (4 sizes), the Old Keep half
  of the boss entrance, Old Keep wall-site drawers, the Royal Survey signs
  (since T2) (`m55c-visual-fixes.spec.ts`);
- the Old Keep screen audit and the road banners (`m55c-audit-phone.spec.ts`);
- the siege drum and mute, Act Three off, test mode with no cues
  (`siege-sound.spec.ts`);
- Repair's quote and the last stand countdown in the siege HUD (3 heights,
  `siege-verifier-cases.ts`).
- the Lifted roster for the owner's campaign finale (`sharp-roster.spec.ts`;
  the roster spec now leaves out every tier level, 33 and 34 included, which
  T2 had missed).

## Problems the moved specs found, fixed in this step

- **The finale's ending never showed.** The game picked the siege ending only
  for an Old Keep visit; on tier five a first finale win went to the campaign
  map. It now follows the Keep levels (`GameScene.openEnding`).
- **Play again after the ending started 35 on the Old Keep.** It now starts
  the level on its own board, as its card does (`TitleScene`).
- **Painted and Showpiece art stayed decoded through a tier fight** (8.8 MB
  more on a revisit at 960x580). Entering a level on the citadel now releases
  it, as entering the Old Keep did. This applies to 31 to 35.
- **The restart drift (4,320 bytes)** was Classic's ram texture (40 x 27),
  drawn the first time a ram appears and kept. It is now drawn when a level
  with a ram starts, so a restart decodes the same bytes.

## Open

- No route shows the Old Keep's Act Four siege presentation; its code stays
  (the decision is the owner's). `westKeep` is referenced only in
  `src/sim/map.ts` (its definition and `resolveMap('keep', 'west')`); no level
  uses it. Old Keep drawing code is still referenced from `GameScene`,
  `TitleScene`, `fx/moments`, `hud`, `keep/switch`, `ui/campaignScreens`,
  `ui/paperPages`, `ui/printCard`, `src/sim/keepLevels.ts` (the kit's default
  `map: 'keep'`), `src/sim/map.ts`, `src/sim/oldKeep.ts` and `src/game/keep/*`.
- The tier links `?keep=32` to `?keep=35` save a win like a campaign visit;
  the Old Keep's private link did not.
- The tiers have no siege sounds (drum, creak, bell, ram); level 35 had them
  on the Old Keep. The ending's cue still plays on the title.
- On tier five a held crowd stacks at the sill: its farthest drawn foot is at
  most 32 px out in Classic and 4 px in 3D (the T3 verification's figures).
  The 152 px given here first came from a wrong distance (the east road's gate
  distance is 1,168) in a skipped test.
- W3 (see above), W6 and W9 on 35.
- Classic keeps the decor and ram textures it draws for the session; the
  revisit checks take their reference after a tier visit.

docs/review/citadel-tiers/t3:
35-3d-ram-back-390x844.png
35-3d-ram-back-960x580.png
35-3d-ram-top-390x844.png
35-3d-ram-top-960x580.png
35-3d-setup-390x844.png
35-3d-setup-844x390.png
35-3d-yard-390x844.png
35-3d-yard-667x375.png
35-3d-yard-844x390.png
35-3d-yard-960x580.png
35-classic-setup-390x844.png
35-classic-setup-960x580.png
README.md

## Fix round (after the T3 verification)

- `npm run test:e2e` stage `@keep-cost`: the Old Keep case runs on the
  exhibition (`?keep=1`); a new case measures the same 3D phone battle on
  level 35 (low detail at or under 0.9 of full detail's frame cost).
- `siege-verifier-cases.ts` runs on every `?keep=` level, 32 to 35, on the
  chromium, tablet and phone projects, old and new interface, at 656, 664
  and 844 px on the phone: windows on all, Survey on 33, pay-off on 34,
  Repair on all, the 44 px target rule by touch. `keep-levels-phone.spec.ts`
  loads 32 to 35. `e2e/casesOf.ts` registers a failing test when such a
  generator has no cases.
- On the tiers the cases expect the tier's own copy: the old interface labels
  the gate "Gate" over its bar (as level 31 does), there are no road signs,
  and the new interface names the tax in the level's title.
- Three findings are kept as expected failures (`test.fail`, named "open
  finding"), so each turns red once it is fixed:
  1. a tier's tax chip (33, 34) is a cell across its wall spot: under 44 px by
     touch (17 to 37 px), and on the smaller phones its price has under 4 px
     of room or is hidden;
  2. the new interface's last-wave preview on 35 (and 34 in one font mode)
     wraps to three lines at 960x580 and 1024x768 and is hidden;
  3. upright in the new interface, the gate plate at the board's bottom left
     covers the second road's last stretch on 33 and 35; no corner is clear of
     both roads.
- 3D: a tier gate (32 to 35) now leans and falls outward over the road, so the
  passage opens when it falls (`look3d-citadel-tier-gate.spec.ts`).
- New tier tests: Repair on 35 by touch in Classic and 3D, the keg on a held
  crowd, `?owner=1&keep=32..35` (a win saves to the owner's record only), the
  pause and result screens at 390x664, 390x844, 1024x768 and 960x580, and the
  wave horn and a shot in real mode. The rules raise no event for a blow on
  the gate, so there is no ordinary gate-hit sound to test; the gate's sounds
  are the Old Keep's siege sounds.
