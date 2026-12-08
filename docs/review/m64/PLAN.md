# Milestone 64: the new interface, made to feel good (plan, step 1)

New interface only (`?ui=new`). Items 1 and 2 are built and can be tried; items 3 to 8 are proposals and wait for Kyle.
Sizes are canvas px (on an iPhone held upright 1 canvas px is 0.81 screen pt). Every sound is synthesised by `src/game/audio`; loudness is the project's measure (RMS of the loudest 50 ms; the old button tap is 0.05, a Cannon impact 0.09, the wave horn 0.165).
Rules for all eight: drawing and sound only; `src/sim` untouched; no input waits for an animation; a control can be tapped from its first frame; `?test=1` shows no motion; muted means silent with the same visuals; no new words on screen.

| # | Item | What you see | What you hear | Reduce Motion |
|---|---|---|---|---|
| 1 | **Press, on every control** (built) | Fully down in the frame the finger lands: lighter fill, every edge 2 px in, label and icon 2 px down. Held at least 110 ms however short the tap, then eases back over 160 ms (ease-out cubic). Mute and Pause get a soft plate behind the icon. The action still runs on release, at once. Today a quick tap often shows nothing | `press`: a soft wooden tock, a sine falling 620 to 380 Hz with a 12 ms grain of noise. 35 ms, peak 0.39, loudness 0.05 (same as the old tap). Sounds as the finger lands, not on release | Colours and the hold; nothing moves |
| 2 | **Placing a tower** (built) | Classic and Painted: a ring runs out along the ground from the tower's foot (12 to 30 px radius, 260 ms) and seven puffs roll out 10 to 28 px, growing 5 to 10 px and thinning over 420 ms (ease-out cubic). On the pausable clock. 3D look: its own build effect (other branch); no Phaser dust | `place`: a thump (sine 120 to 52 Hz), a body and knock a phone speaker can play (triangle 260 to 130 Hz, noise 700 to 260 Hz), a breath of dust. 164 ms, peak 0.42, loudness 0.09 (a Cannon impact's level, under the horn). Takes the place of the two-note build chime, in every look | One ring fades in place over 200 ms |
| 3 | **"Can't build here"** | The tapped cell gets a rose square with a cross (28 px, 2 px line) that shakes sideways 4 px, three swings dying out over 240 ms, and fades by 400 ms. Not enough gold: the Gold number turns rose and shakes 3 px for 240 ms. A greyed card or button that is tapped shakes 2 px instead of going down | `deny`: two dull knocks (triangle 180 then 140 Hz, 45 ms each, 70 ms apart), 130 ms, loudness 0.07. Shorter and drier than today's two-note refusal (270 ms) | Rose mark and colour, no shake |
| 4 | **Gold ticks to its figure** | The number counts from old to new in whole coins: 200 ms + 2 ms per coin, at most 600 ms, ease-out. Brighter gold while rising, rose while falling. What you can afford follows the true figure at once | None. A spend already has its own sound, and kills already pop | The figure changes at once, with the colour |
| 5 | **Start Wave pulse** | When starting the wave is the next thing to do (a wave can start, at least one tower stands, nothing is picked, no panel is open, 1.2 s have passed): a mint ring leaves the button's edge, grows 8 px and fades from 60% to 0 over 900 ms, every 1.8 s. Stops at the first touch anywhere. Nothing shifts | None; a repeating sound would nag | No ring; a steady 2 px brighter outline |
| 6 | **Special fills as it recharges** | A mint fill (22%) crosses the button left to right, smoothly each frame, shaped to the button. On ready: the fill flashes to 60% and fades over 300 ms and the bolt pops to 1.25 times and back in 220 ms | The existing charge-ready chime (360 ms, loudness 0.12), unchanged | The fill still moves (it is a gauge); no flash or pop |
| 7 | **Panels slide and fade** | Tower panel, Special menu, build confirm, reward cards, pause panel. In: rises 14 px and fades in over 180 ms (ease-out cubic). Out: drops 8 px and fades over 120 ms (ease-in). Buttons work from the first frame in and are dead from the first frame out. The pause panel runs on real time | None; the click of the control that opened it is the sound | A 100 ms fade, no travel |
| 8 | **Markers over placed towers (3D)** | Cause: the build-site markers are Phaser pictures on top of the 3D picture and are never hidden. Fix: a marker fades out in 120 ms when a tower is built on its cell and back when it is sold, in every look. No edit to `look3d/` | None | Hidden or shown at once |

## Decisions for Kyle

1. **When the click sounds.** As the finger lands (built) / on release (as the old bar) / both. *Recommend: as it lands; it is what makes a control feel like it answered.*
2. **The click's character.** Soft wooden tock (built) / keep the old higher chirp / no click, visuals only. *Recommend: the tock.*
3. **Thud and chime.** Thud alone (built) / thud, then the old chime 70 ms later / chime alone. *Recommend: thud alone; the two together blur.*
4. **How deep a press.** 2 px in, 110 ms hold, 160 ms back (built) / deeper (3 px and the whole control sinks 2 px) / lighter (colour only). *Recommend: as built, then decide on your phone.*
5. **How much dust.** Ring and seven puffs (built) / ring only / heavier (more puffs, 600 ms). *Recommend: as built.*
6. **The refusal sound (item 3).** New dry double knock / keep today's two falling notes. *Recommend: the knock; shorter, and it cannot be taken for a tune.*
7. **Gold (item 4).** Silent count (proposed) / a quiet tick on gains of 25 or more. *Recommend: silent.*
8. **Start Wave pulse (item 5).** Only once a tower stands and nothing else is open (proposed) / whenever a wave can start. *Recommend: the first; pulsing before anything is built hurries a new player.*
9. **Panels (item 7).** Silent (proposed) / a 60 ms soft swish. *Recommend: silent.*
10. **The Old Keep (Act Three).** Its board is drawn through its own view, so the Phaser dust is not drawn there yet; the thud is. Add dust there in step 2, or leave it for the Keep's own 3D pass? *Recommend: leave it.*
11. **Go-ahead for items 3 to 8** as written, with any changes to the numbers above.

## Try it

- Painted: `http://192.168.1.178:4182/?ui=new&look=painted`. Classic: `http://192.168.1.178:4182/?ui=new&look=classic`. 3D: `http://192.168.1.178:4182/?ui=new&look=3d`. The old bar, to compare: `http://192.168.1.178:4182/?look=painted`.
- Sound on (the speaker, top right; the phone's ring switch must not be on silent). Tap any control; then pick a tower, tap a spot, tap Build.
- Less motion: iPhone Settings, Accessibility, Motion, Reduce Motion, then reload.
- Pictures, clips and the sounds' waveforms: this folder (`README.md` lists them).
