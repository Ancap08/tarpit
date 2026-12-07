# Milestone 63 and 64, interface feel and layout A: verifier's report (Claude Sonnet)

Commit checked: 842f73a on `m63-verify` (diff base 7dc3d57). Written by a
different model from the implementer. Nothing was fixed; no game code touched.

Verdict: the interface feel items and layout A are built as Kyle answered and
as scoped; no blocking fault found. Two things to fix in the record, a few
notes.

## Proved by running (65 browser tests, all passed, 6.4 min, `PW_PORT=4179 --workers=1`)

Files: `feel`, `feel-items`, `feel-phone`, `feel-items-phone`,
`interface-isolation`, `interface-motion-phone`, `look3d-feel`,
`look3d-floating`. Shared checks (lint, typecheck, 3,468 unit tests, build,
size) were run by another verifier and are not repeated here.

- Press shows in the landing frame, clicks on the way down, acts on release;
  click/thud/knock hold their length, peak and level (`feel.spec.ts`,
  `feel-items.spec.ts`).
- Refused cell mark gone under 400 ms; greyed card knocks, does not go down,
  Gold turns rose; Gold counts while rules follow the true figure; Start Wave
  pulses only with a tower standing and nothing open and stops on touch;
  Special fills then flashes once; panels take taps in their first frame and
  none once leaving; marker hides and returns; Reduce Motion variants; test
  mode shows none of it; the old interface keeps its two-note refusal, its tap
  on release, its build chime and no dust object.
- 3D look: thud with no Phaser dust; marker hidden under a tower
  (`look3d-feel.spec.ts`).
- Layout A at 844 x 390, 782 x 360, 844 x 300 on all three boards: canvas
  inside the safe areas (emulated by overriding `#game` offsets), no control
  over a cell, every control on the canvas, every tapped control at least
  44 CSS px on its smaller side, far-row figures clear of plates, far and near
  taps build, every panel opens on the canvas, Escape works
  (`look3d-floating.spec.ts`). Without `&layout=a`, with the old interface, in
  portrait, on tablet and desktop, the layout is not floated.

## Concluded by reading

Items (met unless stated):

1. Click as the finger lands: met. `button.ts:256-263` plays `tap` in `pressDown`
   on pointerdown; `click()` (`button.ts:134-143`) skips the second play.
   `tap` maps to `press` via `FEEL_SOUNDS` (`recipes.ts`, `engine.ts:168`).
2. Soft tock: met. `recipes.ts` `press` (sine 620 to 380 Hz, 35 ms, loudness 0.05).
3. Thud alone, no chime: met. `build` maps to `place`; `look3d-feel.spec.ts`
   checks `build` is never requested.
4. Press depth and dust: met on Classic and Painted (`feel.ts` PRESS/DUST,
   `placeDust.ts`, `GameScene.ts:828, 1992`). Partly in the 3D look: no dust,
   only the 3D look's own build pop (`look3d/fx.ts:80`). The plan allowed this
   but the scope line says "a thud and dust".
5. Dry double knock on refusal: met. `deny` (`recipes.ts`), `refuse` maps to it;
   used for cells, cards and any greyed control.
6. Gold counts silently: met. No `sound.play` in `cleanHud.ts` or `hud.ts` on
   the count; `goldShown` is pure.
7. Start Wave pulse only once a tower stands and nothing else is open, made
   stronger: met. `hud.ts:895` (`canStartWave && towers.length > 0 && calm`);
   `PULSE` is 4 px ring, 5 px band, 28% wash. The 3D pulse picture has one
   frame per row, so its strength in motion is judged by numbers only.
8. Panels move silently: met. `panelMotion.ts` plays no sound; only the
   opening control's own press click is heard.
9. No dust on the Old Keep: met by reading (`GameScene.ts:828`, `!this.keepModule`).
   No test covers it.
