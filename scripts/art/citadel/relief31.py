"""Level 31's merged board as plain Python: a line-for-line port of
src/game/look3d/citadel/relief.ts (heights, blocks, the ray march) and the
road of src/sim/citadel.ts, as merged on origin/main (PR 82).

Round five's scene reads its heights, its road, its gate, its cells and its
structure sizes from here, so the art and the grey board agree by
construction. relief_check() compares the numbers with the TypeScript module's
own tests (relief.test.ts). Plain Python, no Blender: citadel_r5.py and
sight.py import it.

Sim px: x east, y south, h up; one cell is 32 px. A camera position is
(x, up, y), as CameraSpec in src/game/look3d/camera.ts.
"""
import math

CELL = 32
R2 = math.sqrt(0.5)
T1, T2, PLATEAU = 24, 48, 48
RAVINE = (612, 800)
DEEP = -115.2
WALL_U = (R2, -R2)
WALL_F = (R2, R2)

GATE = (452, 104)
HEAD = (590, 222)
GATE_S = 1.45
GATE_BACK = 25
GATEHOUSE_CENTRE = (GATE[0] - GATE_BACK * R2, GATE[1] - GATE_BACK * R2)
FOOT_F = 0.76 * GATE_S * CELL - GATE_BACK
FOOT = (GATE[0] + FOOT_F * R2, GATE[1] + FOOT_F * R2)
GATEHOUSE = dict(
    width=1.7 * GATE_S * CELL, depth=1.5 * GATE_S * CELL, height=2.5 * GATE_S * CELL,
    passage=0.95 * GATE_S * CELL + 8, arch=1.35 * GATE_S * CELL,
    drumRadius=0.62 * GATE_S * CELL, drumHeight=3.1 * GATE_S * CELL)
WALL_TOP = PLATEAU + 2 * CELL
BASTION_TOP = PLATEAU + 2.2 * CELL
BASTION_R = 0.8 * CELL
PLATFORM_R = 0.95 * CELL
WALL_HALF = 0.4 * CELL
TIER_TWO = dict(edge=167.9, top=144)

# src/sim/citadel.ts
PATH = [(960, 424), (600, 424), (566, 410), (556, 384), (560, 344), (596, 320),
        (842, 320), (872, 302), (880, 276), (872, 236), (848, 222), (590, 222),
        (452, 104), (384, 68), (290, 44), (180, 34)]
HIGH = [(12, 6), (17, 1), (29, 6), (14, 12)]
GROUND = [(20, 11), (19, 8), (24, 8), (28, 14), (13, 5), (16, 2)]


def centre_of(c):
    return ((c[0] + 0.5) * CELL, (c[1] + 0.5) * CELL)


def along(p, u, f):
    return (p[0] + WALL_U[0] * u + WALL_F[0] * f, p[1] + WALL_U[1] * u + WALL_F[1] * f)


CELLS = [  # relief.ts CITADEL_CELLS: cell, the height a tower stands at, high, where
    ((12, 6), BASTION_TOP, True, "bastion (west)"),
    ((17, 1), BASTION_TOP, True, "bastion (east)"),
    ((29, 6), T2 + 0.9 * CELL, True, "crag"),
    ((14, 12), CELL, True, "knoll"),
    ((20, 11), T1, False, "terrace 24"),
    ((19, 8), T2, False, "terrace 48"),
    ((24, 8), T2, False, "terrace 48"),
    ((28, 14), 0, False, "low ground"),
    ((13, 5), PLATEAU, False, "wall-foot platform (west)"),
    ((16, 2), PLATEAU, False, "wall-foot platform (east)"),
]
assert sorted(c for c, *_ in CELLS) == sorted(HIGH + GROUND)


def terraces(x, y):
    if 852 <= x <= 904 and 238 <= y < 290:
        return T1
    if (x >= 548 and y < 262) or (x >= 548 and x <= 900 and y < 290):
        return T2
    if x >= 540 and 262 <= y < 386 and not (x < 584 and y > 340):
        return T1
    return 0


def ground_at(x, y):
    s = x + y
    if s < TIER_TWO["edge"]:
        return TIER_TWO["top"]
    if s < RAVINE[0]:
        return PLATEAU
    if s <= RAVINE[1]:
        return DEEP
    return terraces(x, y)


RAMPS = [
    dict(a=(557, 392), b=(560, 338), h0=0, h1=T1, width=46),
    dict(a=(879, 294), b=(873, 234), h0=T1, h1=T2, width=46),
    dict(a=(470.0, -90.1), b=(364.0, -196.1), h0=PLATEAU, h1=TIER_TWO["top"], width=1.7 * CELL),
]


def dir_of(a, b):
    d = math.hypot(b[0] - a[0], b[1] - a[1])
    return ((b[0] - a[0]) / d, (b[1] - a[1]) / d)


