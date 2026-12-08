"""M63: rigged, animated Grumblemaw (enemy type "grumblemaw"), built by script, exported as .glb.

Run headless from the repo root:

    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup \
        -P scripts/art/m63_grumblemaw.py -- [--out PATH] [--preview DIR] [--no-export]

Default output: assets/art-3d/grumblemaw.glb

King Grumblemaw is the bigger boss who closes wave 20: slower still (14
against the Goblin's 60), 5600 health, ten lives if he gets through. He
follows the Goblin's contract (m60_goblin.py) and the Troll's build
(m63_troll.py, whose mesh, export and preview helpers this script imports),
in the bold figure style of the Longbow archer: big, few masses, a dark body
with light, saturated accents.

Identity, from the game's 2D art (scripts/art/slice_enemies.py rank 2, the
painted sheet assets/art-painted/grumblemaw-2x.png): the King. A violet hide
(the 2D art's grey-violet, taken much deeper), a gold crown with five points
and a ruby, broad gold shoulder pieces with rivets, bronze gauntlet cuffs, a
scarlet velvet cape with a scalloped cream ermine hem, a scarlet apron under
a dark belt with a gold buckle, and a sceptre (a thick wooden haft, a gold
orb, a ruby finial) in his right fist. As his name says, a vast mouth: the
whole chest is a lower jaw, hinged at the back under a domed head, lined
scarlet, with a row of big cream teeth standing up from it and smaller ones
hanging from the head, small bright yellow eyes under a heavy brow. The jaw
swings open and shut as he walks.

Contract (Blender space): Z up, faces and walks toward +Y, feet on Z=0,
centred on the origin, in the Goblin's units (the Goblin is 1.0 tall):
2.9 tall to the crown points, about 2.0 wide across the arms (1.5 across the
jaw).
Exported Y up (faces -Z). One armature "GrumblemawRig", one skinned mesh
"Grumblemaw", one material "GrumblemawMat" coloured by the vertex colour
attribute "Col" (COLOR_0). 20 joints.
Clips at 30 fps, one key per frame: "Walk" 2.0 s loop in place (a slow
rolling waddle, the body rocking far over each planted foot, the jaw
opening and shutting once a cycle), "Hit" 0.3 s (a small flinch), "Fall"
1.8 s (staggers back roaring, sways, and crashes face down full length; the
last frame lies on the ground and can be held).

STRIDE: the body must travel 0.49 Blender units per Walk cycle for planted
feet not to slide (a planted foot moves backward at STRIDE / 60 units per
frame). At 14/60 of the Goblin's speed (0.245 units per second) one cycle
plays in 2.0 s.

Side naming: Grumblemaw faces +Y, so his right is +X (".R") and left is -X (".L").
"""

import os
import sys
from math import cos, pi, radians, sin, sqrt

import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import m63_troll as troll  # noqa: E402  (shared mesh, export and preview helpers)

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DEFAULT_OUT = os.path.join(ROOT_DIR, "assets", "art-3d", "grumblemaw.glb")
NAME = "Grumblemaw"

FPS = 30
STRIDE = 0.49          # Blender units travelled per Walk cycle
WALK_FRAMES = 60       # 2.0 s
HIT_FRAMES = 9         # 0.3 s
FALL_FRAMES = 54       # 1.8 s

X = Vector((1, 0, 0))
Y = Vector((0, 1, 0))
Z = Vector((0, 0, 1))

srgb_hex, lerp, smooth = troll.srgb_hex, troll.lerp, troll.smooth

# Palette. The ground is mid-green grass and a light tan road, lit warm by day
# and dim blue by night. The hide is a deep violet, darker than both grounds
# and clear of their hues (the 2D art's grey-violet would sit at the road's
# value); the jaw a step lighter so the mouth reads as its own mass. The
# accents are light and saturated: a scarlet mouth and cape, cream teeth and
# ermine, gold crown and shoulders, yellow eyes.
PAL = {
    "hide": srgb_hex("#43357A"),
    "hide_dk": srgb_hex("#2C2152"),
    "jaw": srgb_hex("#5A48A0"),
    "lip": srgb_hex("#8C7AD0"),
    "mouth": srgb_hex("#D0142E"),
    "throat": srgb_hex("#6A0A1C"),
    "tongue": srgb_hex("#FF6A7E"),
    "tooth": srgb_hex("#FFF0CE"),
    "eye": srgb_hex("#FFE14A"),
    "ink": srgb_hex("#120E1C"),
    "gold": srgb_hex("#FFC93C"),
    "gold_dk": srgb_hex("#E2962A"),
    "bronze": srgb_hex("#C77A36"),
    "ruby": srgb_hex("#FF2A48"),
    "cape": srgb_hex("#D4223A"),
    "cape_in": srgb_hex("#7E1024"),
    "ermine": srgb_hex("#FFF4DE"),
    "belt": srgb_hex("#2E1A14"),
    "bone": srgb_hex("#F2E6CC"),
    "sole": srgb_hex("#1C1430"),
    "wood": srgb_hex("#8E4E2C"),
}

# ---------------------------------------------------------------- skeleton

L1 = 0.30              # thigh length
L2 = 0.28              # shin length
HIP_X = 0.30
FOOT_X = 0.36
ANKLE_H = 0.11
HIP = Vector((0, -0.05, 0.64))       # hip joint (x added per side)
ANKLE_Y = 0.02
HEEL = 0.12            # sole pivot behind the ankle
TOE = 0.30             # sole pivot ahead of the ankle
FOOT_Y0 = 0.0          # centre of the foot's fore-aft travel

IK_STRETCH = [0.0]     # worst reach ratio seen (must stay < 1)


def ik_knee(hip, ankle):
    """Two-bone IK, knee forward (+Y). Returns the knee position."""
    delta = ankle - hip
    dist = delta.length
    IK_STRETCH[0] = max(IK_STRETCH[0], dist / (L1 + L2))
    dist = min(dist, (L1 + L2) * 0.999)
    along = delta.normalized()
    a = (L1 * L1 - L2 * L2 + dist * dist) / (2 * dist)
    h = sqrt(max(L1 * L1 - a * a, 0.0))
    pole = (Y - Y.dot(along) * along).normalized()
    return hip + along * a + pole * h


