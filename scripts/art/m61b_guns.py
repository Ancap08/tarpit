"""Milestone 61b: the Cannon and Mortar tower machines and their shots, built by script.

Run headless (Blender 4.5 LTS):

    Blender -b --factory-startup -P scripts/art/m61b_guns.py -- [--out FILE.glb]
        [--preview DIR]            also render preview stills (rest, moved, sheet)
        [--check FILE.glb]         instead of building: re-import a .glb, print
                                   its node table and render one image to --preview

Blender space: Z up, each machine aims along +Y, ground at Z=0, tower centre at
the origin, 1 unit = one 32 px cell. Rigid parts only: the game moves the named
nodes (yaw the Turn, slide the Carriage/Sled, pitch the Barrel), so node names,
parents and origins are the interface. Every node has identity rotation and
unit scale at rest; the barrel and tube elevations are baked into their meshes.
Colours are linear vertex colours on one shared material, like m61b_archer.py.
"""

import math
import os
import sys

import bpy
from mathutils import Matrix, Vector

V = Vector
TAU = math.tau
HERE = os.path.dirname(os.path.abspath(__file__))
DEFAULT_OUT = os.path.normpath(
    os.path.join(HERE, "..", "..", "assets", "art-3d", "tower-guns.glb"))

# Painted palette (slice_towers.py: _cannon, _mortar, _ball, _shell).
IRON = "#364454"
DARK_IRON = "#262E38"
INK = "#211E27"
GOLD = "#DFAD59"
CARRIAGE = "#624438"      # smoked oak
CHEEK = "#425866"         # blued cheeks
TYRE = "#26333D"
FELLOE = "#806048"
NAVE = "#604235"
SPOKE = "#A67C57"
HUB = "#6C8C99"
BARREL = "#435B70"
BAND = "#D1D9DE"
QUOIN = "#B08560"
RUNNER = "#9C623F"
SHOE = "#91A3AD"
CRADLE = "#66547E"
TUBE = "#635173"
LIP = "#B8AAC8"
BRONZE = "#C29450"
FUSE = "#79482D"
AMBER = "#FFBC45"
EMBER = "#EA5625"
ROPE = "#C9A66B"
# Platforms.
EARTH = "#7E6044"
TURF = "#6F8F4C"
SOIL = "#3E3026"
PLANK_A = "#9E7149"
PLANK_B = "#8C6140"
RACER = "#4A5562"
BED_A = "#7C6A58"
BED_B = "#6C5B4B"
SLEEPER = "#46382C"

P = 0.10                  # platform top: carriage and sled ground


