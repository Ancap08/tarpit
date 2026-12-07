# Milestone 66: four acts, and Act Three levels 21 to 25

> **Changed in milestone 68.** After the owner's rulings, levels 21, 22 and
> 24 were reshaped for margin, the act grew to ten levels, and L8's mean
> drop was scoped to levels 1 to 20, so `checkCampaign` now passes over 1 to
> 30. The gate tables and the L8 section below describe milestone 66 as it
> was delivered. The current numbers are in `docs/review/m68/README.md`;
> the draft words are listed in `words.md` in this folder.

Branch `m66-act-three`, cut from `b57ea18`. Measured on 2026-12-06 on this
Mac. Everything new is behind `?act3=1` (or the owner link).

## What to look at

Stills from the production build, switch on, both interfaces
(`old-…` is the default interface, `new-…` is `?ui=new`), at 1280x800 and
390x844:

| File | What it shows |
| --- | --- |
| `*-1-act-three-broadside.png` | The broadside on the first visit after level 20. |
| `*-2-act-three-map.png` | The level map's Act Three page and the four act tabs. |
| `*-3-card-21.png` to `*-3-card-25.png` | Each new level's card: name, notice, rule line, feat. |
| `*-4-act-four-broadside.png` | The Old Keep's broadside, now Act Four, after level 25. |

Every word on levels 21 to 25 (name aside), the Act Three reply, the Act
Three close and the Act Four notice is a draft written for this milestone
and has not been approved. They are in `src/game/names.ts`.

## The level gate, level by level

`checkLevel(level, { band: 'late', introduces: null })`. Scores are
stars/lives. `npm run sim` prints the first eight columns and exits 0.

| # | Gate | Good | Person | Beginner | Feathers | Person, no specials | Minutes | Peak alive |
|---|---|---|---|---|---|---|---|---|
| 21 | pass | 3/20 | 2/14 | 0/0 | 0/0 | 0/0 | 5.88 | 17 |
| 22 | pass | 2/15 | 1/9 | 0/0 | 2/12 | 1/1 | 7.08 | 30 |
| 23 | pass | 3/20 | 2/15 | 0/0 | 2/15 | 2/15 | 5.69 | 14 |
| 24 | pass | 2/16 | 1/10 | 0/0 | 0/0 | 0/0 | 6.97 | 20 |
| 25 | pass | 2/18 | 2/13 | 0/0 | 1/1 | 1/8 | 7.21 | 29 |

Good pursuing the feat, in the gate's five trials (nominal, health -2%,
health +2%, gold -10, gold +10), and Person pursuing it:

| # | Feat | Good, five trials | Person pursuing |
|---|---|---|---|
| 21 | Not a penny | 3/20 3/20 3/20 3/20 3/20 | 2/14 |
| 22 | Bare hands | 3/12 3/13 3/12 3/12 3/19 | 1/1 |
| 23 | Not a penny | 3/20 3/20 3/20 3/20 3/20 | 2/15 |
| 24 | Few hands (5) | 3/14 3/14 3/13 3/12 3/14 | 1/9 |
| 25 | Bare hands | 3/15 3/17 3/16 3/15 3/15 | 1/8 |

One tower type alone, Good (V1 allows one star at most):

| # | Best single tower | The rest |
|---|---|---|
| 21 | Longbow 1/11 | Musketeer, Tar Pit, Fire Pot 0/0 |
| 22 | Musketeer 1/11 | Longbow 1/5, others 0/0 |
| 23 | Musketeer 1/4 | others 0/0 |
| 24 | Musketeer 1/3 | others 0/0 |
| 25 | Musketeer 1/4 | others 0/0 |

Sensitivity, Good then Person, at health -5%, health +5%, gold -15%,
gold +15%:

| # | -5% health | +5% health | -15% gold | +15% gold |
|---|---|---|---|---|
| 21 | 3/20, 2/16 | 2/16, 1/11 | 3/20, 2/15 | 3/20, 2/18 |
| 22 | 2/19, 2/12 | 2/15, 1/9 | 2/12, 2/19 | 2/20, 2/19 |
| 23 | 3/20, 2/15 | 3/20, 2/15 | 3/20, 3/20 | 2/15, 3/20 |
| 24 | 2/17, 2/17 | 2/17, 1/10 | 1/7, 2/13 | 2/20, 2/19 |
| 25 | 2/18, 2/15 | 2/16, 2/13 | 2/18, 1/9 | 2/20, 2/18 |

Level 25's taxes, Person's lives with the tax and without it, in the five
trials: Rationing 13→18, 15→18, 13→18, 13→18, 13→18; Window Tax 13→19,
15→19, 13→18, 13→18, 13→19. Each bites five lives or more in every trial
(the gate asks for three).

## Harder than Act Two

Person's mean lives: Act Two (levels 11 to 20) 13.8; Act Three (21 to 25)
12.2. The fall is 1.6. The measure and its floor (1.5,
`GATE_LIMITS.actMeanDrop`) are the ones `checkCampaign` uses between acts
and the Old Keep uses as W7. `src/sim/actThree.test.ts` asserts it and
`npm run sim` fails without it.

## The campaign rules across levels 1 to 25

