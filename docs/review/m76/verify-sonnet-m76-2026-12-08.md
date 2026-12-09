# Milestone 76 verification: the upright phone in timber and brass

Verifier: Claude Sonnet 5.5, 2026-12-08 and 09. Branch `m76-upright-timber`
at a1beebe (main merged in). Review only: nothing in `src/` or `e2e/` was
changed (mutations were reverted with `git checkout`). Pictures are in
`docs/review/m76/verify/` (1.1 MB).

## Verdict

Not ready to push as it stands, by one small margin. The look, the layout and
everything that must not change check out. One thing misses the milestone's own
4.5:1 bar: the upgrade choice you cannot afford. It is the common state, and
the owner asked for the pale choice descriptions to be readable (finding M1).
The fix is a few colour values and one test pair. Everything else is should-fix
or note.

## Must-fix

**M1. Description and reason on an unaffordable upgrade choice are under 4.5:1,
upright and sideways.** Measured from screenshots (text colour against the
modal background pixel in its box), 360 x 640 and 667 x 375:

| Text | Ink | On | Ratio |
| --- | --- | --- | --- |
| Description, choice you can afford | `#5a4a30` | `#eddcb0` | 6.29 |
| Description, choice you cannot afford | `#5a4a30` | `#bdb091` (dimmed) | 3.98 |
| "Not enough gold" reason | `#9c2a22` | `#bdb091` | 3.53 |
| Choice title and price, cannot afford | `#7d745f` | `#bdb091` | 2.16 |

The README's 6.3 and 5.2 are for the enabled parchment only.
`src/game/ui/towerPanel.ts:445` picks `WOOD.inkSoft` for every state, and
`:191` picks `WOOD.inkRed`; the dimmed button is `WOOD.parchmentDim`
(`timber.ts`). `themeContrast.test.ts:74-76` has no pair on the dimmed
parchment, so no test sees it. Suggested values: `#4a3f2c` (4.8:1) for the
description, `#6e1a14` (5.4:1) for the reason, both already in `WOOD`. The title
and price are disabled-state text at 2.16:1 (the sideways panel did this
before, so it is not new, but it is the same dimmed tag the milestone already
fixed on the cards, `inkLocked`). Screenshot:
`upright-360x640-unaffordable-upgrade.jpg`,
`sideways-844x390-unaffordable-upgrade.jpg`.

## Should-fix

**S1. Mutation survivor: nothing tests which ink the panel uses.** Putting the
pale ink back at `towerPanel.ts:445` (`CLEAN.subdued`) passes the unit tests,
`look3d-upright-timber`, `m55c-audit-phone` and `device-font`.
`themeContrast.test.ts` checks the `WOOD.inkSoft` constant, not the code that
uses it (changing the constant to a pale colour does fail it). Add a browser
check that reads the description's `style.color` with a choice open, enabled
and unaffordable, and measures it against the button fill.

**S2. The unlit Special label is 3.89:1** (`ironInkDim` `#98927f` on iron
`#34363a`, `timber.ts:264`, about 12 CSS px). It is a disabled state, and the
sideways plaque is the same, so I rate it should-fix rather than must-fix.

## Notes

- **N1. No timber tablet.** `uprightPhone` (`layout.ts`) rejects 768 x 1024 by
  the 1.5 aspect test, not the width test (768 / 1024 = 1.33). Making the rule
  `width <= 800 && height >= 1.2 * width` fails the unit test and the browser
  test, so the guard is real. Widening only the width limit does not fail any
  test, because the aspect ratio already keeps a tablet out.
- **N2. The price-size mutation is an equivalent mutant.** A 20 px price still
  measures 11.1 CSS px: `DeviceTextFit` raises it to the device minimum. The
  floor is enforced in code.
- **N3. `look3d-part-a` "night is the same board under a darker light" is
  flaky and not from this milestone.** It failed once in `npm run test:3d` (a
  triangle count, 815977 against 812155). On a clean 5644723 worktree it failed
  3 of 4 runs; on this branch 1 of 3 alone.
