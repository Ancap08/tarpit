"""Milestone 61b: the bold stylised Longbow archer, built by script.

The owner's direction: "stylised, but with bolder shapes, a thicker bow and
brighter trim". The skeleton, rest pose, clips, timing and named nodes are
those of m60_archer.py, so the Longbow entry in src/game/look3d/tables.ts
holds unchanged; only the meshes and colours differ. The figure is read from
a high three-quarter camera at 60-110 px tall, so the masses are big and
few: a large hood, broad mantle and cape, chunky sleeves, hands and boots,
a dark belt with a bright buckle, a bow about twice as thick as m60's.

Run headless (Blender 4.5 LTS):

    Blender -b --factory-startup -P scripts/art/m61b_archer.py -- --out FILE.glb
        [--preview DIR]            also render preview stills of the built scene
        [--reimport FILE.glb]      instead of building: import a .glb and render
                                   full draw from it into --preview DIR

Blender space: Z up, the archer aims along +Y, feet on Z=0, 1.75 units tall
(the game scales the figure; nothing here is pre-scaled).
The rest pose is a T-pose facing +Y; every pose is solved in this script
(forward kinematics for the trunk, two-bone IK for arms and legs) and baked
to one key per frame, so the build is deterministic and has no constraints.
"""

import math
import os
import sys

import bpy
from mathutils import Matrix, Quaternion, Vector

# One frame is one sim tick (60 a second), so the game plays every clip at
# the speed it was made.
FPS = 60
# Milestone 61a: one draw, loose and reload fills the Longbow's firing
# interval exactly: 2.5 shots a second (src/sim/towers.ts) is 24 ticks.
DRAW_FRAMES, LOOSE_FRAMES, RELOAD_FRAMES = 10, 5, 9

# Palette. The ground the figure stands on is mid green grass (#5c8040 on
# the Meadow, #55803f Riverbend, #6f7f42 Switchback) and a light tan road
# (#b89868 / #c9bb97), lit warm by day and dim blue by night (sky.ts). Mid
# greens and tans melt into one or the other, so the body is dark (a deep
# Lincoln green, darker than any grass, and near-black slate below) and the
# trim is light and saturated (warm gold, cream, scarlet), which separates
# from the grass by hue and from the road by value, and still catches the
# blue moonlight at night.
HOOD = "#22574A"          # hood, mantle, cape: deep Lincoln green
TUNIC = "#1A4238"         # body under the mantle, a step darker
INNER = "#0E211B"         # inside the hood
TRIM = "#FFC93C"          # hood edge, mantle and hem edges, cuffs, buckle, quiver bands
LINEN = "#F4E4BC"         # sleeves: light, so the arms read against the dark body
SKIN = "#EDAD80"
LEATHER = "#4E2A1E"       # bracer, grip, quiver mouth
BELT = "#9A5A2C"          # a warm belt that breaks the dark body at the waist
QUIVER = "#D8402A"        # scarlet quiver
SLATE = "#262C38"         # trousers
BOOT = "#3E2418"
BOOT_CUFF = "#F4E4BC"
STAVE = "#FFAE3A"         # bright amber stave
PALE = "#FFF3D6"          # string, nocks, bow tips
RED = "#FF4A2E"           # fletching
COCK = "#FFF3D6"          # the odd (cock) feather
SHAFT = "#F7CD86"
PEWTER = "#DCE6EC"        # arrowhead
# Platform colours are m60's, unchanged.
PLATFORM_STRIP = "#35776A"
OAK = "#8F4D2D"
BRACE = "#CB8549"
DECK = "#A9683D"
DECK2 = "#B87643"

V = Vector


def rgb(hex_color):
    """sRGB hex to linear RGBA (glTF COLOR_0 is linear)."""
    out = []
    for i in (1, 3, 5):
        c = int(hex_color[i:i+2], 16) / 255
        out.append(c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4)
    return (*out, 1.0)


# ---------------------------------------------------------------- skeleton

HIP_Z, ANKLE_Z = .90, .09
SHO = V((.19, 0, 1.42))
ELB = V((.47, 0, 1.42))
WRI = V((.72, 0, 1.42))
HAND_LEN = .065           # wrist to the middle of the fist
FINGER = .065             # wrist to the string fingers of the right hand
HALF_BOW = .85
BRACE_H = .16
DRAW_LEN = .50
LIMB_BEND = math.radians(13)
G0 = V((-(WRI.x + HAND_LEN), 0, 1.42))          # bow grip in the rest pose
N0 = G0 + V((BRACE_H, 0, .04))                  # nocking point on the string
A0 = G0 + V((0, -.037, .04))                    # where the arrow passes the bow
ARROW_LEN = .75


def bow_point(s):
    """Point on the braced stave, s from -1 (lower tip) to 1 (upper tip)."""
    return G0 + V((BRACE_H * s * s, 0, HALF_BOW * s))


def mir(v):
    return V((-v.x, v.y, v.z))


