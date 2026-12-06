# Milestone 64, step 1: evidence

`PLAN.md` is the one-page plan and the list of decisions. Built so far:
press feedback with its click on every control of the new interface, and
the placement thud with dust.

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
