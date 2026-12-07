"""M63: rigged, animated Goblin Collector in the bold figure style, built by
script, exported as .glb. It replaces the milestone 60 spike model
(m60_goblin.py), which is kept as it was.

Run headless from the repo root:

    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup \
        -P scripts/art/m63_goblin.py -- [--out PATH] [--preview DIR] [--no-export]

Default output: assets/art-3d/goblin.glb

The Goblin is the basic enemy and the unit every other enemy is sized against.
It keeps the spike's contract and follows the bold figure style of the Wolf,
the Shieldbearer and the Troll: big, few masses, a dark body with light,
saturated accents. A big bright green head with huge leaf ears, yellow eyes and
a long nose; a chunky dark plum jerkin with a scarlet scarf and a brass
buckle; big green mitts; short dark trousers and big boots with orange cuffs.
Over its left shoulder it carries a big dark loot sack, gold coins showing at
the neck, which gives a dark mass behind the head from the game camera; in
its right fist a broad pale cleaver.

Contract (Blender space): Z up, faces and walks toward +Y, feet on Z=0,
centred on the origin, 1.0 unit to the top of the head, ear tips no higher
than 1.12. Exported Y up (faces -Z). One armature "GoblinRig", one skinned
mesh "Goblin", one material "GoblinMat" coloured by the vertex colour
attribute "Col" (COLOR_0). 20 joints.
Clips at 30 fps, one key per frame: "Walk" 1.0 s loop in place, "Hit" 0.3 s,
"Fall" 0.8 s (knees buckle and it pitches forward onto its face, chin on the
ground, the sack on its back; the last frame lies on the ground and can be held).

STRIDE: the body must travel 1.1 Blender units per Walk cycle for planted feet
not to slide (a planted foot moves backward at STRIDE / 30 units per frame).

Side naming: the Goblin faces +Y, so its right is +X (".R") and left is -X (".L").
"""

import sys

sys.dont_write_bytecode = True

import os  # noqa: E402
from math import cos, pi, radians, sin, sqrt  # noqa: E402

import bpy  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Euler, Matrix, Quaternion, Vector  # noqa: E402

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DEFAULT_OUT = os.path.join(ROOT_DIR, "assets", "art-3d", "goblin.glb")

FPS = 30
STRIDE = 1.1           # Blender units travelled per Walk cycle
WALK_FRAMES = 30       # 1.0 s
HIT_FRAMES = 9         # 0.3 s
FALL_FRAMES = 24       # 0.8 s

X = Vector((1, 0, 0))
Y = Vector((0, 1, 0))
Z = Vector((0, 0, 1))


