"""Concept D: the tiered citadel. Detailed concept renders (Cycles).

Run from the repo root (about 1 to 3 minutes a picture on an Apple M4):

    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup \
        -P docs/review/finale-citadel/citadel_scene.py -- OUTDIR [portrait] [landscape] [wow-gate] [wow-dawn]

Writes PNGs to OUTDIR (render_all.sh turns them into the JPEGs in this folder).
citadel_game.py imports build_static() from here with DETAIL = "game", so the
game-weight export has exactly the same layout.

Layout, in board cells (1 unit = 32 sim px), +Y away from the camera:
  field y < -3.6   two roads meet at the bridge over the moat
  tier 1           curtain wall at y = 1.0 with two bastions and the great gate; terrace at z = 0.6
  tier 2           cliff to z = 6.0, inner wall at y = 7.2, second gate at x = -9.5
  tier 3           crag to z = 10.8, keep wall at y = 13.4, last gate at x = -3.5, the keep behind
The road switchbacks: through the great gate, east along tier 1, up a ramp cut in the
tier-2 cliff to the second gate, east along tier 2, up a ramp in the tier-3 cliff to the
last gate, then to the keep's door.
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import citadel_kit as K  # noqa: E402
from mathutils import Vector  # noqa: E402

W1, H1, T1Z = 1.0, 4.6, 0.6
LEAN = 0.3
C2_Y, T2Z, H2 = 8.6, 6.0, 4.0
W2 = C2_Y + (T2Z - T1Z) * LEAN + 0.6
C3_Y, T3Z, H3 = W2 + 7.2, 10.8, 4.4
W3 = C3_Y + (T3Z - T2Z) * LEAN + 0.6
KY = W3 + 5.4            # the keep's centre
RUN1, RUN2 = C2_Y - 2.0, C3_Y - 2.0   # the flat road runs at the back of tiers one and two
G2X, G3X = -9.5, -3.5
MOAT = (-3.6, -2.0)

FIELD_ROADS = {
    "landscape": {
        "west": [(-24, -12), (-17, -9.5), (-10, -10.5), (-6, -7.5), (-2.5, -5.4), (0, -4.6)],
        "east": [(24, -13), (17, -8), (10, -9.2), (6, -6.6), (2.5, -5.4), (0, -4.6)],
    },
    "portrait": {
        "west": [(-7, -30), (-7, -22), (-2, -19), (-6, -14.5), (-6, -9.5), (-2, -6.2), (0, -4.6)],
        "east": [(7, -30), (7, -25), (3, -22.5), (6.5, -17), (6, -11), (2.5, -6.2), (0, -4.6)],
    },
}


def ramp_y(cliff_y, zlo, z):
    return cliff_y + (z - zlo) * LEAN - 0.85


def road_points():
    """The citadel road from the bridge to the keep's door, as 3D points."""
    pts = []

    def seg(ctrl, step=None):
        step = step or (0.25 if K.DETAIL == "high" else 0.6)
        p = K.resample(K.catmull([Vector(c) for c in ctrl], 8), step)
        pts.extend(p)

    seg([(0, -4.6, 0.02), (0, -2.8, 0.3), (0, -0.6, 0.3), (0, 1.0, T1Z), (0, 2.6, T1Z)])
    seg([(0, 2.6, T1Z), (0.6, RUN1 - 0.6, T1Z), (2.5, RUN1, T1Z), (10.5, RUN1, T1Z), (12.6, RUN1 + 0.6, T1Z),
         (12.0, ramp_y(C2_Y, T1Z, T1Z), T1Z)])
    n = 40
    x0, x1 = 12.0, G2X
    ramp = []
    for i in range(n + 1):
        t = i / n
        z = T1Z + (T2Z - T1Z) * t
        ramp.append((x0 + (x1 - x0) * t, ramp_y(C2_Y, T1Z, z), z))
    seg(ramp)
    seg([(G2X, ramp_y(C2_Y, T1Z, T2Z), T2Z), (G2X, W2, T2Z), (G2X, W2 + 1.4, T2Z)])
    seg([(G2X, W2 + 1.4, T2Z), (G2X + 1.2, RUN2, T2Z), (7.5, RUN2, T2Z), (10.4, RUN2 + 0.6, T2Z),
         (9.8, ramp_y(C3_Y, T2Z, T2Z), T2Z)])
    x0, x1 = 9.8, G3X
    ramp = []
    for i in range(n + 1):
        t = i / n
        z = T2Z + (T3Z - T2Z) * t
        ramp.append((x0 + (x1 - x0) * t, ramp_y(C3_Y, T2Z, z), z))
    seg(ramp)
    seg([(G3X, ramp_y(C3_Y, T2Z, T3Z), T3Z), (G3X, W3, T3Z), (G3X, W3 + 1.2, T3Z), (1.5, KY - 3.4, T3Z)])
    return pts