10. Layout A: met. `layout.ts:228-325`: board at 0.95 of canvas width, frame
    slid down 1.6% (room at the top), controls in the four corners, all
    behind `&layout=a` and 3D look, new interface, landscape phone
    (`GameScene.ts:633-635`); Old Keep excluded (`!this.siegeScreens`).
    Timber, brass, parchment and iron drawn in `timber.ts`; whole-tower
    pictures on the cards (checked by the test: picture over half the card's
    height). I looked at `layout-a-polish-sheet.jpg`,
    `layout-a-materials-sheet.jpg`, `deny-card-844x390.png`,
    `pulse-3d-844x390.png`, `marker-3d-844x390.png`; they match the description.
11. Old interface and portrait unchanged: new behaviour is gated on
    `skin !== 'legacy'` and `feel !== 'none'` (`button.ts:136,257,213`);
    `sound.useFeelSounds()` is called only from `useInterface`, which runs
    only with `?ui=new`. `src/sim` has no diff. `git diff 7dc3d57 842f73a -- e2e/`
    changes three existing files, none an interface or portrait spec, all in
    the 3D look: `look3d.ts` (adds boards), `look3d-parity.spec.ts`
    (extended to three boards) and `look3d-part-a.spec.ts` (see note C).
12. Before the first gesture: `playRecipe` returns when `ctx === null`
    (`engine.ts:178-182`); the context is made by a window capture listener on
    the first gesture (`engine.ts:49,90`), so the first press clicks.
    `sound.spec.ts` (not run here) covers "no AudioContext before a gesture".
13. Keyboard: `Button.activate()` (`button.ts:233`) still clicks, with its own
    short press; no key handling in `GameScene.ts` was changed; Escape was
    exercised in `look3d-floating.spec.ts`. Other keyboard specs not run.

## Findings

1. should fix (record): `DECISIONS.md` has no entry for milestones 63 or 64
   after the scoping entry (last entry `2026-12-06`, line 2764). Kyle's eleven
   answers (tock, thud alone, knock, silent gold, pulse rule, silent panels,
   no Old Keep dust), the layout A materials pick and the polish pass are
   recorded only in `docs/review/m64/README.md` and
   `docs/review/m63-landscape/README.md`. The repo rule is to log decisions
   there. Not edited, as instructed.
2. note: 3D look gets the thud and the build pop but no dust (item 4 above).
3. note: `look3d-part-a.spec.ts` was loosened for the world track: night
   brightness bound moved from 0.7 to 0.85 of day, and the sale test waits
   16 ticks instead of 2 for the new shrink. Both explained in comments; not
   interface-related, flagged for the world verifier.
4. note: touch targets pass with a thin margin: 80 canvas px at 0.56 CSS px
   per canvas px is 44.8 CSS px (floor 44). `floatingLandscape` clamps the
   canvas to 960 px wide (`layout.ts:276`), so a landscape page narrower than
   about 538 CSS px would draw smaller targets. No phone is that narrow.
5. note: the safe-area test overrides `#game`'s offsets with the iPhone 14's
   published figures; it does not exercise real `env(safe-area-inset-*)`.
   Controls are on the canvas and the canvas is inside `#game`, so the result
   follows, but a real iPhone check is still owed.
6. note: `marker-3d-844x390.png` "after" row has one black frame (a capture
   artefact of the slow 3D screenshot, not a game fault).
7. note: no test for no dust on the Old Keep or for the Old Keep's thud.

## Not checked

Real iPhone anything; how the click, thud and knock sound (nobody has heard
them); the pulse's strength in live motion in 3D; Old Keep in the new
interface; the README's claim of 132 byte-identical screenshots (not
re-run); full e2e suite; `sound.spec.ts` and other keyboard specs; frame
times; layout A's boss bar, win/lose screens and shortest-page tax line
(the README itself lists these as unlooked-at).

Co-Authored-By: Claude Sonnet <noreply@anthropic.com>
