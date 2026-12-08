"""Concept D at game weight: the same citadel layout, built light enough for the phone,
exported as one .glb, then re-imported and rendered from the game camera.

    # build and export (writes citadel-game-weight.glb and citadel-game-weight.json here)
    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup \
        -P docs/review/finale-citadel/citadel_game.py -- export

    # import the .glb into an empty scene and render it with EEVEE (a rasteriser, closer
    # to three.js than Cycles): one sun, sky fill, no baked light
    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup \
        -P docs/review/finale-citadel/citadel_game.py -- check OUTDIR

What "game weight" means here: 12-sided towers, no corbels, slits or carved detail,
coarse cliffs, two 256 px tiling textures (stone courses, rock) stored as JPEG in the
file, every other surface a flat vertex colour. No Draco: the game's GLTFLoader is set
up without a Draco decoder (src/game/look3d/assets.ts), and adding one is a new dependency.
"""
import json
import math
import os
import random
import sys

import bmesh
import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import citadel_kit as K  # noqa: E402

K.DETAIL = "game"
import citadel_scene as S  # noqa: E402

GLB = os.path.join(HERE, "citadel-game-weight.glb")
REPORT = os.path.join(HERE, "citadel-game-weight.json")
TEXTURED = {"stone": "stone", "stone_dark": "stone", "stone_light": "stone", "cobble": "stone", "rock": "rock"}
TILE_U, TILE_V = 1.6, 1.44      # one stone texture tile in cells: two blocks wide, four courses high