def srgb_hex(code):
    def lin(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    code = code.lstrip("#")
    return tuple(lin(int(code[i:i + 2], 16) / 255) for i in (0, 2, 4)) + (1.0,)


# Palette. The ground is mid-green grass and a light tan road, lit warm by day
# and dim blue by night. The skin is a light, yellow-leaning green, clearly
# lighter and more saturated than the grass; everything else large is dark
# (plum jerkin, slate trousers, dark boots, a dark sack), and the accents are
# light and saturated: scarlet scarf, yellow eyes, brass buckle, gold coins,
# orange boot cuffs and bracers, the pale cleaver.
PAL = {
    "skin": srgb_hex("#A8E03C"),
    "skin_hi": srgb_hex("#C4F25A"),    # nose, knuckles
    "skin_dk": srgb_hex("#6E9E22"),    # ear rims
    "ear": srgb_hex("#FF8A5C"),        # inside the ears
    "eye": srgb_hex("#FFE14A"),
    "ink": srgb_hex("#10161A"),
    "brow": srgb_hex("#2A3A12"),
    "tooth": srgb_hex("#FFF1CF"),
    "jerkin": srgb_hex("#43204E"),     # dark plum
    "jerkin_dk": srgb_hex("#2C1434"),
    "scarlet": srgb_hex("#E3262B"),
    "belt": srgb_hex("#2A1A12"),
    "brass": srgb_hex("#FFC23A"),
    "trousers": srgb_hex("#2C2934"),
    "boot": srgb_hex("#33241D"),
    "cuff": srgb_hex("#F07A22"),
    "sack": srgb_hex("#4A2A22"),       # dark red-brown
    "sack_dk": srgb_hex("#2E1A15"),
    "gold": srgb_hex("#FFC93C"),
    "wood": srgb_hex("#3A2418"),
    "steel": srgb_hex("#E3EBF2"),
    "steel_dk": srgb_hex("#9AA8B4"),
}

# ---------------------------------------------------------------- skeleton

L1 = 0.21              # thigh length
L2 = 0.21              # shin length
FOOT_X = 0.115
ANKLE_H = 0.055
HIP = Vector((0, -0.03, 0.38))      # hip joint (x added per side)
ANKLE_Y = -0.03
HEEL = 0.065           # sole pivot behind the ankle
TOE = 0.180            # sole pivot ahead of the ankle
FOOT_Y0 = -0.01        # centre of the foot's fore-aft travel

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


# Cleaver in the right fist: grip point, the handle's direction (forward and
# up) and the blade's breadth direction (outward, so the high camera sees it flat).
GRIP = Vector((0.300, 0.195, 0.290))
CLEAVER_DIR = Vector((0.0, 0.62, 0.78)).normalized()
CLEAVER_ACROSS = Vector((1.0, 0.0, 0.0))

# The sack hangs behind the back; its neck comes up over the left shoulder
# into the left fist.
SACK_C = Vector((-0.06, -0.255, 0.600))
SACK_R = Vector((0.205, 0.165, 0.215))
SACK_FIST = Vector((-0.235, -0.095, 0.860))

HEAD_C = Vector((0, 0.115, 0.800))
HEAD_R = Vector((0.222, 0.196, 0.200))


def rest_points():
    heads, tails, parents = {}, {}, {}

    def bone(name, head, tail, parent):
        heads[name], tails[name], parents[name] = Vector(head), Vector(tail), parent

    bone("root", (0, 0, 0), (0, 0.12, 0), None)
    bone("hips", (0, -0.03, 0.40), (0, -0.03, 0.48), "root")
    bone("spine", (0, -0.03, 0.48), (0, -0.01, 0.58), "hips")
    bone("chest", (0, -0.01, 0.58), (0, 0.03, 0.70), "spine")
    bone("head", (0, 0.06, 0.70), (0, 0.10, 0.96), "chest")
    arms = {"R": ((0.250, 0.010, 0.640), (0.315, 0.020, 0.460), (0.300, 0.150, 0.330), (0.300, 0.220, 0.270)),
            "L": ((-0.250, 0.010, 0.640), (-0.385, 0.070, 0.610), (-0.280, -0.035, 0.790), (-0.235, -0.095, 0.860))}
    for side in ("L", "R"):
        s = side_x(side)
        bone("ear." + side, (s * 0.190, 0.090, 0.840), (s * 0.480, 0.000, 1.060), "head")
        sh, el, wr, hd = (Vector(p) for p in arms[side])
        bone("upper_arm." + side, sh, el, "chest")
        bone("forearm." + side, el, wr, "upper_arm." + side)
        bone("hand." + side, wr, hd, "forearm." + side)
        hip = Vector((s * FOOT_X, HIP.y, HIP.z))
        ankle = Vector((s * FOOT_X, ANKLE_Y, ANKLE_H))
        knee = ik_knee(hip, ankle)
        bone("thigh." + side, hip, knee, "hips")
        bone("shin." + side, knee, ankle, "thigh." + side)
        bone("foot." + side, ankle, (s * FOOT_X, ANKLE_Y + 0.16, 0.025), "shin." + side)
    # The sack hangs from the left fist.
    bone("sack", SACK_FIST, SACK_C, "hand.L")
    return heads, tails, parents


HEAD, TAIL, PARENT = rest_points()
IK_STRETCH[0] = 0.0
ORDER = list(HEAD.keys())
FREE = ("hips",)       # children of the root keyed with a location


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

    def ball(self, part, centre, radii, col, w, seg=8, rings=5, rot=None, fn=None):
        """UV ellipsoid; fn(unit_dir) -> position overrides the plain ellipsoid.
        col may be a function (unit_dir) -> colour."""
        centre = Vector(centre)
        radii = Vector(radii) if not isinstance(radii, (int, float)) else Vector((radii,) * 3)

        def place(d):
            if fn:
                return fn(d)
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

    def slab(self, part, outline, normal, half, col, w, rim=None):
        """A flat plate: a convex outline (points in its mid plane) extruded
        half each way along normal. rim colours the edge band."""
        n = len(outline)
        normal = Vector(normal).normalized()
        centre = sum((Vector(p) for p in outline), Vector()) / n
        front = [self.vert(Vector(p) + normal * half, col, w, part) for p in outline]
        back = [self.vert(Vector(p) - normal * half, col, w, part) for p in outline]
        self.face(front, normal)
        self.face(back, -normal)
        ef = [self.vert(Vector(p) + normal * half, rim or col, w, part) for p in outline]
        eb = [self.vert(Vector(p) - normal * half, rim or col, w, part) for p in outline]
        for j in range(n):
            k = (j + 1) % n
            mid = (Vector(outline[j]) + Vector(outline[k])) / 2 - centre
            mid -= normal * mid.dot(normal)
            self.face([ef[j], ef[k], eb[k], eb[j]], mid)


def lerp(a, b, t):
    return a + (b - a) * t


# Trunk cross-sections, bottom to top: centre, (half width, half depth), weights.
# A stocky jerkin, pear-shaped, its skirt flaring over the hips.
TRUNK = [
    ((0, -0.035, 0.265), (0.200, 0.170), {"hips": 1}),
    ((0, -0.035, 0.290), (0.212, 0.180), {"hips": 1}),
    ((0, -0.035, 0.400), (0.210, 0.172), {"hips": 1}),
    ((0, -0.025, 0.500), (0.222, 0.180), {"hips": 0.5, "spine": 0.5}),
    ((0, -0.010, 0.580), (0.238, 0.185), {"spine": 0.5, "chest": 0.5}),
    ((0, 0.005, 0.650), (0.228, 0.172), {"chest": 1}),
    ((0, 0.020, 0.700), (0.160, 0.130), {"chest": 1}),
    ((0, 0.030, 0.725), (0.080, 0.070), {"chest": 1}),
]


def head_pt(d, push=1.0):
    """Head surface: a broad ellipsoid, pinched toward a jutting chin."""
    d = Vector(d).normalized()
    taper = 1 - 0.22 * max(0.0, -d.z)
    return HEAD_C + Vector((HEAD_R.x * d.x * taper, HEAD_R.y * d.y * taper + 0.035 * max(0.0, -d.z),
                            HEAD_R.z * d.z)) * push


def face_dir(az, el):
    """Direction from the head centre; az 0 = straight ahead (+Y), + toward +X."""
    az, el = radians(az), radians(el)
    return Vector((sin(az) * cos(el), cos(az) * cos(el), sin(el)))


def build_geometry():
    b = Builder()

    # Trunk: dark jerkin with a darker hem.
    def trunk_col(i, a):
        return "jerkin_dk" if i <= 1 else "jerkin"

    b.tube("trunk", [r[0] for r in TRUNK], [r[1] for r in TRUNK], trunk_col, [r[2] for r in TRUNK], sides=14)
    # Belt with a big brass buckle.
    b.tube("belt", [(0, -0.030, 0.405), (0, -0.030, 0.455)], [(0.222, 0.184), (0.226, 0.187)], "belt",
           {"hips": 1}, sides=14, caps=(False, False))
    b.ball("buckle", (0, 0.158, 0.430), (0.060, 0.022, 0.048), "brass", {"hips": 1}, seg=6, rings=3)
    # Scarlet scarf round the neck, a knot at the front right.
    cw = {"chest": 1}
    b.tube("scarf", [(0, 0.030, 0.665), (0, 0.035, 0.735)], [(0.200, 0.160), (0.150, 0.125)], "scarlet", cw,
           sides=12, caps=(False, False))
    b.ball("scarf", (0.070, 0.175, 0.680), (0.060, 0.045, 0.050), "scarlet", cw, seg=6, rings=4)
    b.tube("scarf_end", [(0.080, 0.195, 0.660), (0.105, 0.215, 0.590), (0.120, 0.215, 0.540)],
           [(0.045, 0.016), (0.042, 0.016), (0.036, 0.014)], "scarlet", cw, sides=4, hint=X)

    # Head: big, broad, bright.
    hw = {"head": 1}
    b.ball("head", HEAD_C, HEAD_R, "skin", hw, seg=16, rings=9, fn=head_pt)
    for s in (-1, 1):
        b.ball("eye", head_pt(face_dir(s * 28, 13), 0.92), (0.064, 0.040, 0.062), "eye", hw, seg=8, rings=5)
        b.ball("pupil", head_pt(face_dir(s * 25, 12), 1.08), (0.024, 0.016, 0.030), "ink", hw, seg=6, rings=4)
        b.tube("brow", [head_pt(face_dir(s * 6, 26), 1.03), head_pt(face_dir(s * 28, 36), 1.07),
                        head_pt(face_dir(s * 52, 34), 1.02)],
               [(0.026, 0.026), (0.030, 0.030), (0.016, 0.016)], "brow", hw, sides=5, hint=Z)
    b.tube("nose", [(0, 0.290, 0.810), (0, 0.380, 0.805), (0, 0.460, 0.775), (0, 0.515, 0.715)],
           [0.056, 0.058, 0.044, 0.012], "skin_hi", hw, sides=6)
    mouth = [head_pt(face_dir(az, -30 + 7 * abs(az) / 45), 1.01) for az in (-45, -22, 0, 22, 45)]
    b.tube("mouth", mouth, [(0.008, 0.012), (0.012, 0.018), (0.012, 0.020), (0.012, 0.018), (0.008, 0.012)],
           "ink", hw, sides=4, hint=Z)
    for az in (-18, 18):
        tooth = head_pt(face_dir(az, -27), 1.035)
        b.tube("tooth", [tooth + Vector((0, 0, -0.014)), tooth + Vector((0, 0.004, 0.036))], [0.017, 0.003], "tooth",
               hw, sides=4)

    # Ears: big flat leaves, sweeping out and up, orange inside, a dark rim at the tip.
    for side in ("L", "R"):
        s = side_x(side)
        ew = {"ear." + side: 1}
        base = Vector((s * 0.190, 0.095, 0.840))
        offs = [(0, 0, 0), (0.08, -0.022, 0.050), (0.165, -0.050, 0.105), (0.240, -0.075, 0.160),
                (0.300, -0.100, 0.215)]
        path = [base + Vector((s * o[0], o[1], o[2])) for o in offs]
        wide = Vector((0, -0.55, 0.83))
        b.tube("ear", path, [(0.055, 0.026), (0.112, 0.028), (0.098, 0.024), (0.055, 0.016), (0.008, 0.006)],
               ["skin", "skin", "skin", "skin", "skin_dk"], [{"head": 0.7, "ear." + side: 0.3}] + [ew] * 4,
               sides=6, hint=wide)
        t = (path[-1] - path[0]).normalized()
        u = (wide - wide.dot(t) * t).normalized()
        front = t.cross(u)
        if front.dot(Vector((0, 1, 1))) < 0:
            front = -front
        b.tube("ear_inner", [p + front * 0.020 for p in path[1:4]],
               [(0.072, 0.012), (0.066, 0.010), (0.030, 0.006)], "ear", ew, sides=4, hint=wide)

    # Arms: dark sleeves, green forearms, orange bracers, big green mitts.
    for side in ("L", "R"):
        s = side_x(side)
        ua, fa, hn = "upper_arm." + side, "forearm." + side, "hand." + side
        sh, el, wr, hd = HEAD[ua], HEAD[fa], HEAD[hn], TAIL[hn]
        pts = [sh + Vector((-s * 0.03, 0, 0.02)), sh, lerp(sh, el, 0.55), el, el, lerp(el, wr, 0.5),
               lerp(el, wr, 0.62), lerp(el, wr, 0.62), wr]
        rad = [0.070, 0.086, 0.078, 0.070, 0.060, 0.058, 0.058, 0.068, 0.066]
        col = ["jerkin"] * 4 + ["skin"] * 3 + ["cuff"] * 2
        wts = [{"chest": 0.5, ua: 0.5}, {ua: 1}, {ua: 1}, {ua: 0.5, fa: 0.5}, {ua: 0.5, fa: 0.5}, {fa: 1},
               {fa: 1}, {fa: 1}, {fa: 0.6, hn: 0.4}]
        b.tube("arm", pts, rad, col, wts, sides=8, hint=X)
        palm = lerp(wr, hd, 0.5)
        axis = (hd - wr).normalized()
        rot = axis.to_track_quat("Z", "Y").to_matrix()
        b.ball("hand", palm, (0.080, 0.078, 0.084), "skin", {hn: 1}, seg=8, rings=5, rot=rot)
        thumb = palm + Vector((-s * 0.060, 0.045, 0.020)) if side == "R" else palm + Vector((s * -0.050, 0.055, 0.0))
        b.ball("thumb", thumb, (0.032, 0.030, 0.036), "skin_hi", {hn: 1}, seg=6, rings=4, rot=rot)

    # Legs: short dark trousers, orange boot cuffs, big boots.
    for side in ("L", "R"):
        s = side_x(side)
        th, shn, ft = "thigh." + side, "shin." + side, "foot." + side
        hip, knee, ankle = HEAD[th], HEAD[shn], HEAD[ft]
        pts = [hip + Vector((0, 0, 0.05)), hip, lerp(hip, knee, 0.5), knee, lerp(knee, ankle, 0.40),
               lerp(knee, ankle, 0.40), lerp(knee, ankle, 0.58), lerp(knee, ankle, 0.58),
               ankle + Vector((0, 0, -0.01))]
        rad = [0.092, 0.095, 0.088, 0.078, 0.072, 0.088, 0.088, 0.076, 0.070]
        cols = ["trousers"] * 5 + ["cuff"] * 2 + ["boot"] * 2
        wts = [{"hips": 0.5, th: 0.5}, {th: 1}, {th: 1}, {th: 0.5, shn: 0.5}, {shn: 1}, {shn: 1}, {shn: 1},
               {shn: 1}, {shn: 0.6, ft: 0.4}]
        b.tube("leg", pts, rad, cols, wts, sides=8, hint=X, caps=(False, False))
        # Boot: sole flat on Z=0 from behind the heel to the toe pivot, toe turned up.
        rows = [(-0.080, 0.042, 0.050, 0.032), (-0.062, 0.058, 0.074, 0.058), (0.010, 0.064, 0.086, 0.064),
                (0.105, 0.048, 0.088, 0.048), (0.175, 0.040, 0.072, 0.040), (0.205, 0.050, 0.042, 0.026)]
        b.tube("boot_" + side, [(s * FOOT_X, ANKLE_Y + y, cz) for y, cz, _, _ in rows],
               [(rx, rz) for _, _, rx, rz in rows], "boot", {ft: 1}, sides=8, hint=X, fixed_t=Y)

    # Loot sack on the back, its neck over the left shoulder into the left fist,
    # gold coins showing at the mouth.
    sw = {"sack": 1}

    def sack_col(d):
        return "sack_dk" if d.z < -0.55 else "sack"

    b.ball("sack", SACK_C, SACK_R, sack_col, sw, seg=10, rings=6)
    top = SACK_C + Vector((-0.02, 0.03, SACK_R.z * 0.85))
    neck = [top, lerp(top, SACK_FIST, 0.45) + Vector((0, 0, 0.03)), SACK_FIST + Vector((0.0, -0.01, -0.02)),
            SACK_FIST + Vector((0.0, 0.01, 0.05)), SACK_FIST + Vector((0.0, 0.015, 0.075))]
    b.tube("sack_neck", neck, [0.095, 0.060, 0.050, 0.060, 0.074], ["sack", "sack", "sack", "sack", "sack"],
           sw, sides=8, hint=X,
           caps=(False, False))
    b.ball("sack_tie", lerp(top, SACK_FIST, 0.45) + Vector((0, 0, 0.03)), (0.072, 0.072, 0.030), "scarlet", sw,
           seg=8, rings=3, rot=(SACK_FIST - top).normalized().to_track_quat("Z", "Y").to_matrix())
    b.ball("coins", SACK_FIST + Vector((0.0, 0.015, 0.080)), (0.070, 0.070, 0.040), "gold", sw,
           seg=8, rings=4)
    b.ball("coins", SACK_FIST + Vector((0.040, 0.050, 0.120)), (0.030, 0.012, 0.030), "gold", sw,
           seg=6, rings=3)

    # Cleaver: dark handle with a brass pommel, a broad pale blade.
    cw = {"hand.R": 1}
    d, ac = CLEAVER_DIR, CLEAVER_ACROSS

    def cp(t, a=0.0):
        return GRIP + d * t + ac * a

    b.tube("cleaver_handle", [cp(-0.090), cp(-0.070), cp(-0.070), cp(0.110)], [0.030, 0.030, 0.022, 0.022],
           ["brass", "brass", "wood", "wood"], cw, sides=6, hint=X)
    normal = d.cross(ac)
    outline = [cp(0.100, -0.045), cp(0.100, 0.040), cp(0.130, 0.120), cp(0.370, 0.145), cp(0.395, 0.070),
               cp(0.370, -0.040)]
    b.slab("cleaver", outline, normal, 0.014, "steel", cw, rim="steel_dk")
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
    arm = bpy.data.armatures.new("GoblinRig")
    rig = bpy.data.objects.new("GoblinRig", arm)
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
    mesh = bpy.data.meshes.new("Goblin")
    mesh.from_pydata(b.v, [], b.f)
    mesh.update()
    for poly in mesh.polygons:
        poly.use_smooth = True
    attr = mesh.color_attributes.new("Col", "FLOAT_COLOR", "POINT")
    attr.data.foreach_set("color", [x for c in b.c for x in c])
    mesh.color_attributes.active_color = attr
    mesh.color_attributes.render_color_index = 0

    mat = bpy.data.materials.new("GoblinMat")
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    bsdf = nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = 0.8
    bsdf.inputs["Metallic"].default_value = 0.0
    col = nodes.new("ShaderNodeVertexColor")
    col.layer_name = "Col"
    mat.node_tree.links.new(col.outputs["Color"], bsdf.inputs["Base Color"])
    mesh.materials.append(mat)

    obj = bpy.data.objects.new("Goblin", mesh)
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
    return Solved(quats, {b: pos[b] - HEAD[b] for b in FREE})


# ---------------------------------------------------------------- clips


def smooth(t):
    t = min(max(t, 0.0), 1.0)
    return t * t * (3 - 2 * t)


def walk_foot(ph):
    """Sole target for a foot whose stance starts at phase 0 and lasts half a cycle."""
    ph %= 1.0
    if ph < 0.5:
        u = ph / 0.5
        y = FOOT_Y0 + STRIDE / 4 - STRIDE * ph          # constant backward speed
        if u < 0.16:
            return (y, 0.0, 16 * (1 - u / 0.16), -HEEL)  # heel strike, toe coming down
        if u > 0.62:
            return (y, 0.0, -40 * smooth((u - 0.62) / 0.38), TOE)  # heel peels off
        return (y, 0.0, 0.0, 0.0)
    u = (ph - 0.5) / 0.5
    p0, p1, m = -STRIDE / 4, STRIDE / 4, -STRIDE / 2
    h00, h10 = 2 * u ** 3 - 3 * u ** 2 + 1, u ** 3 - 2 * u ** 2 + u
    h01, h11 = -2 * u ** 3 + 3 * u ** 2, u ** 3 - u ** 2
    y = FOOT_Y0 + h00 * p0 + h10 * m + h01 * p1 + h11 * m
    lift = 0.095 * sin(pi * u) ** 1.3
    w = smooth(u)
    return (y, lift, lerp(-40, 16, w), lerp(TOE, -HEEL, w))


def walk_pose(ph):
    c1, s1 = cos(2 * pi * ph), sin(2 * pi * ph)

    def c1l(lag):
        return cos(2 * pi * (ph - lag))

    def c2(lag):
        return cos(4 * pi * (ph - lag))

    # Left foot plants at 0, right at 0.5. A hunched, scurrying trot: the body
    # bobs twice a cycle, the ears flap, the sack bounces on the back, the
    # cleaver arm swings and the sack arm stays up.
    P = {
        "hips_t": (-0.022 * s1, 0.0, 0.002 - 0.026 * c2(0.03)),
        "hips": (-5, 3.5 * s1, -9 * c1),
        "spine": (-5 - 3 * c2(0.08), -2 * s1, 5 * c1),
        "chest": (-4 - 2 * c2(0.12), -2 * s1, 8 * c1),
        "head": (10 + 5 * c2(0.16), 4 * sin(2 * pi * (ph - 0.1)), -6 * c1),
        "ear.R": (0, 3 + 9 * c2(0.22), -4 * c2(0.22)),
        "ear.L": (0, -3 - 9 * c2(0.22), 4 * c2(0.22)),
        "sack": (7 * c2(0.22), 3 * c1l(0.2), 0),
        "foot.L.ik": walk_foot(ph),
        "foot.R.ik": walk_foot(ph + 0.5),
    }
    swing = c1l(0.04)                     # right arm is forward when the left foot is
    P["upper_arm.R"] = (-2 + 30 * swing, -8, 0)
    P["forearm.R"] = (8 + 12 * c1l(0.10), 0, 0)
    P["hand.R"] = (4 + 10 * c1l(0.18), 0, 0)
    return P


def add_pose(P, delta, w):
    out = dict(P)
    for key, value in delta.items():
        base = out.get(key, (0,) * len(value))
        out[key] = tuple(a + w * d for a, d in zip(base, value))
    return out


HIT_DELTA = {
    "hips_t": (0.012, -0.055, -0.022),
    "hips": (7, 0, 6),
    "spine": (14, 3, 8),
    "chest": (12, 3, 8),
    "head": (24, 9, 16),
    "ear.R": (-10, -22, 0),
    "ear.L": (-10, 22, 0),
    "sack": (-14, 0, 0),
    "upper_arm.R": (-34, -42, 0),
    "upper_arm.L": (-8, 10, 0),
    "forearm.R": (6, 0, 0),
    "hand.R": (-24, 0, 0),
}
HIT_CURVE = [0.0, 0.62, 1.0, 0.86, 0.50, 0.14, -0.16, -0.12, -0.04, 0.0]


def fall_keys():
    base = walk_pose(0.0)
    lf, rf = base["foot.L.ik"], base["foot.R.ik"]

    def free(hips_t, hips, **bones):
        P = {"hips_t": hips_t, "hips": hips}
        P.update({k.replace("_L", ".L").replace("_R", ".R"): v for k, v in bones.items()})
        return P

    # Struck: it rocks back, the arms fly up, the sack swings.
    k1 = add_pose(base, {
        "hips_t": (0.0, -0.05, -0.02), "hips": (10, 0, 5), "spine": (8, 0, 0), "chest": (8, 0, 4),
        "head": (16, 0, 6), "sack": (-20, 0, 0), "ear.R": (0, -18, 0), "ear.L": (0, 18, 0),
        "upper_arm.R": (40, -30, 0), "forearm.R": (20, 0, 0), "upper_arm.L": (10, 20, 0),
    }, 1.0)
    k1["foot.L.ik"] = (lf[0] - 0.03, 0.05, 8, 0.0)
    k1["foot.R.ik"] = (rf[0], 0.0, 0, 0.0)
    # Knees buckle, it tips forward; the sack lifts off the back.
    k2 = free((0.0, 0.03, -0.12), (-34, 0, 4),
              spine=(-6, 0, 0), chest=(-6, 0, 0), head=(20, 0, 0), sack=(-40, 10, 0),
              ear_R=(0, 12, 0), ear_L=(0, -12, 0),
              upper_arm_R=(40, -36, 0), upper_arm_L=(30, 20, 0), forearm_R=(10, 0, 0), forearm_L=(-20, 0, 0),
              thigh_L=(50, 0, 0), shin_L=(-90, 0, 0), foot_L=(-30, 0, 0),
              thigh_R=(46, 0, 0), shin_R=(-86, 0, 0), foot_R=(-30, 0, 0))
    # Face down, arms flung out; the sack has rolled off to its left.
    k3 = free((0.0, 0.10, -0.25), (-84, 0, 6),
              spine=(-4, 0, 0), chest=(-2, 0, 0), head=(72, 0, -8), sack=(30, 0, 0),
              ear_R=(0, 20, 20), ear_L=(0, -20, -20),
              upper_arm_R=(-10, -60, 0), upper_arm_L=(0, 60, 0), forearm_R=(0, 0, 0), forearm_L=(10, 0, 0),
              hand_R=(50, 0, 0),
              thigh_L=(8, -6, 0), shin_L=(-24, 0, 0), foot_L=(-50, 0, 0),
              thigh_R=(6, 6, 0), shin_R=(-30, 0, 0), foot_R=(-50, 0, 0))
    k4 = free((0.0, 0.10, -0.26), (-88, 0, 8),
              spine=(-4, 0, 0), chest=(-2, 0, 0), head=(78, 0, -10), sack=(36, 0, 0),
              ear_R=(0, 16, 24), ear_L=(0, -16, -24),
              upper_arm_R=(-14, -64, 0), upper_arm_L=(-4, 64, 0), forearm_R=(0, 0, 0), forearm_L=(18, 0, 0),
              hand_R=(58, 0, 0),
              thigh_L=(6, -8, 0), shin_L=(-16, 0, 0), foot_L=(-46, 0, 0),
              thigh_R=(4, 8, 0), shin_R=(-20, 0, 0), foot_R=(-46, 0, 0))
    return [(0, base), (5, k1), (11, k2), (17, k3), (24, k4)]


FALL_IMPACT = 17       # body hits the ground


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

    # Walk
    IK_STRETCH[0] = 0.0
    coords = anim.bake("Walk", WALK_FRAMES, lambda f: anim.solve(walk_pose((f % WALK_FRAMES) / WALK_FRAMES)))
    step = STRIDE / WALK_FRAMES
    worst = 0.0
    planted = 0
    for side in ("L", "R"):
        sole = (part == "boot_" + side) & (rest[:, 2] < 0.012)
        for f0 in range(WALK_FRAMES):
            a, b = coords[f0], coords[f0 + 1]
            on = sole & (a[:, 2] < 0.004) & (b[:, 2] < 0.004)
            if on.any():
                planted += 1
                worst = max(worst, float(np.abs((a[on, 1] - b[on, 1]) - step).max()))
    lowf = [float(c[:, 2].min()) for c in coords]
    fl = int(np.argmin(lowf))
    ears = np.isin(part, ["ear", "ear_inner"])
    anim.report["Walk"]["lowest"] = (fl, str(part[int(np.argmin(coords[fl][:, 2]))]), round(lowf[fl], 4))
    anim.report["Walk"]["ear_top_max"] = round(max(float(c[ears, 2].max()) for c in coords), 4)
    anim.report["Walk"]["top_max"] = round(max(float(c[:, 2].max()) for c in coords), 4)
    # The same, counting only sole points flat on the ground (not rolling on the heel or toe).
    flat = 0.0
    for side in ("L", "R"):
        sole = (part == "boot_" + side) & (rest[:, 2] < 0.012)
        for f0 in range(WALK_FRAMES):
            a, b = coords[f0], coords[f0 + 1]
            on = sole & (a[:, 2] < 0.0005) & (b[:, 2] < 0.0005)
            if on.any():
                flat = max(flat, float(np.abs((a[on, 1] - b[on, 1]) - step).max()))
    anim.report["Walk"]["slide_flat"] = flat
    anim.report["Walk"].update(slide=worst, planted_frames=planted, ik_reach=IK_STRETCH[0],
                               loop_error=float(np.abs(coords[0] - coords[-1]).max()))

    # Hit: a flinch layered on the first Walk frame, feet stay planted by IK.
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
        if f == 0:
            return 0.0
        low = float(co[:, 2].min())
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
    inward = [n for n, x in vol.items() if x <= 0 and n not in ("belt", "scarf", "sack_neck", "leg")]
    trunk = v[part == "trunk"]
    ears = v[np.isin(part, ["ear", "ear_inner"])]
    return {"triangles": tris, "vertices": len(v), "joints": len(ORDER),
            "top": round(float(v[:, 2].max()), 4), "head_top": round(float(v[part == "head", 2].max()), 4),
            "ear_top": round(float(ears[:, 2].max()), 4),
            "ear_span": round(float(ears[:, 0].max() - ears[:, 0].min()), 4),
            "body_centre_z": round(float((trunk[:, 2].min() + trunk[:, 2].max()) / 2), 4),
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
    """azimuth 0 = in front of the Goblin (+Y), positive toward +X."""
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
    target = (0, 0.05, 0.52)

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
    sheet("walk_game", "Walk", walk, 40, 55, 1.7)
    sheet("walk_side", "Walk", walk, 90, 2, 1.6)
    sheet("walk_back", "Walk", walk[:4], 215, 50, 1.7)
    sheet("walk_front", "Walk", walk[:4], 0, 4, 1.6)
    sheet("hit_game", "Hit", (0, 2, 4, 9), 40, 55, 1.7)
    sheet("hit_side", "Hit", (0, 2, 4, 9), 90, 2, 1.6)
    fall = (0, 5, 8, 11, 14, 17, 20, 24)
    sheet("fall_game", "Fall", fall, 40, 55, 2.1, (0, 0.3, 0.35))
    sheet("fall_side", "Fall", fall, 90, 2, 2.1, (0, 0.3, 0.35))
    scene.render.resolution_x = scene.render.resolution_y = 700
    anim.show("Walk", 0)
    aim(cam, target, 40, 55, 1.5)
    render(os.path.join(folder, "walk_game_f00_large.png"))
    aim(cam, (0, 0.15, 0.82), 20, 12, 0.85)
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
    print("M63 goblin mesh:", mesh_report(builder, obj))
    anim = Animator(rig, obj)
    build_clips(anim, builder)
    for name, rep in anim.report.items():
        rep = dict(rep)
        zs = rep.pop("zmin")
        print("M63 goblin clip %s: zmin range %.4f .. %.4f last %.4f %s" % (name, min(zs), max(zs), zs[-1], rep))
    print("M63 goblin STRIDE per Walk cycle: %.3f units (%.5f per frame)" % (STRIDE, STRIDE / WALK_FRAMES))
    if do_export:
        export_glb(out)
        print("M63 goblin wrote %s (%d bytes)" % (out, os.path.getsize(out)))
    if preview:
        previews(anim, preview)
        print("M63 goblin previews in", preview)


if __name__ == "__main__":
    main()
