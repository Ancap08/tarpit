# Milestone 63, the cast: the three Specials, and the Keg fault

Branch `m61b-towers`, with `m63-world` merged in. Taken on 2026-12-07 on
this Mac (Apple M4), production build, headless Chromium on the GPU (ANGLE
on Metal), camera B. Reproduce after `npm run build`:

    PW_PORT=4173 node --experimental-strip-types --disable-warning=ExperimentalWarning scripts/art/m63SpecialsReview.ts
    PW_PORT=4173 node --experimental-strip-types --disable-warning=ExperimentalWarning scripts/art/m63SpecialsFrames.ts

(`--light` makes the strips on the light setting; `--only keg` one special.)

## The fault: the Keg blanked the board

**What was seen.** On an iPhone on its side
(`?look=3d&ui=new&towers=all&layout=a`) the Powder Keg turned the whole
board black or green for a moment, then showed a circle and no blast.

**Cause.** Not the bloom and not a flash. The flat looks shake the map for
the Keg by giving the Phaser camera a smaller box and an opaque background,
so that a shaken edge shows ground and not the page. In the 3D look the
Phaser canvas is see-through and the 3D board is under it. For the 0.22 s
of the shake that background covered the board: dark teal with the new
interface, grass green with the old. The blast played underneath, unseen.
A boss arriving (0.4 s) or going down (0.6 s) did the same.

**Reproduced** in Chromium and in WebKit at 844 x 390, 3x, with and without
`ui=new`, with the grade on and off: the cause is in the Phaser layer, so
the setting and the grade make no difference.

**Why no test saw it.** Test mode has no play effects, and every 3D test
ran in test mode.

**Fix.** The map shake is off when the 3D board is under the canvas
(`src/game/fx/effects.ts`, one argument from `GameScene.ts`). The 3D
camera already jolts for the Keg; it now jolts for a boss arriving or going
down too. Neither happens under the reduce-motion setting.

**Test.** `e2e/look3d-specials.spec.ts`, "in play the Keg leaves the 3D
board showing", runs the game in play (not test mode) with both interfaces
and holds that the Phaser camera stays see-through and whole for 0.4 s
after the Keg. With the fix taken out, both fail.

**For the iPhone.** The preview on port 4180 serves this build once it is
restarted. Same Wi-Fi:

    http://192.168.1.178:4180/?look=3d&ui=new&towers=all&layout=a
    http://192.168.1.178:4180/?look=3d&ui=new&towers=all&layout=a&sky=night

Start the wave, then use the Keg from the Special button.

## What is new

Looks only: the sim is not touched. The point and the radius come from the
sim's event, the time from the zone's own count (11 seconds for the Fire
Arrows and the Tar Barrel). The sim acts the moment a special is used, so
the arrows and the barrel arrive during the first second of an effect that
is already at work.

- **Powder Keg.** A white flash and light thrown on the ground (a sixth of
  a second, no larger than the blast), a fireball that rises and reddens, a
  darker second swell, a smoke column for two seconds, sparks, earth thrown
  along the ground, 28 flung pieces that land inside the radius and lie for
  two seconds, a ring along the ground that runs out to the true radius in
  a quarter of a second, and a scorch that fades over seven seconds. The
  camera jolts (not under reduce-motion).
- **Fire Arrows.** See "The Fire Arrows as a showpiece" below: archers on
  the town side, a volley of 60 (and 60 more that only fly), one great flame, then the burning
  ground. Each arrow strikes with a flash and sparks, stays stuck in the
  ground and leaves a flame. The ground chars and glows, embers and smoke
  rise, and a thin ring marks the true edge. All of it lasts the zone's
  time and goes down over its last second.
- **Tar Barrel.** A barrel is thrown in from the near side (0.27 s), bursts
  in a splash with a ring to the true edge, and the pool spreads to the
  full radius in 0.6 s. The pool has an uneven edge (never past the
  radius), a wet rim and a moving shine. Enemies on the ground inside it
  have tar to the shins and strings of it pulled up as they walk; bubbles
  rise. Over its last 2.5 s it loses its shine and turns matt brown, and
  over its last second it fades.

## What to look at

