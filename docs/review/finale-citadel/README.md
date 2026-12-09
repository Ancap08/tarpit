# Concept D: the tiered citadel

Round two of the castle finale. Kyle's direction: "I like the Wow moments for B
and C, and I like both maps separately, how could we incorporate both? ... The
Wow moment on B is the type of style I'm looking for, I just want it to be far
more realistic and detailed."

These are concept pictures and a game-weight test model. No game code, level
data or existing file was changed, and nothing was committed.

![Contact sheet](citadel-contact-sheet.jpg)

## The idea

The citadel is built up a cliff in three steps, and each step faces the
camera:

1. **Tier one** is B's castle. Two roads cross the field and meet at a bridge
   over the moat. A curtain wall with buttresses and two bastions holds the
   great gate, a heavy gatehouse with two drum towers and a deep arched
   portal.
2. **Tier two** stands on a cliff behind it. The road goes through the great
   gate, runs east along the first terrace, and climbs a ramp cut into the
   cliff face to the second gate in the inner wall.
3. **Tier three** is the crag with the keep. The road runs east along the
   second terrace and climbs a second ramp to the last gate, then reaches the
   keep's door. The mountain rises behind the keep.

This gives C's fall-back, ring by ring, without C's spiral. Every wall faces
the camera, so no tower shoots through a hill.

The design is original. It uses warm grey stone, the game's blue and red
roofs, and red, blue and gold banners. It has no white city, no seven rings
and no prow of rock. The shapes follow the references Kyle liked:

- stepped walls up a cliff
- buttresses and bastions that break up the outline
- twin-tower gatehouses with deep portals
- scale anchors: doors, banners, arrow slits, the bridge and houses
- an inner wall and keep that show above the front wall

## How it would play

- **Field.** Enemies come up both roads. You build on the yellow spots beside
  them, as in any level.
- **Tier one.** Enemies attack the great gate. Cannon and Musketeers on the
  bastions and the curtain wall (the blue spots, high ground) fire down. You
  repair the gate between waves. When it falls, the last stand starts.
- **Fall back.** The enemies now walk the first terrace and the ramp to the
  second gate. You defend from the tier-two wall, then from the tier-three
  wall.
- **Light.** The light moves from dusk at the great gate, to night on tier
  two, to dawn at the last gate.

## The pictures

| File | What it shows |
|---|---|
| `citadel-landscape.jpg` | Game camera, landscape (844x390 at 2x). Tier one in play at dusk: field spots, wall spots, enemies on both roads, defenders. Tiers two and three behind |
| `citadel-portrait.jpg` | Game camera, portrait (390x844 at 2x). The same moment |
| `citadel-wow-gate-dusk.jpg` | Low camera in the field at dusk. The Final Notice breaks the great gate, tar pours from the machicolation, and torches and fires burn |
| `citadel-wow-dawn.jpg` | Dawn over the top tier, seen from above the second wall. Grumblemaw is at the last gate, the horde is on the ramp below him, and harpies circle the keep |
| `citadel-landscape-closeup.jpg` | A crop of the landscape view at the great gate, to judge the detail at game zoom |
| `citadel-contact-sheet.jpg` | All four together |
| `citadel-game-weight-landscape.jpg`, `citadel-game-weight-portrait.jpg` | The game-weight `.glb` re-imported and rendered from the same cameras |
| `citadel-detail-vs-game.jpg` | The concept and the game-weight version side by side |

The figures are round one's stand-ins in the stylised, bold style that Kyle
chose for the cast. They are drawn 1.4 times their cell size, as decided on
2026-12-06.

## What the game can show, and what it cannot

![Concept against game weight](citadel-detail-vs-game.jpg)

### Level one: the board during play

The game-weight version is the same layout, exported as one `.glb` file:

| | |
|---|---|
| File | `citadel-game-weight.glb` |
| Bytes | **1,512,568** (about 287 KB gzipped) |
| Triangles | **19,942**: stone 8,422, rock 1,120, flat colour 10,400 |
| Textures | Two 256 px tiling JPEGs inside the file (stone courses, rock). Everything else is vertex colour |
| Lighting | Ambient occlusion baked into the vertex colours. One sun with shadows at run time |
| Left out | Figures, trees, field ground and field roads. The game draws these or already has models for them |

