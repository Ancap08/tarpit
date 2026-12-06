"""M60 3D spike: rigged, animated Goblin Collector, built by script, exported as .glb.

Run headless from the repo root:

    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup \
        -P scripts/art/m60_goblin.py -- [--out PATH] [--preview DIR] [--no-export]

Default output: assets/art-3d/goblin.glb

Contract (Blender space): Z up, faces and walks toward +Y, feet on Z=0, centred
on the origin, 1.0 unit to the top of the head. Exported Y up (faces -Z).
One armature "GoblinRig", one skinned mesh "Goblin", one material "GoblinMat"
coloured by the vertex colour attribute "Col" (COLOR_0).
Clips at 30 fps: "Walk" 1.0 s loop in place, "Hit" 0.3 s, "Fall" 0.8 s.

STRIDE: the body must travel 1.1 Blender units per Walk cycle for planted feet
not to slide (a planted foot moves backward at STRIDE / 30 units per frame).

Side naming: the Goblin faces +Y, so its right is +X (".R") and left is -X (".L").
"""

import os
import sys
from math import asin, cos, degrees, pi, radians, sin, sqrt

import bpy
import numpy as np
from mathutils import Euler, Matrix, Quaternion, Vector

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


# Palette of the existing Goblin Collector (scripts/art/goblin.py) plus coin gold.
PAL = {
    "skin": srgb_hex("#A7C644"),
    "nose": srgb_hex("#BDD554"),
    "ear": srgb_hex("#BC815A"),
    "brow": srgb_hex("#3C4C21"),
    "eye": srgb_hex("#F5E8AD"),
    "ink": srgb_hex("#29211D"),
    "cloth": srgb_hex("#592D50"),
    "scarf": srgb_hex("#B63F43"),
    "boot": srgb_hex("#49382E"),
    "cuff": srgb_hex("#78563E"),
    "gold": srgb_hex("#DCA759"),
}

# ---------------------------------------------------------------- skeleton

L1 = 0.21              # thigh length
L2 = 0.21              # shin length
FOOT_X = 0.10
ANKLE_H = 0.05
HIP = Vector((0, -0.03, 0.38))      # hip joint (x added per side)
ANKLE_Y = -0.03
HEEL = 0.05            # sole pivot behind the ankle
TOE = 0.145            # sole pivot ahead of the ankle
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


def rest_points():
    heads, tails, parents = {}, {}, {}

    def bone(name, head, tail, parent):
        heads[name], tails[name], parents[name] = Vector(head), Vector(tail), parent

    bone("root", (0, 0, 0), (0, 0, 0.12), None)
    bone("hips", (0, -0.03, 0.40), (0, -0.03, 0.47), "root")
    bone("spine", (0, -0.03, 0.44), (0, 0.02, 0.55), "hips")
    bone("chest", (0, 0.02, 0.55), (0, 0.10, 0.68), "spine")
    bone("head", (0, 0.11, 0.69), (0, 0.13, 0.90), "chest")
    bone("scarf", (0, -0.07, 0.70), (0, -0.27, 0.60), "chest")
    bone("bag", (-0.15, -0.13, 0.47), (-0.16, -0.16, 0.33), "hips")
    for side in ("L", "R"):
        s = side_x(side)
        bone("ear." + side, (s * 0.15, 0.13, 0.875), (s * 0.46, 0.02, 1.01), "head")
        sh = Vector((s * 0.20, 0.07, 0.65))
        el = Vector((s * 0.25, 0.02, 0.45))
        wr = Vector((s * 0.25, 0.13, 0.27))
        hd = Vector((s * 0.24, 0.17, 0.17))
        bone("upper_arm." + side, sh, el, "chest")
        bone("forearm." + side, el, wr, "upper_arm." + side)
        bone("hand." + side, wr, hd, "forearm." + side)
        hip = Vector((s * FOOT_X, HIP.y, HIP.z))
        ankle = Vector((s * FOOT_X, ANKLE_Y, ANKLE_H))
        knee = ik_knee(hip, ankle)
        bone("thigh." + side, hip, knee, "hips")
        bone("shin." + side, knee, ankle, "thigh." + side)
        bone("foot." + side, ankle, (s * FOOT_X, ANKLE_Y + 0.15, 0.02), "shin." + side)
    return heads, tails, parents


