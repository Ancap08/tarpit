"""Milestone 61b: the Tar Pit and Fire Pot machines, their projectiles, the
shared upgrade marks and the Musketeer's stand, built by script.

Run headless (Blender 4.5 LTS):

    Blender -b --factory-startup -P scripts/art/m61b_pots.py -- [--out FILE.glb]
        [--preview DIR]            also render preview stills of the built scene
        [--check FILE.glb]         instead of building: re-import a .glb, print
                                   its node tree and render one image into
                                   --preview DIR

Blender space: Z up, each machine aims along +Y, ground at Z=0, the tower's
centre at the origin. Rigid parts only: the game moves the named nodes, so the
node names, the hierarchy and each node's origin are the interface. Every node
rests with identity rotation and unit scale; geometry is baked in place.

Movement conventions (Blender axes; glTF/three.js keep the same sign about X
and about the vertical axis):
  TarPitTurn, FirePotTurn   yaw about Z, positive turns left (counter-clockwise
                            seen from above).
  TarPitArm                 rotation about X. The fling is NEGATIVE: -70 degrees
                            lifts the ladle cup up out of the tar and over
                            toward +Y (a catapult arm: the cup rests behind the
                            axle, so it can only rise toward the front by a
                            negative turn about +X).
  FirePotSpout              rotation about X. Positive raises the scoop:
                            +50 degrees lifts the cup up out of the flames.
"""

import math
import os
import sys

import bpy
from mathutils import Matrix, Vector

V = Vector
HERE = os.path.dirname(os.path.abspath(__file__))
DEFAULT_OUT = os.path.normpath(
    os.path.join(HERE, "..", "..", "assets", "art-3d", "tower-pots.glb"))

# Palette: slice_towers.py (Painted look) plus stone, ash and timber.
IRON = "#4D4851"          # bellied pitch kettle
IRON_DK = "#353238"       # kettle feet
KETTLE_RIM = "#A48461"
TAR = "#211E27"
TAR_HI = "#342E3C"
GLINT = "#B9A9B1"
BAIL = "#626168"
HINGE = "#A88A68"
STONE = "#9C9284"
STONE2 = "#8A8174"
TRACK = "#45424A"
ASH = "#3E3639"
WOOD = "#79482D"
WOOD_LT = "#9A6440"
CHAR = "#3A2A26"
EMBER = "#EA5625"
AMBER = "#FFBC45"
GOLD = "#DFAD59"
BRASS = "#E8B85E"
BR_IRON = "#303745"      # brazier
BR_RIM = "#697781"
COAL = "#61262D"
FLAME_GOLD = "#FFB32E"
FLAME_CORE = "#FFE08A"
COALS = "#D86B36"
COAL_RED = "#B8322A"
PAD = "#8C8378"
PAD2 = "#7A7268"
# Musketeer.
COAT = "#245FA1"
SHAKO = "#26374B"
OAK = "#AE784C"
OAK2 = "#9C6A42"
WALNUT = "#815138"
CANVAS = "#D8BD88"
CANVAS2 = "#C5A673"
CRIMSON = "#C43D37"
STAFF = "#5A4232"
CYAN = "#3FD3EA"
NAVY = "#22314A"


def rgb(hex_color):
    """sRGB hex to linear RGBA (glTF COLOR_0 is linear)."""
    out = []
    for i in (1, 3, 5):
        c = int(hex_color[i:i+2], 16) / 255
        out.append(c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4)
    return (*out, 1.0)


def wob(a, k=0.0):
    """Deterministic organic wobble for angle a."""
    return math.sin(3 * a + .8 + k) + .45 * math.sin(5 * a + 1 + 1.7 * k)


# ---------------------------------------------------------------- geometry