def side_x(side):
    return 1.0 if side == "R" else -1.0


HINGE = Vector((0, -0.36, 1.72))     # jaw hinge, at the back of the mouth
# Sceptre, upright in the right fist: grip point and direction (forward and up).
GRIP = Vector((0.820, 0.310, 0.840))
SCEPTRE_DIR = Vector((0.04, 0.30, 0.95)).normalized()
SCEPTRE_BACK, SCEPTRE_LEN = 0.22, 0.98


def rest_points():
    heads, tails, parents = {}, {}, {}

    def bone(name, head, tail, parent):
        heads[name], tails[name], parents[name] = Vector(head), Vector(tail), parent

    bone("root", (0, 0, 0), (0, 0.15, 0), None)
    bone("hips", (0, -0.05, 0.66), (0, -0.05, 0.85), "root")
    bone("spine", (0, -0.05, 0.85), (0, -0.05, 1.20), "hips")
    bone("chest", (0, -0.05, 1.20), (0, -0.10, 1.65), "spine")
    bone("jaw", HINGE, HINGE + Vector((0, 0.70, -0.30)), "chest")
    bone("head", HINGE + Vector((0, 0, 0.02)), HINGE + Vector((0, 0.30, 0.50)), "chest")
    bone("cape", (0, -0.55, 1.55), (0, -0.62, 1.10), "chest")
    for side in ("L", "R"):
        s = side_x(side)
        sh = Vector((s * 0.680, -0.200, 1.600))
        el = Vector((s * 0.800, -0.140, 1.130))
        if side == "R":       # forearm forward, holding the sceptre upright
            wr = Vector((0.820, 0.200, 0.880))
            hd = Vector((0.820, 0.340, 0.820))
        else:
            wr = Vector((s * 0.820, 0.000, 0.700))
            hd = Vector((s * 0.820, 0.050, 0.520))
        bone("upper_arm." + side, sh, el, "chest")
        bone("forearm." + side, el, wr, "upper_arm." + side)
        bone("hand." + side, wr, hd, "forearm." + side)
        hip = Vector((s * HIP_X, HIP.y, HIP.z))
        ankle = Vector((s * FOOT_X, ANKLE_Y, ANKLE_H))
        knee = ik_knee(hip, ankle)
        bone("thigh." + side, hip, knee, "hips")
        bone("shin." + side, knee, ankle, "thigh." + side)
        bone("foot." + side, ankle, (s * FOOT_X, ANKLE_Y + 0.22, 0.04), "shin." + side)
    bone("sceptre", GRIP, GRIP + SCEPTRE_DIR * 0.5, "hand.R")
    return heads, tails, parents


HEAD, TAIL, PARENT = rest_points()
IK_STRETCH[0] = 0.0
ORDER = list(HEAD.keys())


def _depth(b):
    d = 0
    while PARENT[b]:
        b = PARENT[b]
        d += 1
    return d


ORDER.sort(key=_depth)

# ---------------------------------------------------------------- mesh builder


class Builder(troll.Builder):
    """The Troll's tube/ball builder with this figure's palette, plus loft and box."""

    def vert(self, p, col, w, part):
        self.v.append(tuple(p))
        self.c.append(PAL[col])
        self.w.append(w)
        self.part.append(part)
        return len(self.v) - 1

    def loft(self, part, rows, u, v, sides=8, caps=(True, True), floor=None):
        """Rings in a fixed frame: rows = (centre, (ru, rv), colour or f(angle), weights).
        Rings must advance along u x v for outward faces. floor clamps z."""
        u, v = Vector(u), Vector(v)
        rings = []
        for c, (ru, rv), col, w in rows:
            c = Vector(c)
            ring = []
            for j in range(sides):
                a = 2 * pi * j / sides
                p = c + u * (ru * cos(a)) + v * (rv * sin(a))
                if floor is not None:
                    p.z = max(p.z, floor)
                ring.append(self.vert(p, col(a) if callable(col) else col, w, part))
            rings.append(ring)
        for a, b in zip(rings, rings[1:]):
            for j in range(sides):
                k = (j + 1) % sides
                self.f.append((a[j], a[k], b[k], b[j]))
        for end, ring, flip in ((0, rings[0], True), (1, rings[-1], False)):
            if not caps[end]:
                continue
            c, _, col, w = rows[0] if end == 0 else rows[-1]
            c = Vector(c)
            if floor is not None:
                c.z = max(c.z, floor)
            ci = self.vert(c, col(0.0) if callable(col) else col, w, part)
            for j in range(sides):
                k = (j + 1) % sides
                self.f.append((ci, ring[k], ring[j]) if flip else (ci, ring[j], ring[k]))

    def box(self, part, centre, size, col, w, rot=None):
        """Axis box (half sizes from size), turned by rot about its centre; flat colour."""
        centre, h = Vector(centre), Vector(size) / 2
        rot = rot or Matrix.Identity(3)
        for axis in range(3):
            for sgn in (-1, 1):
                n = Vector((0, 0, 0))
                n[axis] = sgn
                a1, a2 = [i for i in range(3) if i != axis]
                quad = []
                for s1, s2 in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                    p = Vector((0, 0, 0))
                    p[axis], p[a1], p[a2] = sgn * h[axis], s1 * h[a1], s2 * h[a2]
                    quad.append(self.vert(centre + rot @ p, col, w, part))
                # winding: outward normal
                e1 = Vector(self.v[quad[1]]) - Vector(self.v[quad[0]])
                e2 = Vector(self.v[quad[2]]) - Vector(self.v[quad[0]])
                if e1.cross(e2).dot(rot @ n) < 0:
                    quad.reverse()
                self.f.append(tuple(quad))