HEAD, TAIL, PARENT = rest_points()
IK_STRETCH[0] = 0.0
ORDER = list(HEAD.keys())  # parents are always declared before children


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

    def tube(self, part, pts, radii, cols, wts, sides=8, hint=X, caps=(True, True), fixed_t=None):
        """Sweep ellipses (ru along hint, rv across) along pts. Repeat a point
        for a hard colour edge."""
        n = len(pts)
        pts = [Vector(p) for p in pts]
        if not isinstance(cols, (list, tuple)):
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
                ring.append(self.vert(p + u * (ru * cos(a)) + v * (rv * sin(a)), cols[i], wts[i], part))
            rings.append(ring)
        for i in range(n - 1):
            if (pts[i + 1] - pts[i]).length < 1e-6:
                continue
            a, b = rings[i], rings[i + 1]
            for j in range(sides):
                k = (j + 1) % sides
                self.f.append((a[j], a[k], b[k], b[j]))
        if caps[0]:
            c = self.vert(pts[0], cols[0], wts[0], part)
            for j in range(sides):
                self.f.append((c, rings[0][(j + 1) % sides], rings[0][j]))
        if caps[1]:
            c = self.vert(pts[-1], cols[-1], wts[-1], part)
            for j in range(sides):
                self.f.append((c, rings[-1][j], rings[-1][(j + 1) % sides]))

    def ball(self, part, centre, radii, col, w, seg=8, rings=5, rot=None, fn=None):
        """UV ellipsoid; fn(unit_dir) -> position overrides the plain ellipsoid."""
        centre = Vector(centre)
        radii = Vector(radii) if not isinstance(radii, (int, float)) else Vector((radii,) * 3)

        def place(d):
            if fn:
                return fn(d)
            p = Vector((d.x * radii.x, d.y * radii.y, d.z * radii.z))
            if rot is not None:
                p = rot @ p
            return centre + p

        top = self.vert(place(Vector((0, 0, 1))), col, w, part)
        rows = []
        for i in range(1, rings):
            th = pi * i / rings
            rows.append([
                self.vert(place(Vector((sin(th) * cos(2 * pi * j / seg), sin(th) * sin(2 * pi * j / seg), cos(th)))),
                          col, w, part)
                for j in range(seg)
            ])
        bot = self.vert(place(Vector((0, 0, -1))), col, w, part)
        for j in range(seg):
            k = (j + 1) % seg
            self.f.append((top, rows[0][j], rows[0][k]))
            self.f.append((bot, rows[-1][k], rows[-1][j]))
            for i in range(len(rows) - 1):
                self.f.append((rows[i][j], rows[i + 1][j], rows[i + 1][k], rows[i][k]))


def lerp(a, b, t):
    return a + (b - a) * t


# Torso cross-sections, bottom to top: centre, (half width, half depth), colour, weights.
TORSO = [
    ((0, -0.040, 0.310), (0.170, 0.140), "cloth", {"hips": 1}),
    ((0, -0.040, 0.390), (0.155, 0.125), "cloth", {"hips": 1}),
    ((0, -0.035, 0.430), (0.150, 0.120), "cloth", {"hips": 0.7, "spine": 0.3}),
    ((0, -0.035, 0.430), (0.160, 0.130), "cuff", {"hips": 0.7, "spine": 0.3}),
    ((0, -0.030, 0.468), (0.160, 0.130), "cuff", {"hips": 0.4, "spine": 0.6}),
    ((0, -0.030, 0.468), (0.150, 0.120), "cloth", {"hips": 0.4, "spine": 0.6}),
    ((0, 0.000, 0.530), (0.165, 0.138), "cloth", {"spine": 0.6, "chest": 0.4}),
    ((0, 0.030, 0.600), (0.190, 0.158), "cloth", {"chest": 1}),
    ((0, 0.060, 0.670), (0.172, 0.140), "cloth", {"chest": 1}),
    ((0, 0.090, 0.715), (0.090, 0.085), "cloth", {"chest": 1}),
]


