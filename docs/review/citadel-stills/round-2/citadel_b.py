"""Round two of the citadel stills: take B reworked, in two versions.

B1: the switchbacks, then a stone bridge over a ravine to the gate in the
castle wall. B2: the same climb with no ravine; the gate stands in the wall on
the plateau edge, between the cleft's rocks.

Run from the repo root (OUT is a scratch folder for the PNGs and costs.json):

  B=/Applications/Blender.app/Contents/MacOS/Blender
  $B -b --factory-startup -P docs/review/citadel-stills/round-2/citadel_b.py -- OUT [B1 B2] [--wide B1]

Builds on round one's kit (../stills_kit.py), unchanged. Layouts are in sim px
(x east, y south, h up; the board is 960 x 480).

Round one placed every figure facing backwards: the shipped models face
Blender's +Y (three.js -Z, see yawTo in src/game/look3d/figures.ts), not -Y.
yaw() below follows the game.
"""

import json
import math
import random
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
import stills_kit as K  # noqa: E402
from stills_kit import B, CELL  # noqa: E402

R2 = math.sqrt(0.5)
U = (R2, -R2)   # along a south-east-facing wall, toward the north-east (sim)
F = (R2, R2)    # facing south-east, toward the enemy (sim)
SE = -math.pi / 4
T1, T2 = 24, 48                 # terrace heights, px
PLATEAU = 48                    # the castle's ground, px
RAVINE = (612, 712)             # B1: the ravine between these values of x + y
WALL_S = 588                    # the castle wall runs along x + y = WALL_S
DEEP = -5.0                     # ravine floor, cells
PAVING = "#706C64"
SNOW = "#EEF3F8"
FLAME = "#FFB050"
RED = "#A63A30"

# The road: two switchbacks up the terraces, the last leg west, then to the gate,
# then the yard to the foot of tier two's ramp. Heights in px.
PATH = [(1000, 424, 0), (600, 424, 0), (566, 410, 0), (556, 384, 4), (560, 344, T1), (596, 320, T1),
        (842, 320, T1), (872, 302, T1), (880, 276, T1 + 4), (872, 232, T2), (840, 200, T2), (548, 200, T2),
        (448, 108, T2), (380, 72, T2), (290, 48, T2), (180, 36, T2)]
GATE = (448, 108)
HIGH = {(12, 6): PLATEAU + 1.6 * CELL, (17, 1): PLATEAU + 1.6 * CELL, (29, 6): T2 + 0.9 * CELL, (14, 10): 1.0 * CELL}
GROUND = {(20, 11): T1, (25, 11): T1, (19, 7): T2, (24, 7): T2, (22, 14): 0, (28, 14): 0}


def yaw(dx, dy):
    """The game's yawTo: turn a model to face the sim direction (dx, dy)."""
    return math.atan2(-dx, -dy)


def frame(c, u, f):
    return (c[0] + u * U[0] + f * F[0], c[1] + u * U[1] + f * F[1])


def seg_dist(p, a, b):
    dx, dy = b[0] - a[0], b[1] - a[1]
    t = max(0, min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy)))
    return math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy)


def road_dist(p, path=PATH):
    return min(seg_dist(p, a[:2], b[:2]) for a, b in zip(path, path[1:]))


def path_len(path):
    return sum(math.dist(a[:2], b[:2]) for a, b in zip(path, path[1:]))


def point_at(path, dist):
    for a, b in zip(path, path[1:]):
        L = math.dist(a[:2], b[:2])
        if dist <= L:
            f = dist / L
            return tuple(a[i] + (b[i] - a[i]) * f for i in range(3)), (b[0] - a[0], b[1] - a[1])
        dist -= L
    return path[-1], (path[-1][0] - path[-2][0], path[-1][1] - path[-2][1])


def gate_dist():
    return path_len(PATH[:PATH.index((*GATE, T2)) + 1])


def centre(c):
    return ((c[0] + .5) * CELL, (c[1] + .5) * CELL)


def height(x, y, take):
    """Ground height in px at a sim point (outside the ravine)."""
    s = x + y
    if take == "B1" and RAVINE[0] <= s <= RAVINE[1]:
        return None
    if s < (RAVINE[0] if take == "B1" else WALL_S + 20):
        return PLATEAU
    if y < 262 or (548 <= x <= 900 and y < 290):
        return T2
    if x >= 534 and y < 386:
        return T1
    return 0


def poly(*pts):
    return [tuple(B(*p))[:2] for p in pts]


def band(s0, s1, far=2600):
    return poly((s0 + far, -far), (s1 + far, -far), (s1 - far, far), (s0 - far, far))


# ---------------------------------------------------------------- new pieces


