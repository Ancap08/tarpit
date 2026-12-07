# Milestone 63: a phone on its side, two layouts to compare

Branch `m63-world`. New interface (`ui=new`) and the 3D look only. Nothing
here is a default, and no interface code was changed: options A and B are
**mock-ups** composed from real captures of the game. The one real thing is
`&bleed=2`, which runs the 3D scene behind the whole page.

## The short answer

**A (floating controls) is the one to build.** On a phone on its side the
board is limited by the screen's width, not its height, so anything that
takes width takes board. A gives the board the full safe width and about
doubles its area. B's rails take 170 px of width and leave the board 12% to
32% larger than today, with most of the screen's height unused.

| Screen | Today | A, floating controls (mock-up) | B, side rails (mock-up) |
|---|---|---|---|
| 844 x 390 (no browser bars) | 513 px wide, 139 deep, 18.0% of the screen | 723 wide, 196 deep, 35.8%, 1.98 times the area | 544 wide, 148 deep, 20.2%, 1.12 times |
| 782 x 360 (Safari with its bars) | 501 wide, 136 deep, 20.1% | 755 wide, 205 deep, 45.5%, 2.27 times | 577 wide, 157 deep, 26.6%, 1.32 times |

Width is the board's near edge; its far edge is 0.66 of that (camera B).
The three boards give the same figures because they are framed the same.
At 844 x 390 the phone keeps 47 px clear each side and 21 px below; those
were given to the page in the captures, as headless Chromium has no notch.
Figures are in `sizes.json`.

## Pictures

- [landscape-844x390-sheet.jpg](landscape-844x390-sheet.jpg)
- [landscape-782x360-sheet.jpg](landscape-782x360-sheet.jpg)

Each board has four frames: the game as it stands, `&bleed=2` (real), A
and B (mock-ups, marked). A mock-up is the 3D scene photographed alone from
the game and cropped so the board is the size the option gives it, with the
interface's own controls cut from the game and laid on top. Health bars and
cell markers are part of the interface's canvas, so the mock-ups do not
show them. In B the stats are shrunk to fit the rail; a real rail would
stack them.

## The real link

`&bleed=2` runs the scene behind the header and the build bar as well as to
the sides. The board does not change size: its size is set by the
interface's layout, which was not touched. It shows how the controls read
over scenery.

- Today: `http://192.168.1.178:4181/?look=3d&ui=new&towers=all`
- Sides only: `http://192.168.1.178:4181/?look=3d&ui=new&towers=all&bleed=1`
- Whole page: `http://192.168.1.178:4181/?look=3d&ui=new&towers=all&bleed=2`

Add `&board=riverbend` or `&board=switchback`, and `&perf=1` for the
frame readout.

## A, floating controls

- **Board:** as wide as the safe area. The far row sits 35 px (782 x 360)
  to 51 px (844 x 390) below the header and the near row 12 px above the
  build bar, so every cell and the road are clear of the controls. Tall
  figures on the far row (a Mortar, the boss) would reach under the header
  at 782 x 360; the header there should be narrower or translucent.
- **Smallest cell to tap** (far row, today 12.0 x 6.6 px at 844 x 390):
  about 16.9 x 9.3 at 844 x 390 and 18.1 x 10.0 at 782 x 360. Better, still
  under a comfortable finger;.
- **Thumbs:** the build bar is 470 px wide in the middle of the bottom
  edge; its middle cards are a stretch for either thumb on an 844 px
  screen. The bar sits below the board whatever its shape, so a real build
  can split it into the two bottom corners (towers left, Special, Start
  Wave and speed right) at no cost to the board. The header is read, not
  tapped, apart from mute and pause at its right end.

## B, side rails

- **Board:** 108 px for the left rail (Start Wave is the widest control)
  and 62 px for the cards, plus margins. The board gets the screen's full
  height but cannot use it: with this camera the board is 0.27 as deep as
  it is wide, so at 544 px wide it is 148 px deep in a 369 px column.
- **Thumbs:** the best of the two. Every control is under a thumb.
- B would win only with a much higher camera (a deeper board), which is
  the opposite of the camera picked.

## What a real build of A changes

**Phaser layout (interface track):** the canvas must fill the page on a
landscape phone instead of sitting letterboxed at a fixed shape; the
header and build bar become plates over the scene with no backdrop strip;
the map box grows to the safe width.

- `src/game/layout.ts`: a landscape-phone layout whose map box is the safe
  width and whose header and bar overlap the scene.
- `src/game/hud.ts`, `src/game/ui/` (`buildBar.ts`, `geometry.ts`,
  `bossBar.ts`, the tower panel and reward cards): placement from that
  layout; translucent plates; the boss bar now sits over forest, not over a
  strip.
