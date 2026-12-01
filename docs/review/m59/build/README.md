# Level 21 browser evidence

The reference production build is `a8181f5`, service worker `ac95781f7d5a`. The production pictures use `1324a68`, service worker `801c0b7c6fc6`. Pictures and checks use Playwright Chromium and the Phaser Canvas renderer. The short phone runs at 390 × 656 CSS px and DPR 2, the tall phone at 390 × 844 and DPR 3, and the wide view at 1280 × 800 and DPR 1. The test clock is frozen at each recorded tick.

## Pre-change assertions

All 24 new test cases failed on the reference production build. Each message below occurred once in each orientation and interface.

- `The visible keep covers at least 12% of the board`
- `The on-board keep covers no ground socket, built tower or enemy at the packed moments of waves 1–3`
- `Every gold socket and its built tower stand on castle masonry`
- `The last visible paving is within 20 CSS px of the stair foot`
- `Continuous castle masonry reaches the gate with no intervening ground`
- `The keep shadow is within 20 degrees of the enemy shadow direction`

The two phone area cases also reported `The whole keep spire is below the phone status block`. Look 3 had 3.90–4.45% visible castle area, three isolated wall-walk supports and one gate support. It had neither a keep stair nor a keep shadow on the board. Its distant architecture was already behind the actor canvas and clear of the ground sockets. The packed-wave test requires on-board masonry to exercise that case.

The milestone 58 baseline assertions for the distant architecture's 25% area cap, lower RMS contrast than the field, and ridge covering its base were retired. The socket contrast, gate and road registration, enemy contours and crowd spacing, gate states, 40 px draw cap, and Powder Keg tests remain.

## Other levels

[Identity hashes](identity-sha256.json) compare both interfaces at 390 × 656 and 1280 × 800 for every level from 1 to 20 and 22 to 25 and for Free play. Each slot compares the setup PNG bytes, wave 1 tick 720 PNG bytes, and serialized simulator state. All 300 hashes matched.

## Fixture and capture commands

The worst full-health door frames in waves 1–3 were at ticks 2747, 3263 and 3011 in portrait, and 2746, 3263 and 3103 in wide. The browser compares art and actors at those same frames with six towers placed for the check. The picture series shows the worst wave 1 frame, and the comparison sheets use tick 2400 to match the C2 source. The wave 3 pictures use the six-tower cost fixture at tick 1472, with two towers on gold sockets. The gate pictures exercise each of the four live damage frames.

Build the revision to measure and serve it on port 4581. The baseline invocation writes its comparison inputs into the milestone scratch directory. With the current revision built and served on the same port, run the built invocation, then place the comparisons.

```sh
PW_PORT=4581 node --experimental-strip-types scripts/art/m59-review.ts "$scratch/evidence" baseline
PW_PORT=4581 node --experimental-strip-types scripts/art/m59-review.ts "$scratch/evidence" built
python3 scripts/art/m59-compare.py "$scratch/evidence"
```

## Production browser checks

All 68 focused tests passed, including all 24 new composition cases and all 44 retained level 21 cases. The four wall-walk support samples each reached 100% under the spot and its tower. The unchanged socket contrast test measured at least 3.08:1. The strict road centerline sample found zero keep pixels before the last stair segment in all four cases. Gate masonry connects to the keep in both views.

| View | Keep area | Stair gap | Shadow angle from enemies | Phone spire clearance |
| --- | ---: | ---: | ---: | ---: |
| 390 × 656, new | 18.30% | 3.71 px | 7.66° | 60.36 px |
| 390 × 656, old | 16.55% | 4.05 px | 7.66° | 125.12 px |
| 1280 × 800, new | 19.94% | 1.63 px | 12.69° | — |
| 1280 × 800, old | 19.92% | 1.89 px | 12.69° | — |

## Picture review

The keep, road and scenery read as one field in both views. Compared with C2, the softer shadow leaves the grass and route clearer, and the wide stair and gate now meet their surroundings. The timber face still looks flatter than the modeled masonry in wide.

For battle pictures, “enemies” refers to the drawn figures. The original crowd badge represents the rest of a large held group. At the full wave 1 peak the phone shows two separate figures with a badge of 42, and wide shows three with a badge of 41. A dash indicates the picture has no units of that kind.

