# Tarpit v5 scope: make it cooler

Status: direction approved by Kyle on 2026-11-22 (second play notes, see
DECISIONS.md). He asked for the four changes in milestone 30 and agreed
with the order of the rest; he lets the coordinator make detail calls and
will object if he dislikes one. Milestones 31 and later get their detail
written here before each is built.

v4 locked the gameplay. Kyle's verdict after playing every difficulty:
solid and on track, with one part that felt off, the special attacks. v5
fixes that first, then makes the game look, sound and feel better without
changing what the player decides.

## Milestone 30: play-note fixes

### Specials rework

Kyle: "essentially useless and hard to use. I wasn't able to understand
how to place the attack and didn't know if it landed."

- **Aim.** Press Special (or pick one from its popup): a banner over the
  map says what to do, and the circle follows the pointer. A mouse click
  fires. On touch, a tap fires at the tap; holding shows the circle under
  the finger (lifted, as for tower drags) and releasing fires. There is no
  second confirming tap. The lifted circle decides where it lands, as for
  tower drags, so the bottom rows can be reached with the finger over the
  HUD. Special again, Escape, or a circle off the map cancels. (First
  draft: releasing over the HUD cancels. Changed in the build so the
  bottom rows are reachable; see DECISIONS.)
- **You can see it land.** Powder Keg: a blast, a short shake and a scorch
  mark that fades. Tar Barrel: a tar puddle that stays for as long as it
  works. Fire Arrows: a burning patch that stays for as long as it works. A
  small label at the spot says how many enemies it caught, or that it
  missed. The Special button shows the recharge and pulses when ready.
- **More power.** The charge is ready at each wave start and refills on a
  timer while the wave runs (starting number: 20 s), so a special is used
  several times a wave. The Tar Barrel and Fire Arrows leave a zone on the
  ground for a few seconds (starting number: 5 s; built as 8 s) that slows or burns every
  enemy inside it, flyers included. Circles get bigger (starting numbers:
  keg 90, tar 100, fire 90). One shared charge, three specials unlocked on
  waves 1, 4 and 7 as today.
- **Balance.** Headless builds fire specials the way a person would (when
  ready, at the biggest cluster), not from a per-wave search. The
  milestone 28 targets hold on every map and level, and: the combo build
  with specials is at least 3 lives better than without on Normal;
  removing any one special makes the Meadow combo strictly worse; a build
  that never fires a special still wins Normal on every map.

### Cannon range

90 to 105 px at both levels ("a little farther", Kyle), re-pinned in the
same balance pass.

### Speed

Tap the speed button for 1x and 2x as today; hold it for 3x while held.
(Kyle floated a 1 to 2 slider; the coordinator recommended this instead.)

### Gold cheat

Tap the Gold number five times within two seconds: +500 gold. The run is
marked as cheated in the HUD and saves no best score. Kyle asked for the
cheat; the marker and the score rule are the coordinator's.

### Two cosmetic defects from the automated review

The last tracer or splash replays after the win tick; hit and kill effects
are dropped for an enemy spawned in the same frame.

## Milestone 31: effects

Order set by Kyle on 2026-11-22: effects first, then the phone layout
("the animation should help too"). Everything here is drawing: the
simulation, its numbers and the balance pins do not change. Shots stay
instant in the rules; only what is drawn takes time.

- **Shots you can follow.** A musket ball with a muzzle flash and a puff
  of smoke; an arrow in flight; a cannonball on a low arc; a mortar shell
  on a high arc with a shadow on the ground; a tar glob; a gout of fire.
  Each takes a short time to arrive (about 0.1 to 0.4 s) and its impact
  (splash ring, dust, the enemy's flash) is drawn when it arrives.
- **Towers that move.** A tower turns smoothly toward its target and
  kicks back when it fires. Building, upgrading and selling each get a
  small pop.
- **Enemies that react.** A small knock when hit; a death puff sized to
  the enemy; gold that floats up from a kill (grouped when many die at
  once, so hordes stay readable); a red flash at the cottage and on the
  Lives number when one gets through.
- **Moments.** A banner when a wave starts and when it is cleared (with
  the bonus); the boss arrives with a darkened screen, his name and a
  shake, and goes down with a big burst.
- **Limits.** Shakes and flashes are small and are turned off when the
  device asks for reduced motion. Effects are pooled and capped so 120
  enemies still run at the performance floor. In test mode effects stay
  off or frozen as today, so the existing screenshot baselines do not
  change.

Not in this milestone: sound (next after the phone layout), new art,
upgrades that change a tower's look, any rule or number change.

## Milestone 32a: install to the home screen

Kyle asked for an easy way to get to the game on a phone. Small, and done
before the portrait layout so every later phone check runs full screen.

- **Add to Home Screen.** A web app manifest (name, short name, colours,
  icons, start address and scope under `/tarpit/`, display standalone) and
  the iOS tags, so the game opens from an icon with no browser bars.
- **An icon** in the game's placeholder style, drawn by a script in the
  repo (no downloaded art), in the sizes iOS and Android need, listed in
  `assets/MANIFEST.md`.
- **Fits the screen.** The game stays inside the safe area on phones with
  a notch or a home bar, and nothing is cut off in standalone mode.
- **Plays offline.** A small hand-written service worker, no new
  dependency: the page itself is fetched fresh when online so a new deploy
  shows up on the next open, built files are cached, and old caches are
  removed. The best scores are untouched.
- **README:** how to install on iPhone, iPad and Android in three lines.

## Milestone 32b: portrait layout

Kyle: "how can I make it easier to play on a phone, like vertically".
Today a tall window shows a "turn your device" card.

- **A window taller than it is wide gets a portrait layout** instead of
  the card: the map turned a quarter turn so the trail runs from the top
  of the screen to the bottom, with the controls underneath in thumb
  reach. Turning the device mid-game switches layout and keeps the game.
- **Controls sized for thumbs.** Every button at least 44 px on a 390 px
  wide phone: the six towers, Special, Start Wave and speed at the bottom;
  gold, lives, wave and the next-wave preview in a thin strip at the top.
  Tower panel, special aim, banners, boss bar, end screens and the title
  menu each get a portrait arrangement.
- **Same game.** The simulation, its numbers, the maps and the best
  scores do not change; only where things are drawn and where touches
  land. The landscape layout and its screenshot baselines stay exactly as
  they are.
- **Known limit, accepted for now:** a phone shows the whole 30 by 15
  cell map, so cells are about 20 px on screen. Placing uses the lifted
  ghost and the highlighted cell as today. If placing feels fiddly on
  Kyle's phone, a magnifier while dragging is the follow-up.

## Milestone 33: sound

Kyle chose sounds made in code over a downloaded pack (2026-11-22): no
files, no licences, almost no size, a retro sound that suits the
placeholder look.

- **Every action has a sound,** synthesized with the browser's audio
  engine: one per tower's shot and its impact; hits and deaths (lower for
  bigger enemies); an enemy getting through; build, upgrade, sell and
  button taps; the three specials; a horn at wave start and a chime at
  wave clear; the boss's arrival and fall; win and lose jingles; the gold
  cheat.
- **A mute button** on the title and in the game, in both layouts,
  remembered between visits. Sound starts on the player's first tap, as
  phones require.
- **It stays pleasant in a horde.** Repeats of the same sound are thinned
  and quietened, the number of sounds at once is capped, and a limiter
  keeps the mix from distorting, at 1x, 2x and 3x.
- **Drawing and rules do not change.** Sounds follow the same events the
  effects use, and an impact sounds when its projectile lands. Test mode
  is silent.
- **No music** in this milestone, and no sound files.

Sound cannot be judged by a screenshot or by the agents: Kyle is the
judge. The implementer renders every sound into one audio file for him to
hear before merge.

## Milestone 34: a living map

Kyle: "The map is a good place where we could make it seem complex while
remaining simple to do." Drawing only: no rule, number or map data
changes, and no new art files (shapes drawn in code, in the palette).

- **Ground with texture.** Patches of lighter and darker grass, tufts,
  small flowers and stones; a trail with pebbles, ruts and a soft edge
  instead of one flat strip. Laid out by a fixed recipe per map, so a map
  looks the same every time.
- **Things growing.** A few trees and bushes, kept away from the trail so
  they never hide enemies. Building on a cell clears what grows there;
  selling brings it back. Nothing drawn may make a buildable cell look
  blocked: the placement highlight stays the authority and must read
  clearly over the new ground.
- **Things moving.** Water that flows and glints on Riverbend; smoke from
  the cottage chimney; a slow sway in grass and trees; soft cloud shadows
  drifting across; now and then a bird or a butterfly; something alive in
  the cave mouth.
- **Readable first.** Enemies, towers, hp bars, zones and the trail must
  stand out as well as they do today. Decoration is low in contrast and
  sits under everything that matters.
- **Limits.** Static ground is drawn once; moving things are few and
  cheap; the performance floor holds. Motion stops under reduced motion.
  In test mode the map is still and the same every run, so baselines are
  stable (they change once, on purpose). Both layouts.

## Milestone 35: phone fixes

Kyle, after playing on his phone (2026-11-22): placing is easier than
before but still not easy, and "the screen will zoom out and be hard to
get centered again".

- **The page cannot zoom or drift.** No pinch zoom, no double-tap zoom, no
  scrolling or rubber-banding, in Safari and from the home-screen icon,
  wherever the finger starts (the game, the side bars, the edges). If the
  browser zooms or shifts the page anyway, the game puts itself back,
  centred, without the player doing anything.
- **Snap to the nearest valid cell.** On touch, when the spot under the
  lifted ghost cannot take the tower but a cell that can is close by
  (within about a cell and a half), the ghost jumps to that cell and shows
  that it did. Red shows only when nothing valid is near. The same for
  moving a tower in the planning phase and for tap placement. Mouse
  placement stays exact.
- **A magnifier while dragging.** On a small screen (cells under about
  28 px on screen), dragging a tower or holding a special's aim shows a
  magnified view of the spot under the ghost, placed where the thumb does
  not cover it, with the target cell marked.
- **Easier to pick a tower.** A tap near a tower selects it, not only a
  tap exactly on its cell.
- Drawing and input only: no rule or number changes. The landscape
  desktop game with a mouse behaves exactly as before.

Real phones are the test: the agents can only emulate touch, so Kyle's
phone decides whether this is fixed.

## Milestone 36: the longer game

Kyle (2026-11-22 and 23): go from 10 to 20 waves, "getting something
while you complete more levels"; specials need "a little more" damage and
to "last a little longer"; endless should be "a little harder". He
approved the shape below and was shown the reward list. One balance pass
covers all of it. Built in two parts on one branch: 36a the rules, 36b the
screen.

### Two acts, 20 waves

- Waves 1 to 10 stay close to today's. Grumblefoot still arrives at the
  end of wave 10, now as the mid-boss: beating wave 10 no longer wins.
- Waves 11 to 20 are new tables with tougher mixes of the same five enemy
  types, built to the same wave rules (spawn rate, length, crowding).
- Wave 20 ends with a second, bigger boss (working name **Grumblemaw**,
  in `names.ts` like every name). More hp than Grumblefoot, the same slow
  cap, more lives lost if he gets through. As his hp falls past two
  thirds and one third he calls a pack of Wolves from the cave.
- Clearing wave 20 wins. Keep going starts endless at wave 21.

### A reward after waves 5, 10 and 15

Clearing each of those waves offers three boons; the player picks one
before the next wave can start. The offers are fixed (no luck):

| After wave | Boon | Effect (starting numbers) |
|---|---|---|
| 5 | Long Barrels | Cannon and Mortar range +15% |
| 5 | Keen Arrows | Longbow damage +25% |
| 5 | War Chest | 100 gold now |
| 10 | Sticky Tar | Tar Pit and Tar Barrel slows last 50% longer |
| 10 | Hot Coals | Every burn does 40% more damage |
| 10 | Quick Hands | Specials recharge 30% faster |
| 15 | Stone Walls | 5 lives |
| 15 | Veteran Crews | Every tower fires 12% faster |
| 15 | Bigger Blasts | Cannon, Mortar and Powder Keg blast radius +20% |

A boon applies to towers already built and built later, for the rest of
the run, endless included. The numbers are starting points for the
balance pass; the names and what each one does are fixed.

### Stronger specials

More damage and longer effects for all three (starting numbers: Powder
Keg damage 30 to 60, tar and fire zones 8 s to 11 s, Fire Arrows burn 20
to 26 per second). Each must be clearly felt: the Powder Keg must hurt
more than small enemies.

### Harder endless

Endless repeats waves 18, 19 and 20 without the boss and grows faster
than today (starting number: hp times 1.8 per cycle, was 1.6).

### Balance

The milestone 28 and 30 targets are restated for 20 waves in the brief and
pinned as a matrix on all three maps and difficulties. In short: a build
with no towers loses early; a lazy build loses in act 1 or early act 2 on
Normal and wins on Easy; a good build wins Normal with lives to spare and
is at least 3 lives better with specials than without; a build that never
fires a special and one that always takes the first boon can both still
win Normal; no single boon is so strong that skipping it loses, or so weak
that it never changes a result; skipping anti-air still loses; Hard is
winnable with its own plan. A full game is about 20 minutes at 1x.

### The screen (36b)

The reward pick (three cards with a name, one line and a drawn icon, in
both layouts); the boons held shown small in the HUD; `Wave 3/20`; an act
banner after wave 10; the second boss with his bar, entrance, pack call
and fall; sounds for the new moments; win and endless flow; README, demo
and docs.

## Milestone 37: a second upgrade with a choice

Kyle approved this as the next build (2026-11-23) and asked that Codex
keep building, held to high standards, on "the simplest paths" so the game
stays "simple and slim". It folds in the old "towers with personality"
idea in its simplest form: an upgraded tower looks different.

- **Today** a tower has one upgrade. **New:** an upgraded tower can be
  upgraded once more, and that second upgrade is a choice between two
  paths. The choice is final for that tower (in the planning phase it can
  be undone like any upgrade bought that round).
- **Twelve paths, two per tower, each one plain idea** made only from
  numbers the game already has (range, damage, fire rate, splash, slow,
  burn). No new mechanics. Working names and ideas, numbers set in the
  balance pass:

| Tower | Path A | Path B |
|---|---|---|
| Musketeer | Sharpshooter: longer range, harder hits | Volley: fires much faster |
| Cannon | Heavy Shot: bigger blast | Quick Loader: fires faster |
| Tar Pit | Deep Tar: stronger slow | Wide Tar: longer reach |
| Longbow | War Bow: harder hits | Quick Draw: fires faster |
| Mortar | Siege Shell: much more damage | Wide Burst: much bigger blast |
| Fire Pot | Inferno: hotter burn | Lasting Flames: burns longer |

- **On screen:** the tower panel shows the two paths as two buttons, each
  with its name, price and one plain line; picking one is one tap. A
  tower shows its level and path at a glance (a small mark drawn in code,
  different per path), in both layouts. The first-upgrade look stays.
- **Balance:** the second upgrade must matter in act 2, both paths of
  every tower must be worth taking for some build, and Normal should ask a
  little more of a good player than it does now (the scripted reference
  build finishes with 19 of 20 lives today). Targets are in the brief and
  pinned as before.
- Rewards, specials, waves, bosses and maps do not change shape; their
  numbers may move in the balance pass.

## Milestone 38: the painted look, behind a switch

Kyle chose the painted-miniature look from the art spike (2026-11-23) and
said to wire it in so he can see the game in it. The art was made by
script in Blender (`scripts/art/`, `assets/art-painted/`): the Meadow
ground, six towers, seven enemies, scenery and projectiles.

- **A switch, off by default.** A "Look" choice on the title screen
  (Classic or Painted), remembered like the mute setting. Classic is
  today's game, unchanged. Painted applies on maps that have painted art
  (Meadow first); other maps stay Classic until their art exists.
- **Painted mode draws** the painted ground, towers that turn to aim,
  enemies that walk in four directions, painted scenery in place of the
  code-drawn trees, and painted projectiles. Pieces stand on their cells,
  nearer ones in front. Everything the game draws on top stays as it is:
  health bars, status rings, range circles, the placement highlight, the
  magnifier, effects, banners, the HUD.
- **Same game.** No rule, number, hit area or layout changes. Both
  layouts. Sharp art on sharp screens, normal art elsewhere; the painted
  files load only when Painted is on.
- **Honest limits:** only Meadow; tower levels and upgrade paths show
  through the existing marks, not through new art; the HUD is not
  repainted.

Kyle's phone decides whether the look goes on to the other maps.

## Milestone 39: the Barricade, and the rule it needs

Kyle (2026-11-23) wants a wall special "that holds them until it's
destroyed", later a short burst of troops, and one day a castle wall as a
last defence. All three need one rule the game does not have: something
on the trail with hp that enemies stop at and hit. This milestone adds
that rule in its smallest form and the Barricade as its first use. Troops
and the castle come later on the same rule.

- **The rule.** A blocker stands at a point on the trail and has hp.
  Walking enemies that reach it stop and attack it; each enemy type has an
  attack strength. When its hp is gone it breaks and they walk on. Flyers
  pass over. Stopped enemies can still be shot, slowed and burned, so a
  blocker bunches a crowd for splash. Bosses break blockers quickly.
- **The Barricade** is a fourth special on the shared charge, unlocked at
  wave 3. The player aims it at the trail; it snaps onto the trail and
  stands there until destroyed. One at a time: a new one replaces the
  old. It does no damage.
- **On screen:** a wooden barricade across the trail with its own hp bar,
  enemies visibly hitting it, a crash when it breaks, sounds for placing
  and breaking, in both layouts. In the Painted look it is drawn in code
  until painted art exists.
- **Balance:** the reference builds do not use the Barricade, so the
  matrix does not move. Separate checks: a build that uses it at a choke
  beside splash towers does better than the same build without it, but
  not overwhelmingly; walls alone do not win; bosses are not stalled for
  long.
- Simple and slim: one new idea (a blocker), one number per enemy (its
  attack), one new special. No pathfinding, no enemy collision, no new
  tower.

## Milestone 40: Guards, a short burst of troops

Kyle (2026-11-23): "a short troops burst, something that has like
weak-ish inf troops that do a little damage, take a little damage and then
die off". Second use of the blocking rule from milestone 39.

- **Guards** are a fifth special on the shared charge, unlocked at wave 6.
  The player aims at the trail; a squad of four guards appears there,
  standing in a short line across and along the trail.
- **Each guard is a blocker that hits back.** Walking enemies stop at the
  first guard they reach and attack it; the guard strikes one enemy in
  contact at a time for a little damage. A guard has little hp. Guards
  leave after a short time if they are still alive (starting numbers: 4
  guards, 60 hp each, 10 damage a second, 12 seconds). Flyers pass over.
  A Barricade and a squad can stand at the same time; a new squad replaces
  the old one.
- **Rule changes needed and no more:** several blockers at once; a blocker
  that deals damage to an enemy in contact; a blocker with a lifetime.
  Guards' kills pay bounty and count as special kills.
- **On screen:** four small soldiers drawn where they really stand, each
  with a small hp bar, a strike animation, and they fall or march off at
  the end; sounds; both layouts; in the Painted look a painted guard made
  by the art scripts.
- **Balance:** the reference builds do not use Guards, so the matrix does
  not move. Strength is checked by a sweep over trail points as for the
  Barricade: useful, bounded, and troops alone do not win.

## Milestone 41: a campaign of levels

Kyle (2026-11-23) wants, in time, "100's of levels with varying challenges
along the way so that it's new and hard along the way", different
challenges for different areas "with them all being available towards the
end", and one day a story mode. He agreed the order: levels as data and a
campaign first, so that many levels become possible. Nobody can balance
hundreds of levels by hand, so the structure comes with bots that prove
each level can be won. Built in two parts on one branch: 41a the rules,
levels and bots; 41b the screens.

### A level is data (41a)

- One small record per level: its name, its map, its waves, starting gold,
  how tough enemies are, which towers and specials the player
  may use, whether rewards are offered, one line describing its twist,
  and what it takes to earn two and three stars.
- A game can be started from a level. Everything a level does not change
  works as it does today. Today's game (pick a map and difficulty, 20
  waves, endless) stays exactly as it is and is called **Free play**.
- **Ten levels to start**, short (five to ten waves, about four to nine
  minutes), across the three maps. Each brings in one new thing, so the
  player meets the game a piece at a time:

| # | Map | New this level | Working name |
|---|---|---|---|
| 1 | Meadow | Musketeer and Longbow, Powder Keg | First Watch |
| 2 | Meadow | Cannon, against crowds | Pack Trail |
| 3 | Switchback | Tar Pit, against fast Wolves | The Switchback |
| 4 | Switchback | Fire Pot, tar and fire together, Shieldbearers | Burn Line |
| 5 | Riverbend | Harpies in the air, Tar Barrel | Wings Over the River |
| 6 | Riverbend | Mortar, against Trolls | Heavy Feet |
| 7 | Meadow | Barricade, against a horde | Hold the Bend |
| 8 | Switchback | Guards and Fire Arrows | Stand Fast |
| 9 | Riverbend | The second upgrade, and Grumblefoot | The Troll King |
| 10 | Meadow | Everything, and Grumblemaw | Last Light |

- **Stars:** every level starts with 20 lives; one star for winning, two
  for winning with at least 12 lives, three with at least 18. The same
  rule on every level (the first build had lives and thresholds per level;
  changed, see DECISIONS). Progress (stars, which levels are open) is
  kept in the browser like the best scores. Winning a level opens the
  next.
- **Bots prove every level.** A capable bot (places sensibly, upgrades,
  uses specials, limited to what the level allows) must win every level
  with at least two stars; a beginner bot (cheapest tower, first cells,
  no specials) must win the first three and must not three-star the later
  ones. A level that fails this cannot be added. This is the gate that
  later lets levels be generated instead of written.

### The screens (41b)

A first screen offering Campaign and Free play; a level map with ten
stops, stars and locks; a short card before a level (name, twist, what is
new); a result screen with stars and Next; both layouts and both looks.

### Not in this milestone

Generated levels, a story, new enemies or towers, the castle, longer
trails, more than ten levels.

## Milestone 42: first-visit tips, and a cheat that opens things

Kyle (2026-11-23, after playing levels 1 to 5): "How can we add
instructions before each round starts for the first time the user is
seeing that level?" and, on the gold cheat: "Yes we can add that to cheat,
can the cheat also unlock the locked weapons? If that's complicated then
we skip it, the cheat isn't important."

- **Tips.** Each level has up to three short lines that say how to use
  what the level brings in (level 1 covers the basics: place a tower,
  start a wave, use a special). The first time a player opens a level they
  are shown before it starts; after that the level card has a control to
  see them again. Which levels have been seen is kept in the browser.
  Words only, large, in `names.ts`. Free play has none.
- **Cheat.** A campaign win with the gold cheat opens the next level and
  still saves no stars; the result screen says so and offers Next level.
  In a campaign level the cheat also makes that run's locked towers,
  upgrades and specials usable. If that second part needs more than a
  small change to the rules, it is left out and reported. Bots and the
  gate never cheat.

Not in this milestone: pictures or animated tutorials, tips in Free play,
changes to any level.

## Milestone 43: the painted look on every map

Kyle (2026-11-23): "The one thing I've noticed is that I need to make a
more definitive theme and improve the images and graphics", wanted by the
next evening to show others. The painted look covers Meadow only, so a
campaign played in Painted falls back to Classic on seven of ten levels.
This part does not depend on the theme, which Kyle is still choosing.

- Painted ground, trail and scenery for Switchback and Riverbend (with its
  river), from the same Blender scripts and style as Meadow. Painted then
  works on all three maps, in Free play and the campaign, in both layouts.
- Fewer, packed files so the first painted load is quick on a phone
  (today 54 files, 10 to 14 s on mobile data).
- Classic stays the default until Kyle says otherwise.

Not in this milestone: new names, new characters, a themed HUD (the theme
pass, next).

## Milestone 44: a theme, "the King's collectors"

Kyle (2026-11-23) wants a definite theme and a better look to show people
the next evening: "a cross between medieval and colonial/1776 theme where
we keep characters like ... Axeman, Swordsman, Archer and special
character. And adding in a 'taxation is theft' vibe." He approved the
coordinator's table ("Yes, go"). The coordinator would not build a theme
from an existing franchise; these are original designs and common
archetypes only, and must not resemble any particular existing character.

**The world.** A frontier town in a fantasy 1776. King Grumblemaw sends
his collectors up the road to take the town's gold. The player keeps it.

| Id (unchanged) | Was | Becomes | Short form where space is tight |
|---|---|---|---|
| goblin | Goblin | Goblin Collector | Collector |
| wolf | Wolf | Revenue Hound | Hound |
| shieldbearer | Shieldbearer | Redcoat Shieldbearer | Redcoat |
| harpy | Harpy | Royal Harpy | Harpy |
| troll | Troll | Toll Troll | Toll Troll |
| boss | Grumblefoot | Assessor Grumblefoot | Grumblefoot |
| grumblemaw | Grumblemaw | King Grumblemaw | Grumblemaw |

Towers and specials keep their names. The four Guards are an Axeman, a
Swordsman, an Archer and a Captain; the special is still called Guards.
The game is still called Tarpit. Internal ids, rules and numbers do not
change.

Three parts:

- **44a, names and the default look.** The names above everywhere a
  player reads them (HUD, previews, cards, twist lines, tips, results,
  README), with short forms where the long ones do not fit; "Taxation is
  theft" and one line of story on the first screen; level names adjusted
  only where the theme makes one wrong; Painted becomes the default look
  for new players, with Classic one tap away and a stored choice
  respected (the coordinator's call for the showing; Kyle was asked and
  can reverse it).
- **44b, the characters re-dressed (Painted).** The five enemies and two
  bosses dressed for the theme, and four distinct Guards. Classic keeps
  its drawings and gets only the names.
- **44c, themed screens.** The first screen, level map, cards, result and
  HUD in the theme's look, replacing the placeholder panels (this is the
  "Themed HUD" long listed below).

Not in this milestone: new towers, enemies, rules or levels; a story
mode; Classic art changes; a new font file unless Kyle approves one.

## Milestone 45: a pause button

Kyle (2026-11-24, after playing the themed build on his phone): "I saw
that there is no pause button though."

- A Pause control in the HUD in both layouts, at least 44 px on the phone,
  and the P key. Pausing stops the game completely: enemies, towers,
  specials, timers, effects and sound.
- While paused a panel shows Resume, Restart, and Level map (campaign) or
  Menu (Free play), in the theme's kit. Nothing can be built, sold,
  upgraded or cast while paused (the coordinator's call: building is
  already untimed between waves, and the game is a little easy).
- The game pauses itself when the page is hidden or the phone locks, and
  stays paused until the player resumes.
- Pause does not change the rules: a paused and resumed game plays out
  exactly as an unpaused one.

Not in this milestone: saving a game across a reload, a settings screen.

## Direction after the theme (Kyle, 2026-11-24)