def rgb(hex_color):
    """sRGB hex to linear RGBA (glTF COLOR_0 is linear)."""
    out = []
    for i in (1, 3, 5):
        c = int(hex_color[i:i+2], 16) / 255
        out.append(c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4)
    return (*out, 1.0)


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

    def _frame(self, axis, ref):
        t = V(axis).normalized()
        ref = V(ref)
        if abs(ref.normalized().dot(t)) > .99:
            ref = V((0, 0, 1)) if abs(t.z) < .9 else V((1, 0, 0))
        u = (ref - t * ref.dot(t)).normalized()
        return t, u, t.cross(u)

    def _ring(self, c, u, v, ru, rv, sides, color, phase, sheen=None):
        if ru <= 1e-9 and rv <= 1e-9:
            return [self.vert(c, color)]
        out = []
        for i in range(sides):
            a = phase + TAU * i / sides
            n = u * math.cos(a) + v * math.sin(a)
            col = color
            if sheen is not None:
                # Painted highlight: lighten the faces that look up at the sky.
                k = sheen[1] * max(0.0, n.z) ** 2
                col = tuple(x + (y - x) * k for x, y in zip(color, sheen[0]))
            out.append(self.vert(c + u * (ru * math.cos(a)) + v * (rv * math.sin(a)), col))
        return out

    def _join(self, a, b, smooth):
        """Faces between two rings (or a ring and a point); outward when the
        path advances along the axis with the rings counter-clockwise."""
        if len(a) == 1 and len(b) == 1:
            return
        if len(a) == 1:
            for i in range(len(b)):
                self.face((a[0], b[(i + 1) % len(b)], b[i]), smooth)
        elif len(b) == 1:
            for i in range(len(a)):
                self.face((a[i], a[(i + 1) % len(a)], b[0]), smooth)
        else:
            for i in range(len(a)):
                j = (i + 1) % len(a)
                self.face((a[i], a[j], b[j], b[i]), smooth)

    def loft(self, secs, color, sides=8, ref=(1, 0, 0), axis=None,
             caps=(True, True), smooth=True, phase=0.0):
        """Skin rings along a path. Section: (centre, r_ref, r_other)."""
        col = rgb(color)
        rings, n = [], len(secs)
        for k, sec in enumerate(secs):
            c = V(sec[0])
            t = V(axis) if axis is not None else \
                V(secs[min(k+1, n-1)][0]) - V(secs[max(k-1, 0)][0])
            t, u, v = self._frame(t, ref)
            rings.append(self._ring(c, u, v, sec[1], sec[2], sides, col, phase))
        for k in range(n - 1):
            self._join(rings[k], rings[k+1], smooth)
        if caps[0]:
            self._join([self.vert(secs[0][0], col)], rings[0], smooth)
        if caps[1]:
            self._join(rings[-1], [self.vert(secs[-1][0], col)], smooth)

    def lathe(self, prof, origin, axis, sides, ref=(1, 0, 0), phase=0.0, sheen=None):
        """Turn a profile [(t, r, colour of the band starting here)] about
        `axis` through `origin`. Bands that change t are smooth, rings in a
        plane (t constant) are flat. Rings are shared only between smooth
        bands of one colour meeting at a shallow angle."""
        o = V(origin)
        t, u, v = self._frame(axis, ref)
        prev = None
        for k in range(len(prof) - 1):
            t0, r0, c0 = prof[k][:3]
            t1, r1 = prof[k+1][:2]
            smooth = abs(t1 - t0) > 1e-9 if len(prof[k]) < 4 else prof[k][3]
            d = V((t1 - t0, r1 - r0)).normalized()
            share = (prev is not None and prev[1] and smooth and prev[2] == c0
                     and prev[3].dot(d) > math.cos(math.radians(40)))
            col = rgb(c0)
            sh = None if sheen is None or c0 not in sheen else (rgb(sheen[c0][0]), sheen[c0][1])
            a = prev[0] if share else self._ring(o + t * t0, u, v, r0, r0, sides, col, phase, sh)
            b = self._ring(o + t * t1, u, v, r1, r1, sides, col, phase, sh)
            self._join(a, b, smooth)
            prev = (b, smooth, c0, d)

    def sphere(self, c, r, color, sides=12, rings=8, axis=(0, 0, 1), squash=1.0):
        prof = [(-r * squash * math.cos(math.pi * k / rings),
                 r * math.sin(math.pi * k / rings), color) for k in range(rings + 1)]
        prof[0] = (prof[0][0], 0, color)
        prof[-1] = (prof[-1][0], 0, color)
        self.lathe(prof, c, axis, sides, ref=(1, 0, 0) if abs(V(axis).x) < .9 else (0, 1, 0))

    def box(self, centre, size, color, rot=None, skip=()):
        col = rgb(color)
        c = V(centre)
        hx, hy, hz = size[0]/2, size[1]/2, size[2]/2
        ids = []
        for dz in (-hz, hz):
            for dx, dy in ((-hx, -hy), (hx, -hy), (hx, hy), (-hx, hy)):
                o = V((dx, dy, dz))
                if rot is not None:
                    o = rot @ o
                ids.append(self.vert(c + o, col))
        for name, f in (("-z", (3, 2, 1, 0)), ("+z", (4, 5, 6, 7)), ("-y", (0, 1, 5, 4)),
                        ("+x", (1, 2, 6, 5)), ("+y", (2, 3, 7, 6)), ("-x", (3, 0, 4, 7))):
            if name not in skip:
                self.face([ids[i] for i in f], False)

    def decal(self, centre, size, color, rot_z=0.0):
        """A flat quad facing +Z (nail heads, iron plates on a deck)."""
        col = rgb(color)
        c = V(centre)
        r = Matrix.Rotation(rot_z, 3, "Z")
        hx, hy = size[0]/2, size[1]/2
        ids = [self.vert(c + r @ V((dx, dy, 0)), col)
               for dx, dy in ((-hx, -hy), (hx, -hy), (hx, hy), (-hx, hy))]
        self.face(ids, False)

    def prism(self, poly, x0, x1, color):
        """Extrude a convex counter-clockwise (y, z) polygon from x0 to x1."""
        col = rgb(color)
        a = [self.vert((x0, y, z), col) for y, z in poly]
        b = [self.vert((x1, y, z), col) for y, z in poly]
        self.face(b, False)
        self.face(list(reversed(a)), False)
        for i in range(len(poly)):
            j = (i + 1) % len(poly)
            self.face((a[i], a[j], b[j], b[i]), False)

    def tris(self):
        return sum(len(f) - 2 for f in self.faces)

    def to_object(self, name, material, origin):
        mesh = bpy.data.meshes.new(name)
        o = V(origin)
        mesh.from_pydata([tuple(p - o) for p in self.co], [], self.faces)
        mesh.polygons.foreach_set("use_smooth", self.smooth)
        attr = mesh.color_attributes.new("Col", "FLOAT_COLOR", "CORNER")
        for loop in mesh.loops:
            attr.data[loop.index].color = self.col[loop.vertex_index]
        mesh.color_attributes.active_color = attr
        mesh.color_attributes.render_color_index = 0
        mesh.materials.append(material)
        mesh.validate()
        mesh.update()
        return bpy.data.objects.new(name, mesh)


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


