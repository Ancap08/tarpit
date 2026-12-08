"""Rough stills of the citadel's first tier (level 31) in the 3D look: three
takes, each from the game's landscape and portrait cameras, and a wide shot of
the whole five-tier citadel.

Run from the repo root (OUT is a scratch folder for the PNGs and costs.json):

  B=/Applications/Blender.app/Contents/MacOS/Blender
  $B -b --factory-startup -P docs/review/citadel-stills/citadel_stills.py -- OUT [A B C] [--wide X]

Layouts are in sim px (x east, y south, h up; the board is 960 x 480) and
drawn with stills_kit.py. Take A uses level 31's road and build cells as they
are (src/sim/keepSite.json); takes B and C draw new ones.
"""

import json
import math
import random
import sys
from pathlib import Path

import bpy
from mathutils import Vector

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import stills_kit as K  # noqa: E402
from stills_kit import B, CELL  # noqa: E402

REPO = HERE.parents[2]
SITE = json.loads((REPO / "src/sim/keepSite.json").read_text())
R2 = math.sqrt(0.5)
U = (R2, -R2)   # along a SE-facing wall, toward the north-east (sim)
F = (R2, R2)    # facing south-east, toward the enemy (sim)
SE = -math.pi / 4  # the same facing as a Blender angle


def frame(c, u, f):
    return (c[0] + u * U[0] + f * F[0], c[1] + u * U[1] + f * F[1])


def seg_dist(p, a, b):
    ax, ay, bx, by = a[0], a[1], b[0], b[1]
    dx, dy = bx - ax, by - ay
    t = max(0, min(1, ((p[0] - ax) * dx + (p[1] - ay) * dy) / (dx * dx + dy * dy)))
    return math.hypot(p[0] - ax - t * dx, p[1] - ay - t * dy)


def road_clear(cells, path):
    """Smallest distance from a cell's centre to the road's centre line (36 px keeps a cell off a 40 px road)."""
    worst = 1e9
    for c in cells:
        p = ((c[0] + 0.5) * CELL, (c[1] + 0.5) * CELL)
        worst = min(worst, min(seg_dist(p, a[:2], b[:2]) for a, b in zip(path, path[1:])))
    return worst


def path_len(path):
    return sum(math.dist(a[:2], b[:2]) for a, b in zip(path, path[1:]))


def point_at(path, dist):
    for a, b in zip(path, path[1:]):
        L = math.dist(a[:2], b[:2])
        if dist <= L:
            f = dist / L
            return tuple(a[i] + (b[i] - a[i]) * f for i in range(len(a))), (b[0] - a[0], b[1] - a[1])
        dist -= L
    return path[-1], (path[-1][0] - path[-2][0], path[-1][1] - path[-2][1])


# ---------------------------------------------------------------- shared


def ramp_solid(geo, a, b, width=K.ROAD_W + 0.2, colours=K.GRANITE, rng=None):
    """Rock under a sloping stretch of road from a to b (sim px with h), down to the ground below the lower end."""
    rng = rng or random.Random(5)
    pa, pb = B(*a), B(*b)
    d = (pb - pa).to_2d().normalized()
    n = Vector((-d.y, d.x)) * width / 2
    base = min(pa.z, pb.z) - 0.05
    pts = []
    for p in (pa, pb):
        pts.append((Vector((p.x + n.x, p.y + n.y, p.z)), Vector((p.x - n.x, p.y - n.y, p.z))))
    (al, ar), (bl, br) = pts
    def down(v):
        return Vector((v.x, v.y, base))
    for side in ((al, bl), (br, ar)):
        geo.face([down(side[0]), down(side[1]), side[1], side[0]], rng.choice(colours))
    geo.face([down(bl), down(br), br, bl], rng.choice(colours))
    geo.face([al, bl, br, ar], K.TERRACE)


ABOVE = []
PAVING = "#706C64"  # darker than the road so the yard road reads
FIRST = {}
DEBUG = False


