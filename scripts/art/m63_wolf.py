"""M63: rigged, animated Wolf, built by script, exported as .glb.

Run headless from the repo root:

    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup \
        -P scripts/art/m63_wolf.py -- [--out PATH] [--preview DIR] [--no-export]

Default output: assets/art-3d/wolf.glb

The Wolf is the fast, weak pack enemy (twice the Goblin's speed). It follows
the Goblin's contract (m60_goblin.py) and the bold figure style of the
Goblin and the Shieldbearer: big, few masses, strong colour marks. The game
camera looks down on its back and it is small on a phone, so the back is the
part that must read: a pale silver-white coat (lighter than the tan road and
the grass, and still bright at night) with a charcoal stripe down the spine,
a big white ruff and a broad scarlet rag knotted across the shoulders, dark
ears and a big dark bushy tail with a cream tip, a cream muzzle, dark brows
and big amber eyes, a scarlet tongue. A broad chest and head, big ears and
big dark paws give a clear shape from above.

Contract (Blender space): Z up, faces and runs toward +Y, paws on Z=0,
centred on the origin, in the Goblin's units (the Goblin is 1.0 tall):
about 0.72 tall at the shoulder, ears to 0.93, 1.44 from nose to tail tip,
0.52 wide across the ruff.
Exported Y up (faces -Z). One armature "WolfRig", one skinned mesh "Wolf",
one material "WolfMat" coloured by the vertex colour attribute "Col"
(COLOR_0). 20 joints.
Clips at 30 fps, one key per frame: "Walk" 0.5 s loop in place (a bounding
gallop: hind pair, extended flight, front pair, gathered flight), "Hit" 0.3 s,
"Fall" 0.7 s (tumbles forward onto its right side; the last frame lies on the
ground and can be held).

STRIDE: the body must travel 1.1 Blender units per Walk cycle for planted
paws not to slide (a planted paw moves backward at STRIDE / 15 units per
frame). At twice the Goblin's speed (2.2 units per second) one cycle plays
in 0.5 s.

Side naming: the Wolf faces +Y, so its right is +X (".R") and left is -X (".L").
The paws, the four legs' end bones, stay flat on the ground while planted;
the upper two bones of each leg are solved by two-bone IK.
"""

import sys

sys.dont_write_bytecode = True

import os  # noqa: E402
from math import cos, pi, radians, sin, sqrt  # noqa: E402

import bpy  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Euler, Matrix, Quaternion, Vector  # noqa: E402

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DEFAULT_OUT = os.path.join(ROOT_DIR, "assets", "art-3d", "wolf.glb")

FPS = 30
STRIDE = 1.1           # Blender units travelled per Walk cycle
WALK_FRAMES = 15       # 0.5 s
HIT_FRAMES = 9         # 0.3 s
FALL_FRAMES = 21       # 0.7 s

X = Vector((1, 0, 0))
Y = Vector((0, 1, 0))
Z = Vector((0, 0, 1))


def srgb_hex(code):
    def lin(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    code = code.lstrip("#")
    return tuple(lin(int(code[i:i + 2], 16) / 255) for i in (0, 2, 4)) + (1.0,)


# Palette. The ground is mid-green grass and a light tan road, lit warm by day
# and dim blue by night, and the game camera looks down on the Wolf's back, so
# the back must stand off both grounds by day and by night. A pale silver-white
# coat does that (lighter than the road, far lighter than the grass, and still
# bright under the blue night light); a charcoal stripe down the spine, dark
# ears, a dark tail and a broad scarlet rag across the shoulders give it marks
# that read against the white, and the white ruff makes the shoulders broad.
PAL = {
    "coat": srgb_hex("#E8E4DA"),     # silver-white
    "stripe": srgb_hex("#262A34"),   # charcoal stripe down the spine
    "tail": srgb_hex("#3A3E4A"),     # dark tail brush (pale tip)
    "ear": srgb_hex("#262A34"),      # ear backs
    "leg": srgb_hex("#9A9AA4"),      # lower legs
    "ruff": srgb_hex("#F8F5EE"),     # neck ruff, the brightest mass
    "paw": srgb_hex("#262A34"),
    "brow": srgb_hex("#262A34"),
    "cream": srgb_hex("#F4E4BC"),
    "inner": srgb_hex("#F2B9A0"),    # inner ear
    "eye": srgb_hex("#FFB81C"),      # amber
    "ink": srgb_hex("#111318"),
    "nose": srgb_hex("#15171D"),
    "scarlet": srgb_hex("#FF3B2E"),
    "mouth": srgb_hex("#7A1620"),
    "fang": srgb_hex("#FFF6E0"),
}

# ---------------------------------------------------------------- skeleton

PAD_H = 0.036          # paw pad centre height (the paw's half height)
FOOT_X = {"F": 0.105, "H": 0.110}

# Leg joints at rest (right side; mirrored for the left).
LEG_REST = {
    "F": [Vector((0.095, 0.230, 0.460)), Vector((0.105, 0.120, 0.285)), Vector((0.105, 0.180, 0.090)),
          Vector((0.105, 0.215, PAD_H))],
    "H": [Vector((0.100, -0.270, 0.500)), Vector((0.110, -0.160, 0.320)), Vector((0.110, -0.335, 0.160)),
          Vector((0.110, -0.300, PAD_H))],
}
LEG_BONES = {"F": ("upperarm", "forearm", "forepaw"), "H": ("thigh", "shin", "hindpaw")}
POLE = {"F": -Y, "H": Y}           # elbows bend back, stifles forward

IK_STRETCH = {}        # worst reach ratio seen per leg (must stay < 1)


def ik_knee(hip, ankle, l1, l2, pole, key="leg"):
    """Two-bone IK. Returns the middle joint, bent toward pole."""
    delta = ankle - hip
    dist = delta.length
    IK_STRETCH[key] = round(max(IK_STRETCH.get(key, 0.0), dist / (l1 + l2)), 4)
    dist = min(dist, (l1 + l2) * 0.999)
    along = delta.normalized()
    a = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist)
    h = sqrt(max(l1 * l1 - a * a, 0.0))
    p = (pole - pole.dot(along) * along).normalized()
    return hip + along * a + p * h


def side_x(side):
    return 1.0 if side == "R" else -1.0


def sided(v, side):
    return Vector((v.x * side_x(side), v.y, v.z))


