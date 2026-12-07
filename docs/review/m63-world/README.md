# Milestone 63, the world half: camera, light, ground, motion, grade

Branch `m63-world`. Each sheet shows all three boards at 1280 x 800,
844 x 390 and 390 x 844, with one of each tower at 1.4x (the cast track's
`&towers=all&scale=1.4`), ten seconds into wave 1.

## 1. Camera B is the landscape camera

[camera-b-sheet.jpg](camera-b-sheet.jpg)

35° above the horizon, 36° lens, on all three boards (Kyle's pick from
`docs/review/m63-camera`).

- `lens.test.ts` holds the drawing camera to the tap camera at B on every
  board and layout; the 56 browser tests of the 3D look passed at B (taps on
  far and near rows, health bars over enemies, portrait, both interfaces).
- Build cells: only the exit cottage stands in front of any (3 cells a
  board), and it still fades while a tower is placed; the test clicks each
  of those cells and builds there. Riverbend's bridge is laid 6% smaller
  (120 px span, was 128) so it stands in front of no cell at this angle.
- The road is hidden nowhere.
- **Portrait is unchanged** (60°). In portrait the board is twice as deep
  as it is wide, so the far cells are already the smallest on any screen; a
  lower camera there would make them shallower still and show less board,
  with no room at the top for a horizon. The study gave no reason to move it.
- `?camera=was`, `a` and `c` still show the other angles for comparison.

## 2. Lighting

[lighting-sheet.jpg](lighting-sheet.jpg), night:
[lighting-night-sheet.jpg](lighting-night-sheet.jpg)

- The sun stands about 34° up (was 56°) and is warmer; shadows are about
  half as long again as what casts them and fall right and away from the
  camera.
- A second light from behind the board edges the tops and far sides of
  figures and trees (no shadows, no extra draw).
- Contact shadows: a soft dark patch under every tree, rock and house, all
  one draw. They do not depend on the shadow map, so the light setting,
  where the wood casts no shadows, keeps its scenery seated on the ground.
  Contact shadows under figures are the cast track's.
- Night: more light from the sky and the moon and a paler haze. Measured
  mean brightness of the picture is about 0.78 of day (it was under 0.7),
  and it is still plainly night. The existing test "night is the same board
  under a darker light" had a limit of 0.7 of day; it is now 0.85. The
  contrast floor for figures at night is the cast track's test; this light
  has not been checked against it yet.

## 3. Ground

[ground-sheet.jpg](ground-sheet.jpg)

- Colour variation: broad soft patches of sun-bleached, lush and mossy
  green over the board, and a gentle variation across the far field.
- Worn road edges: earth scuffed onto the bank's rim, grass grown in over
  the edge, bare trodden ground inside each bend. The road keeps its
  reach, so no build cell is drawn as road (the unit test holds this).
- Grass tufts: 800 small tufts off the road and out of the water, one
  draw, 480 on the light setting. The tallest is 9 px, lower than a
  tower's platform.

## 4. Motion

[motion-sheet.jpg](motion-sheet.jpg) (a still shows only the smoke)

- Trees, bushes, reeds and tufts sway. It is done in the vertex shader on
  the sim's clock: nothing is redrawn, a paused game stands still, and a
  device that asks for reduced motion gets no sway.
- Smoke rises from the roofs of the town: one draw.
- Both run on the light setting too; their measured cost is within noise
  (see below).

## 5. Bloom and colour grade (behind `&grade=1`, full setting only)

[grade-sheet.jpg](grade-sheet.jpg)

From `three`'s own post-processing files: bloom on the brightest parts
(fire, flashes, sunlit water and pale stone), then a small grade (a little
more contrast and colour, warm lights, cool shadows, darker corners). Off
by default; on the light setting it is never drawn.

Link pair for the iPhone (add `&board=riverbend` or `&board=switchback`,
`&perf=1` for the frame readout; `localhost:4181` on the Mac):

- Off: `http://192.168.1.178:4181/?look=3d&towers=all&scale=1.4`
- On: `http://192.168.1.178:4181/?look=3d&towers=all&scale=1.4&grade=1`

## What a frame costs

`frames.json`, made by `scripts/art/m63Frames.ts`: 40 Goblins kept on the
road and 18 Longbows, phone sizes at 3x, this Mac's GPU with the 60 Hz
limit off (so the figure is the cost of a frame, not the display's pace).
Median / 95th percentile, ms:

| Board, size | Before m63, full | World, full | World + grade, full | Before, light | World, light |
|---|---|---|---|---|---|
| Meadow 844 x 390 | 3.8 / 8.1 | 4.0 / 8.4 | 6.8 / 11.9 | 2.5 / 5.3 | 2.6 / 6.6 |
| Meadow 390 x 844 | 3.0 / 4.2 | 3.1 / 4.1 | 6.3 / 11.7 | 2.3 / 4.3 | 2.6 / 4.0 |
| Riverbend 844 x 390 | 3.1 / 5.3 | 3.1 / 6.7 | 8.1 / 16.5 | 9.0 / 88.4 * | 4.7 / 69.0 * |
| Riverbend 390 x 844 | 5.6 / 9.8 | 6.1 / 9.0 | 8.0 / 14.1 | 4.2 / 7.6 | 3.6 / 7.6 |
| Switchback 844 x 390 | 4.2 / 8.5 | 5.0 / 9.3 | 8.4 / 22.6 | 4.7 / 7.6 | 4.0 / 8.3 |
| Switchback 390 x 844 | 4.3 / 8.6 | 4.1 / 8.2 | 9.6 / 26.4 | 4.5 / 8.5 | 4.1 / 7.7 |

\* Another job was using the Mac during these two rows; they are not a
finding about Riverbend.

- Light, ground and motion together: 0 to 0.8 ms a frame on this GPU, and
  3 to 19 more draws (about 240 to 260 in all).
- Bloom and the grade: 2 to 5.5 ms more a frame at the median here, about
  double the frame. On a Mac that is nothing; on an iPhone, where the
  frame has 16.7 ms, it is the one step in this milestone that could cost
  the target. Kyle's `&perf=1` readout with and without `&grade=1` decides.
- **The software renderer's figures are in `frames.json` but are not
  usable.** At these sizes it drew 7 to 34 frames in 8 seconds, with other
  work on the Mac at the time; the medians swing from 5 ms to 850 ms
  between neighbouring rows. They say nothing about the steps' relative
  cost. A quieter rerun at a small size could, if the number is wanted.

## Review switches (stored nowhere)

- `&was=lighting`, `&was=ground`, `&was=motion` (or several, with commas):
  the look before that step.
- `&grade=1`: bloom and the grade.
- `&camera=was|a|c`: the camera study's other angles.

## Not verified

- Nothing here has been on the iPhone: frame times, the grade's cost, the
  sway and the smoke on the phone.
- The whole browser suite has not been run since these changes; the 3D
  look's own project has (60 tests; four failed under load in the first
  run, one a real limit since changed, and all four passed when rerun).
- Night against the cast track's contrast floor.
- Safari and Firefox.