# Trunk (belly and back) cross-sections, bottom to top: centre, (half width, half depth), weights.
TRUNK = [
    ((0, -0.060, 0.500), (0.300, 0.260), {"hips": 1}),
    ((0, -0.060, 0.610), (0.460, 0.380), {"hips": 1}),
    ((0, -0.040, 0.800), (0.580, 0.480), {"hips": 0.5, "spine": 0.5}),
    ((0, -0.040, 1.000), (0.630, 0.510), {"spine": 1}),
    ((0, -0.060, 1.200), (0.630, 0.490), {"spine": 0.5, "chest": 0.5}),
    ((0, -0.100, 1.400), (0.590, 0.440), {"chest": 1}),
    ((0, -0.140, 1.600), (0.500, 0.380), {"chest": 1}),
    ((0, -0.180, 1.720), (0.300, 0.250), {"chest": 1}),
]


def trunk_at(z):
    for a, b in zip(TRUNK, TRUNK[1:]):
        if a[0][2] <= z <= b[0][2]:
            t = (z - a[0][2]) / (b[0][2] - a[0][2])
            return (lerp(Vector(a[0]), Vector(b[0]), t), lerp(a[1][0], b[1][0], t), lerp(a[1][1], b[1][1], t),
                    a[2] if t < 0.5 else b[2])
    raise ValueError(z)


def trunk_pt(z, ang, push=1.0):
    """Point on the trunk surface; ang 0 = +X (right), 90 = front (+Y)."""
    c, rx, ry, w = trunk_at(z)
    a = radians(ang)
    return c + Vector((cos(a) * rx, sin(a) * ry, 0)) * push, w


def quad(b, idx, want):
    """Append a face, wound so its normal points along want."""
    p = [Vector(b.v[i]) for i in idx]
    if (p[1] - p[0]).cross(p[2] - p[0]).dot(want) < 0:
        idx = list(reversed(idx))
    b.f.append(tuple(idx))


def ring_pt(c, rx, ry, deg, z):
    a = radians(deg)
    return Vector((c[0] + rx * cos(a), c[1] + ry * sin(a), z))


# Mouth rims: the lower lip (teeth stand on it) and the upper palate edge.
LOWER_RIM = ((0, 0.160), 0.690, 0.632, 1.690)
UPPER_RIM = ((0, -0.040), 0.505, 0.485, 1.745)