def rest_points():
    heads, tails, parents = {}, {}, {}

    def bone(name, head, tail, parent):
        heads[name], tails[name], parents[name] = Vector(head), Vector(tail), parent

    bone("root", (0, 0, 0), (0, 0.12, 0), None)
    bone("hips", (0, -0.02, 0.600), (0, -0.30, 0.590), "root")
    bone("chest", (0, -0.02, 0.600), (0, 0.30, 0.620), "hips")
    bone("neck", (0, 0.30, 0.620), (0, 0.44, 0.720), "chest")
    bone("head", (0, 0.44, 0.720), (0, 0.62, 0.730), "neck")
    bone("jaw", (0, 0.48, 0.685), (0, 0.67, 0.660), "head")
    bone("tail1", (0, -0.36, 0.616), (0, -0.50, 0.612), "hips")
    bone("tail2", (0, -0.50, 0.612), (0, -0.66, 0.570), "tail1")
    for side in ("L", "R"):
        for leg, parent in (("F", "chest"), ("H", "hips")):
            a, b, c = LEG_BONES[leg]
            j = [sided(p, side) for p in LEG_REST[leg]]
            bone(a + "." + side, j[0], j[1], parent)
            bone(b + "." + side, j[1], j[2], a + "." + side)
            bone(c + "." + side, j[2], j[3], b + "." + side)
    return heads, tails, parents


HEAD, TAIL, PARENT = rest_points()
ORDER = list(HEAD.keys())


def _depth(b):
    d = 0
    while PARENT[b]:
        b = PARENT[b]
        d += 1
    return d


ORDER.sort(key=_depth)

# ---------------------------------------------------------------- mesh builder


class Builder:
    def __init__(self):
        self.v, self.f, self.c, self.w, self.part = [], [], [], [], []

    def vert(self, p, col, w, part):
        self.v.append(tuple(p))
        self.c.append(PAL[col])
        self.w.append(w)
        self.part.append(part)
        return len(self.v) - 1

    def tube(self, part, pts, radii, cols, wts, sides=8, hint=X, caps=(True, True), fixed_t=None, star=None):
        """Sweep ellipses (ru along hint, rv across) along pts. Repeat a point
        for a hard colour edge. cols may be a function (ring index, angle) ->
        colour; star scales the radius per ring vertex (a jagged outline)."""
        n = len(pts)
        pts = [Vector(p) for p in pts]
        if not callable(cols) and not isinstance(cols, (list, tuple)):
            cols = [cols] * n
        if isinstance(wts, dict):
            wts = [wts] * n
        hints = hint if isinstance(hint, list) else [hint] * n
        rings = []
        for i, p in enumerate(pts):
            if fixed_t is not None:
                t = Vector(fixed_t).normalized()
            else:
                prev = next((pts[j] for j in range(i - 1, -1, -1) if (pts[j] - p).length > 1e-6), p)
                nxt = next((pts[j] for j in range(i + 1, n) if (pts[j] - p).length > 1e-6), p)
                t = (nxt - prev).normalized()
            h = Vector(hints[i])
            u = (h - h.dot(t) * t).normalized()
            v = t.cross(u)
            r = radii[i]
            ru, rv = r if isinstance(r, (list, tuple)) else (r, r)
            ring = []
            for j in range(sides):
                a = 2 * pi * j / sides
                k = star[i][j % len(star[i])] if star and star[i] else 1.0
                col = cols(i, a) if callable(cols) else cols[i]
                ring.append(self.vert(p + u * (ru * k * cos(a)) + v * (rv * k * sin(a)), col, wts[i], part))
            rings.append(ring)
        for i in range(n - 1):
            if (pts[i + 1] - pts[i]).length < 1e-6:
                continue
            a, b = rings[i], rings[i + 1]
            for j in range(sides):
                k = (j + 1) % sides
                self.f.append((a[j], a[k], b[k], b[j]))
        end_col = (lambda i: cols(i, 0.0)) if callable(cols) else (lambda i: cols[i])
        if caps[0]:
            c = self.vert(pts[0], end_col(0), wts[0], part)
            for j in range(sides):
                self.f.append((c, rings[0][(j + 1) % sides], rings[0][j]))
        if caps[1]:
            c = self.vert(pts[-1], end_col(n - 1), wts[-1], part)
            for j in range(sides):
                self.f.append((c, rings[-1][j], rings[-1][(j + 1) % sides]))

    def ball(self, part, centre, radii, col, w, seg=8, rings=5, rot=None):
        centre = Vector(centre)
        radii = Vector(radii) if not isinstance(radii, (int, float)) else Vector((radii,) * 3)

        def place(d):
            p = Vector((d.x * radii.x, d.y * radii.y, d.z * radii.z))
            if rot is not None:
                p = rot @ p
            return centre + p

        def colour(d):
            return col(d) if callable(col) else col

        top = self.vert(place(Vector((0, 0, 1))), colour(Vector((0, 0, 1))), w, part)
        rows = []
        for i in range(1, rings):
            th = pi * i / rings
            row = []
            for j in range(seg):
                d = Vector((sin(th) * cos(2 * pi * j / seg), sin(th) * sin(2 * pi * j / seg), cos(th)))
                row.append(self.vert(place(d), colour(d), w, part))
            rows.append(row)
        bot = self.vert(place(Vector((0, 0, -1))), colour(Vector((0, 0, -1))), w, part)
        for j in range(seg):
            k = (j + 1) % seg
            self.f.append((top, rows[0][j], rows[0][k]))
            self.f.append((bot, rows[-1][k], rows[-1][j]))
            for i in range(len(rows) - 1):
                self.f.append((rows[i][j], rows[i + 1][j], rows[i + 1][k], rows[i][k]))


def lerp(a, b, t):
    return a + (b - a) * t


def ramp(y, y0, y1):
    return min(max((y - y0) / (y1 - y0), 0.0), 1.0)


def torso_w(y):
    """Hips at the back, chest at the front, blended over the waist."""
    t = ramp(y, -0.10, 0.12)
    if t <= 0:
        return {"hips": 1}
    if t >= 1:
        return {"chest": 1}
    return {"hips": 1 - t, "chest": t}


