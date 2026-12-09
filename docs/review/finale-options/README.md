# The castle finale: three options to choose from

Concept pictures only. No game code, level data or existing file was changed.
They answer one question for Kyle: what should the castle level look like
before anyone builds more of it?

Kyle's brief: "The entire idea was just having a big castle there ... a trail
leading up to a castle and then being able to defend the castle ... we could
leave it as a final level type of thing. We can be extra creative or bold
with that part, I'm looking to blow people's mind with that level."

## How to read the pictures

- These are Blender blockouts: simple shapes in flat colours. The real models
  would be made in the same Blender-script way as `scripts/art/m60_*.py`, with
  more detail.
- **Yellow rings** are ground build spots. **Blue rings on plank decks** are
  wall spots (high ground). Some spots have a stand-in defender on them
  (green Longbow, blue Musketeer, Cannon, Tar Pit). The others are empty.
- Enemies: green Goblins, grey Wolves, Shieldbearers with red shields, a
  grey-blue Troll with a club, pink Harpies in the air, the Ram (a giant
  rolled tax notice with a red wax seal), and Grumblemaw (crown, cape,
  glowing eyes).
- Figures are drawn 1.4 times their cell size so they show up in a blockout.
- Portrait pictures use a 390x844 frame and landscape pictures use 844x390.
  Both are rendered at 2x. The game camera angles are close to those in
  `src/game/look3d/camera.ts`: 45 to 52 degrees above the ground in
  landscape and 57 to 60 degrees in portrait. The wow shots are cinematic
  cameras and are explained with each option.
- In these pictures the castle is at the top of the screen in both
  orientations. Today the game's portrait camera looks along the board's
  length, and the landscape camera looks across it. Any castle finale must
  have its own board layout for each orientation, or a landscape camera that
  also looks along the board. This applies to all three options. See
  "Shared work" below.

---

## Option A: the Keep as a backdrop

| | |
|---|---|
| ![A portrait](option-a-portrait.png) | ![A landscape](option-a-landscape.png) ![A wow](option-a-wow.png) |

Contact sheet: [option-a-contact-sheet.png](option-a-contact-sheet.png)

**The idea.** A normal road level whose road ends at the gate of a very large
castle, standing on its own crag across the top of the board. The castle is
scenery and the gate. You fight in the field as usual, and the gate and wall
spots are the only castle parts you touch.

**How it plays.** It plays like levels 21 to 25 do today. One road (or two)
ends at the gate. You get the gate, repair, the last stand and wall spots on
the curtain wall either side of the gatehouse (high ground). **All existing
rules. Nothing new.**

**Wow moment (pictured).** As the last wave starts, the camera drops low
behind Grumblemaw as he steps out of the forest. A storm breaks, lightning
hits the keep's spire, the towers burn, rain falls, and a line of Goblins
with torches leads him to the gate. Then the camera returns to the board.
New: one scripted camera move and a storm overlay. Those are presentation,
not rules.

**Why it would impress.** It is the "big castle there" with no compromise.
The castle can be as large and detailed as the budget allows, because the
player never builds on it.

**Rough cost: small to medium.** New art: one castle model (walls, towers,
gatehouse, keep), crag, storm and fire effects. New rules: none. The one
camera move is new code in `src/game/look3d`.