| File | What it shows |
| --- | --- |
| `keg-<sky>-<size>.jpg` | Six moments: 2, 7, 14, 30, 70 and 200 ticks after the Keg (60 ticks are a second). |
| `fireArrows-<sky>-<size>.jpg` | 12, 32, 60, 120, 400 and 635 ticks: the volley, the great flame, the burning ground, the end. |
| `tarBarrel-<sky>-<size>.jpg` | 9, 19, 50, 62, 80, 120, 240 and 620 ticks: the throw, the splash, the pool, the sack of feathers bursting, the feathers coming down and on those wading, the pool drying. |
| `play-<special>-<sky>-<size>.jpg` | The whole screen at the third moment. |
| `<special>-day-844x390-light.jpg` | The same on the light setting. |
| `frames.json` | The frame times below. |

Sizes are 1280 x 800 and 844 x 390, by day and at night.

## Frame cost

40 Goblins kept on the road, six Longbows shooting, 844 x 390 at 3x, this
Mac's GPU with the 60 Hz limit off. Five seconds without a special, then
five with all five among the enemies (the Fire Arrows, the Tar Barrel, the
Guards, the Barricade, and a Keg every 1.5 s). The target is 16.7 ms.
Measured after the third batch (`frames.json`).

| Setting | Median before | Median with all five | 95th with all five | Worst frame |
| --- | --- | --- | --- | --- |
| Full, bloom and grade | 7.8 ms | 7.6 ms | 13.3 ms | 26.9 ms |
| Full, no grade | 4.4 ms | 5.0 ms | 6.7 ms | 15.0 ms |
| Light | 3.3 ms | 3.7 ms | 4.9 ms | 15.1 ms |
| Full, bloom and grade, night | 7.3 ms | 7.5 ms | 12.2 ms | 26.4 ms |

The medians are the same with and without the Specials. The worst frames
on the full setting (26.9 ms at 3.6 s, 26.4 ms at 4.5 s) fall on later
Kegs, as before ("The first-use frame" below); the light setting's worst
is its first frame. At most there were 527 loose puffs, 60 arrows (and 60
more that only fly), 60 flames and 84 flung pieces. Each kind of piece is
one instanced mesh (one draw); the marks on the ground come from a pool of
40.

On the light setting: half the loose puffs, 24 arrows and flames and 12
more in the air, 12 flung pieces, fewer embers, 27 feathers that do not
shed, no shine on the tar and no strands.

**The whole cast** (`cast-frames.json`, `scripts/art/m63CastFrames.ts`):
the every-enemy scenario on the Meadow at 844 x 390 at 3x, all six towers
upgraded with the four machines and their crews, and the Guards on the
road. The fourth wave's groups are brought on close together. Without the
Specials, 27 enemies were on the board as measuring began: Goblins,
Wolves, Shieldbearers, Harpies, Trolls and King Grumblemaw. With the
Specials (the Fire Arrows, the Tar Barrel, the Barricade and a Keg every
1.5 s, with the Guards), 10 enemies: no Wolves were left. Measuring
starts two frames after the rig's own setup. One run each, before and
after the two load-time warm-ups below (before: a build with both turned
off, measured back to back with the after build):

| Setting | Specials | Median | 95th | Worst before (at) | Worst after | Shaders made in play, before / after |
| --- | --- | --- | --- | --- | --- | --- |
| Full, bloom and grade | none | 5.3 ms | 9.0 ms | 110.4 ms (0.8 s) | 12.2 ms | 1 / 0 |
| Light | none | 2.1 ms | 4.0 ms | 37.1 ms (0.7 s) | 5.7 ms | 1 / 0 |
| Full, bloom and grade | all five | 5.2 ms | 10.3 ms | 147.8 ms (4.6 s) | 16.3 ms | 2 / 0 |
| Light | all five | 2.3 ms | 4.1 ms | 53.6 ms (4.4 s) | 6.8 ms | 2 / 0 |

Median and 95th are the after build's. What this record does not cover:
Grumblefoot (he comes only in the third wave), and how long the Guards
hold. In the rows without the Specials, Grumblemaw and the Trolls had
struck down all four Guards by the end of measuring.

**Two shaders that were made in play, now made at load.**