def brazier(geo, c, z):
    geo.prism(c, 0.22, 0.4, 6, K.IRON, z0=z)
    geo.cone(c, 0.3, 0.7, 6, K.mat(FLAME, emit=2.2), z0=z + 0.38)


def banner_on_wall(geo, a, b, top, inside, every=3.2, colour=K.BLUE):
    """Long banners hung down the outer face of a wall from a to b (Blender 2D)."""
    d = (b - a)
    n = Vector((d.y, -d.x)).normalized()
    mid = (a + b) / 2
    if n.dot(mid - inside) < 0:
        n = -n
    count = int(d.length / every)
    for k in range(count):
        p = a + d * ((k + 0.5) / count) + n * 0.37
        t = d.normalized() * 0.24
        geo.face([(p.x - t.x, p.y - t.y, top - 0.1), (p.x + t.x, p.y + t.y, top - 0.1),
                  (p.x + t.x, p.y + t.y, top - 1.25), (p.x, p.y, top - 1.45), (p.x - t.x, p.y - t.y, top - 1.25)], colour)
        p2 = p + n * 0.01
        g = t * 0.45
        geo.face([(p2.x - g.x, p2.y - g.y, top - 0.45), (p2.x + g.x, p2.y + g.y, top - 0.45),
                  (p2.x + g.x, p2.y + g.y, top - 0.7), (p2.x - g.x, p2.y - g.y, top - 0.7)], K.GOLD)


def castle_wall(geo, pts_sim, z_px, h, inside_sim, rng, trims, braziers=True):
    """A wall through sim points, trimmed at bastions and the gate, with banners and braziers."""
    P = [B(*p).to_2d() for p in pts_sim]
    inside = B(*inside_sim).to_2d()
    z = z_px / CELL
    for i in range(len(P) - 1):
        a, b = P[i], P[i + 1]
        d = (b - a).normalized()
        a2, b2 = a + d * trims[i], b - d * trims[i + 1]
        K.wall(geo, a2, b2, h, thick=0.8, z0=z, rng=rng, inside=inside)
        if (b2 - a2).length > 2.5:
            banner_on_wall(geo, a2, b2, z + h, inside)
        if braziers and (b2 - a2).length > 3:
            n = Vector((d.y, -d.x))
            if n.dot((a2 + b2) / 2 - inside) < 0:
                n = -n
            for f in (0.33, 0.66):
                p = a2 + (b2 - a2) * f - n * 0.05
                brazier(geo, (p.x, p.y), z + h)


def tent(geo, c, turn, colour):
    geo.prism(c, 0.8, 0.5, 6, colour, z0=0, r_top=0.8, turn=turn, top=False)
    geo.cone(c, 0.85, 1.2, 6, colour, z0=0.5, turn=turn)


def wagon(geo, c, turn):
    geo.box((c[0], c[1], 0.25), (1.5, 0.8, 0.45), turn, K.TIMBER)
    for sx in (-0.5, 0.5):
        for sy in (-0.45, 0.45):
            x = c[0] + sx * math.cos(turn) - sy * math.sin(turn)
            y = c[1] + sx * math.sin(turn) + sy * math.cos(turn)
            geo.prism((x, y), 0.24, 0.08, 8, "#3A2A1E", z0=0.12, turn=0)
    geo.box((c[0], c[1], 0.7), (1.2, 0.7, 0.35), turn, "#D8CCAA")  # a load of tax ledgers under canvas


def signpost(geo, c, turn):
    geo.box((c[0], c[1], 0), (0.1, 0.1, 1.5), 0, K.TIMBER)
    geo.box((c[0] + 0.25 * math.cos(turn), c[1] + 0.25 * math.sin(turn), 1.05), (0.75, 0.06, 0.26), turn, "#C9A66B")


def kings_banner(geo, c, h=2.4):
    geo.box((c[0], c[1], 0), (0.08, 0.08, h), 0, K.TIMBER)
    geo.face([(c[0] - 0.02, c[1], h - 0.1), (c[0] + 0.55, c[1] - 0.2, h - 0.1), (c[0] + 0.55, c[1] - 0.2, h - 1.0),
              (c[0] - 0.02, c[1], h - 1.0)], RED)
    geo.face([(c[0] + 0.15, c[1] - 0.06, h - 0.4), (c[0] + 0.4, c[1] - 0.15, h - 0.4), (c[0] + 0.4, c[1] - 0.15, h - 0.65),
              (c[0] + 0.15, c[1] - 0.06, h - 0.65)], K.GOLD)


def snow_patch(geo, c, r, z, rng):
    n = 7
    geo.face([(c[0] + r * rng.uniform(.6, 1.2) * math.cos(math.tau * i / n),
               c[1] + r * rng.uniform(.6, 1.2) * math.sin(math.tau * i / n), z) for i in range(n)], SNOW)