def _bones():
    b = [
        ("Root", None, V((0, 0, 0)), V((0, .2, 0))),
        ("Hips", "Root", V((0, 0, .95)), V((0, 0, 1.08))),
        ("Spine", "Hips", V((0, 0, 1.08)), V((0, 0, 1.25))),
        ("Chest", "Spine", V((0, 0, 1.25)), V((0, 0, 1.46))),
        ("Neck", "Chest", V((0, 0, 1.46)), V((0, 0, 1.54))),
        ("Head", "Neck", V((0, 0, 1.54)), V((0, 0, 1.75))),
    ]
    for side, sx in (("L", -1), ("R", 1)):
        def p(v):
            return V((sx * v.x, v.y, v.z))
        b += [
            (f"UpperArm.{side}", "Chest", p(SHO), p(ELB)),
            (f"ForeArm.{side}", f"UpperArm.{side}", p(ELB), p(WRI)),
            (f"Hand.{side}", f"ForeArm.{side}", p(WRI), p(WRI + V((.11, 0, 0)))),
            (f"Thigh.{side}", "Hips", V((sx*.095, 0, HIP_Z)), V((sx*.095, 0, .50))),
            (f"Shin.{side}", f"Thigh.{side}", V((sx*.095, 0, .50)), V((sx*.095, 0, ANKLE_Z))),
            (f"Foot.{side}", f"Shin.{side}", V((sx*.095, 0, ANKLE_Z)), V((sx*.095, .15, .02))),
        ]
    b += [
        ("Bow", "Hand.L", G0.copy(), G0 + V((0, 0, .085))),
        ("BowUpper1", "Bow", bow_point(.1), bow_point(.55)),
        ("BowUpper2", "BowUpper1", bow_point(.55), bow_point(1)),
        ("BowLower1", "Bow", bow_point(-.1), bow_point(-.55)),
        ("BowLower2", "BowLower1", bow_point(-.55), bow_point(-1)),
        ("Nock", "Bow", N0.copy(), N0 + V((-.1, 0, 0))),
    ]
    return b


BONES = _bones()
HEAD = {name: head for name, _, head, _ in BONES}
TAIL = {name: tail for name, _, _, tail in BONES}
PARENT = {name: parent for name, parent, _, _ in BONES}
LOC_BONES = ("Hips", "Bow", "Nock")


# ---------------------------------------------------------------- geometry

class Geo:
    """Accumulates one mesh: positions, colours, bone weights, faces."""

    def __init__(self):
        self.co, self.col, self.wt, self.faces, self.smooth = [], [], [], [], []

    def vert(self, co, color, weights):
        self.co.append(V(co))
        self.col.append(color)
        self.wt.append(weights)
        return len(self.co) - 1

    def face(self, idx, smooth):
        self.faces.append(tuple(idx))
        self.smooth.append(smooth)

    def loft(self, secs, color, w=None, sides=8, ref=(1, 0, 0), axis=None,
             caps=(True, True), smooth=True):
        """Skin rings along a path. Section: (centre, r_ref, r_other[, weights]).

        r_ref is the radius along `ref` (made perpendicular to the path) and
        r_other the radius along path x ref. Faces wind outward.
        """
        color = rgb(color) if isinstance(color, str) else color
        ref = V(ref)
        rings = []
        n = len(secs)
        for k, sec in enumerate(secs):
            c = V(sec[0])
            if axis is not None:
                t = V(axis).normalized()
            else:
                t = (V(secs[min(k+1, n-1)][0]) - V(secs[max(k-1, 0)][0])).normalized()
            u = (ref - t * ref.dot(t)).normalized()
            v = t.cross(u)
            sw = sec[3] if len(sec) > 3 else w
            ring = []
            for i in range(sides):
                a = math.tau * i / sides
                ring.append(self.vert(c + u * (sec[1] * math.cos(a)) + v * (sec[2] * math.sin(a)),
                                      color, sw))
            rings.append(ring)
        for k in range(n - 1):
            for i in range(sides):
                j = (i + 1) % sides
                self.face((rings[k][i], rings[k][j], rings[k+1][j], rings[k+1][i]), smooth)
        for end, flip in ((0, True), (n - 1, False)):
            if not caps[0 if end == 0 else 1]:
                continue
            sec = secs[end]
            centre = self.vert(sec[0], color, sec[3] if len(sec) > 3 else w)
            for i in range(sides):
                j = (i + 1) % sides
                tri = (centre, rings[end][j], rings[end][i]) if flip else \
                      (centre, rings[end][i], rings[end][j])
                self.face(tri, smooth)

    def capsule(self, a, b, ra, rb, color, w, sides=8, ref=(0, 1, 0)):
        a, b = V(a), V(b)
        d = (b - a).normalized()
        self.loft([(a - d*ra*.85, ra*.45, ra*.45), (a - d*ra*.45, ra*.88, ra*.88),
                   (a, ra, ra), (b, rb, rb),
                   (b + d*rb*.45, rb*.88, rb*.88), (b + d*rb*.85, rb*.45, rb*.45)],
                  color, w, sides=sides, ref=ref)

    def ellipsoid(self, c, axis, r_axis, r_ref, r_other, color, w, sides=8,
                  ref=(1, 0, 0), steps=(-72, -40, -12, 12, 40, 72)):
        c, axis = V(c), V(axis).normalized()
        secs = []
        for deg in steps:
            a = math.radians(deg)
            secs.append((c + axis * (r_axis * math.sin(a)),
                         r_ref * math.cos(a), r_other * math.cos(a)))
        self.loft(secs, color, w, sides=sides, ref=ref, axis=axis)

    def box(self, centre, size, color, w=None, rot=None):
        color = rgb(color)
        c = V(centre)
        hx, hy, hz = size[0]/2, size[1]/2, size[2]/2
        ids = []
        for dz in (-hz, hz):
            for dx, dy in ((-hx, -hy), (hx, -hy), (hx, hy), (-hx, hy)):
                o = V((dx, dy, dz))
                if rot is not None:
                    o = rot @ o
                ids.append(self.vert(c + o, color, w))
        for f in ((3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5),
                  (2, 3, 7, 6), (3, 0, 4, 7)):
            self.face([ids[i] for i in f], False)

    def tris(self):
        return sum(len(f) - 2 for f in self.faces)

    def to_object(self, name, material, transform=None):
        mesh = bpy.data.meshes.new(name)
        co = self.co if transform is None else [transform @ p for p in self.co]
        mesh.from_pydata([tuple(p) for p in co], [], self.faces)
        mesh.polygons.foreach_set("use_smooth", self.smooth)
        attr = mesh.color_attributes.new("Col", "FLOAT_COLOR", "CORNER")
        for loop in mesh.loops:
            attr.data[loop.index].color = self.col[loop.vertex_index]
        mesh.color_attributes.active_color = attr
        mesh.color_attributes.render_color_index = 0
        mesh.materials.append(material)
        mesh.update()
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.scene.collection.objects.link(obj)
        return obj