class Geo:
    """Accumulates one mesh: positions, colours, faces, smooth flags."""

    def __init__(self):
        self.co, self.col, self.faces, self.smooth = [], [], [], []

    def vert(self, co, color):
        self.co.append(V(co))
        self.col.append(color)
        return len(self.co) - 1

    def face(self, idx, smooth):
        self.faces.append(tuple(idx))
        self.smooth.append(smooth)

    def loft(self, secs, color, sides=8, ref=(1, 0, 0), axis=None,
             caps=(True, True), smooth=True, wobble=0.0, phase=0.0, twist=0.0):
        """Skin rings along a path. Section: (centre, r_ref, r_other[, colour]).
        r_ref is the radius along `ref` (made perpendicular to the path).
        Faces wind outward when the path runs along +axis."""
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
            if abs(rr.dot(t)) > .95:
                rr = V((1, 0, 0)) if abs(t.x) < .9 else V((0, 1, 0))
            u = (rr - t * rr.dot(t)).normalized()
            v = t.cross(u)
            col = rgb(sec[3]) if len(sec) > 3 else color
            ring = []
            for i in range(sides):
                a = math.tau * i / sides + twist
                r = 1 + wobble * wob(a, phase + .9 * k)
                ring.append(self.vert(c + u * (sec[1] * r * math.cos(a))
                                      + v * (sec[2] * r * math.sin(a)), col))
            rings.append(ring)
            ring_cols.append(col)
        for k in range(n - 1):
            for i in range(sides):
                j = (i + 1) % sides
                self.face((rings[k][i], rings[k][j], rings[k+1][j], rings[k+1][i]), smooth)
        for end, flip in ((0, True), (n - 1, False)):
            if not caps[0 if end == 0 else 1]:
                continue
            centre = self.vert(secs[end][0], ring_cols[end])
            for i in range(sides):
                j = (i + 1) % sides
                tri = (centre, rings[end][j], rings[end][i]) if flip else \
                      (centre, rings[end][i], rings[end][j])
                self.face(tri, smooth)

    def lathe(self, prof, color, sides=24, centre=(0, 0, 0), caps=(False, False),
              smooth=True, wobble=0.0):
        """Turn a (z, r) profile about the vertical axis through `centre`."""
        cx, cy, cz = centre
        self.loft([((cx, cy, cz + z), r, r) for z, r in prof], color, sides=sides,
                  axis=(0, 0, 1), caps=caps, smooth=smooth, wobble=wobble)

    def band(self, r_in, r_out, z0, z1, color, sides=24, centre=(0, 0, 0), closed=False):
        """A flat-shaded annular band. Open (default): bottom, outer and top
        faces, for a band hugging a surface; closed adds the inner face."""
        prof = [(z0, r_in), (z0, r_out), (z1, r_out), (z1, r_in)]
        self.lathe(prof + [(z0, r_in)] if closed else prof,
                   color, sides=sides, centre=centre, smooth=False)

    def rod(self, pts, r, color, sides=6, ref=(0, 0, 1), caps=(True, True),
            smooth=True, taper=None):
        secs = []
        for k, p in enumerate(pts):
            rr = r if taper is None else taper[k]
            secs.append((p, rr, rr))
        self.loft(secs, color, sides=sides, ref=ref, caps=caps, smooth=smooth)

    def ellipsoid(self, c, radii, color, sides=8, steps=(-70, -35, 0, 35, 70),
                  axis=(0, 0, 1), ref=(1, 0, 0), smooth=True, wobble=0.0, phase=0.0):
        """radii = (along ref, along axis x ref, along axis)."""
        c, axis = V(c), V(axis).normalized()
        secs = []
        for deg in steps:
            a = math.radians(deg)
            secs.append((c + axis * (radii[2] * math.sin(a)),
                         radii[0] * math.cos(a), radii[1] * math.cos(a)))
        self.loft(secs, color, sides=sides, ref=ref, axis=axis, smooth=smooth,
                  wobble=wobble, phase=phase)

    def box(self, centre, size, color, rot=None):
        color = rgb(color)
        c = V(centre)
        hx, hy, hz = size[0]/2, size[1]/2, size[2]/2
        ids = []
        for dz in (-hz, hz):
            for dx, dy in ((-hx, -hy), (hx, -hy), (hx, hy), (-hx, hy)):
                o = V((dx, dy, dz))
                if rot is not None:
                    o = rot @ o
                ids.append(self.vert(c + o, color))
        for f in ((3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5),
                  (2, 3, 7, 6), (3, 0, 4, 7)):
            self.face([ids[i] for i in f], False)

    def beam(self, a, b, w, h, color, up=(0, 0, 1)):
        """A square-section timber from a to b; w across, h along `up`."""
        a, b = V(a), V(b)
        d = (b - a)
        length = d.length
        y = d.normalized()
        z = (V(up) - y * V(up).dot(y)).normalized()
        x = y.cross(z)
        rot = Matrix((x, y, z)).transposed()
        self.box((a + b) / 2, (w, length, h), color, rot=rot)

    def prism(self, outline, thick, color, normal_axis="y", centre=(0, 0, 0)):
        """Extrude a closed 2D outline (in the plane across `normal_axis`) both
        ways by thick/2; flat shaded, two faces plus sides."""
        color = rgb(color)
        cx, cy, cz = centre
        front, back = [], []
        for u, w in outline:
            if normal_axis == "y":
                front.append(self.vert((cx + u, cy + thick/2, cz + w), color))
                back.append(self.vert((cx + u, cy - thick/2, cz + w), color))
            else:
                front.append(self.vert((cx + u, cy + w, cz + thick/2), color))
                back.append(self.vert((cx + u, cy + w, cz - thick/2), color))
        n = len(outline)
        if normal_axis == "y":
            self.face(list(reversed(front)), False)   # faces +Y
            self.face(back, False)
        else:
            self.face(front, False)
            self.face(list(reversed(back)), False)
        for i in range(n):
            j = (i + 1) % n
            if normal_axis == "y":
                self.face((front[i], front[j], back[j], back[i]), False)
            else:
                self.face((back[i], back[j], front[j], front[i]), False)

    def merge(self, other):
        base = len(self.co)
        self.co += [p.copy() for p in other.co]
        self.col += list(other.col)
        self.faces += [tuple(i + base for i in f) for f in other.faces]
        self.smooth += list(other.smooth)

    def transformed(self, m):
        g = Geo()
        g.merge(self)
        g.co = [m @ p for p in g.co]
        return g

    def tris(self):
        return sum(len(f) - 2 for f in self.faces)


MAT = None


def material():
    mat = bpy.data.materials.new("PotsMat")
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


# Node registry: name -> (object, world origin) so children can be placed in
# their parent's space. Geometry is always written in the tower's space.
ORIGIN = {}
TRIS = {}


def empty(name, parent=None, at=(0, 0, 0)):
    obj = bpy.data.objects.new(name, None)
    obj.empty_display_type = "PLAIN_AXES"
    obj.empty_display_size = .1
    bpy.context.scene.collection.objects.link(obj)
    _place(obj, parent, at)
    return obj


def mesh_node(name, geo, parent=None, at=(0, 0, 0)):
    at = V(at)
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([tuple(p - at) for p in geo.co], [], geo.faces)
    mesh.polygons.foreach_set("use_smooth", geo.smooth)
    attr = mesh.color_attributes.new("Col", "FLOAT_COLOR", "CORNER")
    for loop in mesh.loops:
        attr.data[loop.index].color = geo.col[loop.vertex_index]
    mesh.color_attributes.active_color = attr
    mesh.color_attributes.render_color_index = 0
    mesh.materials.append(MAT)
    mesh.validate()
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    _place(obj, parent, at)
    TRIS[name] = geo.tris()
    return obj


def _place(obj, parent, at):
    at = V(at)
    ORIGIN[obj.name] = at
    if parent is not None:
        obj.parent = parent
        obj.location = at - ORIGIN[parent.name]
    else:
        obj.location = at


# ---------------------------------------------------------------- Tar Pit

TAR_Z = .60                       # tar surface
PIVOT = V((-.36, .24, .80))       # TarPitArm axle (tower space)
CUP = V((-.05, -.20, .685))       # ladle cup centre at rest
POST = V((-.45, .24, 0))          # yoke post foot (on the hearth track)
CREW_TP = V((.30, -.72, 0))
BUBBLES = (("TarBubble1", V((.13, .10, TAR_Z)), .068),
           ("TarBubble2", V((-.16, .02, TAR_Z)), .052),
           ("TarBubble3", V((.17, -.12, TAR_Z)), .044))

KETTLE_OUT = [(.13, .15), (.16, .25), (.22, .335), (.30, .395), (.38, .425),
              (.47, .405), (.56, .36)]
KETTLE_LIP = [(.56, .36), (.59, .402), (.655, .40), (.655, .348)]