def waterfall(geo, top_sim, z_top, z_bot, rng):
    """A fall from the castle lip into the ravine, stepping out as it drops."""
    c = B(*top_sim)
    out = Vector((F[0], -F[1])).normalized()
    side = Vector((U[0], -U[1])).normalized()
    steps = 5
    for k in range(steps):
        z0 = z_top + (z_bot - z_top) * k / steps
        z1 = z_top + (z_bot - z_top) * (k + 1) / steps
        o0, o1 = 0.1 + 0.18 * k, 0.1 + 0.18 * (k + 1)
        w0, w1 = 0.75 + 0.1 * k, 0.75 + 0.1 * (k + 1)
        p = [c.to_2d() + out * o0 - side * w0, c.to_2d() + out * o0 + side * w0,
             c.to_2d() + out * o1 + side * w1, c.to_2d() + out * o1 - side * w1]
        # three streaks of white and pale blue, so it reads as falling water
        for j, col in enumerate(("#E8F1F5", "#A9C4D2", "#E8F1F5", "#C6DAE4", "#F2F7FA")):
            f0, f1 = j / 5, (j + 1) / 5
            q = [p[0] + (p[1] - p[0]) * f0, p[0] + (p[1] - p[0]) * f1, p[3] + (p[2] - p[3]) * f1, p[3] + (p[2] - p[3]) * f0]
            geo.face([(q[0].x, q[0].y, z0), (q[1].x, q[1].y, z0), (q[2].x, q[2].y, z1), (q[3].x, q[3].y, z1)],
                     K.mat(col, emit=0.2))
    foot = c.to_2d() + out * (0.1 + 0.18 * steps)
    geo.disc((foot.x, foot.y, z_bot + 0.02), 0.9, K.mat("#F2F7FA", emit=0.25), sides=9)


def mist_layer(coll, take):
    """A pale sheet of mist part way down the ravine."""
    m = bpy.data.materials.new("mist")
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = K.srgb("#E8EEF0")
    bsdf.inputs["Alpha"].default_value = 0.42
    bsdf.inputs["Roughness"].default_value = 1.0
    m.surface_render_method = "BLENDED"
    geo = K.Geo("mist")
    for z, inset in ((DEEP + 1.2, 6), (DEEP + 2.6, 14)):
        geo.face([(*p, z) for p in band(RAVINE[0] + inset, RAVINE[1] - inset)], m)
    return geo.build(coll)


# ---------------------------------------------------------------- the tiers above


def ramp_solid(geo, a, b, rng, width=K.ROAD_W + 0.2):
    pa, pb = B(*a), B(*b)
    d = (pb - pa).to_2d().normalized()
    n = Vector((-d.y, d.x)) * width / 2
    base = min(pa.z, pb.z) - 0.05
    al, ar = Vector((pa.x + n.x, pa.y + n.y, pa.z)), Vector((pa.x - n.x, pa.y - n.y, pa.z))
    bl, br = Vector((pb.x + n.x, pb.y + n.y, pb.z)), Vector((pb.x - n.x, pb.y - n.y, pb.z))
    down = lambda v: Vector((v.x, v.y, base))
    for s0, s1 in ((al, bl), (br, ar)):
        geo.face([down(s0), down(s1), s1, s0], rng.choice(K.GRANITE))
    geo.face([down(bl), down(br), br, bl], rng.choice(K.GRANITE))
    geo.face([al, bl, br, ar], K.TERRACE)


