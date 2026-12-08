"""Kit for the tiered-citadel concept (docs/review/finale-citadel).

Started as a copy of docs/review/finale-options/finale_kit.py (round one's
blockout kit: primitives, stylised figures, spots, effects, cameras) and
extended with procedural materials (stone courses, rock, roof tiles, grass,
dirt), Cycles rendering and a physical sky. Concept art only, not game art.

Units: one Blender unit is one board cell (32 sim px). Z is up, +Y is away
from the camera (north, toward the castle), +X is east.
"""
import math
import os
import random

import bpy
import bmesh
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
PORTRAIT = (780, 1688)    # 390x844 at 2x
LANDSCAPE = (1688, 780)   # 844x390 at 2x

# Flat palette (sRGB hex). Bold shapes, bright trim.
C = {
    "grass": "6fa64b", "grass2": "5b9140", "grassdark": "3f6e33", "meadow": "86b85a",
    "road": "d2ad70", "roadedge": "a7834f", "dirt": "9c7448",
    "stone": "c9bfae", "stone2": "a89e8c", "stonedark": "7d7466", "rock": "8f8a80",
    "roofblue": "2f62b0", "roofred": "c0392b", "gold": "f2c23a", "cream": "f3e6c4",
    "wood": "8a5a2b", "wooddark": "5c3a1c", "door": "3b2414", "iron": "2d2d33",
    "pad": "d8c79c", "padring": "ffd21f", "wallring": "6fd3ff",
    "goblin": "6cbf3a", "goblinskin": "8fd65a", "sack": "b08850",
    "wolf": "7d8590", "wolfdark": "4e545c", "shield": "b5402f", "shieldrim": "e0b13c",
    "troll": "6f8f9a", "trolldark": "4f6a73", "boss": "5a7f8c", "cape": "7a2f8f",
    "harpy": "b35fb8", "harpywing": "e08ad6",
    "redcoat": "c23a2e", "bluecoat": "2c5fa8", "greencoat": "3f8a4a", "skin": "f0c9a0",
    "black": "1d1d22", "white": "f7f4ea", "tea": "7b4a1c", "water": "3f7fb0",
    "leaf": "3e8a3a", "leaf2": "2f6f35", "trunk": "6b4426",
    "fire": "ff7a1a", "fire2": "ffd23a", "torch": "ffb347", "window": "ffd66b",
    "smoke": "5a5560", "flame": "ff5400", "flame2": "ffa020", "seal": "c22a2a", "bolt": "e8f0ff", "rain": "a9c4e8",
}


def lin(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def rgba(hexcode):
    h = C.get(hexcode, hexcode)
    return tuple(lin(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4)) + (1.0,)


_mats = {}
_meshes = {}


def reset():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for coll in (bpy.data.meshes, bpy.data.materials, bpy.data.lights, bpy.data.cameras, bpy.data.curves):
        for d in list(coll):
            coll.remove(d)
    _mats.clear()
    _meshes.clear()


def mat(color, emit=0.0, rough=0.8, alpha=1.0):
    key = (color, emit, rough, alpha)
    if key in _mats:
        return _mats[key]
    if color in NAMED:
        m = NAMED[color](color)
        _mats[key] = m
        return m
    m = bpy.data.materials.new(f"m_{color}_{emit}")
    m.use_nodes = True
    p = m.node_tree.nodes.get("Principled BSDF")
    p.inputs["Base Color"].default_value = rgba(color)
    p.inputs["Roughness"].default_value = rough
    if emit:
        p.inputs["Emission Color"].default_value = rgba(color)
        p.inputs["Emission Strength"].default_value = emit
    if alpha < 1:
        p.inputs["Alpha"].default_value = alpha
        try:
            m.surface_render_method = "BLENDED"
        except AttributeError:
            m.blend_method = "BLEND"
    _mats[key] = m
    return m


def _unit_mesh(kind):
    if kind in _meshes:
        return _meshes[kind]
    me = bpy.data.meshes.new(kind)
    bm = bmesh.new()
    if kind == "cube":
        bmesh.ops.create_cube(bm, size=1.0)
    elif kind == "cyl":
        bmesh.ops.create_cone(bm, cap_ends=True, segments=16, radius1=1, radius2=1, depth=1)
    elif kind == "cyl8":
        bmesh.ops.create_cone(bm, cap_ends=True, segments=8, radius1=1, radius2=1, depth=1)
    elif kind == "cone":
        bmesh.ops.create_cone(bm, cap_ends=True, segments=16, radius1=1, radius2=0, depth=1)
    elif kind == "cone4":
        bmesh.ops.create_cone(bm, cap_ends=True, segments=4, radius1=1, radius2=0, depth=1)
    elif kind == "sphere":
        bmesh.ops.create_uvsphere(bm, u_segments=16, v_segments=10, radius=1)
    elif kind == "ico":
        bmesh.ops.create_icosphere(bm, subdivisions=1, radius=1)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(None)
    _meshes[kind] = me
    return me


def prim(kind, loc, scale, color, rot=(0, 0, 0), parent=None, emit=0.0, alpha=1.0, shadow=True):
    """kind: cube (size 1), cyl / cyl8 (radius 1, height 1), cone, cone4, sphere, ico."""
    o = bpy.data.objects.new(kind, _unit_mesh(kind))
    bpy.context.scene.collection.objects.link(o)
    o.location = loc
    o.scale = scale if hasattr(scale, "__len__") else (scale, scale, scale)
    o.rotation_euler = rot
    o.material_slots[0].link = "OBJECT"
    o.material_slots[0].material = mat(color, emit, alpha=alpha)
    if parent is not None:
        o.parent = parent
    if not shadow:
        o.visible_shadow = False
    return o


FIG = 1.4  # figures drawn 1.4x their cell scale so they read in a blockout


def group(loc, rot_z=0.0, s=1.0, fig=False):
    s = s * FIG if fig else s
    e = bpy.data.objects.new("grp", None)
    bpy.context.scene.collection.objects.link(e)
    e.location = loc
    e.rotation_euler = (0, 0, rot_z)
    e.scale = (s, s, s)
    return e


def mesh_obj(name, verts, faces, color, emit=0.0, smooth=False):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.update()
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    me.materials.append(mat(color, emit))
    return o


# ---------------------------------------------------------------- paths

def catmull(ctrl, per=12):
    """Smooth a list of 2D or 3D control points."""
    pts = [Vector(p if len(p) == 3 else (p[0], p[1], 0)) for p in ctrl]
    out = []
    ext = [pts[0] + (pts[0] - pts[1])] + pts + [pts[-1] + (pts[-1] - pts[-2])]
    for i in range(1, len(ext) - 2):
        p0, p1, p2, p3 = ext[i - 1], ext[i], ext[i + 1], ext[i + 2]
        for j in range(per):
            t = j / per
            t2, t3 = t * t, t * t * t
            out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2
                              + (-p0 + 3 * p1 - 3 * p2 + p3) * t3))
    out.append(pts[-1])
    return out


def resample(pts, step):
    out = [pts[0]]
    acc = 0.0
    for a, b in zip(pts, pts[1:]):
        seg = (b - a).length
        d = step - acc
        while d <= seg:
            out.append(a.lerp(b, d / seg))
            d += step
        acc = (acc + seg) % step
    out.append(pts[-1])
    return out


def along(pts, frac):
    """Point and heading (radians) at a fraction of the path's length."""
    lens = [0.0]
    for a, b in zip(pts, pts[1:]):
        lens.append(lens[-1] + (b - a).length)
    target = frac * lens[-1]
    for i in range(1, len(pts)):
        if lens[i] >= target:
            a, b = pts[i - 1], pts[i]
            t = (target - lens[i - 1]) / max(1e-6, lens[i] - lens[i - 1])
            d = b - a
            return a.lerp(b, t), math.atan2(d.y, d.x)
    d = pts[-1] - pts[-2]
    return pts[-1], math.atan2(d.y, d.x)


def ribbon(pts, width, color, lift=0.03, skirt=0.0, skirt_color="stone2", edge_color=None):
    """A road strip along 3D points; optional skirt (retaining wall) hanging from both edges."""
    verts, faces = [], []
    n = len(pts)
    for i, p in enumerate(pts):
        a = pts[max(0, i - 1)]
        b = pts[min(n - 1, i + 1)]
        t = Vector((b.x - a.x, b.y - a.y, 0)).normalized()
        nrm = Vector((-t.y, t.x, 0))
        verts.append(p + nrm * (width / 2) + Vector((0, 0, lift)))
        verts.append(p - nrm * (width / 2) + Vector((0, 0, lift)))
    for i in range(n - 1):
        faces.append((2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1))
    road = mesh_obj("road", verts, faces, color)
    if edge_color:
        ribbon(pts, width + 0.35, edge_color, lift=lift - 0.01)
    if skirt:
        sv, sf = [], []
        for i, p in enumerate(pts):
            l, r = verts[2 * i], verts[2 * i + 1]
            sv += [l, l - Vector((0, 0, skirt)), r, r - Vector((0, 0, skirt))]
        for i in range(n - 1):
            k, k2 = 4 * i, 4 * (i + 1)
            sf.append((k, k + 1, k2 + 1, k2))
            sf.append((k + 2, k2 + 2, k2 + 3, k + 3))
        mesh_obj("skirt", sv, sf, skirt_color)
    return road


# ---------------------------------------------------------------- scenery

def tree(x, y, z=0.0, s=1.0, dark=False):
    g = group((x, y, z), random.uniform(0, 6), s)
    prim("cyl8", (0, 0, 0.3), (0.12, 0.12, 0.6), "trunk", parent=g)
    col = "leaf2" if dark else "leaf"
    prim("cone", (0, 0, 1.0), (0.6, 0.6, 1.1), col, parent=g)
    prim("cone", (0, 0, 1.55), (0.45, 0.45, 0.9), col, parent=g)
    return g