| Picture | Same field | C2 or better | Sites clear | Enemies clear | Towers seated |
| --- | --- | --- | --- | --- | --- |
| [build-vs-mockup-phone](build-vs-mockup-phone.png) | Yes | Yes | Yes | Yes | — |
| [build-vs-mockup-wide](build-vs-mockup-wide.png) | Yes | Yes | Yes | Yes | — |
| [new-1280x800-gate-critical](level21-new-1280x800-gate-critical.png) | Yes | Yes | Yes | — | — |
| [new-1280x800-gate-fallen](level21-new-1280x800-gate-fallen.png) | Yes | Yes | Yes | — | — |
| [new-1280x800-gate-full](level21-new-1280x800-gate-full.png) | Yes | Yes | Yes | — | — |
| [new-1280x800-gate-worn](level21-new-1280x800-gate-worn.png) | Yes | Yes | Yes | — | — |
| [new-1280x800-setup](level21-new-1280x800-setup.png) | Yes | Yes | Yes | — | — |
| [new-1280x800-wave1](level21-new-1280x800-wave1.png) | Yes | Yes | Yes | Yes | — |
| [new-1280x800-wave3](level21-new-1280x800-wave3.png) | Yes | Yes | Yes | Yes | Yes |
| [new-390x656-gate-critical](level21-new-390x656-gate-critical.png) | Yes | Yes | Yes | — | — |
| [new-390x656-gate-fallen](level21-new-390x656-gate-fallen.png) | Yes | Yes | Yes | — | — |
| [new-390x656-gate-full](level21-new-390x656-gate-full.png) | Yes | Yes | Yes | — | — |
| [new-390x656-gate-worn](level21-new-390x656-gate-worn.png) | Yes | Yes | Yes | — | — |
| [new-390x656-setup](level21-new-390x656-setup.png) | Yes | Yes | Yes | — | — |
| [new-390x656-wave1](level21-new-390x656-wave1.png) | Yes | Yes | Yes | Yes | — |
| [new-390x656-wave3](level21-new-390x656-wave3.png) | Yes | Yes | Yes | Yes | Yes |
| [new-390x844-setup](level21-new-390x844-setup.png) | Yes | Yes | Yes | — | — |
| [new-390x844-wave1](level21-new-390x844-wave1.png) | Yes | Yes | Yes | Yes | — |
| [new-390x844-wave3](level21-new-390x844-wave3.png) | Yes | Yes | Yes | Yes | Yes |
| [old-1280x800-setup](level21-old-1280x800-setup.png) | Yes | Yes | Yes | — | — |
| [old-1280x800-wave1](level21-old-1280x800-wave1.png) | Yes | Yes | Yes | Yes | — |
| [old-390x656-setup](level21-old-390x656-setup.png) | Yes | Yes | Yes | — | — |
| [old-390x656-wave1](level21-old-390x656-wave1.png) | Yes | Yes | Yes | Yes | — |

## Retained art and frame cost

Playwright Chromium and Phaser Canvas, 390 × 844 at DPR 3, use the same frozen level 21 wave 3 frame at tick 1472 with six towers and 25 simulation enemies. Art is estimated decoded RGBA for unique retained Phaser sources and panorama canvases. The live game releases the hidden source masks that browser tests use. Frame cost uses Chromium main-thread `TaskDuration`, sampled over five 60-frame intervals per run after warm-up. [Raw samples](frame-cost.json)

| Interface | Setup art before → after | Packed art before → after |
| --- | ---: | ---: |
| New | 46,888,408 → 46,416,016 bytes | 47,262,396 → 46,790,004 bytes |
| Old | 19,408,540 → 18,912,724 bytes | 24,180,120 → 23,684,304 bytes |

| Interface | Baseline A1 ms/frame | Built B1 | Built B2 | Baseline A2 | Pooled baseline → built |
| --- | ---: | ---: | ---: | ---: | ---: |
| New | 5.530 | 5.604 | 5.399 | 5.378 | 5.407 → 5.495 |
| Old | 4.824 | 4.651 | 4.515 | 4.490 | 4.560 → 4.594 |

The two runs per build used baseline, built, built, baseline order. The pooled medians include all ten intervals for each build and interface. Both interfaces stay below 60 MB of retained art. Their timings overlap, and both pooled medians are slightly higher. The strict frame-cost requirement remains unverified. The initial measurement with separate composited layers was 5.110 → 4.820 ms/frame in the new interface and 4.809 → 4.942 in the old interface. It is recorded separately because it preceded the one-surface bake.

A separate opaque-context experiment on `e8fc264` (`4b55d05ca72d`) passed all 68 focused checks and matched the 300 unaffected-level hashes. Its 23 pictures were visually equivalent, with RGB differences of at most 13 in a channel on a 0–255 scale. The fresh isolated timing pair went from 5.604 to 5.668 ms/frame in the new interface and from 5.113 to 5.548 ms/frame in the old interface, with overlapping sample ranges. The tested build keeps the alpha-composited terrain context from `1324a68`. The raw receipt retains the opaque experiment separately.
