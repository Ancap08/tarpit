# Milestone 61 part b, step 2: the six towers without crews

Branch `m61b-towers`. Measured on 2026-12-06 on this Mac (Apple M4),
production build, headless Chromium on the GPU (ANGLE on Metal). Reproduce
after `npm run build`:

    PW_PORT=4173 node --experimental-strip-types --disable-warning=ExperimentalWarning scripts/art/m61bReview.ts

`M61B_ONLY=stills`, `close`, `strips`, `videos` or `frames` runs one part.

## What is built

- **The Tar Pit, complete.** A kettle on a hearth; a ladle arm that turns to
  the target and flings a glob; the tar bubbles.
- **The Cannon, Mortar and Fire Pot as machines.** Each turns to its target
  and fires on the sim's shot: the Cannon's carriage and barrel kick back,
  the Mortar's sled and tube kick down, the Fire Pot's scoop tips and its
  flames grow. Each has a named empty place (`…CrewSpot`) where a crew will
  stand. Nobody stands there yet.
- **The Musketeer is a stand only**: a timber platform with sandbags. Its
  shots leave from where the musket will be. The figure waits for Kyle's
  style pick, as do all crews.
- **Shots in flight**: ball, mortar shell (with a fuse, tumbling), tar glob,
  flame, and a small ball for the musket. Every one is foreseen and lands on
  the tick the sim fires (`e2e/look3d-towers.spec.ts` counts them).
- **For all six towers**: gold trim and a gold ring at level 2; a badge on a
  pole at level 3 (choice A a gold diamond flag, choice B two cyan lamps);
  the placement ghost, range ring and the Mortar's least-range ring; build,
  upgrade and sell pops; the Keg, Tar Barrel and Fire Arrows.

Try it: `http://192.168.1.178:4180/?look=3d&towers=all&perf=1` (the preview on
port 4180 serves this build). `towers=all` is a review scenario: all six
towers, 1500 gold, three levels, three specials, eight waves of Goblins.
Without it the Longbow scenario and the figure-study URLs are as before.

## What to look at

3D is on the left (or on top) in every pair.

| File | What it shows |
| --- | --- |
| `six-towers-1280x800.jpg`, `-390x844.jpg`, `-844x390.jpg` | One of each tower in wave 1, the same sim tick in both looks. |
| `level-2-1280x800.jpg`, `level-3-1280x800.jpg` | All six upgraded; at level 3 the choices alternate A, B along the trail. |
| `close-<tower>-levels.png` | Each tower close at levels 1, 2 and 3, 3D above Painted. |
| `firing-<tower>.jpg` | Each tower firing once: 24 pictures two sim ticks apart. The shot lands on the 20th. |
| `six-towers-<size>-real-time.mp4`, `-quarter-speed.mp4` | Five seconds of all six shooting, one picture a sim tick. |
| `ghost-mortar-1280x800.jpg`, `ghost-cannon-1280x800.jpg` | The placement ghost with its range; the Mortar's least range is the red ring. |
| `selected-1280x800.jpg` | A tower selected: its marker and range. |
| `selling-cannon.png` | A sale, every second tick. |
| `special-keg-1280x800.jpg`, `special-tar-barrel-…`, `special-fire-arrows-…` | Each special 6 or 90 ticks after it is used. |
| `measurements.json` | Raw frame and byte numbers. |

## The states of Painted, ticked off

Listed from `src/game/draw`, `src/game/fx` and `src/game/skin` (a read-only
survey by a subagent, then checked against the code). "Yes" means the 3D look
shows it; the test that proves it is named where there is one.

### Towers