- **N4. The level 19 and 25 header pictures are in the classic look**, not 3D.
  A level started from the title under `?test=1` plays in the classic look even
  with the stored look set to 3D, and the header, dock and panels are the same
  Phaser code in both looks. The 3D board was measured in the review scenario.
- **N5. Real device safe areas (notch, home bar) were not simulated.** Every
  control is inside the canvas; the canvas is inside the viewport.
- The smallest text is 11.1 CSS px (the device minimum) at 360 x 640,
  375 x 667 and 390 x 664 (the stat captions "Gold", "Lives", "Wave"); 11.9 at
  390 x 844; 12.6 at 414 x 896; 13.1 at 430 x 932. The smallest tap target is
  44.3 CSS px (360 x 640), 45.2 at 375 x 667, 45.5 at 390 x 664, 45.6 at
  390 x 844, 47.7 at 414 x 896, 49.7 at 430 x 932.
- Restart in the pause panel needs two taps (the second says "Confirm"). That
  is old behaviour, the same on 5644723.

## 1. Upright layout, six sizes

390 x 844, 360 x 640, 375 x 667, 390 x 664, 414 x 896, 430 x 932; eight states
each (in play with a wave running, tower plain, upgrade choices, maxed tower,
unaffordable upgrade, paused, reward offered, reward held with detail open):
48 pages, 3D review scenario (`?test=1&ui=new&look=3d`), Metal GPU. In every
page: every control rect inside the canvas, tap targets at least 44 CSS px,
no header or dock control covers a board cell, no two visible texts overlap,
no visible text outside its canvas, no console or page errors. Ink contrast
(timber `#f7e7bd` cream and the inks over the pixel behind them):

| Text | Ratio |
| --- | --- |
| Ink on parchment (stats, "Next" tag, enabled prices, panel buttons) | 10.27 |
| Locked price on its dimmed tag (`#4a3f2c`) | 4.80 |
| Price the gold cannot buy (`#6e1a14`) | 5.37 |
| Disabled Start Wave (`#cdbb9f` on `#5a2620`) | 6.47 |
| Start Wave, Resume (cream on `#a9322a`) | 5.39 |
| Cream on timber (level name, panel title and captions) | 5.55 |
| Enabled upgrade choice description | 6.29 |

Held-reward detail: 13.0 CSS px at 360 x 640, 375 x 667, 390 x 664 and sideways
(667 x 375, 844 x 390, 932 x 430); 14.8 to 17.0 on larger pages.

Levels with long header lines, 30 levels x 6 sizes x every wave's "Next"
line (180 level and size cases): no text outside the header or overlapping.
Longest previews: level 9 "Next: 60 Harpy, 40 Redcoat, 13 Toll Troll +
Grumblefoot" (fits at 360 x 640), 26 and 29. Level 19 (two taxes) and
25 ("Window Tax . Rationing", "0/4 towers"; longest name,
"Permits in Triplicate") fit. Pictures: `level9-`, `level19-`, `level25-`,
`level26-` `...-360x640-header.jpg` and `-390x844-header.jpg`. Looked at: the
level 25 "Next" tag is close to the brass edge but inside it.

Other pictures: `upright-360x640-in-play.jpg`,
`upright-390x844-upgrade-choices.jpg`, `upright-375x667-maxed-tower.jpg`,
`upright-390x664-held-detail.jpg`, `upright-430x932-reward-offer.jpg`,
`upright-414x896-paused.jpg`.

## 2. Same controls, same places, same sizes

Every `uiRects()` rectangle (play, plus each state above) was compared with a
5644723 build in a scratch worktree, same pages: zero differences in x, y,
width or height (more than 0.5 canvas px) and no control added or removed, at
all six sizes. Held-reward chips: same. The implementer's browser test
(`look3d-upright-timber.spec.ts`) fails when a dock control is moved over a
cell (mutation M3), so the no-cover check can fail.

## 3. Everything works upright

Real taps on 390 x 844 and 360 x 640, level 19 (classic look, all towers
open), 26 checks per size, 52 in all, 0 failed: build each of the six towers
(arm, then confirm), select, upgrade, undo (gold back), retarget, sell, start
wave, speed, Special menu open and cancel and cast on the board, pause,
resume, level map from pause, sound button toggles, reward pick, held detail
opens and closes, no console errors. Restart (two taps) was checked
separately on both builds: wave back to 0, scene `game`. Held detail both
ways up: measured above.