def tar_pit_base():
    g = Geo()
    # Hearth: a dressed stone curb with an iron turning track on top, an ash
    # bed inside, three logs between the kettle feet and glowing embers.
    blocks = 10
    for k in range(blocks):
        a0 = math.tau * k / blocks + .012
        a1 = math.tau * (k + 1) / blocks - .012
        col = rgb(STONE if k % 2 == 0 else STONE2)
        h = .085 + .012 * math.sin(k * 2.3)
        ids = []
        steps = 2
        for s in range(steps + 1):
            a = a0 + (a1 - a0) * s / steps
            for r, z in ((.43, 0), (.555, 0), (.545, h), (.44, h)):
                ids.append(g.vert((r * math.cos(a), r * math.sin(a), z), col))
        for s in range(steps):
            for q in range(1, 4):
                p0, p1 = ids[s * 4 + q], ids[s * 4 + (q + 1) % 4]
                g.face((p0 + 4, p1 + 4, p1, p0), False)
        g.face(ids[0:4], False)
        last = steps * 4
        g.face((ids[last + 3], ids[last + 2], ids[last + 1], ids[last]), False)
    g.lathe([(.012, .44), (.03, 0)], ASH, sides=12, smooth=False)
    feet = [math.radians(a) for a in (90, 210, 330)]
    for k, a in enumerate(math.radians(d) for d in (30, 150, 270)):
        d = V((math.cos(a), math.sin(a), 0))
        s = V((-d.y, d.x, 0))
        p0, p1 = d * .40 + V((0, 0, .055)) + s * .02 * (k - 1), d * .07 + V((0, 0, .075))
        g.rod([p0, p1], .042, WOOD, sides=6, ref=(0, 0, 1))
        g.rod([p1, p1 - d * .035], .043, EMBER, sides=6, ref=(0, 0, 1), caps=(False, True))
    for k in range(3):
        a = k * 2.4 + .5
        r = .07 + .028 * (k % 3)
        g.ellipsoid((r * math.cos(a), r * math.sin(a), .05), (.05, .04, .028),
                    AMBER if k % 3 == 0 else EMBER, sides=5, steps=(-60, 0, 60))
    # Kettle feet: three short forged legs with flat toes.
    for a in feet:
        d = V((math.cos(a), math.sin(a), 0))
        g.rod([d * .30 + V((0, 0, .02)), d * .29 + V((0, 0, .09)), d * .21 + V((0, 0, .19))],
              .04, IRON_DK, sides=6, taper=(.048, .04, .045))
        g.ellipsoid(d * .315 + V((0, 0, .02)), (.06, .05, .022), IRON_DK, sides=5,
                    steps=(-45, 45), ref=d)
    # The kettle: bellied iron, pale rim, dark inner wall, tar.
    g.lathe(KETTLE_OUT, IRON, sides=20, caps=(True, False))
    g.lathe(KETTLE_LIP, KETTLE_RIM, sides=20, smooth=False)
    g.lathe([(.655, .348), (TAR_Z - .006, .333), (TAR_Z + .004, .25), (TAR_Z + .011, 0)],
            TAR, sides=20)
    # Glossy highlights on the tar: two pale crescents.
    for c, ang, ln, wd in (((-.02, .21, TAR_Z + .01), .25, .10, .035),
                           ((-.12, -.10, TAR_Z + .01), -.5, .06, .025)):
        g.ellipsoid(c, (ln, wd, .006), "#6F6577", sides=5, steps=(-45, 45),
                    ref=(math.cos(ang), math.sin(ang), 0))
    # Hinge lugs and the forged bail, let down over the front so the ladle
    # arm can swing over the kettle at any heading.
    for sx in (-1, 1):
        g.ellipsoid((sx * .405, 0, .52), (.05, .055, .05), HINGE, sides=6, ref=(0, 1, 0),
                    axis=(1, 0, 0), steps=(-45, 45))
    pts = []
    for i in range(11):
        t = math.pi * i / 10
        pts.append(V((.45 * math.cos(t), .53 * math.sin(t), .52 - .34 * math.sin(t))))
    g.rod(pts, .026, BAIL, sides=4, ref=(0, 0, 1), smooth=False)
    g.rod([pts[4] + (pts[4] - pts[5]) * .2, pts[6] + (pts[6] - pts[5]) * .2], .04, WOOD,
          sides=6, ref=(0, 0, 1))
    # Pitch running over the front-right lip and down the belly.
    a = math.radians(62)
    d, s = V((math.cos(a), math.sin(a), 0)), V((-math.sin(a), math.cos(a), 0))
    run = [d * .29 + V((0, 0, TAR_Z + .008)), d * .37 + V((0, 0, .662)),
           d * .418 + V((0, 0, .64)), d * .418 + V((0, 0, .56)),
           d * .425 + V((0, 0, .47)), d * .45 + V((0, 0, .38))]
    g.rod(run, .04, TAR, sides=7, ref=(0, 0, 1),
          taper=(.05, .045, .042, .036, .034, .03))
    g.ellipsoid(d * .452 + V((0, 0, .355)), (.034, .032, .042), TAR, sides=6,
                steps=(-60, 0, 60))
    g.rod([d * .40 + s * .07 + V((0, 0, .655)), d * .418 + s * .075 + V((0, 0, .6)),
           d * .425 + s * .075 + V((0, 0, .54))], .025, TAR, sides=6, ref=(0, 0, 1),
          taper=(.03, .026, .02))
    return g


def tar_bubble(c, r):
    g = Geo()
    g.lathe([(-.01, r * 1.05), (r * .4, r * .9), (r * .72, r * .5), (r * .82, 0)], TAR_HI,
            sides=7, centre=c)
    g.ellipsoid(V(c) + V((-r * .3, -r * .25, r * .66)), (r * .3, r * .18, r * .09), GLINT,
                sides=4, steps=(-45, 45), ref=(1, .6, 0))
    return g


def tar_yoke():
    """Post riding the hearth track, with brace, iron straps and axle."""
    g = Geo()
    top = .86
    g.box(POST + V((0, 0, .02 + .105)), (.12, .12, .04), TRACK)        # shoe
    g.beam(POST + V((0, 0, .14)), POST + V((0, 0, top)), .10, .10, WOOD, up=(1, 0, 0))
    g.box(POST + V((0, 0, top + .015)), (.12, .12, .03), IRON_DK)       # cap
    # brace back to a second shoe on the track
    foot2 = V((math.cos(math.radians(171)), math.sin(math.radians(171)), 0)) * .49
    g.box(foot2 + V((0, 0, .125)), (.1, .1, .04), TRACK)
    g.beam(foot2 + V((0, 0, .14)), POST + V((0, 0, .52)), .07, .07, WOOD_LT, up=(1, 0, 0))
    for z in (.30, .62):
        g.box(POST + V((0, 0, z)), (.115, .115, .035), IRON_DK)
    # axle: iron pin through the post top into the arm's hub
    g.rod([V((POST.x - .08, PIVOT.y, PIVOT.z)), V((PIVOT.x - .035, PIVOT.y, PIVOT.z))],
          .03, IRON_DK, sides=8, ref=(0, 0, 1))
    g.ellipsoid((POST.x - .08, PIVOT.y, PIVOT.z), (.045, .045, .02), IRON_DK, sides=8,
                axis=(1, 0, 0), ref=(0, 1, 0), steps=(-50, 0, 50))
    return g


