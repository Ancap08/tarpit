"""M63: rigged, animated Grumblefoot (enemy type "boss"), built by script, exported as .glb.

Run headless from the repo root:

    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup \
        -P scripts/art/m63_grumblefoot.py -- [--out PATH] [--preview DIR] [--no-export]

Default output: assets/art-3d/grumblefoot.glb

Assessor Grumblefoot is the boss who closes wave 10: slow (25 against the
Goblin's 60), 4000 health, five lives if he gets through. He follows the
Goblin's contract (m60_goblin.py) and the Troll's build (m63_troll.py, whose
mesh, export and preview helpers this script imports), in the bold figure
style of the Longbow archer: big, few masses, a dark body with light,
saturated accents.

Identity, from the game's 2D art (scripts/art/slice_enemies.py rank 1, the
painted sheet assets/art-painted/grumblefoot-2x.png): the King's tax
assessor. A deep plum frock coat over a top-heavy barrel body with buff
lapels and gold buttons, vermilion-orange skin, a white powdered wig parted
in the middle with rolled curls, two curved horns (brown root, ochre tip), a
jutting underbite with two cream tusks, plum shoulder pads with gold rivets,
and a big ledger (dark cover, ivory pages, gold clasp) carried flat on his
right fist. As his name says, enormous bare feet (0.6 long) with dark soles
and pale horn toenails, lifted high and slammed down.

Contract (Blender space): Z up, faces and walks toward +Y, feet on Z=0,
centred on the origin, in the Goblin's units (the Goblin is 1.0 tall):
2.3 tall to the horn tips, about 1.55 wide across the shoulders and arms.
Exported Y up (faces -Z). One armature "GrumblefootRig", one skinned mesh
"Grumblefoot", one material "GrumblefootMat" coloured by the vertex colour
attribute "Col" (COLOR_0). 19 joints.
Clips at 30 fps, one key per frame: "Walk" 1.6 s loop in place (a stomp:
each foot lifted high and slammed flat, the body dropping and rocking over
the planted foot), "Hit" 0.3 s (a small flinch), "Fall" 1.8 s (staggers
back, sways forward, buckles and crashes onto his back full length; the last
frame lies on the ground and can be held).

STRIDE: the body must travel 0.70 Blender units per Walk cycle for planted
feet not to slide (a planted foot moves backward at STRIDE / 48 units per
frame). At 25/60 of the Goblin's speed (0.44 units per second) one cycle
plays in 1.6 s.

Side naming: Grumblefoot faces +Y, so his right is +X (".R") and left is -X (".L").
"""

import os
import sys
from math import cos, exp, pi, radians, sin, sqrt

import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import m63_troll as troll  # noqa: E402  (shared mesh, export and preview helpers)

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DEFAULT_OUT = os.path.join(ROOT_DIR, "assets", "art-3d", "grumblefoot.glb")
NAME = "Grumblefoot"

FPS = 30
STRIDE = 0.70          # Blender units travelled per Walk cycle
WALK_FRAMES = 48       # 1.6 s
HIT_FRAMES = 9         # 0.3 s
FALL_FRAMES = 54       # 1.8 s

X = Vector((1, 0, 0))
Y = Vector((0, 1, 0))
Z = Vector((0, 0, 1))

srgb_hex, lerp, smooth = troll.srgb_hex, troll.lerp, troll.smooth