**Risks.**
- It is the closest to what Kyle has rejected before ("enemies stuck in
  front of a picture of a castle"). It would be better now because it is
  real 3D in the same light as the board, but it is still a backdrop.
- Phone: the castle is the largest single model of the three options. It
  must be one or two merged meshes with flat colours (as the meadow kit is)
  to stay cheap. Expect a few hundred KB, which is well inside 10 MB.
- Portrait: the castle takes the top third of the screen. Wall spots by the
  gate are small. They need the larger tap areas the Keep levels already
  plan.

---

## Option B: the true siege

| | |
|---|---|
| ![B portrait](option-b-portrait.png) | ![B landscape](option-b-landscape.png) ![B wow](option-b-wow.png) |

Contact sheet: [option-b-contact-sheet.png](option-b-contact-sheet.png)

**The idea.** The castle is the board. A bastioned wall (a star-fort shape,
which suits muskets and cannon) runs across the screen with one gatehouse.
Two roads cross the field, meet at a bridge over a moat (full of tea, as the
Act Three broadside says) and climb to the gate. Behind the gate are the yard
and the keep's door.

**How it plays.** There are three phases, and almost all of them use rules
that already exist:

1. **The field.** Enemies come up both roads. You build on yellow spots
   beside them. *Existing: two roads, "which road" banner, Harpies fly over.*
2. **The wall.** The roads meet at the bridge and the enemies attack the
   gate. Cannon and Musketeers on the bastions and the curtain wall (blue
   spots, high ground) fire down. Between waves you repair the gate.
   *Existing: gate, repair, high ground, the Ram (pictured at the gate).*
3. **The yard.** When the gate falls, the last stand starts. The enemies
   cross the yard to the keep's door. Two yellow spots in the yard are the
   last line. *Existing: last stand and yard. To check: whether the sim
   lets a level put build spots beside the yard. If not, that is a small
   new rule.*

**New rules:** possibly the yard spots only. Seeing more spots on the wall
than levels 21 to 24 have is level data, not a new rule.

**Wow moment (pictured).** At sunset on the last wave, the Final Notice
breaks the gate. Splinters and sparks fly, tar pours from the arch,
Musketeers and Cannon flash along the wall, Harpies circle, and a torch-lit
column comes up the road. The picture is a low cinematic camera in the field.
In the game, the same moment can play from the board camera with a short
shake and a slow push toward the gate.

**Why it would impress.** This is the castle defence Kyle described: "a
trail leading up to a castle and then being able to defend the castle". The
wall is something you stand on and build on, not a picture. The player can
see a gate break.

**Rough cost: medium.** New art: a modular wall kit (wall, bastion,
gatehouse in shut, battered and broken states, bridge, moat, yard, keep),
plus fire, smoke, muzzle-flash and tar effects. New rules: none or one
(yard spots). Level data: a new board for level 25, made for each
orientation.

**Risks.**
- Readability: the wall must not hide enemies at the gate. The pictures keep
  the camera high enough that the gate passage is visible. A see-through or
  cut-away effect on the gatehouse may be needed when enemies are inside it.
- Phone: the wall kit is cheap if it is instanced (one wall segment and one
  merlon reused). Fire and smoke must be a few camera-facing sprites, not
  real lights. The sunset picture uses dozens of lights, which is too many
  for a phone. Expect 300 to 800 KB for the kit.
- Portrait: the bastions must be closer together than in landscape (they are
  in the portrait picture) so that the wall fits the width.

---

## Option C: the Spiral Keep

| | |
|---|---|
| ![C portrait](option-c-portrait.png) | ![C landscape](option-c-landscape.png) ![C wow](option-c-wow.png) |

Contact sheet: [option-c-contact-sheet.png](option-c-contact-sheet.png)

**The idea.** The keep stands on top of a steep round hill, and one road
winds twice around the hill to its door, through two gates on the way up.
The fight climbs the hill. The player falls back ring by ring, and the
night turns to dawn as the waves pass.

**How it plays.**
- Enemies start at the foot and climb. You build on yellow spots on the
  slope between the road's turns, and on gate towers and the keep's wall
  (blue spots). One tower on the slope covers two turns of the road, above
  and below it. That is the spiral's new tactic.
- **Gate one falls, then gate two, then the keep's door.** *New rule: more
  than one gate in a level, each with its own health, repair and possibly its
  own last stand.*
- **Fall back.** When a gate falls, the spots below it could be lost, or be
  refunded. *New rule.*
- **The camera follows the fight.** It pulls back and turns between phases
  so that the current ring faces the player. *New code in the 3D renderer.
  No sim change.*
- **Night to dawn.** The light changes over the waves, from dusk to night to
  a sunrise behind the keep at the last wave. *New, presentation only. The
  sky is set once per level today.*
- *Existing rules used:* gate, repair, last stand at the keep's door, high
  ground, the Ram, Harpies.

**Wow moment (pictured).** At dawn on the last wave, the camera pulls back
and turns. The sun rises behind the keep. The first gate is smashed. The
whole spiral is lined with torches. The Ram is on the lower ring, and
Grumblemaw is near the top.

**Why it would impress.** It does not look like any other level. It has the
strongest single image of the three: a whole castle hill lit with torches
and seen at once. Tower placement is also new, because one spot can cover
two turns of the road.

**Rough cost: large.** New art: the hill, the spiral road with its retaining
wall, two small gatehouses and a keep, effects and a sky that changes
through the level. New rules: several gates, fall-back, a camera that
changes between phases, and light that changes during a level. The sim map
is 30x15 cells. A round spiral needs a square area of about 29x29 cells, so
the **map size or shape is new sim work.** The other choice is a long
oval-shaped spiral that fits 30x15, but it looks much flatter from the
game's camera.

**Risks.**
- Readability: the spiral is the hardest of the three to read on a phone.
  In the portrait picture the hill fills the whole width, and the figures
  are smallest there. The camera that follows the fight is not optional; it
  is how this option stays readable.
- Line of fire: the sim is flat. Towers would shoot "through" the hill to
  reach the far side of a ring, which looks wrong in 3D. Range would have to
  be limited to the visible side, which is a new rule, or accepted as is.
- It is a new kind of level. It moves furthest toward the "different game"
  Kyle said he does not want to go fully into yet.
- Phone: the hill and road are a few thousand triangles, which is cheap. The
  same light and effects limits apply as in B.

---

## Shared work (any option)

- **The Keep in 3D.** The 3D look only draws Meadow today (milestones 60
  and 61a). All three options assume that the Old Keep level is drawn in
  the 3D look.
- **A board for each orientation.** All three options put the castle at the
  top of the screen. Portrait already has its own camera, but a castle level
  needs a landscape board that runs bottom-to-top as well, or a landscape
  camera that looks along the board.
- **Budget.** The 3D look ships 1.5 MB of its 10 MB cap today
  (`docs/review/m61a/README.md`). A castle built from flat-coloured, merged
  or instanced pieces should cost well under 1 MB in all three options. The
  frame-time risk is in lights and effects, not in models. The wow pictures
  use many real lights. In the game these should be emissive colour, a
  small number of lights (two to four), and glow sprites.

## Recommendation

**Build B as level 25 and add A's intro camera and C's dawn.**

- B is what Kyle described, and it uses the rules Act Three already has:
  two roads, gate, repair, the Ram, the last stand and high ground. It is the
  only option where you actually defend a castle without a pile of new rules.
- A's cinematic drop behind Grumblemaw at the start of the last wave is
  cheap, needs no new rules, and gives the level its opening moment.
- C's light change (dusk at wave 1, dawn when the gate breaks or when
  Grumblemaw arrives) is the cheapest part of C and adds a lot. Save the
  full spiral for later, if Kyle wants the bigger castle-defence mode he
  talked about.

