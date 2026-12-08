"""Milestone 63: the Musketeer, built by script in the style of the bold archer.

The bold Longbow archer (m61b_archer.py) is the model for the cast, so this
figure keeps its skeleton, proportions, rest pose, stance, material and the
weight of its shapes: big, few masses, a dark body and bright trim. What
differs is what makes it a musketeer at 60-110 px from a high three-quarter
camera: a wide-brimmed hat with the right side pinned up and a big scarlet
plume (the archer wears a hood), a deep navy coat with gold edging, cream
crossed belts, big cream cuffs, a scarlet sash, tall boots with pale cuffs,
and a musket about twice as thick as a real one (amber stock, light pewter
barrel, brass bands, a lock and hammer block).

The archer's Bow and Nock bones are replaced by a Musket bone (location and
rotation) and a Ramrod bone (location, child of Musket). The stand is the
Musketeer stand of m61b_pots.py (deck, sandbag breastwork, blue pennant),
here as the Platform node with its deck top at Z=0 like the archer's.

Run headless (Blender 4.5 LTS):

    Blender -b --factory-startup -P scripts/art/m63_musketeer.py -- --out FILE.glb
        [--preview DIR]            also render preview stills of the built scene
        [--reimport FILE.glb]      instead of building: import a .glb and render
                                   the aim pose from it into --preview DIR, and
                                   the archer and musketeer side by side
        [--archer FILE.glb]        with --reimport: the archer to stand beside
                                   (default assets/art-3d/longbow-archer.glb)

Blender space: Z up, the musketeer aims along +Y, feet on Z=0, 1.75 units
tall (the game scales the figure; nothing here is pre-scaled).
The rest pose is a T-pose facing +Y; every pose is solved in this script
(forward kinematics for the trunk, two-bone IK for arms and legs, the hands
held to points on the musket) and baked to one key per frame, so the build
is deterministic and has no constraints.
"""

import math
import os
import sys

import bpy
from mathutils import Matrix, Quaternion, Vector

FPS = 60
# One frame is one sim tick. A clip of N frames has N + 1 keys (0..N) and
# lasts N/60 s, as the archer's do.
DRAW_FRAMES, LOOSE_FRAMES, RELOAD_FRAMES = 8, 6, 22
IDLE_FRAMES = 120

# Palette. Same reasoning as the archer (m61b_archer.py): the ground is mid
# green grass and a light tan road, lit warm by day and dim blue by night,
# so the body is dark and the trim light and saturated. The coat is a deep
# navy, clearly blue, so the figure is told apart from the archer's green.
COAT = "#25387F"          # coat, shoulder cape
COAT_DK = "#1B2A62"       # body under the cape, a step darker
SLEEVE = "#2B4290"        # sleeves, a step lighter so the arms read on the body
BREECH = "#161A2C"        # breeches
HAT = "#1A1F3A"           # felt hat
TRIM = "#FFC93C"          # gold: hat band, brim edge, coat edges, buttons
CREAM = "#F4E4BC"         # crossed belts, collar, cuffs, gloves
SCARLET = "#FF4A2E"       # plume, sash
SKIN = "#EDAD80"
HAIR = "#3A2418"
BOOT = "#3E2418"
BOOT_CUFF = "#F4E4BC"
STOCK = "#F7A436"         # warm amber stock (the archer's stave colour family)
STOCK_DK = "#C9772A"      # butt and wrist underside, a little darker
BARREL = "#D4DEE6"        # light pewter: it must not vanish on grass
LOCK = "#AEB9C2"
HAMMER = "#3A4050"
BRASS = "#FFC93C"
ROD = "#F4E4BC"
LEAD = "#2A3240"          # the ball: near-black blue-grey
HOT = "#FFE14A"           # tracer, nearest the ball
HOT2 = "#FF8A1E"
EMBER = "#8A1A12"         # tracer tail
# Stand colours are m61b_pots.py's musket_stand(), unchanged.
OAK = "#AE784C"
OAK2 = "#9C6A42"
WALNUT = "#815138"
CANVAS = "#D8BD88"
CANVAS2 = "#C5A673"
CRIMSON = "#C43D37"
PENNANT = "#245FA1"
PAD = "#26374B"
GOLD = "#DFAD59"

V = Vector


def rgb(hex_color):
    """sRGB hex to linear RGBA (glTF COLOR_0 is linear)."""
    out = []
    for i in (1, 3, 5):
        c = int(hex_color[i:i+2], 16) / 255
        out.append(c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4)
    return (*out, 1.0)


def wob(a, k=0.0):
    """Deterministic organic wobble for angle a (the stand's sandbags)."""
    return math.sin(3 * a + .8 + k) + .45 * math.sin(5 * a + 1 + 1.7 * k)


# ---------------------------------------------------------------- skeleton
# The body bones are the archer's, joint for joint.

HIP_Z, ANKLE_Z = .90, .09
SHO = V((.19, 0, 1.42))
ELB = V((.47, 0, 1.42))
WRI = V((.72, 0, 1.42))
HAND_LEN = .065           # wrist to the middle of the fist

# The musket, in its own frame: origin on the barrel axis at the breech,
# +Y along the barrel to the muzzle, +Z the top (sights), +X the lock side.
MUZZLE_Y = .86
BUTT_C = V((0, -.43, -.105))       # middle of the butt plate
BUTT_FOOT = V((0, -.44, -.105))    # the butt plate's face, on the ground in Reload
RH_GRIP = V((0, -.10, -.06))       # trigger hand on the wrist of the stock
ROD_Y0, ROD_Y1, ROD_Z = .25, .80, -.085   # ramrod in its pipe under the stock
ROD_OVER = -ROD_Z                  # lift from the pipe onto the barrel axis
MUSKET_LEN = MUZZLE_Y + .445
# Rest: the musket lies in the right hand, level, along +Y.
M0 = V((WRI.x + HAND_LEN, 0, 1.42)) - RH_GRIP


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
        ("Musket", "Root", M0.copy(), M0 + V((0, .2, 0))),
        ("Ramrod", "Musket", M0 + V((0, ROD_Y0, ROD_Z)), M0 + V((0, ROD_Y1, ROD_Z))),
    ]
    return b