def material(name):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.use_backface_culling = True
    nodes = mat.node_tree.nodes
    bsdf = nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = .8
    bsdf.inputs["Metallic"].default_value = 0
    col = nodes.new("ShaderNodeVertexColor")
    col.layer_name = "Col"
    mat.node_tree.links.new(col.outputs["Color"], bsdf.inputs["Base Color"])
    return mat


def arrow_geo(g, tail, direction, w=None, wide=(1, 0, 0), length=ARROW_LEN):
    """Arrow from `tail` along `direction`; the broadhead lies flat along `wide`.

    About twice m60's arrow: a thicker shaft, a broadhead twice as wide and
    long, and tall fletching (two scarlet vanes and a cream cock feather).
    """
    tail, d = V(tail), V(direction).normalized()
    wide = V(wide)
    wide = (wide - d * wide.dot(d)).normalized()
    g.loft([(tail, .019, .019), (tail + d * .03, .019, .019)], PALE, w, sides=6, ref=wide,
           caps=(True, False))
    g.loft([(tail + d * .03, .019, .019), (tail + d * (length - .12), .019, .019)],
           SHAFT, w, sides=6, ref=wide, caps=(False, True))
    g.loft([(tail + d * (length - .155), .016, .016), (tail + d * (length - .12), .068, .02),
            (tail + d * length, .003, .003)], PEWTER, w, sides=4, ref=wide, smooth=False)
    up = d.cross(wide)
    for k in range(3):
        a = math.tau * k / 3 + math.pi / 2
        r = wide * math.cos(a) + up * math.sin(a)
        g.loft([(tail + d*.035 + r*.012, .008, .006), (tail + d*.07 + r*.036, .03, .007),
                (tail + d*.2 + r*.038, .032, .007), (tail + d*.25 + r*.012, .008, .006)],
               COCK if k == 0 else RED, w, sides=4, ref=r, smooth=False)


