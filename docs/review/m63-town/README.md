# Milestone 63, the cast: the town, the coin sacks, the pot crews and the Wolf

Branch `m61b-towers`. Taken on 2026-12-06 on this Mac (Apple M4), production
build, headless Chromium on the GPU (ANGLE on Metal). Reproduce after
`npm run build`:

    PW_PORT=4173 node --experimental-strip-types --disable-warning=ExperimentalWarning scripts/art/m63CastReview.ts
    PW_PORT=4173 node --experimental-strip-types --disable-warning=ExperimentalWarning scripts/art/m63TownReview.ts

(The Wolf's before-and-after pictures need the earlier enemy strips:
`--wolf-before DIR`, with the `enemies-*.png` of commit `dcd4348`.)

## What is new

- **The town shows the stakes.** By the cottage at the road's end stand a
  flag pole with the town's green and gold flag, and three townsfolk. The
  four conditions are the flat looks' own (`src/game/decor/townCondition.ts`):
  - 18 lives or more, untouched: the flag at the top, people out of doors.
  - 12 to 17, scuffed: a heap of broken fence and barrel by the road, smoke
    from the cottage's chimney.
  - 1 to 11, battered: a second heap, fires smoking in both, the flag at
    half height, people indoors.
  - 0, taken: the King's scarlet banner is run up from the foot of the pole.
  On a win the people come out and cheer.
- **Coin sacks.** Each collector that gets through sends a sack of coin up
  and away from the road's end; a boss carries off a larger one.
- **Pot crews.** A stoker (teal head-cloth, leather apron, a long ladle of
  coals) stands by the Tar Pit and by the Fire Pot, turns with the machine
  and heaves the ladle as each shot leaves.
- **The Wolf recoloured.** It was a dark, low shape that was lost against
  the road at phone size. It now has a silver-white coat with a charcoal
  stripe down the spine, a white ruff and a broad scarlet rag, and is broader
  at the shoulders (0.52 units, from 0.38).

## What to look at

| File | What it shows |
| --- | --- |
| `town-<sky>-<size>-untouched-scuffed-battered-taken-won.png` | The town in its four conditions and after a win, at the device's own pixels. |
| `play-battered-<sky>-<size>.jpg` | The whole screen with the town battered. |
| `wolf-before-after-<sky>-<size>.png` | The same moment of the same wave with the old Wolf (left) and the new (right), at 844 x 390 and 390 x 844. |
| `../m63-cast/close-<sky>-<size>-tarpit-firepot.png` | The Tar Pit and the Fire Pot with their stoker. |

## The models

| Model | Script | Triangles | Joints | File | Clips |
| --- | --- | --- | --- | --- | --- |
| Town: pole, two flags, sack, damage, villager | `scripts/art/m63_town.py` | 1,386 + 2,278 | 18 | 277,160 bytes | Idle 2.0 s, Cheer 1.0 s, Cower 0.5 s (not yet used) |
| Stoker | `scripts/art/m63_stoker.py` | 2,850 | 19 | 191,508 bytes | Idle 2.0 s, Fire 24 |
| Wolf (recoloured) | `scripts/art/m63_wolf.py` | 1,860 | 20 | 129,720 bytes | Walk 0.5 s, Hit 0.3 s, Fall 0.7 s |

Model-making cost (one Opus subagent each): town 209,002 tokens and
16 minutes; Stoker 270,526 and 21; Wolf 147,466 and 7.

## Where the town's pieces stand

Every piece is on the board's last two columns, beside the cottage and on
the road's verges, on cells where nothing can be built
(`src/game/look3d/town.test.ts` checks it on all three boards). The first
placing put them among the houses past the board's east edge; the portrait
camera shows almost nothing there, so they were moved onto the board.

## Weak points

- **The result panel covers the town in landscape.** When the game is won
  or lost the result panel is drawn over the east end of the board at
  1280 x 800 and 844 x 390, so the King's banner going up and the cheering
  are hidden there; they show in portrait. The panel belongs to the
  interface track.
- In portrait the camera looks almost straight down. The flags lean back
  from upright so their faces show, but the flag at half height is hard to
  tell from the flag at the top; the damage, the smoke and the empty street
  carry the battered state there.
- From above a villager is mostly a straw hat; the raised arms of the cheer
  are two pale shapes beside it.
- The crews stand a little outside their tower's cell (figures are drawn at
  1.4), so a stoker or a gunner can stand on the road beside a tower built
  against it.
- The stoker's ladle reaches the pot's near rim, not into it.
- The white Wolf's cream chest and muzzle do not separate from its coat; the
  scarlet rag, the dark ears and the dark tail mark its ends.
- The villager's Cower clip is not used.

## Not verified

- iPhone frame time and look: Kyle's reading.
- Safari and Firefox.
- The town was pictured on the Meadow only; its places are checked by test
  on Riverbend and Switchback but not pictured there.