def build_geometry():
    b = Builder()

    def trunk_col(i, a):
        return "hide_dk" if sin(a) < -0.6 else "hide"

    b.tube("trunk", [r[0] for r in TRUNK], [r[1] for r in TRUNK], trunk_col, [r[2] for r in TRUNK], sides=10)

    # Lower jaw: the whole chest, a great bowl hinged at the back, a light lip
    # round its rim, scarlet inside with a pink tongue.
    jw = {"jaw": 1}
    lower = [((0, 0.16, 1.06), (0.24, 0.22), "jaw"), ((0, 0.18, 1.14), (0.50, 0.46), "jaw"),
             ((0, 0.18, 1.30), (0.68, 0.62), "jaw"), ((0, 0.17, 1.50), (0.74, 0.68), "jaw"),
             ((0, 0.16, 1.63), (0.74, 0.68), "lip"), ((0, 0.16, 1.70), (0.71, 0.65), "lip"),
             ((0, 0.16, 1.695), (0.66, 0.60), "mouth"), ((0, 0.15, 1.60), (0.55, 0.50), "mouth"),
             ((0, 0.12, 1.56), (0.32, 0.28), "throat")]
    b.loft("jaw", [(c, r, col, jw) for c, r, col in lower], X, Y, sides=16)
    b.ball("tongue", (0, 0.30, 1.610), (0.30, 0.30, 0.050), "tongue", jw, seg=8, rings=4)
    (cx, cy), rx, ry, z = LOWER_RIM
    for k, deg in enumerate((34, 56, 76, 90, 104, 124, 146)):
        big = k in (0, 6)
        base = ring_pt((cx, cy), rx, ry, deg, z - 0.03)
        out = (base - Vector((cx, cy, base.z))).normalized()
        h = 0.29 if big else (0.20 if k == 3 else 0.18)
        tip = base + Vector((0, 0, h)) + out * (0.04 if big else 0.02)
        r0 = 0.088 if big else 0.072
        b.tube("tooth", [base, lerp(base, tip, 0.55), tip], [r0, r0 * 0.75, 0.008], "tooth", jw, sides=5, hint=Z,
               caps=(False, True))

    # Upper head: a dome on the jaw, scarlet palate underneath with smaller teeth.
    hw = {"head": 1}
    upper = [((0, -0.04, 1.735), (0.28, 0.26), "throat"), ((0, -0.04, 1.740), (0.46, 0.44), "mouth"),
             ((0, -0.04, 1.745), (0.53, 0.51), "mouth"), ((0, -0.05, 1.738), (0.59, 0.57), "hide"),
             ((0, -0.07, 1.860), (0.60, 0.58), "hide"), ((0, -0.10, 2.030), (0.55, 0.52), "hide"),
             ((0, -0.14, 2.180), (0.43, 0.40), "hide"), ((0, -0.16, 2.290), (0.23, 0.21), "hide")]
    b.loft("head", [(c, r, col, hw) for c, r, col in upper], X, Y, sides=14)
    (cx, cy), rx, ry, z = UPPER_RIM
    for deg in (50, 70, 90, 110, 130):
        base = ring_pt((cx, cy), rx, ry, deg, z + 0.01)
        tip = base + Vector((0, 0, -0.115))
        b.tube("tooth", [base, tip], [0.058, 0.008], "tooth", hw, sides=5, hint=Z, caps=(False, True))
    # Small bright eyes under a heavy, angry brow; a broad nose; small ears.
    for s in (-1, 1):
        b.ball("eye", (s * 0.210, 0.410, 2.040), (0.082, 0.050, 0.066), "eye", hw, seg=8, rings=4)
        b.ball("pupil", (s * 0.205, 0.452, 2.036), (0.020, 0.012, 0.044), "ink", hw, seg=4, rings=3)
        b.tube("brow", [(s * 0.360, 0.270, 2.180), (s * 0.220, 0.370, 2.155), (s * 0.075, 0.420, 2.125)],
               [(0.050, 0.034), (0.054, 0.036), (0.042, 0.030)], "hide_dk", hw, sides=5, hint=Z)
        b.tube("ear", [(s * 0.600, -0.160, 1.960), (s * 0.720, -0.200, 2.020), (s * 0.790, -0.230, 2.070)],
               [(0.070, 0.030), (0.048, 0.022), (0.004, 0.004)], "hide_dk", hw, sides=5, hint=Z, caps=(False, True))
    b.ball("nose", (0, 0.565, 1.930), (0.110, 0.070, 0.075), "jaw", hw, seg=8, rings=4)

    # Crown: a thick gold band with five tall points and a big ruby in front.
    band = [((0, -0.16, 2.190), (0.405, 0.375), "gold"), ((0, -0.16, 2.380), (0.380, 0.350), "gold"),
            ((0, -0.16, 2.385), (0.330, 0.300), "gold_dk"), ((0, -0.16, 2.260), (0.330, 0.300), "gold_dk")]
    b.loft("crown", [(c, r, col, hw) for c, r, col in band], X, Y, sides=15, caps=(False, False))
    for k in range(5):
        deg = 90 + 72 * k
        base = ring_pt((0, -0.16), 0.345, 0.315, deg, 2.360)
        out = (base - Vector((0, -0.16, base.z))).normalized()
        tip = base + Vector((0, 0, 0.51 if k == 0 else 0.44)) + out * 0.10
        b.tube("crown", [base - Vector((0, 0, 0.02)), lerp(base, tip, 0.5), tip], [0.085, 0.058, 0.012], "gold", hw,
               sides=5, hint=Z, caps=(False, True))
        b.ball("ruby", tip + Vector((0, 0, 0.01)), 0.032, "ruby", hw, seg=4, rings=3)
    b.ball("ruby", ring_pt((0, -0.16), 0.400, 0.370, 90, 2.285), (0.075, 0.040, 0.070), "ruby", hw, seg=6, rings=4)

    # Gold shoulder pieces with rivets.
    for side in ("L", "R"):
        s = side_x(side)
        pad = Vector((s * 0.680, -0.200, 1.680))
        rot = Matrix.Rotation(radians(s * 25), 3, "Y")
        b.ball("pad", pad, (0.250, 0.250, 0.130), "gold", {"chest": 1}, seg=8, rings=5, rot=rot)
        for k in range(3):
            a = radians(-60 + 60 * k)
            b.ball("rivet", pad + rot @ Vector((s * 0.200 * cos(a), 0.200 * sin(a), 0.085)), 0.036, "gold_dk",
                   {"chest": 1}, seg=5, rings=3)

    # Belt with a gold buckle, a scarlet apron in front.
    b.tube("belt", [(0, -0.040, 0.800), (0, -0.040, 0.900)], [(0.590, 0.490), (0.610, 0.505)], "belt",
           {"hips": 1}, sides=12, caps=(False, False))
    b.box("buckle", trunk_pt(0.85, 90, 1.02)[0], (0.20, 0.05, 0.15), "gold", {"hips": 1})
    top, bot = Vector((0, 0.470, 0.800)), Vector((0, 0.400, 0.400))
    b.tube("apron", [top, lerp(top, bot, 0.5), bot], [(0.200, 0.030), (0.190, 0.030), (0.170, 0.026)],
           ["cape", "cape", "cape_in"], {"hips": 1}, sides=4, hint=X)

    # Cape: a thick scarlet sheet round the back from the shoulders to the
    # shins, darker inside, a scalloped cream ermine hem.
    rows = [(1.560, 0.600, 0.500, {"chest": 1}), (1.300, 0.680, 0.580, {"chest": 0.5, "cape": 0.5}),
            (1.000, 0.720, 0.620, {"cape": 1}), (0.700, 0.745, 0.645, {"cape": 1}),
            (0.380, 0.760, 0.660, {"cape": 1})]
    cols = [188 + k * 20.5 for k in range(9)]
    cyc = -0.06
    outer, inner = [], []
    for z, rx, ry, w in rows:
        outer.append([b.vert(ring_pt((0, cyc), rx, ry, d, z), "cape", w, "cape") for d in cols])
        inner.append([b.vert(ring_pt((0, cyc), rx - 0.045, ry - 0.045, d, z), "cape_in", w, "cape") for d in cols])
    nr, nc = len(rows), len(cols)
    for r in range(nr - 1):
        for c in range(nc - 1):
            mid = (Vector(b.v[outer[r][c]]) + Vector(b.v[outer[r + 1][c + 1]])) / 2
            radial = Vector((mid.x, mid.y - cyc, 0))
            quad(b, [outer[r][c], outer[r][c + 1], outer[r + 1][c + 1], outer[r + 1][c]], radial)
            quad(b, [inner[r][c], inner[r][c + 1], inner[r + 1][c + 1], inner[r + 1][c]], -radial)
        for c, nxt in ((0, 1), (nc - 1, nc - 2)):
            away = Vector(b.v[outer[r][c]]) - Vector(b.v[outer[r][nxt]])
            quad(b, [outer[r][c], outer[r + 1][c], inner[r + 1][c], inner[r][c]], away)
    for c in range(nc - 1):
        quad(b, [outer[0][c], outer[0][c + 1], inner[0][c + 1], inner[0][c]], Z)
        quad(b, [outer[-1][c], outer[-1][c + 1], inner[-1][c + 1], inner[-1][c]], -Z)
    for k in range(nc):
        d = cols[0] + (cols[-1] - cols[0]) * k / (nc - 1)
        p = ring_pt((0, cyc), 0.745, 0.645, d, 0.390)
        b.ball("ermine", p, (0.085, 0.085, 0.060), "ermine", {"cape": 1}, seg=6, rings=3)

    # Arms: long and heavy, bronze gauntlet cuffs, big fists with pale knuckles.
    for side in ("L", "R"):
        s = side_x(side)
        ua, fa, hn = "upper_arm." + side, "forearm." + side, "hand." + side
        sh, el, wr, hd = HEAD[ua], HEAD[fa], HEAD[hn], TAIL[hn]
        pts = [sh + Vector((0, 0, 0.04)), lerp(sh, el, 0.5), el, lerp(el, wr, 0.5), wr]
        rad = [0.170, 0.150, 0.135, 0.140, 0.120]
        wts = [{ua: 1}, {ua: 1}, {ua: 0.5, fa: 0.5}, {fa: 1}, {fa: 0.6, hn: 0.4}]
        b.tube("arm", pts, rad, "hide", wts, sides=8, hint=X, caps=(True, False))
        b.tube("cuff", [lerp(el, wr, 0.30), lerp(el, wr, 0.75)], [0.165, 0.175], "bronze", {fa: 1}, sides=8, hint=X)
        fist = lerp(wr, hd, 0.50)
        b.ball("fist", fist, (0.150, 0.150, 0.150), "hide", {hn: 1}, seg=8, rings=5)
        for k in (-1, 0, 1):
            b.ball("knuckle", fist + Vector((s * 0.060, 0.110, 0.040 * k)), (0.052, 0.042, 0.040), "bone", {hn: 1},
                   seg=5, rings=3)

    # Legs: stubby and thick; broad feet with dark soles and three cream claws.
    for side in ("L", "R"):
        s = side_x(side)
        th, shn, ft = "thigh." + side, "shin." + side, "foot." + side
        hip, knee, ankle = HEAD[th], HEAD[shn], HEAD[ft]
        pts = [hip + Vector((0, 0, 0.06)), hip, lerp(hip, knee, 0.5), knee, lerp(knee, ankle, 0.5),
               ankle + Vector((0, 0, -0.01))]
        rad = [0.190, 0.200, 0.185, 0.165, 0.150, 0.130]
        wts = [{"hips": 0.5, th: 0.5}, {th: 1}, {th: 1}, {th: 0.5, shn: 0.5}, {shn: 1}, {shn: 0.6, ft: 0.4}]
        b.tube("leg", pts, rad, ["hide_dk", "hide_dk", "hide_dk", "hide", "hide", "hide"], wts, sides=8, hint=X,
               caps=(False, False))
        fw = {ft: 1}
        x0, y0 = s * FOOT_X, ANKLE_Y
        sole = [(-0.125, 0.110), (-0.100, 0.160), (0.050, 0.180), (0.220, 0.180), (0.300, 0.140)]
        b.loft("sole_" + side, [((x0, y0 + dy, 0.020), (rx, 0.030), "sole", fw) for dy, rx in sole],
               X, -Z, sides=8, floor=0.0)
        top = [(-0.125, 0.070, 0.090, 0.045), (-0.100, 0.100, 0.150, 0.085), (0.000, 0.120, 0.170, 0.100),
               (0.140, 0.100, 0.175, 0.080), (0.240, 0.080, 0.160, 0.060), (0.280, 0.070, 0.120, 0.045)]
        b.loft("foot_" + side, [((x0, y0 + dy, cz), (rx, rz), "hide", fw) for dy, cz, rx, rz in top],
               X, -Z, sides=8, floor=0.035)
        for k in (-1, 0, 1):
            root = Vector((x0 + k * 0.100, y0 + 0.270 - 0.025 * abs(k), 0.075))
            tip = root + Vector((k * 0.015, 0.085, -0.040))
            b.tube("claw", [root, lerp(root, tip, 0.5), tip], [0.050, 0.040, 0.008], "bone", fw, sides=5, hint=Z,
                   caps=(True, True))

    # Sceptre: a thick wooden haft with gold bands, a gold orb, a ruby finial.
    sw = {"sceptre": 1}
    d = SCEPTRE_DIR

    def cp(t):
        return GRIP + d * t

    b.tube("sceptre", [cp(-SCEPTRE_BACK), cp(-SCEPTRE_BACK + 0.04), cp(0.4), cp(SCEPTRE_LEN - 0.14)],
           [0.050, 0.058, 0.052, 0.050], ["gold", "wood", "wood", "wood"], sw, sides=6, hint=X)
    for t in (-0.10, 0.18, SCEPTRE_LEN - 0.17):
        b.tube("band", [cp(t - 0.025), cp(t + 0.025)], [0.072, 0.072], "gold", sw, sides=6, hint=X)
    orb = cp(SCEPTRE_LEN)
    b.ball("orb", orb, 0.135, "gold", sw, seg=8, rings=5)
    b.tube("finial", [orb + d * 0.10, orb + d * 0.30], [0.065, 0.010], "ruby", sw, sides=5, hint=X, caps=(True, True))
    b.ball("ruby", orb + Vector((0, 0.125, 0)), 0.048, "ruby", sw, seg=5, rings=3)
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
    arm = bpy.data.armatures.new(NAME + "Rig")
    rig = bpy.data.objects.new(NAME + "Rig", arm)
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
    mesh = bpy.data.meshes.new(NAME)
    mesh.from_pydata(b.v, [], b.f)
    mesh.update()
    for poly in mesh.polygons:
        poly.use_smooth = True
    attr = mesh.color_attributes.new("Col", "FLOAT_COLOR", "POINT")
    attr.data.foreach_set("color", [x for c in b.c for x in c])
    mesh.color_attributes.active_color = attr
    mesh.color_attributes.render_color_index = 0

    mat = bpy.data.materials.new(NAME + "Mat")
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    bsdf = nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = 0.8
    bsdf.inputs["Metallic"].default_value = 0.0
    col = nodes.new("ShaderNodeVertexColor")
    col.layer_name = "Col"
    mat.node_tree.links.new(col.outputs["Color"], bsdf.inputs["Base Color"])
    mesh.materials.append(mat)

    obj = bpy.data.objects.new(NAME, mesh)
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


