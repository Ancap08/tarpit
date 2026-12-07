# Milestone 63, the cast: the Musketeer's figure

Branch `m61b-towers`. Taken on 2026-12-06 on this Mac (Apple M4), production
build, headless Chromium on the GPU (ANGLE on Metal), with camera B (now the
landscape camera). Reproduce after `npm run build`:

    PW_PORT=4173 node --experimental-strip-types --disable-warning=ExperimentalWarning scripts/art/m63MusketeerReview.ts

## What changed

- The Musketeer was a bare stand that threw a pale ball. It is now a figure
  in the archer's style: a wide hat pinned up on one side with a scarlet
  plume, a blue coat with gold edging, cream crossed belts and gauntlets, and
  a thick musket with a pale barrel, amber stock and brass bands.
- It shoulders the musket (8 ticks), fires with a kick (6) and reloads with
  one ramrod stroke (22). Rapid Fire plays the same clips faster.
- The shot is a dark ball with a short hot tracer and a thin grey trail, with
  a flash and smoke at the muzzle and dust where it strikes.
- An arrow now stays in the Goblin it strikes for 2.5 seconds, then fades
  (at most three in one Goblin).
- The Powder Keg shakes the 3D camera a little for 14 ticks. There is no
  shake under the system's reduce-motion setting.

## On your iPhone

The preview on port 4180 serves this build once it is restarted. Same Wi-Fi:

    http://192.168.1.178:4180/?look=3d&towers=all
    http://192.168.1.178:4180/?look=3d&towers=all&sky=night
    http://192.168.1.178:4180/?look=3d&towers=all&board=riverbend

Build a Musketeer beside a Longbow and start the wave.

## What to look at

In each picture an archer and a Musketeer stand side by side at three places
along the Meadow's road; the stills are taken three ticks after a musket shot
leaves.

| File | What it shows |
| --- | --- |
| `play-day-1280x800.jpg`, `play-night-1280x800.jpg` | The whole screen, landscape. |
| `play-day-844x390.jpg`, `play-night-844x390.jpg` | A phone on its side. |
| `play-day-390x844.jpg`, `play-night-390x844.jpg` | A phone upright. |
| `close-<size>-day-night.png` | The first pair at the device's own pixels, day beside night. |
| `firing-day-night-real-time.mp4` | Four seconds of both firing, day beside night. |
| `firing-day-night-quarter-speed.mp4` | The same at quarter speed. |

## The model

| | Archer | Musketeer |
| --- | --- | --- |
| Script | `scripts/art/m61b_archer.py` | `scripts/art/m63_musketeer.py` |
| Triangles (figure) | 3,664 | 3,410 |
| Joints | 24 | 20: the same 18 body bones, with `Musket` and `Ramrod` for the bow's six |
| File | 271,332 bytes | 314,020 bytes (its stand and its ball are in it) |
| Clips | Idle, Ready, Draw 10, Loose 5, Reload 9 | Idle, Ready, Draw 8, Loose 6, Reload 22 |

The stand moved out of `tower-pots.glb`, which fell from 303,432 to 259,148
bytes. The 3D look is 3,448,768 bytes of the 10 MB cap (3,175,792 before).

## Contrast (mean Delta E against the ground behind; the floor is 18)

| Figure | Day, grass | Day, road | Night, grass | Night, road |
| --- | --- | --- | --- | --- |
| Longbow archer | 40.4 | 36.4 | 25.6 | 23.2 |
| Musketeer | 47.3 | 41.1 | 31.8 | 27.3 |

The bare stand measured 15.4 on the road at night and had its own lower
floor; that exception is gone.

## Weak points

- From the game camera the hat brim covers the musket's butt and lock while
  aiming; the barrel and fore-stock show past it.
- The ramrod stroke is quick (about 7 ticks) and small at phone size.
- Two in-between frames of the reload point the musket at the camera.
- The muzzle flash lasts 6 ticks; on a 60 Hz phone that is 6 frames.

## Not verified

- iPhone frame time and look: Kyle's reading.
- Safari and Firefox.
- Contrast on Riverbend and Switchback (measured on the Meadow only).