GATE_DRUMS = [along(GATEHOUSE_CENTRE, side * 1.05 * GATE_S * CELL, 0.09 * GATE_S * CELL) for side in (-1, 1)]
WALL_RUNS = [
    ([(-900, 1488), (-200, 788), centre_of((7, 11)), centre_of((12, 6))], [0.7, 0.7, 0.7, 0.9]),
    ([centre_of((17, 1)), (980, -392), (1500, -912)], [0.9, 0.7, 0.7]),
    ([centre_of((12, 6)), GATE_DRUMS[0]], [0.85, 0.75]),
    ([centre_of((17, 1)), GATE_DRUMS[1]], [0.85, 0.75]),
]
DRUMS = [((-200, 788), 0.9), ((980, -392), 0.9), ((-900, 1488), 1), ((1500, -912), 1), (centre_of((7, 11)), 0.85)]


def _blocks():
    out = []

    def blk(name, kind, c, hu, hf, u, bottom, top, structure, cell=None, poly=None):
        out.append(dict(name=name, kind=kind, c=c, hu=hu, hf=hf, u=u, bottom=bottom, top=top, structure=structure,
                        cell=cell, poly=poly))
    d = dir_of(HEAD, FOOT)
    ln = math.hypot(FOOT[0] - HEAD[0], FOOT[1] - HEAD[1])
    blk("bridge", "box", ((HEAD[0] + FOOT[0]) / 2, (HEAD[1] + FOOT[1]) / 2), ln / 2, 0.85 * CELL, d, PLATEAU - 12, PLATEAU,
        False)
    for cell, du in (((12, 6), -8), ((17, 1), 8)):
        blk("bastion", "disc", along(centre_of(cell), du, 0), BASTION_R, BASTION_R, WALL_U, PLATEAU, BASTION_TOP, False, cell)
    for cell in ((13, 5), (16, 2)):
        blk("platform", "disc", centre_of(cell), PLATFORM_R, PLATFORM_R, WALL_U, PLATEAU - 1.39 * CELL, PLATEAU, False, cell)
    blk("crag", "poly", (948, 210), 0, 0, WALL_U, T2, T2 + 0.9 * CELL, False, (29, 6),
        [(918, 182), (972, 180), (980, 236), (920, 240)])
    blk("knoll", "poly", (467, 401), 0, 0, WALL_U, 0, CELL, False, (14, 12),
        [(436, 374), (494, 372), (498, 428), (438, 430)])
    for c, scale in DRUMS:
        blk("drum", "disc", c, scale * CELL, scale * CELL, WALL_U, PLATEAU, PLATEAU + 3.2 * scale * CELL, True)
    for c in GATE_DRUMS:
        blk("gate drum", "disc", c, GATEHOUSE["drumRadius"], GATEHOUSE["drumRadius"], WALL_U, PLATEAU,
            PLATEAU + GATEHOUSE["drumHeight"], True)
    side = (GATEHOUSE["width"] - GATEHOUSE["passage"]) / 4
    for sgn in (-1, 1):
        blk("gatehouse", "box", along(GATEHOUSE_CENTRE, sgn * (GATEHOUSE["passage"] / 2 + side), 0), side,
            GATEHOUSE["depth"] / 2, WALL_U, PLATEAU, PLATEAU + GATEHOUSE["height"], True)
    blk("arch", "box", GATEHOUSE_CENTRE, GATEHOUSE["passage"] / 2, GATEHOUSE["depth"] / 2, WALL_U,
        PLATEAU + GATEHOUSE["arch"], PLATEAU + GATEHOUSE["height"], True)
    for pts, trims in WALL_RUNS:
        for i in range(len(pts) - 1):
            dd = dir_of(pts[i], pts[i + 1])
            a = (pts[i][0] + dd[0] * trims[i] * CELL, pts[i][1] + dd[1] * trims[i] * CELL)
            b = (pts[i + 1][0] - dd[0] * trims[i + 1] * CELL, pts[i + 1][1] - dd[1] * trims[i + 1] * CELL)
            ln = math.hypot(b[0] - a[0], b[1] - a[1])
            blk("wall", "box", ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), ln / 2, WALL_HALF, dd, PLATEAU, WALL_TOP, True)
    return out


BLOCKS = _blocks()
PIERS = []   # mesh.ts: the bridge's two piers at the thirds of the ravine, 14 px thick
for _s in (RAVINE[1] - 63, RAVINE[0] + 63):
    _t = (HEAD[0] + HEAD[1] - _s) / (HEAD[0] + HEAD[1] - FOOT[0] - FOOT[1])
    PIERS.append((HEAD[0] + (FOOT[0] - HEAD[0]) * _t, HEAD[1] + (FOOT[1] - HEAD[1]) * _t))


def in_poly(x, y, poly):
    inside = False
    j = len(poly) - 1
    for i in range(len(poly)):
        a, b = poly[i], poly[j]
        if (a[1] > y) != (b[1] > y) and x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]:
            inside = not inside
        j = i
    return inside


def in_block(x, y, b):
    if b["kind"] == "poly":
        return in_poly(x, y, b["poly"])
    dx, dy = x - b["c"][0], y - b["c"][1]
    if b["kind"] == "disc":
        return dx * dx + dy * dy <= b["hu"] * b["hu"]
    u = dx * b["u"][0] + dy * b["u"][1]
    f = -dx * b["u"][1] + dy * b["u"][0]
    return abs(u) <= b["hu"] and abs(f) <= b["hf"]