def torso_at(z):
    rows = [TORSO[i] for i in (0, 1, 2, 5, 6, 7, 8, 9)]
    for a, b in zip(rows, rows[1:]):
        if a[0][2] <= z <= b[0][2]:
            t = (z - a[0][2]) / (b[0][2] - a[0][2])
            centre = lerp(Vector(a[0]), Vector(b[0]), t)
            return centre, lerp(a[1][0], b[1][0], t), lerp(a[1][1], b[1][1], t), (a[3] if t < 0.5 else b[3])
    raise ValueError(z)


HEAD_C = Vector((0, 0.17, 0.838))
HEAD_R = Vector((0.195, 0.175, 0.162))


def head_pt(d, push=1.0):
    """Head surface: an ellipsoid pinched toward the chin."""
    d = Vector(d).normalized()
    taper = 1 - 0.28 * max(0.0, -d.z)
    return HEAD_C + Vector((HEAD_R.x * d.x * taper, HEAD_R.y * d.y * taper + 0.03 * max(0.0, -d.z), HEAD_R.z * d.z)) * push


def face_dir(az, el):
    """Direction from the head centre; az 0 = straight ahead (+Y), + toward +X."""
    az, el = radians(az), radians(el)
    return Vector((sin(az) * cos(el), cos(az) * cos(el), sin(el)))