eul, limb_frame, Solved = troll.eul, troll.limb_frame, troll.Solved


def ankle_target(side, spec):
    """spec = (sole y, lift, pitch degrees (+ toe up), sole pivot offset[, x offset])."""
    y, lift, pitch, c = spec[:4]
    x = side_x(side) * FOOT_X + (spec[4] if len(spec) > 4 else 0.0)
    p = radians(pitch)
    return Vector((x, y + c - c * cos(p) - ANKLE_H * sin(p), lift - c * sin(p) + ANKLE_H * cos(p)))


def solve(P, rest_q):
    """Pose parameters -> pose-bone basis quaternions and the hips offset.

    Each bone takes Euler degrees about the armature axes, relative to its
    parent ("<bone>!" instead: about the armature axes, absolute). A leg with
    a "foot.X.ik" entry is solved by IK to that sole target.
    """
    D, pos, quats = {}, {}, {}
    knee, ankle = {}, {}
    for name in ORDER:
        parent = PARENT[name]
        if parent is None:
            D[name], pos[name], quats[name] = Matrix.Identity(3), HEAD[name].copy(), Quaternion()
            continue
        pos[name] = pos[parent] + D[parent] @ (HEAD[name] - HEAD[parent])
        if name == "hips":
            pos[name] += Vector(P.get("hips_t", (0, 0, 0)))
        kind, _, side = name.partition(".")
        foot = P.get("foot." + side + ".ik") if side else None
        if foot is not None and kind == "thigh":
            ankle[side] = ankle_target(side, foot)
            knee[side] = ik_knee(pos[name], ankle[side])
            Dm = limb_frame(knee[side] - pos[name]) @ limb_frame(HEAD["shin." + side] - HEAD[name]).inverted()
        elif foot is not None and kind == "shin":
            Dm = limb_frame(ankle[side] - knee[side]) @ limb_frame(HEAD["foot." + side] - HEAD[name]).inverted()
        elif foot is not None and kind == "foot":
            Dm = eul((foot[2], 0, 0))
        elif name + "!" in P:
            Dm = eul(P[name + "!"])
        else:
            Dm = D[parent] @ eul(P.get(name, (0, 0, 0)))
        D[name] = Dm
        local = D[parent].inverted() @ Dm
        quats[name] = rest_q[name].inverted() @ local.to_quaternion() @ rest_q[name]
    return Solved(quats, Vector(P.get("hips_t", (0, 0, 0))))