def tiers_above(geo, lib, coll, first, rng, start_h, base_h):
    """Tiers two to five stepping up to the north-west: rock, walls with banners
    and braziers, gatehouses, houses and a ramp up each cliff; the keep on top."""
    widths = (26, 21, 16, 11)
    heights = (start_h, start_h + 3.4, start_h + 6.4, start_h + 9.0)
    depth, step = 9.0, 5.6
    prev = (None, base_h)
    for k in range(4):
        W, H = widths[k] * CELL, heights[k] * CELL
        c = frame(first, k * 1.0 * CELL, -k * step * CELL)
        pl = [frame(c, -W / 2, 0), frame(c, W / 2, 0), frame(c, W / 2 * 0.9, -depth * CELL * 2.2),
              frame(c, -W / 2 * 0.9, -depth * CELL * 2.2)]
        geo.rock([tuple(B(*p))[:2] for p in pl], 0, H / CELL, rng, top=K.TURF_PATCH[1], rings=4, jitter=0.4,
                 skirt=1.4 + 0.25 * H / CELL)
        z = H / CELL
        inset = -0.55 * CELL
        g = (0.22 if k % 2 == 0 else -0.22) * W
        inside = frame(c, 0, -4 * CELL)
        ends = [frame(c, -W / 2 + 18, inset), frame(c, g, inset), frame(c, W / 2 - 18, inset)]
        castle_wall(geo, ends, H, 1.8 + 0.15 * k, inside, rng, trims=[0, 1.6 + 0.15 * k, 0])
        for p in (ends[0], ends[2]):
            K.drum(geo, B(*p).to_2d(), 0.8, 3.3 + 0.15 * k, z0=z, roof=True, rng=rng, flag=K.BLUE)
        for u in (-W / 4, W / 4):
            if abs(u - g) > 3 * CELL:
                K.drum(geo, B(*frame(c, u, inset)).to_2d(), 0.62, 2.6, z0=z, roof=False, rng=rng)
        K.gatehouse(geo, B(*ends[1]).to_2d(), SE, z0=z, scale=1.15 + 0.1 * k)
        if k < 3:
            for i in range(7):
                u = rng.uniform(-W / 2 + 60, W / 2 - 60)
                if abs(u - g) < 70:
                    continue
                p = B(*frame(c, u, -rng.uniform(70, 170)))
                piece = rng.choice(("HouseA", "HouseB", "Cottage"))
                lib.place(piece, (p.x, p.y, z), rot=SE + math.pi / 2 + rng.uniform(-.3, .3) + math.pi, scale=0.75,
                          coll=coll)
            for i in range(4):
                p = B(*frame(c, rng.uniform(-W / 2, W / 2), -rng.uniform(180, 260)))
                lib.place("SnowPine", (p.x, p.y, z), rot=rng.uniform(0, 6), scale=1.0, coll=coll)
        else:
            K.keep_tower(geo, B(*frame(c, 0, -5.0 * CELL)).to_2d(), z, w=3.6, h=5.6)
            for dx in (-1, 1):
                p = B(*frame(c, dx * 2.4 * CELL, -5.0 * CELL))
                brazier(geo, (p.x, p.y), z + 0.05)
        # the ramp from below up this cliff's face to this gate
        pH = prev[1]
        fr = 0.75 * CELL
        start_u = -g * 0.9
        a = (*frame(c, start_u, fr), pH)
        m = (*frame(c, g + (1 if start_u < g else -1) * 2.2 * CELL, fr), H - 4)
        b = (*frame(c, g, fr * 0.4), H)
        ramp_solid(geo, a, m, rng)
        K.road(geo, [a, m, b])
        prev = (c, H)


def mountains(lib, coll, first, rng):
    natives = {"PeakA": 1.82, "PeakB": 1.53, "PeakC": 2.12, "PeakD": 2.01, "PeakSaddle": 1.71, "PeakRidge": 1.42,
               "PeakHorn": 2.45, "MountainTall": 1.62, "MountainWall": 0.83, "MountainBroad": 1.40}
    cx, cy = first
    nw = (-R2, -R2)
    # the massif the citadel is built against, and shoulders either side
    for (u, back, piece, h) in ((0, 1050, "PeakHorn", 34), (-430, 820, "PeakSaddle", 22), (440, 800, "PeakD", 24),
                                (-650, 480, "MountainTall", 14), (660, 460, "MountainBroad", 13),
                                (-900, 1000, "PeakRidge", 20), (900, 1050, "PeakA", 22), (-1150, 650, "PeakB", 16),
                                (1150, 650, "PeakC", 18), (-1300, 1300, "PeakSaddle", 24), (1350, 1300, "PeakHorn", 26)):
        x, y = cx + back * nw[0] + u * U[0], cy + back * nw[1] + u * U[1]
        lib.place(piece, B(x, y), rot=SE + math.pi / 4 + rng.uniform(-.2, .2), scale=h / natives[piece], coll=coll)
    # the valley's far side, east and north-east of the board
    for (x, y, piece, h) in ((1500, -250, "PeakA", 18), (1250, -520, "PeakRidge", 16), (1800, 150, "MountainTall", 15),
                             (900, -700, "PeakSaddle", 20)):
        lib.place(piece, B(x, y), rot=rng.uniform(-.3, .3), scale=h / natives[piece], coll=coll)


# ---------------------------------------------------------------- the board