# Torso sections, back to front: centre (y, z), (half width, half height).
TORSO = [
    ((-0.410, 0.585), (0.075, 0.062)),
    ((-0.370, 0.575), (0.140, 0.116)),
    ((-0.270, 0.560), (0.168, 0.136)),
    ((-0.140, 0.585), (0.150, 0.101)),
    ((0.000, 0.565), (0.168, 0.136)),
    ((0.150, 0.545), (0.200, 0.168)),
    ((0.280, 0.555), (0.185, 0.150)),
    ((0.370, 0.590), (0.110, 0.100)),
]


def build_geometry():
    b = Builder()

    # Torso: broad pale body, cream chest and brisket.
    def torso_col(i, a):
        y = TORSO[i][0][0]
        down = sin(a)            # +1 underneath (v = t x u = -Z for t = +Y, u = +X)
        if y > 0.10 and down > 0.25:
            return "cream"
        return "coat"

    b.tube("torso", [(0, y, z) for (y, z), _ in TORSO], [r for _, r in TORSO], torso_col,
           [torso_w(y) for (y, _), _ in TORSO], sides=12)

    # Spine stripe: a flat charcoal band riding the top of the back, hips to shoulders.
    spine = [sec for sec in TORSO if -0.38 <= sec[0][0] <= 0.30]
    b.tube("stripe", [(0, y, z + hh - 0.006) for (y, z), (_, hh) in spine],
           [(0.040, 0.016)] + [(0.062, 0.020)] * (len(spine) - 2) + [(0.050, 0.018)], "stripe",
           [torso_w(y) for (y, _), _ in spine], sides=6, hint=X)

    # Neck and jagged ruff: a big pale mane across the shoulders.
    nw = [{"chest": 1}, {"chest": 0.5, "neck": 0.5}, {"neck": 1}, {"neck": 0.6, "head": 0.4}]
    b.tube("neck", [(0, 0.26, 0.600), (0, 0.33, 0.650), (0, 0.40, 0.700), (0, 0.46, 0.730)],
           [(0.130, 0.110), (0.120, 0.104), (0.105, 0.094), (0.092, 0.084)],
           lambda i, a: "cream" if sin(a) > 0.3 else "coat", nw, sides=10, caps=(False, False))
    spikes = [1.0, 0.70] * 6
    b.tube("ruff", [(0, 0.245, 0.590), (0, 0.300, 0.625), (0, 0.370, 0.672), (0, 0.425, 0.708)],
           [(0.200, 0.160), (0.262, 0.178), (0.220, 0.160), (0.110, 0.094)],
           lambda i, a: "cream" if sin(a) > 0.2 else "ruff",
           [{"chest": 1}, {"chest": 0.7, "neck": 0.3}, {"neck": 1}, {"neck": 1}],
           sides=12, star=[None, spikes, spikes, None], caps=(False, False))

    # Scarlet rag: a broad band round the shoulders just behind the ruff, a big
    # knot on top of the right shoulder and two torn ends lying back along the
    # back (all seen from above).
    b.tube("rag", [(0, 0.125, 0.548), (0, 0.235, 0.552)], [(0.216, 0.186), (0.212, 0.180)], "scarlet",
           {"chest": 1}, sides=12, caps=(False, False))
    knot = Vector((0.110, 0.200, 0.722))
    b.ball("rag", knot, (0.046, 0.044, 0.036), "scarlet", {"chest": 1}, seg=6, rings=4)
    for dx, ln in ((0.035, 0.20), (-0.045, 0.15)):
        b.tube("rag", [knot, knot + Vector((dx * 0.5, -ln * 0.5, -0.002)), knot + Vector((dx, -ln, -0.018))],
               [(0.040, 0.009), (0.036, 0.009), (0.010, 0.005)], "scarlet", {"chest": 1}, sides=4, hint=X)

    # Head: big broad skull, cream cheeks, brows and muzzle, black nose, big amber eyes.
    hw = {"head": 1}
    skull_c = Vector((0, 0.480, 0.748))

    def skull_col(d):
        if d.z < -0.35 or (d.y > 0.55 and d.z < 0.15):
            return "cream"
        return "coat"

    b.ball("head", skull_c, (0.138, 0.128, 0.104), skull_col, hw, seg=12, rings=6)
    for s in (-1, 1):
        # Cheek tuft: a jagged cream point sweeping back and out.
        root = Vector((s * 0.100, 0.49, 0.705))
        tip = root + Vector((s * 0.110, -0.120, -0.030))
        b.tube("cheek", [root, lerp(root, tip, 0.5), tip], [(0.054, 0.040), (0.036, 0.024), (0.004, 0.003)],
               "cream", hw, sides=4, hint=Z)
    b.tube("muzzle", [(0, 0.540, 0.738), (0, 0.610, 0.720), (0, 0.680, 0.702), (0, 0.718, 0.694)],
           [(0.084, 0.068), (0.068, 0.054), (0.052, 0.042), (0.034, 0.030)], "cream", hw, sides=8)
    b.ball("nose", (0, 0.718, 0.712), (0.040, 0.032, 0.030), "nose", hw, seg=6, rings=3)
    for s in (-1, 1):
        b.ball("eye", (s * 0.078, 0.572, 0.786), (0.044, 0.030, 0.036), "eye", hw, seg=6, rings=4)
        b.ball("pupil", (s * 0.094, 0.592, 0.790), (0.010, 0.008, 0.016), "ink", hw, seg=4, rings=3)
        b.tube("brow", [(s * 0.030, 0.585, 0.830), (s * 0.130, 0.530, 0.818)],
               [(0.026, 0.014), (0.018, 0.010)], "brow", hw, sides=4, hint=Z)

    # Ears: big points, dark outside, warm cream inside.
    for s in (-1, 1):
        base = Vector((s * 0.078, 0.450, 0.812))
        tip = Vector((s * 0.150, 0.400, 0.924))
        path = [base, lerp(base, tip, 0.45), tip]
        wide = Vector((1, 0.25 * s, 0))
        b.tube("ear", path, [(0.078, 0.026), (0.054, 0.020), (0.004, 0.003)], "ear", hw, sides=6, hint=wide,
               caps=(False, True))
        fwd = Vector((0, 0.024, 0))
        b.tube("ear_inner", [base + fwd + Vector((0, 0, 0.012)), lerp(base, tip, 0.5) + fwd, lerp(base, tip, 0.85) + fwd],
               [(0.048, 0.009), (0.034, 0.008), (0.005, 0.003)], "inner", hw, sides=4, hint=wide, caps=(False, True))

    # Jaw: cream lower jaw, fangs and a scarlet tongue lolling out to the right.
    jw = {"jaw": 1}
    b.tube("jaw", [(0, 0.500, 0.672), (0, 0.590, 0.662), (0, 0.660, 0.652), (0, 0.690, 0.650)],
           [(0.070, 0.032), (0.056, 0.028), (0.040, 0.021), (0.022, 0.012)], "cream", jw, sides=8, hint=X)
    b.tube("mouth_in", [(0, 0.560, 0.684), (0, 0.660, 0.672)], [(0.042, 0.008), (0.026, 0.006)], "mouth", jw,
           sides=6)
    for s in (-1, 1):
        f = Vector((s * 0.030, 0.660, 0.680))
        b.tube("fang", [f, f + Vector((0, 0.004, 0.030))], [0.010, 0.002], "fang", jw, sides=4)
    b.tube("tongue", [(0.010, 0.590, 0.678), (0.038, 0.650, 0.672), (0.066, 0.670, 0.640), (0.074, 0.660, 0.598)],
           [(0.030, 0.009), (0.032, 0.009), (0.028, 0.009), (0.018, 0.007)], "scarlet", jw, sides=6,
           hint=[X, X, Vector((0.6, 0, 0.8)), Vector((0.2, 0, 1))])

    # Tail: big, bushy and jagged, dark with a large cream tip.
    tw = [{"hips": 1}, {"hips": 0.4, "tail1": 0.6}, {"tail1": 1}, {"tail1": 0.5, "tail2": 0.5}, {"tail2": 1},
          {"tail2": 1}, {"tail2": 1}]
    tpts = [(0, -0.355, 0.620), (0, -0.410, 0.620), (0, -0.480, 0.614), (0, -0.545, 0.600), (0, -0.585, 0.588),
            (0, -0.585, 0.588), (0, -0.690, 0.552)]
    tspikes = [1.0, 0.70] * 5
    b.tube("tail", tpts, [(0.046, 0.044), (0.084, 0.076), (0.118, 0.100), (0.128, 0.106), (0.118, 0.098),
                          (0.118, 0.098), (0.014, 0.014)],
           ["tail", "tail", "tail", "tail", "tail", "cream", "cream"], tw, sides=10,
           star=[None, tspikes, tspikes, tspikes, tspikes, tspikes, None])

    # Legs: muscled upper legs in the coat colour, grey lower legs, big dark paws.
    for side in ("L", "R"):
        s = side_x(side)
        for leg, owner in (("F", "chest"), ("H", "hips")):
            a, bb, c = (n + "." + side for n in LEG_BONES[leg])
            j0, j1, j2, j3 = HEAD[a], HEAD[bb], HEAD[c], TAIL[c]
            top = j0 + Vector((0, 0, 0.07))
            if leg == "F":
                pts = [top, j0, lerp(j0, j1, 0.55), j1, lerp(j1, j2, 0.5), j2, lerp(j2, j3, 0.6)]
                rad = [0.082, 0.086, 0.074, 0.056, 0.050, 0.046, 0.046]
            else:
                pts = [top, j0, lerp(j0, j1, 0.5), j1, lerp(j1, j2, 0.5), j2, lerp(j2, j3, 0.6)]
                rad = [0.094, 0.102, 0.090, 0.058, 0.050, 0.044, 0.046]
            col = ["coat", "coat", "coat", "leg", "leg", "leg", "leg"]
            wts = [{owner: 1}, {owner: 0.4, a: 0.6}, {a: 1}, {a: 0.5, bb: 0.5}, {bb: 1}, {bb: 0.5, c: 0.5}, {c: 1}]
            b.tube("leg", pts, [(r * 0.85, r) for r in rad], col, wts, sides=8, hint=X, caps=(False, False))
            # Paw: big, flat-soled on Z=0 at rest, toes forward.
            pc = j3 + Vector((0, 0.022, 0))
            b.ball("paw_" + leg + side, pc, (0.068, 0.088, PAD_H), "paw", {c: 1}, seg=8, rings=4)
    return b


