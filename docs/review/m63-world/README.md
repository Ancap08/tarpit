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
  under a darker light" had a limit of 0.7 of day; it is now 0.85.
- Night against the cast track's contrast floor (mean Delta E of 18,
  `e2e/look3d-contrast.spec.ts`, run after merging `dcd4348`): every tower
  and enemy passes on grass and on road. The lowest at night is the
  Barricade on road at 27.1; the lowest tower is the Longbow and the Fire
  Pot on road at 31.1; every enemy is 40 or more.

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

## 5. Bloom and colour grade (on, full setting only; `&grade=0` turns it off)

[grade-sheet.jpg](grade-sheet.jpg)

From `three`'s own post-processing files: bloom on the brightest parts
(fire, flashes, sunlit water and pale stone), then a small grade (a little
more contrast and colour, warm lights, cool shadows, darker corners). On
the light setting it is never drawn.

Kyle read his iPhone with and without it (median 16 to 17 ms on both,
95th about 23 to 24 with jumps toward 30) and kept it. Because the 95th is
close to the 33 ms limit, a device measured too slow **loses bloom and the
grade first** and keeps the full setting; only if it is still too slow is
it given the light setting. `world.test.ts` holds that order, and the
slow-device browser test watches it happen: full with the grade, full
without, light.

Link pair for the iPhone (add `&board=riverbend` or `&board=switchback`,
`&perf=1` for the frame readout; `localhost:4181` on the Mac):

- On: `http://192.168.1.178:4181/?look=3d&towers=all`
- Off: `http://192.168.1.178:4181/?look=3d&towers=all&grade=0`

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

## 6. Full-bleed study for a phone on its side (`&bleed=1`, not the default)

[bleed-sheet.jpg](bleed-sheet.jpg) (old interface),
[bleed-new-interface-sheet.jpg](bleed-new-interface-sheet.jpg)

The 3D picture runs out to the page's left and right edges, so the bands
beside the game show the wood and the ground instead of the page's cream
(old interface) or dark (new). It is the same camera seen through a wider
window: the board is the same size in the same place, taps and health bars
are where they were (`lens.test.ts` holds the drawing camera to the tap
camera for the widened picture in both interfaces), and the Phaser
interface is not moved.

Link pair (add `&ui=new` for the new interface, `&board=` for the others):

- As it stands: `http://192.168.1.178:4181/?look=3d&towers=all`
- Full-bleed: `http://192.168.1.178:4181/?look=3d&towers=all&bleed=1`

**Safe areas.** The page already asks for the whole screen
(`viewport-fit=cover`) and Phaser keeps the game's canvas inside the safe
area, so the board and every control stay clear of the notch. Only the
added scenery runs under the notch and the home bar's side. Not yet seen on
the iPhone itself.

**What it costs.** 31% more pixels on an 844 x 390 screen (1687 x 645
drawn, was 1291 x 645). On this Mac's GPU with 40 enemies and 18 towers
(`frames-bleed.json`), median / 95th percentile in ms:

| Board | Full, as it stands | Full, full-bleed | Light, as it stands | Light, full-bleed |
|---|---|---|---|---|
| Meadow | 6.8 / 11.3 | 8.5 / 13.6 | 3.2 / 7.5 | 2.9 / 6.0 |
| Riverbend | 7.0 / 10.6 | 8.6 / 12.7 | 3.2 / 6.4 | 3.0 / 5.9 |
| Switchback | 7.4 / 10.8 | 8.4 / 12.7 | 3.5 / 7.5 | 4.2 / 7.7 |

So 1 to 1.7 ms more a frame at the full setting, most of it bloom and the
grade working on more pixels; nothing measurable on the light setting. On
an iPhone whose 95th is already near 30 ms this is the risk: it could push
some phones off the grade. The iPhone's `&perf=1` readout decides.

**What would have to change to make it the default:**

- Old interface: the bar at the bottom is as wide as the game's canvas, so
  the page's cream still shows beside the bar (see the sheet). The bar
  would need a backdrop across the page, or the choice is made for the new
  interface only.
- New interface: the header and the build dock sit on the dark page above
  and below the picture; the picture now meets them edge to edge, which
  works, but the interface track should look at the join.
- Portrait: there are no side bands on a phone held upright, so nothing
  changes there; on a tablet upright there are, and the same widening
  works, untested.
- Above and below: this study only widens. On a screen with bands above
  and below the game (a Mac window, 1280 x 800) they stay as they are.
- The title and the menus are Phaser pictures on the page's colour; a game
  that fills the screen followed by a title that does not is a visible
  change of frame. That is the interface track's.
- Classic and Painted have no 3D picture to widen: the 3D look would be
  the only look that fills the screen.
- Tests: a browser test at 844 x 390 that the canvas spans the page and
  taps still land (only the unit test covers the camera today).

## Review switches (stored nowhere)

- `&was=lighting`, `&was=ground`, `&was=motion` (or several, with commas):
  the look before that step.
- `&grade=0`: without bloom and the grade.
- `&bleed=1`: the full-bleed study below.
- `&camera=was|a|c`: the camera study's other angles.

## Not verified

- Nothing here has been on the iPhone: frame times, the grade's cost, the
  sway and the smoke on the phone.
- The full-bleed study on the iPhone: the notch side, and the frame time.
- Safari and Firefox.