def tiers_above(geo, lib, coll, first, rng, start_h=5.0, count=4, flip=1):
    """Tiers two to five, stepping up toward the north-west. `first` is the
    centre of tier two's front edge in sim px. Each tier: a rock pedestal, a
    wall with drum towers along its front, a gatehouse, houses behind, and a
    ramp up the face of the next cliff; the keep crowns the last."""
    widths = (27, 22, 17, 12)
    heights = (start_h, start_h + 4.2, start_h + 7.8, start_h + 10.8)
    depth, step = 9.0, 7.2  # cells
    gates = []
    prev = (None, 0.0)  # the first ramp climbs from the ground
    geo = ABOVE[0] if ABOVE else geo
    for k in range(count):
        W, H = widths[k] * CELL, heights[k] * CELL
        c = frame(first, (k * 1.2) * CELL * flip, -k * step * CELL)
        poly = [frame(c, -W / 2, 0), frame(c, W / 2, 0), frame(c, W / 2 * 0.9, -depth * CELL * 2.2),
                frame(c, -W / 2 * 0.9, -depth * CELL * 2.2)]
        geo.rock([tuple(B(*p))[:2] for p in poly], 0, H / CELL, rng, top=K.TURF_PATCH[1], rings=4, jitter=0.4,
                 skirt=1.4 + 0.25 * H / CELL)
        # the wall along the front, set back from the cliff edge
        z = H / CELL
        inset = -0.55 * CELL
        g = (0.22 if (k % 2 == 0) == (flip > 0) else -0.22) * W
        ends = [(-W / 2 + 18, inset), (W / 2 - 18, inset)]
        pts = [B(*frame(c, u, f)) for u, f in ends]
        inside = B(*frame(c, 0, -4 * CELL))
        gate_at = B(*frame(c, g, inset))
        gw = 1.4
        dirv = (pts[1] - pts[0]).to_2d().normalized()
        left_end = gate_at.to_2d() - dirv * gw
        right_end = gate_at.to_2d() + dirv * gw
        wall_h = 1.7 + 0.15 * k
        K.wall(geo, pts[0].to_2d(), left_end, wall_h, z0=z, rng=rng, inside=inside)
        K.wall(geo, right_end, pts[1].to_2d(), wall_h, z0=z, rng=rng, inside=inside)
        for p in pts:
            K.drum(geo, p.to_2d(), 0.75, wall_h + 1.3, z0=z, roof=True, rng=rng, flag=K.BLUE)
        for u in (-W / 4, W / 4):
            if abs(u - g) > 3 * CELL:
                K.drum(geo, B(*frame(c, u, inset)).to_2d(), 0.6, wall_h + 0.7, z0=z, roof=False, rng=rng)
        K.gatehouse(geo, gate_at.to_2d(), SE, z0=z, scale=1.15 + 0.1 * k)
        gates.append((frame(c, g, inset), H))
        # houses and a hall behind the wall
        if k < count - 1:
            for i in range(5):
                u = rng.uniform(-W / 2 + 60, W / 2 - 60)
                if abs(u - g) < 70:
                    continue
                p = B(*frame(c, u, -rng.uniform(70, 150)))
                piece = rng.choice(("HouseA", "HouseB", "Cottage"))
                lib.place(piece, (p.x, p.y, z), rot=SE + math.pi / 2 + rng.uniform(-.3, .3) + math.pi, scale=0.75, coll=coll)
        else:
            K.keep_tower(geo, B(*frame(c, 0, -5.2 * CELL)).to_2d(), z, w=3.2, h=4.8)
        # the ramp from the tier below up this cliff's face to this gate
        if prev is not None:
            pc, pH = prev
            fr = 0.75 * CELL  # in front of the cliff face
            start_u = -g * 0.9
            a = (*frame(c, start_u, fr), pH)
            m = (*frame(c, g + (1 if start_u < g else -1) * 2.2 * CELL, fr), H - 4)
            b = (*frame(c, g, fr * 0.4), H)
            ramp_solid(geo, a, m, rng=rng)
            K.road(geo, [a, m, b])
        prev = (c, H)
    return gates