def tex_stone(size=256):
    rnd = np.random.default_rng(3)
    img = np.zeros((size, size), np.float32)
    rows, per = 4, 2
    rh, bw = size // rows, size // per
    for r in range(rows):
        off = (bw // 2) if r % 2 else 0
        for b in range(per + 1):
            x0 = b * bw - off
            tone = rnd.uniform(0.62, 0.9)
            for x in range(max(0, x0), min(size, x0 + bw)):
                img[r * rh:(r + 1) * rh, x] = tone
    img += rnd.normal(0, 0.035, img.shape).astype(np.float32)
    m = 3
    for r in range(rows):
        img[r * rh:r * rh + m, :] = 0.32
        off = (bw // 2) if r % 2 else 0
        for b in range(per + 1):
            x0 = (b * bw - off) % size
            img[r * rh:(r + 1) * rh, x0:x0 + m] = 0.32
    return np.clip(img, 0, 1)


def tex_rock(size=256):
    rnd = np.random.default_rng(5)
    acc = np.zeros((size, size), np.float32)
    amp, total = 1.0, 0.0
    for octave in (4, 8, 16, 32, 64):
        g = rnd.random((octave, octave)).astype(np.float32)
        rep = size // octave
        up = np.kron(g, np.ones((rep, rep), np.float32))
        # box blur so the blocks soften into noise (wraps, so the tile still repeats cleanly)
        k = max(1, rep // 2)
        for _ in range(3):
            up = sum(np.roll(np.roll(up, dy, 0), dx, 1) for dy in range(-k, k + 1, max(1, k // 2))
                     for dx in range(-k, k + 1, max(1, k // 2)))
            up /= len(range(-k, k + 1, max(1, k // 2))) ** 2
        acc += amp * up
        total += amp
        amp *= 0.55
    acc /= total
    acc = (acc - acc.min()) / (acc.max() - acc.min())
    return 0.45 + 0.5 * acc


def make_image(name, gray):
    size = gray.shape[0]
    im = bpy.data.images.new(name, size, size, alpha=False)
    rgba = np.ones((size, size, 4), np.float32)
    rgba[..., 0] = gray * 1.0
    rgba[..., 1] = gray * 0.97
    rgba[..., 2] = gray * 0.92
    im.pixels.foreach_set(rgba.ravel())
    im.file_format = "JPEG"
    im.pack()
    return im


def export_material(name, image=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    p = nt.nodes.get("Principled BSDF")
    p.inputs["Roughness"].default_value = 0.9
    if image is not None:
        t = nt.nodes.new("ShaderNodeTexImage")
        t.image = image
        nt.links.new(t.outputs["Color"], p.inputs["Base Color"])
    return m


def base_of(material):
    n = material.name.split(".")[0]
    if n in K.BASE:
        return n, K.BASE[n], 0.0
    # round-one flat materials are named m_<colour>_<emit>
    parts = n.split("_")
    colour = "_".join(parts[1:-1])
    emit = float(parts[-1])
    return colour, K.C.get(colour, colour if len(colour) == 6 else "888888"), emit


def build_and_export():
    K.reset()
    pts, roads = S.build_static("landscape", field=False, trees=False)
    for o in list(bpy.data.objects):
        if o.type != "MESH":
            bpy.data.objects.remove(o, do_unlink=True)
    # trim the 400-cell-wide terrain boxes to the part the camera can see
    meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    for o in meshes:
        o.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    bpy.ops.object.make_single_user(object=True, obdata=True)
    bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    stone_img = make_image("stone_courses", tex_stone())
    rock_img = make_image("rock", tex_rock())
    group_mats = {"stone": export_material("CitadelStone", stone_img), "rock": export_material("CitadelRock", rock_img),
                  "flat": export_material("CitadelFlat")}
    groups = {"stone": [], "rock": [], "flat": []}
    for o in meshes:
        mt = o.material_slots[0].material if o.material_slots else None
        if mt is None:
            continue
        key, hexcol, emit = base_of(mt)
        grp = TEXTURED.get(key, "flat")
        col = K.rgba(hexcol)
        if grp == "stone":
            # the texture carries the courses; the vertex colour carries the tone of each stone
            ref = K.rgba("a99c86")
            col = tuple(min(1.0, c / r * 0.95) for c, r in zip(col[:3], ref[:3])) + (1.0,)
        elif grp == "rock":
            col = (1.0, 0.96, 0.9, 1.0)
        elif emit:
            col = tuple(min(1.0, c * 1.4) for c in col[:3]) + (1.0,)
        me = o.data
        # clamp the far terrain so it ends 60 cells out
        for v in me.vertices:
            v.co.x = max(-60, min(60, v.co.x))
            v.co.y = max(-12, min(80, v.co.y))
        ca = me.color_attributes.new("Col", "BYTE_COLOR", "CORNER")
        for d in ca.data:
            d.color = col
        me.color_attributes.active_color = ca
        if grp in ("stone", "rock"):
            uv = me.uv_layers.new(name="UVMap")
            tu, tv = (TILE_U, TILE_V) if grp == "stone" else (7.0, 7.0)
            for poly in me.polygons:
                nz = abs(poly.normal.z)
                for li in poly.loop_indices:
                    co = me.vertices[me.loops[li].vertex_index].co
                    if nz > 0.7:
                        uv.data[li].uv = (co.x / tu, co.y / tu)
                    else:
                        uv.data[li].uv = ((co.x + co.y) / tu, co.z / tv)
        me.materials.clear()
        me.materials.append(group_mats[grp])
        groups[grp].append(o)
    joined = []
    for grp, objs in groups.items():
        if not objs:
            continue
        bpy.ops.object.select_all(action="DESELECT")
        for o in objs:
            o.select_set(True)
        bpy.context.view_layer.objects.active = objs[0]
        bpy.ops.object.join()
        j = bpy.context.view_layer.objects.active
        j.name = "Citadel" + grp.capitalize()
        bm = bmesh.new()
        bm.from_mesh(j.data)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.001)
        bm.to_mesh(j.data)
        bm.free()
        joined.append(j)
    bake_ao(joined)
    bpy.ops.object.select_all(action="DESELECT")
    for j in joined:
        j.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=GLB, export_format="GLB", use_selection=True, export_yup=True, export_apply=False,
        export_normals=True, export_texcoords=True, export_tangents=False, export_materials="EXPORT",
        export_vertex_color="ACTIVE", export_image_format="JPEG", export_jpeg_quality=78,
        export_cameras=False, export_lights=False, export_animations=False, export_skins=False,
        export_morph=False, export_extras=False, export_draco_mesh_compression_enable=False)
    tris = {}
    for j in joined:
        j.data.calc_loop_triangles()
        tris[j.name] = len(j.data.loop_triangles)
    import gzip
    raw = open(GLB, "rb").read()
    report = {
        "file": os.path.basename(GLB), "bytes": len(raw), "bytes_gzip": len(gzip.compress(raw, 9)), "triangles": tris,
        "triangles_total": sum(tris.values()), "textures": "two 256x256 JPEG (stone courses, rock), quality 78",
        "draco": False, "note": "static citadel only: no figures, trees, field ground or field roads (the game draws those "
                "or already has models for them)",
    }
    with open(REPORT, "w") as f:
        json.dump(report, f, indent=2)
    print("REPORT", json.dumps(report))


def bake_ao(objs):
    """Bake ambient occlusion into the vertex colours (multiplied into the tint), as a game
    version would, since the phone cannot afford real-time occlusion."""
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"
    prefs.get_devices()
    for d in prefs.devices:
        d.use = d.type == "METAL"
    sc.cycles.device = "GPU"
    sc.cycles.samples = 64
    sc.world = bpy.data.worlds.new("bakeW")
    for o in objs:
        me = o.data
        ao = me.color_attributes.new("AO", "BYTE_COLOR", "CORNER")
        me.color_attributes.active_color = ao
        bpy.ops.object.select_all(action="DESELECT")
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.bake(type="AO", target="VERTEX_COLORS")
        col = me.color_attributes["Col"]
        for a, c in zip(ao.data, col.data):
            f = 0.35 + 0.65 * a.color[0]
            c.color = (c.color[0] * f, c.color[1] * f, c.color[2] * f, 1.0)
        me.color_attributes.remove(ao)
        me.color_attributes.active_color = me.color_attributes["Col"]


def check(outdir):
    for shot in ("landscape", "portrait"):
        K.reset()
        K.DETAIL = "game"
        bpy.ops.import_scene.gltf(filepath=GLB)
        # the game draws the field itself: a flat grass ground and the two roads
        K.prim("cube", (0, -100 + S.MOAT[0], -0.5), (400, 200, 1), "6a8f3e")
        orient = shot
        roads = {}
        for name, ctrl in S.FIELD_ROADS[orient].items():
            r = K.resample(K.catmull(ctrl, 10), 0.25)
            for p in r:
                p.z = 0.0
            K.ribbon(r, 1.4, "9a7a52", lift=0.03)
            roads[name] = r
        S._SPOTS[:] = [(sp[0], sp[1]) for sp in S.field_spots(roads)]
        rnd = random.Random(7)
        avoid = [K.near_path(roads["west"], 1.9), K.near_path(roads["east"], 1.9)]
        for _ in range(120):
            x, y = rnd.uniform(-45, 45), rnd.uniform(-45, S.MOAT[0] - 1)
            if any(f(x, y) for f in avoid) or (abs(x) < 7 and y > -9) or S.SPOT_AVOID(x, y):
                continue
            K.pine(x, y, 0, rnd.uniform(0.8, 1.25), rnd)
        for _ in range(60):
            x = rnd.choice((-1, 1)) * rnd.uniform(15, 40)
            K.pine(x, rnd.uniform(S.W2 + 1.4, S.C3_Y - 0.6), S.T2Z, rnd.uniform(0.8, 1.2), rnd)
            K.pine(x, rnd.uniform(S.W3 + 1.2, S.W3 + 11), S.T3Z, rnd.uniform(0.9, 1.3), rnd)
            K.pine(rnd.uniform(-60, 60), rnd.uniform(S.W3 + 17.5, S.W3 + 21), S.T3Z + 9, 1.1, rnd)
        S.populate(None, roads, "tier1")
        K.physical_sky(16, 62, strength=0.45, sun_power=4.2, sun_color="ffd9a8")
        S.cameras(shot)
        sc = bpy.context.scene
        # EEVEE lights the scene from the sky without shadows, so the sky's own sun disc would
        # fill every shadow. Turn the disc off and let the sun lamp carry the sunlight, as the
        # game's single directional light does.
        for n in sc.world.node_tree.nodes:
            if n.type == "TEX_SKY":
                n.sun_disc = False
            if n.type == "BACKGROUND":
                n.inputs["Strength"].default_value = 0.16
        for o in bpy.data.objects:
            if o.type == "LIGHT" and o.data.type == "SUN":
                o.data.energy = 6.0
        sc.render.engine = "BLENDER_EEVEE_NEXT"
        sc.eevee.taa_render_samples = 32
        sc.eevee.use_shadows = True
        sc.view_settings.view_transform = "AgX"
        sc.view_settings.look = "AgX - Punchy"
        sc.view_settings.exposure = -0.3
        sc.render.filepath = os.path.join(outdir, f"citadel-game-weight-{shot}.png")
        sc.render.image_settings.file_format = "PNG"
        bpy.ops.render.render(write_still=True)
        print("wrote", sc.render.filepath)


if __name__ == "__main__":
    argv = sys.argv[sys.argv.index("--") + 1:]
    if argv[0] == "export":
        build_and_export()
    else:
        check(argv[1])
