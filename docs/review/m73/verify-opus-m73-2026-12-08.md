# Milestone 73 verification: Act Three opens to everyone

Verifier: Claude Opus 5.5, 2026-12-08. Branch `m73-act-three-opens` at
`b3ec96e`, diff base `1e55258` (implementer commits 345735b, 4b9cbff,
b3ec96e). Review only: no change to `src/` or `e2e/`; every temporary
mutation and probe was reverted or removed (`git status` clean apart from
this report and `docs/review/m73/verify/`).

## Verdict

Ready to push. No must-fix finding. Two should-fix items concern test
protection, not behaviour: the save-marker path for a public player has no
browser test after the implementer deleted one, and one verifier assertion
block was dropped. Both can follow in a small test-only commit before or
after the merge; Kyle decides.

## 1. Open and hidden rules

Read: `src/game/ui/campaignMap.ts`, `keep/switch.ts` (unchanged),
`TitleScene.ts`, `GameScene.ts`, `endText.ts`, `testMode.ts`.

- `campaignLevels(false)` is now levels 1 to 30; `campaignOpen` uses the
  same list for both modes (every earlier level in the list must hold an
  entry), so level 21 needs 20, 22 needs 21, and 31 to 35 are not in the
  public list at all (`findIndex` is -1, so closed). The `actThree`
  variable is renamed `actFour`; the switch function is still
  `actThreeEnabled` (owner mode or `?act3=1` only).
- Without the switch: three act tabs (`lastAct` is 3,
  `TitleScene.ts:405`); a visit to act 4 falls back to `openingAct`.
  `nextLevelId(30, false)` is undefined, so no Next button after 30.
- Hand-made URLs: the only URL inputs are `act3`, `owner`, `keep`, `look`,
  `ui`, `test`, `perf`, `renderer`. `?act3=0`, `?act3=`, `?act3=true`,
  `?act3=2`, `?owner=0`, `?keep=0` all list no Act Four (act-three-open
  spec, 7 cases, passed in three projects).
- Stale saves with stars on 31 to 35: shown on no stop, open nothing, and
  do not count toward "next" (unit: siege-verifier; browser: act-three-open
  "plain link" case seeds 1 to 35).
- Test hooks outside `?test=1`: my probe confirmed `startLevel`,
  `setCampaignProgress` and `progress` are absent from `window.__tarpit`
  on a live page. In test mode `startLevel(31)` throws
  `Unknown campaign level 31` (the hook lists `LEVELS` and
  `ACT_THREE_LEVELS` only, whatever the switch).
- With `?act3=1` or owner mode: `gatedLevels` as before; the switch spec
  and act-three-verifier switch-on tests pass.
- Direct `?keep=31` link (unchanged, allowed): plays that Old Keep level as
  an exhibition (`campaignKeep` false). It records no stars
  (`GameScene.ts` `recordScore` returns early), shows no Next button
  (`nextLevelId(31, false)` is undefined), and the menu button returns to
  the title, not the level map.

## 2. Saves (most important item)

Traced: `serializeProgress` writes `keepFrom: 31` whenever either table
holds any id at or above 21 (`src/sim/campaignProgress.ts:97-100`).
`CampaignProgressStore.record` always saves through `serializeProgress`
(`src/game/campaignProgress.ts`), so the first win of level 21 by any
player of this build writes the marker in the same `setItem` call as the
star. There is no write path that stores a star at 21 to 30 without the
marker.

Proof, unit level (temporary vitest file, 9 cases, all passed, then
removed): starting from an empty save, a v1 save of 1 to 20, a v2 save of
1 to 20 without marker and one with marker, recording 21 (with stars, and
with a cheated 0-star win) writes `keepFrom: 31`; a new store reading the
same storage keeps the star at 21 and nothing at 31. A pre-m66 save with
Keep stars at 21 and 22 and no marker reads them at 31 and 32; winning 21
then writes 21 alongside 31 and 32 with the marker. Owner stars at 21 mark
the save too. Storage that refuses writes keeps 21 in memory, unmoved.

