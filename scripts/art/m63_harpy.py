"""M63: rigged, animated Harpy, built by script, exported as .glb.

Run headless from the repo root:

    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup \
        -P scripts/art/m63_harpy.py -- [--out PATH] [--preview DIR] [--no-export]

Default output: assets/art-3d/harpy.glb

The Harpy is the flying enemy (one and a half times the Goblin's speed): it
flies over the road, above walls and guards. It follows the Goblin's contract
(m60_goblin.py) and the bold figure style of the Longbow archer, the
Musketeer and the Troll: big, few masses, a dark body with light, saturated
accents. A bird-woman monster with violet-black body feathers, a pale face
with a sharp yellow-orange beak, wild red hair streaming back, a gold neck
ring and big yellow talons. The wings carry the read from the high camera: a
cream leading edge, dark violet coverts and broad hot-pink flight-feather
tips, a strong two-tone pattern seen from above.

Contract (Blender space): Z up, faces and flies toward +Y, centred on the
origin, in the Goblin's units (the Goblin is 1.0 tall). Modelled in the flying
pose: the body leans forward, about 0.8 long from beak to tail base, the legs
and talons trail behind, wingspan 1.74. The origin is on the ground directly
under the body and the lowest point of the figure (the talons) is at Z=0.15;
the game lifts the whole figure to its flying height and draws its shadow on
the ground beneath.
Exported Y up (faces -Z). One armature "HarpyRig", one skinned mesh "Harpy",
one material "HarpyMat" coloured by the vertex colour attribute "Col"
(COLOR_0). 18 joints.
Clips at 30 fps, one key per frame: "Fly" 0.6 s wing-beat loop in place (a
big fast down-stroke with the wings spread, a slower up-stroke with the hands
folded back, the body bobbing a little), "Hit" 0.3 s (knocked sideways in the
air, wings flare), "Fall" 1.0 s (the wings fold, the body spins and tumbles in
place and drops to the ground; the game lowers the root from flying height.
The last frame lies on the ground with the wings splayed and can be held).

Distance per wing-beat: at one and a half times the Goblin's speed (1.65
units per second) the body travels 0.99 Blender units per 0.6 s Fly cycle.
Nothing is planted, so this only sets the pace of the beat.

Side naming: the Harpy faces +Y, so its right is +X (".R") and left is -X (".L").
"""

import os
import sys
from math import cos, pi, radians, sin

import bpy
import numpy as np
from mathutils import Euler, Matrix, Quaternion, Vector

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DEFAULT_OUT = os.path.join(ROOT_DIR, "assets", "art-3d", "harpy.glb")

FPS = 30
BEAT_DISTANCE = 0.99   # Blender units travelled per Fly cycle (1.65 units per second)
FLY_FRAMES = 18        # 0.6 s
HIT_FRAMES = 9         # 0.3 s
FALL_FRAMES = 30       # 1.0 s
TALON_Z = 0.15         # lowest point of the modelled flying pose

X = Vector((1, 0, 0))
Y = Vector((0, 1, 0))
Z = Vector((0, 0, 1))