Kyle played the themed build on his phone ("it all works the way we wanted
it to"; "a good base, now I need to improve it visual and gameplay wise")
and agreed the coordinator's order: the town and story first; then level
variety and skill-based difficulty together; then talk through a hero the
player controls and the castle wall. He added: "I'd like to see what the
limits are on graphics ... how comically in-depth we could be with this,
like maybe just a level."

## Milestone 46: the town and its story

The player defends "lives" and one cottage. Make it a town people care
about, and tell the story in the game's own printed voice, without adding
taps for children to get through.

- **The town on the map.** At the exit, a small cluster (the cottage, the
  flag, a fence, a few townsfolk, one or two small buildings if the cells
  allow) drawn only on cells that are already unbuildable or as scenery
  that blocks nothing. The rules and the buildable grid do not change.
- **The town shows the stakes.** Four states tied to the star rule: 18 or
  more lives, untouched; 12 to 17, scuffed (a broken fence, a little
  smoke); 1 to 11, battered (more smoke, the flag at half height, people
  indoors); 0, taken (the King's banner up). Free play uses the same
  fractions of its starting lives. Each collector that gets through takes
  something visible: a sack of coin leaves the town.
- **Winning and losing look like it.** On a win the townsfolk come out and
  cheer; on a loss the collectors' banner goes up.
- **A picture of the town on the result screen** in the state the player
  left it, so the result is felt as well as counted.
- **The story, in notices.** The King posts a notice for each level and
  the town answers when it is won. No new screens in the normal flow: the
  King's notice is the heading text on the level card, the town's reply
  is one line on the win screen, the King gloats in one line on a loss.
  One short broadside the first time Campaign is opened, and one after
  level 10. Draft copy (the coordinator's; Kyle may change any line):

| Level | The King's notice | The town's reply |
|---|---|---|
| Opening | Hear ye. By order of King Grumblemaw, all gold in this town now belongs to the Crown. Collectors are on their way. | We counted it. It's ours. |
| 1 | A tax on doors. Collectors will call at yours. | We kept the doors. And the gold. |
| 2 | A tax on wheels, carts and anything that rolls. | Our cannonballs roll. Collect those. |
| 3 | A tax on running. The Hounds will show you how. | They ran. Slowly. Sorry about the tar. |
| 4 | A tax on firewood, payable to the Redcoats at once. | We burned it ourselves, thanks. |
| 5 | A tax on the sky. The Royal Harpies own it now. | The sky is still free. Mind the feathers. |
| 6 | A toll on this road: one Troll per traveller. | Toll paid. In mortar shells. |
| 7 | A tax on standing still. Move along, all of you. | We built a wall. It stood very still. |
| 8 | A tax on neighbours helping neighbours. | The neighbours say no. |
| 9 | The Assessor will now count your gold. Personally. | He lost count. |
| 10 | Enough. The King is coming for the lot. | (the ending) |
| Ending | | The King went home with empty pockets. The gold stayed where it was earned. Taxation is theft. |
| Any loss | The Crown thanks you for your contribution. | |

- Painted gets the art. Classic gets a plain version of the four states
  (smoke and the flag) and all of the words.

Not in this milestone: new rules, new levels, cut-scenes, voices, a
change to what a life is worth.

## Milestone 47: a showpiece level (a spike)

Kyle wants to see how far the graphics can be pushed, "comically
in-depth", on one level. This is a spike, like milestone 38's: it lives
behind a hidden switch (`?look=showpiece`, Meadow, level 1 and Free play
Meadow), changes nothing for anyone who does not use the switch, and its
purpose is to learn what is possible and what it costs on a phone.

- Everything is for the eye only. The rules, positions and timing do not
  change; nothing may misstate where an enemy is or whether it was hit;
  the fight must stay as readable as in Painted.
- Go far: a living place (wind, clouds, animals, people at their chores
  who run inside when the collectors come), a day that moves from morning
  to dusk across the waves, tower crews that load and fire, collectors
  who lose hats and spill coin, a field that keeps the marks of the
  battle, a camera that reacts, a victory worth watching, and whatever
  light and colour effects the browser allows.
- Measure it: frames a second on a phone-class device, memory, download
  size, and what each effect costs, with quality stepping down on its own
  when the device cannot keep up.
- Deliver a build Kyle can open on his phone, a short recording, and a
  table of what each idea cost and whether it is worth rolling into the
  whole game.

Not in this milestone: showpiece art for other maps, sound, any change to
Painted or Classic.

## Milestone 48: the King's new taxes (level variety and skill stars)

Kyle agreed (2026-11-24) to do these two together after the town and
story: "make levels different, not just harder" and "fix 'a little easy'
with skill, not bigger numbers". The idea that joins them to the theme:
**each new tax is a rule of the level.** The King's notice on the card is
no longer only a joke; it says what is different this time.

### Taxes (48a): a level may carry one or two

Each is a small field on the level record. Free play has none. Draft
names and numbers are the coordinator's; the numbers are for the gate and
the bots to settle, inside the stated ranges.

| Tax | What it does | Range to tune in |
|---|---|---|
| Window Tax | Each tower costs more than the one before it, by a fixed share of its base price | 5% to 10% a tower |
| Frozen Purse | Kills pay no gold; each wave cleared pays a lump sum | the lump is the level's to set |
| Forced March | Collectors move faster | 15% to 25% |
| Curfew | Towers reach less far | 10% to 20% |
| No Loitering | The next wave starts by itself a short time after the last one ends; it can still be called early | 8 to 15 seconds |
| Rationing | At most so many towers may stand at once (upgrades are free of the limit) | the limit is the level's to set |

A tax changes nothing else: the same towers, enemies, specials, 20 lives.
The HUD shows the taxes in force in a few words, and any number a tax
changes is shown changed where the player reads it (a tower's price, its
range ring, the countdown to the next wave, towers standing out of the
limit).

### Ten more levels (48b): the second act

Levels 11 to 20, across the three maps, five to ten waves each. Levels 11
to 16 bring in one tax each; 17 to 20 carry two together and no new rule.
The towers, specials and enemies are all available from level 11. Every
level passes the gate before it is added, and the gate learns to judge a
tax: it must bite (the level is measurably harder with it than without)
and stay fair (the person-like bot still wins with two stars).

### Skill stars (48b): the third star is a feat, on the new levels

Levels 1 to 10 keep the rule they have (a win; 12 lives; 18 lives), so no
saved star changes. On levels 11 to 20 the first two stars are the same
and the third is a named feat, earned together with two stars:

| Feat | Meaning |
|---|---|
| Not a penny | No collector gets through (all 20 lives) |
| Bare hands | Win without using a special |
| Few hands | Win with at most so many towers ever built (the number is the level's) |

The capable bot must be able to earn each level's feat; the beginner bot
must not. The card names the feat; the result says whether it was earned.

### Screens for twenty levels (48c)

The level map shows two acts (ten stops each) without scrolling inside an
act; the second opens when level 10 is won, with a short broadside ("The
King has thought of new taxes."). The level card shows the taxes in force
and the feat; the result shows the feat. The campaign's ending moves to
level 20; level 10 keeps its reply and closes the first act.

### Two known weak spots (48d, replaced by milestone 49)

Tar Barrel is weak and the Tar Pit's second upgrade path never beats the
first (recorded in DESIGN.md since milestone 37). Fix both with numbers,
re-lock the Free play balance report, and re-run the gate on all twenty
levels. Done last, on its own, because it moves the frozen balance.

Not in this milestone: new enemies, towers or maps; two entry points; a
hero; the castle wall; generated levels (the gate is being made ready for
them, not used for them yet).

## Milestone 49: tar and feathers

Kyle chose this on 2026-11-24 in place of the numbers-only fix planned as
48d. It makes tar the game's signature move and fixes the two known weak
spots (the Tar Barrel, and the Tar Pit's second path) in one change.

### The rule

- **Tarred** means an enemy is under a tar slow, from a Tar Pit shot or from
  standing in a Tar Barrel's tar.
- **Feathered:** a tarred enemy that is hit with feathers turns round and
  runs back along the road for a short, fixed time, then turns again and
  walks on. It keeps its feathers for the rest of its life and cannot be
  feathered twice.
- **Flinch:** an enemy that a running, feathered enemy passes stops for a
  moment. Once per enemy.
- **Bosses** (Assessor Grumblefoot, King Grumblemaw) are too proud to run:
  they are never feathered and never flinch.
- Everything is deterministic: fixed ticks, no randomness.

### Where feathers come from

| Source | Today | After |
|---|---|---|
| Tar Pit, path B | Wide Tar: a weaker slow from farther away | **Feathers**: a shot tars an untarred enemy and feathers a tarred one. It aims at enemies without feathers first |
| Tar Barrel (special) | Slows a crowd and leaves tar | **Unchanged.** Enemies in its tar are tarred, so a Feathers tower feathers them with its first shot. That is the combination |

Path A (Deep Tar) and the other specials keep their rules. Numbers are the
implementer's to tune inside the targets below.

### Words (coordinator)

| Where | Text |
|---|---|
| Tar Pit path B, name | Feathers |
| Tar Pit path B, line | Tarred enemies run back. (First written as "Feathers tarred enemies. They run back.", which overlapped the card title on Linux with wider text.) |
| One new tip line on the first level that offers path B and has a boss (level 9) | Feathers make tarred enemies run back. Bosses are too proud. (If it does not fit: "Feathers make tarred enemies run. Bosses are too proud.") |

Tone is comic: a puff of feathers, an enemy running the wrong way. Nothing
is hurt by feathers.

### Targets (each must be a test that can fail)

| Label | Target |
|---|---|
| R1 | Tar Pit path B beats path A on at least one Free play map and A beats B on at least one, by the existing path-balance measure; the gap between them is 9 lives or fewer. The recorded exception for the Tar Pit is removed |
| R3 | An enemy is feathered at most once, a boss never; no run of the simulation has an enemy leave by the entrance or wait there for ever |
| R4 | Every Free play balance target passes with its target windows unchanged; the report is re-locked |
| R5 | The campaign gate passes on all twenty levels with level data unchanged, including the feat rules |
| R6 | A bot that leans on feathers (Tar Pits on path B, and the barrel where allowed) does not beat the good bot by more than 3 lives on any campaign level, and wins no third star the good bot does not |
| R7 | Any run with no path B Tar Pit is byte for byte what it was before |
| R8 | It can be seen: a feathered enemy runs back for at least 60 ticks (one second) at no less than its own walking speed |

**Second change, after the first build.** With the barrel feathering whole
crowds, only 8 of 20 levels still passed the campaign gate and Free play's
shape targets failed, and the only numbers that came close shrank the run to
10 px, which nobody would see. So the barrel is left exactly as it is and
feathers come from the Tar Pit's second path alone. The gate's three bots
never buy that path, so their runs do not move. The barrel targets (R2a to
R2c) are dropped: measured, the barrel is already worth casting (4, 3 and 4
lives better than leaving its turn unused); it only loses to Fire Arrows.
A barrel that feathers a whole crowd needs the levels retuned, which is
Kyle's call and a later milestone.

R2 was first written as "the barrel policy matches the policy that skips
it on every map". That cannot be met: skipping the barrel gives Fire Arrows
every turn, which ends on 17 and 20 lives on Meadow and Riverbend, above the
Free play ceiling of 15 that the standard policy must stay under. Fire
Arrows every turn stays the stronger lives policy on those two maps; evening
that out needs a Fire Arrows change, which is not in this milestone.

If R4, R5 or R6 cannot be met by tuning tar and feather numbers alone, the
implementer stops and reports; level data and target windows are not moved
to make this pass.

### Look and sound

A feathered enemy shows it in all three looks (Classic, Painted, and the
showpiece switch): feathers on the body, a puff when it happens, and the
sprite facing the way it runs. A flinch is visible. All motion is on the
pausable clock. One short synthesized sound for the puff if the sound code
makes its sounds in code; no audio files.

### Not in this milestone

New towers, enemies, maps or levels; a new special; a hero; the castle
wall; the Daily Writ; turncoats; gold-stealing collectors; a level editor.

## Milestone 50: the town's answer (feather barrels in Act Two)

Kyle chose a crowd-feathering Tar Barrel on 2026-11-24 ("Yes, retune
levels") and, after two builds showed it could not fit Free play without
rebalancing Free play, chose to keep it to Act Two: "We'll keep it act two
for now, if we decide that it should be done later then we can group it in
with other items at that time."

### The rule

- On levels 11 to 20 the town has **feather barrels**: a Tar Barrel tars and
  feathers every enemy it lands on that can be feathered, so a whole crowd
  runs back. It still leaves its tar.
- It is a rule of the level, held in level data the way taxes are, and the
  level card says so. The King has his taxes; this is the town's answer.
- A feather barrel costs more: the shared special charge takes longer to
  come back after one, and the run it causes may be shorter than a Feathers
  tower's (never under the 60-tick floor). The button shows the real wait.
- Everything else from milestone 49 holds: once per enemy, bosses never
  run, flinch, a Feathers tower feathers enemies standing in tar.
- **Levels 1 to 10 and Free play do not change at all.** There the Tar
  Barrel is exactly what it is today, with today's wait.

### Words (coordinator)

| Where | Text |
|---|---|
| Level card, levels with feather barrels, in the town's blue | Town's answer: Tar Barrels feather crowds. |
| Tar Barrel's line on those levels | Feathers a crowd. Next special in 51s. (The number is built from the wait in the data. First written as "Tar and feathers. Enemies caught run back.", which hid the cost.) |
| Second tip line on the first Act Two level that allows the barrel | After a feather barrel, specials take 51s to return. (Number from the data.) |
| Tip on the first Act Two level that allows the barrel | Drop a Tar Barrel on a crowd and they run back. |
| Tar Barrel's line and the level 5 tip everywhere else | Unchanged |

### What may move

1. The feather barrel's own cost: the wait after it (today's refill up to
   three times as long) and its run length (60 to 88 ticks).
2. Levels 11 to 20: starting gold, health scale and health growth within
   15% of today, then wave contents if needed.

Not to move: anything on levels 1 to 10 (including the 0.987 health scale
tried on level 9, which goes back to 1), Free play in any form, both Tar
Pit paths, the Feathers tower's run and flinch, every other tower, enemy
and special, the rules of taxes and feats, star lines, the 20 lives.

### Targets (each a test that can fail)

| Label | Target |
|---|---|
| C1 | On a feather-barrel level one cast feathers every enemy in its radius that is not a boss and not already feathered; none twice. On any other level and in Free play a cast feathers nothing |
| C2 | Worth casting: on each of levels 11 to 20 that allows the barrel, the good bot ends at least 1 life or a star better than the same play with the barrel's turns unused, or already ends on 20 lives. (First written as 2 lives. Lowered once, by the coordinator: four of the levels that gained 1 give their third star for using no specials, so a barrel worth a little there is right. A barrel worth nothing, as on level 20, still fails.) |
| C4 | Free play is untouched: every Free play output and the locked report are byte for byte as on main |
| C5 | The campaign gate passes on all twenty levels, every label |
| C6 | Fair for a person: the good and person-like bots with every Tar Pit on Feathers and the barrel preferred end no more than 4 lives above the unmodified good bot on any level and win no third star it does not |
| C7 | Levels 1 to 10 are byte for byte as on main for every bot. Every changed number on levels 11 to 20 is listed old and new |
| C8 | The finale holds: on level 20 the good bot ends within 2 lives of today |
| C9 | The wait after a feather barrel is longer than after any other special, the button shows it, and an ordinary Tar Barrel on levels 1 to 10 and in Free play keeps today's wait |
| C10 | The card says it: every level with feather barrels shows the town's answer line, no other level does, and it fits at 390x664 and 390x844 with one and two taxes, in the fixed-metrics and wide-text modes |

If these cannot all be met, the implementer stops and reports.

### What the first two builds found (kept for the record)

At full strength and today's wait the crowd barrel lifted Free play's
standard run from 14, 11 and 14 lives to 21, 15 and 22. With a 50-second
wait and a 63-tick run the campaign could pass on all twenty levels by
moving ten levels' numbers, with level 10 three lives harder. Free play
could not: the best trial moved Hard's health by 16% and 51% and still
missed 7 of 91 targets.

### Later, if Kyle wants it

Feather barrels everywhere, which needs a Free play rebalance. Kyle: group
it with other items at that time if it makes sense.

### Not in this milestone

A Fire Arrows change; new towers, enemies, maps or levels; the hero; the
castle wall; the Daily Writ; turncoats; gold-stealing collectors; a level
editor.

## Act Three: the Siege (direction, Kyle, 2026-11-24)

Kyle agreed a third act of new levels in which the town holds an old
fortress: a castle wall as the last defence, then a hero the player moves.
Acts One and Two and Free play stay as they are. His words on the look:
"The look should be the opposite of modest, I would like for this to be a
grand, in depth, high quality aspect of the game. It will be out of place,
and ... if I have to concede quality for this aspect then that's ok". He
showed two reference images for the general idea only: a towering gothic
castle, spires on spires, a storm sky, lit windows.

Agreed in outline:

- **The wall:** a gate at the town end with health; enemies stop and hit
  it; gold repairs it between waves; when it falls every tower fires faster
  for a short time, once, and after that leaks cost lives as today.
- **The hero:** the Captain. Tap him, tap the road; he walks there, blocks
  and fights, and returns after a wait if he falls. One ability on a timer.
  No levelling or gear at first; built so other heroes can follow.
- **Behind the wall:** Kyle's larger idea is "almost another game, where
  you defend from behind the wall, and use weapons that stay behind the
  wall and come out in front of the wall". Act Three carries as much of
  that as the present rules allow (tower spots on the battlements, the
  Captain and Guards coming out of the gate, roads meeting at the gate) and
  is the prototype for it. **A full wall-defence mode is the candidate for
  version 2,** not built here.
- **Order:** the castle's look first, then the wall rule and the first
  siege levels, then the Captain.

Coordinator's assumptions, Kyle told and free to change: the fortress is
the town's refuge, not the King's castle; the tone stays right for
children (storm and drama, no horror).

## Milestone 51: the Old Keep (a look spike)

One Act Three map with the full castle, for Kyle to judge on his phone
before any rule depends on it. Art is the largest risk in Act Three and the
part Kyle cares most about.

### What is built

- A new map, **the Old Keep**, reached only by a hidden switch
  (`?keep=1`, straight into the level). It is not on the level map, not in
  Free play, saves no stars or progress, and is outside every balance and
  gate measure.
- It plays with today's rules: a road climbing to the gate, a short fixed
  list of waves from existing enemies, existing towers on marked spots
  (some on the wall-walk, as a hint of what comes), 20 lives. No wall
  health, no hero, no new rule of any kind.
- **The castle is the point.** Our own design from the mood Kyle showed,
  not a copy of any existing castle, game or picture: a gothic keep with
  many spires at different depths, buttresses, tall lit windows, a
  gatehouse with a portcullis, a curtain wall with battlements, stairs or
  a bridge to the gate. Made by Blender scripts in `scripts/art/`, like the
  rest of the painted art.
- **Depth and motion:** layers that shift against each other as the view
  moves; a dusk storm sky with drifting cloud; lightning that lights the
  castle for a moment; windows and torches that flicker; banners that
  move; fog low on the road; embers or rain. A slow drift of the view at
  the start, from the spires down to the road.
- **Portrait first.** At 390x844 the castle fills the top of the screen
  and the road climbs to it. On tablet and desktop it must also compose
  well; the phone decides.

### Limits

- With the switch off, nothing changes: no pixel, no request, no byte of
  any sim output. The keep's art loads only when the switch is on.
- The keep's art is at most 8 MB; the built site stays under its 20 MB
  budget.
- It holds the frame rate: the showpiece's quality governor (or the same
  idea) drops effects before frames. Numbers reported at phone size with
  `?perf=1`, with 40 enemies on the road.
- All motion on the pausable clock; frozen and silent under `?test=1`.
- Only own-script art, listed in `assets/MANIFEST.md`. No downloaded or
  generated images.
- Tone: grand and stormy. No skulls, gore or horror.

### Evidence

Stills at 390x844, 390x664, tablet and desktop, with the road and HUD in
frame; close-ups of the keep; a lightning frame; and a screen recording of
about 15 seconds on the phone size. A table of what the governor drops
and the frame times.

### Not in this milestone

The wall rule, repair, the last stand, converging roads, the Captain, Act
Three levels on the level map, story text, sound, any change to Acts One
and Two or Free play.

## Milestone 52: the wall (Act Three, the first siege levels)

Approved by Kyle on 2026-11-25 ("Approve, start"). The castle of milestone 51 becomes a place the player defends.
Built in three parts, each checked before the next, by `gpt-6.2-sol` while
Astra is paused.

### The rules

- **The gate.** Near the end of the road stands the castle gate, with
  health set by the level. Behind it is **the yard**: a last stretch of
  road, set by the level, up to the keep's door, where the road ends. (Added
  after part a: with the gate at the very end, everything held at it leaked
  on the tick after it fell, and the last stand could save nothing.) Ground enemies that reach it stop and hit it, using the
  rule the Barricade already has. While it stands they cost no lives.
- **Flyers go over.** Royal Harpies ignore the gate and cost lives as they
  do today, so the sky still has to be defended.
- **Repair.** Between waves the player may spend gold to mend the gate, in
  steps, up to full. Not during a wave. A last step smaller than a full
  one costs in proportion, and the control shows the price the player will
  pay.
- **The last stand.** When the gate falls, once in the level, every tower
  fires faster for a short time, while the enemies that were held cross the
  yard. Any that reach the keep's door cost lives as today. A fallen gate cannot be rebuilt in that level.
- **High ground.** Tower spots on the wall-walk give a little more range.
  That is the first piece of "weapons behind the wall".
- **Roads that meet at the gate.** A map may have more than one entrance;
  each group in a wave names its road. New rule work: today every map has
  one road.
- **Stars.** One for winning, two for 12 lives or more, as now. The third
  star in Act Three is a feat: **Unbroken** (win with the gate standing) on
  some levels, **Not a nail** (win without repairing) on others, so that
  repair is not always the answer.

Added on 2026-11-25 from an outside creative review (Claude Opus) that Kyle
asked for; he took the coordinator's recommended set ("Yes get started on
those you recommended"):

- **Pillow windows.** On levels that have them, the keep's lit windows are
  the townsfolk's bedrooms. Tap a window during a wave and a feather pillow
  is shaken out, after a pot of tar: every enemy on the stretch of road
  below it is tarred and feathered, by the usual rule (once per enemy,
  never a boss), as a feather barrel does. Each window works once in the
  level and then goes dark. (First written as "every tarred enemy"; two
  windows then feathered seven enemies and changed no score.)
- **The Final Notice.** One new enemy: a battering ram in the shape of a
  giant rolled tax notice. Slow, and it does heavy damage to the gate and
  little else. It can be tarred and feathered like any walker, and when
  feathered it rolls back down the road.
- **Two siege taxes,** in the King's voice, at most one on a level:
  **Quartering** (a Redcoat is billeted on one wall spot, which cannot be
  built on until the player pays him off) and **Royal Survey** (the wall
  spots named on the card, one or more, are closed for the whole level;
  first written as one spot, which the good bot simply built around).
- **Which road.** Before each wave the player is shown which road each
  group will take.

### The levels

Five levels, 21 to 25, all at the Old Keep, opened by winning level 20.
Feather barrels carry over from Act Two. The `?keep=1` switch is removed
once level 21 exists. One new thing a level, so nobody has to learn it all
at once:

| Level | Name | New here | Roads | Sky | Third star |
|---|---|---|---|---|---|
| 21 | Rent Overdue | The gate, repair, the last stand, high ground | East | Dusk | Unbroken |
| 22 | Feather Beds | Pillow windows | West | Dusk | Not a nail |
| 23 | Both Roads | Two roads, and the Royal Survey | Both | Night storm | Unbroken |
| 24 | Quartering | Quartering | Both | Night storm | Not a nail |
| 25 | The Final Notice | The ram, then King Grumblemaw | Both | Dawn | Unbroken |

### Words (coordinator)

The King's notice on each card, and the town's reply on a win:

| Level | The King's notice | The town's reply |
|---|---|---|
| 21 | You hide in my grandfather's keep. The rent is overdue. So is the tax on the rent. | We never signed the lease. |
| 22 | I hear you sleep soundly in there. Sleep is now taxed, by the hour. | No vote, no tax. Have some feathers. |
| 23 | Who built those roads? I did, with your gold. My surveyor has condemned your wall. | We paid for the roads. Walk home on them. |
| 24 | A soldier of mine will lodge on your wall. Feed him, and thank me for it. | No quarter without consent. He bunks with the Trolls. |
| 25 | Final notice. Pay what you owe for the privilege of being ruled. | Taxation is theft. Returned to sender. |

Voice, from Kyle (2026-11-25): angrier at the government, "think Boston tea
party stuff", leaning into "taxation is theft" with a libertarian, agorist
vibe. Kept comic and clean for children: the King is pompous and grasping,
the town is dry and unbowed; consent, votes, who paid for the roads, no
quartering. No real people, parties or flags. The first versions of these
lines (milder) are in the git history.

Story lines for the act (coordinator, same voice):

| Where | Text |
|---|---|
| Level 20's close, once Act Three is open (it replaces the campaign ending there) | He will be back, and he is bringing the army. |
| Act Three broadside, the King | No more notices. The King marches on your town with his whole army. |
| Act Three broadside, the town | We moved to the Old Keep. The tea went in the moat. |
| The campaign ending, after level 25 | The King rode home in a tarred and feathered carriage, unpaid. The town kept its gold and opened a market with no stamps. Taxation is theft. |
| Act names | Act Three, Act III |
| Road names in the wave banner | East road, West road |

**Act Three stays behind a switch (`?act3=1`) until Kyle has played it and
says to open it.** With the switch off, the level map, level 20's ending
and saved progress are exactly as they are today.

Rule lines on the card ("In force", built from level data where they hold
a number): `Royal Survey: N wall spots are closed.` (N from level data; `one wall spot is` when N is 1) and
`Quartering: a Redcoat holds a wall spot until paid NN gold.` The town's
line where windows exist: `Town's answer: tap a lit window for feathers.`
Feat lines: `Third star, Unbroken: win with the gate standing.` and
`Third star, Not a nail: win without a repair.` The ram's name in previews
is `Ram`; its full name is `The Final Notice`. Tips for each new thing, at
most three a level and 61 characters each, are the implementer's to draft
in this voice and the coordinator's to approve.

### The parts

| Part | What | Checked by |
|---|---|---|
| 52a | The gate, the yard, repair, the last stand and high ground, on one road, with bots that can repair. Sim and a plain HUD only. **Done** | Sonnet, then CI |
| 52b1 | New rules, each with tests and a plain control: roads that meet; pillow windows; the ram; Quartering and Royal Survey; Not a nail; which road each group takes, as data | CI of its own tests; verified with b2 |
| 52b2 | Levels 21 to 25 as data, with the words above, tuned against the targets; the level gate extended to Act Three; bots that use windows and pay off the Redcoat | Sonnet, then CI |
| 52c1 | Screens: a third sheet on the level map, level cards, the act's broadside, road banners before a wave, the gate HUD in its final form, and the view settling lower when a wave starts so the road has the screen | verified with c2 |
| 52c2 | Art and sound: the gate's damage shown on the gate itself; enemies drawn larger at the gate and in the yard; pillow windows; the ram; the billeted Redcoat; mortar shells on keep levels drawn as rolled notices; the ending in which King Grumblemaw's carriage is tarred and feathered; a siege drum that quickens as the gate weakens, a creak and a bell, made in code; and the castle's open look items (a starker lightning frame, richer ground, the desktop and tablet composition, the painted gatehouse lined up with the gate's place in the rules) | Sonnet, then CI, then Kyle's phone |

### Targets (each a test that can fail; numbers are the implementer's)

| Label | Target |
|---|---|
| W1 | The gate matters: with the gate's health halved the good bot ends at least 2 lives or a star worse on every Act Three level |
| W2 | Repair matters: the good bot with repair forbidden ends worse on at least three of the five levels, and repair is never so cheap that the gate cannot fall |
| W3 | The last stand is a rescue, not a plan: the good bot wins every level without the gate falling; the person-like bot loses the gate on at least two levels and still wins them |
| W4 | The sky matters: on every level with Harpies, a build with no tower that can hit flyers loses lives while the gate stands |
| W5 | Unbroken is earned: the good bot earns it on every level when it plays for it; the person-like bot earns it on at most two |
| W6 | Each road matters: on a two-road level, leaving either road undefended loses the gate, or costs the good bot a star or at least 6 lives. (First written as "loses the gate" only. On a gate level an undefended road costs lives before it costs the gate, because flyers go over; the verifier judged the intent met and the wording wrong.) |
| W7 | Act Three is a step up: the person-like bot's mean lives fall at least 1.5 from Act Two's |
| W8 | Nothing else moves: levels 1 to 20 and Free play are byte for byte as before for every bot; Act Two's difficulty step is unchanged |
| W9 | The existing level rules hold on levels 21 to 25 (two-star lines, margins under nudges, feats under nudges, sensitivity, variety, fairness for a feathers-leaning player), with three measures restated for levels that have a gate, because a standing gate holds every ground enemy and lives stop measuring strain: **(a)** the finale band is on the gate, not on lives: on level 25 the good bot's gate falls to between 5% and 30% of its health at its lowest; **(b)** the gap rule is "the person-like bot wins every level with at least 8 lives, also under the nudges", in place of "within 6 lives of the good bot"; **(c)** no single tower type earns more than one star on levels 22 to 25; level 21 is exempt as the act's teaching level, as levels 1 to 10 are |
| W10 | Windows help and are not needed: on level 22 the good bot ends at least 2 lives or a star better using them than not, and still wins without them |
| W11 | The ram is a gate problem: on level 25, ignored, it breaks the gate; tarred and feathered in time, it does not |
| W12 | Each siege tax bites and can be lived with: on its level the good bot ends worse with the tax than without, and still earns two stars |
| W13 | Not a nail is earned: the good bot earns it when it plays for it, the person-like bot on at most one of its two levels, and repairing forfeits it |
| W14 | One new thing a level: no level introduces more than the table above says |
| W15 | A gentle first siege: on level 21 the person-like bot earns two stars, and no single wave costs it more than 4 lives |
| W16 | No traps: a window tapped with nobody on its stretch to feather stays lit; on a Not a nail level the Repair control says it costs the third star before the first repair; and on those levels declining to repair costs the person-like bot lives, so the choice is real |
| W17 | The targets are in the test run: `npm test` runs W1 to W16 on levels 21 to 25 and fails if any passing target stops passing; any target still missing is listed by name in one place and the run fails if that list is wrong in either direction |

### Not in this milestone

The Captain; opening and closing the gate to send troops out (the outside
review argued for building that before the Captain; Kyle has not decided);
a full wall-defence mode (version 2); walls or gates in Acts One and Two or
Free play; new towers; any new enemy other than the ram.

### From the review, kept for later (not scheduled)

Saved runs that replay exactly, as one foundation for tuning stars on real
children's play, a Play the King mode, the test bots as rivals on the level
card, a retry of the last wave, and the Daily Writ; a bait purse special;
naming your town; lightning on a posted timetable; a level where lives are
gold; the repair price shown in tower terms. Kyle is rereading the full
list and may add from it.

## Milestone 53: the owner's link

Kyle (2026-11-25): "let's do the owner link so I can test out whatever I
want when I want." He was stuck on level 16 and could not see Act Three's
map, cards, broadside or ending, which need level 20 won.

- Opening the game once with `?owner=1` turns owner mode on for that
  device and it stays on (also in the installed home-screen app) until
  `?owner=0`. A small "Owner" mark shows on the title so it is never
  mistaken for a normal game.
- In owner mode every level, 1 to 25, is open on the level map, and Act
  Three is shown. Play is normal; stars and feats earned are saved as
  usual.
- Owner mode never writes an unlock: turning it off shows exactly the
  progress really earned, and Act Three hides again unless `?act3=1`.
- An owner page (from the "Owner" mark) to see things again without
  replaying to reach them: each act's broadside, the level 10 and level 20
  closes, the campaign ending, and each level's tips; and to reset "seen"
  flags for the session only.
- With owner mode off, nothing a player can reach changes, and the
  switch-off check in CI covers it.

Not in this milestone: changing levels, balance or look; anything a
player without the link can see.

## Milestone 54: three directions for a fresher look (mock-ups only)

Kyle (2026-11-25), after a brief look at the levels: "it looks like clunky
and old, can we start on making it smoother and like new age-ish? I'm not
sure what to call it but let me know what you think we should do about the
look."

No game code changes. Three directions are shown as pictures on a real
level, so Kyle can choose by eye before anything is rebuilt:

| Direction | The idea |
|---|---|
| A. Clean | Modern mobile: rounded shapes, soft translucent dark panels, a clean sans type, icons before words, thin lines, no wood or parchment |
| B. Fine print | The 1776 identity kept but refined: cream paper and ink, hairline rules, generous space, a smooth serif, rounded cards, soft shadows; period flavour without the heavy frames |
| C. Bold | Bright and playful for children: big rounded buttons, chunky icons, strong colour, bouncy shapes |

Each direction shows the same four screens at 390x844 and one at 960x580:
a level mid-wave with the HUD and build bar; the tower upgrade panel; a
level card; and a result. Each also restyles the small things that date
the look most (tower spots, health bars, range rings, the special button,
number labels) and shows one tower and two enemies redrawn at higher
resolution with smoother shading beside the current ones. A short note per
direction says what it would cost to build and what it would do to
readability on a phone.

What stills cannot show, described in words for each direction: how
things would move (easing, panel transitions, hits, counters).

After Kyle picks: a look spike on one level behind a switch, as the
showpiece and the Old Keep were done, before anything is restyled across
the game.

## Milestone 55: a new interface, behind a switch

Kyle chose from the milestone 54 directions (2026-11-25): "let's do the A
and B you mentioned, start with the buttons and menus and then move into
the characters and towers." The mix, proposed by the coordinator and
reached independently by the mock-ups' author: **A (Clean) while you
fight, B (Fine print) when you read.**

- **In a level, A:** the status block, taxes and preview, the build bar,
  the tower panel, the special and wave controls in soft dark panels with
  rounded shapes, a plain sans type from the device (no font is
  downloaded), and icons beside short labels. Tower spots, health bars,
  range rings and hit numbers restyled to match.
- **On paper, B:** level cards, results, and later the level map,
  broadsides, tips and the title, on cream paper with ink, hairline rules,
  rounded cards and the Caslon type the game already has. This is where
  the King's notices live.
- **It moves:** panels arrive and settle, buttons answer a touch, a hit
  flashes and lifts its number, gold and lives roll to their new values.
  Nothing shifts the layout. All of it on the pausable clock in a level,
  still under `?test=1`, and reduced for players who ask for less motion.
- **Behind `?ui=new`** until Kyle approves it on his phone. With the
  switch off every pixel is as it is today. The old interface is removed
  only on Kyle's word.

### Parts

| Part | What |
|---|---|
| 55a | In a level (Acts One and Two and Free play, all three looks): everything in the first two mock-up screens. Plus the level card and the result screen. Phone, tablet and desktop |
| 55b | The rest: the title, the level map, tips, broadsides and endings, the owner's page, pause and settings; and Act Three's own controls (gate, repair, road banners, windows, taxes) |
| 55c | Verification by Sonnet, Kyle's phone, then the new interface becomes the default and the old one goes |

After this milestone: characters and towers redrawn at a modern phone's
sharpness (the milestone 54 comparison sheet), as Kyle ordered them.

### After Kyle's first look on his iPhone (2026-11-26)

Kyle: "it's a great start although I feel like each aspect of it needs a
bit of improving ... some of it needs a slight adjustment for spacing ...
I like the direction ... continue restyling the rest of the pages, make
the adjustments and if it needs a decision then tell me what our options
are visually." He sent three screenshots from Safari. The coordinator's
reading of them, as the polish list (part 55a3, before 55b):

- **Safari's real screen is short.** With its bars showing, the page is
  about 390 by 656 CSS px, not 390 by 844. Every phone check also runs at
  that size, and the look is tuned for it first.
- **The board is small and letterboxed:** about 227 px wide of 390, with a
  dark band down each side. The ground is to run to the screen's edges
  (painted terrain beyond the playable board, no dark bands), and the
  status block and dock are to be compact enough at this height that the
  board is clearly larger than it is now.
- **The status block's spacing:** the level name touches the panel's top
  edge; mute and pause float between rows; the wave dots are lost in a
  corner. One even padding, a clear top row (name, mute, pause), the three
  numbers, the preview.
- **The dock:** the towers' pictures are tiny and clipped at the top of
  their cards. Larger pictures, names that read, the lock and the price
  placed with care.
- **Tower spots** are now too faint to find on the grass.
- **The level card** is narrow with half of it empty on a level with few
  rules, its map picture is bare (no town, no trees), and the Back button
  is a heavy box beside a light caption. A wider card that sizes to its
  content or uses the room, the real map art, and a lighter Back.

### Sharper pieces (Kyle: "slight upgrade now")

Kyle: "the one change we do need is how the pieces look, that needs a bit
of an upgrade ... I lean slight upgrade now but don't want to get bogged
down by that." Slight means: the same towers and enemies, the same poses,
rendered from the existing models at a phone's real sharpness with
smoother shading, as milestone 54's comparison sheet showed. No redesign,
no new animation. Behind `?ui=new` with the rest. Decoded art on a phone
stays within budget.

### Rules that carry over

Every existing check on the interface also runs with the switch on, for
the screens a part covers: the 11 CSS px minimum label size with its
margin, touch targets of at least 44 px, containment, overlaps, the
fixed-metrics and wide-text modes, tips naming controls by the labels
shown. Icons are drawn by the project's own code or scripts; no icon set
or font is downloaded. Frame cost is no worse than today's.

### Not in this milestone

Any change to rules, levels or balance; new sprites (next milestone);
direction C.

## Milestone 57: seat the Old Keep in its ground

Kyle, playing levels 21 on (2026-11-26): the castle "looks kind of stuck",
confirmed as pasted on. The castle and gatehouse are modelled and lit in
Blender; the crag and roads are painted flat; nothing joins them.

In scope, art and its layering only, on levels 21 to 25, both orientations,
both interfaces:

- The castle stands on rock that belongs to the ground: no see-through
  band, no base cut off in mid-air.
- The gatehouse stands on the road, with the road visibly entering it.
- Contact shadow under the castle and gatehouse; warm light from the
  windows, torches and braziers falls on the ground beside them.
- The ground near the castle is shaded so the two ways of drawing meet
  gradually, not at a line.

Not in scope: the board, roads' positions, tower sites, the castle's
design, wording, the interface, rules, sound, motion in the castle. No new
tools. Art caps (60 MB, 70 MB at the Old Keep) and the 20 MB size budget
hold.

Evidence: before and after pictures of levels 21 to 25, wide and portrait;
memory peaks; the full checks. Kyle judges the pictures.

## Milestone 58: Act Three is hard to read (mock-ups only)

Kyle, after playing level 21 on his phone (2026-11-27): "I'm only able to
place the weapons in certain places and it's not obvious what to do. It
will confuse others, so we need to make the path easier to place the
towers and easier to see the enemies. The castle also still looks bad ...
it looks like a photoshopped picture is pasted on another photo, and then
it looks like the enemies are just sitting stuck in front of the bad
picture of the castle."

No game code changes. Three directions are shown as pictures of level 21,
so Kyle can choose by eye before anything is rebuilt:

| Direction | The idea |
|---|---|
| A. Castle behind | The castle becomes distant scenery: smaller, higher, hazed and darker. The ground takes most of the screen and is calmer and lighter, so the road, the spots and the enemies are what the eye finds |
| B. One view | The keep redrawn from the board's own overhead angle in the ground's painted style, as the maps of levels 1 to 20 are: a wall across the top with the gate in it. One picture, one light |
| C. Relit | The castle kept as it is. The ground relit to agree with it: the same warm light, shadows the castle casts on the ground, the same sharpness and contrast |

Every direction also shows the same fixes for reading the board:

- Tower spots that say "build here" before the first tower is placed, and
  spots on the wall-walk that read as different from spots on the ground.
- Enemies that stand out from the ground (a rim or outline, a shadow
  under each) at a size that agrees with the gatehouse.
- The crowd held at the gate drawn so it reads as a queue of separate
  enemies, not a stack.
- The gatehouse at a size and angle that agree with what stands around it.

Each direction shows three pictures beside today's: level 21 before the
first wave and with wave 1 held at the gate, both at 390x656 with the new
interface, and wave 1 at the gate at 1280x800. A short note per direction
says what it would cost to build, what it does to the art memory caps, and
what it gives up.

### Kyle chose A before the pictures were made (2026-11-27)

"Yes I agree let's go with A." He played with the new interface. The
three-direction pictures were stopped; B and C are not drawn.

- **Pictures of A only, at two strengths,** because how far to push the
  castle back is cheap to try in a picture and costly to try in the game
  (every castle plate is rendered again). A1: the castle about half its
  size, high on the screen, hazed. A2: the castle as a dark skyline band.
  The coordinator picks the strength, a detail inside the agreed
  direction, and sends Kyle the pictures; the build does not wait.
- **Then A is built on level 21,** with the four board-reading fixes, and
  after Kyle has played it, on levels 22 to 25. No second switch: Act
  Three is already hidden from players behind `?act3=1` and the owner's
  link, and a switch would double every check on these levels. The old
  look stays in Git.
- Rules, roads, tower sites, waves, wording and sound do not change.
  Levels 1 to 20 stay pixel-identical. The art caps hold.

## Milestone 59: the Old Keep on the board (direction C2)

Kyle, on level 21 with the castle pushed to the horizon (2026-11-27): "No,
this is a step back. What can we do to incorporate the castle and find a
happy medium?" Research (Claude Opus, `docs/review/m59`) showed the castle
can be rendered from the board's own angle and light, where it lands on
the map: its tower tops on the wall-walk spots, its stair at the road's
end, its shadow on the ground. Kyle chose **C2, the whole keep, compact**
(2026-11-28): "I think that's the right call."

In scope, art and its layering only, level 21 first, both orientations and
both interfaces:

- The whole keep, spires included, drawn from the board's angle and in the
  board's light, standing on the ground at the head of the board and
  casting its shadow there. One viewpoint and one light on the screen.
- The wall-walk build spots stand on its towers or walls. A wall joins the
  castle to the gate the enemies attack. The road ends at the castle's
  stair and door, not in a field.
- Everything milestone 58 fixed for reading the board stays: the ground
  and road, the build spots, the enemies' contour and shadow, the count at
  the gate, the towers' bases, the door kept visible. Its checks stay and
  pass.
- The castle covers no ground build spot and no enemy, and no more of the
  road than its last step at the stair.

Not in scope: the board, the road's path, spot and gate positions, waves,
rules, wording, sound, the interface's panels. `src/sim` is not touched.
No second switch. No new tools, no downloaded or generated imagery. Art
caps (60 MB, 70 MB on level 25) and the 20 MB size budget hold. Levels 1 to
20, Free play and levels 22 to 25 stay byte-identical until Kyle has
played level 21.

Then, on Kyle's word: levels 22 to 25, with storm and dawn, the pillow
windows (larger tap areas than the drawn windows), the west road where it
meets the wall, and Quartering and the Survey on the spot towers.

Evidence: pictures of level 21 from the game beside the C2 mock-up, at
390x656, 390x844 and 1280x800; memory and frame cost before and after; the
full checks. Kyle judges by playing it.

## Milestone 60: a 3D look (a spike on one board)

Kyle (2026-12-05): "I'm looking for a serious and legitimate upgrade to the
graphics", with the archers and swordplay of the older Lord of the Rings
games in mind; then "Yes, scope it". Today every figure is a Blender model
rendered to flat pictures, a few poses each. The spike asks one question:
does a board drawn in real 3D, with figures that move like people, look
enough better than Painted to be worth its download, its frame cost and a
second art pipeline? It is built to be judged and may be thrown away.

### What is built

- **A third look, `?look=3d`, by URL only.** Not on the title, not stored.
  Without it the game is byte-identical to today.
- **One board: Meadow, landscape.** A spike scenario on Meadow's board with
  Goblins only and the Longbow as the only tower offered. It is supplied as
  a fixture through the existing level types. `src/sim` is not touched; if
  the scenario cannot be made without touching it, the implementer says so
  and stops.
- **A second renderer beside Phaser,** in its own folder under `src/game`,
  drawing to its own canvas under a transparent Phaser canvas (as the Old
  Keep already does). It reads the same sim state each frame. Phaser keeps
  the interface, input and sound. One fixed, tilted camera; taps reach cells
  through that camera's projection, and the `cellToPage` test hook uses it.
- **The Longbow's archer, rigged:** a skeleton, with idle, turn to target,
  draw, loose and reload, timed from the sim's shots. Arrows fly an arc and
  land when the sim says they land.
- **The Goblin, rigged:** walk, hit and fall, with speed taken from the sim
  (a slowed Goblin walks slower, not slides).
- **The ground in 3D:** grass, the trail, trees and the town from the
  existing Blender models, one sun with real shadows, and distance haze.
- **Art is made as it is now:** by script in Blender, original designs,
  exported as glTF with Blender's own exporter. No downloaded or generated
  models.

### Limits

- **One new dependency, `three` (MIT).** Kyle, 2026-12-05: "Yes, add
  three." It loads only with `?look=3d`, in its own chunk. WebGL 2; WebGPU
  is not needed at this size.
- The spike adds at most 2.5 MB to `dist/` (17 MB today, budget 20 MB).
- The sim runs the same: a parity check plays the scenario in Classic and
  in 3D with the same inputs and compares the event record (as
  `scripts/art/m51SimParity.ts` did).
- No pixel baselines for the 3D look (a GPU does not draw the same pixels
  on every machine). A browser test proves it loads, draws something, ticks
  and takes a tower placed through `cellToPage`.
- All existing checks pass. Classic, Painted, the Old Keep and every
  screenshot baseline are unchanged.
- The phone is measured, not tuned.

### Evidence

- A 20-second capture at 1280 x 800, beside the same seconds in Painted.
- Stills at 1280 x 800 and 390 x 844.
- Frame time (median and 95th percentile) with 40 Goblins and 6 Longbows on
  Kyle's Mac and on his iPhone; memory; bytes added to the download.
- The cost in agent time and tokens of the archer and of the Goblin, as the
  basis for pricing a full cast.
- A link Kyle can play. Kyle judges by playing it.

### Not in this milestone

Other boards, towers or enemies; Act Three; the portrait layout; a title
option; any change to rules, waves, wording or sound. Swordplay: it needs
soldiers who meet enemies on the road, a rules change that is Kyle's to
choose separately. Armies of thousands and a moving camera wait for the
verdict on this spike.

### Not decided (Kyle)

- Whether a later full cast may use bought or generated models. The spike
  does not need them.
- When it runs. It touches none of milestone 59's files and can be built in
  its own worktree while level 21 is being played.

Then, on Kyle's word: the 3D look on more boards; or the rigged figures
rendered back into Painted's pictures, for smoother motion with no new
renderer; or stop.

### Result (2026-12-05)

Built on `m60-3d-spike`; evidence in `docs/review/m60`. Kyle played it on
his Mac and his iPhone: "I like the way this looks better and I want to
proceed with this style"; on the iPhone, "basically smooth... it could use
improvements obviously but it was good overall." The 3D look goes on.
Not yet verified by a second model.

## Milestone 61: Meadow whole in 3D

Kyle (2026-12-05): "You're good to scope milestone 61." The spike showed
one tower and one enemy. This milestone makes Meadow a board that can be
played from start to finish in the 3D look, with every tower and every
enemy of Acts One and Two, on the phone as well as the Mac. It is still
reached by `?look=3d` only: Painted fell back to Classic on seven of ten
levels once, and a look is offered to players when it covers the boards,
not before.

### Before the build

- **Milestone 60 is verified** by a model other than its implementer:
  the checks, the parity record, the scope's limits and the listed
  differences. Findings are fixed first.
- **`@types/three` is added** as a development dependency (Kyle: "Yes, we
  can add what we need") and replaces the hand-written
  `src/game/look3d/three.d.ts`. No other dependency.

### Part a: the spike made sound

- The spike's flaws: health bars sit on their Goblins (placed through the
  3D camera); a tower placed with an enemy already in range draws its bow
  fully; the Loose clip matches the sim's time.
- **Portrait.** The board the portrait layout shows today, from a camera
  made for it, with taps reaching cells. Both interfaces.
- **The phone is tuned, with a number.** A `?perf=1` readout shows frame
  time on the device. With 40 enemies and 6 towers on Kyle's iPhone:
  median 16.7 ms, 95th percentile at most 33 ms. A lighter setting
  (shadow size, tree detail, triangles per frame) is chosen by the device's
  measured speed, not by its name.
- **Night is a change of light.** Levels that use the moon pictures in
  Painted are lit as night in 3D from the same models.

Kyle plays part a on his iPhone before part b starts.

### Part b: the towers

Musketeer, Cannon, Tar Pit, Mortar and Fire Pot join the Longbow. Each
has what its Painted pictures show, moving: crew or machine that turns to
its target, fires when the sim fires, and shows its shot in flight
(ball, shell, glob, flame) landing when the sim says. Every state Painted
shows has a 3D counterpart: upgrade levels and choices, range and
placement previews, the two specials, selling. The implementer lists
those states from `src/game/draw` and `src/game/fx`; the verifier checks
the list against Painted.

### Part c: the enemies and the town

Wolf, Troll, Shieldbearer, Harpy (in the air, with its shadow on the
ground), Grumblefoot and Grumblemaw join the Goblin, each rigged with
walk, hit and fall, and each slowed, burning or shielded where the rules
say so. The town shows its condition as lives are lost, and the coin sacks
and living-map details Painted has.

Then Meadow in Free play, and every campaign level on Meadow in Acts One
and Two, plays in the 3D look under the full rules. The spike scenario
stays as a test.

### Limits

- **Size (Kyle asked for a number; Fable chose it).** 3D files
  (`dist/assets/look3d/`) get their own cap of **10 MB**, checked by
  `npm run check:size`. Everything else keeps the 20 MB budget, now
  counted without that folder. This milestone uses at most 5 MB of the
  10. A player downloads the 3D files only in the 3D look.
- `src/sim` is not touched. The parity check grows to a full Meadow level
  with all six towers and every enemy kind.
- Art is made by script in Blender, original designs, exported as glTF. No
  downloaded or generated models.
- Classic, Painted, the Old Keep and every existing baseline are
  unchanged. Painted stays the default look (Kyle).
- No pixel baselines for 3D. Each part adds browser tests that can fail:
  every tower placed and firing, every enemy kind walking and falling,
  the portrait taps, the size caps.

### Evidence

For each part: captures at 1280 x 800, 390 x 844 and 844 x 390 beside
Painted; frame time on the Mac and, from Kyle, the iPhone readout; bytes
used of the 10 MB; tokens and time per model. Kyle judges by playing.

### Cost, estimated

The spike's figures cost about 150,000 tokens and 13 minutes each. Eleven
more models at that rate is about 1.7 million tokens for models alone;
the renderer work is on top and is not estimated.

### Not in this milestone

Riverbend and Switchback; Act Three and the Old Keep; a Look choice on the
title; any change of default; rules, waves, wording, sound. Swordplay, a
moving camera and large armies remain Kyle's to choose later.

### After Kyle's iPhone play of part a (2026-12-06)

"Its smooth, I like the change but it could be a little better." His
iPhone, portrait, full setting: 40 enemies and 18 towers, median 17.0 ms,
95th percentile 25.0 ms; 40 enemies and 30 towers, 18.0 and 29.0. The
target (40 and 6; 16.7 and at most 33) is met with room. Part a is built
on `m61a-meadow-sound`.

Kyle's choices, and what they change:

- **A figure study comes before the towers.** He asked at the start for
  realistic archers; the spike's figures are stylised low-poly. Before
  eleven more models are made, the archer is made a second time: real
  human proportions, more detail, textured clothing, at up to about three
  times the triangles. Both archers can be played side by side by URL
  (`figure=` in the query), and the phone numbers are read for each. Kyle
  picks the style on his iPhone; every later figure follows it.
- **Figures drawn larger than life, about 1.4 times,** in both layouts,
  switchable by URL in the same study (`scale=`), so the size is chosen
  from the phone and not from a picture. Footprints, taps and ranges do
  not change; a figure may not hide the cell behind it from a tap.
- **Two tracks at once (Kyle: "let's keep them both moving and do this
  right").** The cast (the study, then parts b and c) and the boards
  (milestone 62) are built at the same time by two implementer sessions in
  two worktrees, with this session as coordinator. The tracks own
  different files; `tables.ts` is the one shared file and each track adds
  only its own entries.
- While Kyle judges the study, the cast track builds what does not depend
  on it: the Tar Pit, the machines of the Cannon, Mortar and Fire Pot
  without their crews, shots in flight, and the upgrade, range, placement
  and special states.

Running two tracks on one Mac: the cast track tests on `PW_PORT=4173`, the
boards track on `PW_PORT=4174`, a verifier on `PW_PORT=4175`. The test
runner draws 3D in software, so only one full browser run goes at a time;
a session checks that no other is running and waits.

## Milestone 62: Riverbend and Switchback in 3D

Brought forward to run beside milestone 61 (Kyle, 2026-12-06).

In scope, on branch `m62-boards`:

- **Riverbend and Switchback as 3D boards:** ground, road, trees and
  scenery from the existing Blender builders where they exist, the town,
  and for Riverbend the river as water that moves and takes the light.
  Each is an entry beside `boards/meadow.ts`, with a landscape and a
  portrait camera that pass the camera test.
- **Playable with what exists:** each board runs the spike's kind of
  scenario (Goblins, Longbow) by URL, `?look=3d&board=riverbend` and
  `&board=switchback`, as a fixture through the existing level types.
  When the cast track lands, the boards take the full cast with no further
  work on the boards.
- Nothing buildable is drawn as water or road, and nothing drawn hides a
  build cell or the road from the camera, in either layout (a test).

Limits: as milestone 61's. `src/sim` untouched. The two boards together use
at most 2 MB of the 3D cap. The boards track does not edit figure models,
tower or enemy entries, or the cast track's files.

Evidence: each board beside Painted at 1280 x 800, 390 x 844 and
844 x 390; Mac frame times at both settings; bytes; a link for Kyle's
iPhone. Kyle judges by playing.

Not in scope: Act Three and the Old Keep; new towers or enemies; a title
choice; rules, waves, wording, sound.

## After the figure study, the boards and the towers (Kyle, 2026-12-06)

Kyle's decisions, in his words where quoted:

- **Figure style:** "stylised, but with bolder shapes, a thicker bow and
  brighter trim. Drop the realistic archer." Every figure follows this:
  the remade archer, the Musketeer, the crews, the Guards and the enemies.
  The realistic archer, its script and the `figure=` switch are removed.
- **Size:** "1.4x for figures AND machines, both layouts." It becomes the
  only size; the `scale=` switch is removed. Stands, footprints, taps and
  ranges do not change.
- **Interface:** "the new interface (ui=new) is the start of the direction
  I want, so build on that one, not the old bar."
- **How he wants to be shown work:** "Show me pictures or a link before
  anything large is built, and tell me what decisions you need from me."

The cast and boards branches are joined first (`m62-boards` into
`m61b-towers`), and all three tracks below start from the joined tip.

Milestone 61 goes on in the cast track: the Musketeer, the crews, the
enemies and the town (parts b and c), and now also the Barricade and the
Guards, which the first scope missed (the game has five specials).

## Milestone 63: the 3D look made handsome

Kyle listed these "in order of payoff". Each is shown to him as a picture
or a link, before and after, at 1280 x 800, 844 x 390 and 390 x 844, and
each holds the iPhone target (median 16.7 ms, 95th percentile at most
33 ms with 40 enemies and 18 towers) on the setting it runs on.

Cast track (figures, shots, effects):

1. **Silhouette and contrast,** so towers and enemies pop off the ground:
   the bolder figures, a darker contact under each, colours chosen against
   the grass and the road in day and night. Measured, not judged: a
   contrast figure for each tower and enemy against its ground, with a
   floor that a test holds.
4. (with the boards track) **Motion and feedback on figures:** a hit flash
   and the tar and burn tints on enemies, arrows that stick where they
   land and fade, a small shake on the Keg.

World track (the boards session):

2. **Lighting:** a warmer, lower sun and longer shadows, contact shadows,
   a rim light on figures; **night made readable** (a figure at night
   meets the same contrast floor as by day).
3. **Ground:** worn road edges, grass tufts, colour variation.
4. **Motion in the world:** swaying trees and grass, smoke from the town.
5. **Camera:** a slightly lower, closer landscape angle, "so less of the
   screen is unplayable forest". Shown first as pictures of the present
   angle and two or three candidates on all three boards; Kyle picks.
   Nothing may hide a build cell or the road, taps still reach cells, and
   the camera test holds for the chosen angle. Portrait is not changed
   unless the pictures show a gain.
6. **Bloom and a colour grade, on the full setting only,** "if the iPhone
   holds its frame time". Built last, behind a URL switch, with Kyle's
   iPhone readout deciding whether it stays.

Order of showing: the camera pictures first (they change what everything
else is judged against), then lighting, then the rest.

Not in this milestone (Kyle: "Leave zoom-ins and kill-cams out for now"):
a moving camera, zoom, kill-cams. Also not: rules, waves, wording; any
change to Classic or Painted.

Limits: as milestone 61's. No new dependency: bloom and grading come from
`three`'s own post-processing files or are written here. `src/sim`
untouched. 3D files stay under the 10 MB cap.

## Milestone 64: the new interface, made to feel good

A third track, in its own worktree, on the new interface (`?ui=new`) and
not the old bar. In scope, "the feel work":

- Press feedback on every control, with a click.
- Placing a tower: a thud and dust.
- A clear "can't build here": seen, heard, and not mistaken for a tap that
  did nothing.
- Gold that ticks up or down to its new figure.
- A pulse on Start Wave when it is the next thing to do.
- The Special button filling as it recharges.
- Panels that slide or fade in and out.
- The fault from part 61a: build-site markers showing over placed towers
  in the 3D look.

Shown first: a one-page list of each item with its timing and sound, and a
link where each can be tried, before the set is finished. Every sound is
made by the game's own sound code (`src/game/audio`), no sound files
brought in. Motion respects the device's reduce-motion setting. The old
interface, Classic and Painted keep working and their baselines do not
change; where the new interface has baselines, changed ones are listed
with the reason.

Held until the figures are settled (Kyle): the visual restyle and the 3D
tower icons. Not in scope: making the new interface the default (Kyle's
call, after he has played this); haptics, which iPhone browsers do not
offer to a web page; rules, wording.

## Milestones 66 to 70: a new Act Three and the Mountain Pass (Kyle, 2026-12-06)

Kyle: more levels on the three boards and one new board, a mountain pass
(a marsh causeway is kept for later). The Old Keep moves to last and
becomes the game's finale, redesigned separately; nothing more is built on
it until Kyle picks from `docs/review/finale-options/`. This lifts "no new
map types until later" for the Mountain Pass only.

### Campaign shape
- Acts One and Two, levels 1 to 20, and Free play stay byte for byte as
  they are (W8).
- Act Three, "the King's army marches": levels 21 to 25 on the three
  boards, then 26 to 30 on the Mountain Pass.
- Act Four: the Old Keep, renumbered 31 to 35, still behind its switch.
- The new levels live in their own list, not appended to `LEVELS`.
- Saved stars under 21 to 25 from the old Keep move to 31 to 35 once, by a
  marker field in the save, not a version bump (old builds drop saves of
  an unknown version). Only Kyle and testers hold such saves.
- Levels 21 to 30 stay behind `?act3=1` until Kyle has played them; then
  they open with a "to be continued" close at level 30.
- The Mountain Pass is campaign only; it is not in Free play.

### Levels 21 to 25
| # | Board | Name | Idea |
|---|---|---|---|
| 21 | Meadow | Requisitioned | Cannon and Mortar taken away |
| 22 | Switchback | The Embargo | No upgrades (`maxTowerLevel: 1`) |
| 23 | Riverbend | Audit Season | Grumblefoot in waves 3 and 5 and at the end |
| 24 | Meadow | Compound Interest | Ten short waves, health growing every wave |
| 25 | Switchback | Permits in Triplicate | Rationing with Window Tax |

Third-star feats: noLeaks, noSpecials, noLeaks, maxTowers 5, noSpecials.

### The Mountain Pass
A flat 30 by 15 board. Waypoints (0,416) (320,416) (320,352) (64,352)
(64,288) (320,288) (320,96) (736,96) (736,320) (960,320). A tarn (water,
416,192, 224 by 288), crags fenced off with `buildSites`, and high ground
(`highSites`, 1.1 times range) along the crest. Three places make it play
differently: the coil (three lanes 64 px apart with no build cell between
them, covered from the shelf above), the crest, and the gorge. The
implementer may move a waypoint or a rectangle by a cell where the checks
need it and says so.

| # | Name | Idea |
|---|---|---|
| 26 | The Climb | The coil against Wolf and Goblin packs |
| 27 | The Crest | High ground; Harpies ignore the coil |
| 28 | The Narrows | Curfew, partly won back on the crest |
| 29 | The Goat Track | Wolves take a second road that skips the coil |
| 30 | The Summit | Grumblefoot halfway, Grumblemaw at the end |

Feats: maxTowers 4, noLeaks, noSpecials, noLeaks, noSpecials. Level 29
needs `validLevel` to accept named roads off the Keep; if that grows past
a small change, it becomes a tax-pair level and the implementer says so.

### Milestones
| # | Work | Evidence |
|---|---|---|
| 66 | Campaign frame (four acts, Keep renumbered, save migration, title paging, tips) and levels 21 to 25 with their words | `checkCampaign` rules over 21 to 25; Act Three harder than Act Two; W8 tests unchanged and green; migration tests; `npm run sim`; browser run with the switch off unchanged |
| 67 | The Pass in the rules and in Classic | Map, grid and touch tests; Classic stills in three layouts, shown to Kyle |
| 68 | Levels 26 to 30 | `checkCampaign` over 21 to 30; a roads test for the Pass |
| 69 | ~~The Pass in Painted~~ Dropped (Kyle, 2026-12-08): a Painted player's Pass levels keep the Classic drawing | none |
| 70 | The Pass in 3D, after the 3D branches are merged | Camera and sight tests, Mac and iPhone frame times, bytes |

### Limits
New rule code only where named above. No new dependency. The 20 MB and
10 MB caps hold; about 2 MB of the 20 is free and the finale will want
some of it. A different model verifies each milestone.

## Milestone 71: two hidden helps (Kyle, 2026-12-07)

Kyle likes the difficulty of levels 21 to 30 and wants a cheat that is
"slick and has a small benefit", unlike the old unlock button. Two hidden
helps, the second reached only through the first.

**The coin purse.** In a campaign level, tapping the gold coin in the
header five times within two seconds finds a purse: 50 gold, once in that
level. A short line says so ("A purse in the grass. 50 gold.") with the
coin sound. Nothing on screen hints at it beforehand.

**Quick hands.** In a level where the purse has been found, pressing and
holding the Special button for one second while it is recharging makes it
ready at once, one time in that level. Before the purse is found the long
press does nothing. A short line says so.

Rules:

- Campaign levels only (1 to 35). Not in Free play, not in the Keep
  exhibition links, not in test mode unless a test asks for it.
- Both are sim actions on a tick, so a game stays deterministic and a
  replay holds. They do not set `state.cheated`; stars are earned as
  usual, and a feat that the help would make meaningless (for example
  "Not a penny" style gold feats, or a no-Special feat) is judged on what
  actually happened: purse gold counts as gold received, a quick-hands
  Special counts as a Special used.
- The balance gate and the test players never use them. Levels 1 to 35
  are unchanged in outcome for a game that does not use them, and every
  existing golden test passes untouched.
- Works in every look and both interfaces, by touch, mouse and keyboard
  (keyboard: no binding; the helps are found by touch or click).
- Each help records that it was used in the level's result, so a later
  milestone can show or count it. Nothing is shown on the level map now.

Evidence: unit tests for both actions (once per level, the order rule,
campaign only, feats judged on what happened, no change without use);
browser tests in both interfaces at a phone and a desktop size; the sim
report unchanged.

Not decided (Kyle): whether the purse's 50 gold is the right size; whether
finding the purse should stay unlocked across levels.

## Milestone 65: the 3D look as the default (Kyle, 2026-12-07)

Kyle's word, after playing the four boards in 3D on his iPhone: the 3D look
becomes the default, with the new interface and layout A, and the app
added to the Home Screen opens in it.

- **The Look choice.** The title's Look choice gains 3D beside Classic and
  Painted. 3D, the new interface and layout A (on a phone on its side) go
  together: a player who picks 3D gets all three. Classic and Painted keep
  the interface they have today, and their baselines stay unchanged.
- **The default.** A player with no stored choice (`tarpit.look`) gets 3D.
  A stored Classic or Painted choice is kept: only the title's choice
  writes it, as before. `?test=1` stays Classic, so existing tests are
  unchanged. `?look=classic|painted|3d` still applies for one visit.
- **The Home Screen app** opens in the 3D look by the same default; its
  start address does not change.
- **Where 3D cannot be drawn,** the game falls back without a dead end: no
  WebGL, or a 3D file that fails to load, gives Painted (and Painted's own
  fallback to Classic still holds). A board with no 3D yet (the Old Keep)
  plays in Painted with the old interface, and the choice stays 3D.
- **Offline.** The 3D files stay on the on-demand cache (not precached).
  Amended by Kyle, 2026-12-08: once the title is shown, and only when the
  look is 3D, WebGL 2 works, the service worker is active and the device
  does not ask to save data (`navigator.connection.saveData`), the game
  fetches the 3D chunk and every board's 3D files (Meadow, Riverbend,
  Switchback, the Pass) into that cache in the background. It never delays
  the title or a game start, never runs for a Classic or Painted player,
  and a failed fetch is silent (the fallback above still holds). So a Home
  Screen app installed from the title, before any game, opens offline in
  3D, and every campaign board plays offline in 3D.
- **Review switches** (`&layout=`, `&ui=`, `&perf=1`, `&grade=0`, the
  camera and `&was=` switches) keep working.
- `src/sim` is not touched.

### Evidence

Browser tests: a fresh player gets 3D, the new interface and layout A; a
stored Painted or Classic choice is kept; the title's choice switches and
is stored; no WebGL and a failed 3D load give Painted; the Old Keep plays;
the Home Screen start address opens 3D; installed from the title with no game played, an offline launch plays in 3D on every board; no prefetch for a Classic or Painted choice or with save-data set. Stills at 844 x 390, 390 x 844
and 1280 x 800 of the title and a level as a fresh player sees them. One
full browser run. Kyle plays the Home Screen app on his iPhone.

## Later milestones (order agreed, detail to come)

| # | Milestone | Idea |
|---|---|---|
| 36 | Tabletop-art spike | One tower, one enemy and one patch of map in the stop-motion tabletop style, rendered off the Mac, for Kyle to judge before any full art pass |
| 37 | Themed HUD | Replace the placeholder bar and panels |
| later | The Old Keep in 3D | After Act Three's look is settled (milestone 59) |

The game's theme is still loose (Kyle); milestones 31 to 34 do not depend
on it.

## Roles

Coordinator plans and writes no game code. Implementers: Claude Opus at
medium effort, or a cheaper model for mechanical work; Codex (rules in
`AGENTS.md`) while Kyle's Claude usage is short. Verifiers: Claude
Sonnet, always a different model from the implementer. Kyle plays and
approves.

## Later, not scheduled

A story mode (Kyle, third play notes). No new map types until later. Ideas
put to Kyle and not yet chosen: a second upgrade tier with a choice, stars per map and
difficulty, tower unlocks, a pause button and an enemy card.

## Out of scope for milestone 30

New towers, enemies or maps; a second upgrade tier; sound and new art;
saving a game in progress; any change to waves, call early or endless.

## Milestone 72: after the 3D default (Kyle, 2026-12-08)

Small follow-ups to milestone 65, approved by Kyle after pull request 76
merged.

- **The Look row on an upright phone.** With three look buttons the word
  "Look" sits against the left edge and nearly touches "Classic". On an
  upright phone the word is not drawn; the buttons keep their sizes and
  the 44 px tap minimum. Sideways and desktop are unchanged.
- **Browser tests the 3D look lacks:** sound and mute, pause, the horde
  caps, the tick rate, and the result screens (won and lost). Tests only;
  a fault they find is reported, and fixed here only if it is small.

Evidence: the paper-pages width sweep and the phone title picture; the
new 3D tests green on the Mac's GPU and on CI.

## The castle finale: pictures first (Kyle, 2026-12-08)

Direction already chosen: a tiered mountain citadel, one tier per level
(levels 31 to 35), in the 3D look. This step is pictures only: two or
three rough stills of one tier from the game's camera, sideways and
upright, built on `docs/review/finale-citadel/`. Kyle picks before
anything is built into the game. No game code, no new dependency, no
downloaded art.

## The citadel, tier one: level 31 (Kyle, 2026-12-08)

Kyle approved the target picture (`docs/review/citadel-stills/round-3/`,
take B1) and the build plan. This lifts "pictures only" for level 31.
Levels 32 to 35 stay the Painted Old Keep until each one's tier is built.

**Fixed by Kyle's approval:**
- Level 31 keeps its rules (gate, repairs, yard, 10 build cells, 4 of
  them high ground). Only the road, the cells' places and the numbers
  change. It gets its own map (`citadel`); `keepSite.json` is not edited.
- Classic and Painted players see the new level 31 in the Classic
  drawing, as on the Pass. Stars already earned on level 31 are kept.
- No real point lights: glowing flames and warm patches. The light
  setting drops spray, then foam motion, then flicker.
- Size: a shared citadel kit of at most 0.9 MB and at most 0.25 MB of
  its own pieces per tier, inside the 10 MB cap.
- Levels 1 to 30 do not change in outcome.

**Steps, each ending in something Kyle can see or play:**

| Step | Work | Evidence |
|---|---|---|
| C0 | Three throwaway spikes, nothing merged: (a) grey ground at three heights, a ravine and a bridge in 3D with taps landing on all 10 cells in both views; (b) brazier glow as lights against glow patches, frame times on the Mac and the iPhone; (c) today's level 31 waves on the new road through the Keep's test players | A link for (a); numbers for (b) and (c) |
| C1 | Tier one in the rules and in Classic; one "siege level" check in place of the Old Keep's name where it means a level with a gate | Map, grid, road and gate tests; levels 1 to 30 unchanged; Classic stills in three layouts |
| C2 | Level 31 tuned for the long road | `checkKeep` targets; numbers before and after; `docs/DESIGN.md` |
| C3 | Level 31 playable in grey in 3D: one ground-height module used by figures, shots, effects and taps; a shaped ground; a gate that stands and falls; the gate panel in layout A | Height and tap unit tests; builds on all 10 cells on phone and desktop; iPhone frame time |
| C4 | Round four of the pictures: the upright view, the ramp, all five tiers in one sketch, the shared kit list with bytes | Pictures to Kyle before C5 |
| C5 | Tier one's kit and art | Kit bytes in budget; sight and contrast tests; in-game still beside the Blender still |
| C6 | Moving water, glow and spray | Frame times on both settings; a short recording to Kyle first |
| C7 | 3D tests for the gate, repairs and result screens; verification by a different model; Kyle plays it | The checks in `CLAUDE.md` |

Kyle sees a picture or a link before C1, C3, C5 and C6.

## Milestone 73: Act Three opens to everyone (Kyle, 2026-12-08)

Kyle: levels open to the public when a group of them is finished, in
whatever way makes the most sense; no rush. Act Three (levels 21 to 30)
is a finished group in Classic and in 3D. It opens to every player
without `?act3=1`; Act Four (levels 31 to 35) stays behind the switch
and owner mode until the citadel's five tiers are built. Save migration
and title paging already exist (milestone 66). Evidence: a player with
no switch reaches level 21 after level 20 and cannot see Act Four; the
switch and owner mode still show Act Four; levels 1 to 20 unchanged.
The merge is Kyle's.

## Milestone 74: the wave reward cards (Kyle, 2026-12-08)

Kyle's iPhone, sideways, new interface: the three reward cards show a
picture and a name only. What each reward does is not shown (the effect
text is hidden when it does not fit), and each card has an empty square
in its corner (a keyboard key's box whose letter was hidden). He asked
for the panel to look better.

- **Faults first.** On every phone size, both ways up, each card says
  what the reward does. A touch device shows no keyboard key boxes; a
  device with a keyboard keeps them, and a box is never drawn without its
  letter.
- **Looks.** The cards join the timber, brass and parchment style of the
  sideways controls (milestone 63): a framed card, the reward's picture
  large enough to read, name, effect, and a clear pressed state. Two
  versions are shown to Kyle as in-game pictures, sideways and upright,
  behind a review switch, before one becomes the default.
- The held-reward chips and their detail box follow the chosen style.
- No rule changes: the rewards, their effects and when they are offered
  stay as they are. The old interface (Classic test mode) keeps its
  panel. Text comes from `src/game/names.ts`.

Evidence: pictures at 844 x 390, 667 x 375, 390 x 844 and 1280 x 800; a
browser test that every offered reward's effect text is visible and
inside its card at those sizes; no key box on a touch device.

## Milestone 75: a faster merge gate (Kyle, 2026-12-08)

Two days went to waiting on test runs. CI's runners have no GPU: 3D
tests that take seconds on the Mac take minutes there, vary nearly two
times between runs, and caused almost every failed run on pull requests
76 to 79 with no game fault found.

- **The 3D look's browser tests leave the merge gate**, except a small
  smoke set (the page loads and draws a frame; a tap builds on a cell;
  one reward card test; one Special; one portrait tap): chosen to finish
  in a few minutes on CI. The whole 3D project runs every night on CI and
  on demand, as the sweeps already do.
- **Before a push**, the whole 3D project is run on the Mac's GPU
  (`npm run` script for it; a few minutes). `AGENTS.md` says so.
- **Wall-clock comparisons leave the merge gate** for the nightly run:
  `e2e/keep-cost-phone.spec.ts` and any other test that compares measured
  times.
- A nightly failure is reported, not silent: the nightly workflow fails
  visibly, as today.
- No test is deleted and no assertion changed.

Evidence: the gate's jobs and their times on one CI run, before and
after; the nightly workflow run once by hand, with its result.

The rule that a pull request's branch must be up to date with `main`
before merging is turned off (repo setting; Kyle asked the coordinator
to change it). The `ci` check is still required.

## Milestone 76: the upright phone in timber and brass (Kyle, 2026-12-08)

Sideways, the phone's controls are timber, brass and parchment (milestone
63) and so are the reward cards (milestone 74). Upright, the header and
the dock are still the plainer teal panels, so the reward cards sit
between two styles. Kyle chose to restyle the upright screen to match.

- **Upright phone, new interface, in play:** the header (level, gold,
  lives, wave, next wave, sound, pause), the tower dock with whole-tower
  pictures, Special, Start Wave and the speed button, the held-reward
  chips, the tower's own panel (upgrade, sell, choices) and the pause
  panel, in the timber, brass and parchment of the sideways controls.
  Same controls, same places and sizes unless a size is below the 44 px
  tap minimum; nothing moves between the top and the bottom.
- **The held-reward detail box's text** goes from about 11 px to at
  least 13 CSS px on every phone size, both ways up.
- Pictures first: in-game pictures at 390 x 844, 360 x 640 and 430 x 932
  (in play, a tower selected, paused, a reward held), beside the
  sideways controls and beside today's upright screen, behind a review
  switch (`&upright=timber`), go to Kyle before it becomes the default.
- Not in this milestone: the title, the level map and the paper pages;
  desktop and tablet layouts; the old interface. No rule changes.

Evidence: the pictures; the existing upright tap, text-size and
no-overlap tests green in the new style; the 3D project on the Mac's GPU.


## The gate mends itself between waves (Kyle, 2026-12-10)

Kyle, after playing level 31 on the citadel: the gate should repair
itself with time, starting when a wave ends and stopping when it is
attacked again. It adds to the paid Repair; it does not replace it.

**The rule:**
- When a wave ends and the gate stands damaged, it starts to mend. It
  stops when the gate is full, when the gate next takes damage, or when
  it has mended this break's share, whichever comes first.
- Each break mends at most a fixed share of the gate's full health, set
  per level. Waiting longer before starting the next wave mends no
  more: the break has no clock a player could sit out for a free gate.
- A fallen gate does not mend, as it cannot be repaired.
- The paid Repair is unchanged: same price, same amount, in the break
  only. A player may buy it before, during or after the mending.
- The share is a number on the level's gate, 0 on a level without the
  rule. Level 31 gets it now. Levels 32 to 35 stay at 0 until each is
  rebuilt on its own tier, so their outcomes do not change.
- Deterministic like the rest of the rules: fixed steps, no randomness.

**Shown to the player:** the gate plate shows the health rising and a
plain sign that the gate is mending, in the new interface and the old
one, in the 3D look and Classic. The level's how-to text and
`docs/DESIGN.md` say what the gate does. No new sound is required.

**Tuning:** level 31 is retuned with the rule on, with the same search
and test players as step C2. The share is chosen so that the rule
matters (a clean wave visibly helps) and the paid Repair still has a
use. `checkKeep`'s misses are listed before and after. The numbers stay
provisional until Kyle has played the level.

**Not in this step:** any change to levels 1 to 30, to the Repair's
price or amount beyond what the retune needs, to how towers are placed,
or to levels 32 to 35.

Evidence: unit tests of the rule with exact values (starts, stops on
damage, the cap, full, fallen, a level at 0 unchanged); levels 1 to 30
and 32 to 35 unchanged in outcome for every test player; the retune's
numbers before and after; stills of the plate mending in both
interfaces; the checks in `CLAUDE.md`; verification by a different
model.

## Direction for the citadel's tiers two to five (Kyle, 2026-12-10)

Not a build order yet. For levels 32 to 35: towers are placed anywhere
along the road that the ground allows, as on levels 1 to 30, not on a
fixed set of cells; the ground beside the road is shaped for that from
the start; and towers can reach the road behind the wall better than on
level 31. Level 31 keeps its ten cells. The four levels are built in
batches (roads and rules in grey for all four; then cameras; then art
and effects), so that Kyle reviews three times and not twelve. Level 35
needs a ramp for the ram.

## The citadel, tiers two to five, batch one: roads and rules in grey (Kyle, 2026-12-10)

Kyle, after playing level 31 with the mending gate: "Push both, write
the scope and get it started unless you need me for bigger decisions."
This turns the direction above into a build order for the first of the
three batches. Cameras, art and effects are the later batches and are
not in this one.

**What each level keeps.** Levels 32 to 35 keep their names, their one
new thing and their third star from milestone 52's table (as renumbered
by milestones 66 to 70): 32 pillow windows, 33 two roads and the Royal
Survey, 34 Quartering, 35 the ram and then King Grumblemaw. Stars
already earned are kept. Each level gets its own map on its own tier of
the mountain, after the five-tier sketch in
`docs/review/citadel-stills/round-4/`; `keepSite.json` is not edited and
the Painted Old Keep stops being used by a level only when that level's
tier replaces it.

**New in these four levels (Kyle's direction):**
- **Towers go anywhere the ground allows.** Outside the wall the player
  builds along the road as on levels 1 to 30: far enough from the road,
  not in the ravine or water, not on a slope too steep to stand on. The
  ground beside the road is shaped with flat shelves for this from the
  start. The same one ground-height module as level 31 answers "may a
  tower stand here" for the rules, the taps and the drawing.
- **Wall spots stay as named spots.** The wall-walk is narrow, so the
  high ground on it stays a short list of named spots per level, with
  the high-ground range bonus. The Royal Survey and Quartering keep
  acting on wall spots, so their rules and words do not change.
- **Better reach behind the wall.** On every tier, the yard road is in
  range of at least two wall spots and of open ground the player can
  build on, so that a player can defend the yard on purpose. A test
  pins it: with towers on those places, every point of the yard road is
  in range of at least two towers.
- **The gate mends** on each of these levels, with a share set per
  level in the retune. Gate damage is spread over several waves and not
  one, so that the mending and the paid Repair both matter to a player
  who is close to losing the gate.
- **Level 35 has a ramp** up to the gate that the ram climbs; the ram's
  rules do not change.

**Steps, each ending in something Kyle can play in grey:**

| Step | Work | Evidence |
|---|---|---|
| T1 | The free-placement rule on shaped ground, and level 32 whole in grey: map, road, shelves, wall spots, gate, yard, pillow windows, playable in 3D and in the Classic drawing | Unit tests of where a tower may stand (exact cases: shelf, slope, ravine, road edge, wall spot); taps land where the picture shows, phone and desktop; the reach test; a link to Kyle before T2 |
| T2 | Levels 33 and 34 in grey: two roads, the Royal Survey, Quartering | The same tests per level; which-road notice shown; a link |
| T3 | Level 35 in grey: the ramp, the ram, King Grumblemaw | The same tests; the ram climbs the ramp and rolls back when feathered; a link |
| T4 | All four tuned: gold, gate, Repair, mend share, waves | `checkKeep` targets and misses before and after, per level; `docs/DESIGN.md`; Kyle plays all four |

**Limits.** Level 31 and levels 1 to 30 do not change in outcome
(`npm run sim` identical; level 31's `checkKeep` rows identical). No
new enemy, tower, tax or special. Grey means plain shaded ground, the
shared citadel kit where a piece already exists, and no new art files;
each tier's own art is batch three. The levels stay hidden behind the
owner's link. The shared board camera is used unless a tier cannot be
played with it; per-tier cameras are batch two. No new dependency.

Evidence for the batch: the checks in `CLAUDE.md`; verification by a
different model per step; Kyle sees a link at T1 before the other three
levels are built on its pattern.

## The citadel, tiers one to five, finishing batch: cameras, art, sound and close (Kyle, 2026-12-11)

Kyle, after playing levels 32 to 35 tuned in grey: "Yes, let's finish
them now, hands off. We've just spent alot of time into a small amount
of levels so we can come back to it". This folds the two later batches
(cameras; art and effects) and level 31's closing step into one batch.
Kyle is shown the result once, at the end, with pictures and a link; he
does not review the steps in between. The coordinator decides inside
this scope and records each choice. The levels can be revisited later.

**Steps.**

| Step | Work | Evidence |
|---|---|---|
| F1 | Cameras for levels 32 to 35, sideways and upright: the yard behind the gate is readable (Kyle: "you can't really see much past the gate"); a crowd held at the gate shows its size; the gate plate and Repair cover no road end and no open cell; level 34's tax chip reaches 44 px upright; level 35's road join reads upright | Stills per level at 844x390, 667x375, 390x844 and 960x580; the pinned expected failures for the gate plate and the 34 chip are removed and pass; yard, cover and footing tests still pass |
| F2 | Each tier's own look in 3D, by code and the shared citadel kit, after the five-tier sketch: ground, wall, gate, ramp, keep, sky per level; the roads outside the wall read clearly; a ramp that reads as a slope; Classic keeps a plain readable drawing | Stills before and after per level; `check:size` and `check:assets` pass; the frame-time readout on the phone layout is no worse than level 31's |
| F3 | Effects and sound: level 31's water, glow and spray where a tier has water or fire; the siege sounds (drum, creak, bell, ram, gate) on levels 31 to 35, reusing the existing cues | A sound test per cue on a tier level; the mute choice kept through the ending; the `?fxoff` switch works on every tier |
| F4 | Close: level 31's open items (3D tests for gate, repairs and result screens; the low-contrast labels; gate damage spread over waves); level 33's wall spots reworked so the Royal Survey costs a good player something; level 35's last-wave preview wording shortened so the harder wave fits; the unused Old Keep map and siege code removed with their skipped tests, in its own change | `checkKeep` before and after; no test left skipped for a subject that no longer exists; full checks |

**Limits.** Levels 1 to 30 do not change in outcome (`npm run sim`
identical). No new enemy, tower, tax or special. No downloaded art; art
by code or Blender scripts only. No new dependency. The 3D build stays
under 10 MB. Levels 31 to 35 stay hidden behind the owner's link until
Kyle says otherwise. Each step is verified by a different model; a push
or a merge still needs Kyle's word.

Evidence for the batch: the checks in `CLAUDE.md`; one page of before
and after pictures for Kyle at the end, with the link.