BONES = _bones()
HEAD = {name: head for name, _, head, _ in BONES}
TAIL = {name: tail for name, _, _, tail in BONES}
PARENT = {name: parent for name, parent, _, _ in BONES}
LOC_BONES = ("Hips", "Musket", "Ramrod")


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
             caps=(True, True), smooth=True, cols=None, wobble=0.0, phase=0.0):
        """Skin rings along a path. Section: (centre, r_ref, r_other[, weights]).

        r_ref is the radius along `ref` (made perpendicular to the path) and
        r_other the radius along path x ref. Faces wind outward. `cols`, if
        given, is one colour per section.
        """
        color = rgb(color) if isinstance(color, str) else color
        ref = V(ref)
        rings, ring_cols = [], []
        n = len(secs)
        for k, sec in enumerate(secs):
            c = V(sec[0])
            if axis is not None:
                t = V(axis).normalized()
            else:
                t = (V(secs[min(k+1, n-1)][0]) - V(secs[max(k-1, 0)][0])).normalized()
            rr = ref
            if abs(rr.dot(t)) > .97:
                rr = V((1, 0, 0)) if abs(t.x) < .9 else V((0, 1, 0))
            u = (rr - t * rr.dot(t)).normalized()
            v = t.cross(u)
            sw = sec[3] if len(sec) > 3 and sec[3] is not None else w
            col = rgb(cols[k]) if cols else color
            ring = []
            for i in range(sides):
                a = math.tau * i / sides
                r = 1 + wobble * wob(a, phase + .9 * k)
                ring.append(self.vert(c + u * (sec[1] * r * math.cos(a))
                                      + v * (sec[2] * r * math.sin(a)), col, sw))
            rings.append(ring)
            ring_cols.append((col, sw))
        for k in range(n - 1):
            for i in range(sides):
                j = (i + 1) % sides
                self.face((rings[k][i], rings[k][j], rings[k+1][j], rings[k+1][i]), smooth)
        for end, flip in ((0, True), (n - 1, False)):
            if not caps[0 if end == 0 else 1]:
                continue
            col, sw = ring_cols[end]
            centre = self.vert(secs[end][0], col, sw)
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
                  ref=(1, 0, 0), steps=(-72, -40, -12, 12, 40, 72), wobble=0.0, phase=0.0):
        c, axis = V(c), V(axis).normalized()
        secs = []
        for deg in steps:
            a = math.radians(deg)
            secs.append((c + axis * (r_axis * math.sin(a)),
                         r_ref * math.cos(a), r_other * math.cos(a)))
        self.loft(secs, color, w, sides=sides, ref=ref, axis=axis, wobble=wobble, phase=phase)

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

    def prism(self, outline, thick, color, centre=(0, 0, 0), w=None):
        """Extrude a closed outline in the XZ plane both ways along Y by thick/2."""
        color = rgb(color)
        cx, cy, cz = centre
        front = [self.vert((cx + u, cy + thick/2, cz + z), color, w) for u, z in outline]
        back = [self.vert((cx + u, cy - thick/2, cz + z), color, w) for u, z in outline]
        n = len(outline)
        self.face(list(reversed(front)), False)
        self.face(back, False)
        for i in range(n):
            j = (i + 1) % n
            self.face((front[i], front[j], back[j], back[i]), False)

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


# Coat outline: (z, half-width along X, half-depth along Y), hem to collar.
COAT_PROFILE = [(.56, .262, .212), (.64, .244, .196), (.76, .218, .168), (.90, .19, .138),
                (1.05, .167, .12), (1.17, .184, .127), (1.27, .212, .137),
                (1.38, .222, .142), (1.45, .172, .112), (1.49, .07, .07)]


def coat_r(z):
    for (z0, x0, y0), (z1, x1, y1) in zip(COAT_PROFILE, COAT_PROFILE[1:]):
        if z <= z1:
            t = min(max((z - z0) / (z1 - z0), 0), 1)
            return x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
    return COAT_PROFILE[-1][1], COAT_PROFILE[-1][2]


def on_coat(a_deg, z, out=.012):
    """Point on the coat surface at angle a (90 = front, +Y) and height z,
    `out` beyond it, and the outward normal there."""
    rx, ry = coat_r(z)
    a = math.radians(a_deg)
    p = V((rx * math.cos(a), ry * math.sin(a), z))
    n = V((math.cos(a) / rx, math.sin(a) / ry, 0)).normalized()
    return p + n * out, n


def body_weights(z):
    if z < .98:
        return {"Hips": 1}
    if z < 1.12:
        return {"Hips": .5, "Spine": .5}
    if z < 1.22:
        return {"Spine": 1}
    if z < 1.31:
        return {"Spine": .5, "Chest": .5}
    return {"Chest": 1}