def rot_x(deg):
    return Matrix.Rotation(math.radians(deg), 3, "X")


# ------------------------------------------------------------------ cannon

C_WHEEL_X, C_WHEEL_Y, C_WHEEL_R = .21, .16, .275
C_WHEEL_Z = P + C_WHEEL_R
C_TRUN = V((0, .16, .52))
C_ELEV = 8.0
C_AXIS = V((0, math.cos(math.radians(C_ELEV)), math.sin(math.radians(C_ELEV))))
C_MUZZLE_T = .60
C_CREW = V((-.49, -.24, P))
TRAIL_A, TRAIL_B = V((0, .12, .30)), V((0, -.47, .165))   # trail centre line, front to end
TRAIL_T = .09                                              # trail beam depth


def trail_mid(y):
    return TRAIL_A.z + (y - TRAIL_A.y) * (TRAIL_A.z - TRAIL_B.z) / (TRAIL_A.y - TRAIL_B.y)


def trail_angle():
    return math.degrees(math.atan2(TRAIL_A.z - TRAIL_B.z, TRAIL_A.y - TRAIL_B.y))


def trail_top(y):
    return trail_mid(y) + TRAIL_T / 2 / math.cos(math.radians(trail_angle()))


def barrel_under(y, elev, r=.127):
    """Z of the barrel's underside line at world y for an elevation."""
    a = math.radians(elev)
    return C_TRUN.z + (y - C_TRUN.y) * math.tan(a) - r / math.cos(a)


def cannon_base():
    g = Geo()
    # A low earth bank with a turf crown, and a dark bed under the deck.
    g.lathe([(0, .575, EARTH), (.05, .56, TURF), (.088, .515, SOIL), (.088, 0, SOIL)],
            (0, 0, 0), (0, 0, 1), 24)
    # Seven deck planks cut to the round, with seams.
    for i in range(-3, 4):
        x = i * .145
        half = math.sqrt(max(.525 ** 2 - (abs(x) + .066) ** 2, .02))
        g.box((x, (i % 2) * .012 - .006, P - .0075), (.134, 2 * half, .015),
              PLANK_A if i % 2 == 0 else PLANK_B, skip=("-z",))
    # Iron racer ring the trail shoe runs on, and the centre pintle plate.
    g.lathe([(P, .50, RACER), (P + .016, .50, RACER), (P + .016, .44, RACER),
             (P, .44, RACER)], (0, 0, 0), (0, 0, 1), 24)
    g.lathe([(P, .075, IRON), (P + .012, .075, IRON), (P + .012, .03, IRON),
             (P + .03, .028, IRON), (P + .03, 0, IRON)], (0, 0, 0), (0, 0, 1), 10)
    return g


def cannon_wheel(g, sx, caps):
    centre = V((sx * C_WHEEL_X, C_WHEEL_Y, C_WHEEL_Z))
    ax = (1, 0, 0)
    ph = .17
    r_in = .248
    # Steel tyre: inner side, tread, outer side (its bore is hidden by the felloe).
    g.lathe([(-.026, r_in, TYRE), (-.026, C_WHEEL_R, TYRE), (.026, C_WHEEL_R, TYRE),
             (.026, r_in, TYRE)], centre, ax, 16, ref=(0, 0, 1), phase=ph)
    # Wooden felloe inside the tyre.
    g.lathe([(-.021, .212, FELLOE), (-.021, r_in + .001, FELLOE)], centre, ax, 16,
            ref=(0, 0, 1), phase=ph)
    g.lathe([(.021, r_in + .001, FELLOE), (.021, .212, FELLOE), (-.021, .212, FELLOE)],
            centre, ax, 16, ref=(0, 0, 1), phase=ph)
    # Eight spokes, square in section, set in the hub.
    for k in range(8):
        a = TAU * k / 8 + .2
        d = V((0, math.cos(a), math.sin(a)))
        g.loft([(centre + d * .05, .024, .024), (centre + d * .216, .019, .019)], SPOKE,
               sides=4, ref=(1, 0, 0), caps=(False, False), smooth=False, phase=math.pi / 4)
    # Nave: wood body, steel hoop and axle cap; t is |x| from the gun's centre.
    o = V((0, C_WHEEL_Y, C_WHEEL_Z))
    g.lathe([(.176, .046, NAVE), (.20, .063, NAVE), (.214, .063, HUB), (.25, .06, HUB),
             (.268, .046, HUB), (.268, .03, HUB), (.288, .028, HUB), (.288, 0, HUB)],
            o, (sx, 0, 0), 8, ref=(0, 0, 1))
    caps.lathe([(.266, .052, GOLD), (.28, .05, GOLD), (.296, .032, GOLD), (.303, 0, GOLD)],
               o, (sx, 0, 0), 10, ref=(0, 0, 1))