# Palette. The ground is mid-green grass and a light tan road, lit warm by day
# and dim blue by night. The coat is a deep plum, darker than both grounds and
# clear of their hues; the skin a strong vermilion orange (the 2D art's
# orange, pushed redder so it stays off the tan road); the accents light and
# saturated: white wig, ochre horn tips, buff lapels, gold buttons and studs,
# cream tusks and toenails, ivory ledger pages. The soles are near black so
# the huge feet keep a hard edge on the road.
PAL = {
    "coat": srgb_hex("#6C1A3E"),
    "coat_dk": srgb_hex("#46102A"),
    "sleeve": srgb_hex("#7E2449"),
    "lapel": srgb_hex("#F4D69C"),
    "skin": srgb_hex("#E4602A"),
    "skin_dk": srgb_hex("#A83A1A"),
    "lip": srgb_hex("#F58C4C"),
    "sole": srgb_hex("#2E120E"),
    "nail": srgb_hex("#FFF1CF"),
    "tusk": srgb_hex("#FFF0CE"),
    "wig": srgb_hex("#FFF7E8"),
    "wig_sh": srgb_hex("#E6D9C4"),
    "horn": srgb_hex("#8C5230"),
    "horn_tip": srgb_hex("#F6CE88"),
    "gold": srgb_hex("#FFC93C"),
    "belt": srgb_hex("#3A2016"),
    "eye": srgb_hex("#FFE14A"),
    "ink": srgb_hex("#14100E"),
    "brow": srgb_hex("#5A1830"),
    "book": srgb_hex("#4E2236"),
    "page": srgb_hex("#FFE4AA"),
    "label": srgb_hex("#FFF3D2"),
}

# ---------------------------------------------------------------- skeleton

L1 = 0.35              # thigh length
L2 = 0.33              # shin length
HIP_X = 0.25
FOOT_X = 0.33
ANKLE_H = 0.15
HIP = Vector((0, -0.04, 0.80))       # hip joint (x added per side)
ANKLE_Y = 0.00
TOE = 0.44             # sole pivot ahead of the ankle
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


# Ledger, carried flat on the right fist: centre, size (x across, y along, z thick).
BOOK_C = Vector((0.55, 0.50, 1.18))
BOOK_SIZE = Vector((0.40, 0.52, 0.15))
BOOK_TILT = Matrix.Rotation(radians(-12), 3, "Y") @ Matrix.Rotation(radians(8), 3, "X")


def rest_points():
    heads, tails, parents = {}, {}, {}

    def bone(name, head, tail, parent):
        heads[name], tails[name], parents[name] = Vector(head), Vector(tail), parent

    bone("root", (0, 0, 0), (0, 0.15, 0), None)
    bone("hips", (0, -0.04, 0.82), (0, -0.04, 0.96), "root")
    bone("spine", (0, -0.04, 0.96), (0, 0.0, 1.30), "hips")
    bone("chest", (0, 0.0, 1.30), (0, 0.08, 1.74), "spine")
    bone("head", (0, 0.16, 1.78), (0, 0.42, 1.92), "chest")
    bone("jaw", (0, 0.24, 1.78), (0, 0.56, 1.76), "head")
    for side in ("L", "R"):
        s = side_x(side)
        sh = Vector((s * 0.500, 0.020, 1.600))
        el = Vector((s * 0.590, -0.020, 1.180))
        if side == "R":       # forearm forward under the ledger
            wr = Vector((0.590, 0.330, 1.000))
            hd = Vector((0.580, 0.470, 1.010))
        else:
            wr = Vector((s * 0.610, 0.080, 0.800))
            hd = Vector((s * 0.610, 0.120, 0.630))
        bone("upper_arm." + side, sh, el, "chest")
        bone("forearm." + side, el, wr, "upper_arm." + side)
        bone("hand." + side, wr, hd, "forearm." + side)
        hip = Vector((s * HIP_X, HIP.y, HIP.z))
        ankle = Vector((s * FOOT_X, ANKLE_Y, ANKLE_H))
        knee = ik_knee(hip, ankle)
        bone("thigh." + side, hip, knee, "hips")
        bone("shin." + side, knee, ankle, "thigh." + side)
        bone("foot." + side, ankle, (s * FOOT_X, ANKLE_Y + 0.30, 0.05), "shin." + side)
    bone("ledger", (0.580, 0.470, 1.010), (0.580, 0.470, 1.300), "hand.R")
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