def mountains(lib, coll, centre_sim, rng, spread=1.0, citadel=None):
    """Snow peaks from the Pass kit standing behind the citadel."""
    pieces = ("PeakA", "PeakB", "PeakC", "PeakD", "PeakSaddle", "PeakRidge", "PeakHorn", "MountainTall", "MountainWall")
    natives = {"PeakA": 1.82, "PeakB": 1.53, "PeakC": 2.12, "PeakD": 2.01, "PeakSaddle": 1.71, "PeakRidge": 1.42,
               "PeakHorn": 2.45, "MountainTall": 1.62, "MountainWall": 0.83, "MountainBroad": 1.40}
    for i in range(34):
        ang = math.radians(rng.uniform(-35, 125))  # from east round through north to west (sim)
        r = rng.uniform(700, 1500) * spread
        x = centre_sim[0] - r * math.cos(ang) * 0.9 + 200
        y = centre_sim[1] - r * math.sin(ang)
        piece = rng.choice(pieces)
        h = rng.uniform(10, 18) * (r / 900)
        if y > -150 and x > -300:
            continue  # nothing between the board and either camera
        if citadel and seg_dist((x, y), citadel, (citadel[0] - 700, citadel[1] - 700)) < 420 + h * 12:
            continue  # nor in front of or on the citadel
        lib.place(piece, B(x, y), rot=rng.uniform(-.4, .4), scale=h / natives[piece], coll=coll)
    if citadel:
        # the mountain the citadel is built against: a high massif behind the keep and shoulders either side
        cx, cy = citadel
        nw = (-R2, -R2)
        for (u, back, piece, h) in ((0, 1150, "PeakHorn", 34), (-420, 900, "PeakSaddle", 22), (430, 880, "PeakD", 24),
                                    (-640, 560, "MountainTall", 13), (650, 520, "MountainBroad", 12),
                                    (-900, 1100, "PeakRidge", 20), (900, 1150, "PeakA", 22)):
            x = cx + back * nw[0] + u * U[0]
            y = cy + back * nw[1] + u * U[1]
            lib.place(piece, B(x, y), rot=SE + math.pi / 4 + rng.uniform(-.2, .2), scale=h / natives[piece], coll=coll)


def scatter(lib, coll, rng, keep_clear, n=260, box=(-400, -350, 1500, 900)):
    """Pines, boulders and scree around the board, not on anything in `keep_clear(x, y)`."""
    stands = (("AlpinePine", 2.49, 84, .5), ("SnowPine", 2.49, 80, .25), ("DeadPine", 2.38, 70, .08),
              ("Boulder", 1.17, 18, .1), ("Shrub", 0.5, 12, .07))
    placed = 0
    tries = 0
    while placed < n and tries < n * 30:
        tries += 1
        x, y = rng.uniform(box[0], box[2]), rng.uniform(box[1], box[3])
        if keep_clear(x, y):
            continue
        r = rng.random()
        acc = 0
        for name, native, h, share in stands:
            acc += share
            if r <= acc:
                break
        s = rng.uniform(0.8, 1.25)
        lib.place(name, B(x, y), rot=rng.uniform(0, math.tau), scale=h / CELL / native * s, coll=coll)
        placed += 1


def on_board(x, y, margin=24):
    return -margin < x < 960 + margin and -margin < y < 480 + margin


def place_towers(lib, coll, picks):
    """picks: [(kind, cell, h_px, face_toward_sim)]"""
    for kind, cell, h, tgt in picks:
        x, y = (cell[0] + .5) * CELL, (cell[1] + .5) * CELL
        p = B(x, y, h)
        rot = K.facing(tgt[0] - x, -(tgt[1] - y))
        if kind == "cannon":
            lib.place("Cannon", p, rot=rot, scale=1.4, coll=coll)
        elif kind == "mortar":
            lib.place("Mortar", p, rot=rot, scale=1.4, coll=coll)
        else:
            plat = "Platform" if kind == "archer" else "PlatformM"
            lib.place(plat, p, rot=rot, scale=1.0, coll=coll)
            rig = "ArcherRig" if kind == "archer" else "MusketeerRig"
            lib.place(rig, (p.x, p.y, p.z + 0.25), rot=rot, scale=1.4, coll=coll)


def place_enemies(lib, coll, path, picks):
    """picks: [(rig, distance along path in px, side offset px)]"""
    for rig, dist, side in picks:
        pt, d = point_at(path, dist)
        h = pt[2] if len(pt) > 2 else 0
        n = (-d[1], d[0])
        L = math.hypot(*n) or 1
        x, y = pt[0] + n[0] / L * side, pt[1] + n[1] / L * side
        lib.place(rig, B(x, y, h + 1), rot=K.facing(d[0], -d[1]), scale=1.4, coll=coll)


# ---------------------------------------------------------------- the takes


RING_A = [("bast", (432, 240)), ("bast", (496, 144)), ("drum", (690, 150)), ("bast", (720, 240)),
          ("gate", (744, 297)), ("low", (742, 408)), ("bast", (496, 432)), ("drum", (420, 340))]
WALL_A = (2.2, 2.2, 2.2, 2.2, 0.5, 0.5, 1.2, 2.0)


