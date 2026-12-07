# Milestone 71 verification: two hidden helps

Verifier: Claude Sonnet. Branch `m71-verify` at 1764faa (d406cac sim, 1764faa game). Base ee64495.

**Verdict: ready with minor issues.** The code meets the scope. One design point needs Kyle (finding 1).

## Checks run (proved by running)

| Check | Result |
|---|---|
| `npm run lint` | clean |
| `npm run typecheck` | clean (also clean with my new test file) |
| `npm test` | 159 files, 3,164 tests passed (before my file) |
| `npm run build` | built, sw version c4efe614c3f3 |
| `npm run sim` | 493 lines; byte-identical to the same run at ee64495 (`diff` empty) |
| `PW_PORT=4175 npx playwright test e2e/helps.spec.ts e2e/helps-phone.spec.ts --workers=1` | 13 passed (8 desktop 1280x800, 5 phone) |
| `src/sim/helps.verifier.test.ts` (new, mine) | 4 passed |

Golden tests: `git diff ee64495 1764faa -- '*.test.ts'` has zero removed lines. The only edit to an existing test file is +13 lines in `src/game/ui/endText.test.ts`. No existing expectation changed.

## Rules against the scope

| Rule | Verdict | Evidence |
|---|---|---|
| Purse: campaign only | met | `src/sim/helps.ts:34` (`!state.level` refused); tests refuse Free play and `createKeep()` (`helps.test.ts:55`); e2e Free play spec |
| Purse: 5 presses in 2 s | met | `CHEAT_TAPS = 5`, `CHEAT_WINDOW_MS = 2000` (`hud.ts:187`); `GameScene.ts` goldTap sliding window; e2e |
| Purse: 50 gold, once per level | met | `helps.ts:14,36-38`; test `helps.test.ts:34` |
| Purse: short line plus coin sound | met | `names.ts` HELP_TEXT "A purse in the grass." / "50 gold."; `moments.ts` plays `coin` |
| Quick hands only after the purse; nothing before | met | `helps.ts:48` order of refusals; `helps.test.ts:71` |
| 1 s hold on Special while recharging makes it ready, once | met | `GameScene.ts` `checkSpecialHold` (`< 1000` returns, so exactly 1000 ms fires); `helps.test.ts:78`; e2e hold specs |
| Not in Free play, Keep exhibition, test mode unless asked | met | `helpsAllowed` needs `state.level` and `&helps=1` in test mode; e2e "test mode without &helps=1 keeps the old cheat" |
| Sim actions on a tick, deterministic, replay holds | met | `helps.test.ts:177` |
| Do not set `state.cheated`; feats judged on what happened | met | `helps.test.ts:131-158`; `earnedFeat` checks `quickHandsTick` |
| Levels 1-35 unchanged without use; goldens untouched; sim report unchanged | met | no-use test (`helps.test.ts:166`: fields absent), sim diff empty, zero test lines removed |
| Result records each help | met | `campaignResultText(...).helps` (`endText.ts`), `helpsUsed`; test in `endText.test.ts` |
| Every look, both interfaces | partly | e2e covers classic, new interface, painted look, phone classic and new. The 3D look and Act Three siege view were not exercised |

## Findings

1. **Should decide (Kyle), shared gesture with the old cheat.** `GameScene.ts` goldTap: after five presses the purse is found; the next five within the window give `grantCheatGold` (+500, `cheated = true`, no stars: `levelStars` returns 0 when `cheated`). Facts:
   - The tap buffer is cleared after the fifth press, so ten quick taps in about four seconds reach the cheat. A child excited by the purse banner, with no hint, is likely to keep tapping.
   - Feedback on the cheat is the `coin` sound (the same sound as the purse) and a small "cheat used" mark under the Gold readout (`hud.ts:547`, `CHEAT_MARK`). There is no banner and no warning that stars are now lost. The mark is small and sits under the readout the child is tapping.
   - The old cheat already worked this way before M71 (five presses); M71 only makes ten presses, not five, the trigger in a campaign level. Free play is unchanged.
   - Implementer's DEVLOG reading is true in code (`GameScene.ts`: `if (this.helpsAllowed && this.state.purseTick === undefined) this.findPurse(); else this.cheatGold();`). Options for Kyle: keep it; let the purse replace the cheat in campaign levels; or move the purse to another gesture. I did not judge which.
