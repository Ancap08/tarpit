# Milestone 62: Riverbend and Switchback in the 3D look

Branch `m62-boards`, cut from `3b2bd07`. Measured on 2026-12-06 on this Mac
(Apple M4), production build, headless Chromium on the GPU (ANGLE on Metal).
Reproduce everything here after `npm run build`:

    PW_PORT=4174 node --experimental-strip-types --disable-warning=ExperimentalWarning scripts/art/m62Review.ts

`M62_ONLY=stills` or `frames` runs one part.

## What to look at

| File | What it shows |
| --- | --- |
| `riverbend-3d-beside-painted-1280x800.png` | Riverbend: 3D on the left, Painted on the right, same scenario, six Longbows, ten seconds into wave 1. |
| `riverbend-3d-beside-painted-390x844.png` | The same in portrait, through Riverbend's portrait camera. |
| `riverbend-3d-beside-painted-844x390.png` | The same on a phone held sideways. |
| `switchback-3d-beside-painted-*.png` | Switchback at the same three sizes. |
| `*-3d-new-interface-*.png` | Each board in 3D under `?ui=new` at the three sizes. |
| `*-3d-cottage-steps-aside-*.png` | A Longbow held over a cell behind the exit cottage: the cottage goes see-through (landscape sizes). |
| `measurements.json` | Raw frame, memory and byte numbers. |

A still cannot show the river moving. Its surface drifts toward the bottom of
the board at about 10 px a second and the ripples drift faster across it; it
holds still when the game is paused.

## On your iPhone

On the Mac, in this checkout:

    npm run build && npm run preview -- --host --port 4174

On the iPhone (same Wi-Fi) open:

    http://192.168.1.178:4174/?look=3d&board=riverbend&perf=1
    http://192.168.1.178:4174/?look=3d&board=switchback&perf=1

Without `&perf=1` the readout is gone. Add `&ui=new` for the new interface
and `&sky=night` for the night light. **Load** builds six Longbows on that
board's own cells and keeps 40 Goblins on the road; to reach the 18 towers
measured below, build twelve more by hand (Load grants gold only for its
six, so play a wave or two first). `?look=3d` with no board is still Meadow.
The address is this Mac's at the time of writing (`ipconfig getifaddr en0`).

## Frame time on this Mac: 40 Goblins and 18 Longbows, 12 seconds on the live loop

Locked to the 60 Hz display (what a player sees):

| Board | Look | Viewport | Median | 95th percentile | Max | Draw calls | Triangles | Drawn at |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Riverbend | 3D full | 1280 x 800 at 2x | 16.7 ms | 16.8 ms | 16.8 ms | 243 | 1,251,800 | 2560 x 1279 |
| Riverbend | 3D light | 1280 x 800 at 2x | 16.7 ms | 16.7 ms | 16.8 ms | 239 | 681,384 | 1920 x 959 |
| Riverbend | Painted | 1280 x 800 at 2x | 16.7 ms | 16.8 ms | 16.8 ms | n/a | n/a | n/a |
| Riverbend | 3D full | 390 x 844 at 3x | 16.7 ms | 16.8 ms | 16.8 ms | 259 | 1,289,748 | 678 x 1357 |
| Riverbend | 3D light | 390 x 844 at 3x | 16.7 ms | 16.8 ms | 16.8 ms | 241 | 686,830 | 508 x 1017 |
| Riverbend | Painted | 390 x 844 at 3x | 16.7 ms | 16.8 ms | 16.8 ms | n/a | n/a | n/a |
| Switchback | 3D full | 1280 x 800 at 2x | 16.7 ms | 16.7 ms | 16.8 ms | 262 | 821,298 | 2560 x 1279 |
| Switchback | 3D light | 1280 x 800 at 2x | 16.7 ms | 16.8 ms | 16.8 ms | 250 | 567,400 | 1920 x 959 |
| Switchback | Painted | 1280 x 800 at 2x | 16.7 ms | 16.7 ms | 16.8 ms | n/a | n/a | n/a |
| Switchback | 3D full | 390 x 844 at 3x | 16.7 ms | 16.7 ms | 16.8 ms | 254 | 793,310 | 678 x 1357 |
| Switchback | 3D light | 390 x 844 at 3x | 16.7 ms | 16.7 ms | 16.8 ms | 254 | 574,655 | 508 x 1017 |
| Switchback | Painted | 390 x 844 at 3x | 16.7 ms | 16.7 ms | 16.8 ms | n/a | n/a | n/a |

No frame was dropped in any of these runs. With the display lock off
(`--disable-frame-rate-limit --disable-gpu-vsync`), to show the cost of a frame:

| Board | Look | Viewport | Median | 95th percentile | Max |
| --- | --- | --- | --- | --- | --- |
| Riverbend | 3D full | 1280 x 800 at 2x | 5.6 ms | 9.4 ms | 25.6 ms |
| Riverbend | 3D light | 1280 x 800 at 2x | 4.9 ms | 7.9 ms | 13.8 ms |
| Riverbend | Painted | 1280 x 800 at 2x | 1.5 ms | 2.2 ms | 6.7 ms |
| Riverbend | 3D full | 390 x 844 at 3x | 4.4 ms | 7.6 ms | 13.1 ms |
| Riverbend | 3D light | 390 x 844 at 3x | 4.2 ms | 6.9 ms | 11.9 ms |
| Riverbend | Painted | 390 x 844 at 3x | 1.4 ms | 2.3 ms | 4.8 ms |
| Switchback | 3D full | 1280 x 800 at 2x | 5.2 ms | 9.5 ms | 23.7 ms |
| Switchback | 3D light | 1280 x 800 at 2x | 3.7 ms | 7.5 ms | 13.7 ms |
| Switchback | Painted | 1280 x 800 at 2x | 1.4 ms | 2.2 ms | 4.9 ms |
| Switchback | 3D full | 390 x 844 at 3x | 3.8 ms | 7.1 ms | 12.0 ms |
| Switchback | 3D light | 390 x 844 at 3x | 2.9 ms | 6.4 ms | 12.2 ms |
| Switchback | Painted | 390 x 844 at 3x | 1.4 ms | 2.4 ms | 5.4 ms |