def take_a(geo, roads, marks, lib, coll, rng):
    """Today's map, walled. Level 31's road and cells unchanged: a ward wall
    round the yard with the gatehouse where the road meets it, the keep at the
    road's end, and the cliff of tier two filling the board's empty west."""
    path = [(p["x"], p["y"], 0) for p in SITE["path"]]
    road_draw = [(1060, 90, 0)] + path
    cells = [(s["col"], s["row"]) for s in SITE["buildSites"]]
    high = {(s["col"], s["row"]) for s in SITE["highSites"]}
    gate, gdir = point_at(path, path_len(path) - 275)
    K.road(roads, road_draw)
    geo.face([tuple(B(*p, 0.6)) for _, p in RING_A], PAVING)  # paving in the yard
    bh = 1.6  # wall-spot height in cells (51 px, the Pass crest's top)
    hp = bh * CELL
    ring = RING_A
    inside = B(600, 300)
    pts = [B(*p) for _, p in ring]
    for i, (kind, p) in enumerate(ring):
        a, b = pts[i].to_2d(), pts[(i + 1) % len(ring)].to_2d()
        trim = {"gate": 1.9, "bast": 0.9}
        a = a + (b - a).normalized() * trim.get(ring[i][0], 0)
        b = b + (a - b).normalized() * trim.get(ring[(i + 1) % len(ring)][0], 0)
        # the walls on the cameras' side (south for landscape, east for portrait) stay low, so no cell hides behind them
        K.wall(geo, a, b, WALL_A[i], rng=rng, inside=inside)
    for kind, p in ring:
        if kind == "bast":
            K.bastion(geo, B(*p).to_2d(), 1.0, bh, rng=rng)
        elif kind == "drum":
            K.drum(geo, B(*p).to_2d(), 0.75, 3.0, roof=True, rng=rng, flag=K.BLUE)
        elif kind == "low":
            K.drum(geo, B(*p).to_2d(), 0.6, 1.0, roof=False, rng=rng)
        else:
            K.gatehouse(geo, B(*p).to_2d(), SE, scale=1.1)
    # the keep at the road's end
    end = path[-1]
    # kept low: anything tall in the yard hides the north wall spot from the landscape camera
    K.gatehouse(geo, B(end[0] - 22, end[1] - 22).to_2d(), SE, scale=0.6, flags=(K.GOLD, K.GOLD))
    # tier two's cliff over the board's empty west, then the rest
    FIRST["A"] = (150, 180)
    gates = tiers_above(geo, lib, coll, FIRST["A"], rng, start_h=4.6)
    for c in cells:
        mark(marks, c, hp if c in high else 0)
    def clear(x, y):
        if on_board(x, y, 30) or x + y < 520 or (x < 200 and y < 700):
            return True
        return False
    return dict(path=path, cells=cells, high=high, gate=RING_A[4][1], gate_front=36, clear=clear, hp=hp, gates=gates,
                towers=[("cannon", (15, 13), hp, (600, 380)), ("archer", (22, 7), hp, (760, 300)),
                        ("musketeer", (13, 7), hp, (600, 300)), ("archer", (26, 10), 0, (850, 300)),
                        ("cannon", (25, 5), 0, (880, 220))],
                enemies=[("TrollRig", path_len(path) - 300, 0), ("ShieldbearerRig", path_len(path) - 345, -6),
                         ("ShieldbearerRig", path_len(path) - 372, 7), ("GoblinRig", path_len(path) - 420, 0),
                         ("GoblinRig", path_len(path) - 455, -8), ("WolfRig", path_len(path) - 520, 4),
                         ("GoblinRig", 60, 0), ("GoblinRig", 95, 6)])


def mark(geo, cell, h):
    K.mark(geo, cell, h)