def tar_arm():
    """Wooden beam on the axle, counterweight forward, iron ladle at the far end."""
    g = Geo()
    d = (CUP - PIVOT)
    flat = V((d.x, d.y, 0)).normalized()
    hub = PIVOT
    g.ellipsoid(hub, (.06, .06, .04), IRON_DK, sides=8, axis=(1, 0, 0), ref=(0, 1, 0),
                steps=(-50, 0, 50))
    tip = CUP - d.normalized() * .14 + V((0, 0, .07))
    g.beam(hub - flat * .20, tip, .065, .07, WOOD_LT)
    # counterweight block at the short end
    cw = hub - flat * .22
    g.box(cw + V((0, 0, -.01)), (.12, .12, .11), IRON_DK,
          rot=Matrix.Rotation(math.atan2(flat.y, flat.x) - math.pi/2, 3, "Z"))
    for k in (.35, .62):
        p = hub + (tip - hub) * k
        g.box(p, (.085, .03, .09), IRON_DK,
              rot=Matrix.Rotation(math.atan2(flat.y, flat.x) - math.pi/2, 3, "Z"))
    # iron shank from beam tip down to the cup rim
    g.rod([tip - d.normalized() * .03, CUP + V((0, 0, .055)) - flat * .07,
           CUP + V((0, 0, .03)) - flat * .085], .022, IRON_DK, sides=6)
    # the ladle cup, open on top, with a load of tar
    g.lathe([(-.07, 0.0), (-.065, .045), (-.04, .078), (0, .092), (.03, .094),
             (.0, .075), (-.045, 0)], IRON, sides=10,
            centre=CUP, caps=(False, False))
    g.lathe([(.005, .078), (.025, .05), (.035, 0)], TAR, sides=10, centre=CUP)
    g.ellipsoid(CUP + V((-.02, -.02, .033)), (.022, .014, .008), GLINT, sides=4,
                steps=(-50, 0, 50))
    return g


def build_tar_pit():
    root = empty("TarPit")
    base = mesh_node("TarPitBase", tar_pit_base(), root)
    for name, c, r in BUBBLES:
        mesh_node(name, tar_bubble(c, r), base, at=c)
    l2 = Geo()
    l2.band(.408, .43, .30, .345, BRASS, sides=20)
    for k in range(5):
        a = math.tau * k / 5 + .26
        l2.ellipsoid((.43 * math.cos(a), .43 * math.sin(a), .3225), (.024, .024, .02),
                     GOLD, sides=4, steps=(-45, 45), ref=(-math.sin(a), math.cos(a), 0),
                     axis=(math.cos(a), math.sin(a), 0))
    mesh_node("L2_KettleBand", l2, base)
    turn = empty("TarPitTurn", root)
    yoke = mesh_node("TarPitYoke", tar_yoke(), turn)
    cap = Geo()
    cap.box(POST + V((0, 0, .89)), (.13, .13, .03), BRASS)
    cap.ellipsoid(POST + V((0, 0, .925)), (.04, .04, .035), BRASS, sides=6,
                  steps=(-40, 0, 50, 85))
    for z in (.30, .62):
        cap.box(POST + V((0, 0, z)), (.122, .122, .02), BRASS)
    mesh_node("L2_YokeCap", cap, yoke)
    arm = mesh_node("TarPitArm", tar_arm(), turn, at=PIVOT)
    rim = Geo()
    rim.band(.088, .103, .026, .044, BRASS, sides=10, centre=CUP)
    mesh_node("L2_LadleRim", rim, arm, at=PIVOT)
    empty("TarPitMuzzle", arm, at=CUP + V((0, 0, .035)))
    empty("TarPitCrewSpot", turn, at=CREW_TP)
    return root


# ---------------------------------------------------------------- Fire Pot

COAL_Z = .45
SWIVEL = V((0, -.425, .585))
SCOOP = V((0, .23, .565))
CREW_FP = V((0, -.80, 0))
BOWL_OUT = [(.22, .13), (.25, .22), (.31, .31), (.38, .37), (.44, .395), (.465, .40)]
BOWL_RIM = [(.465, .40), (.505, .412), (.515, .385)]


def flame_geo(base, h, r, sway, lean_y, colors, sides=10, phase=0.0, lick=1):
    """A wavering tongue (S-curved, lobed, flattened front to back), hot and
    pale at the root and deepening to the tip, plus one small side lick. The
    base sits on the coals at `base`; scaling in Z only stretches it upward."""
    g = Geo()
    b = V(base)
    fr = (0, .12, .28, .46, .63, .79, .91, 1.0)
    wd = (.9, 1.12, 1.05, .8, .55, .33, .16, .015)
    root, mid, tip = colors
    cols = (root, root, mid, mid, tip, tip, tip, tip)
    secs = []
    for f, w, col in zip(fr, wd, cols):
        dx = sway * f ** 1.6 + r * .45 * math.sin(f * math.pi * 1.8 + phase) * f
        dy = lean_y * f * f
        secs.append((b + V((dx, dy, h * f)), r * w, r * w * .8, col))
    g.loft(secs, tip, sides=sides, axis=(0, 0, 1), caps=(False, True), wobble=.11,
           phase=phase)
    for k in range(lick):
        side = (-1 if sway >= 0 else 1) * (1 if k == 0 else -1)
        lr, lh = r * (.42 - .08 * k), h * (.42 - .1 * k)
        o = b + V((side * r * .7, -r * .15 + .05 * k, h * .08))
        g.loft([(o + V((side * lr * .9 * f * f, 0, lh * f)), lr * w, lr * w * .8, c)
                for f, w, c in zip((0, .4, .75, 1.0), (.9, .8, .45, .02), (mid, mid, tip, tip))],
               tip, sides=6, axis=(0, 0, 1), caps=(False, True), wobble=.08,
               phase=phase + 4 + k)
    return g


def fire_pot_base():
    g = Geo()
    # Hearth pad: eight flagstones around an iron fire plate.
    for k in range(8):
        a0, a1 = math.tau * (k - .5) / 8 + .01, math.tau * (k + .5) / 8 - .01
        col = rgb(PAD if k % 2 == 0 else PAD2)
        h = .045 + .008 * math.sin(k * 1.7)
        ids = []
        for a in (a0, a1):
            for r, z in ((.24, 0), (.50, 0), (.49, h), (.25, h)):
                ids.append(g.vert((r * math.cos(a), r * math.sin(a), z), col))
        for q in range(1, 4):
            p0, p1 = ids[q], ids[(q + 1) % 4]
            g.face((p0 + 4, p1 + 4, p1, p0), False)
        g.face(ids[0:4], False)
        g.face((ids[7], ids[6], ids[5], ids[4]), False)
    g.lathe([(0, .245), (.035, .245), (.04, .2), (.04, 0)], TRACK, sides=8,
            caps=(False, False), smooth=False)
    # Three splayed iron legs with a knee, clawed feet.
    for a in (math.radians(d) for d in (90, 210, 330)):
        d = V((math.cos(a), math.sin(a), 0))
        g.rod([d * .43 + V((0, 0, .06)), d * .40 + V((0, 0, .16)), d * .31 + V((0, 0, .30)),
               d * .25 + V((0, 0, .36))], .03, BR_IRON, sides=6, taper=(.036, .03, .032, .034))
        g.ellipsoid(d * .44 + V((0, 0, .06)), (.06, .045, .03), BR_IRON, sides=5,
                    steps=(-45, 45), ref=d)
    # The bowl: dark iron, pewter rim, scorched inside.
    g.lathe(BOWL_OUT, BR_IRON, sides=20, caps=(True, False))
    g.lathe(BOWL_RIM, BR_RIM, sides=20, smooth=False)
    g.lathe([(.515, .385), (COAL_Z, .345), (COAL_Z - .01, 0)], COAL,
            sides=20, caps=(False, False))
    # Three riveted straps down the bowl over the legs.
    for a in (math.radians(d) for d in (90, 210, 330)):
        d = V((math.cos(a), math.sin(a), 0))
        g.rod([d * .225 + V((0, 0, .25)), d * .35 + V((0, 0, .345)),
               d * .405 + V((0, 0, .45))], .022, BR_RIM, sides=5,
              ref=d, smooth=False)
    return g


