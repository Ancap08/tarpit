"""M63: rigged, animated Shieldbearer, built by script, exported as .glb.

Run headless from the repo root:

    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup \
        -P scripts/art/m63_shieldbearer.py -- [--out PATH] [--preview DIR] [--no-export]

Default output: assets/art-3d/shieldbearer.glb

The Shieldbearer is the Goblin's armoured kin (three quarters of its speed,
three times its health, small shots do half damage). It follows the Goblin's
contract (m60_goblin.py) and the bold figure style of the Longbow archer, the
Musketeer and the Troll: big, few masses, a dark body with light, saturated
accents. The Goblin's green skin is the family mark, but little of it shows:
pointed ears, the face under the brim and the big hands. A dark iron kettle
helmet with a wide brass brim and a brass spike, dark wine quilted armour, a
scarlet neck scarf, dark trousers and big boots, a short thick spear with a
pale steel head in the right fist. The shield is the badge and the first thing
read from the game camera: a big heater shield (0.8 tall, 0.6 wide) on the
left arm in front of the body, a scarlet face with a wide cream border, a
cream chevron and an iron boss.

Contract (Blender space): Z up, faces and walks toward +Y, feet on Z=0,
centred on the origin, in the Goblin's units (the Goblin is 1.0 tall):
1.15 tall to the top of the helmet, the spike to 1.29.
Exported Y up (faces -Z). One armature "ShieldbearerRig", one skinned mesh
"Shieldbearer", one material "ShieldbearerMat" coloured by the vertex colour
attribute "Col" (COLOR_0). 19 joints. The "shield" joint is a child of the
root, not of the arm: in Walk and Hit it is keyed to follow the left forearm
rigidly, and in Fall it lets go and drops flat on the ground.
Clips at 30 fps, one key per frame: "Walk" 1.1 s loop in place (a braced,
marching shuffle behind the shield, the spear arm swinging), "Hit" 0.3 s (the
blow glances off the shield, which jolts back), "Fall" 0.9 s (the shield drops
flat and he topples forward over it; the last frame lies on the ground and
can be held).

STRIDE: the body must travel 0.9075 Blender units per Walk cycle for planted
feet not to slide (a planted foot moves backward at STRIDE / 33 units per
frame). At three quarters of the Goblin's speed (0.825 units per second) one
cycle plays in 1.1 s.

Side naming: the Shieldbearer faces +Y, so its right is +X (".R") and left is
-X (".L").
"""

import os
import sys
from math import cos, pi, radians, sin, sqrt

import bpy
import numpy as np
from mathutils import Euler, Matrix, Quaternion, Vector

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DEFAULT_OUT = os.path.join(ROOT_DIR, "assets", "art-3d", "shieldbearer.glb")

FPS = 30
STRIDE = 0.9075        # Blender units travelled per Walk cycle
WALK_FRAMES = 33       # 1.1 s
HIT_FRAMES = 9         # 0.3 s
FALL_FRAMES = 27       # 0.9 s

X = Vector((1, 0, 0))
Y = Vector((0, 1, 0))
Z = Vector((0, 0, 1))