| State in Painted | 3D | Note |
| --- | --- | --- |
| Tower at rest, six kinds | Yes | Musketeer: stand only. `look3d-towers`: "every tower is offered, placed and drawn". |
| Turns to its target (16 bearings in Painted) | Yes | Any angle, at most 0.3 rad a tick. |
| Recoil on firing (Musketeer 3, Cannon 4, Longbow 2, Mortar 4 px) | Yes, except Musketeer | Cannon and Mortar parts kick; the Longbow has its clips. The Musketeer has no figure to recoil. |
| Tar Pit and Fire Pot do not recoil | Changed | They move instead: the ladle flings, the scoop tips. |
| Muzzle flash and smoke (Musketeer, Cannon, Mortar) | Yes | |
| Level 2: gold ring | Yes | Plus gold trim on the model (not on the Musketeer's stand or the archer). |
| Level 3: badge, A diamond, B two dots | Yes | A badge on a pole beside the tower. |
| No art of its own for any choice | Same | A choice shows through its numbers: bigger blasts, longer rings, faster fire. |
| Longbow Quick Draw (fires every 13 ticks; the clips are 24) | Yes | The archer's cycle is played faster, to 13 ticks (`reach.test.ts`). |
| Unlocked tower (built this phase): dashed square | No | Not drawn in 3D. |
| A tower being dragged: drawn faint | Not checked | |
| Classic name labels under towers | Same | Hidden in Painted and in 3D. |

### Shots and impacts

| State in Painted | 3D | Note |
| --- | --- | --- |
| Musket ball, straight, with a trail | Yes | 6 ticks (Painted 110 ms). |
| Arrow | Yes | From part a. |
| Cannon ball on an arc, smoke trail, ground shadow | Yes | 16 ticks (260 ms). |
| Mortar shell on a high arc, fuse spark, shadow | Yes | 34 ticks, against 320 ms in Painted: slower, so the high arc reads from the 3D camera. |
| Tar glob on an arc, with drips | Yes | 14 ticks (240 ms). |
| Fire Pot gout | Yes | 9 ticks (150 ms). |
| Cannon and Mortar blast: flash, then a ring out to the sim's splash radius | Yes | Radius from `shot.splashRadius`, so Heavy Shot and Wide Burst show. |
| Dust, sparks, smoke on landing | Yes | |
| Tar splat, fire burst | Yes | |
| Shot lands when the sim hits | Better | Painted lands 110 to 320 ms after the hit; 3D lands on the tick. |
| Enemy flashes white and is knocked 2 px | Partly | The Goblin plays its flinch clip (part a). No white flash. |
| Death: shrink, puff | Yes | The Goblin falls and sinks (part a). |
| Gold "+N" label on a kill | Same | Phaser draws it over the 3D view. |

### On the ground and on enemies

| State in Painted | 3D | Note |
| --- | --- | --- |
| Tar Barrel puddle, 660 ticks, fading over the last 60 | Yes | Read from `state.zones`. |
| Fire Arrows patch with flickering flames, same life | Yes | |
| Keg scorch, 2 seconds | Yes | |
| Tar ring under a tarred enemy | Yes | |
| Burn ring under a burning enemy (wider when also tarred) | Yes | |
| Flame particles on a burning enemy | Yes | |
| Tar tint (brown) and burn tint (pulsing orange) on the sprite | No | The Goblin's colours do not change. |
| Tarred enemies walk slower | Same | It is the sim. |
| Feathered: a fan of five quills | Yes | |
| Feathered: plumage on the enemy from then on | No | Loose quills are shed while it runs, as in Painted, but the Goblin wears none. |
| Feathered: walks backwards, flinch tilt | Partly | It moves backwards (the sim); the figure does not turn or tilt. |

### Previews and selection

| State in Painted | 3D | Note |
| --- | --- | --- |
| Placement cell green or red | Yes | Part a. |
| Ghost tower on a buildable cell | Yes | The machine itself, faint. In Painted the ghost is not aimed; in 3D it is not either. |
| Range ring with boons and high ground | Yes | The same numbers (`towerStatsAt`). |
| Mortar least range, dashed red | Yes | A solid thin red ring, not dashed. |
| Selected tower's ring and range | Yes | |
| Splash radius is never previewed | Same | |
| Finger line, snap ring, magnifier on touch | Not checked | Phaser draws them; not looked at over the 3D view. |

### Building, upgrading, selling, specials

| State in Painted | 3D | Note |
| --- | --- | --- |
| Build: pop from half size, dust | Yes | 17 ticks. |
| Upgrade: pop, dust, gold sparks | Yes | 19 ticks. |
| Sell: swell, then shrink to nothing, dust | Yes | 14 ticks; `look3d-towers`: "a sold machine shrinks away". |
| Move: the tower keeps its aim | Not checked | |
| Aim circle and cross for a special | Yes | |
| Keg: flash, ring, scorch | Yes | No camera shake. |
| Tar Barrel: splash ring, then the puddle | Yes | |
| Fire Arrows: arrows fall, then the patch | Yes | |
| "N hit" / "Missed" label | Same | Phaser draws it over the 3D view. |
| **Barricade** (wall, hits, crash) | **No** | Needs a model. Not offered in the `towers=all` scenario. |
| **Guards** (four figures, strikes, falls) | **No** | Needs figures; they wait with the crews. |

The scope note says "both specials". The game has five; the three that are
effects are drawn, and the two that are things (a wall, four guards) are not.

## Frame cost on this Mac: all six towers, wave 1, display lock off, 12 seconds

| Setting | Viewport | Goblins | Median | 95th percentile | Max | Draw calls | Triangles | Drawn at |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Full | 1280 x 800 at 2x | 39 | 3.8 ms | 7.5 ms | 9.8 ms | 166 | 1,049,346 | 2560 x 1279 |
| Light | 1280 x 800 at 2x | 39 | 2.9 ms | 5.3 ms | 6.8 ms | 154 | 515,702 | 1920 x 959 |
| Full | 390 x 844 at 3x | 40 | 2.4 ms | 4.0 ms | 6.9 ms | 154 | 1,059,830 | 678 x 1357 |
| Light | 390 x 844 at 3x | 40 | 2.6 ms | 3.4 ms | 6.3 ms | 146 | 505,705 | 508 x 1017 |

An earlier run of the same script, with other work going on this Mac, read
6.2 and 2.9 ms median at full: the spread between runs is larger than the
cost of the machines. For comparison, the figure study measured 18 Longbows
and 40 Goblins at 6.6 ms and 4.0 ms.

Kyle's iPhone reading for part a was 17.0 ms median with 40 Goblins and 18
Longbows. **Nothing here is measured on the iPhone.**

## Looking ahead

The look-ahead now reaches only as far as the towers on the board need: 19
ticks for Longbows alone, 34 with a Mortar. Measured in `reach.test.ts` on
this Mac: with all six towers (reach 34, 22 Goblins) a tick costs 0.002 ms
and remaking the look-ahead after a player's action costs 0.23 ms. With six
Longbows (reach 19) both are under 0.01 ms.

## Bytes

`dist/assets/look3d/` is 2,662,609 bytes of the 10 MB cap (5 MB for all of
milestone 61): 558,336 more than the figure study. The two machine files are
530,220 of that. Both archers are still in the build until Kyle picks.

## The models

| | Cannon and Mortar | Tar Pit, Fire Pot and the small parts |
| --- | --- | --- |
| Script | `scripts/art/m61b_guns.py` | `scripts/art/m61b_pots.py` |
| File | `tower-guns.glb`, 226,788 bytes | `tower-pots.glb`, 303,432 bytes |
| Triangles | Cannon 2,454; Mortar 1,746; ball and shell | Tar Pit 2,422; Fire Pot 2,472; stand 1,064; glob 266; flame 240; marks 804 |
| Made by | one Opus subagent: 178,755 tokens, 13.9 minutes, 36 tool calls | one Opus subagent: 200,899 tokens, 16.5 minutes, 45 tool calls |

Both are rigid parts with names; the game moves them from a table
(`MACHINE_KINDS` in `tables.ts`). No skeletons, no clips. The survey of
Painted's states cost 211,167 tokens. Wiring, effects and tests were done in
the main session.

Departures from Painted that the model maker reported, checked in renders:
the Tar Pit's bail hangs down the front of the kettle (an arched bail would
block the ladle), and its ladle post stands at the front-left. The Fire
Pot's scoop is mostly hidden by the flames when raised.