Another session's 3D browser tests (software drawing, in the
`tarpit-m61a-verify` checkout) were running on this Mac during part of the
measuring, so the unlocked numbers may be a little high. The triangle counts
include the shadow pass. Riverbend's wood is denser than Switchback's, which
is the difference in triangles. The water is one draw call and the same on
both settings.

**iPhone frame time is not measured.** That is the reading asked for above.

## Bytes

`npm run check:size` passes:

| | Bytes | Cap |
| --- | --- | --- |
| 3D look (`dist/assets/look3d/`) | 2,588,858 | 10 MB (10,485,760) |
| Site without the 3D look | 17,858,797 | 20 MB |
| Old Keep art | 8,074,772 | 10,000,000 |

The 3D folder was 1,535,005 bytes before this milestone. The two boards add
**1,053,853 bytes** (the limit is 2 MB): the Riverbend kit 536,972, the
Switchback kit 499,764 and 17,117 more of renderer. A player downloads only
the kit of the board being played, so a visit to Riverbend fetches 76,192
bytes more than a visit to Meadow and a visit to Switchback 38,984 more.

## What each kit cost

Each was made by one Opus subagent from a written brief, through the Meadow
kit's script (same builders, export options, scale and pivots).

| Kit | Tokens | Time | Pieces | Triangles | Bytes |
| --- | --- | --- | --- | --- | --- |
| Riverbend (`scripts/art/m62_riverbend_kit.py`) | 126,937 | 4 min 1 s | 17 | 18,891 | 536,972 |
| Switchback (`scripts/art/m62_switchback_kit.py`) | 146,693 | 6 min 6 s | 15 | 15,486 | 499,764 |

New pieces: a willow, reeds, bank stones, lilies and a plank bridge for
Riverbend; a pine, gorse, a boulder, an outcrop, a crag and a cairn for
Switchback. The rest are the Meadow kit's pieces from the existing builders,
with the houses recoloured. Both kits rebuild byte-identical, and so does
the Meadow kit. The renderer work was done in the main session and is not
counted here.

## What was made

- **Two board entries** beside `boards/meadow.ts`. A board is now its kit,
  how its ground and road are painted, its two cameras, six build cells and
  its scenery; `ground.ts` and `view.ts` name no board.
- **Riverbend's river** (`water.ts`) is one lit mesh inside the map's water
  box, with a painted bank. Its colour and its ripples drift downstream in
  sim ticks and the sun's sheen moves over the ripples.
- **Switchback's pale stone** on the board is painted flat on the ground, so
  it never stands on a build cell; the stone pieces of the kit stand off the
  board.
- **By URL:** `?look=3d&board=riverbend` and `&board=switchback` play the
  spike's waves (Goblins, Longbow) on that board, as a fixture in the
  existing level types. `src/sim` is not touched.
- **Cameras.** Every board is 960 x 480 and is framed the same way, so each
  board's cameras stand where Meadow's do; only the haze distance differs
  (nearer on Riverbend, further on Switchback). `lens.test.ts` runs on each
  board's cameras in all six layouts.
- **Tests.** `boards/boards.test.ts` (unit, per board and layout);
  `e2e/look3d-boards.spec.ts`, `e2e/look3d-boards-phone.spec.ts` and the
  parity spec on all three boards (browser).

## Differences you should know about

- **The exit cottage steps aside** (coordinator's ruling). It stands on the
  map's own landmark box, in front of build cells from the landscape camera:
  2 on Meadow, 3 on each new board. It is not moved or shrunk. While a tower
  is chosen for placement or being moved, or a tower on one of those cells
  is selected, it fades to about a quarter solid in a fraction of a second,
  and comes back after. Nothing moves and its shadow stays. See
  `*-3d-cottage-steps-aside-*.png`. The view finds such pieces itself, from
  the kit's triangles and the camera (today only the cottage, in landscape
  only); the unit test still lists the cells, and browser tests hold the
  fade and a click on each hidden cell on all three boards, in both
  interfaces and on the light setting. Idle, the cottage is one draw call,
  as before.
- **Meadow lost a few trees and bushes.** The new test found pieces that
  stood between a camera and Meadow's edge cells. Those are left out; every
  other tree stands where it did.
- **The bridge crosses dry ground**, as in Painted: the map's water starts
  two rows below the road and the row between can be built on, so no stream
  is drawn under it.
- **The road is drawn 40 px wide on the new boards** (43 on Meadow): both
  have build cells whose edge is the path strip's edge.
- **The `?perf=1` Load** builds on the board's own six cells; it used
  Meadow's cells for every board.
- Under the new interface the build-site markers show over placed towers,
  as on Meadow.

## Not verified

- iPhone frame time and feel, on either board; Safari and Firefox; GPU memory.
- How the water looks in motion on a phone: it was watched only as stills
  and through the tests' numbers on this Mac.
- Night (`&sky=night`) on the two new boards was not captured or tested.
- The test runner draws 3D in software; the frame times above come from the
  review script on the GPU, not from the tests.