# ---------------------------------------------------------------- Blender objects


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.fps = FPS
    scene.frame_start = 0
    scene.frame_end = WALK_FRAMES
    return scene


def make_armature():
    arm = bpy.data.armatures.new("WolfRig")
    rig = bpy.data.objects.new("WolfRig", arm)
    bpy.context.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    for name in ORDER:
        eb = arm.edit_bones.new(name)
        eb.head, eb.tail, eb.roll = HEAD[name], TAIL[name], 0.0
        eb.use_connect = False
        eb.use_deform = True
        if PARENT[name]:
            eb.parent = arm.edit_bones[PARENT[name]]
    bpy.ops.object.mode_set(mode="OBJECT")
    for pb in rig.pose.bones:
        pb.rotation_mode = "QUATERNION"
    return rig


def make_mesh(b, rig):
    mesh = bpy.data.meshes.new("Wolf")
    mesh.from_pydata(b.v, [], b.f)
    mesh.update()
    for poly in mesh.polygons:
        poly.use_smooth = True
    attr = mesh.color_attributes.new("Col", "FLOAT_COLOR", "POINT")
    attr.data.foreach_set("color", [x for c in b.c for x in c])
    mesh.color_attributes.active_color = attr
    mesh.color_attributes.render_color_index = 0

    mat = bpy.data.materials.new("WolfMat")
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    bsdf = nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = 0.8
    bsdf.inputs["Metallic"].default_value = 0.0
    col = nodes.new("ShaderNodeVertexColor")
    col.layer_name = "Col"
    mat.node_tree.links.new(col.outputs["Color"], bsdf.inputs["Base Color"])
    mesh.materials.append(mat)

    obj = bpy.data.objects.new("Wolf", mesh)
    bpy.context.collection.objects.link(obj)
    groups = {name: obj.vertex_groups.new(name=name) for name in ORDER}
    for i, w in enumerate(b.w):
        total = sum(w.values())
        for bone, value in w.items():
            groups[bone].add([i], value / total, "REPLACE")
    obj.parent = rig
    mod = obj.modifiers.new("Armature", "ARMATURE")
    mod.object = rig
    return obj