## The verifier's six points

1. The tower table has a second table for machines (`MACHINE_KINDS`), and the
   look-ahead is bounded by the towers in play (above).
2. Quick Draw is played deliberately faster and tested (`reach.test.ts`).
3. `ModelName` and the model URLs are one a line under `cast` and `boards`
   comments; a visit fetches only the models its level can use (`needs.ts`).
4. The slow-frame limits come from the display's own measured interval
   (`gauge.ts`), which the readout now shows.
5. Enemies are placed between the last two ticks, one tick behind
   (`trails.ts between()`, tested).
6. The `@types/three` note in `docs/review/m61a/README.md` is corrected.

## Shared files changed

- `view.ts`: tower and shot code for machines went to the new `machines.ts`,
  effects to the new `fx.ts`; the rest stays in place. In `view.ts` itself:
  the two are called from `afterTick`, `onEvents`, `pose`, `mark` and
  `destroy`; enemies are placed by `between()`; the look-ahead is asked for
  the reach the board needs; the Longbow's pace; a sold archer shrinks; a
  `cast()` readout for tests; guards for models a visit did not fetch.
- `index.ts`: `?towers=all`, loading by need, the display measurement.
- `assets.ts`, `tables.ts`: cast entries only.
- `GameScene.ts`: the least-range ring and the special's aim are handed to
  the 3D view; two test hooks (`look3dRings`, `look3dCast`).
- `src/game/ui/endText.ts`: one guard. Winning a review scenario (level 60
  or 61) threw, because it has no story line; it now shows none. Campaign
  levels are unchanged.
- Not touched: `camera.ts`, `ground.ts`, `boards/`, `scenario.ts`, `src/sim`.

## Not verified

- iPhone frame time and look; Safari and Firefox.
- The motion of each machine was judged from the strips and videos here, at
  this Mac's pixels, not on a phone.
- Touch extras over the 3D view, dragging a tower, moving a tower.
- The test runner draws 3D with software GL; the pictures and numbers here
  come from the review script on the GPU.

## Not met

- The Barricade and the Guards are not drawn in 3D.
- The Tar Barrel's puddle is darker and smaller-looking than Painted's
  (it is the same radius; Painted draws a paler full circle).
- No tar or burn tint and no plumage on enemies; no white hit flash; no Keg
  camera shake; no dashed outline on a tower built this phase.
- The Musketeer's figure and every crew wait for Kyle's pick.