def build_board(take, geo, roads, marks, lib, coll, rng):
    ravine = take == "B1"
    K.road(roads, [(1120, 424, 0)] + PATH)
    ramp_solid(geo, (556, 384, 0), (560, 340, T1), rng)
    ramp_solid(geo, (880, 286, T1), (872, 236, T2), rng)
    z1, z2, zp = T1 / CELL, T2 / CELL, PLATEAU / CELL
    # terraces: T1 under the middle leg, T2 under the top leg; T2 runs down to the ravine floor in B1
    edge = RAVINE[1] if ravine else WALL_S + 20
    geo.rock(poly((590, 386), (1700, 386), (1700, -600), (590, -600)), 0, z1, rng, top="#6F776A", rings=1, jitter=.1)
    geo.rock(poly((534, 384), (566, 384), (566, -300), (534, -300)), 0, z1, rng, top="#6F776A", rings=1, jitter=.1)
    t2 = [(edge - 262, 262), (548, 262), (548, 290), (900, 290), (900, 262), (1700, 262), (1700, -800), (edge + 800, -800)]
    geo.rock(poly(*t2), DEEP if ravine else 0, z2, rng, top="#7C8176", rings=2 if ravine else 1, jitter=.15)
    # the castle's plateau, north-west of the wall
    geo.rock(band(-3000, RAVINE[0] if ravine else WALL_S + 20), DEEP if ravine else 0, zp, rng, top="#727A6C",
             rings=3, jitter=.3)
    if ravine:
        # the near lip down to the floor where the ravine crosses the low ground
        geo.rock(poly((RAVINE[1] - 262 + 0, 262), (RAVINE[1] + 34 - 262, 262), (RAVINE[1] + 34 - 900, 900),
                      (RAVINE[1] - 900, 900)), DEEP, 0, rng, top=K.TERRACE, rings=3, jitter=.25)
        geo.face([(*p, DEEP + 0.3) for p in band(RAVINE[0], RAVINE[1])], "#2F4650")  # the stream
        waterfall(geo, (300, 306), zp, DEEP + 0.3, rng)
        waterfall(geo, (190, 416), zp, DEEP + 0.3, rng)
        # the bridge: an arch of three spans on tall piers, parapets each side
        a, b = B(548, 200, T2), B(473, 133, PLATEAU)
        d = (b - a).to_2d()
        mid = (a + b) / 2
        rot = math.atan2(d.y, d.x)
        span = d.length + 0.6
        geo.box((mid.x, mid.y, z2 - 0.45), (span, 1.7, 0.47), rot, K.MASONRY[0], top=K.CAP)
        for side in (-1, 1):
            n = Vector((-d.y, d.x)).normalized() * 0.8 * side
            geo.box((mid.x + n.x, mid.y + n.y, z2), (span, 0.16, 0.34), rot, K.MASONRY[1], top=K.CAP)
        for f in (0.32, 0.68):
            p = a.to_2d() + d * f
            geo.box((p.x, p.y, DEEP + 0.3), (0.75, 1.55, z2 - DEEP - 0.75), rot, K.MASONRY_DARK)
            geo.box((p.x, p.y, z2 - 1.0), (1.3, 1.6, 0.55), rot, K.MASONRY[2])  # a corbel under the deck
        for p in (a, b):
            q = p.to_2d()
            for side in (-1, 1):
                n = Vector((-d.y, d.x)).normalized() * 0.85 * side
                brazier(geo, (q.x + n.x, q.y + n.y), z2 + 0.34)
    else:
        # the cleft: the Pass kit's granite shoulders either side of the gate
        lib.place("MountainCrag", B(735, 0, T2), rot=-0.3, scale=4.6 / 1.70, coll=coll)
        lib.place("MountainTwin", B(250, -60, PLATEAU), rot=0.2, scale=3.6 / 1.52, coll=coll)
        # a fall off the plateau's cliff into a pool on the low ground
        waterfall(geo, (300, 306), zp, 0.03, rng)
        q = B(328, 334)
        geo.disc((q.x, q.y, 0.02), 1.6, "#3E5F6B", sides=10)
    # the wall along x + y = WALL_S, through two bastions and the gatehouse
    gate = GATE
    wl = [(-200, WALL_S + 200), centre((7, 11)), centre((12, 6)), (gate[0] - 4, gate[1] - 4), centre((17, 1)),
          (980, WALL_S - 980)]
    castle_wall(geo, wl, PLATEAU, 2.0, (200, 150), rng, trims=[0, 0.7, 0.9, 2.3, 0.9, 0])
    for c in ((12, 6), (17, 1)):
        K.bastion(geo, B(*centre(c)).to_2d(), 1.0, 1.6, z0=zp, rng=rng)
    K.drum(geo, B(*centre((7, 11))).to_2d(), 0.85, 3.2, z0=zp, roof=True, rng=rng, flag=K.BLUE)
    K.gatehouse(geo, B(*gate).to_2d(), SE, z0=zp, scale=1.45)
    for p in ((gate[0] + 30, gate[1] + 2), (gate[0] + 2, gate[1] + 30)):
        q = B(*p)
        brazier(geo, (q.x, q.y), zp)
    # the yard and the town behind the wall
    geo.face([tuple(B(*p, PLATEAU + 0.6)) for p in ((gate[0] - 20, gate[1] - 20), (430, 40), (330, 0), (150, 0),
                                                     (120, 80), (300, 110), (400, 150))], PAVING)
    for x, y, piece, r in ((360, 150, "HouseA", 0), (250, 150, "HouseB", .3), (180, 230, "Cottage", -.2),
                           (520, -20, "HouseB", .1), (90, 300, "HouseA", .2), (40, 200, "HouseB", -.1)):
        lib.place(piece, B(x, y, PLATEAU), rot=SE + math.pi / 2 + math.pi + r, scale=0.8, coll=coll)
    # the camp the collectors march from, at the road's start off the east edge
    camp = K.Geo("camp")
    for (x, y, col) in ((1010, 352, RED), (1060, 500, "#B9A27A"), (1110, 340, "#B9A27A"), (1130, 520, RED)):
        q = B(x, y)
        tent(camp, (q.x, q.y), 0.3, col)
    q = B(1050, 424)
    wagon(camp, (q.x, q.y), 0.0)
    for (x, y) in ((972, 396), (972, 452)):
        q = B(x, y)
        kings_banner(camp, (q.x, q.y))
    q = B(948, 396)
    signpost(camp, (q.x, q.y), math.pi)
    camp_obj = camp.build(coll)
    # filling: snow on the high terrace and the plateau, low rocks and scrub on the terraces
    for (x, y, r) in ((700, 150, 1.4), (930, 140, 1.2), (640, 40, 1.6), (850, 60, 1.3), (250, 20, 1.5), (60, 120, 1.3),
                      (330, 220, .9), (1000, 250, 1.6), (1080, 120, 1.5)):
        h = height(x, y, take)
        if h is not None:
            snow_patch(geo, tuple(B(x, y))[:2], r, h / CELL + 0.012, rng)
    cells = list(GROUND) + list(HIGH)
    hts = {**GROUND, **HIGH}
    for c in cells:
        K.mark(marks, c, hts[c])
    # crag and knoll for the two wall spots that are not on the wall
    geo.rock(poly((918, 182), (972, 180), (980, 236), (920, 240)), z2, z2 + 0.9, rng, top=K.TERRACE, rings=2,
             jitter=.08, skirt=.5)
    geo.rock(poly((436, 310), (494, 308), (498, 364), (438, 366)), 0, 1.0, rng, top=K.TERRACE, rings=2, jitter=.08,
             skirt=.5)
    return camp_obj


