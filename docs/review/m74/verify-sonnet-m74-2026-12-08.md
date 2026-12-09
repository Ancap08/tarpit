# Milestone 74 verification: the wave reward cards

Verifier: Sonnet 5.5, 2026-12-08. Branch `m74-reward-cards` at `d49072d`. Review only: no change to `src/` or `e2e/`.
Every temporary mutation was reverted with `git checkout -- <file>`; `git status` is clean except this report and `verify/`.

## Verdict

Ready to push. No must-fix finding. Two should-fix items (both test gaps, one text-size note) and four notes.

## Findings

### Must-fix

None.

### Should-fix

1. **No test for a press that slides off a card.** `src/game/ui/boons.ts:176-191` (`listen`, `pointerout` sets `pressed = false`). I removed that line (mutation M6): all 13 reward specs and all 13 unit tests still passed. No other spec in `e2e/` covers it (grep for `pointerout` and "slide" finds no reward case). Behaviour is correct today: my own probe pressed card 1 and slid off the cards, and onto card 2, by mouse and by touch (CDP touch events), at 844x390, 390x844 and 1280x800, and nothing was picked. The code was rewritten in this milestone (`listen` is new), so one guard test is worth adding.
2. **The held-reward detail box text is 11.1 to 11.2 CSS px at 844x390 and 844x340** (also 782x360 in the same range). This is the smallest text I found, and it is the device floor (`DEVICE_TEXT_MIN_CSS` = 11.1, `deviceText.ts:8`). Source: `boons.ts:494-495` uses name 20 / effect `descriptionFont` 14 canvas px on the floating layout, where one CSS px is about 1.25 canvas px. The reward cards themselves are larger (effect 12.6, name 15, title 18 CSS px at the sizes tested). Text is whole, inside its box and readable in the screenshots, so I do not call it a fault. Kyle's report was about the cards; if he wants the detail box as readable, raise those two sizes for the floating layout.

### Notes

1. **Untested paint calls.** Dropping `invalidateUi(backing)` in `paintChips` (`boons.ts:464`, the lit chip) leaves everything green (mutation M7). The same call for the detail box (`boons.ts:506`) I did not mutate. The pressed-card repaint (`boons.ts:149`) is covered by the "held down looks pressed" test.
2. **Size coverage of the browser spec.** `e2e/look3d-reward-cards.spec.ts` has no 360x640 or 768x1024 page, and holds 0, 1 or 2 rewards only. Two held at an offer is the real maximum: offers come at waves 5, 10 and 15 (`src/sim/boonBalance.ts:35`), so a player holds 0, 1 or 2 when an offer opens. My own probe covered both sizes and held 0, 2 and 3 (see below) and found nothing.
3. **Smallest text of the last fit attempt.** `rewardCards.ts:96`, the last attempt `[0.55, 0, true]` shrinks all text to the device floor (11.1 CSS px). None of the 8 sizes I tested reached it (the card effect stayed at 12.6). It is reached only on a page shorter than about 340 px; the unit test has a 844x300 case that passes.
4. **Key boxes on cards sit close to the brass corner plate** in the keyboard pictures (`verify/kbd-667x375-held2-w10.jpg`). Cosmetic only; the letter is inside its box and clear of the text.

## Checks

### 1. Faults fixed, new interface

Probe (my own Playwright script, GPU Metal, `?test=1&ui=new&layout=a&look=3d`, port 4179). For each of 8 sizes (844x390, 844x340, 782x360, 667x375, 390x844, 360x640, 1280x800, 768x1024), touch (device scale 2) and keyboard, with 0, 2 and 3 held rewards, and each of the three real offers (waves 5, 10, 15: all nine rewards in `src/sim/boons.ts`: longBarrels, keenArrows, warChest, stickyTar, hotCoals, quickHands, stoneWalls, veteranCrews, biggerBlasts). That is 144 panels. Per card it checked: name and effect visible and non-empty; their bounds inside the card rect; card inside the canvas; card clear of every other `uiRects()` entry (held chips `boon:*`, stats, top plates, dock `bar:*`, Start Wave, Special, speed); title clear of the same; font size in CSS px (canvas px over display scale); key box drawn with its letter on keyboard, none on touch.

Result: **0 problems in 144 panels.** Smallest card text: effect 12.6 CSS px (844x340, Long Barrels), name 15, title 18.
Held-reward detail box (tap each chip, 8 sizes, 2 and 3 held): shown, text visible, text inside box, box inside canvas, clear of dock and controls: 0 problems; smallest text 11.1 CSS px (should-fix 2).

Pictures looked at (all in `docs/review/m74/verify/`): `touch-844x340-held2-w10.jpg` (worst landscape height), `touch-667x375-held2-w10.jpg` (the panel narrows, centred, to keep off the two chips on the left edge), `touch-360x640-held2-w10.jpg`, `touch-768x1024-held2-w10.jpg`, `kbd-667x375-held2-w10.jpg`, and the detail boxes. Name, rule and effect are whole and inside every card; no key box on touch; keys 1, 2, 3 each in a box with the letter on keyboard.

### 2. Picking (own probe, 118 passes in the new interface, 73 in Classic)