# ---------------------------------------------------------------- clips

DUTY = 0.62            # share of a cycle each foot is planted (a waddle: long stance)
LIFT = 0.13


def walk_foot(ph):
    """Sole target for a foot whose stance starts (heel strike) at phase 0."""
    ph %= 1.0
    half = STRIDE * DUTY / 2
    if ph < DUTY:
        u = ph / DUTY
        y = FOOT_Y0 + half - STRIDE * ph                 # constant backward speed
        if u < 0.10:
            return (y, 0.0, 6 * (1 - u / 0.10), -HEEL)
        if u > 0.72:
            return (y, 0.0, -22 * smooth((u - 0.72) / 0.28), TOE)
        return (y, 0.0, 0.0, 0.0)
    u = (ph - DUTY) / (1 - DUTY)
    m = -STRIDE * (1 - DUTY)
    h00, h10 = 2 * u ** 3 - 3 * u ** 2 + 1, u ** 3 - 2 * u ** 2 + u
    h01, h11 = -2 * u ** 3 + 3 * u ** 2, u ** 3 - u ** 2
    y = FOOT_Y0 + h00 * -half + h10 * m + h01 * half + h11 * m
    lift = LIFT * sin(pi * u)
    w = smooth(u)
    return (y, lift, lerp(-22, 6, w), lerp(TOE, -HEEL, w))


def jaw_open(ph):
    """0 shut .. 1 wide, once per cycle: opens through the right step, shuts on the left."""
    return 0.5 - 0.5 * cos(2 * pi * (ph - 0.08))


def walk_pose(ph):
    c1 = cos(2 * pi * ph)

    def c1l(lag):
        return cos(2 * pi * (ph - lag))

    # Left foot plants at 0, right at 0.5. The body rolls far over the planted
    # foot (a waddle), bobs down at each footfall, and the jaw swings open and
    # shut once a cycle.
    sway = -sin(2 * pi * (ph + 0.20))          # -X (left) while the left foot carries
    o = jaw_open(ph)
    bob = cos(4 * pi * (ph - 0.08))
    P = {
        "hips_t": (0.100 * sway, 0.0, -0.035 - 0.022 * bob),
        "hips": (-2, -10 * sway, -6 * c1),
        "spine": (0, -3 * sway, 2 * c1),
        "chest": (-2 + 2 * bob, -3 * sway, 3 * c1),
        "head": (2 + 13 * o, 6 * sway, -3 * c1),
        "jaw": (-2 - 22 * o, 0, 0),
        "cape": (-4 - 3 * bob, 6 * sway, 4 * c1),
        "foot.L.ik": walk_foot(ph),
        "foot.R.ik": walk_foot(ph + 0.5),
    }
    P["upper_arm.L"] = (8 - 16 * c1l(0.06), 6 + 5 * sway, 0)
    P["forearm.L"] = (10 - 10 * c1l(0.14), 0, 0)
    P["hand.L"] = (4 - 6 * c1l(0.22), 0, 0)
    P["upper_arm.R"] = (2 + 6 * c1l(0.06), -4 + 4 * sway, 0)
    P["forearm.R"] = (-2 * bob, 0, 0)
    P["sceptre"] = (2 * bob, 0, 0)
    return P


def add_pose(P, delta, w):
    out = dict(P)
    for key, value in delta.items():
        base = out.get(key, (0,) * len(value))
        out[key] = tuple(a + w * d for a, d in zip(base, value))
    return out


# A boss shrugs blows off: a small flinch only, the jaw snapping open a little.
HIT_DELTA = {
    "hips_t": (0.0, -0.020, -0.010),
    "hips": (3, 0, 2),
    "spine": (2, 1, 2),
    "chest": (4, 2, 3),
    "head": (8, 3, 5),
    "jaw": (-10, 0, 0),
    "cape": (-4, 0, 0),
    "upper_arm.L": (-6, 10, 0),
    "forearm.L": (10, 0, 0),
    "upper_arm.R": (-3, -4, 0),
}
HIT_CURVE = [0.0, 0.62, 1.0, 0.86, 0.50, 0.14, -0.12, -0.08, -0.02, 0.0]


def free(hips_t, hips, **bones):
    P = {"hips_t": hips_t, "hips": hips}
    P.update({k.replace("_L", ".L").replace("_R", ".R").replace("sceptre_", "sceptre!"): v for k, v in bones.items()})
    return P


FALL_TIP = 40          # past the point of balance
FALL_IMPACT = 46       # face down on the ground


