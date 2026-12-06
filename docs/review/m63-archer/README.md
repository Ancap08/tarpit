# The bolder archer, 1.4 for everything, contact and contrast (for Kyle's approval)

Branch `m61b-towers`, on the join of both tracks (`26525ac`). Captured on
2026-12-06 on this Mac (Apple M4), production build, headless Chromium on
the GPU (ANGLE on Metal). Reproduce after `npm run build`:

    PW_PORT=4173 M63_SCRATCH=/some/folder M63_TAKE=bold node --experimental-strip-types --disable-warning=ExperimentalWarning scripts/art/m63ArcherReview.ts
    PW_PORT=4173 M63_SCRATCH=/some/folder M63_TAKE=join node --experimental-strip-types --disable-warning=ExperimentalWarning scripts/art/m63ArcherReview.ts

The `old` take (the milestone 60 archer at 1.4) was captured the same way
before the model was replaced; it cannot be retaken from this commit.

## The one question for Kyle

**Is this the archer the rest of the cast should be made in the image of?**
Nothing else of the cast is started until the answer.

On an iPhone on the same Wi-Fi (port 4180 serves this build):

    http://192.168.1.178:4180/?look=3d&perf=1
    http://192.168.1.178:4180/?look=3d&perf=1&sky=night
    http://192.168.1.178:4180/?look=3d&perf=1&towers=all
    http://192.168.1.178:4180/?look=3d&perf=1&towers=all&board=riverbend
    http://192.168.1.178:4180/?look=3d&perf=1&towers=all&board=switchback&sky=night

The first two are six Longbows on Meadow; the others are all six towers.
Press "Load: 40 enemies, 6 towers" in the readout for a full board at once.

## What changed

- **The archer** (`assets/art-3d/longbow-archer.glb`, by
  `scripts/art/m61b_archer.py`): same skeleton, clips, timing and named
  parts as the spike's archer (all 24 joints and the five clips' data are
  identical, so nothing in the game's tables moved). A large hood, a broad
  mantle and cape, chunky sleeves, hands and boots; the bow about twice as
  thick with a thicker string; a thicker arrow with a wider head and taller
  feathers. Dark Lincoln green body with gold on the hood edge, mantle,
  hem, cuffs and quiver bands, cream sleeves and boot cuffs, a scarlet
  quiver and fletching, an amber bow. 271,332 bytes, 3,664 triangles
  (the old one 246,868 bytes); sha256 `212eafb3…a7a0`, the same on a second build.
- **The realistic archer is gone**: its model, its script, its MANIFEST
  row, the study script and the `figure=` switch.