def scatter(lib, coll, rng, take):
    """Low things on the board (they hide nothing), pines off it."""
    low = (("Boulder", 1.17, 16), ("Shrub", 0.5, 12), ("Shrub", 0.5, 12), ("Scree", 0.26, 5), ("Scree", 0.26, 5))
    tall = (("AlpinePine", 2.49, 84), ("SnowPine", 2.49, 80), ("DeadPine", 2.38, 70))
    cells = [centre(c) for c in list(GROUND) + list(HIGH)]
    placed = 0
    for i in range(4000):
        x, y = rng.uniform(-300, 1500), rng.uniform(-500, 900)
        h = height(x, y, take)
        if h is None or road_dist((x, y)) < 36 or min(math.dist((x, y), c) for c in cells) < 50:
            continue
        if x + y < WALL_S + 40 and x + y > WALL_S - 60:
            continue
        if 940 < x < 1200 and 320 < y < 560:
            continue  # the camp
        on = -20 < x < 980 and -20 < y < 500
        if on:
            if placed > 28 or (x + y < WALL_S) or rng.random() < 0.5:
                continue
            name, native, hh = rng.choice(low)
            placed += 1
        else:
            # tall trees only where they cannot stand between a cell and a camera
            if (y > 480 and y < 610) or (x > 960 and x < 1090):
                if rng.random() < 0.6:
                    continue
                name, native, hh = rng.choice(low)
            else:
                name, native, hh = rng.choice(tall)
        lib.place(name, B(x, y, h), rot=rng.uniform(0, math.tau), scale=hh / CELL / native * rng.uniform(.8, 1.25),
                  coll=coll)