def fall_keys():
    base = walk_pose(0.0)
    lf, rf = base["foot.L.ik"], base["foot.R.ik"]

    # Struck: rocks back a step, head thrown back, the maw gaping in a roar.
    k1 = add_pose(base, {
        "hips_t": (0.0, -0.10, 0.02), "hips": (8, 0, 4), "spine": (6, 0, 0), "chest": (8, 0, 4),
        "head": (22, 0, 6), "jaw": (-34, 0, 0), "cape": (-10, 0, 0),
        "upper_arm.L": (40, 40, 0), "forearm.L": (30, 0, 0), "upper_arm.R": (30, -30, 0), "forearm.R": (20, 0, 0),
    }, 1.0)
    k1["foot.L.ik"] = (lf[0] - 0.16, 0.10, 10, 0.0)
    k1["foot.R.ik"] = (rf[0] - 0.02, 0.0, 0, 0.0)
    # Sways forward and over to his left.
    k2 = add_pose(base, {
        "hips_t": (-0.12, 0.03, -0.03), "hips": (-10, 10, -8), "spine": (-4, 4, 0), "chest": (-6, 6, -6),
        "head": (-4, -6, -8), "jaw": (-16, 0, 0), "cape": (6, 8, 0),
        "upper_arm.L": (-20, 50, 0), "forearm.L": (20, 0, 0), "upper_arm.R": (20, -50, 0), "forearm.R": (10, 0, 0),
    }, 1.0)
    k2["foot.L.ik"] = (lf[0] - 0.06, 0.0, 0, 0.0)
    k2["foot.R.ik"] = (rf[0] - 0.04, 0.0, 0, 0.0)
    # Back over to his right, knees giving.
    k3 = add_pose(base, {
        "hips_t": (0.10, -0.04, -0.12), "hips": (6, -12, 8), "spine": (4, -4, 0), "chest": (4, -6, 4),
        "head": (12, 8, 6), "jaw": (-30, 0, 0), "cape": (-8, -8, 0),
        "upper_arm.L": (6, 50, 0), "forearm.L": (20, 0, 0), "upper_arm.R": (10, -50, 0), "forearm.R": (10, 0, 0),
    }, 1.0)
    k3["foot.L.ik"] = (lf[0] - 0.06, 0.0, 0, 0.0, -0.04)
    k3["foot.R.ik"] = (rf[0] - 0.04, 0.0, 0, 0.0, 0.04)
    # Toppling forward like a felled tree.
    k4 = free((0.0, 0.50, -0.12), (-50, 0, 4),
              spine=(-4, 0, 0), chest=(-4, 0, 0), head=(14, 0, -4), jaw=(-24, 0, 0), cape=(-20, 0, 0),
              upper_arm_L=(70, 40, 0), forearm_L=(10, 0, 0), upper_arm_R=(60, -40, 0), forearm_R=(10, 0, 0),
              sceptre=(-20, 0, 0),
              thigh_L=(44, -4, 0), shin_L=(-14, 0, 0), foot_L=(-10, 0, 0),
              thigh_R=(40, 4, 0), shin_R=(-10, 0, 0), foot_R=(-10, 0, 0))
    # Face down, full length, arms flung out, head turned up off the ground.
    k5 = free((0.0, 1.05, -0.30), (-88, 0, 6),
              spine=(-2, 0, 0), chest=(-2, 0, 0), head=(26, 0, -10), jaw=(-6, 0, 0), cape=(-10, 0, 0),
              upper_arm_L=(8, 84, 0), forearm_L=(-20, 0, 0), upper_arm_R=(8, -84, 0), forearm_R=(-20, 0, 0),
              sceptre_=(-72, 0, -50),
              thigh_L=(8, -6, 0), shin_L=(-20, 0, 0), foot_L=(-50, 0, 0),
              thigh_R=(6, 6, 0), shin_R=(-26, 0, 0), foot_R=(-50, 0, 0))
    k6 = free((0.0, 1.08, -0.30), (-90, 0, 8),
              spine=(-2, 0, 0), chest=(-2, 0, 0), head=(30, 0, -14), jaw=(-4, 0, 0), cape=(-13, 0, 0),
              upper_arm_L=(10, 88, 0), forearm_L=(-22, 0, 0), upper_arm_R=(10, -88, 0), forearm_R=(-22, 0, 0),
              sceptre_=(-74, 0, -52),
              thigh_L=(6, -8, 0), shin_L=(-14, 0, 0), foot_L=(-46, 0, 0),
              thigh_R=(4, 8, 0), shin_R=(-18, 0, 0), foot_R=(-46, 0, 0))
    return [(0, base), (10, k1), (21, k2), (31, k3), (FALL_TIP, k4), (FALL_IMPACT, k5), (FALL_FRAMES, k6)]


class Animator(troll.Animator):
    """The Troll's baker, over this figure's bones."""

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

    def key(self, frame):
        for name in ORDER:
            pb = self.rig.pose.bones[name]
            pb.keyframe_insert("rotation_quaternion", frame=frame)
            if name in ("root", "hips"):
                pb.keyframe_insert("location", frame=frame)


