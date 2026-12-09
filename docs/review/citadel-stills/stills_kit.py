"""Kit for the citadel stills: low-poly mesh builders, materials, the game's
cameras and light, and placement of the shipped 3D models (pines, rocks,
houses, towers, enemies) imported from assets/art-3d.

Units: one Blender unit is one map cell (32 sim px), as in the game's model
files. A sim point (x, y) at height h (all in sim px) is the Blender point
(x / 32, -y / 32, h / 32): east is +X, north (smaller sim y) is +Y, up is +Z.
The landscape camera stands south of the board (-Y) and looks north.

Imported by citadel_stills.py; it does nothing on its own.
"""

import math
import random
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector

REPO = Path(__file__).resolve().parents[3]
ART = REPO / "assets/art-3d"
CELL = 32.0
ROAD_W = 40 / CELL  # PATH_WIDTH in src/game/draw/map.ts

# Palette: the Pass kit's granite, snow and turf (scripts/art/m70_pass_kit.py,
# src/game/look3d/boards/pass.ts), plus castle stone a shade warmer than the
# granite so masonry and mountain read apart.
GRANITE = ("#6E747D", "#626872", "#7A8089", "#585E68", "#737982", "#686E78")
MASONRY = ("#8C877E", "#827D74", "#958F85", "#7A756C")
MASONRY_DARK = "#625D56"
CAP = "#A39D92"
SLATE = ("#4B545C", "#5D666E", "#424A52")
TIMBER = "#6B4A30"
GATE_WOOD = "#8A5A32"
IRON = "#34353A"
VOID = "#1C1A1A"
BLUE = "#3F5F80"
GOLD = "#D9A63A"
TURF = "#636D5E"
TURF_PATCH = ("#6E7568", "#596356", "#77796E", "#525C50")
ROAD_EARTH = "#C8C2B2"
ROAD_BANK = "#8C897E"
TERRACE = "#7C7F77"
MARK = "#DFF3E6"
HAZE = "#BFD2C6"
SKY_ABOVE = "#CFE2FF"
SUN = "#FFD8A0"
RIM = "#FFF1D6"


def B(x, y, h=0.0):
    """Sim px to Blender units."""
    return Vector((x / CELL, -y / CELL, h / CELL))


