# Milestone 63, the cast: gun crews, the Guards, the Barricade and every enemy

Branch `m61b-towers`. Taken on 2026-12-06 on this Mac (Apple M4), production
build, headless Chromium on the GPU (ANGLE on Metal), with camera B (the
landscape camera). Reproduce after `npm run build`:

    PW_PORT=4173 node --experimental-strip-types --disable-warning=ExperimentalWarning scripts/art/m63CastReview.ts

The Musketeer has its own page: `docs/review/m63-musketeer/README.md`. The
town, the coin sacks, the pot crews and the recoloured Wolf have theirs:
`docs/review/m63-town/README.md`.

## What is new

- **Gun crews.** A gunner (brass helmet, crimson coat, cream apron, a
  linstock) stands by the Cannon and by the Mortar and turns with the gun. He
  leans in so the match touches as the shot leaves, flinches from the blast,
  and is at ease again within half a second.
- **The Guards.** Four soldiers (steel helmet with a scarlet crest, blue
  surcoat, round shield, spear) stand where the sim puts them, thrust at the
  enemy they hold, fall when beaten and stand down when their 12 seconds are
  up. Their health bars are drawn over them as before.
- **The Barricade.** A spiked timber barrier across the road. It shudders
  when struck and lies wrecked for a moment after it breaks.
- **Every enemy.** The Wolf, the Troll, the Shieldbearer, the Harpy,
  Assessor Grumblefoot and King Grumblemaw join the Goblin, each with its own
  walk, flinch and fall, the hit flash and the tar and burn tints. The Harpy
  flies above the road with its patch on the ground beneath, and drops when
  it is brought down.
- **The Goblin remade** in the bolder style of the rest: a bigger head and
  ears, a plum jerkin, a loot sack on its shoulder and a cleaver.
- **A review scenario with every enemy:** `?look=3d&enemies=all` (six towers,
  five specials, 6,000 gold, four waves). Every wave sends the Goblin, the
  Wolf, the Shieldbearer, the Harpy and the Troll; the third adds
  Grumblefoot and the fourth Grumblemaw.

## On your iPhone

The preview on port 4180 serves this build once it is restarted. Same Wi-Fi:

    http://192.168.1.178:4180/?look=3d&enemies=all
    http://192.168.1.178:4180/?look=3d&enemies=all&sky=night
    http://192.168.1.178:4180/?look=3d&enemies=all&board=switchback

Build a Cannon and a Mortar by the road, start the wave, and use the Guards
or the Barricade from the Special button (one use each wave). A boss that
gets through costs 5 or 10 of the 20 lives, so build well before wave 3.

## What to look at

| File | What it shows |
| --- | --- |
| `play-day-<size>.jpg`, `play-night-<size>.jpg` | The whole screen at 1280 x 800, 844 x 390 and 390 x 844: one of each tower, the Guards on the road, enemies coming. |
| `close-day-<size>-cannon-mortar-guards-barricade.png`, `close-night-...` | Four close views at the device's own pixels: the Cannon and its gunner, the Mortar and its gunner, the Guards, the Barricade. |
| `enemies-day-<size>.png`, `enemies-night-<size>.png` | Seven close views at the device's own pixels: Goblin, Wolf, Shieldbearer, Harpy, Troll, Grumblefoot, Grumblemaw. |
| `guns-and-guards-real-time.mp4` | Four seconds: the guns firing (left), the Guards fighting (right). |
| `guns-and-guards-quarter-speed.mp4` | The same at quarter speed. |

## The models

| Model | Script | Triangles | Joints | File | Clips |
| --- | --- | --- | --- | --- | --- |
| Gunner | `scripts/art/m63_crew.py` | 2,816 | 19 | 194,876 bytes | Idle, Fire 30, Cheer 40 (not yet used) |
| Guard, Barricade, its wreck | `scripts/art/m63_guard.py` | 3,260 + 372 + 352 | 20 | 314,196 bytes | Idle, Strike 14, Fall 28, Leave 36 |
| Goblin (remade) | `scripts/art/m63_goblin.py` | 2,296 | 20 | 151,004 bytes | Walk 1.0 s, Hit 0.3 s, Fall 0.8 s |
| Wolf (recoloured, see the town page) | `scripts/art/m63_wolf.py` | 1,860 | 20 | 129,720 bytes | Walk 0.5 s, Hit 0.3 s, Fall 0.7 s |
| Shieldbearer | `scripts/art/m63_shieldbearer.py` | 1,798 | 19 | 133,240 bytes | Walk 1.1 s, Hit 0.3 s, Fall 0.9 s |
| Harpy | `scripts/art/m63_harpy.py` | 1,866 | 18 | 130,568 bytes | Fly 0.6 s, Hit 0.3 s, Fall 1.0 s |
| Troll | `scripts/art/m63_troll.py` | 2,558 | 19 | 164,756 bytes | Walk 1.4 s, Hit 0.3 s, Fall 1.2 s |
| Grumblefoot | `scripts/art/m63_grumblefoot.py` | 3,120 | 19 | 202,768 bytes | Walk 1.6 s, Hit 0.3 s, Fall 1.8 s |
| Grumblemaw | `scripts/art/m63_grumblemaw.py` | 3,659 | 20 | 220,216 bytes | Walk 2.0 s, Hit 0.3 s, Fall 1.8 s |