- `src/game/GameScene.ts` (Phaser side) and the game's scale settings in
  `src/main.ts`: the canvas size.
- `index.html`: `#game` is inset by the safe areas today. For the scene to
  reach under the notch the 3D host must not be; `bleed=2` already does
  this from `view.ts`.

**3D camera (world track):** small.

- `src/game/look3d/camera.ts`: the camera frames the board inside the
  layout's 2:1 map box, and under camera B the board fills only the lower
  half of that box. At 755 px wide the box is 377 px tall, taller than the
  screen, so the layout must be allowed a scene rect that is not the map
  box, or the camera must frame from the board's near edge. One function.
- `view.ts`: `bleed=2`'s fit becomes the normal fit for that layout.
- No change to `lens.ts`.

**Taps, health bars, the lens test:** taps and health bars are worked out
from the same `Layout3d` the drawing camera is built from, so a larger map
box moves all three together; `lens.test.ts` checks exactly that and needs
only a new case for the new layout. The browser tests that tap cells at
844 x 390 (`look3d-boards-phone.spec.ts`) read positions from the game, so
they follow.

**Frame cost** (this Mac's GPU, 844 x 390 at 3x, 40 enemies and 18 towers,
full setting with the grade; `../m63-world/frames-bleed.json`):

| | Today | Sides only | Whole page |
|---|---|---|---|
| Median | 5.0 to 5.7 ms | 6.3 to 7.4 | 7.4 to 7.8 |
| 95th | 9.5 to 10.6 | 12.0 to 14.7 | 14.0 to 15.9 |

The whole page is 1.57 times the pixels of today's picture and costs about
2 to 2.5 ms on the Mac. A draws those same pixels; B the same. The iPhone
reads 17.0 / 19.0 today with no enemies, so expect the gauge to drop the
grade sooner on the phone. Not measured on the iPhone.

**What breaks or needs care:**

- **Painted and Classic looks, and Old Keep:** they draw the map flat into
  the 2:1 box, with no scenery to float controls over. At full width the
  box is taller than the screen, so the controls would cover the map's top
  and bottom rows. They keep today's layout; A is for the 3D look only,
  which means two landscape-phone layouts to maintain.
- **Tower panel and reward cards:** sized against today's canvas. Over a
  full-page canvas they have more room, but they open over the board, as
  now. The tower panel wants a side of the screen, away from the tower
  tapped.
- **Boss bar and the "Next" line:** both read over a dark strip today and
  would sit over pale haze; they need a plate.
- **The cottage fade and hidden-cell lists** do not change: the camera
  angle is the same.
- **Portrait** is not touched.

## Added to the Home Screen on iOS

The manifest asks for it (`public/manifest.webmanifest`: `"display":
"standalone"`) and `index.html` carries `apple-mobile-web-app-capable`,
the `black-translucent` status bar and `viewport-fit=cover`. So a Home
Screen launch has no Safari bars: the page is the full 844 x 390 on an
iPhone 14 on its side, against 782 x 360 in Safari with its bars.

What that returns to the game is less than it sounds, because the game
keeps inside the safe areas: 750 x 369 usable, against 782 x 360. That is
**9 px more height and 32 px less width**, and the board is width-limited,
so today's board is no bigger from the Home Screen (513 px against 501,
and that from the different canvas fit). The extra screen is only useful
if the scene runs under the notch and home bar, which is option A.

Two things to know, neither checked on the phone:

- The manifest's `start_url` is `./`, so a Home Screen launch opens the
  game without `?look=3d`. The 3D look is reached only by its address and
  stores nothing, so the Home Screen app shows the Painted look until that
  is decided.
- The 844 x 390 and safe-area figures are the iPhone 14's published ones,
  not read from Kyle's phone.

## Not verified

- Nothing here was tried on the iPhone. `&bleed=2` was looked at in
  headless Chromium at 844 x 390 and 782 x 360 only.
- A and B are pictures. Tap sizes for them are today's measured cells
  scaled by the board's growth.
- No browser test covers `&bleed=2`; unit tests cover its arithmetic
  (`lens.test.ts`, `world.test.ts`).

## What changed in the code

- `world.ts`, `world.test.ts`: `bleed` is 0, 1 or 2.
- `camera.ts`: `bleedScene` takes the page's height as well.
- `view.ts` (shared, in `fit()` only): the whole-page case.
- `lens.test.ts`: the drawing camera and the tap camera agree with the
  scene behind the whole page.
- `scripts/art/m63Landscape.ts` (new), `scripts/art/m63Frames.ts` (one
  more case).