def ramp_at(x, y, r):
    dx, dy = r["b"][0] - r["a"][0], r["b"][1] - r["a"][1]
    l2 = dx * dx + dy * dy
    t = ((x - r["a"][0]) * dx + (y - r["a"][1]) * dy) / l2
    if t < 0 or t > 1:
        return None
    off = abs((x - r["a"][0]) * dy - (y - r["a"][1]) * dx) / math.sqrt(l2)
    return r["h0"] + (r["h1"] - r["h0"]) * t if off <= r["width"] / 2 else None


def under(x, y, solid):
    h = ground_at(x, y)
    for r in RAMPS:
        at = ramp_at(x, y, r)
        if at is not None and at > h:
            h = at
    owner = None
    for b in BLOCKS:
        if (b["structure"] and not solid) or b["top"] <= h or not in_block(x, y, b):
            continue
        h = b["top"]
        owner = b
    return h, owner


def height_at(x, y):
    return under(x, y, False)[0]


TOP = PLATEAU + GATEHOUSE["drumHeight"] + 2
STEP = 2


def _inside(o, dx, dy, dz, t):
    h = o[1] + dy * t
    x, y = o[0] + dx * t, o[2] + dz * t
    hh, blk = under(x, y, True)
    if h > hh:
        return False
    if blk is not None and blk["name"] == "arch" and h < blk["bottom"]:
        return h <= under(x, y, False)[0]
    return True


def hit(o, d):
    """relief.ts hit(): o and d are (x, up, y). Returns (x, y, height, block) or None."""
    n = math.sqrt(d[0] ** 2 + d[1] ** 2 + d[2] ** 2)
    dx, dy, dz = d[0] / n, d[1] / n, d[2] / n
    if dy >= -1e-6:
        return None
    t = max(0.0, (o[1] - TOP) / -dy)
    end = (o[1] - DEEP + 1) / -dy
    prev = t
    while t <= end:
        if _inside(o, dx, dy, dz, t):
            break
        prev = t
        t += STEP
    if t > end:
        return None
    lo, hi = prev, t
    for _ in range(12):
        mid = (lo + hi) / 2
        if _inside(o, dx, dy, dz, mid):
            hi = mid
        else:
            lo = mid
    x, y = o[0] + dx * hi, o[2] + dz * hi
    h = o[1] + dy * hi
    hh, blk = under(x, y, True)
    if blk is not None and blk["name"] == "arch" and h < blk["bottom"]:
        return (x, y, height_at(x, y), None)
    return (x, y, hh, blk)


def seen_grey(cam, p, h=None):
    """relief.test.ts seen(): the ground (or a cell top at height h) at p is the first thing the ray meets."""
    h = height_at(*p) if h is None else h
    m = hit(cam, (p[0] - cam[0], h - cam[1], p[1] - cam[2]))
    return m is not None and math.hypot(m[0] - p[0], m[1] - p[1]) < 1.5 and abs(m[2] - h) < 1.5


def path_len(path=PATH):
    return sum(math.dist(a, b) for a, b in zip(path, path[1:]))


GATE_DIST = path_len(PATH[:PATH.index(GATE) + 1])


def point_at(dist, path=PATH):
    """The road point `dist` px in, and the direction there."""
    for a, b in zip(path, path[1:]):
        ln = math.dist(a, b)
        if dist <= ln:
            f = dist / ln
            return (a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f), (b[0] - a[0], b[1] - a[1])
        dist -= ln
    a, b = path[-2], path[-1]
    return b, (b[0] - a[0], b[1] - a[1])


def road_samples(step=2.0, start=0.0, stop=None):
    """(distance, point) every `step` px along the road."""
    stop = path_len() if stop is None else stop
    out = []
    d = start
    while d <= stop + 1e-6:
        out.append((d, point_at(d)[0]))
        d += step
    return out


def yard_samples():
    """relief.test.ts: the yard's road every 2 px from the gate, with its distance past the gate."""
    out, run = [], 0.0
    i0 = PATH.index(GATE)
    for i in range(i0 + 1, len(PATH)):
        a, b = PATH[i - 1], PATH[i]
        ln = math.dist(a, b)
        n = math.ceil(ln / 2)
        for k in range(n):
            out.append((run + ln * k / n, (a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n)))
        run += ln
    return out


def relief_check():
    """The numbers relief.test.ts holds, from this port."""
    for c, h, _hi, _w in CELLS:
        assert abs(height_at(*centre_of(c)) - h) < 1e-6, c
    assert height_at(400, 300) == DEEP and height_at(530, 170) == PLATEAU and height_at(40, 40) == 144
    assert abs(path_len() - 1608.8) < 0.1 and abs(GATE_DIST - 1324.4) < 0.1
    cam = (2277, 2075, 397)
    hidden = [d for d, p in yard_samples() if not seen_grey(cam, p)]
    assert max(hidden) < 170 and any(d > 65 for d in hidden), hidden
    return len(hidden), len(yard_samples()), max(hidden)


if __name__ == "__main__":
    print(relief_check())