def build_geometry():
    b = Builder()

    # Torso: tunic with a flared hem, a leather belt and a gold buckle.
    b.tube("torso", [r[0] for r in TORSO], [r[1] for r in TORSO], [r[2] for r in TORSO],
           [r[3] for r in TORSO], sides=12)
    b.ball("buckle", (0, 0.097, 0.449), (0.034, 0.016, 0.030), "gold", {"hips": 0.5, "spine": 0.5}, seg=6, rings=4)

    # Red scarf: cowl over the shoulders, knot, and a tail that trails behind.
    b.ball("scarf", (0, 0.070, 0.700), (0.180, 0.158, 0.058), "scarf", {"chest": 1}, seg=12, rings=5,
           rot=Matrix.Rotation(radians(-18), 3, "X"))
    b.ball("scarf", (0.085, 0.215, 0.665), (0.045, 0.040, 0.040), "scarf", {"chest": 1}, seg=6, rings=4)
    b.tube("scarf_tail",
           [(0, -0.03, 0.715), (0, -0.09, 0.700), (0, -0.18, 0.655), (0, -0.28, 0.600)],
           [(0.055, 0.022), (0.062, 0.020), (0.056, 0.016), (0.036, 0.010)], "scarf",
           [{"chest": 1}, {"chest": 0.5, "scarf": 0.5}, {"scarf": 1}, {"scarf": 1}], sides=6)

    # Head.
    hw = {"head": 1}
    b.ball("head", HEAD_C, HEAD_R, "skin", hw, seg=16, rings=10, fn=head_pt)
    for s in (-1, 1):
        eye_c = head_pt(face_dir(s * 27, 14), 0.93)
        b.ball("eye", eye_c, (0.052, 0.034, 0.052), "eye", hw, seg=8, rings=5)
        b.ball("pupil", head_pt(face_dir(s * 25, 14), 1.075), (0.022, 0.016, 0.026), "ink", hw, seg=6, rings=4)
        b.tube("brow", [head_pt(face_dir(s * 6, 27), 1.03), head_pt(face_dir(s * 28, 36), 1.06),
                        head_pt(face_dir(s * 50, 36), 1.02)],
               [(0.020, 0.022), (0.024, 0.026), (0.014, 0.016)], "brow", hw, sides=5, hint=Z)
    b.tube("nose", [(0, 0.300, 0.845), (0, 0.395, 0.840), (0, 0.480, 0.805), (0, 0.535, 0.745)],
           [0.050, 0.052, 0.040, 0.012], "nose", hw, sides=6)
    mouth = [head_pt(face_dir(az, -34 + 6 * abs(az) / 40), 1.01) for az in (-40, -20, 0, 20, 40)]
    b.tube("mouth", mouth, [(0.006, 0.010), (0.010, 0.016), (0.010, 0.018), (0.010, 0.016), (0.006, 0.010)],
           "ink", hw, sides=4, hint=Z)
    tooth = head_pt(face_dir(17, -30), 1.03)
    b.tube("tooth", [tooth + Vector((0, 0, -0.012)), tooth + Vector((0, 0.004, 0.030))], [0.014, 0.003], "eye",
           hw, sides=4)

    # Ears: big flat leaves, pink inside.
    for side in ("L", "R"):
        s = side_x(side)
        ew = {"ear." + side: 1}
        base = Vector((s * 0.150, 0.135, 0.870))
        offs = [(0, 0, 0), (0.09, -0.020, 0.045), (0.19, -0.050, 0.085), (0.27, -0.085, 0.115), (0.335, -0.115, 0.135)]
        path = [base + Vector((s * o[0], o[1], o[2])) for o in offs]
        wide = Vector((0, -0.55, 0.83))
        b.tube("ear", path, [(0.045, 0.022), (0.092, 0.024), (0.084, 0.020), (0.050, 0.014), (0.008, 0.005)],
               "skin", [{"head": 0.7, "ear." + side: 0.3}] + [ew] * 4, sides=6, hint=wide)
        t = (path[-1] - path[0]).normalized()
        u = (wide - wide.dot(t) * t).normalized()
        front = t.cross(u)
        if front.dot(Vector((0, 1, 1))) < 0:
            front = -front
        b.tube("ear_inner", [p + front * 0.017 for p in path[1:4]],
               [(0.056, 0.012), (0.052, 0.010), (0.024, 0.006)], "ear", ew, sides=4, hint=wide)

    # Arms: long, puffed sleeve, bare forearm, leather cuff, big mitt hand.
    for side in ("L", "R"):
        s = side_x(side)
        ua, fa, hn = "upper_arm." + side, "forearm." + side, "hand." + side
        sh, el, wr, hd = HEAD[ua], HEAD[fa], HEAD[hn], TAIL[hn]
        pts = [sh + Vector((-s * 0.04, 0, 0.015)), sh, lerp(sh, el, 0.45), lerp(sh, el, 0.80), lerp(sh, el, 0.80),
               el, lerp(el, wr, 0.25), lerp(el, wr, 0.72), lerp(el, wr, 0.72), wr]
        rad = [0.035, 0.072, 0.066, 0.056, 0.042, 0.046, 0.043, 0.036, 0.047, 0.047]
        col = ["cloth"] * 4 + ["skin"] * 4 + ["cuff"] * 2
        wts = [{"chest": 0.5, ua: 0.5}, {ua: 1}, {ua: 1}, {ua: 0.8, fa: 0.2}, {ua: 0.8, fa: 0.2},
               {ua: 0.5, fa: 0.5}, {ua: 0.2, fa: 0.8}, {fa: 1}, {fa: 1}, {fa: 1}]
        b.tube("arm", pts, rad, col, wts, sides=8, hint=X)
        palm = lerp(wr, hd, 0.55)
        axis = (hd - wr).normalized()
        rot = axis.to_track_quat("Z", "Y").to_matrix()
        b.ball("hand", palm, (0.046, 0.058, 0.070), "skin", {hn: 1}, seg=8, rings=5, rot=rot)
        b.ball("hand", palm + Vector((-s * 0.040, 0.030, 0.012)), (0.022, 0.026, 0.034), "nose", {hn: 1},
               seg=6, rings=4, rot=rot)

    # Legs: baggy trousers tucked into cuffed boots.
    for side in ("L", "R"):
        s = side_x(side)
        th, shn, ft = "thigh." + side, "shin." + side, "foot." + side
        hip, knee, ankle = HEAD[th], HEAD[shn], HEAD[ft]
        pts = [hip + Vector((0, 0, 0.05)), hip, lerp(hip, knee, 0.5), lerp(hip, knee, 0.85), knee,
               lerp(knee, ankle, 0.22), lerp(knee, ankle, 0.30), lerp(knee, ankle, 0.30), lerp(knee, ankle, 0.46),
               lerp(knee, ankle, 0.46), ankle + Vector((0, 0, -0.01))]
        rad = [0.055, 0.078, 0.070, 0.060, 0.058, 0.054, 0.048, 0.062, 0.062, 0.052, 0.046]
        col = ["cloth"] * 7 + ["cuff"] * 2 + ["boot"] * 2
        wts = [{"hips": 0.5, th: 0.5}, {th: 1}, {th: 1}, {th: 0.75, shn: 0.25}, {th: 0.5, shn: 0.5},
               {th: 0.2, shn: 0.8}] + [{shn: 1}] * 5
        b.tube("leg", pts, rad, col, wts, sides=8, hint=X)
        # Boot: sole flat on Z=0 from the heel (-HEEL) to the toe pivot (+TOE).
        rows = [(-0.068, 0.030, 0.020, 0.020), (-0.050, 0.046, 0.046, 0.046), (0.000, 0.056, 0.056, 0.056),
                (0.070, 0.046, 0.062, 0.046), (0.120, 0.040, 0.058, 0.040), (0.158, 0.038, 0.030, 0.024)]
        b.tube("boot_" + side, [(s * FOOT_X, ANKLE_Y + y, cz) for y, cz, _, _ in rows],
               [(rx, rz) for _, _, rx, rz in rows], "boot", {ft: 1}, sides=8, hint=X, fixed_t=Y)

    # Coin sack on the left hip, open at the top with gold showing, on a shoulder strap.
    bw = {"bag": 1}
    bag_c = Vector((-0.150, -0.155, 0.385))
    b.ball("bag", bag_c, (0.080, 0.078, 0.085), "cuff", bw, seg=10, rings=6)
    b.tube("bag", [bag_c + Vector((0, 0, 0.060)), bag_c + Vector((0, 0, 0.085))],
           [0.058, 0.064], "boot", bw, sides=8, hint=X, caps=(False, True))
    b.ball("coins", bag_c + Vector((0, 0, 0.088)), (0.050, 0.050, 0.022), "gold", bw, seg=8, rings=4)
    b.ball("coins", bag_c + Vector((-0.060, -0.050, 0.000)), (0.024, 0.024, 0.024), "gold", bw, seg=6, rings=4)
    strap_pts, strap_hint, strap_w = [], [], []
    count = 18
    raw = []
    for i in range(count + 1):
        a = radians(225 + 360 * i / count)
        z = 0.565 + 0.105 * cos(a)
        centre, rx, ry, w = torso_at(z)
        radial = Vector((cos(a) * rx, sin(a) * ry, 0)) * 1.045
        raw.append((centre + radial, radial.normalized(), w))
    for i, (p, radial, w) in enumerate(raw):
        t = (raw[min(i + 1, count)][0] - raw[max(i - 1, 0)][0]).normalized()
        strap_pts.append(p)
        strap_hint.append(t.cross(radial))
        strap_w.append(w)
    b.tube("strap", strap_pts, [(0.022, 0.008)] * len(strap_pts), "boot", strap_w, sides=4, hint=strap_hint)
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
    """spec = (sole y, lift, pitch degrees (+ toe up), sole pivot offset)."""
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
    parent. A leg with a "foot.X" entry is solved by IK to that sole target.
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
    """Sole target for a foot whose stance starts at phase 0 and lasts half a cycle."""
    ph %= 1.0
    if ph < 0.5:
        u = ph / 0.5
        y = FOOT_Y0 + STRIDE / 4 - STRIDE * ph          # constant backward speed
        if u < 0.16:
            return (y, 0.0, 16 * (1 - u / 0.16), -HEEL)  # heel strike, toe coming down
        if u > 0.62:
            return (y, 0.0, -44 * smooth((u - 0.62) / 0.38), TOE)  # heel peels off
        return (y, 0.0, 0.0, 0.0)
    u = (ph - 0.5) / 0.5
    p0, p1, m = -STRIDE / 4, STRIDE / 4, -STRIDE / 2
    h00, h10 = 2 * u ** 3 - 3 * u ** 2 + 1, u ** 3 - 2 * u ** 2 + u
    h01, h11 = -2 * u ** 3 + 3 * u ** 2, u ** 3 - u ** 2
    y = FOOT_Y0 + h00 * p0 + h10 * m + h01 * p1 + h11 * m
    lift = 0.085 * sin(pi * u) ** 1.3
    w = smooth(u)
    return (y, lift, lerp(-44, 16, w), lerp(TOE, -HEEL, w))


