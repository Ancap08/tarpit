# Milestone 61 part a: the spike made sound (Meadow, Longbow, Goblin)

Branch `m61a-meadow-sound`, cut from `baa8f2c` (`m60-3d-spike`). Measured on
2026-12-06 on this Mac (Apple M4), production build, headless Chromium on the
GPU (ANGLE on Metal). Reproduce everything here after `npm run build`:

    PW_PORT=4173 node --experimental-strip-types --disable-warning=ExperimentalWarning scripts/art/m61aReview.ts

`M61A_ONLY=stills`, `archer` or `frames` runs one part.

## What to look at

| File | What it shows |
| --- | --- |
| `3d-beside-painted-1280x800.png` | 3D on the left, Painted on the right, same scenario, six Longbows, wave 1. |
| `3d-beside-painted-390x844.png` | The same in portrait. The 3D look has its own portrait camera. |
| `3d-beside-painted-844x390.png` | The same on a phone held sideways. |
| `3d-new-interface-*.png` | The 3D look under `?ui=new` at the three sizes. |
| `3d-night-*.png` | The night light (`&sky=night`) at the three sizes. |
| `archer-retimed-real-time.mp4` | Two Longbows shooting, one sim tick per video frame at 60 frames a second, so it plays at game speed. |
| `archer-retimed-quarter-speed.mp4` | The same frames at 15 a second, to see draw, loose and reload. |
| `measurements.json` | Raw frame, memory and byte numbers. |

## On your iPhone

On the Mac:

    npm run build && npm run preview -- --host --port 4173

On the iPhone (same Wi-Fi) open:

    http://192.168.1.178:4173/?look=3d&perf=1

A readout at the top shows the median and 95th percentile frame time over the
last 120 frames, the quality setting in use and the size drawn. **Load** fills
the board with 6 Longbows and keeps 40 Goblins on the road (it grants gold, in
perf mode only). **Setting** steps through auto, full and light. Left on auto,
the look starts at full and drops to light if the median frame is slower than
the display can show; it does not look at the device name. Read the numbers in
both portrait and landscape, at full and at light, after pressing Load.

Add `&sky=night` for the night light and `&ui=new` for the new interface.

## Frame time on this Mac: 41 Goblins and 6 Longbows, 12 seconds on the live loop

Locked to the 60 Hz display (what a player sees):

| Look | Viewport | Median | 95th percentile | Max | Draw calls | Triangles | Drawn at |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 3D full | 1280 x 800 at 2x | 16.7 ms | 16.7 ms | 16.8 ms | 158 | 1,084,366 | 2560 x 1279 |
| 3D light | 1280 x 800 at 2x | 16.7 ms | 16.7 ms | 16.8 ms | 150 | 549,234 | 1920 x 959 |
| Painted | 1280 x 800 at 2x | 16.7 ms | 16.7 ms | 16.8 ms | n/a | n/a | n/a |
| 3D full | 390 x 844 at 3x | 16.7 ms | 16.8 ms | 16.8 ms | 158 | 1,113,202 | 678 x 1357 |
| 3D light | 390 x 844 at 3x | 16.7 ms | 16.7 ms | 16.8 ms | 150 | 558,197 | 508 x 1017 |
| Painted | 390 x 844 at 3x | 16.7 ms | 16.8 ms | 16.8 ms | n/a | n/a | n/a |

No frame was dropped in any of these runs. With the display lock off
(`--disable-frame-rate-limit --disable-gpu-vsync`), to show the cost of a frame:

| Look | Viewport | Median | 95th percentile | Max |
| --- | --- | --- | --- | --- |
| 3D full | 1280 x 800 at 2x | 5.4 ms | 12.0 ms | 176.2 ms |
| 3D light | 1280 x 800 at 2x | 4.3 ms | 8.8 ms | 105.7 ms |
| Painted | 1280 x 800 at 2x | 1.6 ms | 5.2 ms | 9.1 ms |
| 3D full | 390 x 844 at 3x | 4.0 ms | 9.0 ms | 16.4 ms |
| 3D light | 390 x 844 at 3x | 3.2 ms | 7.9 ms | 14.5 ms |
| Painted | 390 x 844 at 3x | 1.5 ms | 5.4 ms | 8.0 ms |