def cannon_carriage():
    g, caps = Geo(), Geo()
    ang = trail_angle()
    tilt = rot_x(ang)
    # Trail: one heavy beam from under the axle down to the racer.
    mid = (TRAIL_A + TRAIL_B) / 2
    length = (TRAIL_A - TRAIL_B).length
    g.box(mid, (.25, length, TRAIL_T), CARRIAGE, rot=tilt)
    tdir = (TRAIL_A - TRAIL_B).normalized()
    g.box(TRAIL_B + tdir * .03, (.262, .07, TRAIL_T + .012), IRON, rot=tilt)   # trail shoe
    for y in (-.06, -.29):                                                   # iron straps
        p = V((0, y, trail_mid(y)))
        g.box(p, (.262, .034, TRAIL_T + .016), IRON, rot=tilt)
    # Trail handles: two iron loops either side of the shoe.
    for sx in (-1, 1):
        p = TRAIL_B + tdir * .13
        g.loft([(p + V((sx * .125, -.04, .01)), .016, .016),
                (p + V((sx * .16, -.01, .03)), .016, .016),
                (p + V((sx * .16, .05, .045)), .016, .016),
                (p + V((sx * .125, .08, .05)), .016, .016)], IRON, sides=5, ref=(0, 0, 1),
               caps=(False, False))
    # Blued cheeks, bolted, with iron cap squares over the trunnions.
    y_rear = -.28
    cheek = [(y_rear, trail_mid(y_rear) - .01), (.27, .335), (.27, .45), (.22, .50),
             (.10, .50), (-.05, .445), (y_rear, .335)]
    for sx in (-1, 1):
        x0, x1 = sorted((sx * .1275, sx * .1725))
        g.prism(cheek, x0, x1, CHEEK)
        for y, z in ((.215, .40), (.05, .45), (-.11, .395), (-.235, .30), (.04, .37)):
            g.box((sx * .1765, y, z), (.018, .04, .04), DARK_IRON,
                  skip=("-x",) if sx > 0 else ("+x",))
        g.box((sx * .15, C_TRUN.y, C_TRUN.z + .036), (.056, .12, .03), IRON)
        for dy in (-.045, .045):
            g.box((sx * .15, C_TRUN.y + dy, C_TRUN.z + .055), (.03, .03, .014), DARK_IRON)
    # Axle tree between the cheeks.
    g.box((0, C_WHEEL_Y, .36), (.255, .085, .06), CARRIAGE)
    # Elevating quoin on the trail under the breech, with its handle.
    y0, y1 = -.30, -.07
    g.prism([(y0, trail_top(y0) - .01), (y1, trail_top(y1) - .01),
             (y1, barrel_under(y1, C_ELEV) - .006), (y0, barrel_under(y0, C_ELEV) - .006)],
            -.075, .075, QUOIN)
    hz = (trail_top(y0) + barrel_under(y0, C_ELEV)) / 2
    g.loft([((0, y0, hz), .024, .024), ((0, y0 - .05, hz - .01), .024, .024),
            ((0, y0 - .065, hz - .012), .03, .03)], QUOIN, sides=6, ref=(0, 0, 1),
           caps=(False, True))
    for sx in (-1, 1):
        cannon_wheel(g, sx, caps)
    return g, caps


def cannon_barrel():
    g, bands = Geo(), Geo()
    prof = [
        (-.475, 0, BARREL), (-.47, .026, BARREL), (-.452, .036, BARREL),   # cascabel button
        (-.434, .022, BARREL), (-.424, .06, BARREL), (-.406, .105, BARREL),  # neck, breech
        (-.392, .126, BARREL), (-.392, .132, BARREL), (-.355, .132, BARREL),  # base ring
        (-.355, .124, BARREL), (-.05, .114, BARREL),                         # first reinforce
        (-.05, .12, BARREL), (-.015, .12, BARREL), (-.015, .11, BARREL),     # reinforce ring
        (.49, .09, BARREL), (.49, .098, BARREL), (.505, .098, BARREL),       # chase, astragal
        (.505, .092, BAND), (.53, .102, BAND), (.548, .122, BAND),           # pale muzzle swell
        (.594, .122, BAND), (.60, .114, BAND), (.60, .076, INK),             # lip
        (.44, .074, INK), (.44, 0, INK),                                     # bore
    ]
    g.lathe(prof, C_TRUN, C_AXIS, 12, ref=(1, 0, 0), phase=math.pi / 12,
            sheen={BARREL: ("#8FA9B6", .55)})
    # Trunnions through the cheek tops, with small rimbases.
    g.loft([((-.178, C_TRUN.y, C_TRUN.z), .042, .042), ((.178, C_TRUN.y, C_TRUN.z), .042, .042)],
           BARREL, sides=8, ref=(0, 0, 1))
    for sx in (-1, 1):
        g.loft([((sx * .095, C_TRUN.y, C_TRUN.z), .058, .058),
                ((sx * .126, C_TRUN.y, C_TRUN.z), .058, .058)], BARREL, sides=8,
               ref=(0, 0, 1), caps=(False, True) if sx > 0 else (True, False))
    # Level 2: brass bands on the base ring, reinforce ring and astragal.
    for t0, t1, r in ((-.396, -.351, .139), (-.054, -.011, .127), (.486, .509, .106)):
        bands.lathe([(t0, r - .008, GOLD), (t0, r, GOLD), (t1, r, GOLD), (t1, r - .008, GOLD)],
                    C_TRUN, C_AXIS, 12, phase=math.pi / 12)
    return g, bands


