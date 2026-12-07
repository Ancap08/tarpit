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
  the town side, a volley of 60, the word in flames, then the burning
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
| `fireArrows-<sky>-<size>.jpg` | 12, 32, 60, 120, 400 and 635 ticks: the volley, the word, the burning ground, the end. |
| `tarBarrel-<sky>-<size>.jpg` | 9, 19, 32, 70, 400 and 620 ticks: the throw, the splash, the pool, the pool drying. |
| `play-<special>-<sky>-<size>.jpg` | The whole screen at the third moment. |
| `<special>-day-844x390-light.jpg` | The same on the light setting. |
| `frames.json` | The frame times below. |

Sizes are 1280 x 800 and 844 x 390, by day and at night.

## Frame cost

40 Goblins kept on the road, six Longbows shooting, 844 x 390 at 3x, this
Mac's GPU with the 60 Hz limit off. Five seconds without a special, then
five with all three among the enemies (the Fire Arrows, the Tar Barrel and
a Keg every 1.5 s). The target is 16.7 ms.

| Setting | Median before | Median with all three | 95th with all three | Worst frame |
| --- | --- | --- | --- | --- |
| Full, bloom and grade | 7.9 ms | 7.7 ms | 11.9 ms | 39.9 ms |
| Full, no grade | 4.4 ms | 4.4 ms | 7.8 ms | 15.1 ms |
| Light | 3.2 ms | 3.1 ms | 5.1 ms | 13.2 ms |
| Full, bloom and grade, night | 7.2 ms | 7.5 ms | 12.1 ms | 27.9 ms |

The Specials cost nothing that can be measured: the medians are the same
with and without them. At most there were 353 loose puffs, 24 arrows, 24
flames and 84 flung pieces. Puffs, arrows, flames, flung pieces, tar on
feet and strands are six instanced meshes (one draw each); the marks on
the ground come from a pool of 40.

On the light setting: half the loose puffs, 14 arrows and flames, 12 flung
pieces, fewer embers, no shine on the tar and no strands.

No model or picture was added. The 3D look is 5,454,413 bytes (5.20 MB) of
the 10 MB cap; the rise from 5,411,034 is code, from this work and from the
world branch.

## The Guards stand on the road

**What was wrong.** The sim puts a squad on the road's centre line, 12 px
apart (`src/sim/blockers.ts`). The 3D look drew the men 10 px to either
side of it, as the flat looks do. A guard's footprint is 13.4 px in radius
at the figures' size, and the road is 20 px to a side, so both files stood
with a foot on the grass.

**Now.** The four stand as a staggered file down the crown of the road:
4 px left and right of the middle in turn, each facing up the road at his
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

**Weak point.** The four men overlap: the sim's 12 px between them is a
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
  hop (drawn on their sim places; not under reduce-motion). The flames
  stand as the word FIRE inside the true radius for 1.5 s, then go to their
  arrows and burn as before. The sky is back by 1.5 s.
- **No more than it does.** One volley, inside nine tenths of the true
  radius; the thin ring marks the true edge for the zone's whole time.

**Tests.** `src/game/look3d/volley.test.ts`: the numbers above, the
archers on all three boards, the word inside the radius, the clock at 1x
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

- **The word is hard to read on a phone.** The true radius is 90 px, so
  each letter is about 12 px wide at 844 x 390, and enemies on the road
  stand over its upper rows. It reads as rows of bright flames more than
  as a word.
- The dimmed sky is a quarter, as asked; by day it is easy to miss.
- The archers stand at the board's east edge; on the Meadow some of the
  line is behind the town's buildings or under the interface's bar.
- The slow moment, the camera dip and the panic were checked by test, not
  watched on a phone.

## Weak points

- **One slow frame.** The worst frame with bloom was 39.9 ms, once in five
  seconds. It was not traced; a first use of a new kind of mark compiles a
  shader, which is the likely cause. An iPhone may show it as a single
  hitch on the first Keg of a visit.
- **The hit label covers the middle of the blast.** The interface's
  "8 hit" label is drawn over the hit point for the first second. It
  belongs to the interface track.
- The fireball, the smoke and the flames are solid low-polygon shapes, as
  the rest of the look's effects are; there is no soft-edged smoke.
- The scorch and the pool are flat marks on the ground. Grass tufts stand
  up through them, and a crowd standing on the road hides the scorch's
  far half.
- The barrel always comes from the near side, wherever the special is
  used.
- An enemy's tar boots and strands are drawn only inside the pool; outside
  it a slowed enemy keeps the dark ring and tint it had before.
- The Barricade is unchanged.

## Not verified

- **The iPhone.** The fault's cause was reproduced in Chromium and in
  Playwright's WebKit on this Mac, not on the phone. Kyle's reading, with
  the links above, is the proof there.
- iPhone frame time with the Specials.
- Riverbend and Switchback (pictured and measured on the Meadow only).
- Safari on a Mac and Firefox.
