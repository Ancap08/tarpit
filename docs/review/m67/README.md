# Milestone 67: the Mountain Pass in the rules and in Classic

Branch `m66-act-three`. Stills taken on 2026-12-06 from the production
build in headless Chromium. Reproduce after `npm run build`:

    M67_REVIEW=1 PW_PORT=4177 npm run test:e2e -- e2e/pass-classic.spec.ts --project=chromium
    M67_REVIEW=1 PW_PORT=4177 npm run test:e2e -- e2e/pass-phone.spec.ts --project=phone

## What to look at first

| File | What it shows |
| --- | --- |
| `classic-1280x800-towers-and-wave.png` | Desktop. Twelve towers on every part of the board, wave 1 on the coil, Harpies over the crest and the gorge. |
| `classic-390x844-towers-and-wave.png` | Phone in portrait (device scale 3). The board is turned, as every board is. |
| `classic-844x390-towers-and-wave.png` | Phone held sideways. |
| `classic-*-empty.png` | The same three sizes before anything is built. |

The Pass has no level of its own until milestone 68. The stills play a
stand-in from `e2e/pass.ts`: level 10's kit on the Pass, so the top bar
reads "Level 10". The waves in it are not a design, only enough walkers
and flyers to judge the board.

## The board

    row  0  ##############################
         1  #########..^^^^^^^^^^^....####    ^ high ground (1.1 times range)
         2  #########===============..####    = road
         3  #########===============..####    # crag (no tower) and the cottage
         4  #########==...........==######    ~ tarn
         5  #########==...........==######    . open ground
         6  .........==..~~~~~~~..==######
         7  .........==..~~~~~~~..==######
         8  #==========..~~~~~~~..==....##
         9  #==========##~~~~~~~..========
        10  #==========##~~~~~~~..========
        11  #==========##~~~~~~~..........
        12  ===========##~~~~~~~..........
        13  ===========##~~~~~~~....######
        14  #############~~~~~~~....######

- Road: the scope's ten waypoints, unchanged. Length 2016 px (Meadow 1584,
  Switchback 1728, Riverbend 1536).
- Tarn: the scope's rectangle, unchanged.
- 109 cells take a tower (Meadow 344, Switchback 334, Riverbend 312).
- The coil: rows 8 to 13 west of the tarn hold only road. The shelf, rows 6
  and 7, columns 0 to 8 (18 cells), is the only ground that covers it.
- The crest: eleven high cells in row 1, columns 11 to 21, north of the
  road. Rows 4 and 5 south of it are ordinary ground.
- The gorge: crag on the east side for rows 4 to 7; the west bank is open.

No waypoint and no rectangle from the scope was moved. The scope does not
give the crag blocks or the high cells; the eight blocks and the ridge
above are this milestone's choice and are listed in `docs/DESIGN.md`
("The Mountain Pass").

## Checks

| Check | Result |
| --- | --- |
| `src/sim/pass.test.ts` (map and grid) | 12 passed |
| `src/game/pass.test.ts` (name, ground detail, touch snap) | 6 passed |
| `e2e/pass-classic.spec.ts`, chromium | 6 passed |
| `e2e/pass-phone.spec.ts`, phone | 2 passed |

What the tests hold:

- The road, its length, the tarn, the cottage and the whole mask, row by
  row (the picture above is the pinned value).
- No cell among the coil's lanes takes a tower; every shelf cell does.
- Every high cell is a build site; a Longbow there has 1.1 times the
  range of one on ordinary ground, in the rules and in the drawn range ring.
- Every crag cell refuses a tower; the blocks do not overlap.
- The three Free play boards have the same buildable counts and no
  `buildSites` or `highSites`; `MAP_IDS` is still the three.
- `checkLevel` accepts a level on the Pass (it does not answer L7, the
  label for a level it cannot run), and Good and Person finish one the same
  way twice, building only on open ground.
- No grass detail, tree or bush is placed on rock or in the tarn.
- The touch snap from any closed cell lands only on open ground within
  reach and never across the road, the tarn or the cottage; nothing is
  offered in the middle of the coil.
- In the browser: clicks build on the shelf and the crest and nowhere
  closed; taps do the same on the phone; a wave runs to a result; with
  Painted chosen the Pass still plays in Classic.

## Not verified

- No one has played it. Whether 109 cells, the shelf and the ridge make
  levels that pass the gate is milestone 68's work; nothing here tunes a
  level.
- Enemy pictures are about 40 px and the coil's lanes are 64 px apart, so
  walkers on neighbouring lanes nearly touch (see the stills). This is the
  scope's spacing; it has not been judged by a player.
- Painted and 3D: not built (milestones 69 and 70). With Painted chosen
  the Pass falls back to Classic; the new interface's level card shows the
  ink thumbnail. The new interface (`?ui=new`) in play on the Pass was not
  captured.
- The tablet project was not run on the Pass.
- Pixel baselines: none exist for the Pass and none were added.
- The goat track (a second road, level 29) is not in the map. The
  north-west heights were cut so that a track along y 160 and x 160 to the
  crest would cross only crag and road cells, which keeps the build mask
  the same with and without it. A scratch run confirmed the mask is
  identical and the track would be 1248 px against the road's 2016; no
  committed test holds it yet (milestone 68). Since built in milestone 68
  as `PASS_GOAT_TRACK`, with `src/sim/passRoads.test.ts` holding the mask
  and the lengths.