- `ArrowMat`, the material of a Longbow arrow stuck in an enemy, was made
  when the first arrow stuck: once per game, in every row. The view now
  makes one stuck arrow of each kind at load and draws it for three frames
  too small to see (`warmStuck` in `src/game/look3d/view.ts`), again after
  a change of setting.
- The Barricade's cracks (a plain dark material, its own program because
  of the fog) were made when the Barricade first cracked: 4.4 to 4.6 s in
  with the Specials. `src/game/look3d/blockers.ts` now warms a copy of the
  barricade with both sets of cracks, the wreck and one splinter the same
  way.

`e2e/look3d-specials.spec.ts` ("the whole cast and all five Specials make
no new shader in play") plays the every-enemy wave with all six towers
upgraded, sticks arrows, cracks the Barricade twice and uses all five
Specials, and holds the renderer's program count unchanged. It fails
against a build with the two warm-ups off (48 programs against 50).

No model or picture was added. `npm run check:size`: the 3D look is
5,479,664 bytes (5.23 MB) of the 10 MB cap; the rest of `dist/` is
17.07 MB of 20 MB.

## The Guards stand on the road

**What was wrong.** The sim puts a squad on the road's centre line, 12 px
apart (`src/sim/blockers.ts`). The 3D look drew the men 10 px to either
side of it, as the flat looks do. A guard's footprint is 13.4 px in radius
at the figures' size, and the road is 20 px to a side, so both files stood
with a foot on the grass.

**Now.** The four stand as a staggered file down the crown of the road:
4 px left and right of the middle in turn (6 px, and further apart, since
the fourth batch below), each facing up the road at his
own point (`src/game/look3d/guardFile.ts`). The whole footprint is inside
the road on all three boards, bends included. The health bars and the aim
marks use the same places, so each bar is over its man. The sim and the
flat looks are unchanged.

**Tests.** `src/game/look3d/blockers.test.ts` places a squad at every 6 px
of every road on all three boards and holds every footprint inside the
road. `e2e/look3d-blockers.spec.ts` places a squad at a bend on each board
and holds the drawn men on the road and each bar within 0.75 px of its man.

**Pictures.** `guards-on-the-road-<board>.jpg`, by day, the squad placed at
the road's second corner. Reproduce:

    PW_PORT=4173 node --experimental-strip-types --disable-warning=ExperimentalWarning scripts/art/m63GuardsReview.ts

**Weak point** (eased in the fourth batch below). The four men overlap: the sim's 12 px between them is a
quarter of a figure's drawn size, and in single file they hide one another
from the game camera. Their four bars stack above them. Spreading them
further would stand them away from where the sim holds the enemy.

## The Fire Arrows as a showpiece

Looks only: the sim still burns from the tap, for its own time, over its
own radius. The numbers are in `src/game/look3d/volley.ts`.

- **While it is aimed.** Sixteen archers (twelve on the light setting)
  stand on the town side, either side of the road's end, and raise flaming
  arrows over 0.4 s. A low horn sounds. On the full setting the sky, the
  sun and the fog go a quarter dimmer. Aiming does not stop the game, so
  the wind-up costs no game time. A cancelled aim lowers the arrows and
  brings the sky back.
- **On the tap.** "LOOSE!" shows over the archers for half a second and 60
  arrows (24 on the light setting) leave their bows over 0.1 s. Each is in
  the air a third of a second, so all are down 0.43 s after the tap.
- **As they land.** The 3D camera dips as it does for the Keg, and in play
  the game's clock runs slow for 0.3 s (down to 0.35 of its speed and back,
  eased). The clock still gives the sim whole ticks, so the slow moment
  changes when ticks run and nothing they do; the speed (1x, 2x) multiplies
  whole steps as before. Neither happens under reduce-motion or on the
  light setting.
- **Half a second to two and a half.** Enemies in the circle turn about and
  hop (drawn on their sim places; not under reduce-motion). One great
  flame stands in the middle of the circle for 1.5 s, then settles into
  the ordinary flames (see "The third batch"; it spelt FIRE at first,
  which could not be read on a phone). The sky is back by 1.5 s.
- **No more than it does.** One volley, inside nine tenths of the true
  radius; the thin ring marks the true edge for the zone's whole time.