def ramp_parts(pts):
    """Split the road into flat runs and the two ramps (for skirts and parapets)."""
    return [p for p in pts if T1Z + 0.05 < p.z < T2Z - 0.02 or T2Z + 0.05 < p.z < T3Z - 0.02]


def build_static(orient="landscape", states=("shut", "shut", "shut"), night=False, field=True, trees=True):
    """Everything that does not move: ground, cliffs, walls, gates, keep, road, trees."""
    rnd = random.Random(7)
    emit = 1.0 if night else 0.0
    # Ground and moat
    if field:
        K.prim("cube", (0, -100 + MOAT[0], -0.5), (400, 200, 1), "grass_r")
    K.prim("cube", (0, MOAT[1] + 100, -0.5), (400, 200, 1), "grass_r")
    K.prim("cube", (0, sum(MOAT) / 2, -0.9), (400, MOAT[1] - MOAT[0], 1), "dirt")
    K.prim("cube", (0, sum(MOAT) / 2, -0.28), (400, MOAT[1] - MOAT[0], 0.04), "tea_r")
    for yb in MOAT:
        K.prim("cube", (0, yb, -0.25), (400, 0.25, 0.55), "stone_dark")

    # Tier 1: terrace, curtain wall, bastions, great gate
    K.prim("cube", (0, (1.6 + C2_Y + 1) / 2, T1Z / 2), (400, C2_Y + 1 - 1.6, T1Z), "grass_r")
    gw = 5.6
    for a, b in ((-26, -14.2), (-7.8, -gw / 2), (gw / 2, 7.8), (14.2, 26)):
        ban = [(0.5, "cloth_red")] if abs(b - a) < 8 else [(0.3, "cloth_blue"), (0.7, "cloth_red")]
        K.wall_d((a, W1), (b, W1), 0, H1, 1.5, banners=ban)
    K.wall_d((-26, C2_Y + 0.5), (-26, W1), 0, H1, 1.5, buttress=0)
    K.wall_d((26, W1), (26, C2_Y + 0.5), 0, H1, 1.5, buttress=0)
    for cx in (-11, 11):
        K.bastion_d(cx, W1, 0, H1, 3.2, 2.6)
    for x in (-26, 26):
        K.drum(x, W1, 0, 2.0, H1 + 2.6, roof="roof_red", banner_col="cloth_blue")
    for x in (-19, 19):
        K.drum(x, W1, 0, 1.5, H1 + 1.6, roof=None, platform=True)
    K.gatehouse_d(0, W1 + 0.6, 0, width=gw, h=H1 + 1.8, r=1.8, state=states[0], emit=emit)
    # bridge
    K.prim("cube", (0, -2.5, 0.12), (2.4, 4.2, 0.3), "stone")
    for s in (-1, 1):
        K.prim("cube", (s * 1.12, -2.5, 0.45), (0.18, 4.2, 0.45), "stone_light")
    for yy in (-3.3, -1.7):
        K.prim("cube", (0, yy, -0.35), (2.0, 0.5, 0.7), "stone_dark")

    # Tier 2: cliff, terrace, inner wall, second gate
    K.cliff_face(-40, 40, C2_Y, T1Z - 0.1, T2Z, LEAN, amp=0.55, seed=2,
                 res=0.35 if K.DETAIL == "high" else 1.6)
    top2 = C2_Y + (T2Z - T1Z) * LEAN
    K.prim("cube", (0, top2 + 50 - 0.35, T2Z / 2), (400, 100, T2Z), "rock")
    K.prim("cube", (0, top2 + 50 - 0.3, T2Z + 0.01), (400, 100, 0.02), "grass_r")
    for a, b in ((-23, G2X - 2.1), (G2X + 2.1, 23)):
        K.wall_d((a, W2), (b, W2), T2Z, H2, 1.35, buttress=4.2,
                 banners=[(0.75, "cloth_blue")] if a > -20 else [])
    K.wall_d((-23, C3_Y + 0.5), (-23, W2), T2Z, H2, 1.35, buttress=0)
    K.wall_d((23, W2), (23, C3_Y + 0.5), T2Z, H2, 1.35, buttress=0)
    for x in (-23, 23):
        K.drum(x, W2, T2Z, 1.7, H2 + 2.4, roof="roof_red", banner_col="cloth_gold")
    for x in (-20, -1.5, 6.5, 14.5):
        K.drum(x, W2, T2Z, 1.3, H2 + 2.2, roof="roof_blue" if x != 6.5 else "roof_red", banner_col="cloth_red")
    K.gatehouse_d(G2X, W2 + 0.5, T2Z, width=4.2, h=H2 + 1.4, r=1.4, state=states[1], portal_w=1.7, portal_h=2.5,
                  emit=emit, depth=2.6)

    # Tier 3: crag, keep wall, last gate, the keep
    K.cliff_face(-40, 40, C3_Y, T2Z - 0.1, T3Z, LEAN, amp=0.6, seed=5,
                 res=0.35 if K.DETAIL == "high" else 1.6)
    top3 = C3_Y + (T3Z - T2Z) * LEAN
    K.prim("cube", (0, top3 + 50 - 0.35, T3Z / 2), (400, 100, T3Z), "rock")
    K.prim("cube", (0, top3 + 50 - 0.3, T3Z + 0.01), (400, 100, 0.02), "grass_r")
    for a, b in ((-13, G3X - 2.0), (G3X + 2.0, 13)):
        K.wall_d((a, W3), (b, W3), T3Z, H3, 1.35, buttress=3.6, banners=[(0.5, "cloth_red")])
    for x in (-13, 13):
        K.wall_d((x, W3 + 11), (x, W3), T3Z, H3, 1.3, buttress=0, slits=False) if x < 0 else \
            K.wall_d((x, W3), (x, W3 + 11), T3Z, H3, 1.3, buttress=0, slits=False)
        K.drum(x, W3, T3Z, 1.5, H3 + 2.6, roof="roof_blue", banner_col="cloth_gold")
    K.drum(5.5, W3, T3Z, 1.3, H3 + 2.0, roof="roof_red", banner_col="cloth_blue")
    K.gatehouse_d(G3X, W3 + 0.5, T3Z, width=4.0, h=H3 + 1.4, r=1.35, state=states[2], portal_w=1.7, portal_h=2.5,
                  emit=emit, depth=2.6)
    kz = T3Z
    K.prim("cube", (1.5, KY, kz + 4.5), (9, 5.6, 9), "stone")
    K.prim("cube", (1.5, KY, kz + 0.6), (9.6, 6.2, 1.2), "stone_dark")
    for sx in (-1, 1):
        for sy in (-1, 1):
            K.drum(1.5 + sx * 4.5, KY + sy * 2.8, kz, 1.3, 11.5, roof="roof_blue", banner_col="cloth_red",
                   slit_rows=4)
    K.drum(1.5, KY + 0.8, kz + 9, 2.0, 5.0, roof="roof_red", banner_col="cloth_gold", slit_rows=1)
    for i in range(5):
        for r in range(3):
            K.slit(-1.7 + i * 1.6, KY - 2.82, kz + 3.0 + r * 2.0, 0, 0.7, cross=False)
            if night:
                K.prim("cube", (-1.7 + i * 1.6, KY - 2.83, kz + 3.0 + r * 2.0), (0.14, 0.04, 0.6), "window", emit=6)
    for i in range(int(9 / 0.75)):
        K.obox(-2.6 + i * 0.75, KY - 2.8, kz + 9.5, 0.42, 0.3, 0.6, 0, "stone")
    K.obox(1.5, KY - 2.82, kz + 1.1, 1.4, 0.08, 2.2, 0, "void")
    K.prim("cyl", (1.5, KY - 2.82, kz + 2.2), (0.7, 0.7, 0.08), "void", rot=(math.pi / 2, 0, 0))
    K.banner(-1.6, KY - 2.75, kz + 8.6, 0, "cloth_blue", 3.4, 0.9)
    K.banner(4.6, KY - 2.75, kz + 8.6, 0, "cloth_blue", 3.4, 0.9)
    # the mountain the citadel is built against
    MY = W3 + 12.0
    K.cliff_face(-60, 60, MY, T3Z - 0.1, T3Z + 9.0, 0.55, amp=1.4, seed=9, res=0.5 if K.DETAIL == "high" else 2.5)
    K.cliff_face(-70, 70, MY + 9.5, T3Z + 8.8, T3Z + 17.0, 0.7, amp=2.0, seed=11, res=0.7 if K.DETAIL == "high" else 3.0)
    K.prim("cube", (0, MY + 4.6 + 40, T3Z + 4.5), (400, 80, 9), "rock")
    K.prim("cube", (0, MY + 4.6 + 40, T3Z + 9.01), (400, 80, 0.02), "grass_r")
    K.prim("cube", (0, MY + 15.0 + 50, T3Z + 8.5), (400, 100, 17), "rock")
    K.prim("cube", (0, MY + 15.0 + 50, T3Z + 17.01), (400, 100, 0.02), "grass_r")
    rr = random.Random(12)
    for _ in range(90 if K.DETAIL == "high" else 20) if trees else ():
        K.pine(rr.uniform(-60, 60), rr.uniform(MY + 5.5, MY + 9.0), T3Z + 9, rr.uniform(0.9, 1.3), rr)
    for _ in range(120 if K.DETAIL == "high" else 20) if trees else ():
        K.pine(rr.uniform(-70, 70), rr.uniform(MY + 16.5, MY + 40), T3Z + 17, rr.uniform(0.9, 1.4), rr)
    # great hall beside the keep
    K.prim("cube", (-7.5, KY - 1.1, kz + 2.0), (6, 3.5, 4), "stone_dark")
    K.prim("cone4", (-7.5, KY - 1.1, kz + 5.0), (4.6, 2.6, 2.0), "roof_red", rot=(0, 0, math.pi / 4))

    # Houses on the terraces: doors and roofs as scale anchors
    rh = random.Random(3)
    for x in (-21, -17.5, -14, -6.5, 15.5, 19, 22.5):
        K.house(x, rh.uniform(C2_Y - 1.2, C2_Y - 0.6) if abs(x) > 13 else C2_Y - 0.9, T1Z, rh)
    for x in (-19, -15.5, 13, 16.5, 20):
        K.house(x, C3_Y - 0.9, T2Z, rh)
    # Road with retaining walls under the ramps and parapets along them
    pts = road_points()
    K.ribbon(pts, 1.35, "dirt", lift=0.04)
    rp = ramp_parts(pts)
    for lo, hi_ in ((T1Z, T2Z), (T2Z, T3Z)):
        part = [p.copy() for p in rp if lo < p.z < hi_]
        K.ribbon(part, 1.5, "cobble", lift=0.0, skirt=hi_ - lo + 0.3, skirt_color="stone")
        for i in range(0, len(part) - 1, 3):
            p, q = part[i], part[i + 1]
            h = math.atan2(q.y - p.y, q.x - p.x)
            out = Vector((math.sin(h), -math.cos(h), 0)) * 0.7
            K.prim("cube", (p.x + out.x, p.y + out.y, p.z + 0.25), (0.4, 0.22, 0.42), "stone", rot=(0, 0, h))

    # Field roads
    roads = {}
    if field:
        for name, ctrl in FIELD_ROADS[orient].items():
            r = K.resample(K.catmull(ctrl, 10), 0.25)
            for p in r:
                p.z = 0.0
            K.ribbon(r, 1.4, "dirt", lift=0.03)
            roads[name] = r
        _SPOTS[:] = [(sp[0], sp[1]) for sp in field_spots(roads)]

    # Scree, boulders and trees for scale
    if K.DETAIL == "high":
        K.scree(-40, 40, C2_Y - 0.5, T1Z, 160, seed=1)
        K.scree(-40, 40, C3_Y - 0.5, T2Z, 140, seed=2)
    if field:
        avoid = [K.near_path(roads["west"], 1.9), K.near_path(roads["east"], 1.9), lambda x, y: y > MOAT[0] - 0.8]
        n = 260 if K.DETAIL == "high" else 120
        for _ in range(n):
            x, y = rnd.uniform(-45, 45), rnd.uniform(-45, MOAT[0] - 1)
            if any(f(x, y) for f in avoid) or (abs(x) < 7 and y > -9) or SPOT_AVOID(x, y) or \
                    any(a <= x <= b and c <= y <= d for a, b, c, d in CLEAR):
                continue
            (K.pine if rnd.random() < 0.7 else K.broadleaf)(x, y, 0, rnd.uniform(0.8, 1.25), rnd)
    for _ in range(40 if K.DETAIL == "high" else 14) if trees else ():
        x = rnd.choice((-1, 1)) * rnd.uniform(16, 40)
        y = rnd.uniform(W2 + 1.4, C3_Y - 0.6)
        K.pine(x, y, T2Z, rnd.uniform(0.8, 1.2), rnd)
    for _ in range(30 if K.DETAIL == "high" else 10) if trees else ():
        x = rnd.choice((-1, 1)) * rnd.uniform(14.5, 40)
        y = rnd.uniform(W3 + 1.2, W3 + 11)
        K.pine(x, y, T3Z, rnd.uniform(0.9, 1.3), rnd)
    return pts, roads