def srgb_hex(code):
    def lin(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    code = code.lstrip("#")
    return tuple(lin(int(code[i:i + 2], 16) / 255) for i in (0, 2, 4)) + (1.0,)


# Palette. The ground is mid-green grass and a light tan road, lit warm by day
# and dim blue by night, and the Harpy is seen over both: a violet-black body,
# dark violet wings with a cream leading edge and broad hot-pink flight
# feathers, and light, saturated accents (pale face, yellow-orange beak, red
# hair, gold neck ring, yellow talons).
PAL = {
    "body": srgb_hex("#2E1838"),       # violet-black feathers
    "plum": srgb_hex("#5A2A68"),       # belly, thighs
    "wing": srgb_hex("#46206A"),       # dark violet coverts
    "pink": srgb_hex("#FF2E9A"),       # flight-feather tips
    "cream": srgb_hex("#FFF1CF"),      # leading edge
    "face": srgb_hex("#F6DCCB"),
    "beak": srgb_hex("#FFA21F"),
    "hair": srgb_hex("#E8302A"),
    "hair_dk": srgb_hex("#A81E1E"),
    "gold": srgb_hex("#FFC93C"),
    "talon": srgb_hex("#FFC93C"),
    "claw": srgb_hex("#2A1A12"),
    "ink": srgb_hex("#10161A"),
    "eye": srgb_hex("#FFE14A"),
}

# ---------------------------------------------------------------- skeleton


def side_x(side):
    return 1.0 if side == "R" else -1.0


def lerp(a, b, t):
    return a + (b - a) * t


# Leading edge of the wing (span x -> y, z) and its chord, root to tip.
WING = [  # (x, leading-edge y, z, chord)
    (0.08, 0.170, 0.560, 0.30),
    (0.40, 0.150, 0.575, 0.30),
    (0.64, 0.110, 0.575, 0.22),
    (0.81, 0.040, 0.560, 0.09),
]


def rest_points():
    heads, tails, parents = {}, {}, {}

    def bone(name, head, tail, parent):
        heads[name], tails[name], parents[name] = Vector(head), Vector(tail), parent

    bone("root", (0, 0, 0), (0, 0.15, 0), None)
    bone("hips", (0, -0.16, 0.42), (0, 0.02, 0.45), "root")
    bone("chest", (0, 0.02, 0.45), (0, 0.20, 0.55), "hips")
    bone("head", (0, 0.22, 0.58), (0, 0.36, 0.66), "chest")
    bone("hair", (0, 0.26, 0.71), (0, 0.04, 0.76), "head")
    bone("tail", (0, -0.24, 0.42), (0, -0.46, 0.41), "hips")
    for side in ("L", "R"):
        s = side_x(side)
        w = [Vector((s * x, y - 0.03, z)) for x, y, z, _ in WING]
        w[0].x = s * 0.10
        bone("wing_arm." + side, w[0], w[1], "chest")
        bone("wing_fore." + side, w[1], w[2], "wing_arm." + side)
        bone("wing_hand." + side, w[2], w[3], "wing_fore." + side)
        bone("thigh." + side, (s * 0.07, -0.14, 0.38), (s * 0.085, -0.25, 0.29), "hips")
        bone("shin." + side, (s * 0.085, -0.25, 0.29), (s * 0.085, -0.37, 0.22), "thigh." + side)
        bone("talon." + side, (s * 0.085, -0.37, 0.22), (s * 0.085, -0.45, 0.19), "shin." + side)
    return heads, tails, parents


HEAD, TAIL, PARENT = rest_points()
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



def wing_weights(side, x):
    """Bone weights for a wing point at span |x|."""
    arm, fore, hand = "wing_arm." + side, "wing_fore." + side, "wing_hand." + side
    x = abs(x)
    if x < 0.14:
        t = max(0.0, (x - 0.06) / 0.08)
        return {"chest": 1 - t, arm: t} if t < 1 else {arm: 1}
    if x < 0.27:
        return {arm: 1}
    if x < 0.41:
        t = (x - 0.27) / 0.14
        return {arm: 1 - t, fore: t}
    if x < 0.50:
        return {fore: 1}
    if x < 0.60:
        t = (x - 0.50) / 0.10
        return {fore: 1 - t, hand: t}
    return {hand: 1}


def wing_at(x):
    """Leading-edge y, z and chord at span |x| (linear between stations)."""
    x = abs(x)
    for a, b in zip(WING, WING[1:]):
        if a[0] <= x <= b[0]:
            t = (x - a[0]) / (b[0] - a[0])
            return lerp(a[1], b[1], t), lerp(a[2], b[2], t), lerp(a[3], b[3], t)
    raise ValueError(x)


def feather(b, part, root, direction, length, width, wts, cols=("wing", "wing", "pink", "pink", "pink")):
    """A flat feather: dark root, broad bright tip (hard colour edge at 45%)."""
    d = Vector(direction).normalized()
    root = Vector(root)
    pts = [root, root + d * (0.45 * length), root + d * (0.45 * length), root + d * (0.85 * length),
           root + d * length]
    radii = [(0.013, width * 0.75), (0.015, width), (0.015, width), (0.013, width * 0.85), (0.004, width * 0.15)]
    b.tube(part, pts, radii, list(cols), wts, sides=4, hint=Z)


def build_geometry():
    b = Builder()

    # Torso: violet-black back, plum belly.
    rows = [(-0.30, 0.420, 0.050, 0.045, {"hips": 1}),
            (-0.20, 0.420, 0.110, 0.095, {"hips": 1}),
            (-0.06, 0.440, 0.150, 0.125, {"hips": 0.5, "chest": 0.5}),
            (0.08, 0.480, 0.165, 0.135, {"chest": 1}),
            (0.18, 0.530, 0.130, 0.115, {"chest": 1}),
            (0.245, 0.585, 0.075, 0.075, {"chest": 0.5, "head": 0.5})]

    def torso_col(i, a):
        return "plum" if sin(a) > 0.35 and 0 < i < 5 else "body"

    b.tube("torso", [(0, y, z) for y, z, _, _, _ in rows], [(w, d) for _, _, w, d, _ in rows], torso_col,
           [w for *_, w in rows], sides=10, hint=X)
    # Gold neck ring.
    centre, axis = Vector((0, 0.225, 0.575)), Vector((0, 0.6, 0.8)).normalized()
    u = X
    v = axis.cross(u)
    ring = [centre + (u * cos(2 * pi * k / 8) + v * sin(2 * pi * k / 8)) * 0.088 for k in range(9)]
    b.tube("ring", ring, [(0.022, 0.022)] * 9, "gold", {"chest": 1}, sides=4, hint=axis, caps=(False, False))

    # Head: pale face, red hair cap and streaming spikes, yellow eyes, beak.
    hw = {"head": 1}
    b.ball("face", (0, 0.300, 0.645), (0.095, 0.095, 0.100), "face", hw, seg=10, rings=6)
    b.ball("haircap", (0, 0.255, 0.690), (0.108, 0.098, 0.088), "hair", hw, seg=10, rings=5)
    for s in (-1, 1):
        b.ball("eye", (s * 0.042, 0.385, 0.652), (0.026, 0.014, 0.017), "eye", hw, seg=6, rings=4)
        b.ball("pupil", (s * 0.042, 0.396, 0.650), (0.010, 0.005, 0.012), "ink", hw, seg=4, rings=3)
        b.tube("brow", [(s * 0.012, 0.392, 0.672), (s * 0.075, 0.372, 0.690)], [(0.012, 0.010)] * 2, "ink", hw,
               sides=4, hint=Z)
    b.tube("beak", [(0, 0.372, 0.640), (0, 0.432, 0.626), (0, 0.488, 0.594)], [0.038, 0.026, 0.003], "beak", hw,
           sides=5, hint=X, caps=(False, True))
    hair_w = [{"head": 1}, {"hair": 0.6, "head": 0.4}, {"hair": 1}]
    for dx, dz, tx, ty, tz in ((0.0, 0.080, 0.0, -0.06, 0.80), (0.06, 0.060, 0.17, -0.01, 0.76),
                               (-0.06, 0.060, -0.17, -0.01, 0.76), (0.09, 0.000, 0.21, 0.05, 0.66),
                               (-0.09, 0.000, -0.21, 0.05, 0.66)):
        r = Vector((dx, 0.250, 0.685 + dz))
        t = Vector((tx, ty, tz))
        m = lerp(r, t, 0.5) + Vector((0, 0, 0.03))
        b.tube("hair", [r, m, t], [0.058, 0.040, 0.004], ["hair", "hair", "hair_dk"], hair_w, sides=5, hint=X,
               caps=(False, True))

    # Wings: violet slab, cream leading edge, violet-and-pink flight feathers.
    for side in ("L", "R"):
        s = side_x(side)
        pts, radii, wts = [], [], []
        for x, le, z, chord in WING:
            pts.append((s * x, le - chord / 2, z))
            radii.append((chord / 2, 0.028))
            wts.append(wing_weights(side, x))
        b.tube("wing", pts, radii, "wing", wts, sides=6, hint=Y)
        edge = [(s * x, le - 0.012, z + 0.006) for x, le, z, _ in WING] + [(s * 0.715, 0.020, 0.552)]
        b.tube("edge", edge, [(0.042, 0.036), (0.042, 0.036), (0.038, 0.032), (0.030, 0.026), (0.006, 0.006)],
               "cream", [wing_weights(side, p[0]) for p in edge], sides=6, hint=Y)
        # Secondaries along the arm, pointing back.
        for x, length in ((0.15, 0.24), (0.25, 0.26), (0.35, 0.26), (0.45, 0.25)):
            le, z, chord = wing_at(x)
            feather(b, "feather", (s * x, le - chord * 0.55, z), (s * 0.12 * x / 0.45, -1, -0.02), length, 0.078,
                    wing_weights(side, x))
        # Primaries fanning out from the hand.
        for x, dx, length in ((0.50, 0.35, 0.26), (0.57, 0.70, 0.28), (0.63, 1.20, 0.28), (0.67, 2.00, 0.22)):
            le, z, chord = wing_at(x)
            feather(b, "feather", (s * x, le - chord * 0.45, z), (s * dx, -1, -0.01), length, 0.072,
                    wing_weights(side, x))

    # Tail: three feathers fanned behind.
    for dx, length in ((-0.06, 0.24), (0.0, 0.28), (0.06, 0.24)):
        feather(b, "tail", (dx * 0.5, -0.24, 0.430), (dx * 3.0, -1, -0.08), length, 0.070, {"tail": 1})

    # Legs: plum feathered thighs, yellow shins, big yellow talons.
    for side in ("L", "R"):
        s = side_x(side)
        th, sh, tl = "thigh." + side, "shin." + side, "talon." + side
        hip, knee, ankle, foot = HEAD[th], HEAD[sh], HEAD[tl], TAIL[tl]
        b.tube("thigh", [hip + Vector((0, 0.02, 0.03)), hip, lerp(hip, knee, 0.6), knee],
               [0.070, 0.075, 0.062, 0.045], "plum", [{"hips": 0.5, th: 0.5}, {th: 1}, {th: 1}, {th: 0.5, sh: 0.5}],
               sides=6, hint=X)
        b.tube("shin", [knee, ankle], [0.036, 0.032], "talon", [{sh: 1}, {sh: 0.5, tl: 0.5}], sides=6, hint=X,
               caps=(False, False))
        b.ball("pad", lerp(ankle, foot, 0.4), 0.045, "talon", {tl: 1}, seg=6, rings=4)
        for d in ((s * 0.040, -0.070, -0.025), (0.0, -0.080, -0.030), (-s * 0.040, -0.070, -0.025),
                  (0.0, 0.050, -0.040)):
            d = Vector(d)
            p0 = lerp(ankle, foot, 0.4)
            p1 = p0 + d
            p2 = p0 + d * 1.6 + Vector((0, 0, -0.040))
            b.tube("toe", [p0, p1, p2], [0.026, 0.020, 0.004], ["talon", "talon", "claw"], {tl: 1}, sides=5,
                   hint=X, caps=(False, True))
    return b


def settle(b):
    """Lift the figure so its lowest point (the talons) is at TALON_Z; the
    bones move with it. Returns the lift."""
    dz = TALON_Z - min(p[2] for p in b.v)
    b.v = [(p[0], p[1], p[2] + dz) for p in b.v]
    for name in ORDER:
        if name != "root":
            HEAD[name].z += dz
            TAIL[name].z += dz
    return dz


# ---------------------------------------------------------------- Blender objects


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.fps = FPS
    scene.frame_start = 0
    scene.frame_end = FLY_FRAMES
    return scene


def make_armature():
    arm = bpy.data.armatures.new("HarpyRig")
    rig = bpy.data.objects.new("HarpyRig", arm)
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
    mesh = bpy.data.meshes.new("Harpy")
    mesh.from_pydata(b.v, [], b.f)
    mesh.update()
    for poly in mesh.polygons:
        poly.use_smooth = True
    attr = mesh.color_attributes.new("Col", "FLOAT_COLOR", "POINT")
    attr.data.foreach_set("color", [x for c in b.c for x in c])
    mesh.color_attributes.active_color = attr
    mesh.color_attributes.render_color_index = 0

    mat = bpy.data.materials.new("HarpyMat")
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    bsdf = nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = 0.8
    bsdf.inputs["Metallic"].default_value = 0.0
    col = nodes.new("ShaderNodeVertexColor")
    col.layer_name = "Col"
    mat.node_tree.links.new(col.outputs["Color"], bsdf.inputs["Base Color"])
    mesh.materials.append(mat)

    obj = bpy.data.objects.new("Harpy", mesh)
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


class Solved:
    def __init__(self, quats, locs):
        self.q, self.loc = quats, locs


def solve(P, rest_q):
    """Pose parameters -> pose-bone basis quaternions and the hips offset.

    Each bone takes Euler degrees about the armature axes, relative to its
    parent. "hips_t" moves the body.
    """
    D, pos, quats = {}, {}, {}
    for name in ORDER:
        parent = PARENT[name]
        if parent is None:
            D[name], pos[name], quats[name] = Matrix.Identity(3), HEAD[name].copy(), Quaternion()
            continue
        pos[name] = pos[parent] + D[parent] @ (HEAD[name] - HEAD[parent])
        if name == "hips":
            pos[name] += Vector(P.get("hips_t", (0, 0, 0)))
        Dm = D[parent] @ eul(P.get(name, (0, 0, 0)))
        D[name] = Dm
        local = D[parent].inverted() @ Dm
        quats[name] = rest_q[name].inverted() @ local.to_quaternion() @ rest_q[name]
    return Solved(quats, {b: pos[b] - HEAD[b] for b in FREE})


# ---------------------------------------------------------------- clips


def smooth(t):
    t = min(max(t, 0.0), 1.0)
    return t * t * (3 - 2 * t)


DOWN = 0.45            # share of the beat spent on the down-stroke


def wing_pose(P, side, flap, sweep, bend_fore, bend_hand, fold_fore, fold_hand, twist=0.0):
    """Wing angles in degrees: flap up (+) about the body's long axis, sweep
    back (+) in the wing plane, then the forearm and hand bent up (+) and
    folded back (+) relative to the bone before."""
    s = side_x(side)
    P["wing_arm." + side] = (twist, -s * flap, -s * sweep)
    P["wing_fore." + side] = (0, -s * bend_fore, -s * fold_fore)
    P["wing_hand." + side] = (0, -s * bend_hand, -s * fold_hand)


def fly_pose(ph):
    ph %= 1.0
    w = ph / DOWN * 0.5 if ph < DOWN else 0.5 + (ph - DOWN) / (1 - DOWN) * 0.5
    flap = 12 + 46 * cos(2 * pi * w)              # +58 at the top, -34 at the bottom
    fold = sin(pi * (ph - DOWN) / (1 - DOWN)) if ph > DOWN else 0.0
    bob = sin(2 * pi * (ph - 0.2))                # highest as the down-stroke ends
    P = {
        "hips_t": (0.0, 0.0, 0.03 + 0.03 * bob),
        "hips": (-3 * bob, 0, 0),
        "chest": (2 * bob, 0, 0),
        "head": (2 + 4 * bob, 0, 0),
        "hair": (6 * sin(2 * pi * (ph - 0.3)), 0, 4 * sin(2 * pi * ph)),
        "tail": (6 * sin(2 * pi * (ph - 0.35)), 0, 0),
    }
    for side in ("L", "R"):
        wing_pose(P, side, flap, 8 * fold, 14 * sin(2 * pi * w) - 10 * fold, 20 * sin(2 * pi * (w - 0.05)),
                  38 * fold, 58 * fold, twist=-6 * sin(2 * pi * w))
        s = side_x(side)
        P["thigh." + side] = (5 * sin(2 * pi * (ph - 0.3)), 0, s * 2)
        P["shin." + side] = (6 * sin(2 * pi * (ph - 0.4)), 0, 0)
        P["talon." + side] = (8 * sin(2 * pi * (ph - 0.5)), 0, 0)
    return P


def add_pose(P, delta, w):
    out = dict(P)
    for key, value in delta.items():
        base = out.get(key, (0,) * len(value))
        out[key] = tuple(a + w * d for a, d in zip(base, value))
    return out


def mix(A, B, w):
    keys = set(A) | set(B)
    out = {}
    for k in sorted(keys):
        a = A.get(k, (0, 0, 0))
        b = B.get(k, (0, 0, 0))
        out[k] = tuple(lerp(x, y, w) for x, y in zip(a, b))
    return out


# Hit: knocked sideways to its right, banking, the wings flaring up and forward.
def hit_delta():
    D = {"hips_t": (0.12, 0.0, 0.03), "hips": (6, 24, 0), "chest": (4, 6, 0), "head": (10, 10, -20),
         "hair": (10, 0, 14), "tail": (-10, 0, 10)}
    for side in ("L", "R"):
        s = side_x(side)
        D["wing_arm." + side] = (0, -s * 18, s * 14)
        D["wing_fore." + side] = (0, -s * 12, s * 10)
        D["wing_hand." + side] = (0, -s * 16, s * 12)
        D["thigh." + side] = (24, 0, 0)
        D["shin." + side] = (20, 0, 0)
    return D


HIT_CURVE = [0.0, 0.75, 1.0, 0.85, 0.55, 0.22, -0.08, -0.06, -0.02, 0.0]


def fall_end():
    """Lying on the ground: belly down, wings splayed and half folded, head
    turned and down, legs trailing."""
    P = {"hips": (0, 0, 0), "chest": (-10, 0, 0), "head": (-58, 24, 36), "hair": (-24, 0, 20), "tail": (-8, 0, 0)}
    for side in ("L", "R"):
        s = side_x(side)
        wing_pose(P, side, -22, 22, -6, -4, 14, 24)
        P["thigh." + side] = (-48, 0, s * 10)
        P["shin." + side] = (-12, 0, 0)
        P["talon." + side] = (-16, 0, 0)
    return P


def fall_mid():
    """Tumbling: wings folding in, body pitched down, legs dangling."""
    P = {"hips": (0, 0, 0), "chest": (-8, 0, 0), "head": (-20, 0, 10), "hair": (20, 0, 0), "tail": (14, 0, 0)}
    for side in ("L", "R"):
        s = side_x(side)
        wing_pose(P, side, 28, 46, -20, -20, 70, 80)
        P["thigh." + side] = (40, 0, s * 6)
        P["shin." + side] = (30, 0, 0)
        P["talon." + side] = (20, 0, 0)
    return P


FALL_LAND = 25         # the body reaches the ground


def fall_pose(f):
    t = f / FALL_FRAMES
    base, mid, end = fly_pose(0.0), fall_mid(), fall_end()
    if t < 0.4:
        P = mix(base, mid, smooth(t / 0.4))
    else:
        P = mix(mid, end, smooth((t - 0.4) / (FALL_LAND / FALL_FRAMES - 0.4)))
    # Spin about the vertical, a tumbling roll and a nose-dive that levels out.
    spin = 330 * (1 - (1 - min(t / 0.85, 1.0)) ** 2)
    roll = 50 * sin(pi * min(t / 0.8, 1.0)) * (1 - t)
    dive = -35 * sin(pi * min(t / 0.8, 1.0))
    h = P["hips"]
    P["hips"] = (h[0] + dive, h[1] + roll, h[2] + spin)
    P["hips_t"] = (0.0, 0.0, 0.0)
    return P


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

    # Fly
    coords = anim.bake("Fly", FLY_FRAMES, lambda f: anim.solve(fly_pose((f % FLY_FRAMES) / FLY_FRAMES)))
    span = [float(c[:, 0].max() - c[:, 0].min()) for c in coords]
    anim.report["Fly"].update(loop_error=float(np.abs(coords[0] - coords[-1]).max()),
                              span_range=(round(min(span), 3), round(max(span), 3)))

    # Hit: layered on the first Fly frame.
    base = fly_pose(0.0)
    delta = hit_delta()
    coords = anim.bake("Hit", HIT_FRAMES, lambda f: anim.solve(add_pose(base, delta, HIT_CURVE[f])))
    anim.report["Hit"]["return_error"] = float(np.abs(coords[-1] - coords[0]).max())

    # Fall: crumples and tumbles in place, then lies on the ground.
    def fall_ground(f, co):
        low = float(co[:, 2].min())
        if f < 8:
            return 0.0
        settle_w = smooth((f - 8) / (FALL_LAND - 8))
        shift = -low * settle_w
        if f >= FALL_LAND:
            shift = -low
            if f < FALL_LAND + 4:
                shift += 0.025 * sin(pi * (f - FALL_LAND) / 4)
        return shift

    coords = anim.bake("Fall", FALL_FRAMES, lambda f: anim.solve(fall_pose(f)), fall_ground)
    last = coords[-1]
    lows = {name: round(float(last[part == name, 2].min()), 3) for name in sorted(set(builder.part))}
    anim.report["Fall"]["final_part_low"] = dict(sorted(lows.items(), key=lambda kv: kv[1])[:6])
    anim.report["Fall"]["final_bounds"] = [[round(float(v), 3) for v in last.min(axis=0)],
                                           [round(float(v), 3) for v in last.max(axis=0)]]
    anim.report["Fall"]["min_over_clip"] = round(min(float(c[:, 2].min()) for c in coords), 4)
    anim.to_nla()


# ---------------------------------------------------------------- checks, export, preview


def mesh_report(builder, obj, lift):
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
    inward = [n for n, x in vol.items() if x <= 0 and n not in ("ring", "shin")]
    torso = v[part == "torso"]
    body = v[np.isin(part, ["torso", "face", "haircap", "beak"])]
    return {"triangles": tris, "vertices": len(v), "joints": len(ORDER), "lift": round(lift, 4),
            "top": round(float(v[:, 2].max()), 4), "min_z": round(float(v[:, 2].min()), 4),
            "lowest_part": str(part[int(np.argmin(v[:, 2]))]),
            "body_centre": [round(float((torso[:, k].min() + torso[:, k].max()) / 2), 4) for k in range(3)],
            "body_length": round(float(body[:, 1].max() - body[:, 1].min()), 4),
            "wingspan": round(float(v[:, 0].max() - v[:, 0].min()), 4),
            "y_range": [round(float(v[:, 1].min()), 4), round(float(v[:, 1].max()), 4)],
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
    """azimuth 0 = in front of the Harpy (+Y), positive toward +X."""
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
    target = (0, 0.0, 0.45)

    def sheet(name, clip, frames, az, el, scale, tgt=target, cols=4):
        scene.render.resolution_x = scene.render.resolution_y = 360
        tiles = []
        for f in frames:
            anim.show(clip, f)
            aim(cam, tgt, az, el, scale)
            tiles.append(os.path.join(folder, "_%s_%02d.png" % (name, f)))
            render(tiles[-1])
        contact_sheet(tiles, os.path.join(folder, name + ".png"), cols)

    fly = list(range(0, FLY_FRAMES, 2))[:8]
    sheet("fly_game", "Fly", fly, 40, 55, 2.1)
    sheet("fly_side", "Fly", fly, 90, 2, 2.0)
    sheet("fly_front", "Fly", fly, 0, 4, 2.0)
    sheet("fly_top", "Fly", fly, 0, 89, 2.1)
    sheet("fly_back", "Fly", fly[:4], 215, 50, 2.1)
    sheet("hit_game", "Hit", (0, 2, 4, 9), 40, 55, 2.1)
    sheet("hit_front", "Hit", (0, 2, 4, 9), 0, 4, 2.1)
    fall = (0, 5, 10, 15, 20, 25, 30)
    sheet("fall_game", "Fall", fall, 40, 55, 2.1, (0, 0, 0.3), cols=4)
    sheet("fall_side", "Fall", fall, 90, 2, 2.1, (0, 0, 0.3), cols=4)
    scene.render.resolution_x = scene.render.resolution_y = 700
    anim.show("Fly", 0)
    aim(cam, target, 40, 55, 2.0)
    render(os.path.join(folder, "fly_game_f00_large.png"))
    anim.show("Fly", 8)
    aim(cam, target, 40, 55, 2.0)
    render(os.path.join(folder, "fly_game_f08_large.png"))
    aim(cam, target, 215, 50, 2.0)
    render(os.path.join(folder, "fly_backabove_f08.png"))
    aim(cam, (0, 0.3, 0.66), 25, 10, 0.6)
    render(os.path.join(folder, "head_front_f08.png"))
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
    lift = settle(builder)
    rig = make_armature()
    obj = make_mesh(builder, rig)
    print("M63 harpy mesh:", mesh_report(builder, obj, lift))
    anim = Animator(rig, obj)
    build_clips(anim, builder)
    for name, rep in anim.report.items():
        rep = dict(rep)
        zs = rep.pop("zmin")
        print("M63 harpy clip %s: zmin range %.4f .. %.4f last %.4f %s" % (name, min(zs), max(zs), zs[-1], rep))
    print("M63 harpy distance per Fly cycle: %.3f units (%.5f per frame)" % (BEAT_DISTANCE, BEAT_DISTANCE / FLY_FRAMES))
    if do_export:
        export_glb(out)
        print("M63 harpy wrote %s (%d bytes)" % (out, os.path.getsize(out)))
    if preview:
        previews(anim, preview)
        print("M63 harpy previews in", preview)


if __name__ == "__main__":
    main()
