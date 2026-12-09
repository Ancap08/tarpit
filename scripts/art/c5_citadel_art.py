"""Citadel step C5: tier one's art (level 31) as two binary glTF files for the
3D look, from the approved picture round five (option A, the four houses
inside the wall).

Run inside Blender 4.5 from the repo root:

  Blender -b --factory-startup -P scripts/art/c5_citadel_art.py -- [--out DIR] [--report JSON]

writes, into DIR (default assets/art-3d):

  citadel-kit.glb  the shared pieces, each once at the origin, one material,
                   flat colours per corner (scripts/art/m60_meadow_kit.py's
                   export): the citadel kit (walls, drums, bastions, wall-foot
                   platform, gatehouse, stair, brazier, camp pieces), the
                   Mountain Pass pieces the citadel uses (copied out of
                   assets/art-3d/pass-kit.glb, nothing else of it) and the two
                   backdrop peak kinds. Mesh names say which: kit/..., pass/...,
                   peak/....
  citadel-t1.glb   tier one's own pieces (terraces, plateau and cliff, near
                   lip, gorge floor, bridge, crag and knoll rock, and the
                   rough blocks of tiers two to five behind) as meshes named
                   own/..., and every placed copy of a shared piece as an
                   empty node carrying {"piece": name} (glTF extras). The
                   faces that take the painted ground are a second material,
                   "CitadelGround"; the game paints it (citadel/paint.ts).

The scene is round five's (scripts/art/citadel/citadel_scene.py, copied from
docs/review/citadel-stills/round-5/citadel_r5.py on branch citadel-stills,
commit 18a15bd) built with OPTS["game"]: no yard paving or yard ribbon (the
game paints the yard road), no paving in the gate passage, no gate leaf (the
game draws its gate), the backdrop in two peak kinds and no Cottage (only the
Pass pieces tier one uses are copied). No figures, road ribbons, cell marks,
tufts, water, glow or lights are exported: the game draws those itself.

Units: one Blender unit is one cell (32 sim px); the game scales the layout
by 32. A sim point (x, y) at height h is Blender (x/32, -y/32, h/32), which
the glTF export (+Y up) writes as (x/32, h/32, y/32).
"""

import json
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE / "citadel"))
import citadel_scene as S  # noqa: E402
import glb_pack  # noqa: E402

REPO = HERE.parents[1]
COLOR = "Col"
GROUND = "CitadelGround"
# Materials whose faces take the painted ground in the game.
GROUND_SOURCES = ("groundpaint", "snowturf")
# Round five's backdrop, two kinds (round four's plan).
PEAKS = ("PeakSaddle", "PeakHorn")


def kit_material():
    m = bpy.data.materials.new("CitadelKit")
    m.use_nodes = True
    m.use_backface_culling = False   # banners and flags are single sheets
    nodes, links = m.node_tree.nodes, m.node_tree.links
    shader = nodes["Principled BSDF"]
    shader.inputs["Roughness"].default_value = .9
    shader.inputs["Metallic"].default_value = 0
    paint = nodes.new("ShaderNodeVertexColor")
    paint.layer_name = COLOR
    links.new(paint.outputs["Color"], shader.inputs["Base Color"])
    return m


def ground_material():
    m = bpy.data.materials.new(GROUND)
    m.use_nodes = True
    m.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = .95
    return m


def base_colour(m):
    if m and m.use_nodes and "Principled BSDF" in m.node_tree.nodes:
        inp = m.node_tree.nodes["Principled BSDF"].inputs["Base Color"]
        if not inp.is_linked:
            return tuple(inp.default_value)
    return None


def baked(src, name, kit, ground):
    """A copy of mesh `src` with each face's material colour as a corner colour and one material (two where
    some faces take the painted ground). Unknown textured materials are an error, not a silent grey."""
    me = src.copy()
    me.name = name
    cols, is_ground = [], []
    for m in me.materials:
        g = m is not None and any(m.name.startswith(s) for s in GROUND_SOURCES)
        c = (1.0, 1.0, 1.0, 1.0) if g else base_colour(m)
        if c is None:
            raise SystemExit(f"{name}: material {m and m.name} has no flat colour")
        cols.append(c)
        is_ground.append(g)
    n = len(me.polygons)
    mi = np.zeros(n, dtype=np.int32)
    me.polygons.foreach_get("material_index", mi)
    tot = np.zeros(n, dtype=np.int32)
    me.polygons.foreach_get("loop_total", tot)
    cols = np.array(cols or [(0.5, 0.5, 0.5, 1.0)], dtype=np.float32)
    mi = np.minimum(mi, len(cols) - 1)
    for a in [a.name for a in me.color_attributes]:
        me.color_attributes.remove(me.color_attributes[a])
    layer = me.color_attributes.new(COLOR, "FLOAT_COLOR", "CORNER")
    layer.data.foreach_set("color", np.repeat(cols[mi], tot, axis=0).ravel())
    me.color_attributes.active_color = layer
    me.color_attributes.render_color_index = me.color_attributes.find(COLOR)
    flags = np.array(is_ground or [False])[mi]
    me.materials.clear()
    me.materials.append(kit)
    if flags.any():
        me.materials.append(ground)
        me.polygons.foreach_set("material_index", flags.astype(np.int32))
    else:
        me.polygons.foreach_set("material_index", np.zeros(n, dtype=np.int32))
    me.update()
    return me