Proof, browser (temporary spec, chromium, 4 tests, all passed, then
removed): a save of 1 to 20 written by `serializeProgress` (no marker),
no switch: Act Three broadside, win 21 through the real card, the stored
save holds `keepFrom: 31` and 21; after a reload the next stop is 22,
`progress()[21] > 0`, `progress()[31]` undefined. Same with `?act3=1`. A
pre-m66 unmarked save with Keep stars at 21 to 23: the map shows 21 open,
0 stars, next; after winning 21 the save holds 21, 31 to 33 and the marker,
and 22 is empty.

Conclusion: no progress is lost, duplicated or misread for any save shape
the migration knows. A public player cannot reach "v2 with stars at 21 to
25 and no marker" through this build.

Residual risk (note, not caused by this milestone): a build from before
milestone 66 that rewrites the save would drop the marker; this build would
then move real Act Three stars 21 to 25 to 31 to 35. That needs a pre-m66
build to run after this one (for example a tab left open since before
milestone 66). The service worker updates on every open, so this is
unlikely. The same risk already existed for switch players since
milestone 66.

## 3. After level 30 without the switch

- Result: `complete` "Campaign complete!", `actClose` empty, no Next
  (`endText.ts:33-42`). With the switch the close is
  `STORY_TEXT.thirdActClose` and Next is 31 (unit siege-verifier, browser
  act-three-frame and act-three-verifier switch-on tests).