`checkCampaign([...LEVELS, ...ACT_THREE_LEVELS], …)` fails one rule, L8,
and passes the rest (P1, P2, L1 to L7, T1 to T3, F1 to F3, V1, S1, R6).
Every one of the 25 rows passes its own gate. Step-up: Person mean 15.33
in Act One to 13.27 after it, handover 1, largest drop between
neighbouring levels 5 (the limit is 5). 6.69 minutes a level.

**L8 cannot pass with this act's feats.** L8 wants Good's mean lives to
fall by at least 3 from the first third of the campaign to the last. Over
25 levels a third is eight levels: levels 1 to 8 average 17 and levels 18
to 25 average 16.375, a fall of 0.625. Not a penny (levels 21 and 23, set
by the scope) is earned only on 20 lives, and F1 requires Good to earn it,
so Good finishes both on 20. Levels 18 to 20 are fixed at 15, 14 and 13.
For the last eight to average 14, levels 22, 24 and 25 would have to
average 10 lives for Good, and the same gate holds Good to two stars (12
lives, 13 in the nudged trials). Over levels 1 to 30 it is the same
sum: with four Not a penny levels on 20, the other six of the last ten
would have to average 10.3. The test asserts `failed` equals `['L8']` exactly, so
any other campaign rule failing breaks it. No checker was changed.
This needs an owner decision: see the report.

## Save migration tests

`src/sim/keepStars.test.ts`:

- moves an unmarked save's stars from 21 to 25 onto 31 to 35
- moves only the levels that were won
- leaves a marked save where it is, so the move happens once
- writes a save of levels 1 to 20 byte for byte as before, with no marker
- marks a save as soon as it holds any level after 20, in either table
- keeps the version at 2 and still refuses versions it does not know
- moves a version 1 save too, and ignores a marker of another value
- keeps the better result when both numbers hold a star, and leaves every other level alone

`src/game/campaignProgress.test.ts`, "the Old Keep move in the saved record":

- reads an old tester save with its Keep stars under the new numbers and writes nothing until a result is recorded
- saves the moved stars with the marker on the next result, and never moves them again
- leaves a public save of the first two acts byte for byte as it was written before
- keeps Act Three results a tester wins after the move apart from the Keep

`e2e/act-three-frame.spec.ts` (real localStorage in the browser):

- an old Keep save without the marker loads its stars on 31 and 32, and the next save carries the marker
- a save of levels 1 to 20 is left byte for byte by a load, and a better win writes it without the marker

## W8

`src/sim/featherParity.test.ts` and `src/sim/levels.ts` are unchanged
(`git diff b57ea18 -- src/sim/featherParity.test.ts src/sim/levels.ts` is
empty) and the W8 tests pass.

## Checks on the tip

Run on the branch tip, which also holds milestone 67.

| Check | Result |
| --- | --- |
| `npm run lint` | clean |
| `npm run typecheck` | clean |
| `npm test` | 157 files, 3125 tests passed (base `b57ea18`: 152 files, 3068 tests) |
| `npm run build` | built |
| `npm run check:size` | 17.04 MB of 20; 3D look 1.46 MB of 10 |
| `npm run check:assets` | 453 rows, all licensed |
| `npm run sim` | exit 0; first act, twenty levels and Act Three all pass |
| `npm run test:e2e` | see "Browser run" below |

## Browser run

One full run, `PW_PORT=4177 npm run test:e2e`, on the production build of
`e6cbcf2` (the tip with milestones 66 and 67): 2461 tests in the four
projects, 2449 passed, 12 skipped, none failed, 18.3 minutes; then the
phone cost check, 2 passed. No test was retried and none was flaky in
that run.

Before it, focused runs found one fault this milestone had made and it
was fixed: on a phone the owner page's tip buttons had dropped under 44
CSS px when the page went to seven columns for 30 levels. The page now
keeps five columns in the default interface and six in the new one
(`e2e/owner-link.spec.ts` and `e2e/paper-pages.spec.ts` on the phone
project failed 17 tests before the fix and pass after it).

Switch-off specs (`e2e/act-three-off.spec.ts` and every spec that does
not pass `act3=1`) were not edited, except one direct link in
`e2e/siege-sound.spec.ts` that had to name the Keep's new number
(`keep=22` to `keep=32`); its assertions are unchanged.

## Not verified

- No one has played levels 21 to 25. The numbers above are the three
  bots'.
- Pixel baselines are not compared on this Mac (CI makes them on Linux).
  With the switch off no screen should differ; that is held by the
  switch-off specs' text and geometry checks, not by pixels.
- The 3D look was not opened on the new levels.
- Old seen-flags are not carried over: a tester who had seen the Keep's
  broadside (stored as `thirdAct`) will not be shown the new Act Three
  broadside, and will see the Keep's again as Act Four. Keep tips seen
  under 21 to 25 show once more under 31 to 35.
- An older build that rewrites a marked save drops the marker. Going back
  to an old build and forward again can move a tester's new Act Three
  stars onto the Keep.
- The owner page in portrait has room for 30 tip buttons at 8 px between
  rows. With levels 26 to 30 added (35) the rows touch in the default
  interface and the new interface needs a sixth row it has no room for.
  That is milestone 68's to solve.
