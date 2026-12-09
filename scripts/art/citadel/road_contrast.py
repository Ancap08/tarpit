"""Citadel step C5: the road against the ground beside it, measured on a still.

The same measure as e2e/look3d-citadel-art.spec.ts ("the road and the yard's
road stand out"), but on a picture file with the game's camera from a
frames.json: every 12 px along the road, the colour difference (CIE76) between
the road's centre and the ground 36 px to its side, level with the road and not
over the ravine; the lower of the two sides; the median outside the wall (the
low road and terraces) and in the yard (more than 40 px past the gate). Used to
compare round five's Blender still with the game's still (the "before" and
"after" of docs/review/citadel-c5/README.md). It has no sight test: figures and
art in front of a sample count as they are drawn, on both pictures alike.

    python3 scripts/art/citadel/road_contrast.py FRAMES.json VIEW IMAGE [SCALE]
"""
import json
import math
import sys
from pathlib import Path

from PIL import Image

sys.path.insert(0, str(Path(__file__).parent))
import relief31 as R  # noqa: E402

STEP, SIDE = 12, 36


def project(view, x, y, h):
    """camera.ts BoardCamera.project(), into page px (as citadel_scene.py)."""
    sp = view["spec"]
    o = (sp["position"]["x"], sp["position"]["y"], sp["position"]["z"])
    t = (sp["target"]["x"], sp["target"]["y"], sp["target"]["z"])

    def unit(v):
        n = math.sqrt(sum(c * c for c in v))
        return tuple(c / n for c in v)

    def cross(a, b):
        return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])
    f = unit(tuple(t[i] - o[i] for i in range(3)))
    r = unit(cross(f, (0, 1, 0)))
    u = cross(r, f)
    tan = math.tan(math.radians(sp["fov"]) / 2)
    v = view["view"]
    aspect = v["width"] / v["height"]
    d = (x - o[0], h - o[1], y - o[2])
    depth = sum(d[i] * f[i] for i in range(3))
    nx = sum(d[i] * r[i] for i in range(3)) / (depth * tan * aspect)
    ny = sum(d[i] * u[i] for i in range(3)) / (depth * tan)
    return (v["x"] + (nx + 1) / 2 * v["width"], v["y"] + (1 - ny) / 2 * v["height"])


def lab(rgb):
    """contrast.ts lab(): sRGB 0-255 to CIE L*a*b* (D65)."""
    def lin(c):
        c /= 255
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    r, g, b = (lin(c) for c in rgb)
    x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047
    y = 0.2126 * r + 0.7152 * g + 0.0722 * b
    z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883

    def f(t):
        return t ** (1 / 3) if t > 216 / 24389 else (24389 / 27 * t + 16) / 116
    return (116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z)))


def samples():
    out, run = [], 0.0
    gate = R.path_len(R.PATH[:R.PATH.index(R.GATE) + 1])
    for a, b in zip(R.PATH, R.PATH[1:]):
        ln = math.dist(a, b)
        n = math.ceil(ln / STEP)
        for k in range(n):
            out.append((run + ln * k / n, (a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n),
                        ((b[0] - a[0]) / ln, (b[1] - a[1]) / ln)))
        run += ln
    return out, gate


def measure(frames, view_name, image, scale=2.0):
    view = json.loads(Path(frames).read_text())[view_name]
    im = Image.open(image).convert("RGB")

    def colour(x, y, h):
        px, py = project(view, x, y, h)
        cx, cy = round(px * scale), round(py * scale)
        if not (1 <= cx < im.width - 1 and 1 <= cy < im.height - 1):
            return None
        pts = [im.getpixel((cx + i, cy + j)) for i in (-1, 0, 1) for j in (-1, 0, 1)]
        return tuple(sum(p[k] for p in pts) / 9 for k in range(3))

    def on_land(x, y):
        return x + y < 600 or x + y > 812
    road, gate = samples()
    yard, outside = [], []
    for d, (x, y), (dx, dy) in road:
        in_yard = d > gate + 40
        if not on_land(x, y) or not (in_yard or d < gate - 200):
            continue
        h = R.height_at(x, y)
        c = colour(x, y, h)
        if c is None:
            continue
        es = []
        for o in (-SIDE, SIDE):
            sx, sy = x - dy * o, y + dx * o
            if not on_land(sx, sy) or abs(R.height_at(sx, sy) - h) >= 0.5:
                continue
            s = colour(sx, sy, h)
            if s is not None:
                es.append(math.dist(lab(c), lab(s)))
        if es:
            (yard if in_yard else outside).append(min(es))

    def median(v):
        return round(sorted(v)[len(v) // 2], 1) if v else None
    return dict(outside=median(outside), yard=median(yard), samples=dict(outside=len(outside), yard=len(yard)))


if __name__ == "__main__":
    print(json.dumps(measure(sys.argv[1], sys.argv[2], sys.argv[3], float(sys.argv[4]) if len(sys.argv) > 4 else 2.0)))
