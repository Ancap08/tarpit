"""Citadel step C5: mean colours of the road, the turf, the wall's stone and the whole board on a still.

    python3 scripts/art/citadel/look_measure.py FRAMES.json VIEW IMAGE [SCALE]

Points in board terms, projected with the game's camera (road_contrast.project); the median of each
point's 3 x 3 mean, so a figure over a few points does not count. Used to hold the game's level 31
against round five's Blender still (docs/review/citadel-c5/README.md, "Light and colour").
"""
import json
import math
import sys
from pathlib import Path

from PIL import Image

sys.path.insert(0, str(Path(__file__).parent))
import relief31 as R  # noqa: E402
from road_contrast import lab, project, samples  # noqa: E402


def points():
    road, gate = samples()
    outside = [(x, y, R.height_at(x, y)) for d, (x, y), _ in road if d < gate - 200 and (x + y > 812)]
    turf = []
    for d, (x, y), (dx, dy) in road:
        if d >= gate - 200 or x + y <= 812:
            continue
        for o in (-40, 40):
            sx, sy = x - dy * o, y + dx * o
            h = R.height_at(x, y)
            if sx + sy > 812 and abs(R.height_at(sx, sy) - h) < 0.5:
                turf.append((sx, sy, h))
    # The wall's outer face along the yard (x + y = 588 is its line; the face is 0.4 cell out), half way up.
    wall = []
    for t in range(80, 420, 10):
        x, y = t, 588 - t
        wall.append((x + 9, y + 9, R.PLATEAU + 32))
    return dict(road=outside, turf=turf, wall=wall)


def measure(frames, view_name, image, scale=2.0):
    view = json.loads(Path(frames).read_text())[view_name]
    im = Image.open(image).convert("RGB")
    out = {}
    for name, pts in points().items():
        cols = []
        for x, y, h in pts:
            px, py = project(view, x, y, h)
            cx, cy = round(px * scale), round(py * scale)
            if 1 <= cx < im.width - 1 and 1 <= cy < im.height - 1:
                ps = [im.getpixel((cx + i, cy + j)) for i in (-1, 0, 1) for j in (-1, 0, 1)]
                cols.append(tuple(sum(p[k] for p in ps) / 9 for k in range(3)))
        cols.sort(key=lambda c: lab(c)[0])
        med = cols[len(cols) // 2]
        out[name] = dict(rgb=[round(c) for c in med], L=round(lab(med)[0], 1), n=len(cols))
    # The whole board area: the view rect, less the interface bands (top and bottom 12% upright).
    v = view["view"]
    box = [round(v["x"] * scale), round(v["y"] * scale), round((v["x"] + v["width"]) * scale), round((v["y"] + v["height"]) * scale)]
    crop = im.crop(box).resize((64, 64))
    px = list(crop.getdata())
    mean = tuple(sum(p[k] for p in px) / len(px) for k in range(3))
    # Burnt out: the share of the board area's pixels with every channel at 245 or more.
    full = list(im.crop(box).getdata())
    white = sum(1 for p in full if min(p) >= 245) / len(full)
    out["board"] = dict(rgb=[round(c) for c in mean], L=round(lab(mean)[0], 1), white=round(100 * white, 2))
    return out


if __name__ == "__main__":
    print(json.dumps(measure(sys.argv[1], sys.argv[2], sys.argv[3], float(sys.argv[4]) if len(sys.argv) > 4 else 2.0)))