def take_b(geo, roads, marks, lib, coll, rng):
    """Switchbacks up the shoulder. More mountain than masonry: the road
    zigzags up two rock terraces to a short wall and gatehouse plugging a
    cleft at the top left, with tier two right behind it."""
    t1, t2 = 24, 48
    path = [(1000, 424, 0), (600, 424, 0), (566, 410, 0), (556, 384, 4), (560, 344, t1), (596, 320, t1),
            (842, 320, t1), (872, 302, t1), (880, 276, t1 + 4), (872, 232, t2), (840, 200, t2), (520, 200, t2),
            (470, 186, t2), (428, 160, t2), (360, 110, t2), (262, 74, t2), (178, 58, t2)]
    K.road(roads, [(1100, 424, 0)] + path)
    ramp_solid(geo, (556, 384, 0), (560, 340, t1), rng=rng)
    ramp_solid(geo, (880, 286, t1), (872, 236, t2), rng=rng)
    # terraces: rock steps with flat tops
    z1, z2 = t1 / CELL, t2 / CELL
    def poly(*pts):
        return [tuple(B(*p))[:2] for p in pts]
    geo.rock(poly((590, 386), (1500, 386), (1500, -300), (590, -300)), 0, z1, rng, top="#6F776A", rings=1, jitter=.1)
    geo.rock(poly((534, 384), (566, 384), (566, -300), (534, -300)), 0, z1, rng, top="#6F776A", rings=1, jitter=.1)
    geo.rock(poly((280, 264), (548, 264), (548, 290), (900, 290), (900, 262), (1500, 262), (1500, -400), (280, -400)),
             0, z2, rng, top="#80857A", rings=1, jitter=.12)
    # the cleft: two rock spurs with the gate wall between them
    # the Pass kit's own granite for the spurs either side of the cleft
    lib.place("MountainLow", B(210, 300), rot=0.2, scale=2.0 / 1.13, coll=coll)
    lib.place("MountainCrag", B(720, 10, t2), rot=-0.3, scale=4.6 / 1.70, coll=coll)
    lib.place("MountainTall", B(40, 170), rot=0.4, scale=5.4 / 1.62, coll=coll)
    lib.place("MountainTwin", B(-150, 330), rot=0.1, scale=4.0 / 1.52, coll=coll)
    geo.face([tuple(B(*p, t2 + 0.6)) for p in ((430, 162), (470, 110), (330, 40), (160, 30), (150, 90), (300, 140))], PAVING)
    # crag high site in the east, knoll high site in the south-west
    hp = 1.5 * CELL
    geo.rock(poly((918, 182), (972, 180), (980, 236), (920, 240)), z2, z2 + 0.9, rng, top=K.TERRACE, rings=2, jitter=.08, skirt=.5)
    geo.rock(poly((468, 278), (526, 276), (530, 332), (470, 334)), 0, 1.5, rng, top=K.TERRACE, rings=2, jitter=.08, skirt=.5)
    gate = (430, 162)
    a, b = B(368, 240), B(528, 80)
    gp = B(*gate)
    inside = B(330, 100)
    d = (b - a).to_2d().normalized()
    K.wall(geo, a.to_2d() + d * 0.9, gp.to_2d() - d * 1.8, 1.5, z0=z2, rng=rng, inside=inside)
    K.wall(geo, gp.to_2d() + d * 1.8, b.to_2d() - d * 0.9, 1.5, z0=z2, rng=rng, inside=inside)
    K.gatehouse(geo, gp.to_2d(), SE, z0=z2, scale=1.45)
    K.bastion(geo, B(368, 240).to_2d(), 1.0, 1.2, z0=z2, rng=rng)
    K.bastion(geo, B(528, 80).to_2d(), 1.0, 1.2, z0=z2, rng=rng)
    FIRST["B"] = (130, -70)
    gates = tiers_above(geo, lib, coll, FIRST["B"], rng, start_h=5.4, flip=-1)
    high_h = {(11, 7): t2 + 1.2 * CELL, (16, 2): t2 + 1.2 * CELL, (29, 6): t2 + 0.9 * CELL, (15, 9): 1.5 * CELL}
    ground = {(20, 11): t1, (25, 11): t1, (19, 7): t2, (24, 7): t2, (22, 14): 0, (28, 14): 0}
    cells = list(ground) + list(high_h)
    for c in cells:
        mark(marks, c, high_h.get(c, ground.get(c)))
    def clear(x, y):
        return on_board(x, y, 30) or (x < 300 and y < 400) or (x + y < 500)
    hts = {**ground, **high_h}
    return dict(path=path, cells=cells, high=set(high_h), gate=gate, clear=clear, hp=hp, gates=gates, heights=hts, gate_h=t2, gate_front=44,
                towers=[("cannon", (11, 7), hts[(11, 7)], (520, 200)), ("archer", (16, 2), hts[(16, 2)], (600, 200)),
                        ("musketeer", (29, 6), hts[(29, 6)], (860, 300)), ("archer", (20, 11), t1, (700, 320)),
                        ("cannon", (24, 7), t2, (760, 200)), ("archer", (22, 14), 0, (720, 424))],
                enemies=[("TrollRig", path_len(path) - 300, 0), ("ShieldbearerRig", path_len(path) - 345, -6),
                         ("ShieldbearerRig", path_len(path) - 372, 7), ("GoblinRig", path_len(path) - 430, 0),
                         ("WolfRig", path_len(path) - 470, -6), ("GoblinRig", path_len(path) - 560, 5),
                         ("GoblinRig", 120, 0), ("GoblinRig", 160, 6)])