- **1.4 is the only size** for the archer, the five machines (Cannon,
  Mortar, Tar Pit, Fire Pot, the Musketeer's stand), their shots and
  upgrade marks, and the Goblin, in both layouts. The `scale=` switch is
  gone. The Longbow's wooden stand, footprints, taps and ranges are as they
  were. `e2e/look3d-size.spec.ts` holds that a tap on the body of a figure
  still reaches the cell behind it, landscape and portrait, both interfaces.
- **A darker contact** under every tower and enemy
  (`src/game/look3d/contact.ts`): a soft dark disc on the ground under the
  feet, radius 19 px under a tower and 0.3 of its size under an enemy, half
  dark in the middle. It is not a light: the lights are the world track's.
- **A measured contrast figure with a floor** (below).
- **Enemies answer what happens to them** (milestone 63 item 4, the part
  that needs no new figure; `src/game/look3d/tint.ts`): a Goblin flashes
  for 7 ticks when it is hit, is drawn dark while tarred and glows a
  wavering orange while it burns. Sticking arrows and the Keg's camera
  shake are not done yet.

## Pictures

Every still is wave 1 at sim tick 520.

| File | What |
| --- | --- |
| `bows-1280x800-old-bold-painted.jpg`, `bows-844x390-…`, `bows-390x844-…` | Six Longbows: the old archer, the bolder one, Painted (stacked top to bottom on the wide screens, left to right in portrait) |
| `bows-night-<size>-old-bold.jpg` | The same at night, old left and bolder right |
| `close-<size>-old-bold-painted.png` | One archer close, at the device's own pixels: old, bolder, Painted |
| `close-night-<size>-old-bold.png` | The same at night |
| `archer-old-bold-painted-real-time.mp4`, `…-quarter-speed.mp4` | Four seconds of wave 1 round two Longbows: old, bolder, Painted |
| `six-towers-<size>-3d-painted.jpg` | All six towers at 1.4 beside Painted |
| `six-towers-night-<size>.jpg` | All six at 1.4 at night |

## Contrast: the measure, the floor, the table

**The measure** (`src/game/look3d/contrast.ts`): the figure is drawn alone
at a spot, and three frames are read back: the ground without it, the figure
with no shadow or contact (this marks which pixels it covers), and the frame
as the game draws it. Over the pixels the figure covers, the figure is the
**mean CIE76 colour difference (Delta E in L\*a\*b\*)** between the frame
with it and the ground behind it. About 2.3 is the least difference an eye
can tell; 10 is plainly another colour. It counts lightness and hue
together and is taken per pixel, so a figure half lighter and half darker
than the ground is not averaged away. Beside it, "plain" is the part of the
figure's pixels that differ by 10 or more.

**The proposed floor**: mean Delta E of **18** or more, and **60%** or more
of the pixels plain, for every tower and enemy, on grass and on road, by day
and at night. `e2e/look3d-contrast.spec.ts` holds it. 18 is about three
quarters of the weakest full figure today (21.0), so it catches a figure
that sinks into the ground without failing on small lighting changes. Both
numbers are Kyle's to move.

Measured on Meadow, 960 x 580, on grass in a build cell and on the middle
of the road's longest straight (software GL, as the tests run):

| Figure | Day, grass | Day, road | Night, grass | Night, road |
| --- | --- | --- | --- | --- |
| Longbow, bolder archer | 40.4 (97%) | 36.4 (97%) | 25.6 (94%) | 23.2 (93%) |
| Longbow, old archer | not kept | 30.6 (92%) | 24.1 (91%) | 19.9 (86%) |
| Musketeer (stand only) | 34.5 (91%) | 23.0 (92%) | 21.9 (85%) | **15.4** (77%) |
| Cannon | 36.2 (95%) | 32.9 (96%) | 25.5 (88%) | 21.0 (86%) |
| Mortar | 39.9 (95%) | 34.6 (99%) | 30.6 (95%) | 23.3 (96%) |
| Tar Pit | 39.1 (96%) | 37.3 (95%) | 27.3 (95%) | 23.6 (89%) |
| Fire Pot | 38.6 (98%) | 33.6 (97%) | 28.6 (97%) | 23.2 (95%) |
| Goblin | 40.0 (95%) | 42.5 (98%) | 28.8 (92%) | 29.1 (94%) |

One case is under the floor: the Musketeer's bare stand on road at night
(15.4). It is pale wood with no figure on it yet, and towers do not stand on
the road; the test holds that one case at 15 until the Musketeer is made.

Not measured yet: the other two boards (their grass and road differ a
little), and the old archer on grass by day (its line was not kept).

## Bytes

| | Bytes |
| --- | --- |
| 3D look in `dist/` (`npm run check:size`) | 3,175,792 of 10,000,000 (it was 3,716,442 at the join, with the realistic archer) |
| `longbow-archer.glb` | 271,332 |
| `goblin.glb` | 161,824 |
| `tower-guns.glb` | 226,788 |
| `tower-pots.glb` | 303,432 |

## Weak points, plainly

- At night on grass the dark body nearly joins the ground; the archer reads
  there by its gold, cream and the bow. The measure says it is still better
  than the old one (25.6 against 24.1), but it is the least improved case.
- The gold hood edge is strong at game size; very close it can read as a ring.
- The body is still green (the Longbow's colour); it separates from grass by
  being darker, not by hue. Another body colour is a one-line change.
- The contact disc is subtle under the Longbow, whose stand covers most of it.
