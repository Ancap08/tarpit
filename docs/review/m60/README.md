# Milestone 60: a 3D look (spike on Meadow)

Branch `m60-3d-spike`, cut from `a3417a4`. Measured on the evening of 2026-12-05 (local time) on this Mac
(Apple M4), production build, headless Chromium on the GPU (ANGLE on Metal).
Reproduce everything here after `npm run build`:

    PW_PORT=4173 node --experimental-strip-types --disable-warning=ExperimentalWarning scripts/art/m60Review.ts

## What to look at

| File | What it shows |
| --- | --- |
| `3d-beside-painted-20s-1280x800.mp4` | The 20 seconds after Start Wave. 3D look on the left, Painted on the right, same scenario and same six Longbows. No labels are drawn on the video (this Mac's ffmpeg has no `drawtext`). |
| `3d-20s-1280x800.mp4` | The same 20 seconds, 3D look only, full size. |
| `3d-1280x800-setup.png`, `3d-1280x800-wave.png` | 3D look at 1280 x 800, before and during wave 1. |
| `3d-1280x800-figures.png` | Close-up of the archers and Goblins (420 x 300 CSS px at 2x). |
| `3d-390x844-setup.png` | 3D look at 390 x 844. The spike is landscape only, so the board is letterboxed. |
| `painted-*.png` | Painted at the same sizes and moments, for comparison. |
| `measurements.json` | Raw frame, memory and byte numbers. |

## Frame time: 40 Goblins and 6 Longbows, 12 seconds on the live loop

| Look | Viewport | Median | 95th percentile | Max | Draw calls | Triangles per frame |
| --- | --- | --- | --- | --- | --- | --- |
| 3D | 1280 x 800 at 2x | 16.7 ms | 16.8 ms | 16.8 ms | 154 | 881,982 |
| 3D | 1280 x 800 at 1x | 16.7 ms | 16.8 ms | 16.8 ms | 154 | 881,982 |
| Painted | 1280 x 800 at 2x | 16.7 ms | 16.7 ms | 16.8 ms | n/a | n/a |

Every run is pinned to the 60 Hz display: no frame was dropped in 720, and the
sim made 721 ticks in 12 seconds. These numbers therefore show the 3D look
holds 60 frames a second on this Mac; they do not show how much headroom is
left. The triangle count includes the shadow pass.

**iPhone frame time is not measured.** That is Kyle's to do. On the Mac:

    npm run build && npm run preview -- --host --port 4173

then on the iPhone (same Wi-Fi) open `http://192.168.1.178:4173/?look=3d`
and turn the phone to landscape. Add `&perf=1` only if you want the test
horde hook.

## Memory

JavaScript heap after the 12 second run: 33.5 MB in the 3D look, 24.8 MB in
Painted (`performance.memory.usedJSHeapSize`). GPU memory is not measured:
Chromium does not expose it to the page.

## Bytes added to the download

| | Bytes |
| --- | --- |
| `dist/` before (at `a3417a4`) | 17,855,758 |
| `dist/` now | 19,374,316 |
| Added | 1,518,558 (1.45 MiB; the limit is 2.5 MB) |

Of that, `dist/assets/look3d/` holds 1,516,907 bytes: the three.js and
renderer chunk (655,539) and three models (archer 238,764, Goblin 161,824,
Meadow kit 460,780). This folder is outside the service worker's precache
and is fetched only with `?look=3d`.

## What the models cost to make

Each was built by one subagent writing a Blender script and checking renders.

| Model | Tokens | Wall time | Tool calls | Result |
| --- | --- | --- | --- | --- |
| Longbow archer (`scripts/art/m60_archer.py`) | 149,038 | 808.6 s | 25 | 24 joints, 3,060 triangles, 5 clips |
| Goblin (`scripts/art/m60_goblin.py`) | 155,604 | 795.0 s | 35 | 21 joints, 2,524 triangles, 3 clips |
| Meadow kit (`scripts/art/m60_meadow_kit.py`) | 152,673 | 428.4 s | 26 | 12 pieces, 16,708 triangles |

These figures cover the model only. Wiring each into the renderer (clip
timing, scale, facing) was done in the main session and is not split out.

## Checks

- `e2e/look3d.spec.ts`: the look loads, draws a non-blank frame, ticks, takes
  a Longbow placed through `cellToPage`, and nothing 3D is fetched without the
  parameter.
- `e2e/look3d-parity.spec.ts`: the scenario played in Classic and in 3D with
  the same inputs gives the same event record (4,568 ticks, 80 kills,
  sha256 `53211f4d…2a14a`).
- `src/sim` is unchanged.

## Where this differs from the scope, and what is unverified

- **"Byte-identical without the parameter" is not literally true.** The hooks
  in `GameScene`, `TitleScene`, `main.ts` and the service worker rules change
  the bytes of the main chunks, `index.html` and `sw.js`, and the bundler
  re-split some chunks. Without the parameter nothing 3D is fetched or run
  (the browser test proves it), and all existing baselines pass unchanged.
- **Ground and trail are painted in code, not taken from Blender models.**
  Meadow has no Blender ground model; the trees, cave and town are from the
  existing builders.
- **No type package for three.** `three` 0.187 ships no types and
  `@types/three` would be a second dependency, so `src/game/look3d/three.d.ts`
  declares it loosely. Kyle's call whether to add `@types/three`.
- A shot the look-ahead could not foresee (a Longbow placed with a Goblin
  already in range) shows a short late arrow rather than a full draw.
- **Corrected in milestone 61a.** This note first said only "the archer's
  Loose clip is 0.267 s, not 0.25 s". That understated it: as built for
  milestone 60 the Draw, Loose and Reload clips were made 0.5 s, 0.267 s and
  0.6 s long and played in 10, 5 and 9 ticks (0.167 s, 0.083 s, 0.15 s),
  3 to 4 times faster than made. The clips were made again in milestone 61a
  at 10, 5 and 9 frames of 1/60 s, so one draw, loose and reload fills the
  Longbow's 24-tick firing interval at the clips' own speed
  (`src/game/look3d/clips.test.ts`).
- Phaser's health bars sit slightly up and left of the 3D Goblins.
- Portrait is not designed: the look forces the landscape layout.
- Not verified: iPhone frame time, GPU memory, Safari and Firefox.