def take_c(geo, roads, marks, lib, coll, rng):
    """The bridge gate. More masonry: a ravine cuts the board on the diagonal.
    The road winds through the field, runs along the near lip under the wall's
    bastions, and turns across a stone bridge to the gatehouse on the far lip.
    The upper tiers stand back in the haze."""
    path = [(1000, 410, 0), (880, 410, 0), (840, 370, 0), (840, 150, 0), (800, 110, 0), (700, 110, 0), (480, 330, 0),
            (405, 255, 0), (392, 240, 0), (330, 190, 0), (250, 140, 0), (176, 112, 0)]
    K.road(roads, [(1100, 410, 0)] + path)
    def poly(*pts):
        return [tuple(B(*p))[:2] for p in pts]
    lo, hi, deep = RAVINE_C[0], RAVINE_C[1], -4.0
    far = 1400
    def band(s0, s1):
        return poly((s0 + far, -far), (s1 + far, -far), (s1 - far, far), (s0 - far, far))
    geo.rock(band(lo - 34, lo), deep, 0, rng, top=K.TERRACE, rings=3, jitter=.3)
    geo.rock(band(hi, hi + 34), deep, 0, rng, top=K.TERRACE, rings=3, jitter=.3)
    geo.face([(*p, deep + 0.4) for p in band(lo, hi)], "#34474F")  # the stream far below
    # the bridge: a deck on two piers, parapets each side
    a, b = B(500, 350), B(398, 248)
    d = (b - a).to_2d()
    mid = (a + b) / 2
    rot = math.atan2(d.y, d.x)
    span = d.length
    geo.box((mid.x, mid.y, -0.4), (span, 1.7, 0.42), rot, K.MASONRY[0], top=K.CAP)
    for side in (-1, 1):
        n = Vector((-d.y, d.x)).normalized() * 0.8 * side
        geo.box((mid.x + n.x, mid.y + n.y, 0), (span, 0.16, 0.32), rot, K.MASONRY[1], top=K.CAP)
    for f in (0.36, 0.64):
        p = a.to_2d() + d * f
        geo.box((p.x, p.y, deep + 0.4), (0.7, 1.5, -deep - 0.8), rot, K.MASONRY_DARK)
    # the curtain along the far lip, through the bastions and the gatehouse
    gate = (392, 240)
    gp = B(*gate)
    hp = 1.6 * CELL
    high = [(9, 10), (15, 4), (17, 2), (19, 0)]
    centre = lambda c: ((c[0] + .5) * CELL, (c[1] + .5) * CELL)
    line = [(-200, 840), (centre((9, 10))), gate, centre((15, 4)), centre((17, 2)), centre((19, 0)), (760, -120)]
    inside = B(200, 150)
    P = [B(*p).to_2d() for p in line]
    gi = 2
    for i in range(len(P) - 1):
        a2, b2 = P[i], P[i + 1]
        b2 = b2 + (a2 - b2).normalized() * (2.2 if i + 1 == gi else 0.9 if 0 < i + 1 < len(P) - 1 else 0)
        a2 = a2 + (b2 - a2).normalized() * (2.2 if i == gi else 0.9 if 0 < i < len(P) - 1 else 0)
        K.wall(geo, a2, b2, 1.6, thick=0.8, rng=rng, inside=inside)
    K.gatehouse(geo, gp.to_2d(), SE, scale=1.6)
    for c in high:
        K.bastion(geo, B(*centre(c)).to_2d(), 1.0, 1.6, rng=rng)
    # paving in the ward behind the gate, and a few houses
    geo.face([tuple(B(*p, 1)) for p in ((392, 240), (330, 300), (160, 300), (100, 60), (300, 0), (470, 160))], PAVING)
    for x, y, piece in ((260, 40, "HouseA"), (150, 200, "HouseB"), (90, 110, "Cottage"), (340, 10, "HouseB")):
        lib.place(piece, B(x, y), rot=SE + math.pi / 2 + math.pi + rng.uniform(-.2, .2), scale=0.75, coll=coll)
    FIRST["C"] = (20, 10)
    gates = tiers_above(geo, lib, coll, FIRST["C"], rng, start_h=5.6)
    ground = [(27, 8), (24, 7), (24, 12), (19, 9), (21, 5), (16, 12)]
    cells = ground + high
    for c in cells:
        mark(marks, c, hp if c in high else 0)
    def clear(x, y):
        s = x + y
        return on_board(x, y, 30) or (lo - 60 < s < hi + 60) or s < 640
    L = path_len(path)
    return dict(path=path, cells=cells, high=set(high), gate=gate, gate_front=48, clear=clear, hp=hp, gates=gates,
                towers=[("cannon", (15, 4), hp, (560, 240)), ("archer", (9, 10), hp, (470, 330)),
                        ("musketeer", (17, 2), hp, (640, 170)), ("archer", (19, 9), 0, (560, 250)),
                        ("cannon", (24, 7), 0, (840, 250)), ("archer", (21, 5), 0, (720, 110))],
                enemies=[("TrollRig", L - 300, 0), ("ShieldbearerRig", L - 345, -6),
                         ("ShieldbearerRig", L - 372, 7), ("GoblinRig", L - 430, 0),
                         ("WolfRig", L - 480, -6), ("GoblinRig", L - 560, 5),
                         ("GoblinRig", 120, 0), ("GoblinRig", 160, 6)])


