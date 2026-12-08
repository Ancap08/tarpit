# Milestone 72 verification (pull request 77)

Verifier: Claude Opus 5.5, 2026-12-08. Branch `m72-after-3d-default` at
`64a2fc8` (the implementer's commits d4cd861, 58ce018, 88ae43f on base
64eff87, then a github-actions baseline commit). Review only: no change to
`src/` or `e2e/`.

## Verdict

Not ready to merge as it stands. The Look row change is correct and clean.
Five of the six new 3D tests fail when the behaviour they name is broken.
The sixth, the horde test, cannot fail when the voice cap is removed: the
scope item "the horde caps" is not actually tested. CI has not yet run on
the head commit.

## Findings

### Must-fix

1. **The 3D horde test does not exercise the voice cap.**
   `e2e/look3d-sound.spec.ts:66-95`. The test runs 600 ticks in one
   `evaluate`, but the mixer's clock is `performance.now()`
   (`src/game/audio/engine.ts:76`), which moves only about 30 ms in that
   burst. Each sound name is then thinned by its own 50 ms window
   (`THIN_MS`, `src/game/audio/mixer.ts:21`), so almost nothing plays.
   Measured on the GPU with a scratch copy of the test's `evaluate`:
   requested 593, played 2, thinned 591, capped 0, voices 5 at every
   sample (the cap is 16). Mutation: `if (live.length >= this.maxVoices)`
   changed to `if (false)` in `mixer.ts`; the test still passed (2.6 s).
   So `toBeLessThanOrEqual(MAX_VOICES)` (line 88) holds whatever the cap
   is, and "is thinned" (lines 93-94) shows the per-name window, not the
   horde's thinning or the per-second budget. The Classic test it mirrors
   (`e2e/sound.spec.ts:260`) measures over real seconds of play. A fix has
   to let the mixer's clock move between ticks (for example spread the
   bursts over several `evaluate` calls with real time between them, or
   drive the engine's `now`), and then show that a cap mutation fails.

### Should-fix

None.

### Notes

1. **An upright tablet also loses the word.** `portrait` in both files is
   `currentLayout().kind === 'portrait'`, that is height over width
   (`src/game/layout.ts:182`), so an iPad held upright (768 x 1024) has no
   "Look" word either (checked: no "Look" label at 768 x 1024 in Classic,
   Painted or 3D). The brief says "tablet unchanged"; the tablet project
   (1024 x 768, sideways) is unchanged. The code has no phone-versus-tablet
   split here, and the upright tablet draws the same layout as the phone,
   so this looks intended, but the coordinator should confirm.
   `src/game/TitleScene.ts:526`, `src/game/ui/paperPages.ts:194`.
2. **Classic upright buttons are under 44 CSS px on short phones.** At
   360 x 740 the Classic look buttons are 62 x 43.4 CSS px; at 375 x 667,
   55.9 x 39.1; at 390 x 656, 54.9 x 38.5. This is not new: the sizes come
   from `lookWidth`/`lookHeight`, which the pull request does not touch,
   and the Classic canvas scales to fit. The paper title (Painted and 3D)
   keeps 52 px or more at every listed width; "3D" is 48 CSS px wide as
   designed. At 320 x 568 (outside the brief) the paper buttons are about
   40 px high, also unchanged.
3. **Hooks the tests use.** Mute is set through `__tarpit.setMuted` and
   then toggled with the real M key; pause uses `__tarpit.pause()`, which
   calls the same `GameScene.setPaused` as the P key and the pause button
   (`src/game/testMode.ts:195`). Both hooks are on the live global (not
   only under `?test=1`). The result-screen tests use `?test=1`'s
   `step`/`advance` as `e2e/end-screens.spec.ts` does, and click the real
   [Play again] button. Acceptable; no real path is bypassed in a way that
   hides a fault.
4. **Style.** No wall-clock waits, no skipped cases. Each test has an
   explicit `test.setTimeout` with a comment. Four `waitForFunction` calls
   rely on the test's 120 s limit without their own timeout
   (`look3d-sound.spec.ts:47`, `look3d-time.spec.ts:47`, `:61`,
   `look3d-results.spec.ts:52`); neighbours do the same for short waits.
   `look3d-results.spec.ts:10` builds its `api` helper with
   `new Function`, as `e2e/sound.ts:62` does.
5. **Classic row placement.** Upright, the Classic row is now centred in
   the room left of the mute button (`TitleScene.ts:525`): 20.7 CSS px
   from the canvas edge to "Classic" and 29.7 from "3D" to the mute button
   at 390 x 844 (the gap between them included). It reads slightly
   left-heavy in the picture; not a defect.

## The Look row (check 1)

Sideways and desktop are unchanged by inspection: for `!portrait` both
files compute the same caption width, position, font size and button
rectangles as at 64eff87. The button sizes (`lookWidth`, `lookHeight`,
`slots`) are not touched in either file.