def build_archer_geo():
    g = Geo()
    hips, spine, chest = {"Hips": 1}, {"Spine": 1}, {"Chest": 1}
    hs, sc = {"Hips": .5, "Spine": .5}, {"Spine": .5, "Chest": .5}

    # Legs: near-black trousers, chunky boots with a turned-down cream cuff.
    for side, sx in (("L", -1), ("R", 1)):
        x = sx * .095
        shin = {f"Shin.{side}": 1}
        g.capsule((x, 0, HIP_Z), (x, 0, .50), .098, .074, SLATE, {f"Thigh.{side}": 1})
        g.capsule((x, 0, .50), (x, 0, .34), .072, .066, SLATE, shin)
        g.capsule((x, 0, .38), (x, 0, ANKLE_Z), .084, .078, BOOT, shin)
        g.loft([((x, 0, .345), .096, .096), ((x, 0, .425), .1, .1)], BOOT_CUFF, shin,
               axis=(0, 0, 1))
        g.loft([((x, -.095, .04), .045, .04), ((x, -.055, .065), .074, .065),
                ((x, .06, .055), .074, .055), ((x, .155, .04), .068, .04),
                ((x, .215, .028), .044, .024)],
               BOOT, {f"Foot.{side}": 1}, axis=(0, 1, 0))

    # Tunic with a flared skirt and a bright hem, a wide dark belt, big buckle.
    g.loft([((0, 0, .64), .238, .182, hips), ((0, 0, .74), .222, .17, hips),
            ((0, 0, .90), .188, .136, hips), ((0, 0, 1.05), .165, .118, hs),
            ((0, 0, 1.17), .182, .125, spine), ((0, 0, 1.27), .21, .135, sc),
            ((0, 0, 1.38), .22, .14, chest), ((0, 0, 1.45), .17, .11, chest),
            ((0, 0, 1.49), .07, .07, chest)],
           TUNIC, sides=10, axis=(0, 0, 1))
    g.loft([((0, 0, .625), .248, .192), ((0, 0, .675), .246, .19)], TRIM, hips, sides=10,
           axis=(0, 0, 1), caps=(True, False))
    g.loft([((0, 0, 1.012), .178, .132), ((0, 0, 1.088), .178, .132)],
           BELT, hs, sides=10, axis=(0, 0, 1))
    g.box((0, .138, 1.05), (.09, .03, .09), TRIM, hs)

    # Cape down the back, stiff, from the mantle to the back of the knees.
    g.loft([((0, -.17, .60), .29, .05, hips), ((0, -.16, .80), .27, .055, hips),
            ((0, -.15, 1.0), .25, .055, hs), ((0, -.15, 1.2), .25, .06, sc),
            ((0, -.13, 1.36), .28, .08, chest), ((0, -.08, 1.44), .2, .08, chest)],
           HOOD, sides=10, axis=(0, 0, 1))

    # Neck, a big head, a deep hood with a bright edge, the broad mantle.
    g.capsule((0, 0, 1.44), (0, 0, 1.55), .056, .054, SKIN, {"Neck": 1})
    head = {"Head": 1}
    g.ellipsoid((0, .015, 1.655), (0, 0, 1), .135, .112, .118, SKIN, head, sides=10,
                steps=(-78, -48, -18, 12, 42, 72))
    g.box((0, .135, 1.64), (.03, .03, .05), "#D08A62", head)        # nose
    hz = 1.668
    g.loft([((0, -.205, hz - .05), .02, .02), ((0, -.175, hz - .02), .09, .09),
            ((0, -.11, hz), .142, .15), ((0, -.03, hz), .156, .164),
            ((0, .05, hz), .153, .161), ((0, .088, hz), .148, .156)],
           HOOD, head, sides=12, axis=(0, 1, 0), caps=(True, False))
    g.loft([((0, .088, hz), .156, .164), ((0, .124, hz), .152, .16),
            ((0, .128, hz), .126, .134)],
           TRIM, head, sides=12, axis=(0, 1, 0), caps=(False, False))
    g.loft([((0, .128, hz), .126, .134), ((0, .07, hz), .1, .11)],
           INNER, head, sides=12, axis=(0, -1, 0), caps=(False, False))
    g.loft([((0, 0, 1.30), .29, .19), ((0, 0, 1.38), .29, .19),
            ((0, 0, 1.46), .27, .17), ((0, 0, 1.52), .21, .14),
            ((0, 0, 1.565), .11, .10, {"Chest": .5, "Neck": .5})],
           HOOD, chest, sides=12, axis=(0, 0, 1))
    g.loft([((0, 0, 1.282), .302, .198), ((0, 0, 1.322), .298, .196)], TRIM, chest,
           sides=12, axis=(0, 0, 1), caps=(True, False))

    # Arms: chunky light sleeves, bright cuffs, big mitt hands, a bracer on
    # the bow arm.
    for side, sx in (("L", -1), ("R", 1)):
        def p(v):
            return V((sx * v.x, v.y, v.z))
        fore = {f"ForeArm.{side}": 1}
        g.capsule(p(SHO), p(ELB), .074, .068, LINEN, {f"UpperArm.{side}": 1}, ref=(0, 0, 1))
        g.capsule(p(ELB), p(WRI), .066, .06, LINEN, fore, ref=(0, 0, 1))
        g.loft([(p(WRI - V((.05, 0, 0))), .076, .076), (p(WRI - V((.004, 0, 0))), .076, .076)],
               TRIM, fore, ref=(0, 0, 1))
        g.ellipsoid(p(WRI + V((.062, 0, 0))), (sx, 0, 0), .074, .054, .06, SKIN,
                    {f"Hand.{side}": 1}, ref=(0, 1, 0), steps=(-70, -35, 0, 35, 70))
    g.loft([(mir(V((.52, 0, 1.42))), .072, .072), (mir(V((.67, 0, 1.42))), .072, .072)],
           LEATHER, {"ForeArm.L": 1}, ref=(0, 0, 1))

    # Scarlet quiver on the cape, mouth by the right shoulder, gold bands,
    # three arrows in it.
    qa, qb = V((-.10, -.235, 1.04)), V((.14, -.255, 1.50))
    qd = (qb - qa).normalized()
    g.loft([(qa - qd*.035, .04, .04), (qa, .068, .068), (qb, .08, .08)],
           QUIVER, chest, sides=8, ref=(0, 1, 0))
    for at, r in ((.35, .081), (.88, .088)):
        c = qa.lerp(qb, at)
        g.loft([(c - qd*.025, r, r), (c + qd*.025, r, r)], TRIM, chest, sides=8,
               ref=(0, 1, 0), caps=(False, False))
    g.loft([(qb - qd*.02, .083, .083), (qb, .083, .083)], LEATHER, chest, sides=8,
           ref=(0, 1, 0), caps=(False, True))
    for dx, dy in ((-.032, .016), (.032, .012), (0, -.03)):
        base = qb + V((dx, dy, 0))
        g.loft([(base, .012, .012), (base + qd*.2, .012, .012)], PALE, chest, sides=4)
        g.ellipsoid(base + qd*.135, qd, .075, .038, .038, RED, chest, sides=5,
                    steps=(-70, 0, 70))

    # Longbow, about twice m60's: amber stave, dark leather grip with gold
    # wraps, cream horn tips, a thick cream string. Near the grip the stave
    # sits a little to the far side of the bow plane, so the thick arrow
    # (which passes 0.037 to the near side) clears it.
    def bow_w(s):
        a = abs(s)

        def ss(lo, hi):
            t = min(max((a - lo) / (hi - lo), 0), 1)
            return t * t * (3 - 2 * t)
        w1, w2 = ss(.04, .2), ss(.43, .67)
        up = "Upper" if s > 0 else "Lower"
        return {k: v for k, v in (("Bow", 1 - w1), (f"Bow{up}1", w1 * (1 - w2)),
                                  (f"Bow{up}2", w1 * w2)) if v > 1e-4}

    def stave(s):
        off = .03 * max(0., 1 - abs(s) / .35) ** 2
        return bow_point(s) + V((0, off, 0))
    marks = (0, .1, .2, .32, .44, .55, .66, .8, .93, 1)
    ss_ = [-m for m in reversed(marks[1:])] + list(marks)
    g.loft([(stave(s), .066 - .034 * abs(s), .042 - .016 * abs(s), bow_w(s)) for s in ss_],
           STAVE, sides=8, ref=(1, 0, 0))
    g.loft([(stave(s), .074, .05) for s in (-.1, 0, .1)], LEATHER, {"Bow": 1},
           sides=8, ref=(1, 0, 0))
    for s in (-.1, .1):
        g.loft([(stave(s - .018), .079, .055), (stave(s + .018), .079, .055)], TRIM,
               {"Bow": 1}, sides=8, ref=(1, 0, 0), caps=(False, False))
    for s in (-1, 1):
        g.ellipsoid(bow_point(s), (0, 0, 1), .05, .036, .032, PALE, bow_w(s), sides=6,
                    steps=(-70, 0, 70))
    g.loft([(bow_point(-1), .012, .012, bow_w(-1)), (N0, .012, .012, {"Nock": 1}),
            (bow_point(1), .012, .012, bow_w(1))], PALE, sides=4, axis=(0, 0, 1))
    return g


