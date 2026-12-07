# Milestone 61b, the figure study: stylised or realistic, and how large

> **Decided (Kyle, 2026-12-06): stylised, bolder, at 1.4 for figures and
> machines.** This study is kept as the record of what was compared. The
> realistic archer, its script, the study script and the `figure=` and
> `scale=` switches were removed after the decision; to reproduce anything
> below, check out commit `289bb2a`, where they last existed. The links to
> the switches no longer change anything on the current build.

Branch `m61b-towers`, cut from `3b2bd07`. Measured on 2026-12-06 on this Mac
(Apple M4), production build, headless Chromium on the GPU (ANGLE on Metal).
Reproduce after `npm run build`:

    PW_PORT=4173 node --experimental-strip-types --disable-warning=ExperimentalWarning scripts/art/m61bStudy.ts

`M61B_ONLY=stills`, `videos` or `frames` runs one part.

## The two questions for Kyle

1. **Which archer?** `figure=stylised` (the spike's) or `figure=realistic`
   (new). Every later figure follows the pick.
2. **How large?** `scale=1`, `1.2`, `1.4` or `1.6`. It applies to the archer
   and the Goblin, in both layouts.

Neither switch is stored. Without them the look is as it was.

## On your iPhone

The preview on port 4180 already serves this build. Same Wi-Fi, then:

    http://192.168.1.178:4180/?look=3d&perf=1&figure=stylised&scale=1.4
    http://192.168.1.178:4180/?look=3d&perf=1&figure=realistic&scale=1.4
    http://192.168.1.178:4180/?look=3d&perf=1&figure=stylised&scale=1
    http://192.168.1.178:4180/?look=3d&perf=1&figure=realistic&scale=1

The first two are the comparison at the size you asked for; the last two are
the same at life size. Change `scale=` by hand to try 1.2 or 1.6. Press
**Load** for 6 Longbows and 40 Goblins; build more Longbows to reach the 18
you measured before, and read median and 95th percentile for each URL.

## What to look at

Stylised is on the left in every pair.

| File | What it shows |
| --- | --- |
| `play-1280x800-scale1.png`, `play-1280x800-scale1.4.png` | The whole screen, six Longbows, the same sim tick. |
| `play-390x844-scale*.png`, `play-844x390-scale*.png` | The same on a phone, upright and sideways. |
| `close-<size>-scale*.png` | The first two archers at the device's own pixels. |
| `shooting-<figure>-scale1.4-real-time.mp4` | Each archer shooting at game speed. |
| `shooting-<figure>-scale1.4-quarter-speed.mp4` | The same at quarter speed. |
| `shooting-<figure>-scale1.4-one-cycle.png` | One 24-tick firing cycle, every third tick. |
| `blender-realistic-full-draw.png`, `blender-realistic-face.png` | The realistic archer rendered in Blender, close. The game never shows it this close. |
| `blender-both-at-100px.png` | Both at about 100 px from the game's angle, in pairs (stylised, realistic): reload, loose, draw, idle. |
| `measurements.json` | Raw numbers. |

## The two models

| | Stylised | Realistic |
| --- | --- | --- |
| Script | `scripts/art/m60_archer.py` | `scripts/art/m61b_archer_realistic.py` |
| Triangles | 3,060 | 8,040 (2.6 times) |
| Joints | 24 | 24, the same skeleton |
| Colour | per-vertex colours | one 512 x 512 texture made by the script (42 KB) |
| File | 246,868 bytes | 568,496 bytes |
| Clips | Idle, Ready, Draw 10, Loose 5, Reload 9 frames | the same names and lengths |

The realistic archer has real proportions, a face with brow, nose and jaw,
modelled hands, a hood with a shoulder cape, a padded tunic with a skirt, a
belt and buckle, a quiver on a strap, a bracer and cuffed boots. Its draw
anchors at the corner of the mouth. The table entry for the Longbow is the
same for both; only the model differs.

The realistic archer cost 226,544 tokens, 23.7 minutes and 59 tool calls
(one Opus subagent, six render-and-fix rounds). The stylised one cost
149,038 tokens and 13.5 minutes. Wiring was done in the main session.

## Frame cost on this Mac: 40 Goblins and 18 Longbows, full setting, display lock off, 12 seconds

| Figure | Scale | Viewport | Median | 95th percentile | Max | Triangles per frame |
| --- | --- | --- | --- | --- | --- | --- |
| Stylised | 1 | 1280 x 800 at 2x | 6.6 ms | 10.1 ms | 26.7 ms | 1,179,686 |
| Realistic | 1 | 1280 x 800 at 2x | 7.0 ms | 10.2 ms | 26.9 ms | 1,353,054 |
| Stylised | 1.4 | 1280 x 800 at 2x | 6.2 ms | 9.8 ms | 21.3 ms | 1,179,686 |
| Realistic | 1.4 | 1280 x 800 at 2x | 7.4 ms | 9.6 ms | 17.0 ms | 1,358,102 |
| Stylised | 1 | 390 x 844 at 3x | 4.0 ms | 7.7 ms | 13.0 ms | 1,203,474 |
| Realistic | 1 | 390 x 844 at 3x | 3.6 ms | 7.5 ms | 15.6 ms | 1,407,130 |
| Stylised | 1.4 | 390 x 844 at 3x | 3.7 ms | 7.2 ms | 14.9 ms | 1,198,426 |
| Realistic | 1.4 | 390 x 844 at 3x | 4.1 ms | 8.1 ms | 14.8 ms | 1,376,186 |

On this Mac the two archers cost the same within the spread between runs
(the portrait rows go both ways). The realistic archer adds about 15% to the
triangles drawn; most triangles are the forest and its shadow. Scale does not
change the count. **This says nothing certain about the iPhone**, which is
what the four URLs are for.

## Bytes

`dist/assets/look3d/` is 2,104,273 bytes of the 10 MB cap (5 MB for all of
milestone 61). Both archers are in the build during the study; a visit
fetches only the one it draws (`e2e/look3d-study.spec.ts`). When Kyle picks,
the other can be dropped.

## What does not change

- The sim: a game played at `scale=1.6&figure=realistic` has the same state,
  tick for tick, as one without the switches (`e2e/look3d-study.spec.ts`).
- Stands, footprints, ranges and taps. The stand keeps its size and the
  figure's feet stay on it (`src/game/look3d/study.test.ts`).
- A tap on the body of a 1.6 figure reaches the ground cell behind it, in
  landscape and portrait, in both interfaces.

## What I see in the pictures (my reading, Kyle judges)

- At play distance the realistic archer reads as a darker, slimmer figure.
  Its face is hidden by the hood from the game's high camera, and its bow and
  arrows are thinner, so the bow is harder to see than the stylised one's.
- The detail that makes it realistic (face, hands, belt, texture) shows only
  in the Blender close-ups, not at phone size.
- At 1.4 both read clearly better than at 1; at 1.4 a figure's head overlaps
  the cell behind it but taps still land.

## Weak points of the realistic model (from its maker, checked in renders)

- The drawing elbow sits a little high and is hidden behind the hood from
  the side.
- The quiver stands 2 to 4 cm off the back to clear the cape.
- The hands are fixed shapes: the string hand stays hooked at idle.
- The arrows are thinner (radius 0.0065 to 0.008 against 0.011).

## Not verified

- iPhone frame time and look for either figure: Kyle's reading.
- Safari and Firefox.
- The Goblin has no realistic version; only its size changes in this study.