# ---------------------------------------------------------------- pose solver


def eul(deg):
    return Euler((radians(deg[0]), radians(deg[1]), radians(deg[2])), "XYZ").to_matrix()


def limb_frame(direction):
    z = direction.normalized()
    x = (X - X.dot(z) * z).normalized()
    return Matrix((x, z.cross(x), z)).transposed()


LEG_OF = {}
for _leg, _names in LEG_BONES.items():
    for _side in ("L", "R"):
        for _k, _n in enumerate(_names):
            LEG_OF[_n + "." + _side] = (_leg, _side, _k)


def paw_target(leg, side, spec):
    """spec = (pad y offset from rest, lift, pitch degrees, x offset).
    Returns the pad point and the paw bone's armature-space rotation."""
    y, lift, pitch = spec[:3]
    xo = spec[3] if len(spec) > 3 else 0.0
    rest = sided(LEG_REST[leg][3], side)
    pad = Vector((rest.x + side_x(side) * xo, rest.y + y, PAD_H + lift))
    return pad, eul((pitch, 0, 0))


class Solved:
    def __init__(self, quats, loc):
        self.q, self.loc = quats, loc

    def blend(self, other, t):
        return Solved({b: self.q[b].slerp(other.q[b], t) for b in self.q}, self.loc.lerp(other.loc, t))


def solve(P, rest_q):
    """Pose parameters -> pose-bone basis quaternions and the hips offset.

    Each bone takes Euler degrees about the armature axes, relative to its
    parent. A leg with an "ik.<leg>.<side>" entry is solved by IK so its paw
    lands on that target.
    """
    D, pos, quats = {}, {}, {}
    mid, wrist = {}, {}
    for name in ORDER:
        parent = PARENT[name]
        if parent is None:
            D[name], pos[name], quats[name] = Matrix.Identity(3), HEAD[name].copy(), Quaternion()
            continue
        pos[name] = pos[parent] + D[parent] @ (HEAD[name] - HEAD[parent])
        if name == "hips":
            pos[name] += Vector(P.get("hips_t", (0, 0, 0)))
        info = LEG_OF.get(name)
        spec = P.get("ik.%s.%s" % info[:2]) if info else None
        if spec is not None:
            leg, side, k = info
            a, bb, c = (n + "." + side for n in LEG_BONES[leg])
            if k == 0:
                pad, Dc = paw_target(leg, side, spec)
                wrist[(leg, side)] = (pad - Dc @ (TAIL[c] - HEAD[c]), Dc)
                l1 = (HEAD[bb] - HEAD[a]).length
                l2 = (HEAD[c] - HEAD[bb]).length
                mid[(leg, side)] = ik_knee(pos[name], wrist[(leg, side)][0], l1, l2, POLE[leg],
                                             leg + side + ("_planted" if spec[1] == 0 else "_swing"))
                Dm = limb_frame(mid[(leg, side)] - pos[name]) @ limb_frame(HEAD[bb] - HEAD[a]).inverted()
            elif k == 1:
                Dm = limb_frame(wrist[(leg, side)][0] - mid[(leg, side)]) @ \
                    limb_frame(HEAD[c] - HEAD[bb]).inverted()
            else:
                Dm = wrist[(leg, side)][1]
        else:
            Dm = D[parent] @ eul(P.get(name, (0, 0, 0)))
        D[name] = Dm
        local = D[parent].inverted() @ Dm
        quats[name] = rest_q[name].inverted() @ local.to_quaternion() @ rest_q[name]
    return Solved(quats, Vector(P.get("hips_t", (0, 0, 0))))


# ---------------------------------------------------------------- clips


def smooth(t):
    t = min(max(t, 0.0), 1.0)
    return t * t * (3 - 2 * t)


# Bounding gallop. Each paw is planted for DUTY of the cycle; stance starts:
# hind pair at 0.00 / 0.06, front pair at 0.46 / 0.52. Extended flight
# (all legs stretched) is about 0.34-0.46, gathered flight about 0.80-1.00.
DUTY = 0.28
STANCE_START = {("H", "L"): 0.00, ("H", "R"): 0.06, ("F", "L"): 0.46, ("F", "R"): 0.52}
# Stance sweep centre relative to each paw's rest y, and swing lift.
SWEEP_Y = {"H": 0.01, "F": -0.035}
LIFT = {"H": 0.13, "F": 0.17}


def gallop_paw(leg, ph):
    """Paw target for a leg whose stance starts at ph 0."""
    ph %= 1.0
    half = STRIDE * DUTY / 2
    y0 = SWEEP_Y[leg]
    if ph < DUTY:
        return (y0 + half - STRIDE * ph, 0.0, 0.0)
    u = (ph - DUTY) / (1 - DUTY)
    p0, p1, m = -half, half, -STRIDE * (1 - DUTY)
    h00, h10 = 2 * u ** 3 - 3 * u ** 2 + 1, u ** 3 - 2 * u ** 2 + u
    h01, h11 = -2 * u ** 3 + 3 * u ** 2, u ** 3 - u ** 2
    y = y0 + h00 * p0 + h10 * m + h01 * p1 + h11 * m
    if leg == "H":
        y -= 0.10 * sin(pi * u) ** 2 * (1 - u)          # hind legs kick out behind after push-off
        curl = -95 * sin(pi * u ** 0.8) ** 1.5
    else:
        y += 0.07 * sin(pi * u) ** 2 * u                # front legs reach forward before landing
        curl = -120 * sin(pi * u ** 1.25) ** 1.5
    lift = LIFT[leg] * sin(pi * u) ** 1.2
    return (y, lift, curl)


def walk_pose(ph):
    def cyc(lag):
        return cos(2 * pi * (ph - lag))

    def cyc2(lag):
        return cos(4 * pi * (ph - lag))

    flex = cyc(0.92)               # +1 gathered (back arched), -1 extended
    P = {
        "hips_t": (0.0, 0.0, 0.020 * cyc2(0.40) - 0.008),
        "hips": (5 * cyc(0.12) + 10 * flex, 0, 0),
        "chest": (-20 * flex, 0, 0),
        "neck": (-5 * cyc(0.12) + 7 * flex + 6 * cyc2(0.5), 0, 0),
        "head": (-3 * cyc(0.20), 0, 0),
        "jaw": (-14 - 5 * cyc2(0.55), 0, 0),
        "tail1": (6 + 12 * cyc(0.10), 0, 5 * sin(2 * pi * ph)),
        "tail2": (8 * cyc(0.25), 0, 7 * sin(2 * pi * (ph - 0.15))),
    }
    for (leg, side), start in STANCE_START.items():
        P["ik.%s.%s" % (leg, side)] = gallop_paw(leg, ph - start)
    return P


