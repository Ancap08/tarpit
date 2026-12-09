# Level 31 on the citadel: balance before and after the retune

Date: 2026-12-09. Measured with `npm run sim:keep` (src/sim/checkKeep.ts) in
this worktree. The players are the sim's scripted players (Good, Person,
Beginner); "3/20" means 3 lives lost of 20. The gate column is the gate's HP
left when the level ends; "r" is how many repairs the player bought.

## The numbers

| | Old Keep (shipped) | Citadel, old numbers | Citadel, retune (now) |
|---|---|---|---|
| Start gold | 295 | 295 | 290 |
| Gate HP | 9,580 | 9,580 | 4,800 |
| Repair | 2,600 HP for 90 gold | 2,600 for 90 | 1,300 for 45 |
| Trolls (waves 2 / 5 / 6) | 8 / 14 / 10 | 8 / 14 / 10 | 4 / 8 / 10 |
| Good player | 3/20, gate 1,969 | 2/18, gate 0 (falls in wave 2) | 3/20, gate 2,397, r1 |
| Person | 2/12 | 2/16 | 2/17 (losses by wave 0,3,0,0,0,0) |
| Beginner | — | — | 0 (loses) |
| checkKeep misses | W2, W3, W9 | W1, W2, W3, W5, W7, W9 | W2, W3, W7, W9 |

Kyle chose the retune (DECISIONS.md, 2026-12-09). `MISSES` in
src/sim/checkKeep-verifier.test.ts is now exactly `['W2', 'W3', 'W7', 'W9']`.

## What each remaining miss means

- **W2, W3**: missed before the citadel too (the Old Keep shipped with them).
  Not caused by this change.
- **W7**: the Person mean over the act moved from 13.80 to 13.20 (the target
  is 12.30 or below). With the old numbers on the citadel it was 13.00.
- **W9**: level 31's part is F1 (a Good-player feat must hold under small
  changes). Feats at base / HP −2% / HP +2% / gold −10 / gold +10:
  3/20, 3/20, 2/20, 2/18, 3/20.

Fixed by the retune: W1 (31 is now harder for a Good player than half; 3/20 vs
2/20 at half), W5, and the gate no longer falls in wave 2.

## Searched alternative, not taken

The best of about 5,000 searched sets (gold 285, gate 5,200, repair 1,400 for
70, trolls 4/18/11, harpies ×1.25) passed W1, W5, W7 and W15 but failed L5
(5 flyers inside 3 s; the limit is 4) and F1. Kyle chose the simpler retune.