# Trunk cross-sections, bottom to top: centre, (half width, half depth), weights.
TRUNK = [
    ((0, -0.050, 0.620), (0.280, 0.230), {"hips": 1}),
    ((0, -0.050, 0.720), (0.400, 0.320), {"hips": 1}),
    ((0, -0.040, 0.880), (0.460, 0.380), {"hips": 0.6, "spine": 0.4}),
    ((0, -0.020, 1.060), (0.500, 0.400), {"spine": 1}),
    ((0, 0.000, 1.260), (0.560, 0.420), {"spine": 0.4, "chest": 0.6}),
    ((0, 0.000, 1.460), (0.600, 0.420), {"chest": 1}),
    ((0, 0.000, 1.650), (0.570, 0.390), {"chest": 1}),
    ((0, -0.020, 1.810), (0.430, 0.330), {"chest": 1}),
    ((0, -0.020, 1.920), (0.230, 0.190), {"chest": 1}),
    ((0, 0.000, 1.970), (0.060, 0.060), {"chest": 1}),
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


def build_geometry():
    b = Builder()

    # Coat: the top-heavy barrel, darker down the back, a dark seat below the belt.
    def trunk_col(i, a):
        z = TRUNK[i][0][2]
        if z < 0.80:
            return "coat_dk"
        if sin(a) < -0.70 and z < 1.75:
            return "coat_dk"
        return "coat"

    b.tube("trunk", [r[0] for r in TRUNK], [r[1] for r in TRUNK], trunk_col, [r[2] for r in TRUNK], sides=12)

    # Lapels: two broad buff bands from the collar down to the belt, gold buttons between.
    for s in (-1, 1):
        rows = [(1.80, 90 - s * 40), (1.62, 90 - s * 30), (1.40, 90 - s * 22), (1.18, 90 - s * 15), (0.95, 90 - s * 9)]
        pts, ws, hints = [], [], []
        for z, ang in rows:
            p, w = trunk_pt(z, ang, 1.02)
            pts.append(p)
            ws.append(w)
            c = trunk_at(z)[0]
            radial = (p - c)
            radial.z = 0
            hints.append(radial.normalized().cross(Z))
        b.tube("lapel", pts, [(0.085, 0.016), (0.090, 0.016), (0.080, 0.016), (0.065, 0.016), (0.050, 0.016)],
               "lapel", ws, sides=4, hint=hints)
    for z in (1.45, 1.25, 1.05):
        p, w = trunk_pt(z, 90, 1.03)
        b.ball("button", p, 0.042, "gold", w, seg=6, rings=4)

    # Belt with a big gold buckle, and two coat tails hanging behind.
    b.tube("belt", [(0, -0.040, 0.840), (0, -0.040, 0.920)], [(0.475, 0.390), (0.485, 0.400)], "belt",
           {"hips": 1}, sides=14, caps=(False, False))
    b.box("buckle", trunk_pt(0.88, 90, 1.03)[0], (0.17, 0.05, 0.13), "gold", {"hips": 1})
    for s in (-1, 1):
        top = Vector((s * 0.20, -0.36, 0.90))
        bot = Vector((s * 0.24, -0.42, 0.46))
        b.tube("tail", [top, lerp(top, bot, 0.5), bot], [(0.17, 0.035), (0.16, 0.035), (0.13, 0.030)],
               ["coat", "coat", "coat_dk"], {"hips": 1}, sides=4, hint=X)

    # Shoulder pads: broad plum domes with a gold rim stud row.
    for side in ("L", "R"):
        s = side_x(side)
        pad = Vector((s * 0.46, 0.00, 1.70))
        rot = Matrix.Rotation(radians(s * 22), 3, "Y")
        b.ball("pad", pad, (0.215, 0.215, 0.110), "coat_dk", {"chest": 1}, seg=8, rings=5, rot=rot)
        for k in range(3):
            a = radians(-60 + 60 * k)
            p = pad + rot @ Vector((s * 0.20 * cos(a), 0.20 * sin(a), 0.045))
            b.ball("stud", p, 0.034, "gold", {"chest": 1}, seg=5, rings=3)

    # Head: low and forward between the shoulders.
    hw = {"head": 1}
    skull = Vector((0, 0.300, 1.880))
    b.ball("head", skull, (0.215, 0.200, 0.180), "skin", hw, seg=10, rings=6)
    b.tube("brow", [(-0.170, 0.420, 1.960), (-0.070, 0.490, 1.975), (0.070, 0.490, 1.975), (0.170, 0.420, 1.960)],
           [(0.045, 0.034), (0.050, 0.038), (0.050, 0.038), (0.045, 0.034)], "brow", hw, sides=6, hint=Z)
    for s in (-1, 1):
        b.ball("eye", (s * 0.085, 0.475, 1.915), (0.036, 0.022, 0.028), "eye", hw, seg=6, rings=4)
        b.ball("pupil", (s * 0.085, 0.495, 1.912), (0.012, 0.006, 0.016), "ink", hw, seg=4, rings=3)
    b.ball("nose", (0, 0.505, 1.870), (0.065, 0.055, 0.050), "lip", hw, seg=8, rings=4)

    # Wig: two powdered lobes parted down the middle, three rolled curls a side.
    for s in (-1, 1):
        b.ball("wig", (s * 0.105, 0.250, 2.010), (0.140, 0.230, 0.115), "wig", hw, seg=8, rings=5)
        for i in range(3):
            b.ball("curl", (s * (0.225 + 0.012 * i), 0.400 - 0.105 * i, 1.920 - 0.020 * i), (0.070, 0.062, 0.072),
                   "wig" if i % 2 == 0 else "wig_sh", hw, seg=6, rings=4)
        # Horns: brown roots out of the wig, curving out and up to ochre tips.
        root = Vector((s * 0.190, 0.180, 2.020))
        bend = root + Vector((s * 0.120, -0.060, 0.090))
        tip = bend + Vector((s * 0.070, 0.020, 0.190))
        b.tube("horn", [root, lerp(root, bend, 0.5), bend, lerp(bend, tip, 0.5), tip],
               [0.070, 0.064, 0.056, 0.040, 0.006],
               ["horn", "horn", "horn", "horn_tip", "horn_tip"], hw, sides=6, hint=Y, caps=(False, True))

    # Underbite: a jutting jaw block with two upturned cream tusks.
    jw = {"jaw": 1}
    b.tube("jaw", [(0, 0.250, 1.780), (0, 0.420, 1.780), (0, 0.560, 1.790), (0, 0.630, 1.808)],
           [(0.200, 0.085), (0.235, 0.095), (0.230, 0.088), (0.185, 0.066)], "lip", jw, sides=8, hint=X)
    b.tube("mouth", [(-0.170, 0.590, 1.862), (0, 0.640, 1.872), (0.170, 0.590, 1.862)],
           [(0.022, 0.014), (0.026, 0.014), (0.022, 0.014)], "ink", jw, sides=4, hint=Z)
    for s in (-1, 1):
        root = Vector((s * 0.140, 0.610, 1.840))
        tip = root + Vector((s * 0.035, 0.035, 0.160))
        b.tube("tusk", [root - Vector((0, 0, 0.02)), lerp(root, tip, 0.45), tip], [0.045, 0.034, 0.006], "tusk", jw,
               sides=6, hint=X)

    # Arms: plum sleeves with broad buff cuffs, orange fists.
    for side in ("L", "R"):
        s = side_x(side)
        ua, fa, hn = "upper_arm." + side, "forearm." + side, "hand." + side
        sh, el, wr, hd = HEAD[ua], HEAD[fa], HEAD[hn], TAIL[hn]
        pts = [sh + Vector((0, 0, 0.04)), lerp(sh, el, 0.5), el, lerp(el, wr, 0.5), lerp(el, wr, 0.82)]
        rad = [0.150, 0.135, 0.125, 0.120, 0.120]
        wts = [{ua: 1}, {ua: 1}, {ua: 0.5, fa: 0.5}, {fa: 1}, {fa: 1}]
        b.tube("arm", pts, rad, "sleeve", wts, sides=8, hint=X, caps=(True, False))
        cuff_a, cuff_b = lerp(el, wr, 0.78), lerp(el, wr, 1.02)
        b.tube("cuff", [cuff_a, cuff_b], [0.150, 0.155], "lapel", {fa: 1}, sides=8, hint=X)
        fist = lerp(wr, hd, 0.55)
        b.ball("fist", fist, (0.125, 0.135, 0.125), "skin", {hn: 1}, seg=8, rings=5)

    # Legs: short and thick, plum breeches with a gold knee buckle, bare orange shins.
    for side in ("L", "R"):
        s = side_x(side)
        th, shn, ft = "thigh." + side, "shin." + side, "foot." + side
        hip, knee, ankle = HEAD[th], HEAD[shn], HEAD[ft]
        pts = [hip + Vector((0, 0, 0.06)), hip, lerp(hip, knee, 0.5), knee, knee, lerp(knee, ankle, 0.5),
               ankle + Vector((0, 0, -0.02))]
        rad = [0.170, 0.180, 0.165, 0.150, 0.150, 0.140, 0.130]
        cols = ["coat_dk", "coat_dk", "coat_dk", "coat_dk", "skin_dk", "skin_dk", "skin_dk"]
        wts = [{"hips": 0.5, th: 0.5}, {th: 1}, {th: 1}, {th: 0.5, shn: 0.5}, {th: 0.5, shn: 0.5}, {shn: 1},
               {shn: 0.6, ft: 0.4}]
        b.tube("leg", pts, rad, cols, wts, sides=8, hint=X, caps=(False, False))
        to_knee = (knee - hip).normalized()
        b.ball("stud", knee - to_knee * 0.04 + Vector((0, 0.15, 0)), (0.045, 0.025, 0.040), "gold", {th: 1}, seg=5,
               rings=3)

        # The enormous foot: a dark flat sole slab, a broad orange foot on it,
        # three fat toes with pale horn nails. Heel 0.15 behind the ankle, nails
        # 0.45 ahead: 0.60 long.
        fw = {ft: 1}
        x0, y0 = s * FOOT_X, ANKLE_Y
        sole = [(-0.150, 0.125), (-0.120, 0.190), (0.000, 0.220), (0.200, 0.245), (0.330, 0.245), (0.410, 0.195)]
        b.loft("sole_" + side, [((x0, y0 + dy, 0.020), (rx, 0.030), "sole", fw) for dy, rx in sole],
               X, -Z, sides=8, floor=0.0)
        top = [(-0.150, 0.075, 0.105, 0.050), (-0.125, 0.115, 0.175, 0.095), (-0.040, 0.150, 0.205, 0.125),
               (0.080, 0.140, 0.225, 0.115), (0.200, 0.115, 0.232, 0.090), (0.300, 0.095, 0.215, 0.070),
               (0.345, 0.085, 0.160, 0.055)]
        b.loft("foot_" + side, [((x0, y0 + dy, cz), (rx, rz), "skin", fw) for dy, cz, rx, rz in top],
               X, -Z, sides=8, floor=0.035)
        for k in (-1, 0, 1):
            tx = x0 + k * 0.130
            ty = y0 + 0.340 - 0.030 * abs(k)
            b.ball("toe", (tx, ty, 0.095), (0.088, 0.095, 0.072), "skin", fw, seg=6, rings=4)
            b.ball("nail", (tx, ty + 0.062, 0.112), (0.072, 0.050, 0.056), "nail", fw, seg=6, rings=3)

    # Ledger: dark covers, a thick ivory page block, a gold clasp band and corners,
    # a cream label panel on top. Carried flat on the right fist.
    lw = {"ledger": 1}
    R = BOOK_TILT
    sz = BOOK_SIZE

    def bp(x, y, z):
        return BOOK_C + R @ Vector((x, y, z))

    b.box("book", bp(0, 0, -sz.z / 2 + 0.017), (sz.x, sz.y, 0.034), "book", lw, R)
    b.box("page", bp(0.006, 0, 0), (sz.x - 0.040, sz.y - 0.030, sz.z - 0.050), "page", lw, R)
    b.box("book", bp(0, 0, sz.z / 2 - 0.017), (sz.x, sz.y, 0.034), "book", lw, R)
    b.box("book", bp(-sz.x / 2 + 0.018, 0, 0), (0.036, sz.y, sz.z), "book", lw, R)        # spine
    b.box("label", bp(0.020, 0.030, sz.z / 2 + 0.004), (0.200, 0.240, 0.012), "label", lw, R)
    b.box("clasp", bp(0.000, -0.170, sz.z / 2 + 0.006), (sz.x + 0.020, 0.060, 0.016), "gold", lw, R)
    b.box("clasp", bp(sz.x / 2 + 0.004, -0.170, 0), (0.020, 0.060, sz.z + 0.02), "gold", lw, R)
    for cx in (-1, 1):
        for cy in (-1, 1):
            b.box("corner", bp(cx * (sz.x / 2 - 0.035), cy * (sz.y / 2 - 0.035), sz.z / 2 + 0.004),
                  (0.075, 0.075, 0.012), "gold", lw, R)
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

DUTY = 0.56            # share of a cycle each foot is planted
LIFT = 0.40            # how high a foot is raised before the slam


def walk_foot(ph):
    """Sole target for a foot whose stance starts (the slam) at phase 0."""
    ph %= 1.0
    half = STRIDE * DUTY / 2
    if ph < DUTY:
        u = ph / DUTY
        y = FOOT_Y0 + half - STRIDE * ph                 # constant backward speed
        if u > 0.66:
            return (y, 0.0, -24 * smooth((u - 0.66) / 0.34), TOE)
        return (y, 0.0, 0.0, 0.0)                        # flat: the whole sole slams at once
    u = (ph - DUTY) / (1 - DUTY)
    m = -STRIDE * (1 - DUTY)
    h00, h10 = 2 * u ** 3 - 3 * u ** 2 + 1, u ** 3 - 2 * u ** 2 + u
    h01, h11 = -2 * u ** 3 + 3 * u ** 2, u ** 3 - u ** 2
    y = FOOT_Y0 + h00 * -half + h10 * m + h01 * half + h11 * m
    peak = 0.62
    if u < peak:
        lift = LIFT * sin(0.5 * pi * u / peak) ** 0.8    # hauled up
    else:
        lift = LIFT * (1 - ((u - peak) / (1 - peak)) ** 2.2)   # dropped: it accelerates into the slam
    pitch = -24 * (1 - smooth(u / 0.35)) + 14 * sin(pi * min(u / 0.85, 1.0))
    return (y, lift, pitch, lerp(TOE, 0.0, smooth(u / 0.5)))


def jolt(ph):
    """0 -> 1 -> 0 just after each slam (at phase 0 and 0.5)."""
    t = (ph % 0.5) / 0.5
    return sin(pi * t / 0.30) * exp(-2.0 * t) if t < 0.30 else 0.0


def walk_pose(ph):
    c1 = cos(2 * pi * ph)

    def c1l(lag):
        return cos(2 * pi * (ph - lag))

    # Left foot slams at 0, right at 0.5. The body sways over the planted foot,
    # rises as the free foot is hauled up, and drops hard on each slam.
    sway = -sin(2 * pi * (ph + 0.18))          # -X (left) while the left foot carries
    j = jolt(ph)
    rise = sin(pi * ((ph % 0.5) / 0.5)) ** 2    # highest mid-step
    P = {
        "hips_t": (0.070 * sway, 0.0, -0.050 + 0.025 * rise - 0.060 * j),
        "hips": (-3 + 3 * j, -7 * sway, -7 * c1),
        "spine": (-4 + 2 * j, -4 * sway, 3 * c1),
        "chest": (-6 + 5 * j, -4 * sway, 5 * c1),
        "head": (10 - 9 * j, 7 * sway, -5 * c1),
        "jaw": (-3 - 10 * j, 0, 0),
        "foot.L.ik": walk_foot(ph),
        "foot.R.ik": walk_foot(ph + 0.5),
    }
    # The free left arm swings wide; the right holds the ledger steady and bobs.
    P["upper_arm.L"] = (8 - 22 * c1l(0.06), -(-6 - 4 * sway), 0)
    P["forearm.L"] = (12 - 12 * c1l(0.14), 0, 0)
    P["hand.L"] = (4 - 8 * c1l(0.22), 0, 0)
    P["upper_arm.R"] = (2 + 5 * c1l(0.06) + 4 * j, -4 - 2 * sway, 0)
    P["forearm.R"] = (-3 * j, 0, 0)
    P["hand.R"] = (-4 * j, 0, 0)
    P["ledger"] = (4 * j, 0, 0)
    return P


def add_pose(P, delta, w):
    out = dict(P)
    for key, value in delta.items():
        base = out.get(key, (0,) * len(value))
        out[key] = tuple(a + w * d for a, d in zip(base, value))
    return out


# A boss shrugs blows off: a small flinch only.
HIT_DELTA = {
    "hips_t": (0.0, -0.025, -0.012),
    "hips": (3, 0, 2),
    "spine": (3, 1, 2),
    "chest": (5, 2, 4),
    "head": (10, 4, 6),
    "jaw": (-8, 0, 0),
    "upper_arm.L": (-6, 10, 0),
    "forearm.L": (12, 0, 0),
    "upper_arm.R": (-4, -4, 0),
}
HIT_CURVE = [0.0, 0.62, 1.0, 0.86, 0.50, 0.14, -0.12, -0.08, -0.02, 0.0]


def free(hips_t, hips, **bones):
    P = {"hips_t": hips_t, "hips": hips}
    P.update({k.replace("_L", ".L").replace("_R", ".R"): v for k, v in bones.items()})
    return P


FALL_BUCKLE = 30       # knees give
FALL_IMPACT = 42       # back hits the ground


def fall_keys():
    base = walk_pose(0.0)
    lf, rf = base["foot.L.ik"], base["foot.R.ik"]

    # Struck: staggers back a step onto the right foot, arms flung up, ledger lifted.
    k1 = add_pose(base, {
        "hips_t": (0.0, -0.10, 0.03), "hips": (7, 0, 5), "spine": (6, 0, 0), "chest": (8, 0, 4),
        "head": (16, 0, 8), "jaw": (-22, 0, 0),
        "upper_arm.L": (40, 40, 0), "forearm.L": (40, 0, 0), "upper_arm.R": (20, -30, 0), "forearm.R": (20, 0, 0),
    }, 1.0)
    k1["foot.L.ik"] = (lf[0] - 0.18, 0.12, 12, 0.0)
    k1["foot.R.ik"] = (rf[0] - 0.02, 0.0, 0, 0.0)
    # Sways forward and to his left, over-correcting, the ledger swung out.
    k2 = add_pose(base, {
        "hips_t": (-0.10, 0.02, -0.04), "hips": (-10, 8, -10), "spine": (-6, 4, 0), "chest": (-8, 6, -6),
        "head": (-4, -6, -8), "jaw": (-14, 0, 0),
        "upper_arm.L": (-30, 50, 0), "forearm.L": (20, 0, 0), "upper_arm.R": (30, -40, 0), "forearm.R": (10, 0, 0),
        "ledger": (-20, 0, 0),
    }, 1.0)
    k2["foot.L.ik"] = (lf[0] - 0.10, 0.0, 0, 0.0)
    k2["foot.R.ik"] = (rf[0] - 0.04, 0.0, 0, 0.0)
    # Sways back and buckles, knees out, head lolling back.
    k3 = add_pose(base, {
        "hips_t": (0.04, -0.10, -0.20), "hips": (14, -6, 8), "spine": (8, -4, 0), "chest": (10, -6, 4),
        "head": (24, 8, 10), "jaw": (-26, 0, 0),
        "upper_arm.L": (50, 70, 0), "forearm.L": (30, 0, 0), "upper_arm.R": (60, -60, 0), "forearm.R": (10, 0, 0),
        "ledger": (-30, 0, 0),
    }, 1.0)
    k3["foot.L.ik"] = (lf[0] - 0.10, 0.0, 0, 0.0, -0.06)
    k3["foot.R.ik"] = (rf[0] - 0.04, 0.0, 0, 0.0, 0.06)
    # Tipping over backwards, the huge feet coming up.
    k4 = free((0.0, -0.45, -0.20), (52, 0, 6),
              spine=(6, 0, 0), chest=(6, 0, 0), head=(10, 0, -6), jaw=(-24, 0, 0),
              upper_arm_L=(60, 70, 0), forearm_L=(20, 0, 0), upper_arm_R=(70, -70, 0), forearm_R=(10, 0, 0),
              ledger=(-40, 0, 0),
              thigh_L=(-60, -6, 0), shin_L=(40, 0, 0), foot_L=(10, 0, 0),
              thigh_R=(-50, 6, 0), shin_R=(30, 0, 0), foot_R=(10, 0, 0))
    # Flat on his back, arms flung wide, feet up, toes to the sky.
    k5 = free((0.0, -0.95, -0.40), (90, 0, 6),
              spine=(2, 0, 0), chest=(2, 0, 0), head=(-28, 0, -10), jaw=(-30, 0, 0),
              upper_arm_L=(-6, 80, 0), forearm_L=(-10, 0, 0), upper_arm_R=(-6, -80, 0), forearm_R=(-60, 0, 0),
              ledger=(0, 0, 0),
              thigh_L=(-14, -10, 0), shin_L=(20, 0, 0), foot_L=(-10, 0, 0),
              thigh_R=(-10, 10, 0), shin_R=(16, 0, 0), foot_R=(-10, 0, 0))
    k6 = free((0.0, -0.98, -0.40), (92, 0, 8),
              spine=(2, 0, 0), chest=(0, 0, 0), head=(-30, 0, -14), jaw=(-34, 0, 0),
              upper_arm_L=(-8, 84, 0), forearm_L=(-12, 0, 0), upper_arm_R=(-8, -84, 0), forearm_R=(-64, 0, 0),
              ledger=(0, 0, 0),
              thigh_L=(-6, -12, 0), shin_L=(12, 0, 0), foot_L=(-14, 0, 0),
              thigh_R=(-4, 12, 0), shin_R=(10, 0, 0), foot_R=(-14, 0, 0))
    return [(0, base), (9, k1), (20, k2), (FALL_BUCKLE, k3), (36, k4), (FALL_IMPACT, k5), (FALL_FRAMES, k6)]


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
        bounce = 0.05 * sin(pi * (f - FALL_IMPACT) / 6) if f < FALL_IMPACT + 6 else 0.0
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
    foot = v[np.isin(part, ["sole_L", "foot_L", "toe", "nail"]) & (v[:, 0] < 0)]
    return {"triangles": tris, "vertices": len(v), "joints": len(ORDER),
            "top": round(float(v[:, 2].max()), 4), "head_top": round(float(v[part == "wig", 2].max()), 4),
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
    target = (0, 0.1, 1.10)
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

    walk = list(range(0, WALK_FRAMES, 6))[:8]
    sheet("walk_game", "Walk", walk, 40, 55, 3.4)
    sheet("walk_side", "Walk", walk, 90, 2, 3.0)
    sheet("walk_front", "Walk", walk[:4], 0, 4, 3.0)
    sheet("walk_top", "Walk", walk[:4], 0, 89, 3.2)
    sheet("hit_game", "Hit", (0, 2, 4, 9), 40, 55, 3.4)
    sheet("hit_side", "Hit", (0, 2, 4, 9), 90, 2, 3.0)
    fall = (0, 9, 20, FALL_BUCKLE, 36, FALL_IMPACT, 47, FALL_FRAMES)
    sheet("fall_game", "Fall", fall, 40, 55, 4.2, (0, -0.4, 0.6))
    sheet("fall_side", "Fall", fall, 90, 2, 4.2, (0, -0.4, 0.9))
    scene.render.resolution_x = scene.render.resolution_y = 700
    anim.show("Walk", 0)
    aim(cam, target, 40, 55, 3.0)
    render(os.path.join(folder, "walk_game_f00_large.png"))
    aim(cam, target, 140, 40, 3.0)
    render(os.path.join(folder, "walk_back_f00.png"))
    aim(cam, (0, 0.4, 1.9), 25, 10, 1.1)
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
    print("M63 grumblefoot mesh:", mesh_report(builder, obj))
    anim = Animator(rig, obj)
    build_clips(anim, builder)
    for name, rep in anim.report.items():
        rep = dict(rep)
        zs = rep.pop("zmin")
        print("M63 grumblefoot clip %s: zmin range %.4f .. %.4f last %.4f %s" % (name, min(zs), max(zs), zs[-1], rep))
    print("M63 grumblefoot STRIDE per Walk cycle: %.3f units (%.5f per frame)" % (STRIDE, STRIDE / WALK_FRAMES))
    if do_export:
        troll.export_glb(out)
        print("M63 grumblefoot wrote %s (%d bytes)" % (out, os.path.getsize(out)))
    if preview:
        previews(anim, preview)
        print("M63 grumblefoot previews in", preview)


if __name__ == "__main__":
    main()