New interface 3D, at 844x390 touch, 390x844 touch, 1280x800 mouse, 844x390 mouse, 390x844 mouse:
- tap or click on each card picks exactly that reward, once (a second tap after the panel closed adds nothing);
- keys 1, 2, 3 pick the right reward once; a second press adds nothing;
- slide off the cards, and slide onto another card: nothing picked;
- a tap on a free board cell, and on Start Wave, the dock tower, Special and speed while the offer is up (controls not under a card): nothing changes, no tower, no gold, phase unchanged;
- pause hides the panel and keeps the offer, tick frozen; resume shows it again with three card rects; a pick after resume works once;
- a held chip's detail box opens (tap or hover) and closes (second tap, or mouse out, or after 2.8 s).
One probe line failed ("leave closes" at 1280x800): my probe moved the mouse to page point (2, 2), outside the canvas on the letterbox, where Phaser sends no pointer-out. Re-checked with a move onto the board: the box closes. Not a defect.
Classic (`?test=1`): 960x580 mouse, 844x390 and 390x844 touch: all pass, 0 failures.

### 3. Classic panel unchanged

Built `547fbc0` (before the milestone) into a scratch folder, served it on one port and `HEAD` on another, and compared canvas screenshots byte for byte: Classic reward panel for waves 5, 10 and 15, and the held chips with a detail box open, at 960x580, 390x844 and 844x390. **12 of 12 identical.** Diff of `boons.ts` read against the old file: the legacy card path, keys and held-chip code keep the old objects, order and colours. `git diff 547fbc0 HEAD -- e2e/__screenshots__` is empty (no baseline changed). Pixel baselines are skipped on this Mac (`ignoreSnapshots` outside CI), so `boon-pick`, `reward-pick-wave10`, `boon-icons` and `phone-boon-*` ran as behaviour tests only; the byte comparison above is the pixel evidence.

### 4. GameScene.ts one-line move (`GameScene.ts:2321-2323`)

`held.update` now runs before `reward.update`. `held.update` (`boons.ts:404`) only refits chips and may call `scale.setGameSize` on a rail layout. That fires the resize handler, which `BoonReward` handles only while an offer is open (`place()`). Nothing else between the two lines reads either. `reward.update(null)` after a pick no longer sees chips from before the pick, which it never used. Order of other updates is unchanged. No side effect found; the Classic comparison and the pick probes above agree.

### 5. Do the tests fail when the behaviour breaks? (mutation, each reverted)

| Mutation | Unit (13) | Browser spec (13) |
| --- | --- | --- |
| M1a effect text hidden on every card | 13 pass (not its job) | 11 fail |
| M1b landscape card height fixed at 150 | 11 fail | 9 fail |
| M2 key boxes always on (touch too) | pass | 8 fail |
| M3 drop `invalidateUi` on a card paint | pass | 1 fail (held down looks pressed) |
| M4a panel ignores held chips (`avoid: []`) | pass | 2 fail (667x375) |
| M4b layout ignores `avoid` | 1 fail | 2 fail |
| M4c cards shifted left 60 px | 5 fail | 6 fail |
| M6 press keeps `pressed` after sliding off | pass | **13 pass (survived)** |
| M7 drop `invalidateUi` in `paintChips` | pass | **13 pass (survived)** |

No `skip`, `fixme` or `waitForTimeout` in either new file. Assertions are exact (no loose ranges besides the 8-unit colour change in the pressed test, which saw a larger change when broken). The unit test uses a monospace stand-in for text width; the browser spec uses real text bounds. Survivors: should-fix 1 and note 1.

### 6. Rules

- `git diff 547fbc0 HEAD -- src/sim`: empty. No rule, timing or offer change.
- `names.ts`, `boonLayout.ts`, `layout.ts`: unchanged. New files hold no display words; titles, names and effects come from `rewardTitle`, `BOON_NAMES`, `boonDescription`, `REWARD_KEYS` (`boons.ts:5`).
- No change to `package.json`, lock file, `public/`, or any image, font or audio file; only `.jpg` review pictures under `docs/review/m74/`.
- Version B and the review switch: grep for `rewards=`, `version b`, `?rewards` in `src`, `e2e`, `index.html` finds nothing. `docs/review/m74/README.md` says they are gone; the old `a-*`/`b-*` pictures were deleted in `7b48b57`. (`?layout=a` is milestone 63's switch, not this one, and stays.)
- Implementer commits touch no `DECISIONS.md`, `docs/SCOPE*.md`, `CLAUDE.md`, `AGENTS.md`, or `e2e/__screenshots__`. They did edit `DEVLOG.md` (+32 lines, `1541861`), which the rules allow; I did not audit its text. Commit `d09c6d9` (timeouts in three `look3d-*` specs) came in with the merge of main, not from this branch's own work.

### 7. Reruns (at `d49072d`, on this Mac)

- `npm run lint`: clean. `npm run typecheck`: clean.
- `npm test`: **183 files, 3886 tests, all pass.**
- `npm run build`: ok. `npm run check:size`: exit 0.
- `e2e/look3d-reward-cards.spec.ts` + `e2e/look3d-floating.spec.ts` (look3d project): **35 passed** (13 + 22).
- `device-font`, `feel-items-phone`, `m55c-visual-fixes`, `interface-road`, `visual`, `visual-phone`, `painted`, `theme`, `theme-phone`, `theme-touch` across chromium, phone and tablet projects: **435 passed, 0 failed** (about 1.9 min; pixel comparisons skipped locally).
- Playwright ran on port 4179 only; port 4184 untouched. Scratch worktree, builds, my servers and `test-results/` removed.

## Not checked

- Pixel baselines on CI's Linux renderer (`CI=1`); the Classic proof is a byte comparison on this Mac.
- The whole browser suite (not asked).
- A real iPhone or Safari; Safari sizes are emulated viewports.
- A device with both touch and a mouse, beyond the "first key press shows the keys" spec.
- Sound, the slide-in motion, and the 3D board behind the veil.
- The text of the `DEVLOG.md` entry, and `docs/review/m74/README.md` beyond the switch grep.
