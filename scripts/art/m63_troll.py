"""M63: rigged, animated Troll, built by script, exported as .glb.

Run headless from the repo root:

    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup \
        -P scripts/art/m63_troll.py -- [--out PATH] [--preview DIR] [--no-export]

Default output: assets/art-3d/troll.glb

The Troll is the huge, slow, very tough enemy (40 times the Goblin's health,
a bit over half its speed). It follows the Goblin's contract (m60_goblin.py)
and the bold figure style of the Longbow archer and the Musketeer: big, few
masses, a dark body with light, saturated accents. A deep teal hide with a
pale belly, a hunched back, long arms hanging nearly to the ground, a huge
lower jaw with two cream tusks, small bright yellow eyes under a heavy brow,
a rust-red loincloth and shoulder strap with gold studs, and a great wooden
club with iron bands (about twice as thick as a real one) carried in the
right fist.

Contract (Blender space): Z up, faces and walks toward +Y, feet on Z=0,
centred on the origin, in the Goblin's units (the Goblin is 1.0 tall):
1.65 tall to the top of the hunched back, 1.2 wide across the shoulders.
Exported Y up (faces -Z). One armature "TrollRig", one skinned mesh "Troll",
one material "TrollMat" coloured by the vertex colour attribute "Col"
(COLOR_0). 19 joints.
Clips at 30 fps, one key per frame: "Walk" 1.4 s loop in place (a heavy
stomp, the body swaying over the planted foot), "Hit" 0.3 s, "Fall" 1.2 s
(staggers, drops to its knees, crashes face down; the last frame lies on the
ground and can be held).

STRIDE: the body must travel 0.85 Blender units per Walk cycle for planted
feet not to slide (a planted foot moves backward at STRIDE / 42 units per
frame). At a bit over half the Goblin's speed (0.61 units per second) one
cycle plays in 1.4 s.

Side naming: the Troll faces +Y, so its right is +X (".R") and left is -X (".L").
"""

import os
import sys
from math import cos, pi, radians, sin, sqrt

import bpy
import numpy as np
from mathutils import Euler, Matrix, Quaternion, Vector

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DEFAULT_OUT = os.path.join(ROOT_DIR, "assets", "art-3d", "troll.glb")

FPS = 30
STRIDE = 0.85          # Blender units travelled per Walk cycle
WALK_FRAMES = 42       # 1.4 s
HIT_FRAMES = 9         # 0.3 s
FALL_FRAMES = 36       # 1.2 s

X = Vector((1, 0, 0))
Y = Vector((0, 1, 0))
Z = Vector((0, 0, 1))