_SPOTS = []
CLEAR = []   # (x0, x1, y0, y1) boxes kept free of trees for a cinematic camera


def SPOT_AVOID(x, y):
    return any((x - s[0]) ** 2 + (y - s[1]) ** 2 < 1.6 for s in _SPOTS)


def field_spots(roads):
    out = []
    fr = [0.3, 0.45, 0.6, 0.75, 0.88]
    out += K.auto_pads(roads["west"], fr, offset=1.45)
    out += K.auto_pads(roads["east"], fr, offset=1.45, start_side=-1)
    return out


WALL_SPOTS = [  # (x, y, z): wall-walks and bastion tops
    (-11.0, -0.2, H1), (-9.6, 0.6, H1), (9.6, 0.6, H1), (11.0, -0.2, H1), (-5.3, W1, H1), (5.3, W1, H1),
    (-17.5, W1, H1), (17.5, W1, H1),
    (-5.0, W2, T2Z + H2), (2.0, W2, T2Z + H2), (10.5, W2, T2Z + H2), (-14.0, W2, T2Z + H2),
    (-9.0, W3, T3Z + H3), (1.5, W3, T3Z + H3), (9.0, W3, T3Z + H3),
]


def populate(pts, roads, phase="tier1", flash=0.0, torches=False):
    """Build spots, defenders and enemies."""
    spots = field_spots(roads) if roads else []
    kinds = ["archer", None, "musket", "cannon", None, "archer", "musket", None, "tar", None]
    for (x, y, z, h), kind in zip(spots, kinds):
        if kind:
            K.defender(kind, x, y, 0, face=h + math.pi)
        else:
            K.pad(x, y, 0)
    wall_kinds = ["cannon", "musket", "musket", "cannon", "archer", None, None, "archer",
                  "musket", None, "cannon", None, "archer", "cannon", None]
    for (x, y, z), kind in zip(WALL_SPOTS, wall_kinds):
        if kind:
            K.defender(kind, x, y, z + 0.06, face=-math.pi / 2, wall_spot=True, flash=flash)
        else:
            K.pad(x, y, z + 0.06, "wall")

    def column(path, roster, start, gap):
        for i, kind in enumerate(roster):
            f = start - i * gap
            if f <= 0:
                break
            p, h = K.along(path, f)
            off = 0.3 if i % 2 else -0.3
            x, y = p.x + math.cos(h + math.pi / 2) * off, p.y + math.sin(h + math.pi / 2) * off
            if kind == "goblin":
                K.goblin(x, y, p.z, h, torch=torches)
            else:
                dict(wolf=K.wolf, shield=K.shieldbearer, troll=K.troll)[kind](x, y, p.z, h)

    if phase == "tier1" and roads:
        column(roads["west"], ["goblin", "wolf", "goblin", "shield", "goblin", "goblin", "wolf", "goblin", "goblin"],
               0.96, 0.05)
        column(roads["east"], ["shield", "goblin", "troll", "goblin", "goblin", "wolf", "goblin"], 0.94, 0.06)
        K.harpy(-4, -1.5, 7.5, 0.4)
        K.harpy(-2.5, -0.8, 8.2, 0.7, flap=-0.3)
    return spots