def build_platform_geo():
    g = Geo()
    for i in range(5):
        g.box(((i - 2) * .22, 0, -.03), (.212, 1.0, .06), DECK if i % 2 == 0 else DECK2)
    g.box((0, 0, -.085), (1.0, .9, .05), OAK)
    g.box((0, .5, -.045), (.5, .03, .09), PLATFORM_STRIP)
    for sx in (-1, 1):
        for sy in (-1, 1):
            g.loft([((sx*.41, sy*.36, -.08), .05, .05), ((sx*.52, sy*.45, -.25), .058, .058)],
                   OAK, sides=6, ref=(0, 1, 0))
        g.loft([((sx*.5, -.42, -.215), .028, .028), ((sx*.44, .36, -.105), .028, .028)],
               BRACE, sides=5, ref=(0, 0, 1))
    return g


# ------------------------------------------------------------------ posing

def rot(yaw=0, pitch=0, roll=0):
    """Yaw about Z (left turn positive), pitch about X (lean back positive),
    roll about Y (lean to the figure's right positive); degrees."""
    return (Matrix.Rotation(math.radians(yaw), 4, "Z")
            @ Matrix.Rotation(math.radians(pitch), 4, "X")
            @ Matrix.Rotation(math.radians(roll), 4, "Y"))


def about(point, rotation):
    return Matrix.Translation(point) @ rotation @ Matrix.Translation(-V(point))


def aim_delta(d_parent, head0, tail0, head1, tail1):
    """World delta that moves a bone to head1->tail1 with the least twist
    relative to its parent's delta."""
    rp = d_parent.to_3x3()
    q = (rp @ (tail0 - head0)).rotation_difference(tail1 - head1)
    return (Matrix.Translation(head1) @ (q.to_matrix() @ rp).to_4x4()
            @ Matrix.Translation(-head0))


def two_bone(s, w, l1, l2, pole):
    d = w - s
    length = min(max(d.length, abs(l1 - l2) + .01), (l1 + l2) * .999)
    dn = d.normalized()
    a = (l1*l1 - l2*l2 + length*length) / (2 * length)
    h = math.sqrt(max(l1*l1 - a*a, 0))
    p = V(pole) - dn * V(pole).dot(dn)
    p.normalize()
    return s + dn*a + p*h, s + dn*length


FEET = {"L": (V((.03, .21, ANKLE_Z)), -45), "R": (V((-.02, -.21, ANKLE_Z)), -88)}


def solve(spec):
    """Pose spec -> ({bone: 4x4 world delta from rest}, resolved world hand)."""
    D = {"Root": Matrix.Identity(4)}
    D["Hips"] = (Matrix.Translation(spec["hips_pos"]) @ rot(*spec["hips"])
                 @ Matrix.Translation(-HEAD["Hips"]))
    for name in ("Spine", "Chest", "Neck", "Head"):
        D[name] = D[PARENT[name]] @ about(HEAD[name], rot(*spec[name.lower()]))

    def arm(side, wrist, direction, pole):
        ua, fa, hand = f"UpperArm.{side}", f"ForeArm.{side}", f"Hand.{side}"
        s = D["Chest"] @ HEAD[ua]
        e, w = two_bone(s, wrist, (HEAD[fa] - HEAD[ua]).length,
                        (HEAD[hand] - HEAD[fa]).length, pole)
        D[ua] = aim_delta(D["Chest"], HEAD[ua], HEAD[fa], s, e)
        D[fa] = aim_delta(D[ua], HEAD[fa], HEAD[hand], e, w)
        D[hand] = aim_delta(D[fa], HEAD[hand], TAIL[hand], w, w + direction)
        return w

    lh_dir = V(spec["lh_dir"]).normalized()
    w = arm("L", V(spec["grip"]) - lh_dir * HAND_LEN, lh_dir, spec["lpole"])
    grip = w + lh_dir * HAND_LEN
    rbow = spec["bow"].to_matrix()
    D["Bow"] = Matrix.Translation(grip) @ rbow.to_4x4() @ Matrix.Translation(-G0)
    ns = D["Bow"] @ N0

    rh_dir, rpole = V(spec["rh_dir"]).normalized(), V(spec["rpole"])
    mode = spec.get("rh_mode", "world")
    if mode == "string":
        wrist = ns + (rbow @ V((1, 0, 0))) * (spec["draw"] * DRAW_LEN) - rh_dir * FINGER
    elif mode == "chest":
        rc = D["Chest"].to_3x3()
        wrist, rh_dir, rpole = D["Chest"] @ V(spec["rh"]), (rc @ rh_dir).normalized(), rc @ rpole
    else:
        wrist = V(spec["rh"])
    w = arm("R", wrist, rh_dir, rpole)
    finger = w + rh_dir * FINGER

    g = spec["g"] ** 3
    nock = ns.lerp(finger, g)
    bend = min((nock - ns).length / DRAW_LEN, 1.15) * LIMB_BEND
    for part, sign in (("Upper", 1), ("Lower", -1)):
        r = Matrix.Rotation(sign * bend, 4, "Y")
        D[f"Bow{part}1"] = D["Bow"] @ about(HEAD[f"Bow{part}1"], r)
        D[f"Bow{part}2"] = D[f"Bow{part}1"] @ about(HEAD[f"Bow{part}2"], r)
    aim = ((D["Bow"] @ A0) - nock).normalized()
    q = (rbow @ (A0 - N0).normalized()).rotation_difference(aim)
    D["Nock"] = (Matrix.Translation(nock) @ (q.to_matrix() @ rbow).to_4x4()
                 @ Matrix.Translation(-N0))

    for side in ("L", "R"):
        th, sh, ft = f"Thigh.{side}", f"Shin.{side}", f"Foot.{side}"
        pos, yaw = FEET[side]
        s = D["Hips"] @ HEAD[th]
        fwd = rot(yaw).to_3x3() @ V((0, 1, 0))
        k, a = two_bone(s, pos, (HEAD[sh] - HEAD[th]).length,
                        (HEAD[ft] - HEAD[sh]).length, fwd)
        D[th] = aim_delta(D["Hips"], HEAD[th], HEAD[sh], s, k)
        D[sh] = aim_delta(D[th], HEAD[sh], HEAD[ft], k, a)
        D[ft] = Matrix.Translation(a) @ rot(yaw) @ Matrix.Translation(-HEAD[ft])
    resolved = dict(spec, rh=wrist.copy(), rh_dir=rh_dir.copy(), rpole=V(rpole), rh_mode="world")
    return D, resolved