RAVINE_C = (660, 760)


TAKES = {"A": take_a, "B": take_b, "C": take_c}


def ground_plane(coll, hole=None):
    """Turf everywhere, with an optional hole (sim predicate on x + y) for C's ravine."""
    import bmesh
    me = bpy.data.meshes.new("ground")
    bm = bmesh.new()
    step = 16
    xs = range(-1600, 2600, step * 2)
    ys = range(-2400, 1700, step * 2)
    verts = {}
    for i, x in enumerate(xs):
        for j, y in enumerate(ys):
            verts[i, j] = bm.verts.new(B(x, y))
    for i in range(len(xs) - 1):
        for j in range(len(ys) - 1):
            cx, cy = xs[i] + step, ys[j] + step
            if hole and hole(cx, cy):
                continue
            bm.faces.new((verts[i, j], verts[i + 1, j], verts[i + 1, j + 1], verts[i, j + 1]))
    bm.to_mesh(me)
    bm.free()
    me.materials.append(K.turf_material())
    ob = bpy.data.objects.new("ground", me)
    coll.objects.link(ob)
    return ob


def build(take):
    K.reset()
    scene = bpy.context.scene
    lib = K.Library()
    for stem in ("pass-kit", "tower-guns", "longbow-archer", "musketeer", "goblin", "troll", "shieldbearer", "wolf"):
        lib.load(stem)
    # the musketeer's platform has the same name as the archer's
    for name in list(lib.roots):
        if name.startswith("Platform") and name != "Platform":
            lib.roots["PlatformM"] = lib.roots.pop(name)
    coll = bpy.data.collections.new("scene")
    scene.collection.children.link(coll)
    rng = random.Random(31)
    tier1 = K.Geo("tier1")
    roads = K.Geo("roads")
    marks = K.Geo("marks")
    above = K.Geo("above")
    ABOVE[:] = [above]
    # tiers above go into their own mesh so their cost is counted apart
    info = TAKES[take](tier1, roads, marks, lib, coll, rng)
    info["first"] = FIRST[take]
    hole = None
    if take == "C":
        hole = lambda x, y: RAVINE_C[0] < x + y < RAVINE_C[1]
    ground_plane(coll, hole)
    objs = {g.name: g.build(coll) for g in (tier1, above, roads, marks)}
    scatter(lib, coll, random.Random(7), info["clear"])
    mountains(lib, coll, (300, -300), random.Random(11), citadel=info["first"])
    info["sight"] = sight(scene, info, [objs["marks"], objs["roads"]])
    place_towers(lib, coll, info["towers"])
    place_enemies(lib, coll, info["path"], info["enemies"])
    return scene, info, objs