def walk_pose(ph):
    c1, s1 = cos(2 * pi * ph), sin(2 * pi * ph)

    def c1l(lag):
        return cos(2 * pi * (ph - lag))

    def c2(lag):
        return cos(4 * pi * (ph - lag))

    P = {
        "hips_t": (-0.020 * s1, 0.0, 0.004 - 0.026 * c2(0.03)),
        "hips": (-4, 3.5 * s1, -9 * c1),
        "spine": (-6 - 3 * c2(0.08), -2 * s1, 5 * c1),
        "chest": (-3 - 2 * c2(0.12), -2 * s1, 10 * c1),
        "head": (8 + 5 * c2(0.16), 4 * sin(2 * pi * (ph - 0.1)), -6 * c1),
        "ear.R": (0, 4 + 13 * c2(0.22), -4 * c2(0.22)),
        "ear.L": (0, -4 - 13 * c2(0.22), 4 * c2(0.22)),
        "scarf": (-14 + 12 * c2(0.24), 0, 12 * sin(2 * pi * (ph - 0.15))),
        "bag": (9 * c2(0.20), 5 * c1l(0.2), 0),
        "foot.L.ik": walk_foot(ph),
        "foot.R.ik": walk_foot(ph + 0.5),
    }
    for side, sign in (("R", 1.0), ("L", -1.0)):
        swing = sign * c1l(0.04)          # right arm is forward when the left foot is
        P["upper_arm." + side] = (-4 + 34 * swing, -sign * 9, 0)
        P["forearm." + side] = (20 + 18 * sign * c1l(0.10), 0, 0)
        P["hand." + side] = (8 + 12 * sign * c1l(0.18), 0, 0)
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
    "spine": (17, 3, 9),
    "chest": (13, 3, 8),
    "head": (24, 9, 16),
    "ear.R": (-10, -22, 0),
    "ear.L": (-10, 22, 0),
    "scarf": (-30, 0, 0),
    "bag": (-16, 0, 0),
    "upper_arm.R": (-22, -46, 0),
    "upper_arm.L": (10, 42, 0),
    "forearm.R": (48, 0, 0),
    "forearm.L": (40, 0, 0),
    "hand.R": (22, 0, 0),
    "hand.L": (22, 0, 0),
}
HIT_CURVE = [0.0, 0.62, 1.0, 0.86, 0.50, 0.14, -0.16, -0.12, -0.04, 0.0]