**Tests.** `src/game/look3d/volley.test.ts`: the numbers above, the
archers on all three boards, the great flame and the shadow, the clock at 1x
and 2x through a slow moment, and the sim reaching the same state whether
or not the clock ran slow. `e2e/look3d-specials.spec.ts`: the volley, the
wind-up and cancel in test mode and in play, and reduce-motion.

**Pictures.** `fireArrows-windup-<sky>-<size>.jpg` (0, 6, 12, 18, 24 and
40 ticks after the special is chosen, then 8, 16 and 30 after the aim is
cancelled), `fireArrows-volley-<sky>-<size>.jpg` (twelve moments from the
tap to the zone's end) and `fireArrows-close-<sky>-<size>.jpg` (six of
them at the screen's own pixels). Reproduce:

    PW_PORT=4173 node --experimental-strip-types --disable-warning=ExperimentalWarning scripts/art/m63VolleyReview.ts

**Weak points.**

- The dimmed sky is a quarter, as asked; by day it is easy to miss.
- The archers stand at the board's east edge; on the Meadow some of the
  line is behind the town's buildings or under the interface's bar.
- The slow moment, the camera dip and the panic were checked by test, not
  watched on a phone.

## The second batch: Keg, Tar Barrel, Barricade, Guards, aiming

Looks only, as before. Nothing makes a material or a light in play.

- **Powder Keg.** Every pooled mark, zone piece and cue is made at load
  and drawn for three frames too small to see, so shaders compile and
  pictures upload then (and again after a change of setting). On the full
  setting the fireball, the smoke and the dust are soft-edged quads with
  the soft spot the marks already use; the light setting keeps the solid
  shapes. Enemies within 1.8 radii are lit for 14 ticks by a warm tint.
- **Tar Barrel.** The barrel is thrown from the town's side. Tar stays on
  an enemy's feet for the sim's linger after the pool (60 ticks, longer
  with Sticky Tar), going over its last 24. The tufts in the pool lie flat
  from the barrel's landing until the pool is gone.
- **Barricade.** It drops in over 8 ticks, lands with a squash and two
  puffs of dust, shows one set of cracks from two thirds of its health and
  a second from one third, and leaves 18 splinters on the road for eight
  seconds when it breaks.
- **Guards.** They march 64 px up the road to their places in 20 ticks
  (the sim holds the road from the first tick). Standing down, they hold
  the salute (spear upright, shield presented) for 24 ticks. **The guard's
  model has no Cheer clip** (its clips are Fall, Idle, Leave and Strike):
  the salute is the middle of its Leave clip, held, and the march is its
  legs swung in code over the Idle clip.
- **Aiming in 3D.** The area specials show their true radius, as before.
  The Guards show their four places, the Barricade a bar across the road
  where it snaps to, and a refused point a red mark with the reason from
  the sim's placement (`guardsPlacement`, `barricadePlacement`).
- **Sounds.** Choosing a Special plays the choice's chime (the Fire Arrows
  the horn); each already lands with its own sound. One recipe is new, the
  horn, made with the same synthesizer as the rest.
- None of the drop, the march or the salute happens under reduce-motion.