def place_towers(lib, coll):
    picks = [("cannon", (12, 6)), ("archer", (17, 1)), ("musketeer", (29, 6)),
             ("archer", (20, 11)), ("cannon", (24, 7)), ("archer", (22, 14))]
    hts = {**GROUND, **HIGH}
    for kind, cell in picks:
        x, y = centre(cell)
        # face the nearest point of the road
        best, bp = 1e9, None
        for a, b in zip(PATH, PATH[1:]):
            for t in range(11):
                p = (a[0] + (b[0] - a[0]) * t / 10, a[1] + (b[1] - a[1]) * t / 10)
                dd = math.dist(p, (x, y))
                if dd < best:
                    best, bp = dd, p
        rot = yaw(bp[0] - x, bp[1] - y)
        p = B(x, y, hts[cell])
        if kind == "cannon":
            lib.place("Cannon", p, rot=rot, scale=1.4, coll=coll)
        else:
            lib.place("Platform" if kind == "archer" else "PlatformM", p, rot=rot, scale=1.0, coll=coll)
            lib.place("ArcherRig" if kind == "archer" else "MusketeerRig", (p.x, p.y, p.z + 0.25), rot=rot, scale=1.4,
                      coll=coll)


def place_enemies(lib, coll, rng):
    """A column strung along the road from the camp to the gate, every one facing the way it walks."""
    g = gate_dist()
    order = ["TrollRig", "ShieldbearerRig", "ShieldbearerRig", "GoblinRig", "WolfRig", "GoblinRig", "GoblinRig",
             "ShieldbearerRig", "GoblinRig", "WolfRig", "GoblinRig", "TrollRig", "GoblinRig", "GoblinRig",
             "ShieldbearerRig", "GoblinRig", "WolfRig", "GoblinRig", "GoblinRig", "GoblinRig", "GoblinRig", "GoblinRig",
             "GoblinRig", "GoblinRig"]
    d = g - 36
    i = 0
    while d > -110 and i < len(order):
        pt, dv = point_at([(1120, 424, 0)] + PATH, d + 120)
        side = rng.uniform(-7, 7)
        n = (-dv[1], dv[0])
        L = math.hypot(*n) or 1
        x, y = pt[0] + n[0] / L * side, pt[1] + n[1] / L * side
        lib.place(order[i], B(x, y, pt[2] + 1), rot=yaw(dv[0], dv[1]), scale=1.4, coll=coll)
        d -= rng.uniform(62, 84) if i > 2 else 30
        i += 1


def ground_plane(coll, take):
    me = bpy.data.meshes.new("ground")
    bm = bmesh.new()
    step = 32
    xs = range(-2400, 3000, step)
    ys = range(-2800, 2000, step)
    verts = {}
    for i, x in enumerate(xs):
        for j, y in enumerate(ys):
            verts[i, j] = bm.verts.new(B(x, y))
    for i in range(len(xs) - 1):
        for j in range(len(ys) - 1):
            cx, cy = xs[i] + step / 2, ys[j] + step / 2
            if take == "B1" and RAVINE[0] - 10 < cx + cy < RAVINE[1] + 10:
                continue
            bm.faces.new((verts[i, j], verts[i + 1, j], verts[i + 1, j + 1], verts[i, j + 1]))
    bm.to_mesh(me)
    bm.free()
    me.materials.append(K.turf_material())
    ob = bpy.data.objects.new("ground", me)
    coll.objects.link(ob)


FIRST = (200, -70)  # centre of tier two's front edge


def build(take):
    K.reset()
    scene = bpy.context.scene
    lib = K.Library()
    for stem in ("pass-kit", "tower-guns", "longbow-archer", "musketeer", "goblin", "troll", "shieldbearer", "wolf"):
        lib.load(stem)
    for name in list(lib.roots):
        if name.startswith("Platform") and name != "Platform":
            lib.roots["PlatformM"] = lib.roots.pop(name)
    coll = bpy.data.collections.new("scene")
    scene.collection.children.link(coll)
    rng = random.Random(32)
    tier1, roads, marks, above = K.Geo("tier1"), K.Geo("roads"), K.Geo("marks"), K.Geo("above")
    camp = build_board(take, tier1, roads, marks, lib, coll, rng)
    tiers_above(above, lib, coll, FIRST, rng, start_h=4.4, base_h=PLATEAU)
    ground_plane(coll, take)
    objs = {g.name: g.build(coll) for g in (tier1, above, roads, marks)}
    objs["camp"] = camp
    if take == "B1":
        objs["mist"] = mist_layer(coll, take)
    scatter(lib, coll, random.Random(7), take)
    mountains(lib, coll, FIRST, random.Random(11))
    sight = check_sight(scene, [objs["marks"], objs["roads"]] + ([objs["mist"]] if "mist" in objs else []))
    place_towers(lib, coll)
    place_enemies(lib, coll, random.Random(5))
    return scene, objs, sight