def coals_geo():
    g = Geo()
    g.lathe([(COAL_Z - .005, .35), (COAL_Z + .03, .28), (COAL_Z + .055, 0)], "#8E2E26",
            sides=14)
    lumps = [(0, 0, .09), (.16, .05, .07), (-.15, .08, .075), (.05, .20, .06),
             (-.08, -.17, .07), (.14, -.15, .065), (-.24, -.08, .06), (.25, .14, .055)]
    for k, (x, y, r) in enumerate(lumps):
        col = (AMBER, EMBER, COALS, "#FF8A3A")[k % 4]
        z = COAL_Z + .045 - .1 * (x * x + y * y)
        g.ellipsoid((x, y, z), (r, r * .85, r * .55), col, sides=6, steps=(-40, 40),
                    wobble=.1, phase=k)
    return g


def fire_fork():
    g = Geo()
    s = SWIVEL
    # Rim clamp: a jaw hooked over the bowl lip, riding round it as the pot turns.
    g.box((0, -.418, .52), (.13, .05, .04), BR_RIM)
    g.box((0, -.44, .48), (.12, .025, .1), BR_IRON)
    g.box((0, -.395, .49), (.10, .02, .06), BR_IRON)
    for sx in (-1, 1):
        g.box((sx * .05, s.y, (.53 + s.z + .03) / 2), (.025, .06, s.z + .03 - .53), BR_IRON)
        g.ellipsoid((sx * .066, s.y, s.z), (.03, .03, .012), BR_RIM, sides=6,
                    axis=(1, 0, 0), ref=(0, 1, 0), steps=(-50, 0, 50))
    return g


def fire_spout():
    g = Geo()
    s = SWIVEL
    g.rod([V((-.05, s.y, s.z)), V((.05, s.y, s.z))], .022, BR_RIM, sides=6, ref=(0, 0, 1))
    g.ellipsoid(s, (.04, .045, .045), BR_IRON, sides=8, steps=(-50, 0, 50))
    # long iron handle: wooden grip behind the swivel, iron rod forward
    back = s + V((0, -.07, .01))
    g.rod([s + V((0, -.03, 0)), back], .03, WOOD, sides=6)
    g.ellipsoid(back + V((0, -.01, 0)), (.034, .034, .03), BR_IRON, sides=6,
                axis=(0, 1, 0), steps=(-50, 0, 50))
    neck = SCOOP + V((0, -.10, .03))
    g.rod([s, s + (neck - s) * .5 + V((0, 0, .01)), neck], .02, BR_IRON, sides=6)
    # the scoop: a deep iron cup with a lip, filled with burning coals
    g.lathe([(-.075, 0), (-.07, .05), (-.04, .085), (0, .098), (.03, .1), (.036, .088),
             (-.035, .06), (-.05, 0)], BR_IRON, sides=10, centre=SCOOP)
    g.lathe([(.0, .08), (.02, .055), (.035, 0)], AMBER, sides=10, centre=SCOOP)
    return g


def build_fire_pot():
    root = empty("FirePot")
    base = mesh_node("FirePotBase", fire_pot_base(), root)
    flames = (
        ("Flame1", V((-.15, .03, COAL_Z)), .46, .105, -.16, .05, (AMBER, "#FF8A3A", EMBER), 1),
        ("Flame2", V((.15, .04, COAL_Z)), .54, .11, .15, .04, (AMBER, "#FF8A3A", EMBER), 1),
        ("Flame3", V((0, -.05, COAL_Z)), .74, .15, .02, .06,
         (FLAME_CORE, "#FFC54A", FLAME_GOLD), 2),
    )
    for k, (name, b, h, r, sp, ly, cols, lick) in enumerate(flames):
        mesh_node(name, flame_geo(b, h, r, sp, ly, cols, phase=k * 1.3, lick=lick),
                  base, at=b)
    mesh_node("Coals", coals_geo(), base, at=(0, 0, COAL_Z))
    l2 = Geo()
    l2.band(.398, .418, .435, .462, BRASS, sides=20)
    for a in (math.radians(d) for d in (90, 210, 330)):
        d = V((math.cos(a), math.sin(a), 0))
        for p in (d * .405 + V((0, 0, .17)), d * .335 + V((0, 0, .28))):
            l2.ellipsoid(p, (.036, .036, .034), GOLD, sides=5, steps=(-45, 45))
    mesh_node("L2_BowlRim", l2, base)
    turn = empty("FirePotTurn", root)
    fork = mesh_node("FirePotFork", fire_fork(), turn)
    spout = mesh_node("FirePotSpout", fire_spout(), turn, at=SWIVEL)
    band = Geo()
    band.band(.098, .112, .022, .042, BRASS, sides=10, centre=SCOOP)
    band.rod([SWIVEL + V((0, -.05, .003)), SWIVEL + V((0, -.065, .005))], .036, BRASS, sides=6)
    mesh_node("L2_ScoopRim", band, spout, at=SWIVEL)
    empty("FirePotMuzzle", spout, at=SCOOP + V((0, 0, .03)))
    empty("FirePotCrewSpot", turn, at=CREW_FP)
    return root, fork


# ------------------------------------------------------------ projectiles

def glob_geo():
    g = Geo()
    g.ellipsoid((0, .03, 0), (.14, .135, .15), TAR, sides=10,
                steps=(-80, -50, -20, 15, 45, 75), axis=(0, 1, 0), ref=(1, 0, 0),
                wobble=.05)
    g.loft([((.0, -.06, -.01), .09, .08), ((.005, -.13, -.025), .06, .05),
            ((.012, -.19, -.035), .035, .03), ((.016, -.235, -.04), .004, .004)], TAR,
           sides=8, axis=(0, 1, 0), caps=(False, True), wobble=.06, phase=1)
    for c, rr in (((.1, -.02, .06), .035), ((-.06, -.1, .04), .026), ((.05, -.16, 0), .02)):
        g.ellipsoid(c, (rr, rr, rr * .8), TAR_HI, sides=5, steps=(-45, 45))
    g.rod([V((-.085, -.02, .085)), V((-.05, .06, .11)), V((.02, .11, .1))], .02, GLINT,
          sides=5, taper=(.008, .02, .01))
    return g