- Ending broadside: `STORY_TEXT.ending` ("The King went home with empty
  pockets ...") from the map button; act-four-off spec checks it does not
  contain the siege ending.
- Public text search: every Old Keep mention in `names.ts` is in Act Four
  level text (31 to 35), `thirdActClose`, `fourthAct*`, `KEEP_TEXT`,
  `OLD_KEEP_NAME` and owner labels. None of these is shown on a public
  route to level 30. Outside those, the Keep name appears in the HUD of a
  game on the keep map (`hud.ts:803`). The only public way into such a
  game is the `?keep=` link, which this milestone does not change. Level 21 to 30 stories and tips do not mention the Keep
  ("Keep the receipt" and "Keep gold back" use the verb).

## 4. Levels 1 to 20 unchanged

`git diff 1e55258..HEAD -- src/sim` is empty. `npm run sim` at the base
(detached worktree, removed afterwards) and at HEAD: 493 lines each,
`diff` identical.

The only visible change for a level 1 to 20 player is the act control on
the level map: three tabs (Act I, II, III) replace the single Act One/Act
Two button. That is expected from opening Act Three.

## 5. Do the tests fail when the behaviour breaks?

Each mutation was applied by `sed`, run, and reverted with `git checkout`.

| Mutation | Unit (`vitest`) | Browser (chromium: act-three-open, act-four-off, act-three-verifier, owner-link) |
|---|---|---|
| Public list includes Act Four | 8 failed | 10 failed |
| Level 21 opens without 20 | 1 failed (siege-verifier) | 4 failed |
| Next level offered after 30 | 3 failed | 3 failed |
| Marker written only from 31 up | 1 failed (`keepStars.test.ts:36`, written before this milestone) | 0 of the implementer's specs; only switch-on act-three-verifier tests at 119 and 152, and my temporary probe |

Skips, waits, weakened assertions in the edited specs: no new `.skip`,
`.fixme`, `test.only` or `waitForTimeout`. The 4 skipped tests in my run
were skipped before this milestone (act-three-restart:310 and
paper-pages:307, in two projects). Weakened: see should-fix items.

## 6. Reruns

- `npm run lint`: clean. `npm run typecheck`: clean.
- `npm test`: 182 files, 3873 tests passed.
- `npm run build`: passed (service worker version 8a71b574edef).
  `npm run check:size`: passed (dist without 3D 17.09 MB of 20 MB; 3D look
  6.48 MB of 10 MB; Old Keep art 8.07 MB of 10 MB).
- Browser, `PW_PORT=4179`, projects chromium, phone, tablet, files
  `e2e/campaign*`, `title*`, `owner-link`, `act-three*`, `act-four*`,
  `paper-pages`, `sharp-roster`, `town*`: 506 tests, 501 passed, 4
  skipped, 1 failed. The failure was
  `[chromium] campaignActs.ts:102 new interface > the two roads ...` at
  `checkSpacing` after a rotation on the level 11 result
  (`Outside 480x1194: playAgain`, `campaignActs.ts:178`). That line was not
  changed in this milestone. The test passed 4 of 4 when rerun alone
  (`--repeat-each=4`), so I read it as a timing flake under load, and it
  does not block this milestone.
- Screenshots (mine) in `docs/review/m73/verify/`: fresh player and
  level-20-done player at phone upright (390 x 844), phone sideways
  (844 x 390) and 360 x 640. I looked at all six: the four bottom buttons
  (Back, Act I, Act II, Act III) are inside the frame with no clipping in
  any of them. At 360 x 640 the canvas is 257 px wide, the tabs are
  58 x 44 CSS px and the labels about 13 px; small but readable. The
  level-20-done player opens on Act Three with 21 open and marked next.
  Locked act tabs are grey with no lock icon; the old single Act Two
  button had one.

## 7. Rules

- Display text: no new string literal for display in `src/`; tab labels
  come from `CAMPAIGN_TEXT.actTabs` in `names.ts`.
- No dependency change (`package.json` and lockfile unchanged).
- The implementer's commits do not touch `DECISIONS.md`, `docs/SCOPE*.md`,
  `CLAUDE.md`, `AGENTS.md` or `e2e/__screenshots__`. All three commits carry
  `Co-Authored-By: Claude Sonnet 5.5`.

## Findings

### Must-fix

None.

### Should-fix

1. **No browser test now covers "a public player wins level 21 and it
   survives a reload".** `e2e/act-three-verifier.spec.ts` lost the test
   "an old finished save meets the Act Three broadside once and stars for
   21 persist" (it was at the old line 96). The new
   `e2e/act-three-open.spec.ts` seeds saves that already hold the marker
   (its `seed` helper adds `keepFrom` for any save past 20), so it never
   exercises the moment the marker is first written. Evidence: with the
   marker rule broken (mark only from 31), none of the implementer's
   specs failed; only the pre-milestone unit test `keepStars.test.ts:36`
   and the switch-on verifier tests did. My restored copy of the deleted
   test passed unchanged with and without `?act3=1`. Suggested fix:
   restore that test without the switch (seed 1 to 20 with no marker, win
   21, reload, expect next 22 and `progress()[21] > 0`).
2. **A save-rewrite assertion block was dropped.** In
   `e2e/act-three-verifier.spec.ts:84-86` the switch-off replay now checks
   only `progress()[keepId(1)] === 2`. The removed lines checked that other
   storage keys are unchanged, that the save still has 32 entries, the Act
   Three stars, and `keepFrom` after a switch-off rewrite. Also, replaying
   level 30 (saved at 2 stars) may not rewrite the save at all, unlike the
   old 0-to-3 replay of level 20. Suggested fix: replay a level saved at
   0 stars (for example seed 30 at 0) and restore the rewritten-save
   assertions.

### Notes

1. Dead code: the single-button act control branch
   (`actsOpen === undefined`) in `src/game/ui/campaignScreens.ts:115-123`
   and `src/game/ui/paperPages.ts:363-367` can no longer run, because
   `TitleScene` always passes `actsOpen`. The `secondActOpen` parameter now
   matters only for that dead branch.
2. Stale owner label: `OWNER_TEXT.ending` is "Level 20 ending"
   (`src/game/names.ts:580`); a public player now sees that ending after
   level 30. It is owner-only text.
3. Test hook `levelOpen` (`src/game/testMode.ts:311`) still uses
   `unlockedLevel(..., 20)`, so it returns false for 21 to 30 even when
   they are open. Its only user is `campaign-levels.spec.ts` (level 2), so
   nothing is wrong today, but the hook would mislead a later spec.
4. Pre-m66 rewrite risk described in section 2.
5. The campaignActs new-interface flake described in section 6.

## Not checked

- The full browser suite, the look3d project, and webkit or real devices.
- Paper ("printed") map screenshots. The paper-pages spec passed, but I
  took no pictures of it.
- Playing levels 21 to 30 for balance (out of scope; `src/sim` is
  unchanged).
- Service-worker behaviour across a real deploy (pre-m66 rewrite risk is
  reasoned from code, not reproduced).