def cameras(shot):
    if shot == "landscape":
        K.camera((0, 8.0, 5.0), 46, 0, 92, 28, K.LANDSCAPE)
    elif shot == "portrait":
        K.camera((0, 6.0, 6.0), 58, 0, 106, 44, K.PORTRAIT)


def build(shot):
    K.reset()
    CLEAR[:] = []
    if shot in ("portrait", "landscape"):
        K.physical_sky(16, 62, strength=0.45, sun_power=4.2, sun_color="ffd9a8")
        pts, roads = build_static("portrait" if shot == "portrait" else "landscape")
        populate(pts, roads, "tier1")
        cameras(shot)
    elif shot == "wow-gate":
        # Dusk. The Final Notice breaks the great gate; tiers two and three rise behind.
        K.physical_sky(3.5, 128, strength=0.5, sun_power=2.6, sun_color="ff9c55", dust=3.0)
        CLEAR[:] = [(-10, 14, -26, -3)]
        pts, roads = build_static("landscape", states=("broken", "shut", "shut"), night=True)
        populate(pts, roads, "none", flash=5)
        face_y = W1 + 0.6 - 1.6
        K.ram(0.6, face_y - 1.9, 0.3, math.radians(58), s=1.0)
        rnd = random.Random(4)
        for i in range(40):
            K.prim("ico", (rnd.uniform(-1.6, 1.6), face_y - rnd.uniform(0.1, 1.4), rnd.uniform(0.4, 3.0)), 0.035,
                   "flame2", emit=8, shadow=False)
        for i in range(16):
            K.obox(rnd.uniform(-2.5, 2.5), face_y - rnd.uniform(0.5, 4.5), rnd.uniform(0.35, 1.8), 0.12,
                   rnd.uniform(0.4, 1.1), 0.08, rnd.uniform(0, 3), "wood_r").rotation_euler = (
                rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(0, 3))
        for dx in (-0.45, 0.4):  # tar from the machicolation
            K.prim("cyl8", (dx, face_y - 0.4, 3.3), (0.07, 0.07, 3.6), "black")
        K.prim("cyl", (0, face_y - 1.2, 0.33), (1.4, 0.9, 0.03), "black")
        for name, start in (("west", 0.97), ("east", 0.95)):
            for i in range(14):
                f = start - i * 0.03
                p, h = K.along(roads[name], f)
                (K.goblin if i % 5 else K.shieldbearer)(p.x + (0.3 if i % 2 else -0.3), p.y, 0, h, **(
                    {"torch": True} if i % 5 else {}))
                if i % 3 == 0:
                    K.point_light((p.x, p.y, 1.4), "torch", 40, 0.2)
        K.troll(-3.2, -6.2, 0, 1.2)
        for x, y, z, s in ((-6.5, -7.5, 0, 1.3), (8.5, -8.6, 0, 1.1), (11.0, 1.2, H1 + 0.3, 1.0)):
            K.fire(x, y, z, s, light=700)
        for x in (-7.5, -4.2, 4.2, 7.5, -16, 16):
            K.torch_bracket(x, W1 - 0.85, H1 - 1.0, light=80)
        for i in range(3):
            K.harpy(-5 + i * 3.2, -2 + i, 7.5 + i, 0.4 + i * 0.3, flap=0.4 - 0.3 * i)
        K.camera_at((6.5, -16.0, 2.6), (-0.6, 2.0, 6.6), 46, K.LANDSCAPE)
    elif shot == "wow-dawn":
        # Dawn. Gates one and two have fallen; Grumblemaw is at the last gate.
        K.physical_sky(6, 100, strength=0.6, sun_power=4.0, sun_color="ffbe78", dust=1.8)
        pts, roads = build_static("landscape", states=("broken", "broken", "shut"), night=True)
        populate(pts, roads, "none", flash=5)
        gp, gh = K.along(pts, 0.0)
        # the horde on ramp two, torches still lit
        n = len(pts)
        idx = [i for i, p in enumerate(pts) if T2Z + 0.1 < p.z < T3Z - 0.3]
        for k, i in enumerate(idx[::6]):
            p = pts[i]
            q = pts[min(n - 1, i + 1)]
            h = math.atan2(q.y - p.y, q.x - p.x)
            if k % 4 == 3:
                K.shieldbearer(p.x, p.y, p.z, h)
            else:
                K.goblin(p.x, p.y, p.z, h, torch=True)
        K.grumblemaw(G3X + 0.8, W3 - 1.1, T3Z, math.pi / 2 - 0.7, s=2.3, emit_eyes=20)
        K.point_light((G3X + 2.5, W3 - 3.0, T3Z + 3), "fire", 500, 1.0)
        for x, y, z, s in ((G2X + 2.5, W2 - 1.6, T2Z, 1.0), (14.5, W2, T2Z + H2 + 2.4, 0.9), (6, RUN1, T1Z, 1.2)):
            K.fire(x, y, z, s, light=500)
        for x in (-8.5, 1.5, 8.5):
            K.torch_bracket(x, W3 - 0.8, T3Z + H3 - 0.8, light=60)
        for i in range(4):
            K.harpy(-6 + i * 4, 10 + i, T3Z + 7 + i * 0.6, 0.5 + i * 0.4, flap=0.4 - 0.25 * i)
        K.camera_at((10.0, W2 - 9.0, T3Z + 10.0), (G3X + 2.0, W3 + 2.0, T3Z + 5.0), 46, K.LANDSCAPE)


def main():
    argv = sys.argv[sys.argv.index("--") + 1:]
    outdir = argv[0]
    shots = argv[1:] or ["portrait", "landscape", "wow-gate", "wow-dawn"]
    for shot in shots:
        build(shot)
        samples = int(os.environ.get("CITADEL_SAMPLES", 0)) or (128 if shot.startswith("wow") else 64)
        K.render_cycles(os.path.join(outdir, f"citadel-{shot}.png"), samples=samples)


if __name__ == "__main__":
    main()