def rock(x, y, z=0.0, s=1.0, color="rock"):
    return prim("ico", (x, y, z + 0.2 * s), (0.6 * s, 0.5 * s, 0.4 * s), color, rot=(0, 0, random.uniform(0, 3)))


def forest(xr, yr, n, avoid, z_of=lambda x, y: 0.0, dark=False, seed=1):
    rnd = random.Random(seed)
    for _ in range(n):
        x, y = rnd.uniform(*xr), rnd.uniform(*yr)
        if any(f(x, y) for f in avoid):
            continue
        tree(x, y, z_of(x, y), rnd.uniform(0.8, 1.3), dark)


def near_path(pts, dist):
    def f(x, y):
        return any((p.x - x) ** 2 + (p.y - y) ** 2 < dist * dist for p in pts[::2])
    return f


# ---------------------------------------------------------------- castle kit

def wall(p0, p1, z, h, thick, color="stone", merlon=True, walk_color="stone2"):
    a, b = Vector((p0[0], p0[1], 0)), Vector((p1[0], p1[1], 0))
    d = b - a
    L = d.length
    ang = math.atan2(d.y, d.x)
    mid = (a + b) / 2
    prim("cube", (mid.x, mid.y, z + h / 2), (L, thick, h), color, rot=(0, 0, ang))
    prim("cube", (mid.x, mid.y, z + h + 0.01), (L, thick * 0.7, 0.02), walk_color, rot=(0, 0, ang))
    if merlon:
        n = max(2, int(L / 0.7))
        u = d.normalized()
        nrm = Vector((-u.y, u.x, 0))
        for i in range(n):
            c = a + u * ((i + 0.5) * L / n)
            for side in (-1,):  # outer face only (toward -nrm side = camera when walls run east-west)
                q = c + nrm * side * (thick / 2 - 0.12)
                prim("cube", (q.x, q.y, z + h + 0.2), (L / n * 0.55, 0.24, 0.4), color, rot=(0, 0, ang))


def round_tower(x, y, z, r, h, roof="roofblue", color="stone", banner=None, windows=0, win_emit=0.0):
    prim("cyl", (x, y, z + h / 2), (r, r, h), color)
    prim("cyl", (x, y, z + h + 0.15), (r * 1.15, r * 1.15, 0.3), "stone2")
    if roof:
        prim("cone", (x, y, z + h + 0.3 + r * 1.1), (r * 1.25, r * 1.25, r * 2.2), roof)
        prim("sphere", (x, y, z + h + 0.3 + r * 2.25), 0.12 * max(1, r), "gold")
        if banner:
            top = z + h + 0.3 + r * 2.2
            prim("cyl8", (x, y, top + 0.6), (0.04, 0.04, 1.2), "wooddark")
            prim("cube", (x + 0.4, y, top + 0.95), (0.75, 0.04, 0.45), banner)
    else:
        for i in range(8):
            a = i * math.tau / 8
            prim("cube", (x + math.cos(a) * r * 1.05, y + math.sin(a) * r * 1.05, z + h + 0.5),
                 (0.3 * r, 0.3 * r, 0.4), color, rot=(0, 0, a))
    for i in range(windows):
        wz = z + h * (0.35 + 0.4 * (i % 2))
        a = -math.pi / 2 + (i - (windows - 1) / 2) * 0.6
        prim("cube", (x + math.cos(a) * r, y + math.sin(a) * r, wz), (0.22, 0.1, 0.4),
             "window" if win_emit else "door", rot=(0, 0, a + math.pi / 2), emit=win_emit)


def square_tower(x, y, z, w, h, color="stone", roof="roofred", win_emit=0.0):
    prim("cube", (x, y, z + h / 2), (w, w, h), color)
    if roof:
        prim("cone4", (x, y, z + h + w * 0.6), (w * 0.85, w * 0.85, w * 1.2), roof, rot=(0, 0, math.pi / 4))
    else:
        for i in range(4):
            for s in (-1, 1):
                prim("cube", (x + s * w * 0.4, y - w / 2 + (i + 0.5) * w / 4, z + h + 0.2), (0.22, 0.2, 0.4), color)
                prim("cube", (x - w / 2 + (i + 0.5) * w / 4, y + s * w * 0.4, z + h + 0.2), (0.2, 0.22, 0.4), color)
    for i in range(2):
        prim("cube", (x - w * 0.2 + i * w * 0.4, y - w / 2 - 0.01, z + h * 0.7), (0.22, 0.05, 0.45),
             "window" if win_emit else "door", emit=win_emit)


def gatehouse(x, y, z, width=3.2, h=3.2, state="shut", roof="roofblue", win_emit=0.0):
    """Two drum towers and an arch over the road. state: shut, open, broken."""
    for s in (-1, 1):
        round_tower(x + s * width / 2, y, z, 0.95, h + 0.8, roof=roof, banner="roofred", win_emit=win_emit,
                    windows=1)
    prim("cube", (x, y + 0.1, z + h * 0.78), (width, 1.6, h * 0.44), "stone")
    for i in range(5):
        prim("cube", (x - width / 2 + (i + 0.5) * width / 5, y - 0.6, z + h + 0.15), (0.35, 0.3, 0.35), "stone")
    prim("cube", (x, y - 0.75, z + h * 0.55), (1.9, 0.12, 0.12), "gold")  # trim over the arch
    if state == "shut":
        prim("cube", (x, y - 0.7, z + h * 0.28), (1.7, 0.18, h * 0.56), "wood")
        for i in range(4):
            prim("cube", (x - 0.6 + i * 0.4, y - 0.8, z + h * 0.28), (0.08, 0.05, h * 0.56), "iron")
        prim("cube", (x, y - 0.8, z + h * 0.15), (1.7, 0.05, 0.1), "iron")
        prim("cube", (x, y - 0.8, z + h * 0.42), (1.7, 0.05, 0.1), "iron")
    elif state == "open":
        prim("cube", (x, y - 0.7, z + h * 0.28), (1.7, 0.1, h * 0.56), "black")
    elif state == "broken":
        prim("cube", (x, y - 0.6, z + h * 0.28), (1.7, 0.1, h * 0.56), "black")
        rnd = random.Random(7)
        for i in range(7):
            prim("cube", (x + rnd.uniform(-1.2, 1.2), y - 1.2 - rnd.uniform(0, 1.2), z + 0.15 + rnd.uniform(0, 0.3)),
                 (0.25, 1.2, 0.12), "wood", rot=(rnd.uniform(-0.4, 0.4), rnd.uniform(-0.4, 0.4), rnd.uniform(0, 3)))
        prim("cube", (x - 0.55, y - 0.95, z + h * 0.25), (0.75, 0.12, h * 0.5), "wood", rot=(0.35, 0.2, 0.15))


def keep(x, y, z, w, d, h, roof="roofblue", win_emit=0.0, big=1.0):
    prim("cube", (x, y, z + h / 2), (w, d, h), "stone")
    prim("cube", (x, y, z + h * 0.15), (w + 0.05, d + 0.05, h * 0.3), "stone2")
    for sx in (-1, 1):
        for sy in (-1, 1):
            round_tower(x + sx * w / 2, y + sy * d / 2, z, 0.9 * big, h + 1.6 * big, roof=roof,
                        banner="roofred", windows=2, win_emit=win_emit)
    # central spire
    round_tower(x, y + d * 0.1, z + h, 1.2 * big, 3.0 * big, roof=roof, banner="gold", windows=2, win_emit=win_emit)
    rows, cols = 2, max(2, int(w / 1.4))
    for r in range(rows):
        for c in range(cols):
            prim("cube", (x - w / 2 + (c + 0.5) * w / cols, y - d / 2 - 0.02, z + h * (0.45 + 0.28 * r)),
                 (0.3, 0.05, 0.55), "window" if win_emit else "door", emit=win_emit)
    prim("cube", (x, y - d / 2 - 0.03, z + 0.7), (1.0, 0.06, 1.4), "door")
    prim("cube", (x, y - d / 2 - 0.05, z + 1.45), (1.2, 0.06, 0.12), "gold")


# ---------------------------------------------------------------- build spots

def pad(x, y, z=0.0, kind="ground", lit=1.5):
    """ground: round stone pad with a yellow 'build here' ring. wall: square plank deck with a blue ring."""
    if kind == "ground":
        prim("cyl", (x, y, z + 0.06), (0.55, 0.55, 0.12), "pad")
        _ring(x, y, z + 0.13, 0.62, "padring", lit)
    else:
        prim("cube", (x, y, z + 0.06), (1.05, 1.05, 0.12), "wood")
        _ring(x, y, z + 0.13, 0.64, "wallring", lit)


def _ring(x, y, z, r, color, emit):
    bpy.ops.mesh.primitive_torus_add(major_radius=r, minor_radius=0.06, major_segments=24, minor_segments=4,
                                     location=(x, y, z))
    o = bpy.context.active_object
    o.data.materials.append(mat(color, emit))
    o.visible_shadow = False
    return o


# ---------------------------------------------------------------- figures
# Sizes in cells: a Goblin stands about 0.55, a defender about 0.8.