def fall_keys():
    base = walk_pose(0.0)
    lf, rf = base["foot.L.ik"], base["foot.R.ik"]
    k1 = add_pose(base, {
        "hips_t": (0.0, -0.11, 0.035), "hips": (20, 0, 5), "spine": (14, 0, 0), "chest": (10, 0, 0),
        "head": (-22, 0, 8), "scarf": (-30, 0, 0), "ear.R": (0, -18, 0), "ear.L": (0, 18, 0),
        "upper_arm.R": (25, -28, 0), "upper_arm.L": (70, 30, 0), "forearm.R": (25, 0, 0), "forearm.L": (10, 0, 0),
    }, 1.0)
    k1["foot.L.ik"] = (lf[0] - 0.02, 0.10, 22, 0.0)        # front foot kicked off the ground
    k1["foot.R.ik"] = (rf[0], 0.0, -8, TOE)                # back foot still on its toe

    def free(hips_t, hips, **bones):
        P = {"hips_t": hips_t, "hips": hips}
        P.update({k.replace("_L", ".L").replace("_R", ".R"): v for k, v in bones.items()})
        return P

    k2 = free((0.03, -0.24, -0.10), (58, 4, 8),
              spine=(2, 0, 0), chest=(0, 0, 0), head=(-24, 0, 6), scarf=(-100, 0, 0),
              ear_R=(0, -24, 0), ear_L=(0, 24, 0), bag=(-25, 0, 0),
              upper_arm_R=(70, -40, 0), upper_arm_L=(85, 40, 0), forearm_R=(20, 0, 0), forearm_L=(15, 0, 0),
              thigh_L=(40, 0, 0), shin_L=(25, 0, 0), foot_L=(10, 0, 0),
              thigh_R=(5, 0, 0), shin_R=(-5, 0, 0), foot_R=(-15, 0, 0))
    k3 = free((0.04, -0.34, -0.25), (93, 5, 10),
              spine=(8, 0, 0), chest=(8, 0, 0), head=(14, 0, 8), scarf=(-40, 0, 72),
              ear_R=(0, 18, 30), ear_L=(0, -18, -30), bag=(0, 70, -45),
              upper_arm_R=(40, -62, 0), upper_arm_L=(50, 58, 0), forearm_R=(35, 0, 0), forearm_L=(30, 0, 0),
              thigh_L=(52, -8, 0), shin_L=(30, 0, 0), foot_L=(5, 0, 0),
              thigh_R=(30, 8, 0), shin_R=(12, 0, 0), foot_R=(0, 0, 0))
    k4 = free((0.04, -0.36, -0.25), (90, 5, 10),
              spine=(10, 0, 0), chest=(10, 0, 0), head=(4, 4, 14), scarf=(0, 0, 76),
              ear_R=(0, -8, 38), ear_L=(0, 8, -38), bag=(0, 80, -50),
              upper_arm_R=(-10, -74, 0), upper_arm_L=(-5, 66, 0), forearm_R=(10, 0, 0), forearm_L=(15, 0, 0),
              thigh_L=(-20, -12, 0), shin_L=(34, 0, 0), foot_L=(-10, 0, 0),
              thigh_R=(-10, 12, 0), shin_R=(0, 0, 0), foot_R=(-10, 0, 0))
    k5 = free((0.04, -0.36, -0.25), (91, 5, 10),
              spine=(10, 0, 0), chest=(10, 0, 0), head=(12, 6, 22), scarf=(0, 0, 80),
              ear_R=(0, 6, 38), ear_L=(0, -6, -38), bag=(0, 80, -50),
              upper_arm_R=(-14, -76, 0), upper_arm_L=(-10, 56, 0), forearm_R=(-10, 0, 0), forearm_L=(0, 0, 0),
              hand_R=(-10, 0, 0), hand_L=(-10, 0, 0),
              thigh_L=(-28, -14, 0), shin_L=(30, 0, 0), foot_L=(-22, 0, 0),
              thigh_R=(-10, 16, 0), shin_R=(-14, 0, 0), foot_R=(-18, 0, 0))
    return [(0, base), (4, k1), (10, k2), (15, k3), (19, k4), (24, k5)]


