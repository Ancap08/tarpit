"""Shared blockout kit for the castle-finale concept renders (docs/review/finale-options).

Not game art. Simple primitives in flat colours, so three ideas for the
castle finale can be judged by eye before anything is built. Imported by
option_a.py, option_b.py and option_c.py, which are run headless:

    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup \
        -P docs/review/finale-options/option_a.py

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
    "smoke": "5a5560", "seal": "c22a2a", "bolt": "e8f0ff", "rain": "a9c4e8",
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
        prim("sphere", (0.12, -0.12, 0.7), 0.08, "fire2", emit=emit or 6, parent=g, shadow=False)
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