def srgb_hex(code):
    def lin(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    code = code.lstrip("#")
    return tuple(lin(int(code[i:i + 2], 16) / 255) for i in (0, 2, 4)) + (1.0,)


# Palette. The ground is mid-green grass and a light tan road, lit warm by day
# and dim blue by night, so the body is dark (iron helmet, wine armour, dark
# trousers and boots) and the accents are light and saturated: the scarlet
# shield with its cream border and chevron, the brass brim and spike, the
# pale steel spearhead, yellow eyes. The green skin is the Goblin's, a touch
# more saturated, and shows only at the ears, face and hands.
PAL = {
    "skin": srgb_hex("#9CCB3C"),
    "skin_dk": srgb_hex("#6F9A26"),
    "eye": srgb_hex("#FFE14A"),
    "ink": srgb_hex("#10161A"),
    "iron": srgb_hex("#3A4049"),       # helmet dome, pauldron
    "iron_hi": srgb_hex("#5C6672"),
    "brass": srgb_hex("#FFC23A"),
    "armour": srgb_hex("#4E2238"),     # dark wine quilting
    "quilt": srgb_hex("#6C3150"),
    "trim": srgb_hex("#2C1420"),
    "belt": srgb_hex("#2A1A12"),
    "scarlet": srgb_hex("#E3262B"),
    "cream": srgb_hex("#FFF1CF"),
    "cream_dk": srgb_hex("#E6D2A6"),
    "boss": srgb_hex("#6E7884"),
    "board": srgb_hex("#4A2E1E"),      # back of the shield
    "trousers": srgb_hex("#2C2934"),
    "boot": srgb_hex("#33241D"),
    "cuff": srgb_hex("#8E2F14"),
    "wood": srgb_hex("#A0622E"),
    "steel": srgb_hex("#E3EBF2"),
}

# ---------------------------------------------------------------- skeleton

L1 = 0.25              # thigh length
L2 = 0.25              # shin length
FOOT_X = 0.12
ANKLE_H = 0.06
HIP = Vector((0, -0.02, 0.48))       # hip joint (x added per side)
ANKLE_Y = -0.02
HEEL = 0.075           # sole pivot behind the ankle
TOE = 0.170            # sole pivot ahead of the ankle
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


# Spear, in the right fist: grip point and direction (forward and up).
GRIP = Vector((0.310, 0.200, 0.480))
SPEAR_DIR = Vector((0.0, 0.40, 0.92)).normalized()
SPEAR_BACK, SPEAR_LEN = 0.28, 0.56   # butt behind the grip, blade base ahead of it
BLADE_LEN = 0.22

# Shield: centre, and its frame (U across to the right, V up the face, N out
# of the face). The face leans back 25 degrees so the high camera sees more of it.
SHIELD_C = Vector((-0.05, 0.400, 0.51))
SHIELD_TILT_DEG = 25
SHIELD_TILT = radians(SHIELD_TILT_DEG)
SU = Vector((1, 0, 0))
SV = Vector((0, -sin(SHIELD_TILT), cos(SHIELD_TILT)))
SN = Vector((0, cos(SHIELD_TILT), sin(SHIELD_TILT)))
SHIELD_T = 0.025       # half thickness
# Right half of the heater outline (u across, v up), top centre to bottom point.
SHIELD_HALF = [(0.0, 0.40), (0.20, 0.40), (0.275, 0.375), (0.30, 0.31), (0.30, 0.06), (0.285, -0.09),
               (0.235, -0.22), (0.14, -0.33), (0.0, -0.40)]
SHIELD_LOOP = SHIELD_HALF + [(-a, v) for a, v in reversed(SHIELD_HALF[1:-1])]
BORDER = 0.74          # the scarlet field is the outline scaled by this


def rest_points():
    heads, tails, parents = {}, {}, {}

    def bone(name, head, tail, parent):
        heads[name], tails[name], parents[name] = Vector(head), Vector(tail), parent

    bone("root", (0, 0, 0), (0, 0.15, 0), None)
    bone("hips", (0, -0.02, 0.50), (0, -0.02, 0.60), "root")
    bone("spine", (0, -0.02, 0.60), (0, 0.0, 0.74), "hips")
    bone("chest", (0, 0.0, 0.74), (0, 0.03, 0.86), "spine")
    bone("head", (0, 0.04, 0.86), (0, 0.06, 1.10), "chest")
    arms = {"R": ((0.270, 0.010, 0.800), (0.330, 0.020, 0.600), (0.310, 0.170, 0.500), (0.310, 0.230, 0.475)),
            "L": ((-0.270, 0.010, 0.800), (-0.330, 0.050, 0.620), (-0.190, 0.210, 0.580), (-0.150, 0.250, 0.580))}
    for side in ("L", "R"):
        s = side_x(side)
        sh, el, wr, hd = (Vector(p) for p in arms[side])
        bone("upper_arm." + side, sh, el, "chest")
        bone("forearm." + side, el, wr, "upper_arm." + side)
        bone("hand." + side, wr, hd, "forearm." + side)
        hip = Vector((s * FOOT_X, HIP.y, HIP.z))
        ankle = Vector((s * FOOT_X, ANKLE_Y, ANKLE_H))
        knee = ik_knee(hip, ankle)
        bone("thigh." + side, hip, knee, "hips")
        bone("shin." + side, knee, ankle, "thigh." + side)
        bone("foot." + side, ankle, (s * FOOT_X, ANKLE_Y + 0.16, 0.03), "shin." + side)
    bone("spear", GRIP, GRIP + SPEAR_DIR * 0.5, "hand.R")
    bone("shield", SHIELD_C, SHIELD_C + SV * 0.3, "root")
    return heads, tails, parents


HEAD, TAIL, PARENT = rest_points()
IK_STRETCH[0] = 0.0
ORDER = list(HEAD.keys())
SHIELD_FOLLOWS = "forearm.L"   # the shield is keyed to follow this bone rigidly
FREE = ("hips", "shield")      # children of the root keyed with a location


def _depth(b):
    if b == "shield":
        return 99              # solved after the arm it follows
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

    def face(self, idx, normal):
        """Add a polygon, wound so its normal points along `normal`."""
        a, b, c = (Vector(self.v[i]) for i in idx[:3])
        if (b - a).cross(c - a).dot(normal) < 0:
            idx = list(reversed(idx))
        self.f.append(tuple(idx))

    def tube(self, part, pts, radii, cols, wts, sides=8, hint=X, caps=(True, True), fixed_t=None):
        """Sweep ellipses (ru along hint, rv across) along pts. Repeat a point
        for a hard colour edge. cols may be a function (ring index, angle) -> colour."""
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
                col = cols(i, a) if callable(cols) else cols[i]
                ring.append(self.vert(p + u * (ru * cos(a)) + v * (rv * sin(a)), col, wts[i], part))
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


# Trunk cross-sections, bottom to top: centre, (half width, half depth), weights.
# A stocky quilted coat whose skirt flares over the hips.
TRUNK = [
    ((0, -0.020, 0.340), (0.215, 0.185), {"hips": 1}),
    ((0, -0.020, 0.360), (0.225, 0.195), {"hips": 1}),
    ((0, -0.020, 0.470), (0.225, 0.185), {"hips": 1}),
    ((0, -0.010, 0.590), (0.240, 0.195), {"hips": 0.5, "spine": 0.5}),
    ((0, 0.000, 0.700), (0.255, 0.200), {"spine": 0.6, "chest": 0.4}),
    ((0, 0.005, 0.800), (0.250, 0.185), {"chest": 1}),
    ((0, 0.010, 0.870), (0.190, 0.150), {"chest": 1}),
    ((0, 0.020, 0.910), (0.090, 0.080), {"chest": 1}),
]


def trunk_at(z):
    for a, b in zip(TRUNK, TRUNK[1:]):
        if a[0][2] <= z <= b[0][2]:
            t = (z - a[0][2]) / (b[0][2] - a[0][2])
            return (lerp(Vector(a[0]), Vector(b[0]), t), lerp(a[1][0], b[1][0], t), lerp(a[1][1], b[1][1], t),
                    a[2] if t < 0.5 else b[2])
    raise ValueError(z)


def shield_pt(a, v, w):
    return SHIELD_C + SU * a + SV * v + SN * w


def build_shield(b):
    """The shield as flat panels with hard colour edges: cream border ring,
    scarlet field, raised cream chevron, iron boss, cream rim, dark board back."""
    sw = {"shield": 1}
    T = SHIELD_T
    n = len(SHIELD_LOOP)
    outer = [shield_pt(a, v, T) for a, v in SHIELD_LOOP]
    inner = [shield_pt(a * BORDER, v * BORDER, T) for a, v in SHIELD_LOOP]
    # Border ring.
    ro = [b.vert(p, "cream", sw, "sh_border") for p in outer]
    ri = [b.vert(p, "cream", sw, "sh_border") for p in inner]
    for j in range(n):
        k = (j + 1) % n
        b.face([ro[j], ro[k], ri[k], ri[j]], SN)
    # Scarlet field.
    fi = [b.vert(p, "scarlet", sw, "sh_field") for p in inner]
    c = b.vert(shield_pt(0, 0, T), "scarlet", sw, "sh_field")
    for j in range(n):
        b.face([c, fi[j], fi[(j + 1) % n]], SN)
    # Chevron: two cream bars meeting at the top, standing just off the field.
    apex, width = (0.0, 0.200), 0.080
    for end in ((-0.195, -0.010), (0.195, -0.010)):
        p0, p1 = Vector(apex + (0,)), Vector(end + (0,))
        d = (p1 - p0).normalized()
        perp = Vector((-d.y, d.x, 0)) * (width / 2)
        quad = [p0 + perp - d * 0.03, p1 + perp, p1 - perp, p0 - perp - d * 0.03]
        idx = [b.vert(shield_pt(q.x, q.y, T + 0.006), "cream", sw, "sh_chevron") for q in quad]
        b.face(idx, SN)
    # Iron boss.
    rot = Matrix((SU, SV, SN)).transposed()
    b.ball("sh_boss", shield_pt(0, -0.125, T), (0.080, 0.080, 0.050), "boss", sw, seg=8, rings=4, rot=rot)
    # Rim around the edge and the board behind.
    fr = [b.vert(p, "cream_dk", sw, "sh_rim") for p in outer]
    bk = [b.vert(shield_pt(a, v, -T), "cream_dk", sw, "sh_rim") for a, v in SHIELD_LOOP]
    for j in range(n):
        k = (j + 1) % n
        mid = (outer[j] + outer[k]) / 2 - SHIELD_C
        mid -= SN * mid.dot(SN)
        b.face([fr[j], fr[k], bk[k], bk[j]], mid)
    bb = [b.vert(shield_pt(a, v, -T), "board", sw, "sh_back") for a, v in SHIELD_LOOP]
    c = b.vert(shield_pt(0, 0, -T), "board", sw, "sh_back")
    for j in range(n):
        b.face([c, bb[j], bb[(j + 1) % n]], -SN)


def build_geometry():
    b = Builder()

    # Trunk: quilted coat, vertical quilting lines, a dark hem.
    def trunk_col(i, a):
        if i <= 1:
            return "trim"
        return "quilt" if int(round(a / (2 * pi / 14))) % 2 else "armour"

    b.tube("trunk", [r[0] for r in TRUNK], [r[1] for r in TRUNK], trunk_col, [r[2] for r in TRUNK], sides=14)
    # Belt with a brass buckle.
    b.tube("belt", [(0, -0.015, 0.505), (0, -0.015, 0.555)], [(0.245, 0.200), (0.248, 0.202)], "belt", {"hips": 1},
           sides=14, caps=(False, False))
    b.ball("buckle", (0, 0.190, 0.530), (0.050, 0.020, 0.040), "brass", {"hips": 1}, seg=6, rings=3)
    # Scarlet scarf round the neck, its end trailing down the back.
    cw = {"chest": 1}
    b.tube("scarf", [(0, 0.015, 0.865), (0, 0.015, 0.915)], [(0.170, 0.140), (0.135, 0.115)], "scarlet", cw,
           sides=10, caps=(False, False))
    b.tube("scarf_end", [(0.04, -0.120, 0.880), (0.06, -0.200, 0.780), (0.08, -0.215, 0.660)],
           [(0.075, 0.020), (0.070, 0.020), (0.060, 0.018)], "scarlet", cw, sides=4, hint=X)

    # Head: green, mostly under the helmet.
    hw = {"head": 1}
    b.ball("head", (0, 0.070, 0.950), (0.150, 0.145, 0.130), "skin", hw, seg=10, rings=6)
    b.ball("nose", (0, 0.225, 0.905), (0.050, 0.065, 0.045), "skin", hw, seg=6, rings=4)
    for s in (-1, 1):
        b.ball("eye", (s * 0.065, 0.195, 0.955), (0.034, 0.020, 0.026), "eye", hw, seg=6, rings=4)
        b.ball("pupil", (s * 0.065, 0.212, 0.953), (0.012, 0.006, 0.016), "ink", hw, seg=4, rings=3)
        # Pointed ears sticking out under the brim (the Goblin's family mark).
        b.tube("ear", [(s * 0.120, 0.060, 0.915), (s * 0.250, 0.030, 0.930), (s * 0.385, -0.010, 0.960)],
               [(0.060, 0.022), (0.042, 0.018), (0.004, 0.004)], ["skin", "skin", "skin_dk"], hw, sides=5,
               hint=Z, caps=(False, True))
    # Kettle helmet: dark iron dome, wide brass brim, brass spike.
    b.ball("helmet", (0, 0.060, 1.000), (0.178, 0.182, 0.150), "iron", hw, seg=12, rings=6)
    b.tube("brim", [(0, 0.060, 0.950), (0, 0.060, 0.972), (0, 0.060, 1.030)],
           [(0.235, 0.235), (0.235, 0.235), (0.172, 0.176)], "brass", hw, sides=14, fixed_t=Z)
    b.tube("spike", [(0, 0.060, 1.130), (0, 0.055, 1.200), (0, 0.050, 1.290)], [0.042, 0.026, 0.004], "brass",
           hw, sides=6, hint=X, caps=(False, False))

    # Arms: quilted sleeves, iron pauldrons, big green fists.
    for side in ("L", "R"):
        s = side_x(side)
        ua, fa, hn = "upper_arm." + side, "forearm." + side, "hand." + side
        sh, el, wr, hd = HEAD[ua], HEAD[fa], HEAD[hn], TAIL[hn]
        b.ball("pauldron", sh + Vector((s * 0.010, 0, 0.035)), (0.120, 0.125, 0.085), "iron", {"chest": 0.3, ua: 0.7},
               seg=8, rings=4)
        b.ball("stud", sh + Vector((s * 0.080, 0.0, 0.100)), 0.026, "brass", {"chest": 0.3, ua: 0.7}, seg=4, rings=3)
        pts = [sh, lerp(sh, el, 0.5), el, lerp(el, wr, 0.5), lerp(el, wr, 0.85), wr]
        rad = [0.085, 0.080, 0.075, 0.072, 0.075, 0.065]
        wts = [{ua: 1}, {ua: 1}, {ua: 0.5, fa: 0.5}, {fa: 1}, {fa: 1}, {fa: 0.6, hn: 0.4}]
        cols = ["armour", "armour", "armour", "armour", "trim", "trim"]
        b.tube("arm", pts, rad, cols, wts, sides=7, hint=X, caps=(False, False))
        b.ball("fist", lerp(wr, hd, 0.5), (0.080, 0.085, 0.078), "skin", {hn: 1}, seg=8, rings=5)

    # Legs: short dark trousers, big boots with a red cuff.
    for side in ("L", "R"):
        s = side_x(side)
        th, shn, ft = "thigh." + side, "shin." + side, "foot." + side
        hip, knee, ankle = HEAD[th], HEAD[shn], HEAD[ft]
        pts = [hip + Vector((0, 0, 0.05)), hip, lerp(hip, knee, 0.5), knee, lerp(knee, ankle, 0.35),
               lerp(knee, ankle, 0.35), ankle + Vector((0, 0, -0.01))]
        rad = [0.100, 0.105, 0.095, 0.082, 0.090, 0.090, 0.078]
        wts = [{"hips": 0.5, th: 0.5}, {th: 1}, {th: 1}, {th: 0.5, shn: 0.5}, {shn: 1}, {shn: 1}, {shn: 0.6, ft: 0.4}]
        b.tube("leg", pts, rad, ["trousers", "trousers", "trousers", "trousers", "cuff", "boot", "boot"], wts,
               sides=7, hint=X, caps=(False, False))
        rows = [(-0.075, 0.040, 0.055, 0.040), (-0.055, 0.060, 0.078, 0.060), (0.020, 0.062, 0.088, 0.062),
                (0.110, 0.046, 0.088, 0.046), (0.160, 0.036, 0.072, 0.036), (0.185, 0.030, 0.040, 0.022)]
        b.tube("foot_" + side, [(s * FOOT_X, ANKLE_Y + y, cz) for y, cz, _, _ in rows],
               [(rx, rz) for _, _, rx, rz in rows], "boot", {ft: 1}, sides=8, hint=X, fixed_t=Y)

    # Spear: a short thick shaft, scarlet tassel, broad pale steel blade.
    pw = {"spear": 1}
    d = SPEAR_DIR
    side_v = X

    def sp(t):
        return GRIP + d * t

    b.tube("spear", [sp(-SPEAR_BACK), sp(-SPEAR_BACK + 0.04), sp(-SPEAR_BACK + 0.04), sp(SPEAR_LEN)],
           [0.040, 0.040, 0.034, 0.032], ["brass", "brass", "wood", "wood"], pw, sides=6, hint=side_v)
    b.ball("tassel", sp(SPEAR_LEN - 0.03), (0.055, 0.055, 0.045), "scarlet", pw, seg=6, rings=3)
    b.tube("blade", [sp(SPEAR_LEN - 0.01), sp(SPEAR_LEN + 0.07), sp(SPEAR_LEN + BLADE_LEN)],
           [(0.050, 0.020), (0.070, 0.022), (0.004, 0.004)], "steel", pw, sides=4, hint=side_v)

    build_shield(b)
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
    arm = bpy.data.armatures.new("ShieldbearerRig")
    rig = bpy.data.objects.new("ShieldbearerRig", arm)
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
    mesh = bpy.data.meshes.new("Shieldbearer")
    mesh.from_pydata(b.v, [], b.f)
    mesh.update()
    for poly in mesh.polygons:
        poly.use_smooth = True
    attr = mesh.color_attributes.new("Col", "FLOAT_COLOR", "POINT")
    attr.data.foreach_set("color", [x for c in b.c for x in c])
    mesh.color_attributes.active_color = attr
    mesh.color_attributes.render_color_index = 0

    mat = bpy.data.materials.new("ShieldbearerMat")
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    bsdf = nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = 0.8
    bsdf.inputs["Metallic"].default_value = 0.0
    col = nodes.new("ShaderNodeVertexColor")
    col.layer_name = "Col"
    mat.node_tree.links.new(col.outputs["Color"], bsdf.inputs["Base Color"])
    mesh.materials.append(mat)

    obj = bpy.data.objects.new("Shieldbearer", mesh)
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


def ankle_target(side, spec):
    """spec = (sole y, lift, pitch degrees (+ toe up), sole pivot offset[, x offset])."""
    y, lift, pitch, c = spec[:4]
    x = side_x(side) * FOOT_X + (spec[4] if len(spec) > 4 else 0.0)
    p = radians(pitch)
    return Vector((x, y + c - c * cos(p) - ANKLE_H * sin(p), lift - c * sin(p) + ANKLE_H * cos(p)))


class Solved:
    def __init__(self, quats, locs):
        self.q, self.loc = quats, locs

    def blend(self, other, t):
        return Solved({b: self.q[b].slerp(other.q[b], t) for b in self.q},
                      {b: self.loc[b].lerp(other.loc[b], t) for b in self.loc})


def solve(P, rest_q):
    """Pose parameters -> pose-bone basis quaternions and root-child offsets.

    Each bone takes Euler degrees about the armature axes, relative to its
    parent ("<bone>!" instead: about the armature axes, absolute). A leg with
    a "foot.X.ik" entry is solved by IK to that sole target. The shield
    follows the left forearm (plus its own "shield" Euler), unless "shield@"
    gives it an absolute (position, Euler) of its own.
    """
    D, pos, quats = {}, {}, {}
    knee, ankle = {}, {}
    for name in ORDER:
        parent = PARENT[name]
        if parent is None:
            D[name], pos[name], quats[name] = Matrix.Identity(3), HEAD[name].copy(), Quaternion()
            continue
        if name == "shield":
            if "shield@" in P:
                where, angles = P["shield@"]
                pos[name], Dm = Vector(where), eul(angles)
            else:
                f = SHIELD_FOLLOWS
                pos[name] = pos[f] + D[f] @ (HEAD[name] - HEAD[f])
                Dm = D[f] @ eul(P.get("shield", (0, 0, 0)))
            D[name] = Dm
            quats[name] = rest_q[name].inverted() @ Dm.to_quaternion() @ rest_q[name]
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
    return Solved(quats, {b: pos[b] - HEAD[b] for b in FREE})


# ---------------------------------------------------------------- clips


def smooth(t):
    t = min(max(t, 0.0), 1.0)
    return t * t * (3 - 2 * t)


DUTY = 0.5


def walk_foot(ph):
    """Sole target for a foot whose stance starts at phase 0 and lasts half a
    cycle: a low, braced shuffle with the feet kept close to the ground."""
    ph %= 1.0
    half = STRIDE * DUTY / 2
    if ph < DUTY:
        u = ph / DUTY
        y = FOOT_Y0 + half - STRIDE * ph                 # constant backward speed
        if u < 0.10:
            return (y, 0.0, 6 * (1 - u / 0.10), -HEEL)
        if u > 0.75:
            return (y, 0.0, -22 * smooth((u - 0.75) / 0.25), TOE)
        return (y, 0.0, 0.0, 0.0)
    u = (ph - DUTY) / (1 - DUTY)
    m = -STRIDE * (1 - DUTY)
    h00, h10 = 2 * u ** 3 - 3 * u ** 2 + 1, u ** 3 - 2 * u ** 2 + u
    h01, h11 = -2 * u ** 3 + 3 * u ** 2, u ** 3 - u ** 2
    y = FOOT_Y0 + h00 * -half + h10 * m + h01 * half + h11 * m
    lift = 0.10 * sin(pi * u ** 0.8)
    w = smooth(u)
    return (y, lift, lerp(-22, 6, w), lerp(TOE, -HEEL, w))


def walk_pose(ph):
    c1 = cos(2 * pi * ph)

    def c1l(lag):
        return cos(2 * pi * (ph - lag))

    def s1l(lag):
        return sin(2 * pi * (ph - lag))

    def c2(lag):
        return cos(4 * pi * (ph - lag))

    # Left foot plants at 0, right at 0.5. The body sways over the planted
    # foot and dips just after each footfall; the shield stays steady (the
    # chest turns back against the hips) and the spear arm swings.
    sway = -s1l(-0.20)
    P = {
        "hips_t": (0.030 * sway, 0.0, -0.016 - 0.018 * c2(0.08)),
        "hips": (-3, -3 * sway, -6 * c1),
        "spine": (-3 - 1.5 * c2(0.12), -2 * sway, 3 * c1),
        "chest": (-3 - 2 * c2(0.16), -2 * sway, 3 * c1),
        "head": (5 + 2 * c2(0.20), 3 * sway, -1 * c1),
        "upper_arm.L": (1.5 * c2(0.20), 0, 0),
        "shield": (1.5 * c2(0.26), 0, 0),
        "upper_arm.R": (6 + 18 * c1l(0.06), -2, 0),
        "forearm.R": (6 + 12 * c1l(0.14), 0, 0),
        "hand.R": (2 + 6 * c1l(0.22), 0, 0),
        "spear!": (-5 * c1l(0.20), 0, 0),
        "foot.L.ik": walk_foot(ph),
        "foot.R.ik": walk_foot(ph + 0.5),
    }
    return P


def add_pose(P, delta, w):
    out = dict(P)
    for key, value in delta.items():
        base = out.get(key, (0,) * len(value))
        out[key] = tuple(a + w * d for a, d in zip(base, value))
    return out


# Hit: the blow glances off the shield, which jolts back and turns its left
# edge away; the body rocks back on its planted feet.
HIT_DELTA = {
    "hips_t": (0.0, -0.035, -0.012),
    "hips": (4, 0, 3),
    "spine": (4, 0, 2),
    "chest": (6, 2, 4),
    "head": (10, 4, 8),
    "upper_arm.L": (-10, 0, -6),
    "forearm.L": (-4, 0, -8),
    "shield": (-4, 0, 16),
    "upper_arm.R": (-8, -16, 0),
    "forearm.R": (18, 0, 0),
    "spear!": (12, 0, 0),
}
HIT_CURVE = [0.0, 0.75, 1.0, 0.82, 0.50, 0.18, -0.10, -0.08, -0.03, 0.0]


def fall_keys():
    base = walk_pose(0.0)
    lf, rf = base["foot.L.ik"], base["foot.R.ik"]
    rest_shield = (tuple(SHIELD_C), (0, 0, 0))

    def free(hips_t, hips, shield, **bones):
        P = {"hips_t": hips_t, "hips": hips, "shield@": shield}
        P.update({k.replace("_L", ".L").replace("_R", ".R").replace("spear_", "spear!"): v for k, v in bones.items()})
        return P

    # Knocked back a step: the shield arm drops, the shield tips forward away.
    k1 = add_pose(base, {
        "hips_t": (0.0, -0.05, -0.05), "hips": (6, 0, 4), "spine": (4, 0, 0), "chest": (6, 0, 4),
        "head": (14, 0, 6), "upper_arm.R": (-10, -30, 0), "forearm.R": (20, 0, 0),
        "upper_arm.L": (24, 30, 0), "forearm.L": (10, 0, 0),
    }, 1.0)
    k1["foot.L.ik"] = (lf[0] - 0.05, 0.06, 8, 0.0)
    k1["foot.R.ik"] = (rf[0], 0.0, 0, 0.0)
    k1["shield@"] = ((-0.10, 0.52, 0.38), (40 - SHIELD_TILT_DEG, 0, 8))
    # Knees buckle, he tips forward; the shield lands flat, face up.
    flat = ((-0.16, 0.66, SHIELD_T), (90 - SHIELD_TILT_DEG, 0, 10))
    k2 = free((0.0, 0.04, -0.14), (-34, 0, 4), flat,
              spine=(-6, 0, 0), chest=(-6, 0, 0), head=(18, 0, 0),
              upper_arm_R=(30, -36, 0), upper_arm_L=(40, 30, 0), forearm_R=(10, 0, 0), forearm_L=(10, 0, 0),
              spear_=(-30, 0, -40),
              thigh_L=(50, 0, 0), shin_L=(-90, 0, 0), foot_L=(-30, 0, 0),
              thigh_R=(46, 0, 0), shin_R=(-86, 0, 0), foot_R=(-30, 0, 0))
    # Face down over the shield, arms at his sides.
    k3 = free((0.0, 0.12, -0.30), (-84, 0, 6), flat,
              spine=(-4, 0, 0), chest=(-2, 0, 0), head=(40, 0, -30),
              upper_arm_R=(-4, -30, 0), upper_arm_L=(0, 34, 0), forearm_R=(20, 0, 0), forearm_L=(24, 0, 0),
              spear_=(-62, 0, -58),
              thigh_L=(8, -6, 0), shin_L=(-24, 0, 0), foot_L=(-50, 0, 0),
              thigh_R=(6, 6, 0), shin_R=(-30, 0, 0), foot_R=(-50, 0, 0))
    k4 = free((0.0, 0.12, -0.31), (-88, 0, 8), flat,
              spine=(-4, 0, 0), chest=(-2, 0, 0), head=(44, 0, -34),
              upper_arm_R=(-8, -34, 0), upper_arm_L=(-4, 38, 0), forearm_R=(14, 0, 0), forearm_L=(18, 0, 0),
              spear_=(-65, 0, -60),
              thigh_L=(6, -8, 0), shin_L=(-16, 0, 0), foot_L=(-46, 0, 0),
              thigh_R=(4, 8, 0), shin_R=(-20, 0, 0), foot_R=(-46, 0, 0))
    _ = rest_shield
    return [(0, base), (7, k1), (14, k2), (20, k3), (27, k4)]


FALL_SHIELD_DOWN = 14  # shield flat on the ground
FALL_IMPACT = 20       # body hits the ground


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
        for name in FREE:
            self.rig.pose.bones[name].location = self.rest_q[name].inverted() @ S.loc[name]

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
            if name == "root" or name in FREE:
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
                shift = ground(f, co)
                if shift:
                    S.loc["hips"].z += shift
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
    is_shield = np.array([p.startswith("sh_") for p in builder.part])

    # Walk
    IK_STRETCH[0] = 0.0
    coords = anim.bake("Walk", WALK_FRAMES, lambda f: anim.solve(walk_pose((f % WALK_FRAMES) / WALK_FRAMES)))
    step = STRIDE / WALK_FRAMES
    worst = 0.0
    planted = 0
    for side in ("L", "R"):
        sole = (part == "foot_" + side) & (rest[:, 2] < 0.012)
        for f0 in range(WALK_FRAMES):
            a, b = coords[f0], coords[f0 + 1]
            on = sole & (a[:, 2] < 0.004) & (b[:, 2] < 0.004)
            if on.any():
                planted += 1
                worst = max(worst, float(np.abs((a[on, 1] - b[on, 1]) - step).max()))
    lowf = [float(c[:, 2].min()) for c in coords]
    fl = int(np.argmin(lowf))
    anim.report["Walk"]["lowest"] = (fl, str(part[int(np.argmin(coords[fl][:, 2]))]), round(lowf[fl], 4))
    anim.report["Walk"].update(slide=worst, planted_frames=planted, ik_reach=IK_STRETCH[0],
                               loop_error=float(np.abs(coords[0] - coords[-1]).max()))

    # Hit: layered on the first Walk frame, feet stay planted by IK.
    base = walk_pose(0.0)
    coords = anim.bake("Hit", HIT_FRAMES, lambda f: anim.solve(add_pose(base, HIT_DELTA, HIT_CURVE[f])))
    anim.report["Hit"]["return_error"] = float(np.abs(coords[-1] - coords[0]).max())

    # Fall
    keys = [(f, anim.solve(P)) for f, P in fall_keys()]

    def fall_at(f):
        for i, ((fa, sa), (fb, sb)) in enumerate(zip(keys, keys[1:])):
            if fa <= f <= fb:
                u = (f - fa) / (fb - fa)
                if i == 0:
                    u = 1 - (1 - u) ** 2
                elif i in (1, 2):
                    u = u * u                       # gravity: the drops accelerate
                else:
                    u = smooth(u)
                return sa.blend(sb, u)
        raise ValueError(f)

    def fall_ground(f, co):
        """Hips shift that keeps the body above the ground, and above the
        shield where it lies under him (the shield itself is keyed)."""
        if f == 0:
            return 0.0
        body = co[~is_shield]
        sh = co[is_shield]
        floor = np.zeros(len(body), dtype=np.float32)
        if f >= FALL_SHIELD_DOWN:
            x0, y0 = sh[:, 0].min(), sh[:, 1].min()
            x1, y1 = sh[:, 0].max(), sh[:, 1].max()
            over = (body[:, 0] > x0) & (body[:, 0] < x1) & (body[:, 1] > y0) & (body[:, 1] < y1)
            floor[over] = float(sh[:, 2].max())
        low = float((body[:, 2] - floor).min())
        if f < FALL_IMPACT:
            return -low if low < 0 else 0.0
        bounce = 0.03 * sin(pi * (f - FALL_IMPACT) / 4) if f < FALL_IMPACT + 4 else 0.0
        return -low + bounce

    coords = anim.bake("Fall", FALL_FRAMES, fall_at, fall_ground)
    last = coords[-1]
    lows = {name: round(float(last[part == name, 2].min()), 3) for name in sorted(set(builder.part))}
    anim.report["Fall"]["final_part_low"] = dict(sorted(lows.items(), key=lambda kv: kv[1])[:8])
    anim.report["Fall"]["final_bounds"] = [[round(float(v), 3) for v in last.min(axis=0)],
                                           [round(float(v), 3) for v in last.max(axis=0)]]
    anim.report["Fall"]["min_over_clip"] = round(min(float(c[:, 2].min()) for c in coords), 4)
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
    inward = [n for n, x in vol.items() if x <= 0 and not n.startswith("sh_") and n not in ("belt",)]
    trunk = v[part == "trunk"]
    sh = v[np.array([p.startswith("sh_") for p in builder.part])]
    return {"triangles": tris, "vertices": len(v), "joints": len(ORDER),
            "top": round(float(v[:, 2].max()), 4), "helmet_top": round(float(v[part == "helmet", 2].max()), 4),
            "body_centre_z": round(float((trunk[:, 2].min() + trunk[:, 2].max()) / 2), 4),
            "shield_size": [round(float(sh[:, 0].max() - sh[:, 0].min()), 3),
                            round(float(sh[:, 2].max() - sh[:, 2].min()), 3)],
            "min_z": round(float(v[:, 2].min()), 4),
            "y_range": [round(float(v[:, 1].min()), 4), round(float(v[:, 1].max()), 4)],
            "x_range": [round(float(v[:, 0].min()), 4), round(float(v[:, 0].max()), 4)],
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
    """azimuth 0 = in front of the Shieldbearer (+Y), positive toward +X."""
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
    target = (0, 0.1, 0.60)

    def sheet(name, clip, frames, az, el, scale, tgt=target, cols=4):
        scene.render.resolution_x = scene.render.resolution_y = 360
        tiles = []
        for f in frames:
            anim.show(clip, f)
            aim(cam, tgt, az, el, scale)
            tiles.append(os.path.join(folder, "_%s_%02d.png" % (name, f)))
            render(tiles[-1])
        contact_sheet(tiles, os.path.join(folder, name + ".png"), cols)

    walk = list(range(0, WALK_FRAMES, 4))[:8]
    sheet("walk_game", "Walk", walk, 40, 55, 1.9)
    sheet("walk_side", "Walk", walk, 90, 2, 1.8)
    sheet("walk_back", "Walk", walk[:4], 215, 50, 1.9)
    sheet("walk_front", "Walk", walk[:4], 0, 4, 1.8)
    sheet("walk_top", "Walk", walk[:4], 0, 89, 1.9)
    sheet("hit_game", "Hit", (0, 2, 4, 9), 40, 55, 1.9)
    sheet("hit_side", "Hit", (0, 2, 4, 9), 90, 2, 1.8)
    fall = (0, 7, 11, 14, 20, 27)
    sheet("fall_game", "Fall", fall, 40, 55, 2.3, (0, 0.4, 0.4), cols=3)
    sheet("fall_side", "Fall", fall, 90, 2, 2.3, (0, 0.4, 0.4), cols=3)
    sheet("fall_back", "Fall", fall, 215, 50, 2.3, (0, 0.4, 0.4), cols=3)
    scene.render.resolution_x = scene.render.resolution_y = 700
    anim.show("Walk", 0)
    aim(cam, target, 40, 55, 1.7)
    render(os.path.join(folder, "walk_game_f00_large.png"))
    aim(cam, target, 215, 50, 1.7)
    render(os.path.join(folder, "walk_backabove_f00.png"))
    aim(cam, (0, 0.2, 0.9), 25, 10, 0.8)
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
    print("M63 shieldbearer mesh:", mesh_report(builder, obj))
    anim = Animator(rig, obj)
    build_clips(anim, builder)
    for name, rep in anim.report.items():
        rep = dict(rep)
        zs = rep.pop("zmin")
        print("M63 shieldbearer clip %s: zmin range %.4f .. %.4f last %.4f %s" % (name, min(zs), max(zs), zs[-1], rep))
    print("M63 shieldbearer STRIDE per Walk cycle: %.4f units (%.5f per frame)" % (STRIDE, STRIDE / WALK_FRAMES))
    if do_export:
        export_glb(out)
        print("M63 shieldbearer wrote %s (%d bytes)" % (out, os.path.getsize(out)))
    if preview:
        previews(anim, preview)
        print("M63 shieldbearer previews in", preview)


if __name__ == "__main__":
    main()