def goblin(x, y, z=0.0, face=math.pi / 2, s=1.0, torch=False, emit=0.0):
    g = group((x, y, z), face, s, fig=True)
    prim("sphere", (0, 0, 0.22), (0.17, 0.15, 0.2), "goblin", parent=g)
    prim("sphere", (0.02, 0, 0.47), (0.14, 0.14, 0.13), "goblinskin", parent=g)
    for sy in (-1, 1):
        prim("cone", (0.0, sy * 0.15, 0.5), (0.05, 0.05, 0.16), "goblinskin", rot=(sy * 1.3, 0, 0), parent=g)
    prim("sphere", (-0.14, 0, 0.3), (0.1, 0.12, 0.12), "sack", parent=g)
    if torch:
        prim("cyl8", (0.12, -0.12, 0.45), (0.025, 0.025, 0.4), "wooddark", parent=g)
        prim("cone", (0.12, -0.12, 0.72), (0.07, 0.07, 0.18), "flame", emit=emit or 1.5, parent=g, shadow=False)
    return g


def wolf(x, y, z=0.0, face=math.pi / 2, s=1.0):
    g = group((x, y, z), face, s, fig=True)
    prim("cube", (0, 0, 0.3), (0.62, 0.24, 0.24), "wolf", parent=g)
    prim("cube", (0.36, 0, 0.42), (0.22, 0.2, 0.2), "wolf", parent=g)
    prim("cube", (0.5, 0, 0.38), (0.14, 0.12, 0.1), "wolfdark", parent=g)
    for sy in (-1, 1):
        prim("cone4", (0.36, sy * 0.07, 0.57), (0.05, 0.05, 0.12), "wolfdark", parent=g)
    for sx in (-0.22, 0.22):
        for sy in (-0.08, 0.08):
            prim("cube", (sx, sy, 0.1), (0.07, 0.07, 0.2), "wolfdark", parent=g)
    prim("cube", (-0.38, 0, 0.38), (0.25, 0.07, 0.07), "wolf", rot=(0, -0.5, 0), parent=g)
    return g


def shieldbearer(x, y, z=0.0, face=math.pi / 2, s=1.0):
    g = group((x, y, z), face, s, fig=True)
    prim("cyl", (0, 0, 0.3), (0.19, 0.19, 0.6), "goblin", parent=g)
    prim("sphere", (0, 0, 0.7), 0.15, "goblinskin", parent=g)
    prim("cone", (0, 0, 0.88), (0.15, 0.15, 0.2), "iron", parent=g)
    prim("cyl", (0.24, 0, 0.4), (0.3, 0.3, 0.06), "shield", rot=(0, math.pi / 2, 0), parent=g)
    prim("sphere", (0.28, 0, 0.4), 0.07, "shieldrim", parent=g)
    return g


def troll(x, y, z=0.0, face=math.pi / 2, s=1.0, color="troll"):
    g = group((x, y, z), face, s, fig=True)
    for sy in (-1, 1):
        prim("cyl8", (0, sy * 0.18, 0.2), (0.12, 0.12, 0.4), "trolldark", parent=g)
    prim("sphere", (0, 0, 0.75), (0.38, 0.42, 0.45), color, parent=g)
    prim("sphere", (0.12, 0, 1.15), (0.2, 0.2, 0.18), color, parent=g)
    prim("cube", (0.28, 0, 1.12), (0.08, 0.1, 0.06), "cream", parent=g)
    for sy in (-1, 1):
        prim("cyl8", (0.05, sy * 0.45, 0.7), (0.1, 0.1, 0.5), color, rot=(0.3 * sy, 0, 0), parent=g)
    prim("cyl8", (0.2, 0.55, 0.8), (0.08, 0.08, 0.9), "wood", rot=(0.0, 0.9, 0), parent=g)
    prim("sphere", (0.55, 0.55, 1.1), 0.16, "wood", parent=g)
    return g


def grumblemaw(x, y, z=0.0, face=math.pi / 2, s=3.0, emit_eyes=0.0):
    g = troll(x, y, z, face, s, color="boss")
    prim("cube", (-0.33, 0, 0.75), (0.06, 0.62, 0.75), "cape", rot=(0, 0.2, 0), parent=g)
    prim("cyl", (0.1, 0, 1.33), (0.16, 0.16, 0.1), "gold", parent=g)
    for i in range(5):
        a = i * math.tau / 5
        prim("cone", (0.1 + math.cos(a) * 0.13, math.sin(a) * 0.13, 1.43), (0.04, 0.04, 0.12), "gold", parent=g)
    for sy in (-1, 1):
        prim("sphere", (0.27, sy * 0.07, 1.2), 0.03, "fire2" if emit_eyes else "black", emit=emit_eyes, parent=g)
    return g


def harpy(x, y, z, face=math.pi / 2, s=1.0, flap=0.5):
    g = group((x, y, z), face, s, fig=True)
    prim("sphere", (0, 0, 0), (0.2, 0.14, 0.16), "harpy", parent=g)
    prim("sphere", (0.18, 0, 0.1), 0.1, "skin", parent=g)
    for sy in (-1, 1):
        prim("cube", (0, sy * 0.38, 0.05), (0.3, 0.6, 0.04), "harpywing", rot=(sy * flap, 0, 0), parent=g)
    return g