**What could ship first, in order:**

1. The castle kit as 3D models: wall, bastion, gatehouse in three states,
   keep and bridge. Every option needs it, and it can be checked in the
   existing 3D spike before any level uses it.
2. Level 25's B board in the 3D look, using existing rules only (no yard
   spots yet), in landscape first.
3. The broken-gate moment: the gatehouse changes to its broken model when
   the gate's health reaches zero, with sparks and a short camera shake.
4. The portrait board for B.
5. A's intro camera move.
6. The dusk-to-dawn light change.
7. Yard spots, if the sim does not already allow them.

## Files

| File | What it is |
|---|---|
| `finale_kit.py` | Shared blockout kit: primitives, castle parts, figures, spots, effects, skies, cameras |
| `option_a.py`, `option_b.py`, `option_c.py` | One scene per option. Each renders its portrait, landscape and wow pictures |
| `contact_sheets.py` | Builds the three contact sheets (needs Pillow) |
| `option-?-portrait.png`, `option-?-landscape.png`, `option-?-wow.png` | The renders: 780x1688, 1688x780, 1688x780 |
| `option-?-contact-sheet.png` | Portrait, landscape and wow side by side, at half size |

Re-render from the repo root (EEVEE, about 2 seconds a picture on this Mac):

    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P docs/review/finale-options/option_a.py
    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P docs/review/finale-options/option_b.py
    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P docs/review/finale-options/option_c.py
    python3 docs/review/finale-options/contact_sheets.py

Add `-- landscape` (or `portrait`, `wow`) after a script's name to render a
single picture.

## Not verified

- None of this has run in the game, on an iPhone, or in three.js. The cost
  and performance notes are estimates based on the m61a numbers.
- Whether the sim already lets a level put build spots beside the yard has
  not been checked.
- The renders use Blender 4.5 EEVEE with a lot of real lights in the wow
  shots. EEVEE warned that its shadow pool was full in the night storm shot,
  so a few small shadows may be missing there. The picture still looks
  right.