**The first-use frame.** In the first 0.3 s after the first cast, the
slowest frame with bloom and grade was 38.6 ms before the warm-up (40.0 ms
at night). With the warm-up and three Specials (a0010bf) it was 11.0 to
15.5 ms in three runs (13.4 to 16.4 at night). Measured again after the
third batch with all five Specials, in one run (`frames.json`): 24.9 ms by
day, 17.2 ms at night, 9.5 ms with no grade and 15.1 ms on light. So the
first 0.3 s is not under 16.7 ms on the full setting. This run made no new
shader, so the cause is not a shader compiled in play; it is not traced.
(The whole-cast worst frames of 37 to 146 ms reported before this fix were
the rig's own setup frame and the two shaders above; see "The whole
cast".)
The worst frame of a run (26 to 27 ms on full) falls on a later Keg, 3.6
or 4.5 s in, when the measuring rig kills many enemies on one tick.

**Tests.** `specials.test.ts` (blast light, tar on feet, tufts in the
pool, the throw), `blockers.test.ts` (drop, beat, cracks, splinters,
march, salute), `e2e/look3d-specials.spec.ts` ("every Special's shader is
ready before play": using all three adds no shader program; "the whole
cast and all five Specials make no new shader in play") and
`e2e/look3d-blockers.spec.ts` (drop, cracks, splinters, march, the aim
previews and the refusal reason).

**Pictures.** `barricade-drop-`, `barricade-cracks-`, `guards-march-`,
`guards-salute-` and `aim-on-the-road-<sky>-<size>.jpg`. Reproduce:

    PW_PORT=4173 node --experimental-strip-types --disable-warning=ExperimentalWarning scripts/art/m63BlockersReview.ts

## The third batch: after Kyle played it on his phone

Looks only, as before: nothing in `src/sim` changed.

- **Fire Arrows, a denser wall.** 60 more arrows fly with the 60 that
  leave a flame (12 more on the light setting) and stand where they
  struck. A soft shadow crosses the board under the volley, from the town
  side to the point hit, and is gone as the arrows land.
- **The archers are easier to see.** They are drawn larger, the flaming
  tips are three times the size with a pale heart, and a red banner goes
  up either side of the road's end while they stand. When they stand down
  is as it was.
- **The word FIRE is gone.** In its place one great flame of three
  tongues, about as tall as the circle is wide, stands in the middle for
  1.5 s while a ring flares out to the true edge; then it settles into
  the ordinary flames.
- **Tar and feather** (Kyle's idea). Half a second after the cast, when
  the pool is out, a sack thrown from the town side bursts over it at
  about one second. 72 feathers (27 on the light setting) drift down for
  one to two seconds; two in three sink into the tar, the rest lie on the
  pool's edge until it dries. An enemy that wades the tar after the burst
  wears five white feathers (three on light) for as long as the sim keeps
  it tarred, and sheds one now and then (not on light). The name, the
  rules and the timings of the Tar Barrel are the sim's and unchanged.
- **Health bars over a crowd.** In the 3D look, bars that would lie over
  one another are thinned: the most hurt keeps its bar, and a bar that
  would cover one already kept is left out (`src/game/draw/barThin.ts`).
  Ten bars in a staircase become a row of three or four.
- **The hit label** sits half as far above the blast as before: beside
  the circle's far edge, not over the trees.
- **Damage numbers over a crowd.** In the 3D look, of numbers raised
  within 30 px of one another in the same quarter second one is shown
  (`HitGate` in `src/game/draw/barThin.ts`, called from the scene). The
  interface's own file that draws them (`src/game/ui/hitNumbers.ts`) is
  untouched; merging the hidden numbers into a total would be a change
  there.

**Tests.** `volley.test.ts` (the great flame, the shadow),
`feathers.test.ts` (the sack, the drift, the edge and the sinking),
`src/game/draw/barThin.test.ts`, and `e2e/look3d-specials.spec.ts` (the
wall, the shadow, the banners, the sack, feathers in the air and on those
wading; the shader check now covers the sack and the feathers).

**After the sonnet verifier's review of 842f73a.**
`e2e/look3d-parity.spec.ts` adds a run on the Meadow with every enemy kind
(Goblin, Wolf, Shieldbearer, Harpy, Troll, Grumblefoot, Grumblemaw)
against all six towers, and all five Specials used as charges come. Classic
and 3D reach the same sim event record (25,019 ticks). The result label's
place in each look is tested in `src/game/draw/specials.test.ts`.
`Specials.destroy()` now gives back every geometry and material it made,
the barrel and sack included. `release()` gives back the materials copied
for a figure (`dispose.test.ts`). `size.test.ts` checks every enemy kind.

## The fourth batch: the Barricade and the Guards on the phone

Kyle played it on his iPhone: the Barricade was "a little hard to see", and
the Guards "look good but need a little work". Looks only: nothing in
`src/sim` changed, and the sim's places, blows and health are as before.

**The Barricade.**

- **Bigger.** It stands 64 px tall (it was 36), half again a Goblin's 42,
  and 42 px deep along the road (it was 24): `BARRIER_RISE` in
  `src/game/look3d/tables.ts`. Its span across the road is unchanged at
  48 px: the road is 40 wide, and the span reaches 8 px into the build cell
  on either side, as before. Doubling the span too would cover a third of
  each neighbouring cell.
- **Parts from the road.** The timber is drawn 1.3 times lighter than the
  model's own, and a pale cap (`#f2d9a2`) runs along its top: from the
  game's camera that cap is the edge that sets it off from the brown road.
- **Cracks that read on a phone.** A set more at three quarters, a half and
  a quarter of its health (three sets; there were two), near-black and
  about twice as wide. They lie over the beam's two sides and across the
  cap, the parts of the open trestles solid enough to carry them (before,
  they floated on its bounding box). With each set the wood is drawn a
  step darker, and at the last it sags toward the town, so a hurt barrier
  shows from any side.
- **Chips when it is hit.** Five pale chips fly off its top with a blow
  (at most a burst every quarter second, since the sim strikes every
  tick), out and down to the road in 0.37 s. Split wood, the chips and the
  splinters left when it breaks, is now pale too.

**The Guards.**

- **Spaced a little.** Each man is 28 px from the next along the road (it
  was 15; 23 in the first try of this batch, which still read as a bunch in
  `in-play-day-844x390.jpg`) and 6 px either side of its middle (it was 4).
  The rearmost, who meets the enemy first, keeps the sim's own place, so the
  enemy is still held at him; the others stand 16 px a step further toward
  the town. The
  file now follows the road itself (`guardSpot` with the map), so it bends
  with it; every man's footprint is inside the road on all three boards.
- **One squad bar.** One bar over the squad, in one level row at one
  height, split into four segments, one per man, front man to rear. Each
  segment is 12 px of health with a 2 px gap; a man who falls leaves his
  segment empty, and the bar does not move. The choice: four bars of the
  enemies' width (30 px) with gaps make a strip of about 130 px, wider than the
  squad, over the road ahead of it; one bar about the width of the squad (56 px)
  reads as the squad's health and still shows who is down. Its height is
  above the highest of the four places.

**Tests.** `blockers.test.ts` (the quarters, the chips' flight, the size
against a Goblin and a build cell, every footprint on the road with the
file following it), `e2e/look3d-blockers.spec.ts` (three sets of cracks,
chips from blows, the squad bar's one level row above the men on all three
boards) and `e2e/look3d-specials.spec.ts` (the shader check covers the
third set of cracks).

**Pictures.** 844 x 390 and 1280 x 800, by day and at night, and the
Barricade's on the light setting too: `barricade-drop-`,
`barricade-cracks-` (struck to 70%, 45% and 20%, broken, the splinters),
`barricade-hit-` (chips from the first blows), `guards-march-` and
`guards-salute-<sky>-<size>.jpg`. The whole phone screen with both on the
road: `in-play-<sky>-844x390.jpg` (day, night, light; the Barricade at 45%
on a stretch that runs down the screen, so it is seen face on). Reproduce
as above.

## Weak points

- **Later Kegs still cost a frame.** See "The first-use frame" above.
- On a stretch that runs across the screen the Barricade is seen end on:
  its trestles and its cap show, its beam's cracks do not; the cap's
  cracks, the darker wood and the sag do.
- The enemies held at the Barricade stand in it, and a crowd hides the
  splinters.
- The Guards still touch at the shields from the game's camera, though
  each man now reads apart (28 px a step). More room would put the front
  man round the next bend on short straights; the rear man stays where the
  sim holds the enemy.
- The squad bar is over the men's places from the first tick, while they
  march to them; and the men stand a third of a second after the sim has let them go.
- The reason for a refusal is drawn in the 3D board; if the interface
  shows the same words, they show twice.
- The flames on the ground and the sparks are solid low-polygon shapes;
  on the light setting so are the fireball and the smoke.
- The scorch and the pool are flat marks on the ground. Grass tufts stand
  up through them, and a crowd standing on the road hides the scorch's
  far half.
- An enemy's strands of tar are drawn only inside the pool.

## Not verified

- **The iPhone.** The fault's cause was reproduced in Chromium and in
  Playwright's WebKit on this Mac, not on the phone. Kyle's reading, with
  the links above, is the proof there.
- iPhone frame time with the Specials.
- Riverbend and Switchback (pictured and measured on the Meadow only).
- Safari on a Mac and Firefox.
