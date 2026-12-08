# Milestone 68: levels 26 to 30 on the Mountain Pass

Branch `m66-act-three`. Everything here is behind `?act3=1` (or the owner
link). This folder also records the changes the owner's rulings asked for
after milestones 66 and 67: L8's scope, and levels 21, 22 and 24 reshaped.

## What was built

- **L8 scoped.** `checkCampaign` takes Good's mean-lives drop over the first
  twenty stops only (`GATE_LIMITS.meanLivesDropStops`). A test holds that
  the figure for a twenty-level list does not move when later levels are
  added, in both a passing and a failing case. Levels 1 to 10 and 1 to 20
  give the results they gave before (`npm run sim`: "P1–P2, L1–L8 and R6
  pass", 72.70 minutes; "Twenty levels … pass", 134.47 minutes).
- **Levels 26 to 30** in `src/sim/actThreeLevels.ts`, with contexts (nine
  `late`, level 30 `finale`).
- **The goat track.** `PASS_GOAT_TRACK` in `src/sim/map.ts`, `levelMap`,
  and a `validLevel` rule that accepts a named road off the Keep only where
  the level's board has it. The change to `validLevel` is seven lines; it
  did not grow into more, so level 29 is the scope's level and not a
  tax-pair stand-in.
- **Levels 21, 22 and 24 reshaped** for margin (ruling 2).
- **Game:** words for 26 to 30, the goat track drawn in Classic (narrower
  than the road, through the crags), the card thumbnail showing it, the
  next-wave line naming "Road" and "Track", and the owner page laid out
  for 35 levels on a phone in both interfaces.

## The level gate, levels 21 to 30

Stars/lives. Every row is `checkLevel` on the shipped level.

| # | Gold | HP | Waves | Good | Person | Beginner | Feathers | Person, no specials | Feat Good (base, hp-2, hp+2, g-10, g+10) | Feat Person | Best one-tower | Minutes | Peak | Gate |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 21 | 178 | 1.236 | 6 | 3/20 | 2/15 | 0/0 | 0/0 | 0/0 | 3/20 3/20 3/20 3/20 3/20 | 2/15 | musketeer 1/10 | 5.52 | 26 | pass |
| 22 | 128 | 1.16 | 8 | 2/16 | 1/10 | 0/0 | 2/13 | 1/7 | 3/13 3/12 3/13 3/13 3/12 | 1/7 | musketeer 1/9 | 8.14 | 26 | pass |
| 23 | 300 | 0.89 | 6 | 3/20 | 2/15 | 0/0 | 2/15 | 2/15 | 3/20 3/20 3/20 3/20 3/20 | 2/15 | musketeer 1/4 | 5.69 | 14 | pass |
| 24 | 229 | 0.85 | 10 | 2/15 | 1/10 | 0/0 | 1/1 | 0/0 | 3/12 3/12 3/12 3/12 3/12 | 1/6 | musketeer 1/10 | 8.64 | 25 | pass |
| 25 | 290 | 1.15 | 7 | 2/18 | 2/13 | 0/0 | 1/1 | 1/8 | 3/15 3/17 3/16 3/15 3/15 | 1/8 | musketeer 1/4 | 7.21 | 29 | pass |
| 26 | 188 | 1.35 | 9 | 2/14 | 1/9 | 0/0 | 1/7 | 1/9 | 3/13 3/13 3/14 3/13 3/14 | 1/9 | mortar 1/5 | 8.79 | 14 | pass |
| 27 | 200 | 1.1 | 9 | 3/20 | 2/14 | 0/0 | 0/0 | 0/0 | 3/20 3/20 3/20 3/20 3/20 | 2/14 | musketeer 1/2 | 6.71 | 37 | pass |
| 28 | 210 | 1.18 | 7 | 2/17 | 2/13 | 0/0 | 2/16 | 1/10 | 3/13 3/13 3/12 3/15 3/13 | 1/10 | longbow 1/10 | 7.28 | 23 | pass |
| 29 | 152 | 1 | 6 | 3/20 | 2/14 | 0/0 | 2/17 | 0/0 | 3/20 3/20 3/20 3/20 3/20 | 2/14 | musketeer 1/9 | 7.08 | 26 | pass |
| 30 | 265 | 1.35 | 8 | 2/14 | 1/10 | 0/0 | 0/0 | 1/7 | 3/13 3/13 3/12 3/13 3/13 | 1/7 | longbow 1/10 | 7.52 | 16 | pass |

Person's lives sum to 123 over the ten levels: a mean of 12.3 against Act
Two's 13.8, a step of exactly 1.5 (`GATE_LIMITS.actMeanDrop` is 1.5).
`checkCampaign` over levels 1 to 30 fails no rule; S1's largest fall
between neighbours from level 11 on is 5 (the limit is 5: 21 to 22 and 23
to 24).

Taxes, Person's lives with the tax and without it, in the five trials:

Level 25: base rationing 13→18; base windowTax 13→19; hp-2% rationing 15→18; hp-2% windowTax 15→19; hp+2% rationing 13→18; hp+2% windowTax 13→18; gold-10 rationing 13→18; gold-10 windowTax 13→18; gold+10 rationing 13→18; gold+10 windowTax 13→19
Level 28: base curfew 13→20; hp-2% curfew 15→20; hp+2% curfew 13→20; gold-10 curfew 13→20; gold+10 curfew 13→20

## Margin

Good, then Person, under the gate's four sensitivity changes and under
plus and minus 10 gold:

| # | hp -5% | hp +5% | gold -15% | gold +15% | gold -10 | gold +10 |
|---|---|---|---|---|---|---|
| 21 | 2/18, 2/19 | 2/15, 2/12 | 2/14, 2/16 | 3/20, 3/20 | 3/20, 2/15 | 3/20, 2/15 |
| 22 | 2/18, 2/14 | 2/15, 1/9 | 2/15, 1/11 | 2/18, 1/11 | 2/15, 1/10 | 2/18, 1/10 |
| 23 | 3/20, 2/15 | 3/20, 2/15 | 3/20, 3/20 | 2/15, 3/20 | 3/20, 2/18 | -, - |
| 24 | 2/15, 1/11 | 2/14, 1/10 | 2/16, 1/10 | 2/16, 1/10 | 2/16, 1/10 | 2/15, 1/10 |
| 25 | 2/18, 2/15 | 2/16, 2/13 | 2/18, 1/9 | 2/20, 2/18 | 2/18, 2/13 | 2/18, 2/13 |
| 26 | 2/14, 1/10 | 2/14, 1/9 | 2/13, 1/9 | 2/14, 1/10 | 2/14, 1/10 | 2/14, 1/10 |
| 27 | 3/20, 2/15 | 3/20, 2/13 | 3/20, 2/13 | 3/20, 2/16 | 3/20, 2/14 | 3/20, 2/14 |
| 28 | 2/18, 2/16 | 2/14, 2/13 | 2/14, 2/12 | 2/17, 2/16 | 2/15, 2/13 | 2/18, 2/13 |
| 29 | 3/20, 3/20 | 3/20, 2/13 | 3/20, 2/14 | 3/20, 2/14 | 3/20, 2/14 | 3/20, 2/14 |
| 30 | 2/14, 1/11 | 2/13, 1/8 | 2/13, 1/11 | 2/14, 1/11 | 2/14, 1/10 | 2/14, 1/10 |

Level 23's +10 gold cell is empty because 310 is over the gate's start
gold limit of 300 (the level is unchanged from milestone 66).

The whole gate run again with the start gold moved (Good, Person in
brackets). This is a harder test than the gate itself asks: each cell
re-runs every rule, including that cell's own plus and minus 15%.

| # | -10% | -5% | base | +5% | +10% |
|---|---|---|---|---|---|
| 21 | 160: fails V1,F1,L6 (3/20, 2/17) | 169: pass (3/20, 2/15) | 178: pass (3/20, 2/15) | 187: pass (3/20, 2/15) | 196: pass (3/20, 2/18) |
| 22 | 115: pass (2/15, 1/11) | 122: pass (2/16, 1/10) | 128: pass (2/16, 1/10) | 134: pass (2/14, 1/10) | 141: pass (2/18, 2/14) |
| 23 | 270: fails F2 (3/20, 3/20) | 285: fails F2 (3/20, 3/20) | 300: pass (3/20, 2/15) | 315: fails L7 (-, -) | 330: fails L7 (-, -) |
| 24 | 206: fails F1 (2/16, 1/10) | 218: pass (2/16, 1/10) | 229: pass (2/15, 1/10) | 240: pass (2/15, 1/9) | 252: pass (2/15, 1/10) |
| 25 | 261: fails F1,T1,L1m (2/19, 2/13) | 276: fails T1,F1 (2/18, 2/13) | 290: pass (2/18, 2/13) | 305: fails L7 (-, -) | 319: fails L7 (-, -) |
| 26 | 169: fails F3 (2/14, 1/9) | 179: pass (2/14, 1/10) | 188: pass (2/14, 1/9) | 197: pass (2/14, 1/10) | 207: pass (2/14, 1/10) |
| 27 | 180: fails P1 (3/20, 2/13) | 190: pass (3/20, 2/14) | 200: pass (3/20, 2/14) | 210: pass (3/20, 2/14) | 220: fails V1 (3/20, 2/15) |
| 28 | 189: fails F1,T1,L1m (2/13, 2/14) | 200: fails F1,L1m (2/15, 2/13) | 210: pass (2/17, 2/13) | 221: fails V1,F1 (2/18, 2/13) | 231: fails F2,F3,V1,F1 (2/19, 2/13) |
| 29 | 137: pass (3/20, 2/14) | 144: pass (3/20, 2/14) | 152: pass (3/20, 2/14) | 160: pass (3/20, 2/14) | 167: pass (3/20, 2/14) |
| 30 | 239: fails F3,F1,L1m (2/12, 1/10) | 252: fails F3 (2/14, 1/10) | 265: pass (2/14, 1/10) | 278: fails V1 (2/14, 1/10) | 292: fails F1 (2/14, 2/12) |

Read against ruling 2:

- **Level 21** was a 165 to 167 window. It now passes the whole gate at
  19 of the 20 start-gold figures tried from 165 to 197 (base 178: minus
  7% to plus 10%; 173 fails L6, and 165, 169 to 172, 174, 178 to 183, 187
  to 191, 196 and 197 pass). It does **not** reach minus 10%: at 160 to 164
  a Longbow-only build earns two stars (V1). A version that passes the
  full plus and minus 10% exists (start gold 183, with wave 5's
  shieldbearers 0.35 s after its trolls and not 1.6 s), but Person ends it
  on 16 lives, which breaks two campaign rules at once: the fall to level 22
  becomes 6 (S1 allows 5) and the act's step becomes 1.4. The shipped
  version keeps the campaign rules and gives up the bottom 3% of the band.
  At minus 15% Good drops from three stars to two, and at plus 15% Person
  earns the third star; both are inside what the gate's L6 allows.
- **Level 22**: plus 10 gold and minus 15% no longer change either
  player's stars (was 2/15 and 1/9 jumping to 2/20 and 2/20). All five band
  cells pass; at plus 10% Person earns a second star.
- **Level 24**: plus 10 gold and minus 15% no longer change either
  player's stars (was Good 1/7 at minus 15%). Four of five band cells pass;
  at minus 10% the feat-pursuing Good bot falls short (F1).
- **Level 29** passes all five cells; 26 passes four, 27 three.
- **Levels 28 and 30 pass at their own start gold only** under this
  harder test, as the unchanged levels 23 and 25 do. Good's and Person's
  own results are steady across the band on both (see the brackets); what
  fails in the neighbouring cells is the feat-pursuing bot or a
  Longbow-only build crossing a line. Two more tuning rounds did not widen
  them. They pass the gate proper, including its own sensitivity trials.

## Why the act's step has nothing to spare

Three of the gate's rules hold Person's lives up on six of the ten levels:

- Not a penny (21, 23, 27, 29) is earned on 20 lives and the gate uses the
  plain Good bot for it, so Good must finish on 20; P1 keeps Person within
  6 of Good, so Person ends on 14 or more.
- A taxed level (25, 28) needs Person on 13 or more under every small
  nudge.
- S1 allows no fall of more than 5 between neighbouring levels.

With those floors the lowest sum the act can reach is about 119; it stands
at 123, and 123 is the most the step allows.

## Tests

`src/sim/checkLevel.test.ts`

- L8 covers the first twenty stops only; later stops do not move its drop

`src/sim/actThree.test.ts` (25 tests)

- follows Act Two, keeps its own list and leaves the first two acts alone
- holds each level to the idea it was approved with
- level 21 … level 30 passes the level gate (ten tests)
- level 21 … level 30 plays the same twice for Good and Person (ten tests)
- passes every campaign rule across levels 1 to 30
- is harder for the person-like player than Act Two
- opens the goat track when wolves leave it undefended on level 29

`src/sim/passRoads.test.ts` (the roads test for the Pass, 8 tests)

- is a variant of the Pass: the same board with one named road more
- enters at the west edge, crosses crag only, and joins the road where the crest begins
- takes no build site: the mask is the Pass mask
- is 1248 px against 2016 px by the road, and skips the 1152 px of the coil and the climb
- lines the two roads up from the join on, and nowhere before it
- is opened by a Pass level that names a road, and by nothing else
- the gate refuses a named road the board does not have
- on level 29 the wolves come by the track and reach the crest without setting foot on the coil

`src/game/actThreeFrame.test.ts`, `src/game/ui/siege-verifier.test.ts`:
names, twists, notices, replies and tips for all ten levels; the card's
rule rows read from the level; level 25 leads to 26 and level 30 to 31.

Browser, `e2e/act-three-pass.spec.ts` (960 x 580, mouse, Classic)

- the Act Three page has ten stops and every Pass level starts on the Pass with its own rules
- on level 29 the wolves walk the goat track, join the road at the crest and can be shot there
- winning level 25 leads on to level 26 with no act close, and level 26 walks the coil

Browser, `e2e/act-three-pass-phone.spec.ts` (390 x 844, touch, portrait)

- each Pass level card fits a phone and names its rules
- level 29 plays in portrait: the next-wave line fits and a tap builds over the goat track's join
- the owner page holds a tips button for all 35 levels on a phone in Classic
- the owner page holds a tips button for all 35 levels on a phone in Paper

## Stills

Written by the two specs above when run with `M68_REVIEW=1`. Classic.

| File | Shows |
|---|---|
| `act-three-map-960x580.png`, `act-three-map-390x844.png` | Act Three's page with ten stops |
| `card-26…30-960x580.png`, `card-26…30-390x844.png` | the five level cards |
| `level-26…30-setup-960x580.png` | each level before its first wave |
| `level-26-coil-960x580.png`, `level-26-coil-close-960x580.png` | wolves on all three lanes of the coil |
| `level-29-goat-track-960x580.png`, `level-29-goat-track-390x844.png` | wolves on the goat track, shieldbearers entering by the road |
| `level-29-wolves-on-the-crest-960x580.png` | later in the same wave |
| `owner-page-classic-390x844.png`, `owner-page-paper-390x844.png` | the owner page with 35 tips buttons |

**The coil's lanes (ruling 4).** In `level-26-coil-close-960x580.png`
wolves walk all three lanes at once. Sprites in neighbouring lanes do not
overlap: there is clear road between the rows. Only wolves were looked
at this way; a troll is a larger sprite and two trolls passing in
neighbouring lanes were not staged. No waypoint was moved.

## Checks

Run on the last commit of the milestone.

- `npm run lint`, `npm run typecheck`: clean.
- `npm test`: 158 files, 3150 tests, all pass.
- `npm run build`, `npm run check:size`, `npm run check:assets` (453 rows):
  pass.
- `npm run sim`: exit 0. "Thirty levels: every campaign rule passes."
- `npm run test:e2e`, one full run (`PW_PORT=4177`): 2456 passed, 12
  skipped, 5 failed. The five were one cause: `e2e/sharp-roster.spec.ts`
  asks Painted for every campaign level, and the Pass has no Painted board
  until milestone 69 (a Pass level plays in Classic under `?look=painted`,
  as milestone 67 set it). That spec now leaves levels 26 to 30 out, with a
  note, and was run again on its own: 42 passed. Because the suite had
  failed, its last step (`@keep-cost`) did not run; it was run on its own:
  2 passed. No second full run was made.
- Before the full run, one focused run of the Act Three, owner page, Paper
  page and campaign screen specs: 319 passed, 4 skipped, 1 failed
  (`e2e/act-three-verifier.spec.ts`, whose seeded save stopped at level 25
  and so no longer reached the Keep; the save now runs to level 30, and the
  spec passes).

## Rulings not acted on, or acted on in part

- **Ruling 6, the old `thirdAct` seen flag.** Not carried over. The old
  build and the new one both write `"thirdAct"` into
  `tarpit.seenSiegeBroadsides`, for different screens, so a one-time move
  needs a marker of its own or a new storage key, and either changes the
  records that a dozen browser checks seed. That is more than a few lines.
  Effect for a tester with an old Keep save: the new Act Three broadside
  is treated as already read, and the Act Four broadside shows once more.
- **Ruling 2, level 21's band**: minus 7% to plus 10%, not the full plus
  and minus 10% (above).

## What is not verified

- No person has played levels 21 to 30. Every difficulty figure here is a
  bot's. The bots open every level by spending the whole purse at once,
  which is what makes results jump at certain start-gold figures; a person
  does not play that way.
- The Pass levels were looked at in Classic only. Painted (milestone 69)
  and 3D (milestone 70) are not built; with `?look=3d` a Pass level has not
  been tried.
- Paper (`?ui=new`) was checked for the owner page and by the existing
  specs that walk every level card; no Paper still of a Pass level in play
  was taken.
- The goat track has no cave mouth or sign of its own where it enters; it
  runs off the west edge. Nothing tells a player in the first wave that the
  track will be used later except the level card and the next-wave line.
- Painted on the Pass: not built, and from this milestone not covered by
  the Painted roster spec either (see Checks). Milestone 69 should put
  levels 26 to 30 back into `e2e/sharp-roster.spec.ts`.
- The words for levels 26 to 30 are drafts (`docs/review/m66/words.md`).
- Levels 28 and 30 at start gold 5% either side of their own (above).