## 4. What must not change

- Sideways phone (844 x 390, 667 x 375, 932 x 430, `&layout=a`, 3D, 8 states
  each): no control rectangle differs. Differences in text: the upgrade
  description ink `#5a4a30` and reason ink `#9c2a22` (intended; see M1 for the
  unaffordable case) and the held detail at 13.0 CSS px (was 11.1 to 11.2).
- Pixel compare, 5644723 against this branch, classic look, play and a tower
  panel, 12 configurations (desktop old and new, tablet upright and sideways,
  tablet old, phone sideways old and new, phone upright old interface, Old Keep
  level 31 at 390 x 844, 844 x 390, 768 x 1024 and 960 x 580): zero pixels differ
  by more than 8/255. Old Keep upright reports `timber` false.
- `e2e/__screenshots__` is unchanged (no diff in the four implementer commits,
  none against 5644723). The visual specs that use them
  (`visual-phone`, `campaign-screens-phone`) draw the old interface and the
  title, which the pixel compare shows unchanged. On this Mac the config sets
  `ignoreSnapshots` (baselines are Linux), so pixel assertions did not run
  here; the specs themselves passed.

## 5. Test changes and mutations

Changed expectations, each justified:
- `device-font.spec.ts`: prices and the Start Wave banner expect the bundled
  serif (spec says so), Inter otherwise; "Ready" is the Special label upright;
  the 11.1 floor is unchanged and the held detail floor is raised to 13. The
  serif expectation no longer depends on `!blocked`; it still fails if the font
  is wrong. No loosening beyond the look.
- `feel-items-phone.spec.ts`: Gold warning is `#9c2a22` upright and `#ff8d8f`
  sideways; the rest colour is `#3a2913` upright. Keyed on height > width in a
  spec that runs 390 x 844 and 844 x 390 only. Fine.
- `hudButtonLabels.ts`: "Ready" instead of "Special" when `hud.m.timber`.
- `themeContrast.test.ts`: twelve new pairs, none loosened; missing the dimmed
  parchment pair (M1).

| Mutation | Result |
| --- | --- |
| Pale description ink back in `towerPanel.ts:445` | **Survives** all of unit, 3D spec, device-font, m55c (S1) |
| `WOOD.inkSoft` set to a pale colour | Fails `themeContrast.test.ts` (2 tests, 1.33:1 and 1.09:1) |
| Price 25 px to 20 px | Survives, equivalent (N2) |
| Start Wave moved up 150 over the board | Fails the 3D spec (cell covered); passes the phone project |
| Upright tablet counted as a phone (width 800, ratio 1.2) | Fails `uprightTimber.test.ts` and the 3D tablet test |
| Width limit only widened to 800 | Survives (aspect ratio already excludes it, N1) |
| Detail 13 px floor dropped | Fails the 3D spec (360 x 640) and `device-font` (4 phone tests) |

## 6. Test runs

- Phone project, `--retries=0`, four shards: 226 + 224 + 226 + 225 = 901
  passed, 0 failed, 2 skipped (`paper-pages` Caslon sweep, `perf` 120 enemies
  `@nightly`), 903 in all. `keep-cost-phone` still runs here (tagged
  `@keep-cost`, no exclusion in this config) and passed both cases.
- Chromium and tablet: `device-font`, `live`, `painted-verifier`, `perf` and the
  specs using `hudButtonLabels`: 56 passed.
- Implementer's `look3d-upright-timber`: 19 passed.
- `PW_PORT=4179 npm run test:3d` (whole look3d project, GPU): 187 passed, 1 failed
  (N3, pre-existing).

## 7. Rules and checks

- `src/sim`, `package-lock.json`, assets and `public`: no change; `package.json`
  only has main's two script lines (m75).
- Display text: no new string outside `names.ts` (the "Ready" label is
  `PANEL_TEXT.ready`).