def sight(scene, info, skip):
    """Which build cells, how much of the road, and whether the gate can be
    seen from each game camera: a ray from each point to the camera that hits
    any scenery (not figures, marks or road) means it is hidden."""
    dg = bpy.context.evaluated_depsgraph_get()
    for o in skip:
        o.hide_set(True)
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    cams = {"landscape": K.LANDSCAPE["pos"], "portrait": K.PORTRAIT["pos"]}
    heights = info.get("heights", {})
    out = {}
    for name, pos in cams.items():
        eye = B(pos[0], pos[2], pos[1])
        def seen(p):
            d = eye - p
            hit, loc, _n, _i, ob, _m = scene.ray_cast(dg, p + d.normalized() * 0.05, d.normalized(), distance=d.length)
            if hit and DEBUG:
                print("HIT", ob.name, tuple(round(v, 2) for v in p), tuple(round(v, 2) for v in loc))
            return not hit
        hidden = []
        for c in info["cells"]:
            h = heights.get(c, info["hp"] if c in info["high"] else 0)
            lift = 8 if c in info["high"] else 3
            pts = [B((c[0] + fx) * CELL, (c[1] + fy) * CELL, h + lift) for fx, fy in ((.5, .5), (.2, .2), (.8, .2), (.2, .8), (.8, .8))]
            share = sum(seen(p) for p in pts) / len(pts)
            if share < 1:
                hidden.append([list(c), share])
        path = info["path"]
        total, vis = 0, 0
        L = path_len(path)
        for i in range(60):
            pt, _ = point_at(path, L * (i + .5) / 60)
            total += 1
            vis += seen(B(pt[0], pt[1], (pt[2] if len(pt) > 2 else 0) + 6))
        g = info["gate"]
        gh = info.get("gate_h", 0)
        gf = info.get("gate_front", 40)
        gate_seen = sum(seen(B(g[0] + gf * R2 + u * R2, g[1] + gf * R2 - u * R2, gh + v))
                        for u in (-10, 0, 10) for v in (10, 25, 40)) / 9
        out[name] = dict(cells_not_wholly_seen=hidden, road_seen_share=round(vis / total, 2), gate_seen_share=round(gate_seen, 2))
    for o in skip:
        o.hide_set(False)
    return out


def render(scene, cam, path, w, h):
    K.render_setup(scene, w, h)
    scene.camera = cam
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)


def export_bytes(objs, out):
    for o in bpy.context.scene.objects:
        o.select_set(False)
    for o in objs:
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(out), export_format="GLB", use_selection=True, export_apply=True,
                              export_materials="EXPORT", export_animations=False)
    size = out.stat().st_size
    out.unlink()
    return size


def main():
    argv = sys.argv[sys.argv.index("--") + 1:]
    out = Path(argv[0])
    out.mkdir(parents=True, exist_ok=True)
    wide = argv[argv.index("--wide") + 1] if "--wide" in argv else None
    named = [a for i, a in enumerate(argv[1:], 1) if a in TAKES and argv[i - 1] != "--wide"]
    takes = named or list(TAKES)
    costs = {}
    costs_path = out / "costs.json"
    if costs_path.exists():
        costs = json.loads(costs_path.read_text())
    for take in takes:
        scene, info, objs = build(take)
        clear_px = road_clear(info["cells"], info["path"])
        size = export_bytes([objs["tier1"]], out / f"tier-{take}.glb")
        size_above = export_bytes([objs["above"]], out / f"above-{take}.glb")
        costs[take] = dict(tier1_tris=objs["tier1"]["tris"], tier1_glb_bytes=size, above_tris=objs["above"]["tris"],
                           above_glb_bytes=size_above, road_px=round(path_len(info["path"])),
                           cell_to_road_min_px=round(clear_px, 1), cells=len(info["cells"]), high=len(info["high"]))
        costs[take]["sight"] = info["sight"]
        print("TAKE", take, json.dumps(costs[take]))
        K.light_and_world(scene, (33.75, 56.9))
        cam = K.camera(scene, "land", K.LANDSCAPE["pos"], K.LANDSCAPE["target"], K.LANDSCAPE["fov"], K.LANDSCAPE["fit"], 1688, 780)
        render(scene, cam, out / f"take-{take}-landscape.png", 1688, 780)
        scene.world.mist_settings.start, scene.world.mist_settings.depth = 85.9, 29.7
        cam = K.camera(scene, "port", K.PORTRAIT["pos"], K.PORTRAIT["target"], K.PORTRAIT["fov"], K.PORTRAIT["fit"], 780, 1688)
        render(scene, cam, out / f"take-{take}-portrait.png", 780, 1688)
        if take == wide:
            scene.world.mist_settings.start, scene.world.mist_settings.depth = 110, 160
            cam = K.camera(scene, "wide", (2150, 1350, 2050), (-160, 190, -170), 40, "HORIZONTAL", 1920, 1080, clip=900)
            render(scene, cam, out / f"take-{take}-wide.png", 1920, 1080)
    costs_path.write_text(json.dumps(costs, indent=2))


main()