def resolve(spec):
    return solve(spec)[1]


def blend(a, b, t):
    out = {"rh_mode": "world"}
    for key, va in a.items():
        vb = b[key]
        if isinstance(va, Quaternion):
            out[key] = va.slerp(vb, t)
        elif isinstance(va, Vector):
            out[key] = va.lerp(vb, t)
        elif isinstance(va, tuple):
            out[key] = tuple(x + (y - x) * t for x, y in zip(va, vb))
        elif isinstance(va, (int, float)):
            out[key] = va + (vb - va) * t
    return out


def q_bow(yaw, cant):
    """Bow delta: `cant` tips the upper limb forward, then `yaw` about Z.
    yaw -90 points the rest arrow direction (-X) along +Y."""
    return (Matrix.Rotation(math.radians(cant), 3, "X").to_quaternion()
            @ Matrix.Rotation(math.radians(yaw), 3, "Z").to_quaternion())


def pose_idle(phase=0.0):
    s, c = math.sin(phase), math.sin(phase + 1.1)
    return {
        "hips_pos": V((.006 * s, 0, .922 + .004 * c)), "hips": (-55, 0, 0),
        "spine": (8, -.6 * c, .5 * s), "chest": (8, -1.2 * c, .6 * s),
        "neck": (20, 0, 0), "head": (22 + 3 * s, 2 * c, 0),
        "grip": V((-.275, .20, .90 + .006 * c)), "bow": q_bow(-90, -18 + 1.5 * s),
        "lh_dir": V((0, .3, -.95)), "lpole": V((-.5, -.8, 0)),
        "rh_mode": "chest", "rh": V((.255, .04, .915)), "rh_dir": V((0, .25, -1)),
        "rpole": V((.2, -1, 0)), "draw": 0.0, "g": 0.0,
    }


def pose_ready():
    return {
        "hips_pos": V((0, -.01, .92)), "hips": (-68, 0, 0),
        "spine": (4, 0, 0), "chest": (6, 0, 0), "neck": (25, 0, 0), "head": (30, 0, 0),
        "grip": V((.11, .52, 1.22)), "bow": q_bow(-92, -18),
        "lh_dir": V((.45, .8, -.4)), "lpole": V((-.7, -.2, -.7)),
        "rh_mode": "string", "rh": V((0, 0, 0)), "rh_dir": V((.05, .95, -.3)),
        "rpole": V((.5, -.7, -.5)), "draw": 0.0, "g": 1.0,
    }


def pose_full():
    return {
        "hips_pos": V((-.01, -.025, .92)), "hips": (-80, 0, 0),
        "spine": (-4, 0, 3), "chest": (-6, 0, 2), "neck": (40, 0, -2), "head": (45, 0, -3),
        "grip": V((.11, .74, 1.49)), "bow": q_bow(-93.5, 0),
        "lh_dir": V((.6, .8, 0)), "lpole": V((-.4, 0, -1)),
        "rh_mode": "string", "rh": V((0, 0, 0)), "rh_dir": V((0, 1, 0)),
        "rpole": V((-.15, -1, .3)), "draw": 1.0, "g": 1.0,
    }


def pose_follow():
    p = pose_full()
    p.update({
        "chest": (-10, 0, 3), "grip": V((.11, .745, 1.47)), "bow": q_bow(-93.5, -8),
        "rh_mode": "world", "rh": V((.10, -.24, 1.58)), "rh_dir": V((.25, .85, .35)),
        "rpole": V((-.2, -1, .45)), "draw": 0.0, "g": 0.0,
    })
    return p


def pose_quiver():
    p = pose_ready()
    p.update({
        "hips": (-72, 0, 0), "spine": (0, 0, 2), "chest": (0, 0, 2),
        "neck": (32, 0, 0), "head": (37, 0, 0),
        "grip": V((.11, .64, 1.34)), "bow": q_bow(-93, -12),
        "lh_dir": V((.5, .8, -.2)), "lpole": V((-.6, -.1, -.8)),
        "rh_mode": "chest", "rh": V((.17, -.10, 1.60)), "rh_dir": V((-.1, -.7, -.5)),
        "rpole": V((.7, .5, .8)), "draw": 0.0, "g": 0.0,
    })
    return p


def pose_carry():
    """Reload: the fresh arrow swings round the outside of the shoulder."""
    p = blend(resolve(pose_quiver()), resolve(pose_ready()), .6)
    p.update({"rh": V((.30, .06, 1.40)), "rh_dir": V((-.3, .9, -.2)),
              "rpole": V((.7, -.5, -.3)), "g": 0.0})
    return p


def ease(kind, t):
    if kind == "smooth":
        return t * t * (3 - 2 * t)
    if kind == "in":
        return t * t
    if kind == "out":
        return 1 - (1 - t) ** 2
    return t


def keyed(keys):
    """keys: [(time 0..1, resolved spec, easing into this key)] -> f(t)."""
    def f(t):
        for (t0, a, _), (t1, b, kind) in zip(keys, keys[1:]):
            if t <= t1 + 1e-9:
                return blend(a, b, ease(kind, min(max((t - t0) / (t1 - t0), 0), 1)))
        return keys[-1][1]
    return f