def srgb_hex(code):
    def lin(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    code = code.lstrip("#")
    return tuple(lin(int(code[i:i + 2], 16) / 255) for i in (0, 2, 4)) + (1.0,)


# Palette. The ground is mid-green grass and a light tan road, lit warm by day
# and dim blue by night, so the hide is a deep teal, clearly blue of the
# grass and darker than both grounds, and the accents are light and saturated:
# pale belly, cream tusks and knuckles, yellow eyes, rust-red cloth with gold
# studs, a warm club with light iron bands.
PAL = {
    "hide": srgb_hex("#2C6A7C"),     # deep teal
    "dark": srgb_hex("#1B4352"),     # brow, ears, back ridge, legs' shadow side
    "leg": srgb_hex("#255A6B"),
    "belly": srgb_hex("#A9D8D0"),    # pale belly and inner jaw front
    "lip": srgb_hex("#3C8496"),      # jaw, a step lighter so it reads
    "stone": srgb_hex("#E6E0C8"),    # knuckles, toenails
    "tusk": srgb_hex("#FFF0CE"),
    "eye": srgb_hex("#FFE14A"),
    "ink": srgb_hex("#10161A"),
    "mouth": srgb_hex("#3A1218"),
    "rust": srgb_hex("#C2461E"),     # loincloth, strap
    "rust_dk": srgb_hex("#8E2F14"),
    "gold": srgb_hex("#FFC93C"),
    "belt": srgb_hex("#3E2418"),
    "wood": srgb_hex("#9A5A2C"),
    "wood_end": srgb_hex("#D98E47"),
    "iron": srgb_hex("#B4C0CA"),
}

# ---------------------------------------------------------------- skeleton

L1 = 0.31              # thigh length
L2 = 0.30              # shin length
FOOT_X = 0.21
ANKLE_H = 0.085
HIP = Vector((0, -0.03, 0.64))       # hip joint (x added per side)
ANKLE_Y = -0.03
HEEL = 0.085           # sole pivot behind the ankle
TOE = 0.215            # sole pivot ahead of the ankle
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


# Club, in the right fist: grip point and direction (forward, up and a little out).
GRIP = Vector((0.600, 0.200, 0.360))
CLUB_DIR = Vector((0.10, 0.62, 0.78)).normalized()
CLUB_BACK, CLUB_LEN = 0.14, 0.86     # pommel behind the grip, head ahead of it


def rest_points():
    heads, tails, parents = {}, {}, {}

    def bone(name, head, tail, parent):
        heads[name], tails[name], parents[name] = Vector(head), Vector(tail), parent

    bone("root", (0, 0, 0), (0, 0.15, 0), None)
    bone("hips", (0, -0.03, 0.66), (0, -0.03, 0.80), "root")
    bone("spine", (0, -0.03, 0.80), (0, 0.02, 1.06), "hips")
    bone("chest", (0, 0.02, 1.06), (0, 0.16, 1.38), "spine")
    bone("head", (0, 0.22, 1.30), (0, 0.42, 1.42), "chest")
    bone("jaw", (0, 0.30, 1.27), (0, 0.52, 1.21), "head")
    for side in ("L", "R"):
        s = side_x(side)
        sh = Vector((s * 0.440, 0.080, 1.330))
        el = Vector((s * 0.565, 0.060, 0.870))
        wr = Vector((s * 0.600, 0.170, 0.470))
        hd = Vector((s * 0.600, 0.215, 0.300))
        bone("upper_arm." + side, sh, el, "chest")
        bone("forearm." + side, el, wr, "upper_arm." + side)
        bone("hand." + side, wr, hd, "forearm." + side)
        hip = Vector((s * FOOT_X, HIP.y, HIP.z))
        ankle = Vector((s * FOOT_X, ANKLE_Y, ANKLE_H))
        knee = ik_knee(hip, ankle)
        bone("thigh." + side, hip, knee, "hips")
        bone("shin." + side, knee, ankle, "thigh." + side)
        bone("foot." + side, ankle, (s * FOOT_X, ANKLE_Y + 0.20, 0.03), "shin." + side)
    bone("club", GRIP, GRIP + CLUB_DIR * 0.5, "hand.R")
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


# Trunk cross-sections, bottom to top: centre, (half width, half depth), weights.
TRUNK = [
    ((0, -0.040, 0.560), (0.230, 0.200), {"hips": 1}),
    ((0, -0.040, 0.660), (0.315, 0.265), {"hips": 1}),
    ((0, -0.010, 0.840), (0.365, 0.320), {"hips": 0.5, "spine": 0.5}),
    ((0, 0.020, 1.000), (0.385, 0.320), {"spine": 0.7, "chest": 0.3}),
    ((0, 0.040, 1.160), (0.415, 0.300), {"chest": 1}),
    ((0, 0.040, 1.320), (0.420, 0.300), {"chest": 1}),
    ((0, 0.020, 1.470), (0.320, 0.250), {"chest": 1}),
    ((0, 0.040, 1.570), (0.170, 0.150), {"chest": 1}),
    ((0, 0.080, 1.610), (0.060, 0.060), {"chest": 1}),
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

    # Trunk: hunched barrel, pale belly in front, dark ridge down the back.
    def trunk_col(i, a):
        z = TRUNK[i][0][2]
        front = sin(a)           # v = t x u = +Y for t = +Z, u = +X
        if 0.62 < z < 1.2 and front > 0.45:
            return "belly"
        if front < -0.75 and z > 0.9:
            return "dark"
        return "hide"

    b.tube("trunk", [r[0] for r in TRUNK], [r[1] for r in TRUNK], trunk_col, [r[2] for r in TRUNK], sides=14)
    # Back ridge: a row of dark knobs down the hump (read from above).
    for k, z in enumerate((1.50, 1.36, 1.20)):
        p, w = trunk_pt(z, -90, 1.0)
        b.ball("ridge", p + Vector((0, 0.02, 0)), (0.075 - 0.01 * k, 0.050, 0.060), "dark", w, seg=6, rings=4)

    # Head: low and forward between the shoulders.
    hw = {"head": 1}
    skull = Vector((0, 0.330, 1.375))
    b.ball("head", skull, (0.170, 0.160, 0.140), "hide", hw, seg=12, rings=7)
    # Heavy brow: one dark ridge across the front.
    b.tube("brow", [(-0.165, 0.420, 1.420), (-0.080, 0.475, 1.445), (0.080, 0.475, 1.445), (0.165, 0.420, 1.420)],
           [(0.050, 0.040), (0.055, 0.045), (0.055, 0.045), (0.050, 0.040)], "dark", hw, sides=6, hint=Z)
    for s in (-1, 1):
        b.ball("eye", (s * 0.075, 0.470, 1.395), (0.030, 0.020, 0.024), "eye", hw, seg=6, rings=4)
        b.ball("pupil", (s * 0.075, 0.488, 1.393), (0.010, 0.006, 0.014), "ink", hw, seg=4, rings=3)
        # Ears: small dark points sticking out sideways.
        b.tube("ear", [(s * 0.150, 0.320, 1.400), (s * 0.230, 0.290, 1.440), (s * 0.290, 0.260, 1.470)],
               [(0.050, 0.020), (0.036, 0.016), (0.004, 0.004)], "dark", hw, sides=5, hint=Z, caps=(False, True))
    b.ball("nose", (0, 0.500, 1.360), (0.060, 0.050, 0.048), "lip", hw, seg=8, rings=4)

    # Huge lower jaw: a jutting block with two cream tusks pointing up.
    jw = {"jaw": 1}
    # It juts well past the face so its top shows from the high game camera.
    b.tube("jaw", [(0, 0.260, 1.250), (0, 0.400, 1.250), (0, 0.560, 1.262), (0, 0.630, 1.280)],
           [(0.170, 0.085), (0.215, 0.100), (0.215, 0.092), (0.175, 0.070)], "lip", jw, sides=8, hint=X)
    b.tube("mouth", [(-0.165, 0.580, 1.340), (0, 0.640, 1.352), (0.165, 0.580, 1.340)],
           [(0.022, 0.014), (0.026, 0.014), (0.022, 0.014)], "mouth", jw, sides=4, hint=Z)
    for s in (-1, 1):
        root = Vector((s * 0.125, 0.610, 1.320))
        tip = root + Vector((s * 0.035, 0.040, 0.165))
        b.tube("tusk", [root - Vector((0, 0, 0.02)), lerp(root, tip, 0.45), tip], [0.042, 0.032, 0.006], "tusk", jw,
               sides=6, hint=X)

    # Shoulder strap (rust, gold studs) from the right shoulder across the chest
    # to the left hip, and the same across the back.
    def band(angles_z, push, rad, col, weights=None):
        pts, ws, hints = [], [], []
        raw = [trunk_pt(z, ang, push) for ang, z in angles_z]
        for i, (p, w) in enumerate(raw):
            nxt = raw[min(i + 1, len(raw) - 1)][0] - raw[max(i - 1, 0)][0]
            c, _, _, _ = trunk_at(angles_z[i][1])
            radial = (p - c)
            radial.z = 0
            pts.append(p)
            ws.append(weights or w)
            hints.append(nxt.normalized().cross(radial.normalized()))
        b.tube("strap", pts, [rad] * len(pts), col, ws, sides=4, hint=hints)
        return raw

    front = [(25, 1.42), (45, 1.30), (75, 1.12), (105, 0.95), (130, 0.80)]
    back = [(-25, 1.42), (-45, 1.30), (-75, 1.12), (-105, 0.95), (-130, 0.80)]
    raw = band(front, 1.05, (0.055, 0.012), "rust")
    band(back, 1.05, (0.055, 0.012), "rust")
    for p, w in raw[1:4]:
        out = p - trunk_at(p.z)[0]
        out.z = 0
        b.ball("stud", p + out.normalized() * 0.012, 0.026, "gold", w, seg=4, rings=3)
    shoulder_pad = Vector((0.40, 0.05, 1.47))
    b.ball("pad", shoulder_pad, (0.150, 0.150, 0.075), "rust_dk", {"chest": 1}, seg=8, rings=4,
           rot=Matrix.Rotation(radians(-25), 3, "Y"))
    for k in range(3):
        a = radians(-50 + 50 * k)
        b.ball("stud", shoulder_pad + Matrix.Rotation(radians(-25), 3, "Y") @ Vector((0.09 * sin(a), 0.09 * cos(a), 0.06)),
               0.024, "gold", {"chest": 1}, seg=4, rings=3)

    # Belt and loincloth: front and back flaps hanging between the legs.
    b.tube("belt", [(0, -0.040, 0.680), (0, -0.040, 0.740)], [(0.335, 0.285), (0.335, 0.285)], "belt", {"hips": 1},
           sides=14, caps=(False, False))
    for k, ang in enumerate((60, 90, 120)):
        p, _ = trunk_pt(0.71, ang, 1.10)
        b.ball("stud", p, 0.028, "gold", {"hips": 1}, seg=4, rings=3)
    for s, yy in ((1, 0.255), (-1, -0.330)):
        top = Vector((0, yy, 0.700))
        bot = Vector((0, yy + s * 0.040, 0.360))
        b.tube("cloth", [top, lerp(top, bot, 0.5), bot], [(0.150, 0.030), (0.140, 0.028), (0.120, 0.024)],
               ["rust", "rust", "rust_dk"], {"hips": 1}, sides=6, hint=X)

    # Arms: huge shoulders, thick forearms, big fists with pale knuckles.
    for side in ("L", "R"):
        s = side_x(side)
        ua, fa, hn = "upper_arm." + side, "forearm." + side, "hand." + side
        sh, el, wr, hd = HEAD[ua], HEAD[fa], HEAD[hn], TAIL[hn]
        b.ball("deltoid", sh + Vector((0, 0, 0.03)), (0.165, 0.170, 0.160), "hide",
               {"chest": 0.4, ua: 0.6}, seg=10, rings=6)
        pts = [sh, lerp(sh, el, 0.5), el, lerp(el, wr, 0.4), lerp(el, wr, 0.8), wr]
        rad = [0.140, 0.125, 0.115, 0.140, 0.125, 0.100]
        wts = [{ua: 1}, {ua: 1}, {ua: 0.5, fa: 0.5}, {fa: 1}, {fa: 1}, {fa: 0.6, hn: 0.4}]
        b.tube("arm", pts, rad, "hide", wts, sides=8, hint=X, caps=(False, False))
        fist = lerp(wr, hd, 0.45)
        b.ball("fist", fist, (0.125, 0.130, 0.125), "hide", {hn: 1}, seg=8, rings=5)
        for k in (-1, 0, 1):
            b.ball("knuckle", fist + Vector((s * 0.050, 0.095 + 0.0 * k, -0.050 + 0.055 * k)),
                   (0.050, 0.040, 0.034), "stone", {hn: 1}, seg=5, rings=3)

    # Legs: short and thick, bare feet with pale toenails.
    for side in ("L", "R"):
        s = side_x(side)
        th, shn, ft = "thigh." + side, "shin." + side, "foot." + side
        hip, knee, ankle = HEAD[th], HEAD[shn], HEAD[ft]
        pts = [hip + Vector((0, 0, 0.06)), hip, lerp(hip, knee, 0.5), knee, lerp(knee, ankle, 0.5),
               ankle + Vector((0, 0, -0.01))]
        rad = [0.150, 0.165, 0.150, 0.125, 0.120, 0.095]
        wts = [{"hips": 0.5, th: 0.5}, {th: 1}, {th: 1}, {th: 0.5, shn: 0.5}, {shn: 1}, {shn: 0.6, ft: 0.4}]
        b.tube("leg", pts, rad, ["hide", "hide", "hide", "leg", "leg", "leg"], wts, sides=8, hint=X,
               caps=(False, False))
        rows = [(-0.090, 0.050, 0.060, 0.050), (-0.060, 0.085, 0.095, 0.085), (0.020, 0.090, 0.115, 0.090),
                (0.130, 0.060, 0.120, 0.060), (0.200, 0.045, 0.105, 0.045), (0.235, 0.040, 0.060, 0.030)]
        b.tube("foot_" + side, [(s * FOOT_X, ANKLE_Y + y, cz) for y, cz, _, _ in rows],
               [(rx, rz) for _, _, rx, rz in rows], "leg", {ft: 1}, sides=8, hint=X, fixed_t=Y)
        for k in (-1, 0, 1):
            b.ball("toenail", (s * FOOT_X + k * 0.055, ANKLE_Y + 0.225, 0.045), (0.028, 0.022, 0.020), "stone",
                   {ft: 1}, seg=5, rings=3)

    # Club: a thick wooden bat with two iron bands and iron studs on the head.
    cw = {"club": 1}
    d = CLUB_DIR
    up = (Z - Z.dot(d) * d).normalized()

    def cp(t):
        return GRIP + d * t

    b.tube("club", [cp(-CLUB_BACK), cp(-CLUB_BACK + 0.03), cp(0.10), cp(0.40), cp(0.62), cp(0.80), cp(CLUB_LEN)],
           [0.060, 0.068, 0.062, 0.105, 0.150, 0.160, 0.120],
           ["wood_end", "wood", "wood", "wood", "wood", "wood", "wood_end"], cw, sides=8, hint=up)
    for t, r in ((0.50, 0.132), (0.76, 0.170)):
        b.tube("band", [cp(t - 0.025), cp(t + 0.025)], [r, r], "iron", cw, sides=8, hint=up, caps=(False, False))
    for k in range(4):
        a = radians(45 + 90 * k)
        side_v = d.cross(up)
        radial = up * cos(a) + side_v * sin(a)
        root = cp(0.66) + radial * 0.140
        b.tube("spike", [root, root + radial * 0.075], [0.035, 0.004], "iron", cw, sides=4, hint=d, caps=(True, False))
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
    arm = bpy.data.armatures.new("TrollRig")
    rig = bpy.data.objects.new("TrollRig", arm)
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
    mesh = bpy.data.meshes.new("Troll")
    mesh.from_pydata(b.v, [], b.f)
    mesh.update()
    for poly in mesh.polygons:
        poly.use_smooth = True
    attr = mesh.color_attributes.new("Col", "FLOAT_COLOR", "POINT")
    attr.data.foreach_set("color", [x for c in b.c for x in c])
    mesh.color_attributes.active_color = attr
    mesh.color_attributes.render_color_index = 0

    mat = bpy.data.materials.new("TrollMat")
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    bsdf = nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = 0.8
    bsdf.inputs["Metallic"].default_value = 0.0
    col = nodes.new("ShaderNodeVertexColor")
    col.layer_name = "Col"
    mat.node_tree.links.new(col.outputs["Color"], bsdf.inputs["Base Color"])
    mesh.materials.append(mat)

    obj = bpy.data.objects.new("Troll", mesh)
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
    def __init__(self, quats, loc):
        self.q, self.loc = quats, loc

    def blend(self, other, t):
        return Solved({b: self.q[b].slerp(other.q[b], t) for b in self.q}, self.loc.lerp(other.loc, t))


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
            Dm = eul(P[name + "!"])             # absolute (armature space), e.g. the carried club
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


def walk_foot(ph):
    """Sole target for a foot whose stance starts at phase 0 and lasts 0.56 of
    a cycle (a heavy walk: both feet down for a moment at each step)."""
    duty = 0.56
    ph %= 1.0
    half = STRIDE * duty / 2
    if ph < duty:
        u = ph / duty
        y = FOOT_Y0 + half - STRIDE * ph                 # constant backward speed
        if u < 0.10:
            return (y, 0.0, 8 * (1 - u / 0.10), -HEEL)    # flat stomp, heel a touch first
        if u > 0.70:
            return (y, 0.0, -30 * smooth((u - 0.70) / 0.30), TOE)
        return (y, 0.0, 0.0, 0.0)
    u = (ph - duty) / (1 - duty)
    m = -STRIDE * (1 - duty)
    h00, h10 = 2 * u ** 3 - 3 * u ** 2 + 1, u ** 3 - 2 * u ** 2 + u
    h01, h11 = -2 * u ** 3 + 3 * u ** 2, u ** 3 - u ** 2
    y = FOOT_Y0 + h00 * -half + h10 * m + h01 * half + h11 * m
    lift = 0.15 * sin(pi * u ** 0.75) ** 1.2              # high knee, the foot slams down
    w = smooth(u)
    return (y, lift, lerp(-30, 8, w), lerp(TOE, -HEEL, w))


def walk_pose(ph):
    c1, s1 = cos(2 * pi * ph), sin(2 * pi * ph)

    def c1l(lag):
        return cos(2 * pi * (ph - lag))

    def s1l(lag):
        return sin(2 * pi * (ph - lag))

    def c2(lag):
        return cos(4 * pi * (ph - lag))

    # Left foot plants at 0, right at 0.5. The body sways over the planted foot
    # and drops hard just after each footfall.
    sway = -s1l(-0.20)                     # -X (left) while the left foot carries
    P = {
        "hips_t": (0.055 * sway, 0.0, -0.012 - 0.030 * c2(0.10)),
        "hips": (-4, -5 * sway, -9 * c1),
        "spine": (-6 - 2 * c2(0.12), -4 * sway, 4 * c1),
        "chest": (-14 - 3 * c2(0.16), -3 * sway, 8 * c1),
        "head": (18 + 5 * c2(0.20), 6 * sway, -8 * c1),
        "jaw": (-4 - 4 * c2(0.26), 0, 0),
        "club!": (-8 + 5 * c2(0.30), 0, -6 - 4 * c1),
        "foot.L.ik": walk_foot(ph),
        "foot.R.ik": walk_foot(ph + 0.5),
    }
    for side, sign in (("R", 1.0), ("L", -1.0)):
        swing = sign * c1l(0.06)           # right arm is forward when the left foot is
        k = 0.5 if side == "R" else 1.0     # the club arm swings less
        P["upper_arm." + side] = (16 + 24 * k * swing, -sign * (4 + 3 * sway * sign), 0)
        P["forearm." + side] = (14 + 14 * k * sign * c1l(0.14), 0, 0)
        P["hand." + side] = (6 + 10 * k * sign * c1l(0.22), 0, 0)
    return P


def add_pose(P, delta, w):
    out = dict(P)
    for key, value in delta.items():
        base = out.get(key, (0,) * len(value))
        out[key] = tuple(a + w * d for a, d in zip(base, value))
    return out


HIT_DELTA = {
    "hips_t": (0.0, -0.050, -0.020),
    "hips": (5, 0, 4),
    "spine": (6, 2, 4),
    "chest": (10, 3, 8),
    "head": (22, 8, 12),
    "jaw": (-12, 0, 0),
    "upper_arm.R": (-10, -20, 0),
    "upper_arm.L": (-12, 26, 0),
    "forearm.R": (24, 0, 0),
    "forearm.L": (30, 0, 0),
    "club!": (16, 0, 10),
}
HIT_CURVE = [0.0, 0.62, 1.0, 0.86, 0.50, 0.14, -0.16, -0.12, -0.04, 0.0]


def fall_keys():
    base = walk_pose(0.0)
    lf, rf = base["foot.L.ik"], base["foot.R.ik"]

    def free(hips_t, hips, **bones):
        P = {"hips_t": hips_t, "hips": hips}
        P.update({k.replace("_L", ".L").replace("_R", ".R").replace("club_", "club!"): v for k, v in bones.items()})
        return P

    # Stagger back onto the right foot, arms flung out.
    k1 = add_pose(base, {
        "hips_t": (0.0, -0.10, 0.02), "hips": (8, 0, 6), "spine": (8, 0, 0), "chest": (10, 0, 4),
        "head": (24, 0, 10), "jaw": (-20, 0, 0),
        "upper_arm.R": (-10, -40, 0), "upper_arm.L": (-20, 50, 0), "forearm.R": (30, 0, 0), "forearm.L": (40, 0, 0),
        "club!": (24, 0, 10),
    }, 1.0)
    k1["foot.L.ik"] = (lf[0] - 0.06, 0.10, 10, 0.0)
    k1["foot.R.ik"] = (rf[0] - 0.02, 0.0, 0, 0.0)
    # Down on both knees, slumped forward, arms hanging.
    k2 = free((0.0, 0.02, -0.25), (-6, 0, 4),
              spine=(-6, 0, 0), chest=(-8, 0, 0), head=(-6, 0, -6), jaw=(-14, 0, 0),
              upper_arm_R=(-6, -14, 0), upper_arm_L=(-6, 14, 0), forearm_R=(10, 0, 0), forearm_L=(10, 0, 0),
              club_=(-40, 0, -15),
              thigh_L=(4, 0, 0), shin_L=(-96, 0, 0), foot_L=(-40, 0, 0),
              thigh_R=(2, 0, 0), shin_R=(-94, 0, 0), foot_R=(-40, 0, 0))
    # Tipping forward from the knees.
    k3 = free((0.0, 0.20, -0.30), (-42, 0, 4),
              spine=(-8, 0, 0), chest=(-6, 0, 0), head=(14, 0, -6), jaw=(-20, 0, 0),
              upper_arm_R=(30, -20, 0), upper_arm_L=(40, 24, 0), forearm_R=(10, 0, 0), forearm_L=(10, 0, 0),
              club_=(-46, 0, -20),
              thigh_L=(30, 0, 0), shin_L=(-100, 0, 0), foot_L=(-40, 0, 0),
              thigh_R=(28, 0, 0), shin_R=(-100, 0, 0), foot_R=(-40, 0, 0))
    # Face down, flat out.
    k4 = free((0.0, 0.48, -0.40), (-88, 0, 6),
              spine=(-4, 0, 0), chest=(-2, 0, 0), head=(92, 0, -28), jaw=(-6, 0, 0),
              upper_arm_R=(12, -74, 0), upper_arm_L=(14, 78, 0), forearm_R=(-40, 0, 0), forearm_L=(-34, 0, 0),
              club_=(-44, 0, -25),
              thigh_L=(8, -6, 0), shin_L=(-20, 0, 0), foot_L=(-50, 0, 0),
              thigh_R=(6, 6, 0), shin_R=(-26, 0, 0), foot_R=(-50, 0, 0))
    k5 = free((0.0, 0.50, -0.40), (-90, 0, 8),
              spine=(-4, 0, 0), chest=(-2, 0, 0), head=(100, 0, -34), jaw=(-2, 0, 0),
              upper_arm_R=(16, -78, 0), upper_arm_L=(18, 82, 0), forearm_R=(-46, 0, 0), forearm_L=(-40, 0, 0),
              club_=(-47, 0, -25),
              thigh_L=(6, -8, 0), shin_L=(-14, 0, 0), foot_L=(-46, 0, 0),
              thigh_R=(4, 8, 0), shin_R=(-18, 0, 0), foot_R=(-46, 0, 0))
    return [(0, base), (8, k1), (17, k2), (24, k3), (29, k4), (36, k5)]


FALL_KNEES = 17        # knees hit the ground
FALL_IMPACT = 29       # body hits the ground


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
    anim.report["Walk"].update(slide=worst, planted_frames=planted, ik_reach=IK_STRETCH[0],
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
                if i == 0:
                    u = 1 - (1 - u) ** 2
                elif i in (1, 3):
                    u = u * u                       # gravity: the drops accelerate
                else:
                    u = smooth(u)
                return sa.blend(sb, u)
        raise ValueError(f)

    def fall_ground(f, low):
        if f == 0:
            return 0.0
        if FALL_KNEES <= f < FALL_KNEES + 3:
            return -low + 0.02 * sin(pi * (f - FALL_KNEES) / 3)
        if f < FALL_IMPACT:
            return -low if low < 0 else 0.0
        bounce = 0.04 * sin(pi * (f - FALL_IMPACT) / 5) if f < FALL_IMPACT + 5 else 0.0
        return -low + bounce

    coords = anim.bake("Fall", FALL_FRAMES, fall_at, fall_ground)
    last = coords[-1]
    lows = {name: round(float(last[part == name, 2].min()), 3) for name in sorted(set(builder.part))}
    anim.report["Fall"]["final_part_low"] = dict(sorted(lows.items(), key=lambda kv: kv[1])[:8])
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
    trunk = v[part == "trunk"]
    body = v[np.isin(part, ["trunk", "deltoid"])]
    return {"triangles": tris, "vertices": len(v), "joints": len(ORDER),
            "top": round(float(v[:, 2].max()), 4), "head_top": round(float(v[part == "head", 2].max()), 4),
            "shoulder_width": round(float(body[:, 0].max() - body[:, 0].min()), 4),
            "chest_centre_z": round(float((trunk[:, 2].min() + trunk[:, 2].max()) / 2), 4),
            "min_z": round(float(v[:, 2].min()), 4),
            "y_range": [round(float(v[:, 1].min()), 4), round(float(v[:, 1].max()), 4)],
            "x_range": [round(float(v[:, 0].min()), 4), round(float(v[:, 0].max()), 4)],
            "fist_low": round(float(v[part == "fist", 2].min()), 4),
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
    """azimuth 0 = in front of the Troll (+Y), positive toward +X."""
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
    target = (0, 0.1, 0.80)

    def sheet(name, clip, frames, az, el, scale, tgt=target, cols=4):
        scene.render.resolution_x = scene.render.resolution_y = 360
        tiles = []
        for f in frames:
            anim.show(clip, f)
            aim(cam, tgt, az, el, scale)
            tiles.append(os.path.join(folder, "_%s_%02d.png" % (name, f)))
            render(tiles[-1])
        contact_sheet(tiles, os.path.join(folder, name + ".png"), cols)

    walk = list(range(0, WALK_FRAMES, 6))[:8]
    sheet("walk_game", "Walk", walk, 40, 55, 2.6)
    sheet("walk_side", "Walk", walk, 90, 2, 2.4)
    sheet("walk_front", "Walk", walk[:4], 0, 4, 2.4)
    sheet("walk_top", "Walk", walk[:4], 0, 89, 2.6)
    sheet("hit_game", "Hit", (0, 2, 4, 9), 40, 55, 2.6)
    sheet("hit_side", "Hit", (0, 2, 4, 9), 90, 2, 2.4)
    sheet("fall_game", "Fall", (0, 8, 17, 24, 29, 36), 40, 55, 3.0, (0, 0.5, 0.6), cols=3)
    sheet("fall_side", "Fall", (0, 8, 17, 24, 29, 36), 90, 2, 3.0, (0, 0.5, 0.6), cols=3)
    scene.render.resolution_x = scene.render.resolution_y = 700
    anim.show("Walk", 0)
    aim(cam, target, 40, 55, 2.3)
    render(os.path.join(folder, "walk_game_f00_large.png"))
    aim(cam, target, 140, 40, 2.3)
    render(os.path.join(folder, "walk_back_f00.png"))
    aim(cam, (0, 0.4, 1.3), 25, 10, 0.9)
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
    print("M63 troll mesh:", mesh_report(builder, obj))
    anim = Animator(rig, obj)
    build_clips(anim, builder)
    for name, rep in anim.report.items():
        rep = dict(rep)
        zs = rep.pop("zmin")
        print("M63 troll clip %s: zmin range %.4f .. %.4f last %.4f %s" % (name, min(zs), max(zs), zs[-1], rep))
    print("M63 troll STRIDE per Walk cycle: %.3f units (%.5f per frame)" % (STRIDE, STRIDE / WALK_FRAMES))
    if do_export:
        export_glb(out)
        print("M63 troll wrote %s (%d bytes)" % (out, os.path.getsize(out)))
    if preview:
        previews(anim, preview)
        print("M63 troll previews in", preview)


if __name__ == "__main__":
    main()