2. **Note, scope vs DEVLOG.** Scope says "gold coin in the header"; the implementation uses the whole Gold readout rect. Matches DEVLOG reasoning (coin glyph absent in classic portrait). True.
3. **Note, quick hands outside a wave.** Refused with `not-in-wave` (`helps.ts:52`) even if a recharge countdown shows in setup. Proved by my test (`helps.verifier.test.ts`, "refused in setup"). Not in the scope text; reasonable, because the Special cannot be used in setup. True as DEVLOG says.
4. **Note, DEVLOG "no feat counts gold".** Checked: feats use leaks, specials, repairs, gate and towersBuilt only. True.
5. **Note, result not saved.** `helps` is in the result text only, not the campaign store. Matches the DEVLOG and the scope ("recorded in the result"); a later milestone must add saving.
6. **Minor, ids.** The Keep campaign links are levels 31-35 and get both helps (they have `state.level`). This matches "1 to 35". The exhibition (`createKeep`) is refused.

## Edge cases

Proved by my tests (`src/sim/helps.verifier.test.ts`, all pass, no `it.fails` needed):
- Restart: a new `createGame` for the same level has no `purseTick`; the purse works again (a restart is a new state, `GameScene` create).
- Quick hands on the same tick as the cast: readies it, a second cast is blocked until the next tick, then succeeds.
- Both helps together leave `cheated` false.
- Quick hands refused in setup with a recharge showing.

Concluded by reading only (not run):
- Exactly 1 s: `this.time.now - t0 < 1000` returns, so 1000 ms fires.
- Special already ready: `quickHandsRefusal` returns `not-recharging`, so `quickHandsOpen` is false, no hold starts, and the normal tap works.
- Pause: the pointerdown handler returns when paused (`GameScene.ts:955`); the pause handler clears `goldTaps` and `specialHold` (line 1106); `findPurse`/`quickHandsHelp` return `PAUSED`.
- Presses spread over more than 2 s: the window filter drops older presses; no purse.
- The release of a quick-hands hold does not open the Special popup (`swallowSpecialClick`); e2e checks quick hands once, not the popup.

## Not checked

- Full Playwright suite, 3D look, Act Three siege view, tablet project, visual look of the banner (no screenshots read), audio actually heard.
- Hold-and-drag-off cancel of quick hands by running it (read only).
- Mid-level save/resume (a relayout carries the same state object, so the fields persist by reading; not run).
- Free-play/exhibition cheat regressions beyond the specs named above.

## Follow-up: b553742

Kyle's ruling on finding 1: in a campaign level five Gold presses find only the purse; the cheat does not answer there. b553742 merged cleanly into `m71-verify` (merge dfc9d9c).

**Verdict: ready. Finding 1 is resolved.**

Read from the diff `1764faa..b553742`:
- `src/game/goldTaps.ts`: `goldTapsAnswer` returns `cheat` when the helps do not answer gestures, otherwise `purse` before the purse is found and `null` after. `helpsAnswerGestures` is the old rule (campaign level; in test mode only with `&helps=1`). `GameScene.goldTap` calls it (null does nothing).
- Test mode without `&helps=1` in a campaign level: `helpsAnswerGestures` false, so the old cheat. Free play and the Keep exhibition have no `state.level`, so the cheat. All three have unit tests (`src/game/goldTaps.test.ts`, 6 tests). The ten-press test checks gold is +50 only, `cheated` false, then a bot win earns 3 stars.
- The e2e `purseByGold` now expects gold +50 only, `cheated` false and no "cheat used" mark after ten presses.

Run:
- lint clean; typecheck clean.
- `npm test`: 161 files, 3,174 tests passed (includes my 4 verifier tests).
- Rebuilt (`npm run build`), then `PW_PORT=4175 npx playwright test e2e/helps.spec.ts e2e/helps-phone.spec.ts --workers=1`: 13 passed.

Not checked: the full Playwright suite; that other existing gold cheat specs still pass beyond the two helps specs (they run in test mode without `&helps=1`, which the unit and e2e tests above show is unchanged).

Note: the "cheat used" mark and the banner-less cheat remain in Free play and the exhibition, unchanged.