def clips():
    ready, full, follow = resolve(pose_ready()), resolve(pose_full()), resolve(pose_follow())
    ready_open = dict(ready, g=0.0)       # same pose: the hand rests on the straight string
    snap = dict(blend(full, follow, .5), g=0.0)
    return [
        ("Idle", 120, lambda t: resolve(pose_idle(math.tau * t))),
        ("Draw", DRAW_FRAMES, keyed([(0, ready, ""), (1, full, "smooth")])),
        # The string snaps forward in the first frame; the arm follows through.
        ("Loose", LOOSE_FRAMES, keyed([(0, full, ""), (1 / LOOSE_FRAMES, snap, "linear"), (1, follow, "out")])),
        ("Reload", RELOAD_FRAMES, keyed([(0, follow, ""), (.36, resolve(pose_quiver()), "smooth"),
                              (.68, pose_carry(), "in"), (1, ready_open, "out")])),
        ("Ready", 1, lambda t: ready),
    ]


# ------------------------------------------------------------------- build

def clear_scene():
    for obj in list(bpy.data.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    for block in (bpy.data.meshes, bpy.data.materials, bpy.data.cameras, bpy.data.lights,
                  bpy.data.armatures, bpy.data.actions):
        for item in list(block):
            block.remove(item)


def build_rig():
    data = bpy.data.armatures.new("ArcherRig")
    arm = bpy.data.objects.new("ArcherRig", data)
    bpy.context.scene.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="EDIT")
    for name, parent, head, tail in BONES:
        eb = data.edit_bones.new(name)
        eb.head, eb.tail = head, tail
        eb.roll = 0
        eb.use_connect = False
        eb.use_deform = True
        if parent:
            eb.parent = data.edit_bones[parent]
    bpy.ops.object.mode_set(mode="OBJECT")
    for pb in arm.pose.bones:
        pb.rotation_mode = "QUATERNION"
    return arm


def skin(obj, arm, geo):
    groups = {name: obj.vertex_groups.new(name=name) for name, *_ in BONES}
    for i, weights in enumerate(geo.wt):
        total = sum(weights.values())
        assert weights and len(weights) <= 4, (i, weights)
        for name, value in weights.items():
            groups[name].add([i], value / total, "REPLACE")
    obj.parent = arm
    mod = obj.modifiers.new("Armature", "ARMATURE")
    mod.object = arm


def bake(arm):
    rest = {b.name: b.matrix_local.copy() for b in arm.data.bones}
    arm.animation_data_create()
    made = []
    for name, frames, fn in clips():
        action = bpy.data.actions.new(name)
        arm.animation_data.action = action
        last = {}
        for frame in range(frames + 1):
            D, _ = solve(fn(frame / frames))
            for bone, parent, _, _ in BONES:
                pose = D[bone] @ rest[bone]
                if parent:
                    local0 = rest[parent].inverted() @ rest[bone]
                    local1 = (D[parent] @ rest[parent]).inverted() @ pose
                else:
                    local0, local1 = rest[bone], pose
                loc, q, _ = (local0.inverted() @ local1).decompose()
                if q.dot(last.get(bone, Quaternion())) < 0:
                    q.negate()
                last[bone] = q
                pb = arm.pose.bones[bone]
                pb.rotation_quaternion = q
                pb.keyframe_insert("rotation_quaternion", frame=frame, group=bone)
                if bone in LOC_BONES:
                    pb.location = loc
                    pb.keyframe_insert("location", frame=frame, group=bone)
                else:
                    assert loc.length < 1e-4, (name, frame, bone, loc)
        made.append(action)
    # Self-check: the keyed pose reproduces the solved world matrices.
    name, frames, fn = clips()[1]
    select_clip(arm, name, frames)
    D, _ = solve(fn(1.0))
    for bone in D:
        got, want = arm.pose.bones[bone].matrix, D[bone] @ rest[bone]
        err = max(abs(got[r][c] - want[r][c]) for r in range(4) for c in range(4))
        assert err < 1e-4, (bone, err)
    for action in made:
        for fc in getattr(action, "fcurves", []):
            for kp in fc.keyframe_points:
                kp.interpolation = "LINEAR"
    arm.animation_data.action = None
    for action in made:
        track = arm.animation_data.nla_tracks.new()
        track.name = action.name
        track.strips.new(action.name, 0, action).name = action.name
    for pb in arm.pose.bones:
        pb.location, pb.rotation_quaternion = (0, 0, 0), (1, 0, 0, 0)


def select_clip(arm, name, frame):
    """Show one clip at one frame (preview only)."""
    ad = arm.animation_data
    for track in ad.nla_tracks:
        track.mute = True
    action = next(a for a in bpy.data.actions if a.name == name or a.name.startswith(name))
    ad.action = action
    if hasattr(ad, "action_slot") and ad.action_slot is None and len(action.slots):
        ad.action_slot = action.slots[0]
    bpy.context.scene.frame_set(frame)
    bpy.context.view_layer.update()


def build():
    clear_scene()
    scene = bpy.context.scene
    scene.render.fps, scene.render.fps_base = FPS, 1
    scene.frame_start, scene.frame_end = 0, 120
    arm = build_rig()
    mat = material("ArcherMat")
    arrow_mat = material("ArrowMat")

    geo = build_archer_geo()
    archer = geo.to_object("Archer", mat)
    skin(archer, arm, geo)

    nocked = Geo()
    aim = (A0 - N0).normalized()
    arrow_geo(nocked, N0 - aim * .012, aim, wide=(0, 1, 0))
    bone = arm.data.bones["Nock"]
    to_bone = (bone.matrix_local @ Matrix.Translation((0, bone.length, 0))).inverted()
    nocked_obj = nocked.to_object("NockedArrow", arrow_mat, transform=to_bone)
    nocked_obj.parent, nocked_obj.parent_type, nocked_obj.parent_bone = arm, "BONE", "Nock"
    nocked_obj.matrix_parent_inverse = Matrix.Identity(4)

    flying = Geo()
    arrow_geo(flying, (0, -ARROW_LEN / 2, 0), (0, 1, 0), wide=(1, 0, 0))
    flying.to_object("Arrow", arrow_mat)

    platform = build_platform_geo()
    platform.to_object("Platform", material("PlatformMat"))

    bake(arm)
    tris = {"Archer": geo.tris(), "NockedArrow": nocked.tris(), "Arrow": flying.tris(),
            "Platform": platform.tris()}
    print("M61B triangles", tris, "total", sum(tris.values()))
    return arm