def add_pose(P, delta, w):
    out = dict(P)
    for key, value in delta.items():
        base = out.get(key, (0,) * len(value))
        out[key] = tuple(a + w * d for a, d in zip(base, value))
    return out


HIT_DELTA = {
    "hips_t": (0.0, -0.045, -0.018),
    "hips": (6, 0, 4),
    "chest": (12, 4, 6),
    "neck": (22, 0, 12),
    "head": (14, 8, 10),
    "jaw": (-14, 0, 0),
    "tail1": (-28, 0, -10),
    "tail2": (-12, 0, 0),
}
HIT_CURVE = [0.0, 0.62, 1.0, 0.86, 0.50, 0.14, -0.16, -0.12, -0.04, 0.0]


def fall_keys():
    base = walk_pose(0.0)

    def free(hips_t, hips, **bones):
        P = {"hips_t": hips_t, "hips": hips}
        P.update({k.replace("_L", ".L").replace("_R", ".R"): v for k, v in bones.items()})
        return P

    # Front legs buckle, nose drives down.
    k1 = free((0.0, 0.10, -0.12), (-24, 0, 0),
              chest=(-8, 0, 0), neck=(-20, 0, 0), head=(-10, 0, 0), jaw=(-20, 0, 0),
              tail1=(30, 0, 0), tail2=(10, 0, 0),
              upperarm_L=(-60, 0, 0), forearm_L=(110, 0, 0), forepaw_L=(-40, 0, 0),
              upperarm_R=(-50, 0, 0), forearm_R=(100, 0, 0), forepaw_R=(-40, 0, 0),
              thigh_L=(-30, 0, 0), shin_L=(20, 0, 0), hindpaw_L=(10, 0, 0),
              thigh_R=(-40, 0, 0), shin_R=(30, 0, 0), hindpaw_R=(10, 0, 0))
    # Rear flips up and over, rolling onto the right side.
    k2 = free((0.02, 0.30, -0.24), (-42, 40, 6),
              chest=(-6, 0, 0), neck=(-6, 0, 0), head=(10, 0, 0), jaw=(-24, 0, 0),
              tail1=(40, 0, 10), tail2=(20, 0, 0),
              upperarm_L=(-30, -20, 0), forearm_L=(70, 0, 0), forepaw_L=(-30, 0, 0),
              upperarm_R=(-40, 10, 0), forearm_R=(80, 0, 0), forepaw_R=(-30, 0, 0),
              thigh_L=(-50, -10, 0), shin_L=(40, 0, 0), hindpaw_L=(-20, 0, 0),
              thigh_R=(-60, 10, 0), shin_R=(50, 0, 0), hindpaw_R=(-20, 0, 0))
    k3 = free((0.03, 0.38, -0.40), (-8, 90, 8),
              chest=(0, 0, -4), neck=(0, 0, -6), head=(4, 0, -10), jaw=(-26, 0, 0),
              tail1=(10, 0, -10), tail2=(0, 0, -10),
              upperarm_L=(30, -18, 0), forearm_L=(-10, 0, 0), forepaw_L=(-20, 0, 0),
              upperarm_R=(20, 14, 0), forearm_R=(20, 0, 0), forepaw_R=(-20, 0, 0),
              thigh_L=(-20, -16, 0), shin_L=(20, 0, 0), hindpaw_L=(-10, 0, 0),
              thigh_R=(-10, 14, 0), shin_R=(30, 0, 0), hindpaw_R=(-10, 0, 0))
    k4 = free((0.03, 0.40, -0.42), (-4, 90, 8),
              chest=(0, 0, -6), neck=(4, 0, -12), head=(6, 0, -16), jaw=(-22, 0, 0),
              tail1=(0, 0, -14), tail2=(-4, 0, -14),
              upperarm_L=(36, -20, 0), forearm_L=(-20, 0, 0), forepaw_L=(-30, 0, 0),
              upperarm_R=(26, 16, 0), forearm_R=(10, 0, 0), forepaw_R=(-30, 0, 0),
              thigh_L=(-30, -18, 0), shin_L=(10, 0, 0), hindpaw_L=(-20, 0, 0),
              thigh_R=(-20, 16, 0), shin_R=(24, 0, 0), hindpaw_R=(-20, 0, 0))
    return [(0, base), (5, k1), (10, k2), (14, k3), (21, k4)]


FALL_IMPACT = 14