def flameshot_geo():
    """Teardrop gout: round honey-yellow head forward (+Y), deepening to an
    orange body and a curling vermilion tail; a second lick trails beside it."""
    g = Geo()
    outer = [(-.22, .006, .006, .02, .06, "#D8452A"), (-.16, .03, .026, .015, .04, EMBER),
             (-.09, .062, .055, .005, .018, EMBER), (-.01, .095, .086, 0, .004, "#FF8A3A"),
             (.07, .115, .105, 0, 0, "#FFA040"), (.13, .108, .1, 0, 0, AMBER),
             (.17, .078, .072, 0, 0, "#FFD070"), (.195, .035, .032, 0, 0, FLAME_CORE)]
    g.loft([((dx, y, dz), rx, rz, c) for y, rx, rz, dx, dz, c in outer], EMBER, sides=12,
           axis=(0, 1, 0), ref=(1, 0, 0), wobble=.08, caps=(True, True))
    lick = [(-.16, .004, .004, -.07, .03, "#D8452A"), (-.10, .022, .02, -.06, .02, EMBER),
            (-.04, .035, .032, -.045, .01, "#FF8A3A"), (.0, .03, .03, -.03, .005, "#FF8A3A")]
    g.loft([((dx, y, dz), rx, rz, c) for y, rx, rz, dx, dz, c in lick], EMBER, sides=6,
           axis=(0, 1, 0), ref=(1, 0, 0), caps=(True, True))
    return g


# --------------------------------------------------------- upgrade marks

def staff_geo():
    g = Geo()
    g.rod([V((0, 0, 0)), V((0, 0, .86))], .02, STAFF, sides=6, caps=(True, False))
    g.ellipsoid((0, 0, .015), (.035, .035, .02), GOLD, sides=6, steps=(-50, 0, 50))
    return g


def plaque_rot(g, centre, tilt=15):
    """Lean a plaque back so its face turns toward the high game camera."""
    m = (Matrix.Translation(centre) @ Matrix.Rotation(math.radians(tilt), 4, "X")
         @ Matrix.Translation(-V(centre)))
    return g.transformed(m)


def mark_a():
    g = staff_geo()
    c = V((0, 0, .965))
    p = Geo()
    p.prism([(0, -.15), (.13, 0), (0, .135), (-.13, 0)], .035, GOLD, centre=c)
    p.prism([(0, -.09), (.078, 0), (0, .08), (-.078, 0)], .045, "#FFE29A", centre=c)
    p.ellipsoid(c + V((0, 0, .16)), (.03, .03, .03), GOLD, sides=6, steps=(-50, 0, 50))
    g.merge(plaque_rot(p, c))
    return g


def mark_b():
    g = staff_geo()
    c = V((0, 0, .965))
    p = Geo()
    oct_ = [(.13 * math.cos(math.tau * (k + .5) / 8), .12 * math.sin(math.tau * (k + .5) / 8))
            for k in range(8)]
    p.prism([(x * 1.05, z * 1.05) for x, z in oct_], .03, GOLD, centre=c)
    p.prism(oct_, .04, NAVY, centre=c)
    for sx in (-1, 1):
        for sy in (-1, 1):
            p.loft([(c + V((sx * .055, sy * .02, 0)), .04, .04),
                    (c + V((sx * .055, sy * .028, 0)), .04, .04)], CYAN, sides=10,
                   axis=(0, sy, 0), ref=(1, 0, 0), smooth=False)
    p.ellipsoid(c + V((0, 0, .145)), (.03, .03, .03), GOLD, sides=6, steps=(-50, 0, 50))
    g.merge(plaque_rot(p, c))
    return g


def mark_l2():
    g = Geo()
    g.band(.57, .62, 0, .03, GOLD, sides=48, closed=True)
    return g


# ------------------------------------------------------------ musket stand

DECK_Z = .25


def musket_stand():
    """Same deck size and height as the Longbow platform (m61b_archer.py
    build_platform_geo, raised so its top is at Z=0.25), with a sandbag
    breastwork along the front and a notched musket rest."""
    g = Geo()
    up = V((0, 0, DECK_Z))
    for i in range(5):
        g.box(V(((i - 2) * .22, 0, -.03)) + up, (.212, 1.0, .06), OAK if i % 2 == 0 else OAK2)
    g.box(V((0, 0, -.085)) + up, (1.0, .9, .05), WALNUT)
    for sx in (-1, 1):
        for sy in (-1, 1):
            g.loft([(V((sx*.41, sy*.36, -.08)) + up, .05, .05),
                    (V((sx*.52, sy*.45, -.25)) + up, .058, .058)],
                   WALNUT, sides=6, ref=(0, 1, 0))
            g.box(V((sx * .52, sy * .45, .015)), (.13, .13, .03), SHAKO)
        g.loft([(V((sx*.5, -.42, -.215)) + up, .028, .028), (V((sx*.44, .36, -.105)) + up, .028, .028)],
               OAK2, sides=5, ref=(0, 0, 1))
    # blue skirt boards front and back with brass studs
    for sy in (-1, 1):
        g.box(V((0, sy * .505, -.045)) + up, (1.02, .03, .09), COAT)
        for x in (-.4, -.13, .13, .4):
            g.box(V((x, sy * .525, -.045)) + up, (.035, .02, .035), GOLD)
    # sandbag breastwork along the front edge: two courses, notch at left
    def bag(x, y, z, w, col, k):
        g.ellipsoid(V((x, y, z)) + up, (w * .5, .075, .055), col, sides=8,
                    steps=(-75, -35, 10, 55), ref=(1, 0, 0), wobble=.03, phase=k)
    xs = (-.42, -.21, 0, .21, .42)
    for k, x in enumerate(xs):
        bag(x, .40, .05, .22, CANVAS if k % 2 else CANVAS2, k)
    top = (-.315, .105, .315)
    for k, x in enumerate(top):
        bag(x, .405, .145, .22 if x != -.315 else .2, CANVAS2 if k % 2 else CANVAS, k + 5)
    # the notch at x=-0.1: a crimson cushion between the top bags
    g.ellipsoid(V((-.105, .40, .118)) + up, (.075, .07, .03), CRIMSON, sides=8,
                steps=(-60, 0, 60))
    # tie cords
    for x in xs:
        g.box(V((x, .475, .05)) + up, (.03, .012, .1), WALNUT)
    # gold cap on the right top bag, blue pennant post at the right corner
    g.rod([V((.47, .30, 0)) + up, V((.47, .30, .55)) + up], .018, WALNUT, sides=6)
    g.prism([(0, 0), (.16, -.04), (0, -.10)], .02, COAT, normal_axis="y",
            centre=V((.48, .30, .53)) + up)
    g.ellipsoid(V((.47, .30, .56)) + up, (.025, .025, .025), GOLD, sides=6, steps=(-50, 0, 50))
    return g


