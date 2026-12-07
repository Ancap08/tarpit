# Milestone 70: frame cost of the Mountain Pass in the 3D look

Measured 2026-12-07 with `scripts/art/m70Frames.ts` (run after `npm run build`):

    PW_PORT=4174 M70_RUNS=4 M70_QUALITY=full  node --experimental-strip-types --disable-warning=ExperimentalWarning scripts/art/m70Frames.ts
    PW_PORT=4174 M70_RUNS=4 M70_QUALITY=light node --experimental-strip-types --disable-warning=ExperimentalWarning scripts/art/m70Frames.ts

- Machine: Mac `Mac16,10` (`sysctl -n hw.model`), Apple M4, Chromium headless on the GPU
  (`--use-angle=metal --enable-gpu --ignore-gpu-blocklist`, no 60 Hz limit:
  `--disable-frame-rate-limit --disable-gpu-vsync`, the flags `scripts/art/m63Frames.ts` uses).
- Page: 844 x 390 CSS px, deviceScaleFactor 3, `?look=3d&board=<board>&perf=1`, the setting pinned
  with the `look3dQuality` hook. The 3D canvas is drawn at 1291 x 645 on full and 968 x 484 on light
  (the look caps its own pixel ratio).
- Load: the `?perf=1` readout's load (6 Longbows on the board's cells, 40 Goblins kept on the road;
  40 to 41 enemies counted during the run) and 12 more Longbows on build cells beside the road:
  18 towers.
- Each row: 4 runs of 10 s each after 2.5 s of settling, boards interleaved. Frame ms are the
  intervals between `requestAnimationFrame` calls; the figure is the median of the 4 runs' values,
  with the runs' range in brackets.
- An iPhone is not measured here.

| Board  | Setting | Median frame ms    | p95 frame ms        | Draw calls | Triangles |
|--------|---------|--------------------|---------------------|-----------:|----------:|
| Meadow | full    | 6.2 (6.2 to 6.3)   | 11.2 (11.1 to 11.3) | 385 to 393 | 1.18 to 1.19 M |
| Pass   | full    | 5.9 (5.7 to 6.0)   | 10.2 (10.0 to 10.8) | 462 to 478 | 0.65 to 0.67 M |
| Meadow | light   | 2.9 (2.8 to 3.0)   | 3.9 (3.7 to 5.0)    | 369 to 379 | 0.68 to 0.69 M |
| Pass   | light   | 2.9 (2.9 to 3.0)   | 4.4 (3.6 to 4.9)    | 443 to 445 | 0.58 M    |

The Pass costs no more than Meadow on either setting (on full it is about 5 % cheaper by the
median): it has about 20 % more draw calls (its own rock pieces, the slab of the crest, the tarn)
but about 45 % fewer triangles on full. The p95 on light is the noisiest figure here (one Pass run
3.6 ms, another 4.9 ms). An earlier set of runs, taken while the unit tests ran on the same machine,
put the Pass on light at 4.0 to 4.1 ms against Meadow's 2.8 to 3.7 ms; on the quiet machine above
the two are level, so that gap was the machine, not the board.