- `grep upright=`: one hit, a sentence in `docs/review/m76/README.md` saying
  the switch is gone. No code or test.
- `DECISIONS.md`, `docs/SCOPE*.md`, `CLAUDE.md`, `AGENTS.md`,
  `e2e/__screenshots__`: not touched by the four implementer commits (the
  changes in them came from coordinator commits 2e76e49, 97cb8e7, 35c9211 and
  main's merge). The implementer edited `DEVLOG.md` only.
- `npm run lint`: clean. `typecheck`: clean. `npm test`: 184 files, 3903 tests
  passed. `build`: ok. `check:size`: 3D look 6.48 MB of 10, rest 17.10 MB of
  20. `check:assets`: ok.

## Not checked

A real iPhone and its safe-area insets; the 3D look on a Linux software
renderer (CI); Linux pixel baselines; the level headers in the 3D look
(classic only, N4); `npm run sim`; the full tablet and chromium projects
(only the changed specs); the title, level map and paper pages (out of scope).

## Recheck (2026-12-09, commits 9104b2a and 8fc9cd1)

Verdict: **ready to push.** M1, S1 and S2 are fixed; nothing else moved.

Inks measured again from fresh screenshots (text colour against the pixel
behind it), upright 390 x 844 and 360 x 640, sideways 844 x 390:

| Text | Before | Now |
| --- | --- | --- |
| Unaffordable choice description (`#4a3f2c` on `#bdb091`) | 3.98 | 4.80 |
| "Not enough gold" (`#6e1a14`) | 3.53 | 5.37 |
| Disabled choice title and price (`#62584a`) | 2.16 | 3.25 |
| Unlit Special label (`#aaa38e` on `#34363a`) | 3.89 | 4.81 |
| Locked card price, upright and sideways | 4.80 up, 2.16 side | 4.80 both |
| Price the gold cannot buy (`#6e1a14`) | 5.37 up, 3.5 side | 5.37 both |
| Sideways panel captions ("Choose an upgrade", "Level 2 . Kills 0") | mint on timber, 4.3 | cream, 5.55 |
| Start Wave, lit (cream on `#a9322a`) | 5.39 | 5.39 (hover `#b23730`: 4.92) |
| Start Wave, unlit (`#cdbb9f` on `#5a2620`) | 6.47 | 6.47 |
| Affordable description (`#5a4a30`) | 6.29 | 6.29 |

Pictures: `verify/recheck-upright-360x640-unaffordable-upgrade.jpg` and
`verify/recheck-sideways-844x390-unaffordable-upgrade.jpg`. Disabled choices
still read as unavailable (greyed parchment, softer title, no coin colour);
nothing looks worse than before.

- **S1:** `e2e/look3d-panel-ink.spec.ts` (2 tests, upright and sideways,
  measures drawn pixels) passes. With the old dimmed-choice inks put back
  (`#5a4a30` and `#9c2a22`, the 3.98 and 3.53 pair) both tests fail; with the
  pale description ink put back both fail (`#b9d4ce`). Both reverted.
- **Nothing else moved:** all 24 control-rectangle sets (8 states at 390 x 844
  and 360 x 640, 8 at 844 x 390) equal my first check, zero differences.
  `git diff 7128253 HEAD -- src e2e` touches `buildBar.ts`, `timber.ts`,
  `towerPanel.ts`, `themeContrast.test.ts` and the new spec only, all ink
  and contrast. The sideways card prices now share the upright inks; the
  panel's captions are cream on both timber panels. No change to
  `e2e/__screenshots__`, `DECISIONS.md`, `docs/SCOPE*.md`, `CLAUDE.md`,
  `AGENTS.md`.
- **Runs, `--retries=0`:** lint and typecheck clean; `npm test` 184 files,
  3908 tests passed; `check:size` within budget (3D look 6.48 of 10 MB, rest
  17.10 of 20 MB); `device-font` on chromium, phone and tablet 24 passed; the
  two milestone 3D specs 21 passed (19 + 2); `npm run test:3d` 190 passed, 0
  failed (the night-board flake did not show).
- **Not rerun:** the whole phone project (901 passed before these ink-only
  changes); only `device-font` on phone.