class Animator:
    def __init__(self, rig, obj):
        self.rig, self.obj = rig, obj
        self.rest_q = {b.name: b.matrix_local.to_quaternion() for b in rig.data.bones}
        self.rig.animation_data_create()
        self.actions = {}
        self.report = {}

    def solve(self, P):
        return solve(P, self.rest_q)

    def set_pose(self, S, prev=None):
        for name in ORDER:
            q = S.q[name].copy()
            if prev is not None and q.dot(prev[name]) < 0:
                q.negate()
            S.q[name] = q
            pb = self.rig.pose.bones[name]
            pb.rotation_quaternion = q
            pb.location = (0, 0, 0)
        self.rig.pose.bones["hips"].location = self.rest_q["hips"].inverted() @ S.loc

    def deformed(self):
        bpy.context.view_layer.update()
        dg = bpy.context.evaluated_depsgraph_get()
        ev = self.obj.evaluated_get(dg)
        me = ev.to_mesh()
        co = np.empty(len(me.vertices) * 3, dtype=np.float32)
        me.vertices.foreach_get("co", co)
        ev.to_mesh_clear()
        return co.reshape(-1, 3)

    def key(self, frame):
        for name in ORDER:
            pb = self.rig.pose.bones[name]
            pb.keyframe_insert("rotation_quaternion", frame=frame)
            if name in ("root", "hips"):
                pb.keyframe_insert("location", frame=frame)

    def begin(self, name):
        act = bpy.data.actions.new(name)
        self.rig.animation_data.action = act
        self.actions[name] = act
        return act

    def finish(self, act):
        for fc in act.fcurves if hasattr(act, "fcurves") else []:
            for kp in fc.keyframe_points:
                kp.interpolation = "LINEAR"

    def bake(self, name, frames, pose_at, ground=None):
        act = self.begin(name)
        prev = None
        zmin = []
        coords = []
        for f in range(frames + 1):
            S = pose_at(f)
            self.set_pose(S, prev)
            co = self.deformed()
            if ground:
                shift = ground(f, float(co[:, 2].min()))
                if shift:
                    S.loc.z += shift
                    self.set_pose(S, prev)
                    co = self.deformed()
            zmin.append(float(co[:, 2].min()))
            coords.append(co.copy())
            self.key(f)
            prev = S.q
        self.finish(act)
        self.report[name] = {"zmin": zmin}
        return coords

    def to_nla(self):
        ad = self.rig.animation_data
        ad.action = None
        for name, act in self.actions.items():
            track = ad.nla_tracks.new()
            track.name = name
            strip = track.strips.new(name, 0, act)
            strip.name = name
            if hasattr(strip, "action_slot") and strip.action_slot is None and getattr(act, "slots", None):
                strip.action_slot = act.slots[0]
        for pb in self.rig.pose.bones:
            pb.rotation_quaternion = (1, 0, 0, 0)
            pb.location = (0, 0, 0)

    def show(self, name, frame):
        ad = self.rig.animation_data
        for track in ad.nla_tracks:
            track.mute = True
        act = self.actions[name]
        ad.action = act
        if hasattr(ad, "action_slot") and getattr(act, "slots", None):
            ad.action_slot = act.slots[0]
        bpy.context.scene.frame_set(frame)

    def unshow(self):
        ad = self.rig.animation_data
        ad.action = None
        for track in ad.nla_tracks:
            track.mute = False


def build_clips(anim, builder):
    part = np.array(builder.part)
    rest = np.array(builder.v, dtype=np.float32)

    # Walk (the gallop): check that planted paws move back at exactly STRIDE per cycle.
    IK_STRETCH.clear()
    coords = anim.bake("Walk", WALK_FRAMES, lambda f: anim.solve(walk_pose((f % WALK_FRAMES) / WALK_FRAMES)))
    step = STRIDE / WALK_FRAMES
    worst = 0.0
    planted = 0
    for leg in ("F", "H"):
        for side in ("L", "R"):
            sole = (part == "paw_" + leg + side) & (rest[:, 2] < 0.004)
            for f0 in range(WALK_FRAMES):
                a, b = coords[f0], coords[f0 + 1]
                on = sole & (a[:, 2] < 0.004) & (b[:, 2] < 0.004)
                if on.any():
                    planted += 1
                    worst = max(worst, float(np.abs((a[on, 1] - b[on, 1]) - step).max()))
    anim.report["Walk"].update(slide=worst, planted_frames=planted, ik_reach=dict(IK_STRETCH),
                               loop_error=float(np.abs(coords[0] - coords[-1]).max()))

    # Hit: a flinch layered on the first Walk frame, paws held by IK.
    base = walk_pose(0.0)
    anim.bake("Hit", HIT_FRAMES, lambda f: anim.solve(add_pose(base, HIT_DELTA, HIT_CURVE[f])))

    # Fall
    keys = [(f, anim.solve(P)) for f, P in fall_keys()]

    def fall_at(f):
        for i, ((fa, sa), (fb, sb)) in enumerate(zip(keys, keys[1:])):
            if fa <= f <= fb:
                u = (f - fa) / (fb - fa)
                if i == 0:
                    u = 1 - (1 - u) ** 2
                elif i >= 2:
                    u = smooth(u)
                return sa.blend(sb, u)
        raise ValueError(f)

    def fall_ground(f, low):
        if f == 0:
            return 0.0
        if f < FALL_IMPACT:
            return -low if low < 0 else 0.0
        bounce = 0.03 * sin(pi * (f - FALL_IMPACT) / 4) if f < FALL_IMPACT + 4 else 0.0
        return -low + bounce

    coords = anim.bake("Fall", FALL_FRAMES, fall_at, fall_ground)
    last = coords[-1]
    anim.report["Fall"]["final_bounds"] = [[round(float(v), 3) for v in last.min(axis=0)],
                                           [round(float(v), 3) for v in last.max(axis=0)]]
    anim.to_nla()


# ---------------------------------------------------------------- checks, export, preview


def mesh_report(builder, obj):
    v = np.array(builder.v)
    part = np.array(builder.part)
    tris = sum(len(p.vertices) - 2 for p in obj.data.polygons)
    vol = {}
    for poly in obj.data.polygons:
        idx = list(poly.vertices)
        name = builder.part[idx[0]]
        for k in range(1, len(idx) - 1):
            a, b, c = (Vector(builder.v[idx[0]]), Vector(builder.v[idx[k]]), Vector(builder.v[idx[k + 1]]))
            vol[name] = vol.get(name, 0.0) + a.dot(b.cross(c)) / 6
    inward = [n for n, x in vol.items() if x <= 0]
    torso = v[part == "torso"]
    return {"triangles": tris, "vertices": len(v), "joints": len(ORDER),
            "top": round(float(v[:, 2].max()), 4), "withers": round(float(v[part == "ruff", 2].max()), 4),
            "back": round(float(torso[:, 2].max()), 4),
            "min_z": round(float(v[:, 2].min()), 4),
            "y_range": [round(float(v[:, 1].min()), 4), round(float(v[:, 1].max()), 4)],
            "x_range": [round(float(v[:, 0].min()), 4), round(float(v[:, 0].max()), 4)],
            "body_centre_z": round(float((torso[:, 2].min() + torso[:, 2].max()) / 2), 4),
            "inward_parts": inward, "max_weights": max(len(w) for w in builder.w)}


def export_glb(path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        export_yup=True,
        use_selection=False,
        export_apply=False,
        export_texcoords=False,
        export_normals=True,
        export_tangents=False,
        export_materials="EXPORT",
        export_vertex_color="MATERIAL",
        export_cameras=False,
        export_lights=False,
        export_extras=False,
        export_morph=False,
        export_skins=True,
        export_influence_nb=4,
        export_all_influences=False,
        export_def_bones=False,
        export_rest_position_armature=True,
        export_animations=True,
        export_animation_mode="NLA_TRACKS",
        export_force_sampling=True,
        export_frame_range=False,
        export_optimize_animation_size=True,
        export_optimize_animation_keep_anim_armature=True,
        export_anim_slide_to_zero=False,
        export_reset_pose_bones=True,
    )


