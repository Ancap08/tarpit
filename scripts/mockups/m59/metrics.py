"""How much castle art sits under the road, the sites, the gate and the enemies."""
import json, math
from pathlib import Path
import numpy as np
from PIL import Image
import compose2 as c
R = Path(__file__).resolve().parent
def solid_castle(name, size):
    if name == "C1" and size == "390x656": return c.c1_portrait_castle()
    if name == "C1": return c.layout_castle("C1-landscape", (1280, 800), 48)
    if name == "C2": return c.layout_castle(f"C2-{'portrait' if size=='390x656' else 'landscape'}", (780, 1312) if size=='390x656' else (1280, 800), 55)
    if size == "390x656": return c.c3_castle((780, 1312), False, .27, (380, 520), 1480)
    return c.c3_castle((1280, 800), True, .27, (520, 300), 1020)
for size, D in (("390x656", 2), ("1280x800", 1)):
    g = c.geo(size); S = Image.open(R / f"captures/l21-look3-new-{size}-setup.png").convert("RGB")
    Wv = Image.open(R / f"captures/l21-look3-new-{size}-wave.png").convert("RGB")
    path = [(p["x"] * D, p["y"] * D) for p in g["path"]]
    end = path[-1]; cut = [p for p in path if math.dist(p, end) > 40]
    road = np.asarray(c.mask_from_shapes(S.size, polylines=[(cut, 30 * D)])) > 0
    ell = lambda keep: [(s["x"]*D-14*D, s["y"]*D-12*D, s["x"]*D+14*D, s["y"]*D+12*D) for s in g["sites"] if ((s["col"], s["row"]) in c.HIGH) == keep]
    sites = np.asarray(c.mask_from_shapes(S.size, ellipses=ell(False))) > 0
    high = np.asarray(c.mask_from_shapes(S.size, ellipses=ell(True))) > 0
    gx, gy = g["gate"]["page"]["x"]*D, g["gate"]["page"]["y"]*D
    gate = np.asarray(c.mask_from_shapes(S.size, rects=[(gx-25*D, gy-60*D, gx+25*D, gy)])) > 0
    a = np.asarray(S).astype(int); b = np.asarray(Wv).astype(int)
    enemies = (np.abs(a-b).sum(2) > 34) & road
    for name in ("C1", "C2", "C3"):
        cas = np.asarray(solid_castle(name, size))[..., 3] > 128
        def pct(m): return 100 * (cas & m).sum() / max(1, m.sum())
        print(size, name, "castle over: road %.1f%%  ground sites %.1f%%  wall-walk sites %.1f%%  gate %.1f%%  enemies-on-road %.1f%%  | castle covers %.0f%% of picture" % (pct(road), pct(sites), pct(high), pct(gate), pct(enemies), 100*cas.mean()))
