# Milestone 64: evidence

`PLAN.md` is the one-page plan and the list of decisions. Step 1 is press
feedback with its click on every control of the new interface, and the
placement thud with dust. Items 3 to 8 of the plan are below, under
"Items 3 to 8".

## Step 1

Made by `node docs/review/m64/capture.mjs` against the production build,
in real play (no `?test=1`), at device scale 2, Free play on Meadow. The
times under the frames are measured around each screenshot, so they are
accurate to about 15 ms, not exact.

| File | What it shows |
|---|---|
| `press-bar-musketeer-390x844.png`, `-844x390.png` | A tap of about 85 ms on the Musketeer card: at rest, down (lighter, 2 px in), held, eased back |
| `press-speed-390x844.png`, `-844x390.png` | The same on the speed button |
| `press-390x844.mp4`, `press-844x390.mp4` | Four presses a beat apart (no sound in the clip) |
| `dust-painted-390x844.png`, `-844x390.png` | A Musketeer set down in Painted: the ring and the puffs, frame by frame |
| `dust-classic-390x844.png`, `-844x390.png` | The same in Classic |
| `dust-390x844.mp4`, `dust-844x390.mp4` | The placement in Painted at full speed |
| `sounds.png`, `sounds.json` | The click (`press`) and the thud (`place`) drawn beside the tap and build chime they stand in for, a Cannon impact and a small death pop, each with its length, peak and loudness |

The thin mint oval under the tower in the last frames of the dust strips
is not dust. It comes from the game's existing overlay layer (checked by
hiding each object in turn; the dust object is empty by then) and was
there before this work.

Nobody has heard these sounds yet. They were rendered offline in Chromium
and measured (`e2e/feel.spec.ts`, `sounds.json`); how they sound on an
iPhone speaker is for Kyle to judge.

To try them: the URLs at the foot of `PLAN.md`.

## Screenshot baselines

None should change. Local runs do not compare pixels (CI does, on Linux),
so this was checked another way: 60 full-page screenshots in test mode
(`?test=1`; title, setup, mid-wave, tower panel open, a control held
down; Classic and Painted; old and new interface; 390 x 844, 844 x 390
and 960 x 580) taken from a build of commit `7dc3d57` and from this
branch and compared byte for byte. The 48 shots of the title, setup,
wave and panel are identical, and so are the 12 of a control held down in
the new interface. The old interface's held-down shot is not repeatable
(two runs of the same build differ; holding the speed button starts a
timed hold there), so it shows nothing either way.

## Items 3 to 8

Built for the new interface (`?ui=new`) only, with Kyle's answers to the
plan's questions: the dry double knock for a refusal, Gold counting
silently, the Start Wave pulse only once a tower stands and nothing else
is open, panels moving silently, the Old Keep left alone.

Made by `node docs/review/m64/capture-items.mjs [new-url] [old-url] [ids]`
in real play at device scale 2, Free play on Meadow. Each strip has two
rows: "before" is a build of step 1 (commit `a5a5acc`), "after" is this
branch. Times under the frames are measured around each screenshot and are
accurate to about 15 ms in the flat looks. In the 3D look a screenshot
takes most of a second, so those strips have few frames and show only the
state before and after, not the motion.

| File (each at `-390x844` and `-844x390`) | What it shows |
|---|---|
| `deny-cell-painted`, `deny-cell-3d` | A mouse click on the trail with a tower picked: the rose mark on the cell, gone in 400 ms |
| `deny-card` | A tap on the Mortar's card with 100 gold: the rose edge and the 2 px shake |
| `deny-gold` | The same tap, the Gold readout: rose, 3 px shake |
| `gold` | Gold counting 100 to 200 and 200 to 140 |
| `pulse`, `pulse-3d`, `pulse-still` | Start Wave with a tower standing and nothing touched for 1.2 s, in Painted, in the 3D look and in Painted under Reduce Motion. "before" in these strips is the first pulse (commit `e623250`: a 2 px ring, 8 px, 60%, every 1.8 s), which Kyle could not make out on his iPhone; "after" is the stronger one. The last frame of the flat strips is after a touch |
| `special` | The Special button filling over a 2 s recharge, then the flash when ready |
| `panel-tower`, `panel-confirm`, `panel-pause`, `panel-reward`, `panel-special` | Each panel coming in and going out |
| `marker-3d`, `marker-painted` | A tower built on a cell that carries a build-site marker, then sold |
| `sounds-deny.png`, `sounds-deny.json` (one file each) | The knock (`deny`) drawn beside the two-note refusal it stands in for, with length, peak and loudness |