def setup_preview():
    scene = bpy.context.scene
    try:
        scene.render.engine = "BLENDER_EEVEE_NEXT"
    except TypeError:
        scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = scene.render.resolution_y = 700
    scene.render.image_settings.file_format = "PNG"
    scene.view_settings.view_transform = "Standard"
    world = bpy.data.worlds.new("PreviewWorld")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (0.55, 0.60, 0.68, 1)
    world.node_tree.nodes["Background"].inputs[1].default_value = 0.9
    scene.world = world
    sun_data = bpy.data.lights.new("PreviewSun", "SUN")
    sun_data.energy = 3.2
    sun = bpy.data.objects.new("PreviewSun", sun_data)
    sun.rotation_euler = (radians(38), radians(8), radians(150))
    scene.collection.objects.link(sun)
    bpy.ops.mesh.primitive_plane_add(size=12, location=(0, 0, 0))
    plane = bpy.context.object
    plane.name = "PreviewGround"
    gm = bpy.data.materials.new("PreviewGroundMat")
    gm.use_nodes = True
    gm.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.42, 0.50, 0.30, 1)
    gm.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 1.0
    plane.data.materials.append(gm)
    cam_data = bpy.data.cameras.new("PreviewCam")
    cam_data.type = "ORTHO"
    cam = bpy.data.objects.new("PreviewCam", cam_data)
    scene.collection.objects.link(cam)
    scene.camera = cam
    return cam


def aim(cam, target, azimuth, elevation, scale):
    """azimuth 0 = in front of the Wolf (+Y), positive toward +X."""
    az, el = radians(azimuth), radians(elevation)
    out = Vector((sin(az) * cos(el), cos(az) * cos(el), sin(el)))
    cam.location = Vector(target) + out * 8
    cam.rotation_euler = (-out).to_track_quat("-Z", "Y").to_euler()
    cam.data.ortho_scale = scale


def render(path):
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)


def contact_sheet(paths, out, cols):
    tiles = []
    for p in paths:
        img = bpy.data.images.load(p)
        w, h = img.size
        tiles.append(np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4))
        bpy.data.images.remove(img)
    while len(tiles) % cols:
        tiles.append(np.zeros_like(tiles[0]))
    rows = [np.concatenate(tiles[i:i + cols], axis=1) for i in range(0, len(tiles), cols)]
    sheet = np.concatenate(rows[::-1], axis=0)       # image rows run bottom-up
    h, w, _ = sheet.shape
    img = bpy.data.images.new("sheet", w, h, alpha=True)
    img.pixels.foreach_set(sheet.ravel())
    img.filepath_raw = out
    img.file_format = "PNG"
    img.save()
    bpy.data.images.remove(img)
    for p in paths:
        os.remove(p)


def previews(anim, folder):
    os.makedirs(folder, exist_ok=True)
    cam = setup_preview()
    scene = bpy.context.scene
    target = (0, 0.05, 0.40)

    def sheet(name, clip, frames, az, el, scale, tgt=target, cols=4):
        scene.render.resolution_x = scene.render.resolution_y = 360
        tiles = []
        for f in frames:
            anim.show(clip, f)
            aim(cam, tgt, az, el, scale)
            tiles.append(os.path.join(folder, "_%s_%02d.png" % (name, f)))
            render(tiles[-1])
        contact_sheet(tiles, os.path.join(folder, name + ".png"), cols)

    walk = list(range(0, WALK_FRAMES, 2))[:8]
    sheet("walk_game", "Walk", walk, 40, 55, 1.8)
    sheet("walk_side", "Walk", walk, 90, 2, 1.7)
    sheet("walk_top", "Walk", walk[:4], 0, 89, 1.8)
    sheet("hit_game", "Hit", (0, 2, 4, 9), 40, 55, 1.8)
    sheet("hit_side", "Hit", (0, 2, 4, 9), 90, 2, 1.7)
    sheet("fall_game", "Fall", (0, 5, 10, 14, 17, 21), 40, 55, 2.2, (0, 0.3, 0.3), cols=3)
    sheet("fall_side", "Fall", (0, 5, 10, 14, 17, 21), 90, 2, 2.0, (0, 0.3, 0.3), cols=3)
    scene.render.resolution_x = scene.render.resolution_y = 700
    anim.show("Walk", 0)
    aim(cam, target, 40, 55, 1.6)
    render(os.path.join(folder, "walk_game_f00_large.png"))
    aim(cam, target, 140, 40, 1.6)
    render(os.path.join(folder, "walk_back_f00.png"))
    aim(cam, (0, 0.3, 0.6), 30, 10, 0.9)
    render(os.path.join(folder, "head_front_f00.png"))
    anim.unshow()


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    out, preview, do_export = DEFAULT_OUT, None, True
    i = 0
    while i < len(argv):
        if argv[i] == "--out":
            out, i = os.path.abspath(argv[i + 1]), i + 1
        elif argv[i] == "--preview":
            preview, i = os.path.abspath(argv[i + 1]), i + 1
        elif argv[i] == "--no-export":
            do_export = False
        else:
            raise SystemExit("unknown argument: " + argv[i])
        i += 1

    reset_scene()
    builder = build_geometry()
    rig = make_armature()
    obj = make_mesh(builder, rig)
    print("M63 wolf mesh:", mesh_report(builder, obj))
    anim = Animator(rig, obj)
    build_clips(anim, builder)
    for name, rep in anim.report.items():
        rep = dict(rep)
        zs = rep.pop("zmin")
        print("M63 wolf clip %s: zmin range %.4f .. %.4f last %.4f %s" % (name, min(zs), max(zs), zs[-1], rep))
    print("M63 wolf STRIDE per Walk cycle: %.3f units (%.5f per frame)" % (STRIDE, STRIDE / WALK_FRAMES))
    if do_export:
        export_glb(out)
        print("M63 wolf wrote %s (%d bytes)" % (out, os.path.getsize(out)))
    if preview:
        previews(anim, preview)
        print("M63 wolf previews in", preview)


if __name__ == "__main__":
    main()