def build_clips(anim, builder):
    part = np.array(builder.part)
    rest = np.array(builder.v, dtype=np.float32)

    # Walk
    IK_STRETCH[0] = 0.0
    coords = anim.bake("Walk", WALK_FRAMES, lambda f: anim.solve(walk_pose((f % WALK_FRAMES) / WALK_FRAMES)))
    step = STRIDE / WALK_FRAMES
    worst = 0.0
    planted = 0
    for side in ("L", "R"):
        sole = (part == "sole_" + side) & (rest[:, 2] < 0.004)
        for f0 in range(WALK_FRAMES):
            a, b = coords[f0], coords[f0 + 1]
            on = sole & (a[:, 2] < 0.004) & (b[:, 2] < 0.004)
            if on.any():
                planted += 1
                worst = max(worst, float(np.abs((a[on, 1] - b[on, 1]) - step).max()))
    lift = max(float(c[(part == "sole_L"), 2].min()) for c in coords)
    anim.report["Walk"].update(slide=worst, planted_frames=planted, ik_reach=IK_STRETCH[0], foot_lift=lift,
                               loop_error=float(np.abs(coords[0] - coords[-1]).max()))

    # Hit: a flinch layered on the first Walk frame, feet stay planted by IK.
    base = walk_pose(0.0)
    anim.bake("Hit", HIT_FRAMES, lambda f: anim.solve(add_pose(base, HIT_DELTA, HIT_CURVE[f])))

    # Fall
    keys = [(f, anim.solve(P)) for f, P in fall_keys()]

    def fall_at(f):
        for i, ((fa, sa), (fb, sb)) in enumerate(zip(keys, keys[1:])):
            if fa <= f <= fb:
                u = (f - fa) / (fb - fa)
                if i in (3, 4):
                    u = u * u                       # gravity: the topple accelerates
                else:
                    u = smooth(u)
                return sa.blend(sb, u)
        raise ValueError(f)

    def fall_ground(f, low):
        if f == 0:
            return 0.0
        if f < FALL_IMPACT:
            return -low if low < 0 else 0.0
        bounce = 0.05 * sin(pi * (f - FALL_IMPACT) / 5) if f < FALL_IMPACT + 5 else 0.0
        return -low + bounce

    coords = anim.bake("Fall", FALL_FRAMES, fall_at, fall_ground)
    last = coords[-1]
    lows = {name: round(float(last[part == name, 2].min()), 3) for name in sorted(set(builder.part))}
    anim.report["Fall"]["final_part_low"] = dict(sorted(lows.items(), key=lambda kv: kv[1])[:8])
    anim.report["Fall"]["final_bounds"] = [[round(float(v), 3) for v in last.min(axis=0)],
                                           [round(float(v), 3) for v in last.max(axis=0)]]
    anim.report["Fall"]["final_reach"] = round(float(np.sqrt(last[:, 0] ** 2 + last[:, 1] ** 2).max()), 3)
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
    trunk = v[part == "trunk"]
    foot = v[np.isin(part, ["sole_L", "foot_L", "claw"]) & (v[:, 0] < 0)]
    return {"triangles": tris, "vertices": len(v), "joints": len(ORDER),
            "top": round(float(v[:, 2].max()), 4), "head_top": round(float(v[part == "head", 2].max()), 4),
            "mouth_z": LOWER_RIM[3],
            "width": round(float(v[:, 0].max() - v[:, 0].min()), 4),
            "body_centre_z": round(float((trunk[:, 2].min() + trunk[:, 2].max()) / 2), 4),
            "foot_length": round(float(foot[:, 1].max() - foot[:, 1].min()), 4),
            "foot_width": round(float(foot[:, 0].max() - foot[:, 0].min()), 4),
            "min_z": round(float(v[:, 2].min()), 4),
            "y_range": [round(float(v[:, 1].min()), 4), round(float(v[:, 1].max()), 4)],
            "x_range": [round(float(v[:, 0].min()), 4), round(float(v[:, 0].max()), 4)],
            "inward_parts": inward, "max_weights": max(len(w) for w in builder.w)}


def previews(anim, folder):
    os.makedirs(folder, exist_ok=True)
    cam = troll.setup_preview()
    scene = bpy.context.scene
    target = (0, 0.1, 1.40)
    aim, render = troll.aim, troll.render

    def sheet(name, clip, frames, az, el, scale, tgt=target, cols=4):
        scene.render.resolution_x = scene.render.resolution_y = 360
        tiles = []
        for f in frames:
            anim.show(clip, f)
            aim(cam, tgt, az, el, scale)
            tiles.append(os.path.join(folder, "_%s_%02d.png" % (name, f)))
            render(tiles[-1])
        troll.contact_sheet(tiles, os.path.join(folder, name + ".png"), cols)

    walk = list(range(0, WALK_FRAMES, 8))[:8]
    sheet("walk_game", "Walk", walk, 40, 55, 4.0)
    sheet("walk_side", "Walk", walk, 90, 2, 3.6)
    sheet("walk_front", "Walk", walk[:4], 0, 4, 3.6)
    sheet("walk_top", "Walk", walk[:4], 0, 89, 3.6)
    sheet("hit_game", "Hit", (0, 2, 4, 9), 40, 55, 4.0)
    sheet("hit_side", "Hit", (0, 2, 4, 9), 90, 2, 3.6)
    fall = (0, 10, 21, 31, FALL_TIP, FALL_IMPACT, 50, FALL_FRAMES)
    sheet("fall_game", "Fall", fall, 40, 55, 5.0, (0, 0.6, 0.8))
    sheet("fall_side", "Fall", fall, 90, 2, 5.0, (0, 0.6, 1.2))
    scene.render.resolution_x = scene.render.resolution_y = 700
    anim.show("Walk", 0)
    aim(cam, target, 40, 55, 3.6)
    render(os.path.join(folder, "walk_game_f00_large.png"))
    aim(cam, target, 140, 40, 3.6)
    render(os.path.join(folder, "walk_back_f00.png"))
    anim.show("Walk", 30)
    aim(cam, target, 40, 55, 3.6)
    render(os.path.join(folder, "walk_game_f30_large.png"))
    aim(cam, (0, 0.4, 1.9), 25, 10, 1.8)
    render(os.path.join(folder, "head_front_f30.png"))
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
    print("M63 grumblemaw mesh:", mesh_report(builder, obj))
    anim = Animator(rig, obj)
    build_clips(anim, builder)
    for name, rep in anim.report.items():
        rep = dict(rep)
        zs = rep.pop("zmin")
        print("M63 grumblemaw clip %s: zmin range %.4f .. %.4f last %.4f %s" % (name, min(zs), max(zs), zs[-1], rep))
    print("M63 grumblemaw STRIDE per Walk cycle: %.3f units (%.5f per frame)" % (STRIDE, STRIDE / WALK_FRAMES))
    if do_export:
        troll.export_glb(out)
        print("M63 grumblemaw wrote %s (%d bytes)" % (out, os.path.getsize(out)))
    if preview:
        previews(anim, preview)
        print("M63 grumblemaw previews in", preview)


if __name__ == "__main__":
    main()