The full numbers are in `citadel-game-weight.json`.

Against the 3D budget, this is about 15% of the 10 MB cap. About 1.5 MB was
used before the cast lands. In triangles it is small next to the Meadow board
in milestone 61a. That board drew about 1 million triangles, shadow pass
included, at 60 fps on this Mac. **iPhone frame time is not measured.**

**The gap, plainly.** From the game camera, the game version keeps what makes
the citadel read:

- the three tiers and the cliffs between them
- the ramps
- the gatehouses, bastions and towers
- the blue and red roofs, banners and stone courses
- the build spots and the figures

It loses:

- the relief of every stone and the grime in the joints
- soft bounced light and deep shadow in the gate passages
- the cliffs' detail
- realistic trees
- the glow and smoke of fire

In motion on a phone screen, from this height, the difference is smaller than
in the full-size pictures. The figure study found the same: the realistic
archer's detail did not show from the game's camera. The low cinematic
cameras are where the gap is largest. A close shot of the gate would show the
flat stones of the game version clearly.

The game version could move closer to the concept without much cost:

- a tiling normal map for the stone (tens of KB)
- larger baked light textures (about 0.5 to 1 MB)
- more segments on the towers
- mesh quantisation (`KHR_mesh_quantization`), which three.js reads without a
  decoder and which would roughly halve the file. Blender cannot write it.
  It would need a tool such as gltf-transform, which is a new dependency and
  needs Kyle's approval.

### Level two: the wow moments

There are two ways to ship them.

| | Live camera move in the game | Pre-rendered still or clip |
|---|---|---|
| Looks like | The game-weight version, close up (the worst case for it) | These concept renders |
| Bytes | About 0 (it reuses the board model) | See below |
| Matches the board | Yes: the same model, the same light, and the fight continues | No: it cuts from a detailed picture back to a lighter board |
| Budget it uses | 3D cap (10 MB) | Site budget (20 MB, about 2 MB free) |

Measured sizes for the two wow shots are in `citadel-ship-costs.json`. They
come from `make_sheets.py`. The clips are a 5-second slow push into the
still, so they are a size test only: real motion with fire would be larger.

| What | 844x390 (1x) | 1688x780 (phone sharp, 2x) |
|---|---|---|
| Wow one still, JPEG q82 | 58 KB | 168 KB |
| Wow one still, WebP q80 | 39 KB | 98 KB |
| Wow two still, JPEG q82 | 74 KB | 226 KB |
| Wow two still, WebP q80 | 57 KB | 144 KB |
| One 5 s clip, H.264 CRF 23 | 339 KB | 750 KB |

Both stills as WebP at 2x cost about 0.24 MB. Two clips at 2x cost about
1.5 MB, which is three quarters of the free 2 MB, before any real motion.

**Recommendation:** make the wow moments **live**, on the game-weight model:

- a camera push toward the gate when the ram hits
- a shake and spark sprites
- the gatehouse model changing to its broken version
- the light moving toward dawn

Use pre-rendered **stills** only where the game already shows a picture: the
level card, the act broadside and the win screen. They cost about 40 to
230 KB each (measured above), which fits the 2 MB.

Do not use clips. Two of them at phone sharpness use most of the free 2 MB.
A clip that cuts back to a lighter live board risks the same "photoshopped
picture pasted on another photo" complaint Kyle had about the old Keep.

## One long level, or the tiers as separate levels?

Note: the brief said levels 31 to 35. In the code (`src/sim/keepLevels.ts`,
both checkouts) and in `docs/SCOPE-v5.md`, the five Keep levels are **21 to
25**, and their rules match the list in the brief. The mapping below uses 21
to 25.

**Recommendation: ship each tier as a level first, using existing rules. Add
the whole climb as a single level later, as the showpiece.**

One tier is exactly what a Keep level already is: a field or terrace, a road,
one gate, a yard, a last stand and wall spots. Each tier fits the 30x15 map.
The heights are only drawn, not simulated. The sim stays flat, and the 3D
look raises the terraces and ramps.