# ------------------------------------------------------------------- build

def clear_scene():
    for obj in list(bpy.data.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    for block in (bpy.data.meshes, bpy.data.materials, bpy.data.cameras, bpy.data.lights,
                  bpy.data.worlds):
        for item in list(block):
            block.remove(item)


def build():
    global MAT
    clear_scene()
    MAT = material()
    build_tar_pit()
    build_fire_pot()
    mesh_node("Glob", glob_geo())
    mesh_node("FlameShot", flameshot_geo())
    mesh_node("MarkL2", mark_l2())
    mesh_node("MarkA", mark_a())
    mesh_node("MarkB", mark_b())
    mesh_node("MusketStand", musket_stand())
    report_tris()
    self_checks()


def tower_of(obj):
    while obj.parent is not None:
        obj = obj.parent
    return obj.name


def report_tris():
    per = {}
    for name, n in TRIS.items():
        per.setdefault(tower_of(bpy.data.objects[name]), 0)
        per[tower_of(bpy.data.objects[name])] += n
    print("M61B triangles per top-level", per)
    print("M61B triangles per node", TRIS)


def world_verts(obj):
    m = obj.matrix_world
    return [m @ v.co for v in obj.data.vertices]


def self_checks():
    """Clearances: crew boxes, ladle and scoop swings."""
    bpy.context.view_layer.update()
    O = bpy.data.objects

    def box_hits(spot, names, zmin):
        c = O[spot].matrix_world.translation
        hits = 0
        for n in names:
            for p in world_verts(O[n]):
                if abs(p.x - c.x) < .25 and abs(p.y - c.y) < .25 and zmin < p.z < 1.8:
                    hits += 1
        return hits
    tp = [o.name for o in O if o.type == "MESH" and tower_of(o) == "TarPit"]
    fp = [o.name for o in O if o.type == "MESH" and tower_of(o) == "FirePot"]
    print("M61B crew box TarPit hits above z=.11:", box_hits("TarPitCrewSpot", tp, .11),
          " above z=0:", box_hits("TarPitCrewSpot", tp, 0))
    print("M61B crew box FirePot hits above z=.06:", box_hits("FirePotCrewSpot", fp, .06),
          " above z=0:", box_hits("FirePotCrewSpot", fp, 0))
    # Ladle swing: every arm vertex against the kettle wall and lip.
    arm = O["TarPitArm"]
    worst = 9
    for deg in range(0, -71, -5):
        arm.rotation_euler.x = math.radians(deg)
        for yaw in (0, 60, 150, 260):
            O["TarPitTurn"].rotation_euler.z = math.radians(yaw)
            bpy.context.view_layer.update()
            for p in world_verts(arm):
                r = math.hypot(p.x, p.y)
                if p.z < .67 and r > .30:
                    worst = min(worst, p.z - .67 if r < .44 else 9)
                    if r < .44:
                        print("M61B ladle near lip at", deg, yaw, tuple(round(c, 3) for c in p))
                        break
    arm.rotation_euler.x = 0
    O["TarPitTurn"].rotation_euler.z = 0
    bpy.context.view_layer.update()


def export(path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    bpy.ops.export_scene.gltf(
        filepath=path, export_format="GLB", export_yup=True, use_selection=False,
        export_apply=False, export_cameras=False, export_lights=False,
        export_texcoords=False, export_normals=True, export_tangents=False,
        export_materials="EXPORT", export_vertex_color="MATERIAL",
        export_all_vertex_colors=False, export_morph=False, export_skins=False,
        export_animations=False, export_extras=False,
    )
    print("M61B wrote", path, os.path.getsize(path), "bytes")


# ----------------------------------------------------------------- preview

TOPS = ("TarPit", "FirePot", "MusketStand", "MarkL2", "MarkA", "MarkB", "Glob", "FlameShot")


def setup_stage(res=(700, 700)):
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE_NEXT"
    scene.render.resolution_x, scene.render.resolution_y = res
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
    gm = bpy.data.materials.new("Ground")
    gm.use_nodes = True
    gm.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (.16, .3, .1, 1)
    bpy.ops.mesh.primitive_plane_add(size=40, location=(0, 0, -.001))
    bpy.context.active_object.name = "PreviewGround"
    bpy.context.active_object.data.materials.append(gm)
    return cam


def aim_camera(cam, azimuth, elevation, scale=1.8, target=(0, 0, .5)):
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


def show_only(names):
    keep = set()
    for n in names:
        o = bpy.data.objects[n]
        stack = [o]
        while stack:
            x = stack.pop()
            keep.add(x.name)
            stack += list(x.children)
    for o in bpy.data.objects:
        if o.type == "MESH" and o.name != "PreviewGround":
            o.hide_render = o.name not in keep


def hide_l2(hidden):
    for o in bpy.data.objects:
        if o.name.startswith("L2_"):
            o.hide_render = hidden or o.hide_render


def pose(**rot):
    """rot: node -> (axis, degrees) or ("scale", axis, factor)."""
    O = bpy.data.objects
    for o in O:
        if o.name in ORIGIN or o.parent:
            o.rotation_euler = (0, 0, 0)
            o.scale = (1, 1, 1)
    for name, spec in rot.items():
        o = O[name]
        if spec[0] == "scale":
            s = [1, 1, 1]
            for i in range(3):
                if spec[1] == "xyz" or "xyz"[i] == spec[1]:
                    s[i] = spec[2]
            o.scale = s
        else:
            e = list(o.rotation_euler)
            e["xyz".index(spec[0])] = math.radians(spec[1])
            o.rotation_euler = e
    bpy.context.view_layer.update()


def previews(folder):
    os.makedirs(folder, exist_ok=True)
    cam = setup_stage()
    O = bpy.data.objects
    for tower, tgt in (("TarPit", (0, 0, .45)), ("FirePot", (0, 0, .55)),
                       ("MusketStand", (0, 0, .2))):
        key = tower.lower()
        show_only([tower])
        pose()
        shot(cam, os.path.join(folder, f"{key}_game.png"), 40, 55, target=tgt)
        shot(cam, os.path.join(folder, f"{key}_behind.png"), 215, 55, target=tgt)
        shot(cam, os.path.join(folder, f"{key}_side.png"), 90, 5, target=tgt)
        hide_l2(True)
        shot(cam, os.path.join(folder, f"{key}_game_L1.png"), 40, 55, target=tgt)
        show_only([tower])
    # Movement proofs.
    show_only(["TarPit"])
    for deg in (0, 35, 70):
        pose(TarPitTurn=("z", 60), TarPitArm=("x", -deg), TarBubble1=("scale", "xyz", 1.6),
             TarBubble2=("scale", "xyz", 1.6), TarBubble3=("scale", "xyz", 1.6))
        shot(cam, os.path.join(folder, f"tarpit_swing{deg}_game.png"), 40, 55,
             target=(0, 0, .55), scale=2.0)
        shot(cam, os.path.join(folder, f"tarpit_swing{deg}_side.png"), 90 + 60, 5,
             target=(0, 0, .55), scale=2.0)
    show_only(["FirePot"])
    for deg in (0, 50):
        pose(FirePotTurn=("z", -45), FirePotSpout=("x", deg), Flame1=("scale", "z", 1.5),
             Flame2=("scale", "z", 1.5), Flame3=("scale", "z", 1.5))
        shot(cam, os.path.join(folder, f"firepot_raise{deg}_game.png"), 40, 55,
             target=(0, 0, .6), scale=2.0)
        shot(cam, os.path.join(folder, f"firepot_raise{deg}_side.png"), 90 - 45, 5,
             target=(0, 0, .6), scale=2.0)
    pose()
    # Projectiles and marks close up.
    for name, tgt, sc in (("Glob", (0, 0, 0), .6), ("FlameShot", (0, 0, 0), .7),
                          ("MarkA", (0, 0, .6), 1.4), ("MarkB", (0, 0, .6), 1.4),
                          ("MarkL2", (0, 0, 0), 1.5)):
        show_only([name])
        shot(cam, os.path.join(folder, f"{name.lower()}_game.png"), 40, 55, target=tgt, scale=sc)
    show_only(["Glob", "FlameShot"])
    O["Glob"].location, O["FlameShot"].location = (0, 0, .2), (0, 0, -.15)
    shot(cam, os.path.join(folder, "projectiles_side.png"), 90, 5, target=(0, 0, 0), scale=1.0)
    sheet(cam, os.path.join(folder, "sheet_90px.png"))


def sheet(cam, path, names=TOPS, spacing=1.35):
    """Everything in a row at about 90 px per unit, seen from the game angle."""
    O = bpy.data.objects
    show_only(list(names))
    az = math.radians(40)
    right = V((-math.cos(az), math.sin(az), 0))
    n = len(names)
    for i, name in enumerate(names):
        O[name].location = right * (i - (n - 1) / 2) * spacing
    # A crowned tower: the gold ring round the Tar Pit, a badge beside the Fire Pot.
    bpy.context.scene.render.resolution_x = int(n * spacing * 90)
    bpy.context.scene.render.resolution_y = 260
    bpy.context.scene.render.resolution_x = int((n + .6) * spacing * 90)
    shot(cam, path, 40, 55, target=(0, 0, .35), scale=(n + .6) * spacing)
    for name in names:
        O[name].location = (0, 0, 0)
    bpy.context.scene.render.resolution_x = bpy.context.scene.render.resolution_y = 700


REQUIRED = {
    "TarPit": None, "TarPitBase": "TarPit", "TarBubble1": "TarPitBase",
    "TarBubble2": "TarPitBase", "TarBubble3": "TarPitBase", "TarPitTurn": "TarPit",
    "TarPitArm": "TarPitTurn", "TarPitYoke": "TarPitTurn", "TarPitMuzzle": "TarPitArm",
    "TarPitCrewSpot": "TarPitTurn",
    "FirePot": None, "FirePotBase": "FirePot", "Flame1": "FirePotBase",
    "Flame2": "FirePotBase", "Flame3": "FirePotBase", "Coals": "FirePotBase",
    "FirePotTurn": "FirePot", "FirePotSpout": "FirePotTurn", "FirePotMuzzle": "FirePotSpout",
    "FirePotCrewSpot": "FirePotTurn",
    "Glob": None, "FlameShot": None, "MarkL2": None, "MarkA": None, "MarkB": None,
    "MusketStand": None,
}


def check(path, folder):
    clear_scene()
    bpy.ops.import_scene.gltf(filepath=path)
    bpy.context.view_layer.update()
    O = bpy.data.objects
    ok = True

    def tree(o, depth):
        loc = tuple(round(c, 4) for c in o.location)
        if o.rotation_mode == "QUATERNION":
            q = o.rotation_quaternion
            ident = abs(abs(q.w) - 1) < 1e-6
            rot = tuple(round(c, 5) for c in q)
        else:
            ident = max(abs(c) for c in o.rotation_euler) < 1e-6
            rot = tuple(round(c, 5) for c in o.rotation_euler)
        sc = tuple(round(c, 5) for c in o.scale)
        unit = max(abs(c - 1) for c in o.scale) < 1e-6
        tris = sum(len(p.vertices) - 2 for p in o.data.polygons) if o.type == "MESH" else 0
        wl = tuple(round(c, 4) for c in o.matrix_world.translation)
        print("M61B node", "  " * depth + o.name, "parent=", o.parent.name if o.parent else None,
              "loc=", loc, "world=", wl, "rot=", rot, "scale=", sc, "tris=", tris,
              "" if ident and unit else "  <-- NOT IDENTITY")
        nonlocal_ok[0] = nonlocal_ok[0] and ident and unit
        for c in sorted(o.children, key=lambda x: x.name):
            tree(c, depth + 1)
    nonlocal_ok = [True]
    for o in sorted((o for o in O if o.parent is None), key=lambda x: x.name):
        tree(o, 0)
    for name, parent in REQUIRED.items():
        o = O.get(name)
        if o is None:
            print("M61B MISSING", name)
            ok = False
        elif (o.parent.name if o.parent else None) != parent:
            print("M61B WRONG PARENT", name, o.parent.name if o.parent else None)
            ok = False
    for top in sorted(o.name for o in O if o.parent is None):
        total = 0
        stack = [O[top]]
        while stack:
            x = stack.pop()
            if x.type == "MESH":
                total += sum(len(p.vertices) - 2 for p in x.data.polygons)
            stack += list(x.children)
        print("M61B tris", top, total)
    print("M61B check", "OK" if ok and nonlocal_ok[0] else "FAILED",
          "required nodes present" if ok else "", "identity rest" if nonlocal_ok[0] else "")
    os.makedirs(folder, exist_ok=True)
    cam = setup_stage()
    sheet(cam, os.path.join(folder, "reimport_sheet.png"))
    show_only(["TarPit", "FirePot"])
    O["TarPit"].location, O["FirePot"].location = (-.65, .4, 0), (.65, -.4, 0)
    shot(cam, os.path.join(folder, "reimport_pair.png"), 40, 55, target=(0, 0, .45), scale=3.0)


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []

    def opt(flag, default=None):
        return argv[argv.index(flag) + 1] if flag in argv else default
    preview = opt("--preview")
    if "--check" in argv:
        check(os.path.abspath(opt("--check")), preview or ".")
        return
    out = os.path.abspath(opt("--out", DEFAULT_OUT))
    build()
    export(out)
    if preview:
        previews(preview)


main()