Each builds to the same file twice over. The 3D look is 5,411,034 bytes
(5.16 MB) of the 10 MB cap, with the town's and the stoker's models; the
scope's aim for this milestone was 5 MB. A visit fetches a model only when its level can show it: the
crew with a Cannon or a Mortar, the Guard's file with the Guards or the
Barricade, an enemy's with a wave that sends it.

Model-making cost (one Opus subagent each): Musketeer 192,973 tokens and
13 minutes; Gunner 300,231 and 30; Guard and Barricade 199,772 and 14; Wolf
and Troll together 241,567 and 19; Shieldbearer and Harpy together 232,181
and 22; the two bosses together 283,289 and 25; the Goblin 213,981 and 12.

## Contrast (mean Delta E against the ground behind; the floor is 18)

| Figure | Day, grass | Day, road | Night, grass | Night, road |
| --- | --- | --- | --- | --- |
| Cannon with its gunner | 41.0 | 40.3 | 27.3 | 25.4 |
| Mortar with its gunner | 43.2 | 41.8 | 30.3 | 27.2 |
| Guard | | 47.2 | | 33.1 |
| Barricade | | 30.0 | | 19.9 |
| Goblin (remade) | 46.3 | 48.9 | 32.1 | 32.5 |
| Wolf (recoloured) | 36.5 | 36.7 | 29.7 | 25.7 |
| Tar Pit with its stoker | 42.3 | 41.8 | 28.0 | 26.4 |
| Fire Pot with its stoker | 43.4 | 45.3 | 28.8 | 26.8 |
| Shieldbearer | 46.2 | 47.8 | 30.2 | 30.7 |
| Harpy | 54.8 | 59.0 | 39.0 | 42.3 |
| Troll | 48.6 | 48.5 | 31.9 | 31.3 |
| Grumblefoot | 55.8 | 52.4 | 36.8 | 33.2 |
| Grumblemaw | 57.6 | 55.5 | 40.5 | 37.9 |

The old dark Wolf measured higher (48.4, 53.1, 31.8, 31.9) and was harder
to see: the measure is a mean over the whole figure, and the white coat is
nearer the road's lightness while standing out to the eye by its edges and
its scarlet rag.

The Guards and the Barricade stand only on the road, so they are measured
there. `e2e/look3d-contrast.spec.ts` holds every row.

## Sizes

- The Guards are figures and are drawn at 1.4, like the towers' figures.
  Four of them fill the road where they stand and overlap each other; the
  sim's places for them (10 px each side of the road's middle, 12 px apart
  along it) are unchanged.
- The Barricade spans the road at the road's own size and is drawn 1.4 times
  as tall and deep, so it does not look like a toy beside the figures.
- Every enemy is drawn at the Goblin's scale; the models are made to size
  beside it (Goblin 1 unit tall, Wolf 0.93 at the ears, Harpy 0.90,
  Shieldbearer 1.29, Troll 1.65, Grumblefoot 2.30, Grumblemaw 2.91).
- The Harpy flies 34 px above the road.

## A fault found and fixed

With a gunner the view looks 10 ticks further ahead (he leans in before the
shot leaves). That is further than a Tar Pit's firing interval, and a
machine kept only one coming shot, so the second foreseen shot replaced the
first and the first left late. A machine now keeps its coming shots in
order. `e2e/look3d-towers.spec.ts` (every machine shot foreseen, none late)
failed in the full run at `b8b33b5` and passes now.

## Weak points

- The Barricade is the weakest figure for contrast: 19.9 on the road at
  night against a floor of 18. It is brown wood on a tan road.
- From the game camera the gunner's firing pose can look like a bow toward
  the camera; from the side the reach to the breech is clear. It depends on
  where the gun points.
- The gunner's match is a bright orange point, with no glow of its own.
- A guard's thrust moves his spear tip about 20 px; at phone size it is a
  small motion.
- The Troll's eyes are hidden under its brow from the game camera, and its
  2D colour is red; the 3D Troll is teal, chosen against the grass and road.
- Grumblefoot has a powdered wig, horns and a ledger, as his 2D pictures
  have; his plum coat goes very dark on night grass, where the wig, the
  orange feet and the ledger carry his outline.
- Grumblemaw's hide is a deeper violet than the 2D grey-violet, which sat at
  the road's brightness. From above, the domed head hides most of the open
  mouth: a red band and a ring of teeth show.
- Grumblemaw's arms are a little wider than the road.
- The Goblin's sack stays on its back when it falls, and its scarf is mostly
  hidden by its head from the game camera.
- Enemies held at the Barricade stand in their walking lanes, not arranged
  in ranks as the flat looks arrange them.

## Not done yet

- The living-map details of part c other than the town (the flat looks'
  small moving scenery).

## Not verified

- iPhone frame time and look: Kyle's reading.
- Safari and Firefox.
- Contrast on Riverbend and Switchback (measured on the Meadow only).