# ------------------------------------------------------------------ mortar

M_TRUN = V((0, -.05, .44))
M_ELEV = 50.0
M_AXIS = V((0, math.cos(math.radians(M_ELEV)), math.sin(math.radians(M_ELEV))))
M_MUZZLE_T = .385
M_CREW = V((-.50, -.20, P))


def mortar_base():
    g = Geo()
    for x in (-.40, 0, .40):
        g.box((x, 0, .0225), (.12, 1.03, .045), SLEEPER, skip=("-z",))
    for i in range(-3, 4):
        y = i * .152
        length = 1.05 if i % 2 else 1.02
        g.box(((i % 3 - 1) * .006, y, .0725), (length, .144, .055),
              BED_A if i % 2 == 0 else BED_B, skip=("-z",))
        for x in (-.40, 0, .40):
            for dy in (-.035, .035):
                g.decal((x, y + dy, P + .003), (.03, .03), DARK_IRON)
    # Iron corner plates.
    for sx in (-1, 1):
        for sy in (-1, 1):
            g.decal((sx * .44, sy * .505, P + .004), (.16, .05), IRON)
            g.decal((sx * .505, sy * .44, P + .004), (.05, .16), IRON)
    return g


def mortar_sled():
    g, plate = Geo(), Geo()
    runner = [(-.37, P), (.30, P), (.38, .16), (.38, .21), (-.40, .21), (-.40, .13)]
    cheek = [(-.30, .21), (.18, .21), (.18, .29), (.02, .43), (-.12, .43), (-.30, .33)]
    for sx in (-1, 1):
        x0, x1 = sorted((sx * .145, sx * .24))
        g.prism(runner, x0, x1, RUNNER)
        for y in (-.33, .25):                                   # pewter skid shoes
            g.box((sx * .1925, y, .159), (.107, .08, .118), SHOE)
        c0, c1 = sorted((sx * .185, sx * .24))
        g.prism(cheek, c0, c1, CRADLE)
        for y, z in ((-.24, .27), (-.20, .37), (.08, .27), (.07, .35), (-.08, .27)):
            g.box((sx * .24, y, z), (.016, .036, .036), DARK_IRON)
        g.box((sx * .2125, M_TRUN.y, M_TRUN.z + .035), (.06, .115, .03), SHOE)   # cap square
        for dy in (-.04, .04):
            g.box((sx * .2125, M_TRUN.y + dy, M_TRUN.z + .053), (.03, .03, .012), DARK_IRON)
    for y in (-.30, .24):                                       # oak transoms
        g.box((0, y, .16), (.29, .07, .08), "#7E4E33")
    g.box((0, -.07, .235), (.37, .34, .05), CRADLE)            # bed under the breech
    # Drag rope across the upturned runner ends.
    g.loft([((-.19, .37, .19), .02, .02), ((-.12, .43, .155), .02, .02),
            ((0, .455, .14), .02, .02), ((.12, .43, .155), .02, .02),
            ((.19, .37, .19), .02, .02)], ROPE, sides=6, ref=(0, 0, 1))
    # Level 2: a brass plate on the front transom and brass studs on the cheeks.
    plate.box((0, .282, .16), (.18, .016, .05), GOLD)
    for sx in (-1, 1):
        for y in (-.24, .08):
            plate.box((sx * .24, y, .40 if y < 0 else .31), (.016, .04, .04), GOLD)
    return g, plate