The 176 ms and 105 ms maxima are one frame each at the start of the unlocked
landscape runs; they did not appear in the locked runs. The cause was not
traced. The triangle counts include the shadow pass. The 3D canvas holds at
most 2x (full) or 1.5x (light) of CSS pixels, which is why the 3x phone
viewport is drawn at 678 x 1357.

JavaScript heap after a run: 33 to 48 MB in 3D, 21 to 30 MB in Painted. GPU
memory is not measured: Chromium does not show it to the page.

**iPhone frame time is not measured.** That is the reading above.

## Bytes

`npm run check:size` now prints three lines:

| | Bytes | Cap |
| --- | --- | --- |
| 3D look (`dist/assets/look3d/`) | 1,535,005 | 10 MB (10,485,760); part a may use 5 MB |
| Site without the 3D look | 17,858,771 | 20 MB |
| Old Keep art | 8,074,772 | 10,000,000 |

The 3D folder holds the renderer and three.js (665,533), the archer (246,868),
the Goblin (161,824) and the Meadow kit (460,780). It is outside the service
worker's precache (`scripts/sw-build.test.ts`).

## What was made

- **Types.** `@types/three` 0.187.0 is a devDependency and
  `src/game/look3d/three.d.ts` is gone. It brought six development-only
  packages with it, four of them libraries and not type packages
  (`@dimforge/rapier3d-compat`, `@tweenjs/tween.js`, `fflate`,
  `meshoptimizer`). None is in the build.
- **Camera test.** `lens.test.ts` compares the camera that draws with
  `BoardCamera` for every layout, landscape and portrait, both interfaces.
- **Archer.** Draw, Loose and Reload are 10, 5 and 9 frames at 60 a second
  and play at their own speed; one cycle fills the Longbow's 24 ticks. The
  arrow lands on the sim's tick. No rule changed.
- **Health bars** are placed through the 3D camera, above each Goblin's head.
- **Portrait** has its own camera; taps place towers in both interfaces
  (`e2e/look3d-phone.spec.ts`).
- **`?perf=1`** readout, and a lighter setting chosen by measured speed.
- **Night** is a change of light (`sky.ts`), picked from the level's sky.
- **Tables.** Towers, enemies and boards are table entries
  (`tables.ts`, `boards/meadow.ts`); enemies follow `enemy.road`; an enemy
  kind may give a flying height. No new tower, enemy or board was added.
- Sold towers free their skeletons and mixers; the frame loops do not
  allocate; enemies move by the frame alpha between ticks.
- **Classic or Painted after a 3D session** draws the same pixels as a fresh
  visit (`e2e/look3d-part-a.spec.ts`). Nothing needed fixing.

No new model was made. The archer's re-timing was done in the main session,
not by a subagent, so there is no per-model token figure for this part.

## Differences you should know about

- **`?look=3d` skips the title screen** and starts Meadow at once.
- **The tower bar shows the other five towers locked.** Only the Longbow
  exists in 3D.
- **A tower placed with an enemy already in range.** The rules make a full
  draw after placing impossible: a new tower fires on the next tick. Instead
  the placement ghost draws and holds its bow while an enemy is in range, and
  the placed archer looses at once. The arrow is shown up to 4 ticks after the
  sim's hit, and that one shortened reload is blended over 3 ticks.
- **Night has no Meadow level to appear in.** No Meadow level has a night sky,
  so `&sky=night` exists to review it.
- **Under the new interface the build-site markers show over placed towers**
  (see `3d-new-interface-390x844.png`).
- The Meadow's trees were laid out again so none stands between each camera
  and the board; the forest differs from the milestone 60 spike.
- Work items 5 and 6 of the assignment are one renderer commit (`7be4621`)
  and one test commit (`c441713`); the changes could not be split cleanly.

## Not verified

- iPhone frame time and feel; Safari and Firefox; GPU memory.
- The automatic step down to light was tested with a slow software renderer
  and a unit test, not on a slow real device.
- The test runner draws 3D with software GL at about 6 frames a second; the
  numbers above come from the review script on the GPU, not from the tests.