def check_sight(scene, skip):
    """From every build cell, the road and the gate to each game camera: any
    scenery in the way (not figures, marks or road) hides it."""
    for o in skip:
        o.hide_set(True)
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    hts = {**GROUND, **HIGH}
    out = {}
    for name, spec in (("landscape", K.LANDSCAPE), ("portrait", K.PORTRAIT)):
        pos = spec["pos"]
        eye = B(pos[0], pos[2], pos[1])

        def seen(p):
            d = eye - p
            hit, *_ = scene.ray_cast(dg, p + d.normalized() * 0.05, d.normalized(), distance=d.length)
            return not hit
        hidden = []
        for c in hts:
            lift = 8 if c in HIGH else 3
            pts = [B((c[0] + fx) * CELL, (c[1] + fy) * CELL, hts[c] + lift)
                   for fx, fy in ((.5, .5), (.2, .2), (.8, .2), (.2, .8), (.8, .8))]
            share = sum(seen(p) for p in pts) / len(pts)
            if share < 1:
                hidden.append([list(c), share])
        L = gate_dist()  # the road up to the gate; the yard behind it is reported apart
        vis = sum(seen(B(*point_at(PATH, L * (i + .5) / 60)[0][:2], point_at(PATH, L * (i + .5) / 60)[0][2] + 6))
                  for i in range(60)) / 60
        Y = path_len(PATH) - L
        yard = sum(seen(B(*point_at(PATH, L + Y * (i + .5) / 20)[0][:2], PLATEAU + 6)) for i in range(20)) / 20
        gf = 0.76 * 1.45 * CELL + 8
        gate = sum(seen(B(GATE[0] + gf * R2 + u * R2, GATE[1] + gf * R2 - u * R2, PLATEAU + v))
                   for u in (-10, 0, 10) for v in (10, 25, 40)) / 9
        out[name] = dict(cells_not_wholly_seen=hidden, road_to_gate_seen=round(vis, 2), yard_seen=round(yard, 2),
                         gate_seen=round(gate, 2))
    for o in skip:
        o.hide_set(False)
    return out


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


def render(scene, cam, path, w, h):
    K.render_setup(scene, w, h)
    scene.camera = cam
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)


def main():
    argv = sys.argv[sys.argv.index("--") + 1:]
    out = Path(argv[0])
    out.mkdir(parents=True, exist_ok=True)
    wide = argv[argv.index("--wide") + 1] if "--wide" in argv else None
    takes = [a for i, a in enumerate(argv[1:], 1) if a in ("B1", "B2") and argv[i - 1] != "--wide"] or ["B1", "B2"]
    costs_path = out / "costs.json"
    costs = json.loads(costs_path.read_text()) if costs_path.exists() else {}
    for take in takes:
        scene, objs, sight = build(take)
        reach = {str(c): round(min(seg_dist(centre(c), a[:2], b[:2]) for a, b in zip(PATH, PATH[1:])), 1) for c in HIGH}
        cells_clear = min(round(min(seg_dist(centre(c), a[:2], b[:2]) for a, b in zip(PATH, PATH[1:])), 1)
                          for c in list(GROUND) + list(HIGH))
        costs[take] = dict(
            tier1_tris=objs["tier1"]["tris"] + objs["camp"]["tris"],
            tier1_glb_bytes=export_bytes([objs["tier1"], objs["camp"]], out / "t1.glb"),
            above_tris=objs["above"]["tris"], above_glb_bytes=export_bytes([objs["above"]], out / "ab.glb"),
            road_to_gate_px=round(gate_dist()), yard_px=round(path_len(PATH) - gate_dist()),
            wall_spot_to_road_px=reach, cell_to_road_min_px=cells_clear, sight=sight)
        print("TAKE", take, json.dumps(costs[take]))
        K.light_and_world(scene, (33.75, 56.9))
        cam = K.camera(scene, "land", K.LANDSCAPE["pos"], K.LANDSCAPE["target"], K.LANDSCAPE["fov"], K.LANDSCAPE["fit"],
                       1688, 780)
        render(scene, cam, out / f"{take}-landscape.png", 1688, 780)
        scene.world.mist_settings.start, scene.world.mist_settings.depth = 85.9, 29.7
        cam = K.camera(scene, "port", K.PORTRAIT["pos"], K.PORTRAIT["target"], K.PORTRAIT["fov"], K.PORTRAIT["fit"],
                       780, 1688)
        render(scene, cam, out / f"{take}-portrait.png", 780, 1688)
        if take == wide:
            scene.world.mist_settings.start, scene.world.mist_settings.depth = 110, 160
            cam = K.camera(scene, "wide", (2350, 1350, 2150), (80, 230, -40), 44, "HORIZONTAL", 1920, 1080, clip=900)
            render(scene, cam, out / f"{take}-wide.png", 1920, 1080)
    costs_path.write_text(json.dumps(costs, indent=2))


main()