def mortar_tube():
    g, bands = Geo(), Geo()
    prof = [
        (-.17, 0, TUBE), (-.162, .075, TUBE), (-.14, .128, TUBE), (-.105, .16, TUBE),
        (-.082, .17, LIP), (-.082, .18, LIP), (-.03, .18, LIP), (-.03, .17, TUBE),   # breech band
        (.27, .176, LIP), (.30, .224, LIP), (.37, .24, LIP), (M_MUZZLE_T, .222, LIP),
        (M_MUZZLE_T, .165, INK), (.10, .135, INK), (.10, 0, INK),
    ]
    g.lathe(prof, M_TRUN, M_AXIS, 18, ref=(1, 0, 0), sheen={TUBE: ("#9C88B4", .5)})
    g.loft([((-.245, M_TRUN.y, M_TRUN.z), .045, .045), ((.245, M_TRUN.y, M_TRUN.z), .045, .045)],
           TUBE, sides=8, ref=(0, 0, 1))
    for t0, t1 in ((.05, .085), (.19, .225)):
        r = .17 + (t1 + .03) / .30 * .006 + .008
        bands.lathe([(t0, r - .01, GOLD), (t0, r, GOLD), (t1, r, GOLD), (t1, r - .01, GOLD)],
                    M_TRUN, M_AXIS, 18)
    return g, bands


def mortar_shells():
    g = Geo()
    r = .095
    dz = math.sqrt((2 * r) ** 2 - r ** 2)
    for p in ((.38, -.08, P + r), (.38, -.27, P + r), (.38, -.175, P + r + dz)):
        g.sphere(p, r, IRON, sides=10, rings=6)
        g.lathe([(r - .01, .028, BRONZE), (r + .014, .026, BRONZE), (r + .014, 0, BRONZE)],
                p, (0, 0, 1), 6)
    return g


# ------------------------------------------------------------- projectiles

BALL_R = .098           # the cannon's bore is 0.075: about x1.3


def ball():
    g = Geo()
    g.sphere((0, 0, 0), BALL_R, IRON, sides=12, rings=8, axis=(0, 1, 0))
    return g


def shell():
    g = Geo()
    r = .16
    g.sphere((0, 0, 0), r, IRON, sides=12, rings=8, axis=(0, 1, 0))
    g.lathe([(r - .02, .045, BRONZE), (r + .03, .042, BRONZE), (r + .03, .02, BRONZE),
             (r + .03, 0, INK)], (0, 0, 0), (0, 1, 0), 8, ref=(0, 0, 1))
    tip = V((.04, r + .085, .038))
    g.loft([((0, r + .02, 0), .018, .018), ((.008, r + .055, .012), .017, .017),
            ((.025, r + .075, .03), .017, .017), (tip, .016, .016)], FUSE, sides=4,
           ref=(1, 0, 0), caps=(False, False), smooth=False)
    g.sphere(tip + V((.004, .008, .004)), .038, AMBER, sides=6, rings=4)
    return g


# ------------------------------------------------------------------- build

