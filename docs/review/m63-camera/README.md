# Milestone 63: the landscape camera, for Kyle to pick

Branch `m63-world`. Nothing here is the default: each candidate is reached
only by `&camera=a`, `b` or `c` on a `?look=3d` address and is stored
nowhere. Portrait is not touched.

## The short answer

**Lower and closer shows more forest, not less.** The board is flat ground.
The lower the camera, the flatter the board is drawn and the more of the
picture is the wood behind it. Moving closer cannot buy that back: the
board's near edge already fills the picture's width, so a closer camera
needs a wider lens, and a wider lens draws the far rows smaller still.

The candidate that does what was asked for ("less of the screen is
unplayable forest") is the **higher** one, C.

| Camera | Above the horizon | Camera to the point it looks at | Lens (vertical) | Board, share of the screen at 1280 x 800 | on a phone, 844 x 390 |
|---|---|---|---|---|---|
| Present | 45° | 1215 px | 28° | 43.5% | 34.4% |
| A, a little lower and closer | 40° | 1132 px | 32° | 38.8% | 30.7% |
| B, lower and closer still | 35° | 1087 px | 36° | 34.6% | 27.4% |
| C, higher, same lens | 55° | 1146 px | 28° | 51.0% | 40.3% |

Distances are in board px (the board is 960 x 480). Every camera frames the
board the same way: its near edge spans the picture with 10 px to spare
each side and 12 px below.

My recommendation: C, or a step between the present angle and C (50° gives
about 47% at 1280 x 800). A and B make the figures stand taller and show a
horizon, which is handsome, but they cost playable screen and tap size.

## Pictures

One sheet a board: the present camera and each candidate at 1280 x 800, at
844 x 390, and at 844 x 390 in the new interface, with one of each tower
and a wave on the road; then the town corner with a Longbow held over a
cell behind the cottage.

- [meadow-cameras.jpg](meadow-cameras.jpg)
- [riverbend-cameras.jpg](riverbend-cameras.jpg)
- [switchback-cameras.jpg](switchback-cameras.jpg)

Each frame is also here at full size, as
`<board>-camera-<present|a|b|c>-<size>.jpg`.

**Figure size in these pictures: 1.4 times life,** through the cast track's
review switch (`&scale=1.4`), with all six towers (`&towers=all`). When
1.4x becomes the default the switch will not be needed.

## To try on the iPhone and the Mac

Mac: `http://localhost:4181/...`; iPhone on the same network:
`http://192.168.1.178:4181/...`. Add `&board=riverbend` or
`&board=switchback` for the other boards, and `&ui=new` for the new
interface.

- Present: `http://192.168.1.178:4181/?look=3d&towers=all&scale=1.4`
- A: `http://192.168.1.178:4181/?look=3d&towers=all&scale=1.4&camera=a`
- B: `http://192.168.1.178:4181/?look=3d&towers=all&scale=1.4&camera=b`
- C: `http://192.168.1.178:4181/?look=3d&towers=all&scale=1.4&camera=c`

## What was asked of each candidate

Figures from `measurements.json` (made by `scripts/art/m63Camera.ts`,
headless Chromium on this Mac). The three boards give the same share and
cell sizes, because they are framed the same.

### Share of the screen that is playable board

| Camera | 1280 x 800 | 844 x 390, old interface | 844 x 390, new interface |
|---|---|---|---|
| Present | 43.5% | 34.4% | 25.3% |
| A | 38.8% | 30.7% | 22.6% |
| B | 34.6% | 27.4% | 20.1% |
| C | 51.0% | 40.3% | 29.7% |

On the phone most of the loss is not the camera. The picture is a 2:1 box
and the phone's screen is wider than the game's canvas, so there are bars
at the sides; the new interface's picture is smaller again. That is the
interface track's ground, not the camera's, and is a bigger lever on a
phone than any angle here.

### Is any build cell or the road hidden?

The unit test (`boards.test.ts`) runs for every candidate with the scenery
laid for that camera. The road is hidden nowhere at any angle. Build cells
are hidden only by the exit cottage, and at B by Riverbend's bridge:

| Camera | Meadow | Riverbend | Switchback |
|---|---|---|---|
| Present | 2 cells (cottage) | 3 (cottage) | 3 (cottage) |
| A | 4 (cottage) | 2 (cottage) | 2 (cottage) |
| B | 3 (cottage) | 7: 3 behind the cottage, 4 behind the bridge | 3 (cottage) |
| C | 2 (cottage) | 3 (cottage) | 3 (cottage) |

A lower camera sees further over the cottage's roof line, so it covers
cells further back. The bridge cannot move (the road runs over it), so B
on Riverbend would need the bridge to fade as the cottage does, or a lower
bridge.

### Are the far-row cells big enough to tap on an 844 x 390 phone?

The smallest build cell as drawn, across by front to back, in CSS px:

| Camera | 844 x 390, old interface | 844 x 390, new interface | 1280 x 800 |
|---|---|---|---|
| Present | 15.8 x 10.4 | 13.6 x 8.9 | 31.3 x 20.6 |
| A | 14.9 x 9.0 | 12.8 x 7.7 | 29.5 x 17.8 |
| B | 14.0 x 7.7 | 12.0 x 6.6 | 27.8 x 15.3 |
| C | 16.6 x 12.5 | 14.2 x 10.7 | 32.9 x 24.7 |

None of these is a comfortable finger target (the usual figure is 44 px);
the present camera is already small on a phone on its side. A makes the
far row 13% shallower and B 26%; C makes it 20% deeper. In the script a
click on the centre of each of six cells built its tower at every angle
and size, so taps do reach cells; whether a thumb does is for the iPhone.

### Is the cottage's fade still enough?

Yes at every angle: the bottom row of each sheet shows the cottage at 28%
with a Longbow held over a cell behind it, and the cell and the ghost read
through it. The fade is worked out from the camera in use, so it follows
whichever angle is picked (and at B it fades Riverbend's bridge too, which
looks odd with Goblins on it).

### Portrait

No candidate: portrait is already at 60° and the same arithmetic applies
(lower costs board and tap depth), so there is no gain to show.

## What changed in the code

- `src/game/look3d/candidates.ts` (new): the three candidates and
  `landscapeCamera(asked, base)`.
- `index.ts`, `TitleScene.ts`: `?camera=` read and passed to the layout.
- `tables.ts`, `boards/*.ts`, `view.ts` (shared, one line in `lay()`): a
  board's scenery is laid clear of the camera in use, not always its own.
- `lens.test.ts`, `boards/boards.test.ts`: every candidate on every board.
- `scripts/art/m63Camera.ts`: makes this folder's pictures and figures.

## Not verified

- Nothing was tried on the iPhone; cell sizes are from headless Chromium
  at 844 x 390.
- No browser test covers `?camera=`: it is a review switch. The script
  above is what drove it in a browser.