What was measured:

- The knock: 0.130 s, peak 0.304, loudness 0.069; a phone speaker keeps
  0.52 of it. The old two-note refusal: 0.266 s, peak 0.155, loudness
  0.080. `e2e/feel-items.spec.ts` holds the knock to 0.13 s and peak 0.5
  and to no louder than the old refusal or a Cannon impact.
- The timings (`src/game/ui/feel.ts`, unit-tested in `feel.test.ts`):
  refusal mark 400 ms with a 240 ms shake; Gold count 200 ms plus 2 ms a
  coin, 600 ms at most; pulse after 1.2 s idle, a 900 ms ring every 1.4 s
  (4 px wide, from 95%, travelling 18 px, with a 5 px band at up to 90%
  and a 28% wash on the button);
  ready flash 300 ms; panels in 180 ms over 14 px, out 120 ms over 8 px;
  marker fade 120 ms.
- Nothing waits for a motion: `e2e/feel-items.spec.ts` and
  `e2e/feel-items-phone.spec.ts` tap a panel's controls in its first frame
  in and check that a panel takes no input once it starts to leave.
- Reduce Motion (`e2e` runs with `reducedMotion: 'reduce'` where named):
  no shake and no travel; the rose edge and mark, a 100 ms fade for
  panels, a steady 4 px outline and 16% wash for the pulse, the Gold
  figure set at once.

Where this differs from the plan:

- Build-site markers under a tower are unchanged in test mode on the flat
  boards (Classic, Painted), because hiding them there changes pixels the
  screenshot baselines cover. In real play they fade in every look, and in
  the 3D look they hide in test mode too (it has no baselines).
- A touch on a blocked cell still snaps to the nearest free cell
  (milestone 35), so the cell refusal is seen with a mouse, or when a
  build fails for another reason. The evidence uses a mouse click.
- A refused control also gets a rose edge. The plan asked for a clear
  visual refusal; the edge is what remains of it under Reduce Motion.
- Any greyed control of the new interface now knocks when pressed, not
  only the tower cards.
- The pulse starts again 1.2 s after a touch if its conditions still hold.
- In Classic the tower icons are drawn into the bar's shared paint and do
  not shake with their card; the card's plate, name and price do.

Not verified:

- Nobody has heard the knock. It was rendered offline in Chromium and
  measured.
- Nothing was run on a real iPhone. The phone runs are Chromium with a
  phone-sized viewport and touch.
- The stronger pulse has not been seen on a phone. It was checked in the
  strips only; the 3D strips have one to three frames each because a
  screenshot there takes seconds, and Classic was not captured (it draws
  the same pulse as Painted).
- Whether the timings feel right is for Kyle to judge; only that they are
  what the plan says was measured.
- Screenshot baselines were not compared by the test runner locally (CI
  does that on Linux). Instead 132 full-page test-mode screenshots (title,
  game, a card the gold cannot buy, a tower picked, a click on the trail,
  a tower built, its panel open and closed, mid-wave, paused, resumed;
  Classic and Painted; old and new interface; 390 x 844, 844 x 390 and
  960 x 580) were taken from a build of `a5a5acc` and from this branch and
  compared byte for byte: all 132 are identical. The reward cards, the
  Special menu and the 3D look were not part of that comparison.