def recoloured(src, name, kit):
    """A Pass piece as imported from pass-kit.glb: its own corner colours, renamed, on the kit material."""
    me = src.copy()
    me.name = name
    layer = me.color_attributes[0]
    layer.name = COLOR
    me.color_attributes.active_color = layer
    me.color_attributes.render_color_index = 0
    me.materials.clear()
    me.materials.append(kit)
    return me


def export(path, objects, extras):
    path.parent.mkdir(parents=True, exist_ok=True)
    for o in bpy.context.scene.objects:
        o.select_set(False)
    for o in objects:
        o.hide_set(False)
        o.hide_viewport = False
        o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.export_scene.gltf(
        filepath=str(path), export_format="GLB", use_selection=True, export_yup=True,
        export_apply=False, export_normals=True, export_texcoords=False,
        export_tangents=False, export_materials="EXPORT",
        export_vertex_color="MATERIAL", export_all_vertex_colors=False,
        export_attributes=False, export_cameras=False, export_lights=False,
        export_animations=False, export_skins=False, export_morph=False,
        export_extras=extras, export_draco_mesh_compression_enable=False)


def tris(me):
    return sum(len(p.vertices) - 2 for p in me.polygons)


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    out = Path(argv[argv.index("--out") + 1]) if "--out" in argv else REPO / "assets/art-3d"
    report = Path(argv[argv.index("--report") + 1]) if "--report" in argv else None
    S.OPTS.update(game=True, figures=False, look="a")
    scene, objs, sight, _, lib = S.build()
    kit, ground = kit_material(), ground_material()
    target = bpy.data.collections.new("export")
    scene.collection.children.link(target)

    # Every placed copy of a shared piece: an empty at its matrix.
    placed, used = [], {}
    for ob in list(scene.objects):
        if "piece" not in ob or ob.parent is not None or ob.type == "EMPTY":
            continue
        name = ob["piece"]
        lib_piece = name.startswith("lib:")
        piece = name[4:] if lib_piece else name
        kind = ("peak" if piece in PEAKS else "pass") if lib_piece else "kit"
        used[piece] = kind
        e = bpy.data.objects.new(f"place-{piece}", None)
        target.objects.link(e)
        e.matrix_world = ob.matrix_world.copy()
        e["piece"] = piece
        placed.append(e)

    # The shared pieces, once each at the origin.
    pieces, rows = [], []
    for piece, kind in sorted(used.items()):
        if kind == "kit":
            me = baked(S.KIT[piece].data, f"{kind}/{piece}", kit, ground)
        else:
            root = lib.roots[piece]
            if root.type != "MESH" or root.children:
                raise SystemExit(f"{piece}: expected one mesh")
            me = recoloured(root.data, f"{kind}/{piece}", kit)
        o = bpy.data.objects.new(piece, me)
        target.objects.link(o)
        pieces.append(o)
        rows.append(dict(name=me.name, triangles=tris(me), placed=sum(1 for e in placed if e["piece"] == piece)))

    # Tier one's own pieces and the rough tiers behind, where they stand.
    own = []
    for key in ("tier1", "tier2", "tier3", "tier4", "tier5"):
        src = objs[key]
        me = baked(src.data, f"own/{key}", kit, ground)
        o = bpy.data.objects.new(f"own-{key}", me)
        target.objects.link(o)
        o.matrix_world = src.matrix_world.copy()
        own.append(o)
        rows.append(dict(name=me.name, triangles=tris(me), placed=1))
    g = scene.objects["ground"]
    me = baked(g.data, "own/ground", kit, ground)
    o = bpy.data.objects.new("own-ground", me)
    target.objects.link(o)
    own.append(o)
    rows.append(dict(name=me.name, triangles=tris(me), placed=1))

    kit_path, layout_path = out / "citadel-kit.glb", out / "citadel-t1.glb"
    export(kit_path, pieces, extras=False)
    export(layout_path, own + placed, extras=True)
    packed = {p.name: glb_pack.pack(p) for p in (kit_path, layout_path)}
    print("C5PACK", json.dumps(packed))
    result = dict(kit_bytes=kit_path.stat().st_size, layout_bytes=layout_path.stat().st_size,
                  mesh_bytes={**glb_pack.mesh_bytes(kit_path), **glb_pack.mesh_bytes(layout_path)},
                  placed=len(placed), pieces=rows,
                  sight={c: dict(art_seen_from=sight[c]["yard"]["art_seen_from"], grey_seen_from=sight[c]["yard"]["grey_seen_from"],
                           road_hidden=len(sight[c]["road_to_gate"]["art_hidden"]),
                           cells={k: (v["art"], v["of"]) for k, v in sight[c]["cells"].items()})
                   for c in ("upright", "sideways")})
    print("C5ART", json.dumps(result))
    if report:
        report.write_text(json.dumps(result, indent=1) + "\n")


main()