def clear_scene():
    for obj in list(bpy.data.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    for block in (bpy.data.meshes, bpy.data.materials, bpy.data.cameras, bpy.data.lights):
        for item in list(block):
            block.remove(item)


class Kit:
    def __init__(self):
        self.mat = material("GunsMat")
        self.world = {}           # name -> world origin
        self.objects = {}
        self.tris = {}

    def node(self, name, parent=None, origin=(0, 0, 0), geo=None):
        origin = V(origin)
        if geo is None:
            obj = bpy.data.objects.new(name, None)
            obj.empty_display_type = "PLAIN_AXES"
            obj.empty_display_size = .08
        else:
            obj = geo.to_object(name, self.mat, origin)
            self.tris[name] = geo.tris()
        bpy.context.scene.collection.objects.link(obj)
        if parent:
            obj.parent = self.objects[parent]
            obj.matrix_parent_inverse = Matrix.Identity(4)
            obj.location = origin - self.world[parent]
        else:
            obj.location = origin
        self.world[name] = origin
        self.objects[name] = obj
        return obj


def build():
    clear_scene()
    kit = Kit()
    # Cannon.
    kit.node("Cannon")
    kit.node("CannonBase", "Cannon", geo=cannon_base())
    kit.node("CannonTurn", "Cannon")
    carriage, caps = cannon_carriage()
    kit.node("CannonCarriage", "CannonTurn", (0, 0, P), carriage)
    barrel, bands = cannon_barrel()
    kit.node("CannonBarrel", "CannonCarriage", C_TRUN, barrel)
    kit.node("CannonMuzzle", "CannonBarrel", C_TRUN + C_AXIS * C_MUZZLE_T)
    kit.node("L2_CannonBarrelBands", "CannonBarrel", C_TRUN, bands)
    kit.node("L2_CannonHubCaps", "CannonCarriage", (0, 0, P), caps)
    kit.node("CannonCrewSpot", "CannonTurn", C_CREW)
    # Mortar.
    kit.node("Mortar")
    kit.node("MortarBase", "Mortar", geo=mortar_base())
    kit.node("MortarTurn", "Mortar")
    sled, plate = mortar_sled()
    kit.node("MortarSled", "MortarTurn", (0, 0, P), sled)
    tube, tbands = mortar_tube()
    kit.node("MortarTube", "MortarSled", M_TRUN, tube)
    kit.node("MortarMuzzle", "MortarTube", M_TRUN + M_AXIS * M_MUZZLE_T)
    kit.node("L2_MortarTubeBands", "MortarTube", M_TRUN, tbands)
    kit.node("L2_MortarBrass", "MortarSled", (0, 0, P), plate)
    kit.node("MortarShells", "MortarTurn", geo=mortar_shells())
    kit.node("MortarCrewSpot", "MortarTurn", M_CREW)
    # Shots.
    kit.node("Ball", geo=ball())
    kit.node("Shell", geo=shell())

    groups = {
        "Cannon": [n for n in kit.tris if n.startswith(("Cannon", "L2_Cannon"))],
        "Mortar": [n for n in kit.tris if n.startswith(("Mortar", "L2_Mortar"))],
        "Ball": ["Ball"], "Shell": ["Shell"],
    }
    totals = {k: sum(kit.tris[n] for n in v) for k, v in groups.items()}
    print("M61B triangles", kit.tris)
    print("M61B triangles per tower", totals)
    assert totals["Cannon"] <= 2500 and totals["Mortar"] <= 2500, totals
    assert totals["Ball"] <= 300 and totals["Shell"] <= 300, totals
    return kit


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


def aim_camera(cam, azimuth, elevation, scale=1.9, target=(0, .05, .35)):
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


def root_of(obj):
    while obj.parent:
        obj = obj.parent
    return obj


def show(roots, level2=True):
    for obj in bpy.data.objects:
        if obj.type != "MESH" or obj.name.startswith("CrewBox"):
            continue
        r = root_of(obj).name
        obj.hide_render = r not in roots or (not level2 and obj.name.startswith("L2_"))


def crew_check(spot_name, root_name):
    """Count sample points (vertices, face centres) of the machine inside the
    crew's 0.5 x 0.5 x 1.8 box above the spot, in its current pose."""
    bpy.context.view_layer.update()
    spot = bpy.data.objects[spot_name].matrix_world.inverted()
    hits = []
    for obj in bpy.data.objects:
        if obj.type != "MESH" or root_of(obj).name != root_name or \
                obj.name.startswith("CrewBox"):
            continue
        m = obj.matrix_world
        pts = [m @ v.co for v in obj.data.vertices]
        pts += [m @ p.center for p in obj.data.polygons]
        for p in pts:
            q = spot @ p
            if abs(q.x) < .25 and abs(q.y) < .25 and .03 < q.z < 1.8:
                hits.append((obj.name, tuple(round(c, 3) for c in q)))
    return hits


MOVES = {
    "Cannon": [("CannonTurn", "rot", (0, 0, 60)), ("CannonCarriage", "loc", (0, -.12, 0)),
               ("CannonBarrel", "rot", (6, 0, 0))],
    "Mortar": [("MortarTurn", "rot", (0, 0, -45)), ("MortarSled", "loc", (0, 0, -.05))],
}


def pose(machine, on):
    for name, kind, val in MOVES[machine]:
        obj = bpy.data.objects[name]
        rest = obj.get("rest_loc")
        if rest is None:
            obj["rest_loc"] = list(obj.location)
            rest = obj["rest_loc"]
        if kind == "rot":
            obj.rotation_euler = [math.radians(v) for v in val] if on else (0, 0, 0)
        else:
            obj.location = V(rest) + (V(val) if on else V())
    bpy.context.view_layer.update()


def crew_box(spot_name):
    g = Geo()
    g.box((0, 0, .9), (.5, .5, 1.8), "#FF2020")
    mat = material("CrewBoxMat")
    obj = g.to_object("CrewBox_" + spot_name, mat, (0, 0, 0))
    bpy.context.scene.collection.objects.link(obj)
    obj.parent = bpy.data.objects[spot_name]
    mod = obj.modifiers.new("wire", "WIREFRAME")
    mod.thickness = .012
    return obj


def previews(folder):
    os.makedirs(folder, exist_ok=True)
    cam = setup_stage()
    boxes = [crew_box("CannonCrewSpot"), crew_box("MortarCrewSpot")]
    for b in boxes:
        b.hide_render = True
    for m in ("Cannon", "Mortar"):
        show({m})
        shot(cam, os.path.join(folder, f"{m.lower()}_game_fr.png"), 40, 55)
        shot(cam, os.path.join(folder, f"{m.lower()}_game_back.png"), 215, 55)
        shot(cam, os.path.join(folder, f"{m.lower()}_side.png"), 90, 4)
        shot(cam, os.path.join(folder, f"{m.lower()}_front_low.png"), 20, 20)
        show({m}, level2=False)
        shot(cam, os.path.join(folder, f"{m.lower()}_level1.png"), 40, 55)
        show({m})
        print("M61B crew check rest", m, crew_check(f"{m}CrewSpot", m)[:8])
        box = boxes[0 if m == "Cannon" else 1]
        box.hide_render = False
        shot(cam, os.path.join(folder, f"{m.lower()}_crew_top.png"), 0, 89.9)
        shot(cam, os.path.join(folder, f"{m.lower()}_crew_fr.png"), 40, 55)
        box.hide_render = True
        pose(m, True)
        print("M61B crew check moved", m, crew_check(f"{m}CrewSpot", m)[:8])
        shot(cam, os.path.join(folder, f"{m.lower()}_moved_fr.png"), 40, 55)
        shot(cam, os.path.join(folder, f"{m.lower()}_moved_side.png"), 90, 4)
        pose(m, False)
    show({"Ball", "Shell"})
    bpy.data.objects["Shell"].location.x = .2
    bpy.data.objects["Ball"].location.x = -.2
    shot(cam, os.path.join(folder, "shots.png"), 60, 35, scale=.9, target=(0, 0, 0))
    sheet(cam, folder)


def sheet(cam, folder):
    """Everything in a row from the game's angle at about 90 px a machine."""
    scene = bpy.context.scene
    az, el = 40, 55
    right = V((-math.cos(math.radians(az)), math.sin(math.radians(az)), 0))
    items = [("Cannon", -1.55), ("Mortar", -.2), ("Ball", .85), ("Shell", 1.35)]
    for name, off in items:
        bpy.data.objects[name].location = right * off
    show({n for n, _ in items})
    px_per_unit = 90 / 1.15
    for level2, tag in ((False, "l1"), (True, "l2")):
        show({n for n, _ in items}, level2=level2)
        for mult, sfx in ((1, ""), (3, "_x3")):
            scene.render.resolution_x, scene.render.resolution_y = 330 * mult, 130 * mult
            shot(cam, os.path.join(folder, f"sheet_{tag}{sfx}.png"), az, el,
                 scale=330 / px_per_unit, target=(0, 0, .25))
    scene.render.resolution_x = scene.render.resolution_y = 700
    for name, _ in items:
        bpy.data.objects[name].location = (0, 0, 0)


# ------------------------------------------------------------------- check

REQUIRED = {
    "Cannon": None, "CannonBase": "Cannon", "CannonTurn": "Cannon",
    "CannonCarriage": "CannonTurn", "CannonBarrel": "CannonCarriage",
    "CannonMuzzle": "CannonBarrel", "CannonCrewSpot": "CannonTurn",
    "Mortar": None, "MortarBase": "Mortar", "MortarTurn": "Mortar",
    "MortarSled": "MortarTurn", "MortarTube": "MortarSled",
    "MortarMuzzle": "MortarTube", "MortarCrewSpot": "MortarTurn",
    "Ball": None, "Shell": None,
}


def check(path, folder):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=path)
    bpy.context.view_layer.update()
    objs = sorted(bpy.data.objects, key=lambda o: (root_of(o).name, o.name))
    print("M61B check: name | parent | location | rotation(quat wxyz) | scale | tris | world")
    tris = {}
    bad = []
    for o in objs:
        loc, q, s = o.matrix_basis.decompose()
        n = 0
        if o.type == "MESH":
            o.data.calc_loop_triangles()
            n = len(o.data.loop_triangles)
        tris[root_of(o).name] = tris.get(root_of(o).name, 0) + n
        ident = abs(abs(q.w) - 1) < 1e-5 and all(abs(c - 1) < 1e-5 for c in s)
        if not ident:
            bad.append(o.name)
        print("M61B node %-22s | %-15s | (%.3f, %.3f, %.3f) | (%.4f, %.4f, %.4f, %.4f) | "
              "(%.3f, %.3f, %.3f) | %4d | (%.3f, %.3f, %.3f)" % (
                  o.name, o.parent.name if o.parent else "-", *loc, q.w, q.x, q.y, q.z,
                  *s, n, *o.matrix_world.translation))
    for name, parent in REQUIRED.items():
        o = bpy.data.objects.get(name)
        assert o is not None, name
        assert (o.parent.name if o.parent else None) == parent, (name, o.parent)
    print("M61B check tris per top-level", tris)
    print("M61B check non-identity nodes", bad)
    assert not bad, bad
    l2 = sorted(o.name for o in objs if o.name.startswith("L2_"))
    print("M61B check L2 nodes", [(n, bpy.data.objects[n].parent.name) for n in l2])
    os.makedirs(folder, exist_ok=True)
    cam = setup_stage()
    right = V((-math.cos(math.radians(40)), math.sin(math.radians(40)), 0))
    for name, off in (("Cannon", -1.15), ("Mortar", .2), ("Ball", 1.05), ("Shell", 1.45)):
        bpy.data.objects[name].location = right * off
    shot(cam, os.path.join(folder, "reimport.png"), 40, 55, scale=3.4, target=(0, 0, .3))
    print("M61B check OK")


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