def export(path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    bpy.ops.export_scene.gltf(
        filepath=path, export_format="GLB", export_yup=True, use_selection=False,
        export_apply=False, export_cameras=False, export_lights=False,
        export_texcoords=False, export_normals=True, export_tangents=False,
        export_materials="EXPORT", export_vertex_color="MATERIAL",
        export_all_vertex_colors=False, export_morph=False, export_skins=True,
        export_influence_nb=4, export_all_influences=False, export_def_bones=False,
        export_rest_position_armature=True, export_animations=True,
        export_animation_mode="ACTIONS", export_force_sampling=True,
        export_frame_range=False, export_frame_step=1, export_anim_slide_to_zero=True,
        export_optimize_animation_size=True,
        export_optimize_animation_keep_anim_armature=True, export_extras=False,
    )
    print("M61B wrote", path, os.path.getsize(path), "bytes")


# ----------------------------------------------------------------- preview

def setup_stage():
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE_NEXT"
    scene.render.resolution_x = scene.render.resolution_y = 700
    scene.render.image_settings.file_format = "PNG"
    scene.view_settings.view_transform = "Standard"
    world = bpy.data.worlds.new("PreviewWorld")
    world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs[0].default_value = (.42, .5, .38, 1)
    bg.inputs[1].default_value = .9
    scene.world = world
    sun = bpy.data.objects.new("PreviewSun", bpy.data.lights.new("PreviewSun", "SUN"))
    sun.data.energy = 3.2
    sun.rotation_euler = (math.radians(48), 0, math.radians(35))
    scene.collection.objects.link(sun)
    cam = bpy.data.objects.new("PreviewCam", bpy.data.cameras.new("PreviewCam"))
    cam.data.type = "ORTHO"
    scene.collection.objects.link(cam)
    scene.camera = cam
    return cam


def aim_camera(cam, azimuth, elevation, scale=2.9, target=(0, .12, .82)):
    az, el = math.radians(azimuth), math.radians(elevation)
    d = V((math.cos(el) * math.sin(az), math.cos(el) * math.cos(az), math.sin(el)))
    cam.location = V(target) + d * 12
    cam.rotation_euler = d.to_track_quat("Z", "Y").to_euler()
    cam.data.ortho_scale = scale


def shot(cam, path, azimuth, elevation, **kw):
    aim_camera(cam, azimuth, elevation, **kw)
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print("M61B preview", path)


def previews(arm, folder):
    os.makedirs(folder, exist_ok=True)
    flying = bpy.data.objects.get("Arrow")
    if flying:
        flying.hide_render = True
    cam = setup_stage()
    views = [
        ("idle_f0", "Idle", 0, 40, 50), ("ready", "Draw", 0, 40, 50),
        ("full_draw", "Draw", DRAW_FRAMES, 40, 50), ("follow_through", "Loose", LOOSE_FRAMES, 40, 50),
        ("loose_f1", "Loose", 1, 40, 50), ("reload_quiver", "Reload", 3, 40, 50),
        ("reload_mid", "Reload", 6, 40, 50), ("full_draw_front", "Draw", DRAW_FRAMES, 0, 8),
        ("full_draw_side", "Draw", DRAW_FRAMES, 90, 5), ("full_draw_behind", "Draw", DRAW_FRAMES, 215, 50),
        ("idle_behind", "Idle", 0, 215, 50), ("mid_draw_side", "Draw", DRAW_FRAMES // 2, 90, 5),
        ("full_draw_back", "Draw", DRAW_FRAMES, 270, 15), ("idle_back", "Idle", 0, 150, 15),
    ]
    nocked = bpy.data.objects.get("NockedArrow")
    for label, clip, frame, az, el in views:
        select_clip(arm, clip, frame)
        if nocked:
            nocked.hide_render = clip in ("Idle", "Loose") or label == "reload_quiver"
        shot(cam, os.path.join(folder, f"{label}.png"), az, el)
    # The loose arrow and the rest pose, for reference.
    if flying:
        flying.hide_render = False
    for obj in bpy.data.objects:
        if obj.type == "MESH" and obj.name != "Arrow":
            obj.hide_render = True
    shot(cam, os.path.join(folder, "arrow.png"), 30, 50, scale=1.0, target=(0, 0, 0))


def reimport(path, folder):
    clear_scene()
    bpy.ops.import_scene.gltf(filepath=path)
    arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    print("M61B reimport objects", sorted(o.name for o in bpy.data.objects))
    print("M61B reimport actions", sorted(a.name for a in bpy.data.actions))
    os.makedirs(folder, exist_ok=True)
    cam = setup_stage()
    flying = bpy.data.objects.get("Arrow")
    if flying:
        flying.hide_render = True
    select_clip(arm, "Draw", DRAW_FRAMES)
    shot(cam, os.path.join(folder, "reimport_full_draw.png"), 40, 50)
    shot(cam, os.path.join(folder, "reimport_full_draw_side.png"), 90, 5)
    select_clip(arm, "Idle", 0)
    shot(cam, os.path.join(folder, "reimport_idle.png"), 40, 50)


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []

    def opt(flag, default=None):
        return argv[argv.index(flag) + 1] if flag in argv else default
    preview = opt("--preview")
    if "--reimport" in argv:
        reimport(os.path.abspath(opt("--reimport")), preview or ".")
        return
    if "--out" not in argv:
        sys.exit("m61b_archer.py: --out FILE.glb is required")
    out = os.path.abspath(opt("--out"))
    arm = build()
    export(out)
    if preview:
        previews(arm, preview)


main()