def strap(g, path, color, width=.034, thick=.011, out=.012):
    """A flat strap lying on the coat along [(angle, z), ...]."""
    secs = []
    for a, z in path:
        p, n = on_coat(a, z, out)
        secs.append((p, thick, width, body_weights(z)))
    ref = secs[len(secs) // 2][0].copy()
    ref.z = 0
    g.loft(secs, color, sides=4, ref=ref, smooth=False)


def build_figure_geo():
    g = Geo()
    hips, chest = {"Hips": 1}, {"Chest": 1}
    hs = {"Hips": .5, "Spine": .5}

    # Legs: dark breeches, tall boots with a wide pale bucket cuff at the knee.
    for side, sx in (("L", -1), ("R", 1)):
        x = sx * .095
        shin = {f"Shin.{side}": 1}
        g.capsule((x, 0, HIP_Z), (x, 0, .50), .1, .076, BREECH, {f"Thigh.{side}": 1})
        g.capsule((x, 0, .47), (x, 0, ANKLE_Z), .084, .078, BOOT, shin)
        g.loft([((x, 0, .40), .09, .09), ((x, 0, .44), .108, .108), ((x, 0, .50), .118, .118)],
               BOOT_CUFF, shin, axis=(0, 0, 1), caps=(False, True))
        g.loft([((x, -.095, .04), .045, .04), ((x, -.055, .065), .074, .065),
                ((x, .06, .055), .074, .055), ((x, .155, .04), .068, .04),
                ((x, .215, .028), .044, .024)],
               BOOT, {f"Foot.{side}": 1}, axis=(0, 1, 0))

    # Long navy coat flaring to the knee, gold hem and front edge, gold
    # buttons, a scarlet sash with a knot at the left hip.
    g.loft([((0, 0, z), rx, ry, body_weights(z)) for z, rx, ry in COAT_PROFILE],
           COAT_DK, sides=10, axis=(0, 0, 1))
    g.loft([((0, 0, .545), .272, .222), ((0, 0, .60), .262, .212)], TRIM, hips, sides=10,
           axis=(0, 0, 1), caps=(True, False))
    strap(g, [(90, .58), (90, .76), (90, .98)], TRIM, width=.022, thick=.006, out=.004)
    for z in (1.12, 1.19, 1.26):
        p, n = on_coat(90, z, .012)
        g.box(p, (.03, .025, .03), TRIM, body_weights(z))
    g.loft([((0, 0, .985), .182, .136), ((0, 0, 1.03), .186, .14), ((0, 0, 1.08), .178, .132)],
           SCARLET, hs, sides=10, axis=(0, 0, 1))
    knot, _ = on_coat(160, 1.03, .03)
    g.ellipsoid(knot, (0, 0, 1), .05, .05, .045, SCARLET, hips, sides=6, steps=(-60, 0, 60))
    for dz, da in ((0, -6), (.02, 8)):
        top, _ = on_coat(160 + da, 1.0, .03)
        bot, _ = on_coat(162 + da * 2, .80 + dz, .045)
        g.loft([(top, .04, .012), (bot, .03, .01)], SCARLET, hips, sides=4,
               ref=(math.cos(math.radians(160)), math.sin(math.radians(160)), 0), smooth=False)

    # Cream crossed belts, front and back, from each shoulder to the other hip.
    strap(g, [(128, 1.33), (106, 1.20), (84, 1.08), (62, .96)], CREAM)
    strap(g, [(52, 1.33), (74, 1.20), (96, 1.08), (118, .96)], CREAM)
    strap(g, [(232, 1.33), (254, 1.20), (276, 1.08), (298, .96)], CREAM)
    strap(g, [(308, 1.33), (286, 1.20), (264, 1.08), (242, .96)], CREAM)

    # Neck, the archer's big head, hair at the back.
    g.capsule((0, 0, 1.44), (0, 0, 1.55), .056, .054, SKIN, {"Neck": 1})
    head = {"Head": 1}
    g.ellipsoid((0, .015, 1.655), (0, 0, 1), .135, .112, .118, SKIN, head, sides=10,
                steps=(-78, -48, -18, 12, 42, 72))
    g.box((0, .135, 1.64), (.03, .03, .05), "#D08A62", head)        # nose
    g.loft([((0, -.07, 1.70), .124, .07), ((0, -.08, 1.62), .13, .075),
            ((0, -.085, 1.52), .12, .06), ((0, -.07, 1.47), .08, .04)],
           HAIR, head, sides=10, axis=(0, 0, -1))

    # Shoulder cape in coat blue with a gold edge, a big cream falling collar.
    g.loft([((0, 0, 1.30), .29, .19), ((0, 0, 1.38), .29, .19),
            ((0, 0, 1.46), .27, .17), ((0, 0, 1.52), .21, .14),
            ((0, 0, 1.565), .11, .10, {"Chest": .5, "Neck": .5})],
           COAT, chest, sides=12, axis=(0, 0, 1))
    g.loft([((0, 0, 1.282), .302, .198), ((0, 0, 1.322), .298, .196)], TRIM, chest,
           sides=12, axis=(0, 0, 1), caps=(True, False))
    g.loft([((0, .012, 1.47), .232, .17), ((0, .01, 1.51), .2, .15),
            ((0, 0, 1.555), .125, .112, {"Chest": .5, "Neck": .5})],
           CREAM, chest, sides=12, axis=(0, 0, 1), caps=(False, False))

    # Wide-brimmed felt hat: low crown, gold band, the brim's right side
    # pinned up against the crown, a gold brim edge, a big scarlet plume
    # sweeping from the pinned side over the crown to the back.
    hc = V((0, .0, 1.715))
    g.loft([(hc + V((0, 0, -.01)), .132, .136), (hc + V((0, 0, .07)), .128, .132),
            (hc + V((0, 0, .13)), .116, .12), (hc + V((0, 0, .16)), .085, .088)],
           HAT, head, sides=12, axis=(0, 0, 1))
    g.loft([(hc + V((0, 0, .0)), .138, .142), (hc + V((0, 0, .04)), .136, .14)],
           TRIM, head, sides=12, axis=(0, 0, 1), caps=(False, False))
    brim(g, hc, head)
    turn = Matrix.Rotation(math.radians(PIN_DEG + 10), 3, "Z")
    plume = [turn @ V(p) for p in ((.15, .03, 1.74), (.17, .02, 1.84), (.14, -.05, 1.94),
                            (.06, -.15, 1.97), (-.03, -.24, 1.90), (-.07, -.29, 1.79))]
    g.loft([(p, rw, rt) for p, rw, rt in zip(plume, (.03, .07, .085, .085, .07, .02),
                                            (.03, .04, .045, .045, .04, .015))],
           SCARLET, head, sides=6, ref=(1, 0, 0),
           cols=(SCARLET, SCARLET, SCARLET, SCARLET, "#FF7A50", CREAM))
    g.ellipsoid(turn @ V((.155, .045, 1.75)), turn @ V((1, 0, 0)), .03, .035, .035, TRIM, head, sides=6,
                steps=(-60, 0, 60))

    # Arms: navy sleeves, big flared cream gauntlet cuffs with a gold top
    # edge, chunky cream gloved hands.
    for side, sx in (("L", -1), ("R", 1)):
        def p(v):
            return V((sx * v.x, v.y, v.z))
        fore = {f"ForeArm.{side}": 1}
        g.capsule(p(SHO), p(ELB), .076, .068, SLEEVE, {f"UpperArm.{side}": 1}, ref=(0, 0, 1))
        g.capsule(p(ELB), p(WRI), .066, .06, SLEEVE, fore, ref=(0, 0, 1))
        g.loft([(p(WRI - V((.0, 0, 0))), .078, .078), (p(WRI - V((.10, 0, 0))), .1, .1),
                (p(WRI - V((.125, 0, 0))), .104, .104)],
               CREAM, fore, ref=(0, 0, 1), caps=(True, False))
        g.loft([(p(WRI - V((.125, 0, 0))), .104, .104), (p(WRI - V((.15, 0, 0))), .104, .104),
                (p(WRI - V((.15, 0, 0))), .06, .06)],
               TRIM, fore, ref=(0, 0, 1), caps=(False, False))
        g.ellipsoid(p(WRI + V((.062, 0, 0))), (sx, 0, 0), .074, .056, .062, CREAM,
                    {f"Hand.{side}": 1}, ref=(0, 1, 0), steps=(-70, -35, 0, 35, 70))

    musket_geo(g)
    return g


# The brim is pinned up on the figure's right (degrees from +X toward +Y).
PIN_DEG = -10


def brim(g, c, w):
    """Brim rings round the crown; the right (+X) side pinned up."""
    n = 20
    # (fraction from crown to edge, colour)
    rings = ((0, HAT), (.45, HAT), (.80, HAT), (.83, TRIM), (1, TRIM))
    r_in, r_out = .128, .29
    top, bot = [], []
    for f, colname in rings:
        col = rgb(colname)
        rt, rb = [], []
        for i in range(n):
            a = math.tau * i / n
            pin = max(0., math.cos(a - math.radians(PIN_DEG))) ** 2.2
            r = r_in + (r_out - r_in) * f * (1 - .62 * pin)
            lift = (f ** 1.6) * (.21 * pin - .03 * (1 - pin) * max(0., -math.sin(a)) - .012)
            p = c + V((r * math.cos(a), r * math.sin(a) * .97, lift))
            # thickness along the brim's normal, roughly: tilt with the pin
            tn = V((-math.cos(a) * pin * f * .8, -math.sin(a) * pin * f * .8, 1)).normalized()
            rt.append(g.vert(p + tn * .011, col, w))
            rb.append(g.vert(p - tn * .011, col, w))
        top.append(rt)
        bot.append(rb)
    for k in range(len(rings) - 1):
        for i in range(n):
            j = (i + 1) % n
            g.face((top[k][i], top[k+1][i], top[k+1][j], top[k][j]), True)
            g.face((bot[k][i], bot[k][j], bot[k+1][j], bot[k+1][i]), True)
    last = len(rings) - 1
    for i in range(n):
        j = (i + 1) % n
        g.face((top[last][i], bot[last][i], bot[last][j], top[last][j]), True)


def musket_geo(g):
    """The musket in its rest place (frame origin at M0), all on the Musket
    bone except the ramrod (Ramrod bone). About twice as thick as a real one."""
    m = {"Musket": 1}
    rr = {"Ramrod": 1}

    def P(x, y, z):
        return M0 + V((x, y, z))
    # Butt and wrist: one loft from the butt plate to the lock, deep and flat.
    g.loft([(P(0, -.43, -.105), .048, .098), (P(0, -.34, -.095), .046, .088),
            (P(0, -.24, -.078), .042, .066), (P(0, -.15, -.062), .034, .042),
            (P(0, -.08, -.05), .034, .04), (P(0, -.02, -.035), .04, .046)],
           STOCK, m, sides=8, ref=(1, 0, 0),
           cols=(STOCK_DK, STOCK, STOCK, STOCK, STOCK, STOCK))
    g.loft([(P(0, -.445, -.105), .05, .1), (P(0, -.425, -.105), .05, .1)], BRASS, m,
           sides=8, ref=(1, 0, 0), smooth=False)
    # Forestock under the barrel, to just short of the muzzle.
    g.loft([(P(0, -.03, -.035), .042, .046), (P(0, .30, -.034), .04, .042),
            (P(0, .78, -.03), .036, .036)], STOCK, m, sides=8, ref=(1, 0, 0))
    # Barrel: light pewter, a brass muzzle ring.
    g.loft([(P(0, -.03, 0), .032, .032), (P(0, MUZZLE_Y - .02, 0), .028, .028)],
           BARREL, m, sides=8, ref=(1, 0, 0))
    g.loft([(P(0, MUZZLE_Y - .03, 0), .034, .034), (P(0, MUZZLE_Y, 0), .034, .034),
            (P(0, MUZZLE_Y, 0), .016, .016)], BRASS, m, sides=8, ref=(1, 0, 0),
           caps=(True, False))
    # Three brass bands round barrel and stock.
    for y in (.30, .55, .76):
        g.loft([(P(0, y - .022, -.022), .05, .062), (P(0, y + .022, -.022), .05, .062)],
               BRASS, m, sides=8, ref=(1, 0, 0))
    # Lock plate and hammer on the right (+X) side, brass pan, trigger guard.
    g.box(P(.042, .02, -.03), (.026, .15, .07), LOCK, m)
    g.box(P(.05, -.025, .035), (.03, .05, .075), HAMMER, m,
          rot=Matrix.Rotation(math.radians(-25), 3, "X"))
    g.box(P(.046, .06, .02), (.03, .04, .03), BRASS, m)
    g.loft([(P(0, -.12, -.075), .012, .012), (P(0, -.12, -.12), .012, .012),
            (P(0, -.04, -.12), .012, .012), (P(0, -.02, -.07), .012, .012)],
           BRASS, m, sides=4, ref=(1, 0, 0))
    # Ramrod in its pipe: cream rod, brass head at the muzzle end.
    g.loft([(P(0, ROD_Y0, ROD_Z), .012, .012), (P(0, ROD_Y1 - .03, ROD_Z), .012, .012)],
           ROD, rr, sides=5, ref=(1, 0, 0))
    g.loft([(P(0, ROD_Y1 - .035, ROD_Z), .018, .018), (P(0, ROD_Y1, ROD_Z), .018, .018)],
           BRASS, rr, sides=5, ref=(1, 0, 0))


def ball_geo():
    """The shot in flight: a dark lead ball at the origin, a short tapered
    tracer behind it, hot yellow at the ball fading to a dark red tail.
    Nose along +Y (glTF -Z), as the archer's Arrow."""
    g = Geo()
    g.ellipsoid((0, 0, 0), (0, 1, 0), .045, .045, .045, LEAD, None, sides=8,
                steps=(-70, -35, 0, 35, 70))
    g.loft([((0, -.01, 0), .036, .036), ((0, -.07, 0), .03, .03), ((0, -.16, 0), .02, .02),
            ((0, -.24, 0), .011, .011), ((0, -.305, 0), .003, .003)],
           HOT, sides=6, ref=(1, 0, 0), caps=(False, True),
           cols=(HOT, HOT, HOT2, "#D2401A", EMBER))
    return g


def build_platform_geo():
    """The Musketeer stand of m61b_pots.py musket_stand(): the archer
    platform's deck (same size, deck top at Z=0), a sandbag breastwork along
    the front, a crimson cushion, a blue pennant and blue skirt boards."""
    g = Geo()
    for i in range(5):
        g.box(((i - 2) * .22, 0, -.03), (.212, 1.0, .06), OAK if i % 2 == 0 else OAK2)
    g.box((0, 0, -.085), (1.0, .9, .05), WALNUT)
    for sx in (-1, 1):
        for sy in (-1, 1):
            g.loft([((sx*.41, sy*.36, -.08), .05, .05), ((sx*.52, sy*.45, -.25), .058, .058)],
                   WALNUT, sides=6, ref=(0, 1, 0))
            g.box((sx * .52, sy * .45, -.235), (.13, .13, .03), PAD)
        g.loft([((sx*.5, -.42, -.215), .028, .028), ((sx*.44, .36, -.105), .028, .028)],
               OAK2, sides=5, ref=(0, 0, 1))
    for sy in (-1, 1):
        g.box((0, sy * .505, -.045), (1.02, .03, .09), PENNANT)
        for x in (-.4, -.13, .13, .4):
            g.box((x, sy * .525, -.045), (.035, .02, .035), GOLD)

    def bag(x, y, z, w, col, k):
        g.ellipsoid((x, y, z), (0, 0, 1), .055, w * .5, .075, col, None, sides=8,
                    steps=(-75, -35, 10, 55), ref=(1, 0, 0), wobble=.03, phase=k)
    xs = (-.42, -.21, 0, .21, .42)
    for k, x in enumerate(xs):
        bag(x, .40, .05, .22, CANVAS if k % 2 else CANVAS2, k)
    for k, x in enumerate((-.315, .105, .315)):
        bag(x, .405, .145, .22 if x != -.315 else .2, CANVAS2 if k % 2 else CANVAS, k + 5)
    g.ellipsoid((-.105, .40, .118), (0, 0, 1), .03, .075, .07, CRIMSON, None, sides=8,
                steps=(-60, 0, 60))
    for x in xs:
        g.box((x, .475, .05), (.03, .012, .1), WALNUT)
    g.loft([((.47, .30, 0), .018, .018), ((.47, .30, .55), .018, .018)], WALNUT, sides=6,
           ref=(0, 0, 1))
    g.prism([(0, 0), (.16, -.04), (0, -.10)], .02, PENNANT, centre=(.48, .30, .53))
    g.ellipsoid((.47, .30, .56), (0, 0, 1), .025, .025, .025, GOLD, None, sides=6,
                steps=(-50, 0, 50))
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


def basis(fwd, up):
    """Musket rotation: its +Y along `fwd`, its +Z (top) toward `up`."""
    y = V(fwd).normalized()
    z = (V(up) - y * V(up).dot(y)).normalized()
    return Matrix((y.cross(z), y, z)).transposed().to_quaternion()


FEET = {"L": (V((.03, .21, ANKLE_Z)), -45), "R": (V((-.02, -.21, ANKLE_Z)), -88)}
GAPS = {}


def solve(spec):
    """Pose spec -> ({bone: 4x4 world delta from rest}, resolved spec).

    The musket is placed by putting its point `m_at` (musket frame) at
    `m_pos` with rotation `m_rot`. m_space "world": both are world;
    "chest": both are in the chest's rest frame; "shoulder": the position
    is in the chest's rest frame, the rotation world. The hands hold musket
    points; the right hand moves to the ramrod head as `rh_rod` goes to 1.
    """
    D = {"Root": Matrix.Identity(4)}
    D["Hips"] = (Matrix.Translation(spec["hips_pos"]) @ rot(*spec["hips"])
                 @ Matrix.Translation(-HEAD["Hips"]))
    for name in ("Spine", "Chest", "Neck", "Head"):
        D[name] = D[PARENT[name]] @ about(HEAD[name], rot(*spec[name.lower()]))

    space = spec.get("m_space", "world")
    rc = D["Chest"]
    q = spec["m_rot"]
    if space == "chest":
        q = rc.to_quaternion() @ q
    pos = rc @ V(spec["m_pos"]) if space in ("chest", "shoulder") else V(spec["m_pos"])
    origin = pos - q @ V(spec["m_at"])
    D["Musket"] = Matrix.Translation(origin) @ q.to_matrix().to_4x4() @ Matrix.Translation(-M0)
    pull, over = spec["pull"], spec["over"]
    D["Ramrod"] = D["Musket"] @ Matrix.Translation((0, pull, ROD_OVER * over))

    def arm(side, centre, direction, pole):
        ua, fa, hand = f"UpperArm.{side}", f"ForeArm.{side}", f"Hand.{side}"
        wrist = centre - direction * HAND_LEN
        s = D["Chest"] @ HEAD[ua]
        e, w = two_bone(s, wrist, (HEAD[fa] - HEAD[ua]).length,
                        (HEAD[hand] - HEAD[fa]).length, pole)
        D[ua] = aim_delta(D["Chest"], HEAD[ua], HEAD[fa], s, e)
        D[fa] = aim_delta(D[ua], HEAD[fa], HEAD[hand], e, w)
        D[hand] = aim_delta(D[fa], HEAD[hand], TAIL[hand], w, w + direction)
        GAPS[side] = (w - wrist).length

    lh = origin + q @ V(spec["lh_at"])
    arm("L", lh, (q @ V(spec["lh_dir"])).normalized(), V(spec["lpole"]))
    rod_head = V((0, ROD_Y1 + pull + .045, ROD_Z + ROD_OVER * over))
    t = spec["rh_rod"]
    rh_local = V(spec["rh_at"]).lerp(rod_head, t)
    rh_dir = V(spec["rh_dir"]).normalized().lerp(V(spec["rod_dir"]).normalized(), t)
    arm("R", origin + q @ rh_local, (q @ rh_dir).normalized(), V(spec["rpole"]))

    for side in ("L", "R"):
        th, sh, ft = f"Thigh.{side}", f"Shin.{side}", f"Foot.{side}"
        fpos, yaw = FEET[side]
        s = D["Hips"] @ HEAD[th]
        fwd = rot(yaw).to_3x3() @ V((0, 1, 0))
        k, a = two_bone(s, fpos, (HEAD[sh] - HEAD[th]).length,
                        (HEAD[ft] - HEAD[sh]).length, fwd)
        D[th] = aim_delta(D["Hips"], HEAD[th], HEAD[sh], s, k)
        D[sh] = aim_delta(D[th], HEAD[sh], HEAD[ft], k, a)
        D[ft] = Matrix.Translation(a) @ rot(yaw) @ Matrix.Translation(-HEAD[ft])
    resolved = dict(spec, m_space="world", m_pos=origin.copy(), m_at=V((0, 0, 0)),
                    m_rot=q.copy())
    return D, resolved


def resolve(spec):
    return solve(spec)[1]


def muzzle_of(D):
    return D["Musket"] @ (M0 + V((0, MUZZLE_Y, 0)))


def blend(a, b, t):
    out = {"m_space": "world"}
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


# Hand holds, musket frame.
LH_FORE = V((0, .25, -.085))        # left hand under the forestock
LH_FORE_DIR = V((.75, .35, .55))
RH_DIR = V((-.75, .15, -.65))       # right fist round the wrist of the stock
ROD_DIR = V((0, 0, -1))
POCKET = V((.125, .13, 1.37))       # butt in the right shoulder, chest rest frame
# Aimed, the musket is canted a little so its lock side shows to the high camera.
CANT = Quaternion(V((0, 1, 0)), math.radians(-18))


def base(**kw):
    p = {
        "hips_pos": V((0, -.01, .92)), "hips": (-60, 0, 0),
        "spine": (0, 0, 0), "chest": (0, 0, 0), "neck": (25, 0, 0), "head": (35, 0, 0),
        "m_space": "world", "m_at": RH_GRIP.copy(), "m_pos": V((0, 0, 1)),
        "m_rot": Quaternion(),
        "lh_at": LH_FORE.copy(), "lh_dir": LH_FORE_DIR.copy(), "lpole": V((-.3, -.2, -1)),
        "rh_at": RH_GRIP.copy(), "rh_dir": RH_DIR.copy(), "rod_dir": ROD_DIR.copy(),
        "rpole": V((.8, -.6, -.4)), "rh_rod": 0.0, "pull": 0.0, "over": 0.0,
    }
    p.update(kw)
    return p


def pose_idle(phase=0.0):
    """Port arms: the musket across the body, muzzle up to the left."""
    s, c = math.sin(phase), math.sin(phase + 1.1)
    return base(
        hips_pos=V((.006 * s, 0, .922 + .004 * c)), hips=(-55, 0, 0),
        spine=(8, -.6 * c, .5 * s), chest=(8, -1.2 * c, .6 * s),
        neck=(20, 0, 0), head=(22 + 3 * s, 2 * c, 0),
        m_space="chest", m_at=RH_GRIP.copy(), m_pos=V((.15, .22, 1.02 + .006 * c)),
        m_rot=basis((-.52, .14, .84), (0, -1, .2)),
        lh_at=V((0, .30, -.075)), lh_dir=V((.9, 0, -.4)), lpole=V((-.6, -.5, -.6)),
        rh_dir=V((-.85, .2, -.5)), rpole=V((.8, -.6, -.4)),
    )


def pose_ready():
    """Musket levelled at the hip along the aim, watching."""
    return base(
        hips_pos=V((0, -.01, .915)), hips=(-60, -2, 0),
        spine=(0, -2, 0), chest=(4, -2, 0), neck=(25, 0, 0), head=(31, 0, 0),
        m_space="world", m_at=RH_GRIP.copy(), m_pos=V((.17, .08, 1.10)),
        m_rot=basis((0, 1, .04), (0, 0, 1)),
        lh_at=V((0, .22, -.085)), lh_dir=V((.75, .35, .55)), lpole=V((-.4, -.2, -1)),
        rpole=V((.8, -.5, -.6)),
    )


def pose_aim():
    """Butt in the shoulder, cheek on the stock, barrel level along +Y."""
    return base(
        hips_pos=V((0, -.02, .905)), hips=(-62, -4, 0),
        spine=(0, -3, 0), chest=(8, -3, 0), neck=(24, -10, 6), head=(30, -8, 5),
        m_space="shoulder", m_at=BUTT_C.copy(), m_pos=POCKET.copy(),
        m_rot=CANT.copy(),
        lh_at=LH_FORE.copy(), lh_dir=LH_FORE_DIR.copy(), lpole=V((-.3, -.2, -1)),
        rpole=V((1, -.2, -.3)),
    )


def pose_kick(muzzle_up, lean, shove):
    p = pose_aim()
    p.update(
        hips_pos=V((0, -.02 - shove * .4, .905)), spine=(lean * .4, -3 + lean * .4, 0),
        chest=(8, -3 + lean, 0), neck=(24, -10 + lean * .5, 6), head=(30, -8 + lean, 4),
        m_pos=POCKET + V((0, -shove, shove * .3)),
        m_rot=Quaternion(V((1, 0, 0)), math.radians(muzzle_up)) @ CANT,
    )
    return p


ROD_OUT = .48                       # ramrod drawn this far up out of its pipe


def ground_rot():
    """Reload: the musket upright in front of the figure, top toward it."""
    return basis((.04, -.02, 1), (-.9, -.1, 0))


def pose_ground(pull=0.0, over=0.0, rod=1.0):
    """Butt on the deck at the figure's front left, muzzle up, the left hand
    on the barrel, the right hand on the ramrod head."""
    return base(
        hips_pos=V((0, -.01, .90)), hips=(-55, -4, 0),
        spine=(0, -6, 0), chest=(6, -6, 0), neck=(20, -14, 0), head=(18, -12, 0),
        m_space="world", m_at=BUTT_FOOT.copy(), m_pos=V((.36, -.02, 0.0)),
        m_rot=ground_rot(),
        lh_at=V((-.01, .52, .07)), lh_dir=V((1, 0, -.3)), lpole=V((-.5, -.2, -1)),
        rh_dir=RH_DIR.copy(), rpole=V((.9, -.6, -.2)), rh_rod=rod, pull=pull, over=over,
    )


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
    ready, aim = resolve(pose_ready()), resolve(pose_aim())
    kick = resolve(pose_kick(18, 7, .05))
    recover = resolve(pose_kick(9, 4, .025))
    grab = resolve(pose_ground(.0, 0, 1))
    drawn = resolve(pose_ground(ROD_OUT, 0, 1))
    over = resolve(pose_ground(ROD_OUT, 1, 1))
    rammed = resolve(pose_ground(.06, 1, 1))
    back = resolve(pose_ground(ROD_OUT, 1, 1))
    home_over = resolve(pose_ground(ROD_OUT, 0, 1))
    # On the way up the right hand leaves the rod for the forestock.
    rising = blend(resolve(pose_ground(0, 0, 1)), ready, .45)
    rising.update(rh_at=V((0, .34, -.075)), rh_dir=V((-.8, .2, -.6)), rh_rod=0.0)
    return [
        ("Idle", IDLE_FRAMES, lambda t: resolve(pose_idle(math.tau * t))),
        ("Draw", DRAW_FRAMES, keyed([(0, ready, ""), (1, aim, "smooth")])),
        # The kick lands in the first two frames; the recovery has begun by the last.
        ("Loose", LOOSE_FRAMES, keyed([(0, aim, ""), (2 / LOOSE_FRAMES, kick, "out"),
                                      (1, recover, "smooth")])),
        # Down butt-first, draw the rod, one stroke down the barrel and back,
        # rod home, up to Ready.
        ("Reload", RELOAD_FRAMES, keyed([
            (0, recover, ""), (5 / 22, grab, "smooth"), (8 / 22, drawn, "smooth"),
            (9.5 / 22, over, "smooth"), (12 / 22, rammed, "in"), (14 / 22, back, "out"),
            (15.5 / 22, home_over, "smooth"), (18.5 / 22, rising, "smooth"),
            (1, ready, "smooth")])),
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
    data = bpy.data.armatures.new("MusketeerRig")
    arm = bpy.data.objects.new("MusketeerRig", data)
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
        worst = {"L": (0, 0), "R": (0, 0)}
        for frame in range(frames + 1):
            D, _ = solve(fn(frame / frames))
            for side in worst:
                worst[side] = max(worst[side], (round(GAPS[side], 4), frame))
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
        print("M63 hand reach gap (units, frame)", name, worst)
        made.append(action)
    # Self-check: the keyed pose reproduces the solved world matrices.
    name, frames, fn = clips()[1]
    select_clip(arm, name, frames)
    D, _ = solve(fn(1.0))
    for bone in D:
        got, want = arm.pose.bones[bone].matrix, D[bone] @ rest[bone]
        err = max(abs(got[r][c] - want[r][c]) for r in range(4) for c in range(4))
        assert err < 1e-4, (bone, err)
    mz = muzzle_of(D)
    print("M63 muzzle at last Draw frame (Blender, feet at Z=0): x %.3f, ahead (+Y) %.3f, "
          "height %.3f" % (mz.x, mz.y, mz.z))
    print("M63 muzzle in glTF: (%.3f, %.3f, %.3f)" % (mz.x, mz.z, -mz.y))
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


def select_clip(arm, name, frame, actions=None):
    """Show one clip at one frame (preview only)."""
    ad = arm.animation_data
    for track in ad.nla_tracks:
        track.mute = True
    pool = actions if actions is not None else list(bpy.data.actions)
    action = next(a for a in pool if a.name == name or a.name.startswith(name))
    ad.action = action
    if hasattr(ad, "action_slot") and len(action.slots):
        ad.action_slot = action.slots[0]
    bpy.context.scene.frame_set(frame)
    bpy.context.view_layer.update()


def build():
    clear_scene()
    scene = bpy.context.scene
    scene.render.fps, scene.render.fps_base = FPS, 1
    scene.frame_start, scene.frame_end = 0, IDLE_FRAMES
    arm = build_rig()

    geo = build_figure_geo()
    figure = geo.to_object("Musketeer", material("MusketeerMat"))
    skin(figure, arm, geo)

    ball = ball_geo()
    ball.to_object("MusketBall", material("MusketBallMat"))

    platform = build_platform_geo()
    platform.to_object("Platform", material("PlatformMat"))

    bake(arm)
    tris = {"Musketeer": geo.tris(), "MusketBall": ball.tris(), "Platform": platform.tris()}
    print("M63 triangles", tris, "total", sum(tris.values()))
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
    print("M63 wrote", path, os.path.getsize(path), "bytes")


# ----------------------------------------------------------------- preview

def setup_stage(size=700, ground=None):
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE_NEXT"
    scene.render.resolution_x = scene.render.resolution_y = size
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


def ground_plane(hex_color, z=-.25):
    g = Geo()
    g.box((0, 0, z - .01), (30, 30, .02), hex_color)
    obj = g.to_object("PreviewGround", material("PreviewGroundMat"))
    return obj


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
    print("M63 preview", path)


def previews(arm, folder):
    os.makedirs(folder, exist_ok=True)
    ball = bpy.data.objects.get("MusketBall")
    ball.hide_render = True
    cam = setup_stage()
    keys = [("idle_f0", "Idle", 0), ("idle_f60", "Idle", 60), ("ready", "Ready", 0),
            ("draw_f4", "Draw", 4), ("aim", "Draw", DRAW_FRAMES), ("loose_f2", "Loose", 2),
            ("loose_end", "Loose", LOOSE_FRAMES), ("reload_f3", "Reload", 3),
            ("reload_f5_grab", "Reload", 5), ("reload_f8_drawn", "Reload", 8),
            ("reload_f10_over", "Reload", 10), ("reload_f12_rammed", "Reload", 12),
            ("reload_f14_up", "Reload", 14), ("reload_f18", "Reload", 18)]
    for label, clip, frame in keys:
        select_clip(arm, clip, frame)
        shot(cam, os.path.join(folder, f"{label}_game.png"), 40, 55)
    for label, clip, frame in (("idle", "Idle", 0), ("ready", "Ready", 0),
                               ("aim", "Draw", DRAW_FRAMES), ("loose_f2", "Loose", 2),
                               ("reload_f12_rammed", "Reload", 12), ("reload_f8_drawn", "Reload", 8)):
        select_clip(arm, clip, frame)
        shot(cam, os.path.join(folder, f"{label}_side.png"), 90, 5)
        shot(cam, os.path.join(folder, f"{label}_behind.png"), 215, 50)
    select_clip(arm, "Draw", DRAW_FRAMES)
    shot(cam, os.path.join(folder, "aim_front.png"), 0, 8)
    shot(cam, os.path.join(folder, "aim_top.png"), 0, 89)
    ball.hide_render = False
    for obj in bpy.data.objects:
        if obj.type == "MESH" and obj.name != "MusketBall":
            obj.hide_render = True
    shot(cam, os.path.join(folder, "musket_ball.png"), 60, 40, scale=.6, target=(0, -.1, 0))


def imported(path):
    """Import a .glb; return (armature, its actions, its objects)."""
    before_obj, before_act = set(bpy.data.objects), set(bpy.data.actions)
    bpy.ops.import_scene.gltf(filepath=path)
    objs = [o for o in bpy.data.objects if o not in before_obj]
    acts = [a for a in bpy.data.actions if a not in before_act]
    arm = next(o for o in objs if o.type == "ARMATURE")
    # The importer may rename clips that clash; strip a numeric suffix.
    return arm, acts, objs


def clip_named(acts, name):
    for a in acts:
        if a.name == name or a.name.split(".")[0] == name:
            return a
    raise KeyError(name)


def show(arm, acts, name, frame):
    ad = arm.animation_data or arm.animation_data_create()
    for track in ad.nla_tracks:
        track.mute = True
    action = clip_named(acts, name)
    ad.action = action
    if hasattr(ad, "action_slot") and len(action.slots):
        ad.action_slot = action.slots[0]
    bpy.context.scene.frame_set(frame)
    bpy.context.view_layer.update()


def reimport(path, folder, archer_path):
    clear_scene()
    os.makedirs(folder, exist_ok=True)
    arm, acts, objs = imported(path)
    print("M63 reimport objects", sorted(o.name for o in objs))
    print("M63 reimport actions", sorted(a.name for a in acts))
    cam = setup_stage()
    ball = next(o for o in objs if o.name.startswith("MusketBall"))
    ball.hide_render = True
    show(arm, acts, "Draw", DRAW_FRAMES)
    shot(cam, os.path.join(folder, "reimport_aim.png"), 40, 55)
    shot(cam, os.path.join(folder, "reimport_aim_side.png"), 90, 5)
    show(arm, acts, "Reload", 12)
    shot(cam, os.path.join(folder, "reimport_reload_f12.png"), 40, 55)

    # Archer beside the musketeer, about 100 px tall each, from the game camera.
    a_arm, a_acts, a_objs = imported(archer_path)
    # Side by side across the game camera's view (its right is (-.77, .64)).
    across = V((-math.cos(math.radians(40)), math.sin(math.radians(40)), 0))
    for o in a_objs:
        if o.parent is None:
            o.location -= across * .62
        if o.name.startswith("Arrow") or o.type == "MESH" and o.users_collection == ():
            o.hide_render = True
    for o in objs:
        if o.parent is None:
            o.location += across * .62
    scene = bpy.context.scene
    scene.render.resolution_x, scene.render.resolution_y = 320, 200
    ground = None
    for gname, hexc in (("green", "#5C8040"), ("tan", "#B89868")):
        if ground is not None:
            bpy.data.objects.remove(ground, do_unlink=True)
        ground = ground_plane(hexc)
        for pose, a_clip, a_frame, m_clip, m_frame in (
                ("idle", "Idle", 0, "Idle", 0), ("aim", "Draw", 10, "Draw", DRAW_FRAMES),
                ("reload", "Reload", 4, "Reload", 12)):
            show(a_arm, a_acts, a_clip, a_frame)
            show(arm, acts, m_clip, m_frame)
            for o in a_objs:
                if o.name.startswith("NockedArrow"):
                    o.hide_render = a_clip in ("Idle", "Reload")
            shot(cam, os.path.join(folder, f"pair_{pose}_{gname}.png"), 40, 55,
                 scale=3.85, target=(0, 0, .75))


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []

    def opt(flag, default=None):
        return argv[argv.index(flag) + 1] if flag in argv else default
    preview = opt("--preview")
    if "--reimport" in argv:
        here = os.path.dirname(os.path.abspath(__file__))
        archer = opt("--archer", os.path.join(here, "..", "..", "assets", "art-3d",
                                              "longbow-archer.glb"))
        reimport(os.path.abspath(opt("--reimport")), preview or ".", os.path.abspath(archer))
        return
    if "--out" not in argv:
        sys.exit("m63_musketeer.py: --out FILE.glb is required")
    out = os.path.abspath(opt("--out"))
    arm = build()
    export(out)
    if preview:
        previews(arm, preview)


if __name__ == "__main__":
    main()