def ram(x, y, z=0.0, face=math.pi / 2, s=1.0, pushers=True):
    """The Final Notice: a giant rolled tax notice on wheels, with a red wax seal."""
    g = group((x, y, z), face, s, fig=True)
    prim("cube", (0, 0, 0.3), (2.0, 0.9, 0.15), "wooddark", parent=g)
    for sx in (-0.7, 0.7):
        for sy in (-0.5, 0.5):
            prim("cyl", (sx, sy, 0.25), (0.25, 0.25, 0.1), "wood", rot=(math.pi / 2, 0, 0), parent=g)
    prim("cyl", (0.1, 0, 0.85), (0.45, 0.45, 2.4), "cream", rot=(0, math.pi / 2, 0), parent=g)
    prim("cyl", (1.32, 0, 0.85), (0.47, 0.47, 0.05), "stone2", rot=(0, math.pi / 2, 0), parent=g)
    prim("cyl", (1.36, 0, 0.85), (0.22, 0.22, 0.06), "seal", rot=(0, math.pi / 2, 0), parent=g)
    prim("cube", (0.1, 0, 1.3), (2.4, 0.08, 0.04), "black", parent=g)  # the ribbon of text
    for sy in (-1, 1):
        prim("cyl", (0.5, sy * 0.46, 0.85), (0.24, 0.24, 0.05), "seal", rot=(math.pi / 2, 0, 0), parent=g)
        prim("cube", (-0.3, sy * 0.455, 0.95), (0.8, 0.02, 0.05), "black", parent=g)
        prim("cube", (-0.3, sy * 0.455, 0.78), (0.8, 0.02, 0.05), "black", parent=g)
    if pushers:
        for i, sy in enumerate((-0.75, 0.75, -0.75, 0.75)):
            gg = goblin(0, 0, 0, 0, 1.0)
            gg.parent = g
            gg.location = (-0.9 + (i // 2) * 0.6, sy, 0)
    return g


def archer(x, y, z=0.0, face=math.pi / 2, s=1.0):
    g = group((x, y, z), face, s, fig=True)
    prim("cyl", (0, 0, 0.3), (0.16, 0.16, 0.5), "greencoat", parent=g)
    prim("sphere", (0, 0, 0.66), 0.13, "skin", parent=g)
    prim("cone", (0, 0, 0.8), (0.16, 0.16, 0.18), "greencoat", parent=g)
    prim("cube", (0.22, 0, 0.5), (0.04, 0.05, 0.75), "wood", parent=g)
    return g


def musketeer(x, y, z=0.0, face=math.pi / 2, s=1.0, flash=0.0):
    g = group((x, y, z), face, s, fig=True)
    prim("cyl", (0, 0, 0.3), (0.17, 0.17, 0.55), "bluecoat", parent=g)
    prim("cube", (0, 0, 0.38), (0.3, 0.36, 0.08), "white", parent=g)
    prim("sphere", (0, 0, 0.68), 0.13, "skin", parent=g)
    prim("cyl8", (0, 0, 0.8), (0.22, 0.22, 0.08), "black", parent=g)
    prim("cone4", (0, 0, 0.88), (0.18, 0.18, 0.1), "black", parent=g)
    prim("cyl8", (0.3, 0.08, 0.55), (0.025, 0.025, 0.6), "wooddark", rot=(0, math.pi / 2, 0), parent=g)
    if flash:
        prim("ico", (0.65, 0.08, 0.55), (0.12, 0.08, 0.08), "fire2", emit=flash, parent=g, shadow=False)
        prim("ico", (0.8, 0.08, 0.57), (0.12, 0.12, 0.12), "smoke", parent=g, alpha=0.7)
    return g


def cannon(x, y, z=0.0, face=math.pi / 2, s=1.0, flash=0.0):
    g = group((x, y, z), face, s, fig=True)
    prim("cube", (0, 0, 0.15), (0.6, 0.4, 0.18), "wood", parent=g)
    for sy in (-0.24, 0.24):
        prim("cyl", (-0.05, sy, 0.17), (0.17, 0.17, 0.06), "wooddark", rot=(math.pi / 2, 0, 0), parent=g)
    prim("cyl", (0.15, 0, 0.33), (0.12, 0.12, 0.75), "iron", rot=(0, math.pi / 2 - 0.15, 0), parent=g)
    if flash:
        prim("ico", (0.6, 0, 0.4), (0.2, 0.15, 0.15), "fire2", emit=flash, parent=g, shadow=False)
        prim("ico", (0.85, 0, 0.45), 0.22, "smoke", parent=g, alpha=0.7)
    return g


def tarpot(x, y, z=0.0):
    prim("cyl", (x, y, z + 0.03), (0.42, 0.42, 0.04), "black")
    prim("cyl", (x, y, z + 0.15), (0.16, 0.16, 0.25), "wooddark")


def defender(kind, x, y, z, face=math.pi / 2, wall_spot=False, flash=0.0):
    pad(x, y, z, "wall" if wall_spot else "ground", lit=1.5)
    zz = z + 0.12
    if kind == "archer":
        archer(x, y, zz, face)
    elif kind == "musket":
        musketeer(x, y, zz, face, flash=flash)
    elif kind == "cannon":
        cannon(x, y, zz, face, flash=flash)
    elif kind == "tar":
        tarpot(x, y, zz)


# ---------------------------------------------------------------- effects

def torch(x, y, z, h=0.9, light=0.0, emit=8.0):
    prim("cyl8", (x, y, z + h / 2), (0.04, 0.04, h), "wooddark")
    prim("cone", (x, y, z + h + 0.12), (0.1, 0.1, 0.3), "fire2", emit=emit, shadow=False)
    if light:
        point_light((x, y, z + h + 0.4), "torch", light, 0.2)


def fire(x, y, z, s=1.0, light=0.0):
    rnd = random.Random(int(x * 13 + y * 7))
    for i in range(6):
        a = rnd.uniform(0, math.tau)
        r = rnd.uniform(0, 0.35) * s
        prim("cone", (x + math.cos(a) * r, y + math.sin(a) * r, z + 0.3 * s),
             (0.22 * s, 0.22 * s, rnd.uniform(0.6, 1.2) * s), "fire" if i % 2 else "fire2", emit=10, shadow=False)
    for i in range(4):
        prim("sphere", (x + rnd.uniform(-0.3, 0.3) * s, y + 0.3 * s * i, z + (1.3 + 0.7 * i) * s),
             (0.25 + 0.1 * i) * s, "smoke", alpha=0.45, shadow=False)
    if light:
        point_light((x, y, z + 1.2 * s), "fire", light, 0.5)


def point_light(loc, color, power, radius=0.2):
    ld = bpy.data.lights.new("pl", "POINT")
    ld.energy = power
    ld.color = rgba(color)[:3]
    ld.shadow_soft_size = radius
    ld.use_shadow = power >= 250  # only the big lights cast shadows; keeps EEVEE's shadow pool in budget
    o = bpy.data.objects.new("pl", ld)
    bpy.context.scene.collection.objects.link(o)
    o.location = loc
    return o


def rain(xr, yr, zr, n, seed=3):
    rnd = random.Random(seed)
    for _ in range(n):
        prim("cyl8", (rnd.uniform(*xr), rnd.uniform(*yr), rnd.uniform(*zr)), (0.015, 0.015, 0.7), "rain",
             rot=(0.25, 0.1, 0), emit=1.2, alpha=0.6, shadow=False)


def bolt(pts, emit=30):
    for a, b in zip(pts, pts[1:]):
        a, b = Vector(a), Vector(b)
        d = b - a
        mid = (a + b) / 2
        o = prim("cyl8", mid, (0.08, 0.08, d.length), "bolt", emit=emit, shadow=False)
        o.rotation_mode = "QUATERNION"
        o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d)


# ---------------------------------------------------------------- light, camera, render

SKIES = {
    #        horizon, zenith, world strength, sun colour, sun power, sun elevation, sun azimuth
    "day": ("d3e8f2", "7fb0e0", 0.9, "fff1d6", 3.2, 52, -35),
    "dusk": ("e8c0a0", "8aa0c8", 0.7, "ffd2a0", 3.0, 30, -55),
    "night": ("2b3b5e", "0b1226", 0.35, "9fb6ff", 0.55, 40, 30),
    "storm": ("3a4560", "10151f", 0.4, "b8c6e8", 0.7, 45, 20),
    "sunset": ("ffa860", "3a2a66", 0.4, "ff9a50", 4.0, 12, -70),
    "dawn": ("ffd2a0", "6f98d8", 0.6, "ffcf8a", 3.0, 14, 160),
}


def sky(name):
    horizon, zenith, strength, sun_col, sun_pow, elev, azim = SKIES[name]
    w = bpy.data.worlds.get("W") or bpy.data.worlds.new("W")
    bpy.context.scene.world = w
    w.use_nodes = True
    nt = w.node_tree
    bg = nt.nodes.get("Background")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.0
    ramp.color_ramp.elements[0].color = rgba(horizon)
    ramp.color_ramp.elements[1].position = 0.32
    ramp.color_ramp.elements[1].color = rgba(zenith)
    nt.links.new(tc.outputs["Generated"], sep.inputs[0])
    nt.links.new(sep.outputs["Z"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bg.inputs[0])
    bg.inputs[1].default_value = strength
    ld = bpy.data.lights.new("sun", "SUN")
    ld.energy = sun_pow
    ld.color = rgba(sun_col)[:3]
    ld.angle = math.radians(3)
    o = bpy.data.objects.new("sun", ld)
    bpy.context.scene.collection.objects.link(o)
    # The sun shines along -Z of the object; aim it from (elev, azim) toward the origin.
    direction = Vector((math.sin(math.radians(azim)) * math.cos(math.radians(elev)),
                        -math.cos(math.radians(azim)) * math.cos(math.radians(elev)),
                        math.sin(math.radians(elev))))
    o.rotation_mode = "QUATERNION"
    o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(direction)


def ground(z=0.0, size=200, color="grass"):
    size = max(size, 4000)
    prim("cube", (0, 0, z - 0.5), (size, size, 1), color)
    rnd = random.Random(99)
    hill_col = "grassdark" if color == "grassdark" else "grass2"
    for i in range(36):  # a ring of low far hills, so the horizon is not a hard line
        a = i * math.tau / 36 + rnd.uniform(-0.05, 0.05)
        r = rnd.uniform(170, 230)
        prim("sphere", (r * math.cos(a), r * math.sin(a), -4), (rnd.uniform(30, 50), rnd.uniform(30, 50),
             rnd.uniform(12, 22)), hill_col, shadow=False)


def camera(target, elev, azim, dist, vfov, size):
    """High three-quarter camera: elev degrees above the horizon, azim degrees round from south."""
    t = Vector(target)
    e, a = math.radians(elev), math.radians(azim)
    pos = t + dist * Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
    cd = bpy.data.cameras.new("cam")
    cd.sensor_fit = "VERTICAL"
    cd.angle = math.radians(vfov)
    cd.clip_start = 0.5
    cd.clip_end = 6000
    o = bpy.data.objects.new("cam", cd)
    bpy.context.scene.collection.objects.link(o)
    o.location = pos
    o.rotation_mode = "QUATERNION"
    o.rotation_quaternion = (t - pos).to_track_quat("-Z", "Y")
    bpy.context.scene.camera = o
    sc = bpy.context.scene
    sc.render.resolution_x, sc.render.resolution_y = size
    sc.render.resolution_percentage = 100
    return o


def render(path, glow=False, samples=32):
    sc = bpy.context.scene
    for eng in ("BLENDER_EEVEE_NEXT", "BLENDER_EEVEE"):
        try:
            sc.render.engine = eng
            break
        except TypeError:
            continue
    sc.eevee.taa_render_samples = samples
    try:
        sc.eevee.use_shadows = True
    except AttributeError:
        pass
    sc.view_settings.view_transform = "Standard"
    sc.view_settings.look = "None"
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGB"
    sc.render.film_transparent = False
    sc.use_nodes = glow
    if glow:
        tree = sc.node_tree
        tree.nodes.clear()
        rl = tree.nodes.new("CompositorNodeRLayers")
        gl = tree.nodes.new("CompositorNodeGlare")
        try:
            gl.glare_type = "BLOOM"
        except TypeError:
            gl.glare_type = "FOG_GLOW"
        try:
            gl.threshold = 0.9
            gl.size = 7
        except AttributeError:
            pass
        out = tree.nodes.new("CompositorNodeComposite")
        tree.links.new(rl.outputs["Image"], gl.inputs["Image"])
        tree.links.new(gl.outputs["Image"], out.inputs["Image"])
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print("wrote", path)


def out(name):
    return os.path.join(HERE, name)


def cli_shots(default=("portrait", "landscape", "wow")):
    import sys
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    return argv or list(default)


def auto_pads(pts, fracs, offset=1.35, clear=1.05, start_side=1):
    """Spots beside a road: at each fraction of its length, alternately left and right,
    skipped where they would sit on another part of the road. Returns (x, y, z, heading)."""
    spots = []
    side = start_side
    near = near_path(pts, clear)
    for f in fracs:
        p, h = along(pts, f)
        for s in (side, -side):
            x = p.x + math.cos(h + s * math.pi / 2) * offset
            y = p.y + math.sin(h + s * math.pi / 2) * offset
            if not near(x, y) and all((x - q[0]) ** 2 + (y - q[1]) ** 2 > 1.4 for q in spots):
                spots.append((x, y, p.z, h))
                break
        side = -side
    return spots


def face_to(x, y, tx, ty):
    return math.atan2(ty - y, tx - x)


def camera_at(pos, target, vfov, size):
    """A free camera for the cinematic shots."""
    o = camera(target, 30, 0, 10, vfov, size)
    o.location = pos
    o.rotation_quaternion = (Vector(target) - Vector(pos)).to_track_quat("-Z", "Y")
    return o


def prism(poly, z0, z1, color, emit=0.0):
    """A straight-sided solid from a 2D outline (counter-clockwise), from z0 up to z1."""
    n = len(poly)
    verts = [(x, y, z0) for x, y in poly] + [(x, y, z1) for x, y in poly]
    faces = [tuple(range(n - 1, -1, -1)), tuple(range(n, 2 * n))]
    for i in range(n):
        j = (i + 1) % n
        faces.append((i, j, n + j, n + i))
    return mesh_obj("prism", verts, faces, color, emit)


def merlons_along(poly, z, color, closed=True, step=0.75):
    pts = [Vector((x, y, 0)) for x, y in poly] + ([Vector((*poly[0], 0))] if closed else [])
    for a, b in zip(pts, pts[1:]):
        d = b - a
        n = max(1, int(d.length / step))
        ang = math.atan2(d.y, d.x)
        for i in range(n):
            c = a + d * ((i + 0.5) / n)
            prim("cube", (c.x, c.y, z + 0.2), (d.length / n * 0.55, 0.28, 0.4), color, rot=(0, 0, ang))


# =====================================================================================
# Round two: procedural materials, detailed castle parts, cliffs, Cycles, physical sky.
# =====================================================================================

from mathutils import noise as _noise  # noqa: E402

DETAIL = "high"          # "high" for the concept renders, "game" for the game-weight export
BASE = {                 # base colour of each named material (also the game-weight tint)
    "stone": "a99c86", "stone_dark": "857a69", "stone_light": "c2b59d", "rock": "8a8072",
    "roof_blue": "35598f", "roof_red": "9c3f2c", "grass_r": "6a8f3e", "dirt": "9a7a52",
    "cobble": "8f8676", "tea_r": "3e2812", "wood_r": "6b4526", "iron_r": "2b2b30",
    "cloth_red": "a0262a", "cloth_blue": "254a8c", "cloth_gold": "d4a32e", "foliage": "3f6b2e",
    "foliage2": "557f34", "bark": "4f3720", "void": "0c0a09",
}


def _link(nt, a, b):
    nt.links.new(a, b)


def _new_mat(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    return m, nt, nt.nodes.get("Principled BSDF")


def _flat_named(name):
    m, nt, p = _new_mat(name)
    p.inputs["Base Color"].default_value = rgba(BASE[name])
    p.inputs["Roughness"].default_value = 0.85
    return m


def _wall_coords(nt, sx=1.0, sz=1.0):
    """(x + y, z) of the world position: horizontal courses on any vertical face."""
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    _link(nt, geo.outputs["Position"], sep.inputs[0])
    add = nt.nodes.new("ShaderNodeMath")
    add.operation = "ADD"
    _link(nt, sep.outputs["X"], add.inputs[0])
    _link(nt, sep.outputs["Y"], add.inputs[1])
    mu = nt.nodes.new("ShaderNodeMath")
    mu.operation = "MULTIPLY"
    mu.inputs[1].default_value = sx
    _link(nt, add.outputs[0], mu.inputs[0])
    mz = nt.nodes.new("ShaderNodeMath")
    mz.operation = "MULTIPLY"
    mz.inputs[1].default_value = sz
    _link(nt, sep.outputs["Z"], mz.inputs[0])
    comb = nt.nodes.new("ShaderNodeCombineXYZ")
    _link(nt, mu.outputs[0], comb.inputs[0])
    _link(nt, mz.outputs[0], comb.inputs[1])
    return comb.outputs[0], geo


def _ramp(nt, fac, stops):
    r = nt.nodes.new("ShaderNodeValToRGB")
    els = r.color_ramp.elements
    els[0].position, els[0].color = stops[0][0], rgba(stops[0][1])
    els[1].position, els[1].color = stops[-1][0], rgba(stops[-1][1])
    for pos, col in stops[1:-1]:
        e = els.new(pos)
        e.color = rgba(col)
    _link(nt, fac, r.inputs["Fac"])
    return r.outputs["Color"]


def _mix(nt, a, b, fac=1.0, mode="MULTIPLY"):
    m = nt.nodes.new("ShaderNodeMix")
    m.data_type = "RGBA"
    m.blend_type = mode
    m.inputs["Factor"].default_value = fac
    _link(nt, a, m.inputs[6])
    _link(nt, b, m.inputs[7])
    return m.outputs[2]


def _noise_tex(nt, vec=None, scale=1.0, detail=4.0, rough=0.55):
    n = nt.nodes.new("ShaderNodeTexNoise")
    n.inputs["Scale"].default_value = scale
    n.inputs["Detail"].default_value = detail
    n.inputs["Roughness"].default_value = rough
    if vec is not None:
        _link(nt, vec, n.inputs["Vector"])
    return n


def _ao(nt, color):
    ao = nt.nodes.new("ShaderNodeAmbientOcclusion")
    ao.inputs["Distance"].default_value = 0.6
    ao.samples = 8
    _link(nt, color, ao.inputs["Color"])
    curve = nt.nodes.new("ShaderNodeMath")
    curve.operation = "POWER"
    curve.inputs[1].default_value = 0.6
    _link(nt, ao.outputs["AO"], curve.inputs[0])
    return _mix(nt, color, _gray(nt, curve.outputs[0]), 1.0)


def _gray(nt, value):
    c = nt.nodes.new("ShaderNodeCombineColor")
    for i in range(3):
        _link(nt, value, c.inputs[i])
    return c.outputs[0]


def _bump(nt, p, height, strength, dist=0.05):
    b = nt.nodes.new("ShaderNodeBump")
    b.inputs["Strength"].default_value = strength
    b.inputs["Distance"].default_value = dist
    _link(nt, height, b.inputs["Height"])
    _link(nt, b.outputs["Normal"], p.inputs["Normal"])
    return b


def _stone(name, c1="b4a790", c2="988b76", mortar="5f574b", row=0.36, width=0.8, scale_dirt=0.5):
    m, nt, p = _new_mat(name)
    vec, geo = _wall_coords(nt)
    # wobble the courses a little so the blocks are not ruler-straight
    wob = _noise_tex(nt, vec, 3.0, 2)
    wv = nt.nodes.new("ShaderNodeVectorMath")
    wv.operation = "MULTIPLY_ADD"
    wv.inputs[1].default_value = (0.04, 0.02, 0)
    wv.inputs[2].default_value = (0, 0, 0)
    _link(nt, wob.outputs["Color"], wv.inputs[0])
    vadd = nt.nodes.new("ShaderNodeVectorMath")
    vadd.operation = "ADD"
    _link(nt, vec, vadd.inputs[0])
    _link(nt, wv.outputs[0], vadd.inputs[1])
    br = nt.nodes.new("ShaderNodeTexBrick")
    br.offset = 0.5
    br.inputs["Color1"].default_value = rgba(c1)
    br.inputs["Color2"].default_value = rgba(c2)
    br.inputs["Mortar"].default_value = rgba(mortar)
    br.inputs["Scale"].default_value = 1.0
    br.inputs["Mortar Size"].default_value = 0.022
    br.inputs["Mortar Smooth"].default_value = 0.3
    br.inputs["Bias"].default_value = 0.0
    br.inputs["Brick Width"].default_value = width
    br.inputs["Row Height"].default_value = row
    _link(nt, vadd.outputs[0], br.inputs["Vector"])
    col = br.outputs["Color"]
    # large-scale weathering: patches of grime and lighter stone, then streaks down the faces
    dirt = _noise_tex(nt, geo.outputs["Position"], scale_dirt, 5)
    col = _mix(nt, col, _ramp(nt, dirt.outputs["Fac"], [(0.3, "6e665c"), (0.55, "ffffff"), (0.75, "f2ead8")]), 0.75)
    streak_vec = nt.nodes.new("ShaderNodeMapping")
    streak_vec.inputs["Scale"].default_value = (4.0, 4.0, 0.25)
    _link(nt, geo.outputs["Position"], streak_vec.inputs["Vector"])
    streak = _noise_tex(nt, streak_vec.outputs[0], 1.2, 3)
    col = _mix(nt, col, _ramp(nt, streak.outputs["Fac"], [(0.42, "ffffff"), (0.62, "8a8070")]), 0.45)
    grain = _noise_tex(nt, geo.outputs["Position"], 14, 6)
    col = _mix(nt, col, _ramp(nt, grain.outputs["Fac"], [(0.3, "cfcfcf"), (0.7, "ffffff")]), 0.6)
    _link(nt, _ao(nt, col), p.inputs["Base Color"])
    p.inputs["Roughness"].default_value = 0.88
    h = nt.nodes.new("ShaderNodeMath")
    h.operation = "ADD"
    _link(nt, br.outputs["Fac"], h.inputs[0])
    gm = nt.nodes.new("ShaderNodeMath")
    gm.operation = "MULTIPLY"
    gm.inputs[1].default_value = 0.25
    _link(nt, grain.outputs["Fac"], gm.inputs[0])
    _link(nt, gm.outputs[0], h.inputs[1])
    inv = nt.nodes.new("ShaderNodeMath")
    inv.operation = "SUBTRACT"
    inv.inputs[0].default_value = 1.0
    _link(nt, h.outputs[0], inv.inputs[1])
    _bump(nt, p, inv.outputs[0], 0.55, 0.03)
    return m


def _rock(name):
    m, nt, p = _new_mat(name)
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    vor = nt.nodes.new("ShaderNodeTexVoronoi")
    vor.inputs["Scale"].default_value = 0.55
    _link(nt, geo.outputs["Position"], vor.inputs["Vector"])
    n = _noise_tex(nt, geo.outputs["Position"], 1.6, 8, 0.6)
    strata_map = nt.nodes.new("ShaderNodeMapping")
    strata_map.inputs["Scale"].default_value = (0.3, 0.3, 3.0)
    _link(nt, geo.outputs["Position"], strata_map.inputs["Vector"])
    strata = _noise_tex(nt, strata_map.outputs[0], 0.8, 4)
    base = _ramp(nt, n.outputs["Fac"], [(0.3, "5f574e"), (0.5, "8b8174"), (0.7, "a59a89")])
    base = _mix(nt, base, _ramp(nt, strata.outputs["Fac"], [(0.35, "8f8578"), (0.65, "ffffff")]), 0.6)
    base = _mix(nt, base, _ramp(nt, vor.outputs["Distance"], [(0.0, "ffffff"), (0.6, "b8b0a4")]), 0.7)
    # moss on up-facing rock
    up = nt.nodes.new("ShaderNodeSeparateXYZ")
    _link(nt, geo.outputs["Normal"], up.inputs[0])
    moss_mask = nt.nodes.new("ShaderNodeMapRange")
    moss_mask.inputs["From Min"].default_value = 0.75
    moss_mask.inputs["From Max"].default_value = 0.97
    _link(nt, up.outputs["Z"], moss_mask.inputs["Value"])
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    _link(nt, moss_mask.outputs[0], mix.inputs["Factor"])
    _link(nt, base, mix.inputs[6])
    mix.inputs[7].default_value = rgba("5a7a34")
    _link(nt, _ao(nt, mix.outputs[2]), p.inputs["Base Color"])
    p.inputs["Roughness"].default_value = 0.95
    hh = nt.nodes.new("ShaderNodeMath")
    hh.operation = "ADD"
    _link(nt, n.outputs["Fac"], hh.inputs[0])
    _link(nt, vor.outputs["Distance"], hh.inputs[1])
    _bump(nt, p, hh.outputs[0], 0.9, 0.25)
    return m


def _tiles(name):
    c = BASE[name]
    dark = "24406b" if name == "roof_blue" else "7a2f20"
    light = "4a72ad" if name == "roof_blue" else "b65438"
    return _stone(name, light, c, dark, row=0.16, width=0.28, scale_dirt=0.9)


def _ground(name, stops, scale=0.12, bump=0.3):
    m, nt, p = _new_mat(name)
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    n = _noise_tex(nt, geo.outputs["Position"], scale, 6)
    fine = _noise_tex(nt, geo.outputs["Position"], 4.0, 4)
    col = _ramp(nt, n.outputs["Fac"], stops)
    col = _mix(nt, col, _ramp(nt, fine.outputs["Fac"], [(0.3, "c8c8c8"), (0.7, "ffffff")]), 0.8)
    _link(nt, _ao(nt, col), p.inputs["Base Color"])
    p.inputs["Roughness"].default_value = 0.95
    _bump(nt, p, fine.outputs["Fac"], bump, 0.05)
    return m


def _simple(name, rough=0.7, metal=0.0, sheen=0.0):
    m, nt, p = _new_mat(name)
    p.inputs["Base Color"].default_value = rgba(BASE[name])
    p.inputs["Roughness"].default_value = rough
    p.inputs["Metallic"].default_value = metal
    return m


def _wood(name):
    m, nt, p = _new_mat(name)
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (1.0, 1.0, 12.0)
    _link(nt, geo.outputs["Position"], mp.inputs["Vector"])
    n = _noise_tex(nt, mp.outputs[0], 3.0, 6)
    _link(nt, _ramp(nt, n.outputs["Fac"], [(0.3, "4a2f18"), (0.7, "7d5530")]), p.inputs["Base Color"])
    p.inputs["Roughness"].default_value = 0.8
    return m


def _named(name):
    if DETAIL == "game":
        return _flat_named(name)
    if name == "stone":
        return _stone(name)
    if name == "stone_dark":
        return _stone(name, "938672", "7c705f", "4e473d")
    if name == "stone_light":
        return _stone(name, "cdbfa6", "b5a78e", "6d6455", row=0.3, width=0.55)
    if name == "rock":
        return _rock(name)
    if name in ("roof_blue", "roof_red"):
        return _tiles(name)
    if name == "grass_r":
        return _ground(name, [(0.25, "3f5f28"), (0.5, "5a7a35"), (0.7, "6f8a40"), (0.85, "8a8f55")], 0.08)
    if name == "dirt":
        return _ground(name, [(0.3, "7d6140"), (0.6, "a3825a"), (0.8, "b39570")], 0.4, 0.5)
    if name == "cobble":
        return _stone(name, "938a7a", "7e7566", "4c463d", row=0.22, width=0.3)
    if name == "tea_r":
        return _simple(name, 0.06)
    if name == "wood_r":
        return _wood(name)
    if name == "iron_r":
        return _simple(name, 0.45, 0.7)
    if name in ("foliage", "foliage2"):
        return _ground(name, [(0.3, "1f3a1a"), (0.6, "2f5226" if name == "foliage" else "3d6029"),
                              (0.85, "56743a")], 2.5, 0.8)
    if name == "bark":
        return _wood(name)
    if name == "void":
        return _simple(name, 0.9)
    return _simple(name, 0.75)


NAMED = {k: _named for k in BASE}


# ---------------------------------------------------------------- detailed parts

def frustum(loc, r1, r2, h, color, segs=24):
    me = bpy.data.meshes.new("frustum")
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=segs, radius1=r1, radius2=r2, depth=h)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new("frustum", me)
    bpy.context.scene.collection.objects.link(o)
    o.location = (loc[0], loc[1], loc[2] + h / 2)
    me.materials.append(mat(color))
    return o


def obox(cx, cy, cz, along, out, up, ang, color, parent=None):
    """A box by its centre, size along the wall, size outward and height, turned by ang."""
    return prim("cube", (cx, cy, cz), (along, out, up), color, rot=(0, 0, ang), parent=parent)


def slit(x, y, z, ang, h=0.55, cross=True):
    if not hi():
        return
    obox(x, y, z, 0.07, 0.08, h, ang, "void")
    if cross and DETAIL == "high":
        obox(x, y, z + h * 0.1, 0.24, 0.08, 0.07, ang, "void")


def hi():
    return DETAIL == "high"


def wall_d(p0, p1, z0, h, thick=1.4, buttress=3.4, slits=True, machi=True, banners=(), stone="stone",
           both_merlons=False):
    """A monumental curtain wall from p0 to p1. Its outer face is to the right of p0->p1."""
    a, b = Vector((p0[0], p0[1], 0)), Vector((p1[0], p1[1], 0))
    d = b - a
    L = d.length
    u = d.normalized()
    n = Vector((u.y, -u.x, 0))            # outward
    ang = math.atan2(d.y, d.x)
    mid = (a + b) / 2
    obox(mid.x, mid.y, z0 + h / 2, L, thick, h, ang, stone)
    # battered plinth
    bat = mid + n * 0.18
    obox(bat.x, bat.y, z0 + 0.5, L, thick + 0.36, 1.0, ang, "stone_dark")
    if hi():
        c = mid + n * (thick / 2 + 0.15)
        o = obox(c.x, c.y, z0 + 1.0, L, 0.4, 0.4, ang, "stone_dark")
        o.rotation_euler = (math.pi / 4 if n.y < 0 or n.x > 0 else -math.pi / 4, 0, ang)
        o.rotation_mode = "XYZ"
        # string course
        s = mid + n * (thick / 2 + 0.04)
        obox(s.x, s.y, z0 + h * 0.6, L, 0.14, 0.12, ang, "stone_light")
    # wall-walk
    obox(mid.x, mid.y, z0 + h + 0.02, L, thick * 0.9, 0.04, ang, "cobble")
    # machicolation: corbels under an overhanging parapet, merlons on top
    top = z0 + h
    if machi:
        par = mid + n * (thick / 2 - 0.05)
        obox(par.x, par.y, top + 0.3, L, 0.35, 0.6, ang, stone)
        if hi():
            k = int(L / 0.45)
            for i in range(k):
                c = a + u * ((i + 0.5) * L / k) + n * (thick / 2 + 0.05)
                obox(c.x, c.y, top - 0.22, 0.14, 0.32, 0.36, ang, "stone_light")
            obox(par.x, par.y, top - 0.02, L, 0.4, 0.06, ang, "stone_light")
    k = max(2, int(L / 0.75))
    for i in range(k):
        c = a + u * ((i + 0.5) * L / k) + n * (thick / 2 - 0.05)
        obox(c.x, c.y, top + 0.82, L / k * 0.55, 0.35, 0.45, ang, stone)
        if both_merlons:
            ci = a + u * ((i + 0.5) * L / k) - n * (thick / 2 - 0.1)
            obox(ci.x, ci.y, top + 0.3, L / k * 0.55, 0.25, 0.6, ang, stone)
    # buttresses with sloped caps, slits between them
    if buttress:
        nb = max(1, int(L / buttress))
        for i in range(nb + 1):
            f = (i + 0.0) / nb
            if 0.02 < f < 0.98:
                c = a + u * (f * L) + n * (thick / 2 + 0.35)
                obox(c.x, c.y, z0 + h * 0.36, 0.7, 0.7, h * 0.72, ang, stone)
                if hi():
                    cc = c + n * (-0.12)
                    o = obox(cc.x, cc.y, z0 + h * 0.72, 0.72, 0.6, 0.6, ang, "stone_dark")
                    o.rotation_euler = (0.785 if n.y < 0 else -0.785, 0, ang)
                    c2 = a + u * (f * L) + n * (thick / 2 + 0.15)
                    obox(c2.x, c2.y, z0 + h * 0.85, 0.5, 0.3, h * 0.3, ang, stone)
            if slits and i < nb:
                c = a + u * ((f + 0.5 / nb) * L) + n * (thick / 2 + 0.01)
                slit(c.x, c.y, z0 + h * 0.45, ang)
    for f, color in banners:
        c = a + u * (f * L) + n * (thick / 2 + 0.06)
        banner(c.x, c.y, top - 0.4, ang, color)


def banner(x, y, ztop, ang, color="cloth_red", length=2.4, width=0.75):
    obox(x, y, ztop - length / 2, width, 0.04, length, ang, color)
    if hi():
        for s in (-1, 1):
            o = (width / 2 - 0.04)
            obox(x + math.cos(ang) * o * s, y + math.sin(ang) * o * s, ztop - length / 2, 0.08, 0.05, length,
                 ang, "cloth_gold")
        obox(x, y, ztop - length + 0.05, width, 0.05, 0.08, ang, "cloth_gold")
        r = prim("cyl", (x - math.sin(ang) * -0.03, y + math.cos(ang) * -0.03, ztop - length * 0.38),
                 (0.22, 0.22, 0.05), "cloth_gold", rot=(math.pi / 2, 0, ang))
        r.rotation_mode = "XYZ"
    obox(x, y, ztop + 0.03, width + 0.2, 0.08, 0.08, ang, "wood_r")


def drum(x, y, z0, r, h, roof="roof_blue", banner_col=None, face=-math.pi / 2, slit_rows=3, machi=True,
         platform=False):
    segs = 24 if hi() else 12
    frustum((x, y, z0), r * 1.22, r, 1.3, "stone_dark", segs)
    frustum((x, y, z0 + 1.3), r, r, h - 1.3, "stone", segs)
    top = z0 + h
    if hi():
        for zz in (z0 + h * 0.45, z0 + h * 0.75):
            frustum((x, y, zz), r + 0.06, r + 0.06, 0.12, "stone_light", segs)
    if machi:
        frustum((x, y, top), r + 0.28, r + 0.28, 0.65, "stone", segs)
        if hi():
            k = int(r * 2 * math.pi / 0.5)
            for i in range(k):
                a = i * math.tau / k
                obox(x + math.cos(a) * (r + 0.12), y + math.sin(a) * (r + 0.12), top - 0.2, 0.14, 0.3, 0.36,
                     a + math.pi / 2, "stone_light")
    if roof:
        frustum((x, y, top + 0.6), r + 0.45, 0.02, r * 2.6, roof, segs)
        prim("sphere", (x, y, top + 0.6 + r * 2.6), 0.12, "cloth_gold")
        if banner_col:
            prim("cyl8", (x, y, top + r * 2.6 + 1.2), (0.035, 0.035, 1.4), "wood_r")
            obox(x + 0.45, y, top + r * 2.6 + 1.6, 0.85, 0.03, 0.5, 0, banner_col)
    else:
        k = int(r * 2 * math.pi / 0.75)
        for i in range(k):
            a = i * math.tau / k
            obox(x + math.cos(a) * (r + 0.15), y + math.sin(a) * (r + 0.15), top + 0.85, 0.42, 0.3, 0.45,
                 a + math.pi / 2, "stone")
        if platform:
            frustum((x, y, top + 0.6), r + 0.05, r + 0.05, 0.03, "cobble", segs)
    for row in range(slit_rows):
        for j in (-1, 0, 1):
            a = face + j * 0.55
            slit(x + math.cos(a) * (r + 0.02), y + math.sin(a) * (r + 0.02), z0 + 1.9 + row * (h - 2.5) / max(1,
                 slit_rows), a + math.pi / 2, 0.45, cross=row == 0)
    return top


def gatehouse_d(x, y, z0, width=5.2, h=6.2, r=1.7, state="shut", roof="roof_blue", portal_w=1.9, portal_h=2.8,
                banners=True, emit=0.0, depth=3.2):
    """A heavy twin-tower gatehouse facing -Y, with a deep arched portal."""
    face_y = y - depth / 2
    obox(x, y, z0 + h / 2, width, depth, h, 0, "stone")
    obox(x, face_y + 0.05, z0 + 0.5, width, 0.5, 1.0, 0, "stone_dark")
    for s in (-1, 1):
        drum(x + s * width / 2, y - 0.4, z0, r, h + 1.6, roof=roof, banner_col="cloth_red", face=-math.pi / 2)
    # deep arched portal: stepped jambs and voussoirs around a dark opening
    for step, (w, d) in enumerate(((portal_w + 0.7, 0.05), (portal_w + 0.35, 0.18))):
        col = "stone_light" if step == 0 else "stone"
        for s in (-1, 1):
            obox(x + s * (w / 2 - 0.12), face_y - d, z0 + portal_h / 2, 0.24, 0.3, portal_h, 0, col)
        if hi():
            k = 11
            for i in range(k):
                a = math.pi * i / (k - 1)
                rr = w / 2 - 0.1
                o = obox(x + math.cos(a) * rr, face_y - d, z0 + portal_h + math.sin(a) * rr, 0.24, 0.3, 0.34,
                         0, col)
                o.rotation_euler = (0, -a + math.pi / 2, 0)
    obox(x, face_y - 0.02, z0 + portal_h / 2, portal_w, 0.08, portal_h, 0, "void")
    arch = prim("cyl", (x, face_y - 0.02, z0 + portal_h), (portal_w / 2, portal_w / 2, 0.08), "void",
                rot=(math.pi / 2, 0, 0))
    if state == "shut":
        obox(x, face_y - 0.08, z0 + portal_h * 0.5, portal_w * 0.92, 0.08, portal_h * 0.98, 0, "wood_r")
        for i in range(7):
            obox(x - portal_w * 0.42 + i * portal_w * 0.14, face_y - 0.14, z0 + portal_h * 0.5, 0.06, 0.05,
                 portal_h, 0, "iron_r")
        for zz in (0.25, 0.55, 0.85):
            obox(x, face_y - 0.14, z0 + portal_h * zz, portal_w * 0.92, 0.05, 0.06, 0, "iron_r")
    elif state == "broken":
        rnd = random.Random(31)
        obox(x - 0.5, face_y - 0.4, z0 + 1.0, 0.9, 0.12, 2.2, 0, "wood_r").rotation_euler = (-0.5, 0.2, 0.1)
        for i in range(5):
            obox(x - 0.8 + i * 0.4, face_y - 0.1, z0 + portal_h - 0.2 - rnd.uniform(0, 0.8), 0.06, 0.05, 1.0, 0,
                 "iron_r").rotation_euler = (rnd.uniform(-0.3, 0.3), rnd.uniform(-0.4, 0.4), 0)
        for i in range(12):
            obox(x + rnd.uniform(-2, 2), face_y - rnd.uniform(0.6, 3.2), z0 + 0.06 + rnd.uniform(0, 0.2), 0.16,
                 rnd.uniform(0.6, 1.4), 0.08, rnd.uniform(0, 3), "wood_r").rotation_euler = (
                rnd.uniform(-0.3, 0.3), rnd.uniform(-0.3, 0.3), rnd.uniform(0, 3))
        point_light((x, face_y + 0.6, z0 + 1.2), "fire", 900, 0.6)
    # machicolation across the front, murder holes, merlons
    top = z0 + h
    obox(x, face_y - 0.25, top + 0.3, width - 1.6, 0.4, 0.6, 0, "stone")
    if hi():
        for i in range(int((width - 1.6) / 0.42)):
            obox(x - (width - 1.6) / 2 + 0.21 + i * 0.42, face_y - 0.15, top - 0.2, 0.14, 0.32, 0.36, 0,
                 "stone_light")
    for i in range(int((width - 1.6) / 0.75)):
        obox(x - (width - 1.6) / 2 + 0.37 + i * 0.75, face_y - 0.3, top + 0.85, 0.42, 0.3, 0.45, 0, "stone")
    for s in (-1, 1):
        slit(x + s * 0.6, face_y - 0.02, z0 + portal_h + 1.4, 0)
    obox(x, face_y - 0.03, z0 + portal_h + 1.0, 1.2, 0.06, 0.7, 0, "stone_light")    # carved panel
    prim("cyl", (x, face_y - 0.07, z0 + portal_h + 1.0), (0.28, 0.28, 0.05), "cloth_gold", rot=(math.pi / 2, 0, 0))
    if banners:
        for s in (-1, 1):
            banner(x + s * (width / 2 - 1.0), face_y - 0.05, top - 0.2, 0, "cloth_blue", 2.6, 0.7)
    if emit:
        for s in (-1, 1):
            torch_bracket(x + s * (portal_w / 2 + 0.55), face_y - 0.25, z0 + portal_h * 0.8, light=60)
    return face_y


def torch_bracket(x, y, z, light=0.0):
    prim("cube", (x, y, z), (0.08, 0.25, 0.08), "iron_r")
    prim("cyl8", (x, y - 0.12, z + 0.15), (0.05, 0.05, 0.3), "wood_r")
    prim("cone", (x, y - 0.12, z + 0.42), (0.1, 0.1, 0.32), "flame2", emit=2.5, shadow=False)
    if light:
        point_light((x, y - 0.4, z + 0.55), "torch", light, 0.15)


def bastion_d(cx, y_wall, z0, h, half=3.2, tip=2.6, stone="stone"):
    poly = [(cx - half, y_wall + 0.3), (cx - half * 0.9, y_wall - tip * 0.55), (cx, y_wall - tip),
            (cx + half * 0.9, y_wall - tip * 0.55), (cx + half, y_wall + 0.3)]
    prism(poly, z0, z0 + h, stone)
    outer = [(x, y) for x, y in poly]
    # battered plinth and parapet with merlons
    grow = [(cx + (x - cx) * 1.08, y_wall + (y - y_wall) * 1.1) for x, y in poly]
    prism(grow, z0, z0 + 1.0, "stone_dark")
    prism([(x, y) for x, y in poly], z0 + h - 0.01, z0 + h + 0.03, "cobble")
    merlons_along(outer[:5], z0 + h, stone, closed=False)
    for (ax, ay), (bx, by) in zip(outer, outer[1:4]):
        mx, my = (ax + bx) / 2, (ay + by) / 2
        a = math.atan2(by - ay, bx - ax)
        slit(mx + math.sin(a) * 0.02, my - math.cos(a) * 0.02, z0 + h * 0.5, a, 0.5)
    return poly


def cliff_face(x0, x1, y_front, z0, z1, lean=0.35, amp=0.6, seed=0, res=0.35):
    """A rock face from z0 to z1 along x, leaning back, displaced by noise, with a flat top."""
    nx = int((x1 - x0) / res) + 1
    nz = max(3, int((z1 - z0) / res) + 1)
    verts, faces = [], []
    off = Vector((seed * 17.3, seed * 5.1, 0))
    for j in range(nz):
        z = z0 + (z1 - z0) * j / (nz - 1)
        for i in range(nx):
            x = x0 + (x1 - x0) * i / (nx - 1)
            q = Vector((x * 0.35, z * 0.35, seed)) + off
            dsp = amp * _noise.fractal(q, 0.6, 2.0, 5) + 0.25 * amp * _noise.noise(q * 3.0)
            edge = 1.0 if 0 < j < nz - 1 else 0.3
            y = y_front + (z - z0) * lean - dsp * edge
            verts.append((x, y, z))
    for j in range(nz - 1):
        for i in range(nx - 1):
            k = j * nx + i
            faces.append((k, k + 1, k + nx + 1, k + nx))
    o = mesh_obj("cliff", verts, faces, "rock")
    if hi():
        for p in o.data.polygons:
            p.use_smooth = True
    return o


def scree(x0, x1, y, z, n, seed=0, size=(0.15, 0.6)):
    rnd = random.Random(seed)
    for _ in range(n):
        s = rnd.uniform(*size)
        prim("ico", (rnd.uniform(x0, x1), y + rnd.uniform(-0.6, 0.8), z + s * 0.3),
             (s * rnd.uniform(0.8, 1.4), s * rnd.uniform(0.8, 1.3), s * rnd.uniform(0.5, 0.9)), "rock",
             rot=(rnd.uniform(0, 3), rnd.uniform(0, 3), rnd.uniform(0, 3)))


def pine(x, y, z=0.0, s=1.0, rnd=None):
    rnd = rnd or random
    s *= 1.45
    g = group((x, y, z), rnd.uniform(0, 6), s)
    prim("cyl8", (0, 0, 0.6), (0.08, 0.08, 1.2), "bark", parent=g)
    tiers = 6 if hi() else 2
    for i in range(tiers):
        t = i / max(1, tiers - 1)
        r = 0.75 - 0.55 * t
        prim("cone4" if hi() and i % 2 else "cone", (rnd.uniform(-0.04, 0.04), rnd.uniform(-0.04, 0.04), 0.55 + t * 1.9),
             (r, r * rnd.uniform(0.85, 1.0), 0.9 - 0.35 * t), "foliage" if i % 2 else "foliage2",
             rot=(0, 0, rnd.uniform(0, 3)), parent=g)
    return g


def broadleaf(x, y, z=0.0, s=1.0, rnd=None):
    rnd = rnd or random
    g = group((x, y, z), 0, s)
    prim("cyl8", (0, 0, 0.6), (0.12, 0.12, 1.2), "bark", parent=g)
    for i in range(4 if hi() else 1):
        prim("ico", (rnd.uniform(-0.4, 0.4), rnd.uniform(-0.4, 0.4), 1.5 + rnd.uniform(0, 0.6)),
             rnd.uniform(0.6, 0.85), "foliage2" if i % 2 else "foliage", parent=g)
    return g


def physical_sky(sun_elev, sun_az, strength=0.35, sun_power=4.0, sun_color="fff0d8", dust=1.0, air=1.0):
    """Nishita sky for the background and fill, plus a sun lamp for crisp shadows.
    sun_az: degrees, 0 = sun in the south (behind the camera), 90 = east, 180 = north."""
    w = bpy.data.worlds.get("W") or bpy.data.worlds.new("W")
    bpy.context.scene.world = w
    w.use_nodes = True
    nt = w.node_tree
    bg = nt.nodes.get("Background")
    sk = nt.nodes.new("ShaderNodeTexSky")
    sk.sky_type = "NISHITA"
    sk.sun_disc = True
    sk.sun_size = math.radians(2.0)
    sk.sun_elevation = math.radians(sun_elev)
    # Nishita: rotation 0 puts the sun toward +Y? measured from +Y clockwise toward +X in practice.
    sk.sun_rotation = math.radians(180 - sun_az)
    sk.dust_density = dust
    sk.air_density = air
    _link(nt, sk.outputs["Color"], bg.inputs["Color"])
    bg.inputs["Strength"].default_value = strength
    ld = bpy.data.lights.new("sun", "SUN")
    ld.energy = sun_power
    ld.color = rgba(sun_color)[:3]
    ld.angle = math.radians(1.5)
    o = bpy.data.objects.new("sun", ld)
    bpy.context.scene.collection.objects.link(o)
    e, a = math.radians(sun_elev), math.radians(sun_az)
    direction = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
    o.rotation_mode = "QUATERNION"
    o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(direction)
    return o


def render_cycles(path, samples=96, exposure=-0.3, look="AgX - Punchy"):
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"
    prefs.get_devices()
    for d in prefs.devices:
        d.use = d.type == "METAL"
    sc.cycles.device = "GPU"
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 6
    sc.cycles.diffuse_bounces = 3
    sc.cycles.glossy_bounces = 2
    sc.cycles.transparent_max_bounces = 8
    sc.view_settings.view_transform = "AgX"
    try:
        sc.view_settings.look = look
    except TypeError:
        pass
    sc.view_settings.exposure = exposure
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGB"
    sc.use_nodes = False
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print("wrote", path)


def house(x, y, z, rnd):
    w, d, h = rnd.uniform(1.8, 2.6), rnd.uniform(1.4, 1.8), rnd.uniform(1.4, 2.0)
    prim("cube", (x, y, z + h / 2), (w, d, h), "stone_light" if rnd.random() < 0.5 else "stone")
    roof = rnd.choice(("roof_red", "roof_red", "roof_blue"))
    r = prim("cone4", (x, y, z + h + 0.55), (w * 0.75, d * 0.8, 1.1), roof, rot=(0, 0, math.pi / 4))
    r.scale = (w * 0.72, d * 0.72, 1.1)
    obox(x - w * 0.2, y - d / 2 - 0.02, z + 0.5, 0.45, 0.05, 0.9, 0, "wood_r")
    for i in range(2):
        obox(x + w * 0.15 + i * 0.45, y - d / 2 - 0.02, z + h * 0.65, 0.25, 0.05, 0.3, 0, "void")
    prim("cube", (x + w * 0.3, y + 0.2, z + h + 0.9), (0.25, 0.25, 0.7), "stone_dark")


def _smoke_mat():
    m = bpy.data.materials.new("smoke_vol")
    m.use_nodes = True
    nt = m.node_tree
    out = nt.nodes.get("Material Output")
    nt.nodes.remove(nt.nodes.get("Principled BSDF"))
    vol = nt.nodes.new("ShaderNodeVolumePrincipled")
    vol.inputs["Color"].default_value = rgba("4a4440")
    geo = nt.nodes.new("ShaderNodeTexCoord")
    n = _noise_tex(nt, geo.outputs["Object"], 2.0, 4)
    rng = nt.nodes.new("ShaderNodeMapRange")
    rng.inputs["From Min"].default_value = 0.45
    rng.inputs["From Max"].default_value = 0.7
    rng.inputs["To Max"].default_value = 1.2
    _link(nt, n.outputs["Fac"], rng.inputs["Value"])
    grad = nt.nodes.new("ShaderNodeTexGradient")
    grad.gradient_type = "SPHERICAL"
    _link(nt, geo.outputs["Object"], grad.inputs["Vector"])
    mul = nt.nodes.new("ShaderNodeMath")
    mul.operation = "MULTIPLY"
    _link(nt, rng.outputs[0], mul.inputs[0])
    _link(nt, grad.outputs["Fac"], mul.inputs[1])
    _link(nt, mul.outputs[0], vol.inputs["Density"])
    _link(nt, vol.outputs[0], out.inputs["Volume"])
    return m


def fire(x, y, z, s=1.0, light=0.0):
    """Flames and a column of volumetric smoke (replaces the round-one version)."""
    rnd = random.Random(int(x * 13 + y * 7))
    for i in range(7):
        a = rnd.uniform(0, math.tau)
        r = rnd.uniform(0, 0.35) * s
        prim("cone", (x + math.cos(a) * r, y + math.sin(a) * r, z + 0.3 * s),
             (0.2 * s, 0.2 * s, rnd.uniform(0.6, 1.2) * s), "flame" if i % 3 else "flame2", emit=1.6 if i % 3 else 1.2,
             shadow=False)
    if hi():
        sm = _mats.get("smoke_vol") or _smoke_mat()
        _mats["smoke_vol"] = sm
        for i in range(4):
            o = prim("sphere", (x + 0.4 * i * s, y + 0.5 * i * s, z + (1.6 + 1.3 * i) * s),
                     ((0.8 + 0.35 * i) * s, (0.8 + 0.35 * i) * s, (1.0 + 0.3 * i) * s), "black", shadow=True)
            o.material_slots[0].material = sm
    if light:
        point_light((x, y, z + 1.0 * s), "fire", light, 0.5)


def flash_fix():
    """Muzzle flashes: small and orange rather than large white shapes."""
    for o in bpy.data.objects:
        if o.material_slots and o.material_slots[0].material and o.material_slots[0].material.name.startswith("m_fire2_20"):
            o.scale = tuple(v * 0.6 for v in o.scale)