FALL_IMPACT = 15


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
    for side, start in (("L", 0), ("R", WALK_FRAMES // 2)):
        sole = (part == "boot_" + side) & (rest[:, 2] < 0.012)
        for k in range(WALK_FRAMES // 2):
            f0 = start + k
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
                elif i >= 3:
                    u = smooth(u)
                return sa.blend(sb, u)
        raise ValueError(f)

    def fall_ground(f, low):
        if f == 0:
            return 0.0
        if f < FALL_IMPACT:
            return -low if low < 0 else 0.0
        bounce = 0.035 * sin(pi * (f - FALL_IMPACT) / 5) if f < FALL_IMPACT + 5 else 0.0
        return -low + bounce

    coords = anim.bake("Fall", FALL_FRAMES, fall_at, fall_ground)
    last = coords[-1]
    lows = {}
    for name in sorted(set(builder.part)):
        lows[name] = round(float(last[part == name, 2].min()), 3)
    anim.report["Fall"]["final_part_low"] = lows
    anim.report["Fall"]["final_bounds"] = [[round(float(v), 3) for v in last.min(axis=0)],
                                           [round(float(v), 3) for v in last.max(axis=0)]]
    anim.to_nla()


# ---------------------------------------------------------------- checks, export, preview


def mesh_report(builder, obj):
    v = np.array(builder.v)
    part = np.array(builder.part)
    tris = sum(len(p.vertices) - 2 for p in obj.data.polygons)
    head_top = float(v[part == "head", 2].max())
    # Signed volume per part: every shell must face outward.
    inward = []
    vol = {}
    for poly in obj.data.polygons:
        idx = list(poly.vertices)
        name = builder.part[idx[0]]
        for k in range(1, len(idx) - 1):
            a, b, c = (Vector(builder.v[idx[0]]), Vector(builder.v[idx[k]]), Vector(builder.v[idx[k + 1]]))
            vol[name] = vol.get(name, 0.0) + a.dot(b.cross(c)) / 6
    inward = [n for n, x in vol.items() if x <= 0]
    return {"triangles": tris, "vertices": len(v), "head_top": round(head_top, 4),
            "min_z": round(float(v[:, 2].min()), 4), "max_z": round(float(v[:, 2].max()), 4),
            "inward_parts": inward,
            "max_weights": max(len(w) for w in builder.w)}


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


def contact_sheet(paths, out):
    tiles = []
    for p in paths:
        img = bpy.data.images.load(p)
        w, h = img.size
        px = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)
        tiles.append(px)
        bpy.data.images.remove(img)
    half = len(tiles) // 2
    sheet = np.concatenate([np.concatenate(tiles[half:], axis=1), np.concatenate(tiles[:half], axis=1)], axis=0) \
        if len(tiles) > 2 else np.concatenate(tiles, axis=1)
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
    scene.render.resolution_x = scene.render.resolution_y = 480
    tiles = []
    for i, f in enumerate((0, 7, 15, 22)):       # top row 0, 7; bottom row 15, 22
        anim.show("Walk", f)
        aim(cam, (0, 0.05, 0.50), 35, 50, 1.9)
        tiles.append(os.path.join(folder, "_walk_%d.png" % i))
        render(tiles[-1])
    contact_sheet([tiles[2], tiles[3], tiles[0], tiles[1]], os.path.join(folder, "walk_sheet_f00_f07_f15_f22.png"))
    scene.render.resolution_x = scene.render.resolution_y = 700
    for f in (0, 8):
        anim.show("Walk", f)
        aim(cam, (0, 0.05, 0.50), 90, 4, 1.7)
        render(os.path.join(folder, "walk_side_f%02d.png" % f))
    anim.show("Walk", 0)
    aim(cam, (0, 0.05, 0.50), 0, 8, 1.7)
    render(os.path.join(folder, "walk_front_f00.png"))
    aim(cam, (0, 0.05, 0.50), 150, 50, 1.9)
    render(os.path.join(folder, "walk_back_f00.png"))
    anim.show("Hit", 2)
    aim(cam, (0, 0.05, 0.50), 35, 50, 1.9)
    render(os.path.join(folder, "hit_peak_f02.png"))
    aim(cam, (0, 0.05, 0.50), 90, 4, 1.7)
    render(os.path.join(folder, "hit_peak_side_f02.png"))
    for f in (6, 12, 24):
        anim.show("Fall", f)
        aim(cam, (0, -0.35, 0.30), 35, 50, 2.4)
        render(os.path.join(folder, "fall_f%02d.png" % f))
    anim.show("Fall", 24)
    aim(cam, (0, -0.35, 0.30), 90, 4, 2.2)
    render(os.path.join(folder, "fall_side_f24.png"))
    anim.show("Fall", 12)
    render(os.path.join(folder, "fall_side_f12.png"))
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
    print("M60 goblin mesh:", mesh_report(builder, obj))
    anim = Animator(rig, obj)
    build_clips(anim, builder)
    for name, rep in anim.report.items():
        rep = dict(rep)
        zs = rep.pop("zmin")
        print("M60 goblin clip %s: zmin range %.4f .. %.4f %s" % (name, min(zs), max(zs), rep))
    print("M60 goblin STRIDE per Walk cycle: %.3f units (%.5f per frame)" % (STRIDE, STRIDE / WALK_FRAMES))
    if do_export:
        export_glb(out)
        print("M60 goblin wrote %s (%d bytes)" % (out, os.path.getsize(out)))
    if preview:
        previews(anim, preview)
        print("M60 goblin previews in", preview)


main()