Geometry from `uiRects()` mapped to CSS px with `canvasToPage`, on the
first page and the Free play page, Classic, Painted (`?ui=new`, stored
look painted) and 3D (stored look 3d), at 360 x 740, 375 x 667, 390 x 844,
390 x 656, 390 x 664 (the paper-pages phone sweep), 414 x 896, 320 x 568,
768 x 1024, 844 x 390, 1024 x 768 and 960 x 580: no overlap between any
look button, the mute button, the owner link and the back link, and
nothing off screen, at any size. The "Look" label is absent at every
upright size and present at every sideways one.

Pictures (looked at): `docs/review/m72/verify/title-{classic,painted,3d}-{first,freePlay}-{390x844,360x740}.png`.
In the paper title the row sits between the owner link (or "Back") and the
mute button with clear space on both sides; in Classic the row and the
mute button are clear of each other and of the frame.

The CI baseline the bot regenerated
(`e2e/__screenshots__/visual-phone.spec.ts/phone-title.png`) matches: no
word, three buttons, mute unchanged.

## The six new tests (check 2)

Each mutation was made in `src/game`, the one test run on the GPU, and the
file restored with `git checkout`; `git status` was clean afterwards.

| Mutation | Test | Result |
|---|---|---|
| Mute ignored when playing (`engine.ts` drop `this.muted \|\|`) | mute | fails at line 54 |
| Voice cap removed (`mixer.ts`) | horde | **passes** (finding 1) |
| Per-name thinning removed (`mixer.ts`) | horde | fails at line 93 |
| Tick cap 20 to 1000 (`loop.ts`) | tick rate | fails at line 34 |
| Speed ignored (`loop.ts` `steps * speed` to `steps`) | tick rate | fails at line 34 |
| Pause guards removed in `update`, `advance` and `GameClock.frame` | pause | fails at line 57 (game moved) |
| `sound.setPaused` dropped from `setPaused` | pause | fails (context never suspends) |
| `syncEndScreen` returns at once | lost and won | both fail at the `endScreen()` check |

A first pause mutation that removed only the two `GameScene` guards
survived because `GameClock.frame` also returns 0 ticks when paused; that
is defence in depth, not a test gap.

## Reruns (check 3)

- `npm run lint`: pass, no output.
- `npm run typecheck`: exit 0.
- `npm test`: 182 files, 3871 tests passed.
- `npm run build`: built.
- `npm run check:size`: within budget (3D 6.48 MB of 10 MB; rest 17.09 MB
  of 20 MB; Old Keep art 8.07 MB of 10 MB).
- Six new 3D tests, GPU (`PW_PORT=4175`): 6 passed in 6.3 s.
- Six new 3D tests, `PW_GPU=0`: 6 passed in 1.7 min (slowest: won screen
  31.9 s).
- `paper-pages`, `owner-link`, `visual-phone`, `campaign-screens*` in
  phone, tablet and chromium, run directly (so the `@nightly` width-sweep
  steps ran too): 263 passed, 2 skipped (the Linux restart-width case,
  skipped outside chromium by design), 0 failed. Pixel comparisons are off
  locally by configuration.

## Rules (check 4)

- `git diff --name-only 64eff87..64a2fc8`: `DEVLOG.md`, two pictures under
  `docs/review/m72/`, the three new specs, `src/game/TitleScene.ts`,
  `src/game/ui/paperPages.ts`, and two baseline PNGs from the bot commit.
- Nothing in `src/sim`; no change to `package.json` or the lockfile.
- No new display text: the only string used is `TITLE_TEXT.look`, already
  in `src/game/names.ts`.
- The implementer's commits do not touch `DECISIONS.md`, `docs/SCOPE*.md`,
  `CLAUDE.md`, `AGENTS.md` or `e2e/__screenshots__`; the baselines changed
  only in the github-actions commit 64a2fc8. Each implementer commit ends
  `Co-Authored-By: Claude Sonnet 5.5`.

## CI (check 5)

Run 48156966080 (commit 88ae43f, before the baseline commit), as found:
lint/types/build/size, unit 1/2 and 2/2, sim, e2e 1/5, 2/5, 3/5, WebKit
and keep cost, and e2e 3D 2/4 and 4/4 passed; e2e 5/5 failed on
`visual-phone.spec.ts:41 portrait title` (screenshot comparison, the
baseline from before the change; the bot commit replaced it); e2e 4/5,
e2e 3D 1/4 and 3D 3/4 were still running. Run 48157306583 on the head commit
64a2fc8 shows `action_required` with no jobs: the workflow is waiting for
approval and has not run.

## Not checked

- Real taps on the title on a touch device; the checks used page geometry
  and pictures.
- Pixel comparisons (local runs skip them; CI on the head commit has not
  run).
- The whole browser suite (not asked).
- The CI jobs still running when this was written (e2e 4/5, 3D 1/4, 3D 3/4).