def srgb(hexstr):
    hexstr = hexstr.lstrip("#")
    c = [int(hexstr[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    lin = [v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c]
    return (*lin, 1.0)


_MATS = {}


def mat(hexstr, rough=0.85, emit=0.0):
    key = (hexstr, rough, emit)
    if key in _MATS:
        return _MATS[key]
    m = bpy.data.materials.new(f"c{hexstr}{'e' if emit else ''}")
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = srgb(hexstr)
    bsdf.inputs["Roughness"].default_value = rough
    if emit:
        bsdf.inputs["Emission Color"].default_value = srgb(hexstr)
        bsdf.inputs["Emission Strength"].default_value = emit
    _MATS[key] = m
    return m


def turf_material():
    """The board's turf: the Pass's grey-green with soft patches."""
    m = bpy.data.materials.new("turf")
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = 0.95
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 0.35
    noise.inputs["Detail"].default_value = 3
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    els = ramp.color_ramp.elements
    els[0].position, els[0].color = 0.35, srgb(TURF_PATCH[3])
    els[1].position, els[1].color = 0.68, srgb(TURF_PATCH[2])
    mid = els.new(0.5)
    mid.color = srgb(TURF)
    nt.links.new(noise.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    return m


class Geo:
    """Collects faces with a material each and emits one flat-shaded mesh."""

    def __init__(self, name):
        self.name, self.verts, self.faces, self.fmat, self.mats = name, [], [], [], []

    def _m(self, hexstr):
        m = mat(hexstr) if isinstance(hexstr, str) else hexstr
        if m not in self.mats:
            self.mats.append(m)
        return self.mats.index(m)

    def face(self, pts, hexstr):
        base = len(self.verts)
        self.verts.extend(Vector(p) for p in pts)
        self.faces.append(tuple(range(base, base + len(pts))))
        self.fmat.append(self._m(hexstr))

    def tris(self):
        return sum(len(f) - 2 for f in self.faces)

    def build(self, coll=None):
        me = bpy.data.meshes.new(self.name)
        me.from_pydata([tuple(v) for v in self.verts], [], self.faces)
        for m in self.mats:
            me.materials.append(m)
        for poly, mi in zip(me.polygons, self.fmat):
            poly.material_index = mi
            poly.use_smooth = False
        ob = bpy.data.objects.new(self.name, me)
        (coll or bpy.context.scene.collection).objects.link(ob)
        ob["tris"] = self.tris()
        return ob

    # -- solids ------------------------------------------------------------
    def box(self, c, size, rot=0.0, colour="#888888", top=None, z0=None):
        """Box centred on c (x, y) with its foot at c.z (or z0)."""
        sx, sy, sz = size[0] / 2, size[1] / 2, size[2]
        z = c[2] if z0 is None else z0
        cr, sr = math.cos(rot), math.sin(rot)
        def p(dx, dy, dz):
            return (c[0] + dx * cr - dy * sr, c[1] + dx * sr + dy * cr, z + dz)
        b = [p(-sx, -sy, 0), p(sx, -sy, 0), p(sx, sy, 0), p(-sx, sy, 0)]
        t = [p(-sx, -sy, sz), p(sx, -sy, sz), p(sx, sy, sz), p(-sx, sy, sz)]
        for i in range(4):
            j = (i + 1) % 4
            self.face([b[i], b[j], t[j], t[i]], colour)
        self.face(t, top or colour)

    def prism(self, c, r, h, sides=10, colour="#888888", top=None, z0=None, r_top=None, turn=0.0, bottom=False):
        z = c[2] if z0 is None else z0
        rt = r if r_top is None else r_top
        ring = lambda rr, zz: [(c[0] + rr * math.cos(turn + math.tau * i / sides),
                                c[1] + rr * math.sin(turn + math.tau * i / sides), zz) for i in range(sides)]
        lo, hi = ring(r, z), ring(rt, z + h)
        cols = colour if isinstance(colour, (list, tuple)) else (colour,)
        for i in range(sides):
            j = (i + 1) % sides
            self.face([lo[i], lo[j], hi[j], hi[i]], cols[i % len(cols)])
        if top is not False:
            self.face(hi, top or cols[0])
        if bottom:
            self.face(lo[::-1], cols[0])

    def cone(self, c, r, h, sides=10, colour=SLATE[0], z0=None, turn=0.0):
        z = c[2] if z0 is None else z0
        apex = (c[0], c[1], z + h)
        ring = [(c[0] + r * math.cos(turn + math.tau * i / sides), c[1] + r * math.sin(turn + math.tau * i / sides), z)
                for i in range(sides)]
        cols = colour if isinstance(colour, (list, tuple)) else (colour,)
        for i in range(sides):
            self.face([ring[i], ring[(i + 1) % sides], apex], cols[i % len(cols)])

    def merlons(self, pts, z, every=0.42, size=(0.2, 0.14, 0.2), colour=MASONRY[0], closed=False):
        """Crenellation along a polyline of (x, y) at height z."""
        segs = list(zip(pts, pts[1:] + ([pts[0]] if closed else [])))
        for a, b in segs:
            d = Vector((b[0] - a[0], b[1] - a[1]))
            n = max(1, int(d.length / every))
            rot = math.atan2(d.y, d.x)
            for k in range(n):
                f = (k + 0.5) / n
                self.box((a[0] + d.x * f, a[1] + d.y * f, z), size, rot, colour)

    def flag(self, c, z, h=1.0, colour=BLUE, turn=0.0):
        self.box((c[0], c[1], z), (0.05, 0.05, h), 0, TIMBER)
        dx, dy = math.cos(turn) * 0.5, math.sin(turn) * 0.5
        top = z + h - 0.04
        self.face([(c[0], c[1], top), (c[0] + dx, c[1] + dy, top - 0.08), (c[0] + dx, c[1] + dy, top - 0.34),
                   (c[0], c[1], top - 0.3)], colour)
        self.face([(c[0], c[1], top - 0.3), (c[0] + dx, c[1] + dy, top - 0.34), (c[0] + dx, c[1] + dy, top - 0.08),
                   (c[0], c[1], top)], colour)

    # -- rock --------------------------------------------------------------
    def rock(self, poly, z0, z1, rng, top=TERRACE, rings=2, jitter=0.22, colours=GRANITE, lean=0.0, skirt=0.0):
        """A faceted cliff block: the 2D outline extruded from z0 to z1 with
        jittered rings on its faces and a flat top. `lean` pulls the upper
        rings back toward +Y (away from the camera) so faces show."""
        fine = []
        for i, a in enumerate(poly):
            b = poly[(i + 1) % len(poly)]
            k = max(1, int(math.dist(a, b) / 1.4))
            fine.extend((a[0] + (b[0] - a[0]) * t / k, a[1] + (b[1] - a[1]) * t / k) for t in range(k))
        poly = fine
        n = len(poly)
        cx = sum(p[0] for p in poly) / n
        cy = sum(p[1] for p in poly) / n
        # outward normals at each vertex, for the skirt that slopes the lower faces out
        area = sum(poly[i][0] * poly[(i + 1) % n][1] - poly[(i + 1) % n][0] * poly[i][1] for i in range(n))
        sign = 1 if area > 0 else -1
        normals = []
        for i in range(n):
            a, b, c = poly[i - 1], poly[i], poly[(i + 1) % n]
            e1 = Vector((b[0] - a[0], b[1] - a[1])).normalized()
            e2 = Vector((c[0] - b[0], c[1] - b[1])).normalized()
            nn = Vector((e1.y + e2.y, -(e1.x + e2.x))) * sign
            normals.append(nn.normalized() if nn.length > 1e-6 else Vector((0, 0)))
        levels = []
        for r in range(rings + 1):
            f = r / rings
            z = z0 + (z1 - z0) * f
            ring = []
            for (x, y), nv in zip(poly, normals):
                j = (0.15 * jitter if r in (0, rings) else jitter)
                k = 1 - 0.02 * f
                out = skirt * (1 - f) ** 1.6
                ring.append((cx + (x - cx) * k + nv.x * out + rng.uniform(-j, j),
                             cy + (y - cy) * k + nv.y * out + rng.uniform(-j, j) + lean * f,
                             z + (rng.uniform(-j, j) * 0.6 if 0 < r < rings else 0)))
            levels.append(ring)
        for r in range(rings):
            lo, hi = levels[r], levels[r + 1]
            for i in range(n):
                j = (i + 1) % n
                c = rng.choice(colours[:4] if r == 0 else colours)
                self.face([lo[i], lo[j], hi[j]], c)
                c = rng.choice(colours)
                self.face([lo[i], hi[j], hi[i]], c)
        if top:
            self.face(levels[-1], top)
        return levels[-1]

    # -- roads -------------------------------------------------------------
    def ribbon(self, pts, width, colour, lift=0.02, caps=True):
        """A flat strip along pts [(x, y, z)] (Blender units), mitred at joints."""
        P = [Vector(p) for p in pts]
        L, R = [], []
        for i, p in enumerate(P):
            d0 = (P[i] - P[i - 1]).to_2d().normalized() if i > 0 else None
            d1 = (P[i + 1] - P[i]).to_2d().normalized() if i < len(P) - 1 else None
            d = (d0 + d1).normalized() if d0 and d1 else (d0 or d1)
            n = Vector((-d.y, d.x))
            scale = 1.0
            if d0 and d1:
                scale = min(2.0, 1 / max(0.3, n.dot(Vector((-d0.y, d0.x)))))
            off = n * (width / 2 * scale)
            L.append(Vector((p.x + off.x, p.y + off.y, p.z + lift)))
            R.append(Vector((p.x - off.x, p.y - off.y, p.z + lift)))
        for i in range(len(P) - 1):
            self.face([R[i], R[i + 1], L[i + 1], L[i]], colour)
        if caps:
            for p in P[1:-1]:
                self.disc((p.x, p.y, p.z + lift * 0.99), width / 2, colour)

    def disc(self, c, r, colour, sides=12):
        self.face([(c[0] + r * math.cos(math.tau * i / sides), c[1] + r * math.sin(math.tau * i / sides), c[2])
                   for i in range(sides)], colour)


def road(geo, pts_sim, z_of=None):
    """Draw a road from sim points [(x, y) or (x, y, h)]: bank, earth and crown."""
    pts = []
    for p in pts_sim:
        h = p[2] if len(p) > 2 else (z_of(p[0], p[1]) if z_of else 0)
        pts.append(B(p[0], p[1], h))
    geo.ribbon(pts, ROAD_W + 4 / CELL, ROAD_BANK, lift=0.025)
    geo.ribbon(pts, ROAD_W - 6 / CELL, ROAD_EARTH, lift=0.04)


def mark(geo, cell, h=0.0):
    """The game's build-cell mark: a pale square outline with a dot."""
    x, y = (cell[0] + 0.5) * CELL, (cell[1] + 0.5) * CELL
    c = B(x, y, h)
    z = c.z + 0.06
    s, t = 0.38, 0.045
    for dx, dy, sx, sy in ((0, s, 2 * s + t, t), (0, -s, 2 * s + t, t), (s, 0, t, 2 * s), (-s, 0, t, 2 * s)):
        geo.box((c.x + dx, c.y + dy, z), (sx, sy, 0.02), 0, mat(MARK, emit=0.6))
    geo.disc((c.x, c.y, z + 0.021), 0.05, mat(MARK, emit=0.6), sides=6)


# -- castle pieces -----------------------------------------------------------

def wall(geo, a, b, h, thick=0.7, z0=0.0, rng=None, merlon=True, colour=None, inside=None):
    """A curtain wall from a to b (Blender x, y) with a cap and crenellation on
    the side away from `inside` (a Blender point), else the right-hand side."""
    rng = rng or random.Random(1)
    d = Vector((b[0] - a[0], b[1] - a[1]))
    rot = math.atan2(d.y, d.x)
    mid = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z0)
    col = colour or rng.choice(MASONRY)
    geo.box(mid, (d.length + thick * 0.6, thick, h), rot, col, top=CAP)
    if merlon:
        n = Vector((d.y, -d.x)).normalized() * (thick / 2 - 0.07)
        if inside is not None and n.dot(Vector((mid[0] - inside[0], mid[1] - inside[1]))) < 0:
            n = -n
        geo.merlons([(a[0] + n.x, a[1] + n.y), (b[0] + n.x, b[1] + n.y)], z0 + h, every=0.55, size=(0.3, 0.2, 0.28), colour=col)
    # a plinth course
    geo.box(mid, (d.length + thick * 0.6, thick + 0.12, 0.25), rot, MASONRY_DARK, z0=z0 - 0.05)


def drum(geo, c, r, h, z0=0.0, roof=True, colour=None, rng=None, flag=None):
    rng = rng or random.Random(2)
    col = colour or rng.choice(MASONRY)
    geo.prism((c[0], c[1]), r, h, 10, col, top=CAP, z0=z0)
    geo.prism((c[0], c[1]), r * 1.08, 0.28, 10, MASONRY_DARK, z0=z0 - 0.05, top=False)
    if roof:
        geo.prism((c[0], c[1]), r * 1.12, 0.12, 10, MASONRY_DARK, z0=z0 + h, top=False)
        geo.cone((c[0], c[1]), r * 1.18, r * 2.2, 10, SLATE, z0=z0 + h + 0.1)
        if flag:
            geo.flag(c, z0 + h + r * 2.2, 0.8, flag)
    else:
        ring = [(c[0] + (r - 0.07) * math.cos(math.tau * i / 10), c[1] + (r - 0.07) * math.sin(math.tau * i / 10))
                for i in range(10)]
        geo.merlons(ring, z0 + h, every=0.35, colour=col, closed=True)


def bastion(geo, c, r, h, z0=0.0, rng=None):
    """A wall spot: a squat flat-topped drum, room on top for one tower."""
    rng = rng or random.Random(3)
    col = rng.choice(MASONRY)
    geo.prism((c[0], c[1]), r, h, 12, col, top="#8E8A80", z0=z0, r_top=r * 0.94)
    geo.prism((c[0], c[1]), r * 1.06, 0.3, 12, MASONRY_DARK, z0=z0 - 0.05, top=False)
    ring = [(c[0] + (r * 0.94 - 0.07) * math.cos(math.tau * (i + .5) / 12),
             c[1] + (r * 0.94 - 0.07) * math.sin(math.tau * (i + .5) / 12)) for i in range(12)]
    # merlons only on the outer half, so the tower on top stays in view
    geo.merlons(ring, z0 + h, every=0.5, size=(0.18, 0.12, 0.16), colour=col, closed=True)


def gatehouse(geo, c, facing, z0=0.0, scale=1.0, flags=(BLUE, GOLD), broken=False):
    """Twin drum towers and a gate passage. `facing` is the direction (radians)
    the gate faces, outward toward the enemy."""
    s = scale
    fx, fy = math.cos(facing), math.sin(facing)
    sx, sy = -fy, fx  # along the wall
    rot = facing + math.pi / 2
    geo.box((c[0], c[1], z0), (1.7 * s, 1.5 * s, 2.5 * s), rot, MASONRY[1], top=CAP)
    geo.merlons([(c[0] + fx * .68 * s - sx * .8 * s, c[1] + fy * .68 * s - sy * .8 * s),
                 (c[0] + fx * .68 * s + sx * .8 * s, c[1] + fy * .68 * s + sy * .8 * s)], z0 + 2.5 * s, colour=MASONRY[1])
    for side in (-1, 1):
        # the drums stop short of the gate's face, so the gate shows from either camera at 45 degrees
        tc = (c[0] + sx * side * 1.05 * s + fx * .09 * s, c[1] + sy * side * 1.05 * s + fy * .09 * s)
        drum(geo, tc, 0.62 * s, 3.1 * s, z0, roof=True, flag=flags[0] if side < 0 else flags[1])
    # the passage: a dark mouth, the gate leaves set in it, an arch over it
    front = (c[0] + fx * .76 * s, c[1] + fy * .76 * s)
    w, hh = 0.95 * s, 1.35 * s
    def at(u, v, out=0.0):
        return (front[0] + sx * u + fx * out, front[1] + sy * u + fy * out, z0 + v)
    geo.face([at(-w / 2 - .08, 0, .01), at(w / 2 + .08, 0, .01), at(w / 2 + .08, hh + .1, .01), at(0, hh + .45 * s, .01),
              at(-w / 2 - .08, hh + .1, .01)], MASONRY_DARK)
    geo.face([at(-w / 2, 0, .02), at(w / 2, 0, .02), at(w / 2, hh, .02), at(0, hh + .32 * s, .02), at(-w / 2, hh, .02)],
             VOID)
    if not broken:
        geo.face([at(-w / 2 + .04, 0, .03), at(w / 2 - .04, 0, .03), at(w / 2 - .04, hh - .05, .03),
                  at(0, hh + .24 * s, .03), at(-w / 2 + .04, hh - .05, .03)], GATE_WOOD)
        for v in (.3, .8):
            geo.face([at(-w / 2 + .04, v * s, .04), at(w / 2 - .04, v * s, .04), at(w / 2 - .04, v * s + .07, .04),
                      at(-w / 2 + .04, v * s + .07, .04)], IRON)
        geo.face([at(-.02, 0, .04), at(.02, 0, .04), at(.02, hh + .2 * s, .04), at(-.02, hh + .2 * s, .04)], IRON)
    # a banner over the arch
    geo.face([at(-.28, hh + .55 * s, .02), at(.28, hh + .55 * s, .02), at(.28, hh + 1.15 * s, .02), at(-.28, hh + 1.15 * s, .02)],
             BLUE)
    geo.face([at(-.1, hh + .75 * s, .03), at(.1, hh + .75 * s, .03), at(.1, hh + .95 * s, .03), at(-.1, hh + .95 * s, .03)],
             GOLD)


def keep_tower(geo, c, z0, w=2.4, h=4.2, rng=None):
    rng = rng or random.Random(4)
    geo.box((c[0], c[1], z0), (w, w, h), 0.08, MASONRY[2], top=CAP)
    for dx in (-1, 1):
        for dy in (-1, 1):
            drum(geo, (c[0] + dx * w / 2, c[1] + dy * w / 2), 0.45, h + 0.9, z0, roof=True,
                 flag=BLUE if dx < 0 and dy > 0 else None)
    geo.box((c[0], c[1], z0 + h), (w * 0.8, w * 0.8, 0.1), 0.08, SLATE[1])
    geo.cone((c[0], c[1]), w * 0.62, 2.2, 4, SLATE, z0=z0 + h, turn=math.pi / 4 + 0.08)
    geo.flag((c[0], c[1]), z0 + h + 2.2, 1.2, GOLD)


# -- scene -----------------------------------------------------------------

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _MATS.clear()


def light_and_world(scene, camera_far=(33.75, 56.9)):
    """The game's day light (src/game/look3d/sky.ts): a low warm sun from the
    south-west casting shadows, a light from behind, the sky's own light, and
    the haze colour behind everything."""
    def sun(name, frm, colour, power, shadow):
        d = Vector((frm[0], -frm[2], frm[1]))  # (east, up, south) -> Blender
        ld = bpy.data.lights.new(name, "SUN")
        ld.energy = power
        ld.color = srgb(colour)[:3]
        ld.angle = math.radians(1.5)
        ld.use_shadow = shadow
        ob = bpy.data.objects.new(name, ld)
        scene.collection.objects.link(ob)
        ob.rotation_euler = d.to_track_quat("Z", "Y").to_euler()
        return ob
    sun("Sun", (-760, 560, 300), SUN, 4.2, True)
    sun("Rim", (220, 420, -900), RIM, 1.1, False)
    world = bpy.data.worlds.new("World")
    scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    bg = nt.nodes["Background"]
    lp = nt.nodes.new("ShaderNodeLightPath")
    sky = nt.nodes.new("ShaderNodeBackground")
    sky.inputs["Color"].default_value = srgb(SKY_ABOVE)
    sky.inputs["Strength"].default_value = 0.75
    haze = nt.nodes.new("ShaderNodeBackground")
    haze.inputs["Color"].default_value = srgb(HAZE)
    haze.inputs["Strength"].default_value = 1.0
    mix = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(lp.outputs["Is Camera Ray"], mix.inputs[0])
    nt.links.new(sky.outputs[0], mix.inputs[1])
    nt.links.new(haze.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], nt.nodes["World Output"].inputs["Surface"])
    nt.nodes.remove(bg)
    world.mist_settings.start = camera_far[0]
    world.mist_settings.depth = camera_far[1] - camera_far[0]
    world.mist_settings.falloff = "LINEAR"


def render_setup(scene, w, h):
    scene.render.engine = "BLENDER_EEVEE_NEXT"
    scene.eevee.taa_render_samples = 32
    scene.eevee.use_shadows = True
    scene.eevee.shadow_ray_count = 1
    scene.eevee.use_gtao = True
    scene.eevee.gtao_distance = 1.2
    scene.render.resolution_x, scene.render.resolution_y = w, h
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "Medium High Contrast"
    scene.view_settings.exposure = 0.0
    scene.view_layers[0].use_pass_mist = True
    # Haze by distance, as the game's fog does.
    scene.use_nodes = True
    nt = scene.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    rl = nt.nodes.new("CompositorNodeRLayers")
    comp = nt.nodes.new("CompositorNodeComposite")
    mix = nt.nodes.new("CompositorNodeMixRGB")
    mix.inputs[2].default_value = srgb(HAZE)
    cap = nt.nodes.new("CompositorNodeMath")
    cap.operation = "MULTIPLY"
    cap.inputs[1].default_value = 0.55
    nt.links.new(rl.outputs["Mist"], cap.inputs[0])
    nt.links.new(cap.outputs[0], mix.inputs[0])
    nt.links.new(rl.outputs["Image"], mix.inputs[1])
    nt.links.new(mix.outputs[0], comp.inputs["Image"])


def camera(scene, name, pos_sim, target_sim, fov, fit, w, h, clip=400):
    """pos/target as the game's CameraSpec: (x, up, y) in sim px."""
    cd = bpy.data.cameras.new(name)
    cd.sensor_fit = fit
    cd.angle = math.radians(fov)
    cd.clip_start, cd.clip_end = 0.5, clip
    ob = bpy.data.objects.new(name, cd)
    scene.collection.objects.link(ob)
    p = B(pos_sim[0], pos_sim[2], pos_sim[1])
    t = B(target_sim[0], target_sim[2], target_sim[1])
    ob.location = p
    ob.rotation_euler = (t - p).to_track_quat("-Z", "Y").to_euler()
    return ob


# The game's two cameras (src/game/look3d/camera.ts). Landscape: 35 degrees up,
# a 36 degree vertical lens over the 844x390 view. Portrait: 60 degrees up from
# past the east edge, looking west; its 26 degree lens spans the 480x960 board
# view, so across the 390 px width it is 13.2 degrees.
LANDSCAPE = dict(pos=(480, 623, 964), target=(480, 0, 74), fov=36, fit="VERTICAL")
PORTRAIT = dict(pos=(1617.5, 2108.8, 240), target=(400, 0, 240), fov=13.17, fit="HORIZONTAL")


class Library:
    """The shipped models, imported once and copied where needed."""

    def __init__(self):
        self.coll = bpy.data.collections.new("lib")
        bpy.context.scene.collection.children.link(self.coll)
        self.coll.hide_render = True
        self.roots = {}
        self.extra_tris = 0

    def load(self, stem):
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=str(ART / f"{stem}.glb"))
        new = [o for o in bpy.data.objects if o not in before]
        for o in new:
            for c in o.users_collection:
                c.objects.unlink(o)
            self.coll.objects.link(o)
            o.location = (0, 0, -200) if o.parent is None else o.location
            if o.parent is None:
                self.roots[o.name] = o

    def place(self, name, loc, rot=0.0, scale=1.0, coll=None, colour_shift=None):
        src = self.roots[name]
        coll = coll or bpy.context.scene.collection
        mapping = {}

        def copy(o, parent):
            n = o.copy()
            if o.data is not None and o.type == "ARMATURE":
                n.data = o.data
            mapping[o] = n
            coll.objects.link(n)
            if parent:
                n.parent = parent
                n.matrix_parent_inverse = o.matrix_parent_inverse.copy()
            if n.name.startswith("L2_") or "L2_" in o.name:
                n.hide_render = True
            for ch in o.children:
                copy(ch, n)
            return n

        root = copy(src, None)
        for o, n in mapping.items():
            for m in n.modifiers:
                if m.type == "ARMATURE" and m.object in mapping:
                    m.object = mapping[m.object]
        root.location = loc
        root.rotation_mode = "XYZ"
        root.rotation_euler = (src.rotation_euler.x, src.rotation_euler.y, src.rotation_euler.z + rot)
        root.scale = (src.scale.x * scale, src.scale.y * scale, src.scale.z * scale)
        return root


def facing(dx, dy):
    """Z rotation that turns a model facing -Y (toward the camera) to face (dx, dy)."""
    return math.atan2(dx, -dy)


def tris_of(objs):
    total = 0
    for o in objs:
        if o.type == "MESH":
            total += sum(len(p.vertices) - 2 for p in o.data.polygons)
    return total