| Level | Name | Where on the citadel | Rules it uses (all existing) | Sky |
|---|---|---|---|---|
| 21 | Rent Overdue | Tier one, east road only, the great gate | Gate, repair, last stand, high ground (bastions, curtain wall) | Dusk |
| 22 | Feather Beds | Tier one, west road. The lit windows are in the gatehouse and wall towers above the bridge | Pillow windows | Dusk |
| 23 | Both Roads | Tier one, both roads. The Royal Survey closes bastion spots | Two roads, which-road banner, Royal Survey | Night storm |
| 24 | Quartering | Tier two. Enemies come through the fallen great gate, along the first terrace and up the ramp. A Redcoat is billeted on the inner wall | Quartering, gate, last stand | Night storm |
| 25 | The Final Notice | Tier three. Up the second ramp to the last gate: the ram, then Grumblemaw | The ram, Grumblemaw, gate, last stand | Dawn |

Level 24 has both roads today. Tier two has one road, the ramp. To keep two
roads, add a second way up, such as a postern stair at the east end. That is
new art and level data, not a new rule. The other way is to give level 24 one
road, which is a level-data change.

**The whole climb as one level** (later, "level 25 in full") needs new work:

- **Sim (new rules):**
  - several gates in one level, each with its own health, repair and last
    stand
  - what happens to spots below a fallen gate (lost or refunded)
  - a longer map. Three tiers need about 30x30 cells, or a 30x15 board with
    each tier squeezed to 5 rows, which is too tight for wall spots plus a
    road
- **Renderer only (no rule change):**
  - a camera that moves up a tier when a gate falls
  - light that changes during a level
  - road heights for the 3D look
  - tap-to-ground on raised terraces. Today `camera.ts` maps taps to the
    flat ground plane

## Rough cost

- **New art, shared by all five levels:**
  - the citadel model: about 1.5 MB as exported here
  - broken versions of the three gatehouses
  - fire, smoke, spark and tar sprites
  - a postern stair, if level 24 keeps two roads
- **New renderer work:**
  - heights for roads and spots
  - taps on raised terraces
  - a board placement per level (the same model, framed on a different tier)
  - the live wow moments
- **New rules:** none for the one-tier-per-level plan. The whole climb needs
  several gates, fall-back, and a longer map.

## Files

| File | What it is |
|---|---|
| `citadel_kit.py` | Kit: round one's figures and helpers, plus procedural stone, rock, roof-tile, grass and dirt materials, detailed walls, drum towers, gatehouses, bastions, cliffs, trees, a physical sky and Cycles settings |
| `citadel_scene.py` | The layout and the four concept shots (Cycles, about 1 to 2 minutes each on this M4, plus about 5 minutes to compile the GPU kernels the first time) |
| `citadel_game.py` | Builds the same layout at game weight, bakes ambient occlusion, exports the `.glb`, then re-imports it and renders the check pictures with EEVEE |
| `make_sheets.py` | JPEGs, the contact sheet, the comparison sheet and the still and clip size test |
| `citadel-game-weight.glb`, `citadel-game-weight.json` | The export and its byte and triangle report |
| `citadel-ship-costs.json` | Measured still and clip sizes |

To render again from the repo root (`SCRATCH` is any folder for the PNGs):

    B=/Applications/Blender.app/Contents/MacOS/Blender
    $B -b --factory-startup -P docs/review/finale-citadel/citadel_scene.py -- SCRATCH
    $B -b --factory-startup -P docs/review/finale-citadel/citadel_game.py -- export
    $B -b --factory-startup -P docs/review/finale-citadel/citadel_game.py -- check SCRATCH
    python3 docs/review/finale-citadel/make_sheets.py SCRATCH

## Not verified

- **The game.** Nothing here ran in the game or in three.js. The game-weight
  pictures are Blender EEVEE, a rasteriser like three.js, with one sun, a
  sky fill and baked occlusion. They are close to what three.js would draw,
  not a capture of it.
- **The phone.** No iPhone frame time. The triangle and byte numbers are
  measured; the performance claim is an estimate based on milestone 61a.
- **The `.glb` in the game's loader.** It was written by Blender's glTF
  exporter with JPEG textures and vertex colours, and read back by Blender's
  importer. It has not been loaded by the game's GLTFLoader.
- **The clips.** The clip sizes come from a push-in on a still, not from
  rendered motion.
- **The rules.** The level mapping was checked against
  `src/sim/keepLevels.ts` and the milestone 52 scope. Whether yard or terrace
  build spots and wall spots at height need sim changes was not tested.
