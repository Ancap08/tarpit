"""Milestone 60 spike: Meadow scenery kit as one binary glTF.

Run inside Blender 4.5 from the repo root:

  Blender -b --factory-startup -P scripts/art/m60_meadow_kit.py -- [--out FILE]
          [--preview PNG] [--closeups] [--report JSON]

builds every piece with the existing painted-slice builders, joins each into
one vertex-coloured mesh and writes assets/art-3d/meadow-kit.glb.

  Blender -b --factory-startup -P scripts/art/m60_meadow_kit.py -- --check FILE
          --preview PNG [--closeups]

imports an exported file into an empty scene and renders the same preview.
"""

import argparse
import math
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import meadow
import slice_scenery
import town

DEFAULT_OUT = HERE.parents[1] / "assets/art-3d/meadow-kit.glb"
RIDGE_HEIGHT = 2.4          # Cottage roof ridge in Blender units; sets the kit scale.
COLOR = "Color"
MATERIAL = "KitMat"
SPACING = (3.6, 4.4)
COLUMNS = 6

# Flat swatches replaced while a town house is built, so the three houses differ.
SLATE = {"#C16749": "#5F7682", "#DF8456": "#7C929B", "#B4543F": "#526874",
         "#D67650": "#6E8792", "#E39461": "#8FA3A8", "#A74737": "#46596A",
         "#F6D8A5": "#EDE4CF", "#437776": "#9A4638", "#385653": "#6E302A"}
STRAW = {"#C16749": "#B9924A", "#DF8456": "#D6B463", "#B4543F": "#A9853F",
         "#D67650": "#C9A556", "#E39461": "#E0C277", "#A74737": "#8E6E3A",
         "#F6D8A5": "#E9C3A0", "#437776": "#3F6390", "#385653": "#2E4A6E",
         "#8D5739": "#6F4A36"}
remap = {}
swatches = {}


def linear(channel):
    c = channel / 255
    return c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4


def flat(name, swatch):
    """The builders' material callback: one plain material per flat colour."""
    swatch = remap.get(swatch.upper(), swatch).upper()
    if swatch not in swatches:
        m = bpy.data.materials.new(f"flat {swatch}")
        m.diffuse_color = (*[linear(int(swatch[i:i+2], 16)) for i in (1, 3, 5)], 1)
        swatches[swatch] = m
    return swatches[swatch]


# ---------------------------------------------------------------- builders

def scenery(kind, phase=0):
    return lambda: slice_scenery.build(kind, flat, phase)


def grouped(name, fill):
    def build():
        root = meadow.group(name)
        meadow.parent = root
        try:
            fill()
        finally:
            meadow.parent = None
        return root
    return build


def house(size, colors):
    def build():
        remap.update(colors)
        try:
            return town.house(0, 0, size, 0, 0)
        finally:
            remap.clear()
    return build


def cave():
    root = slice_scenery.build("cave", flat, 0)
    # meadow.cave pitches the mouth along (.47, -.16, .87), mostly skyward, for
    # the overhead sprite. Stand the arch against the east face, opening on +X.
    root.rotation_euler.z = 0
    arch = next(c for c in root.children if c.name.startswith("Stone arch"))
    lean = math.radians(28)
    normal = Vector((math.cos(lean), 0, math.sin(lean)))
    arch.rotation_euler = normal.to_track_quat("Z", "Y").to_euler()
    arch.location = (.55, 0, .12)
    return root


def spruce():
    root = slice_scenery.build("spruce", flat)
    # The sprite spruce leans back in +Y for the 65 degree camera. Shear the
    # trunk and the skirts upright, put the trunk base on the pivot and stop the
    # trunk just inside the top skirt, which it otherwise pokes through.
    for part in root.children:
        skirt = part.name.startswith("Flared fir skirt")
        slope = .59 if skirt else .359/1.19 if part.name.startswith("Exposed fir trunk") else 0
        shift = .07 if skirt else 0
        part.matrix_parent_inverse = Matrix(((1, 0, 0, .033), (0, 1, -slope, .166 + shift),
                                             (0, 0, 1 if skirt or not slope else .88, 0),
                                             (0, 0, 0, 1)))
    return root


def fence(length):
    return grouped("Timber fence", lambda: town.timber_fence(-length/2, 0, length, 0))


def rock():
    # No boulder builder exists; this follows meadow.understory and meadow.cave.
    meadow.peb("Weathered flint", (0, .01, .10), (.25, .20, .19), "#929180", .4)
    meadow.peb("Shale shoulder", (.17, -.07, .05), (.15, .12, .11), "#7A8375", 1.2)
    meadow.peb("Shale shoulder", (-.16, .09, .04), (.13, .11, .09), "#708071", 2.5)
    meadow.peb("Shale shoulder", (-.05, -.15, .03), (.11, .08, .07), "#677665", .2)
    for k, (x, y, z) in enumerate(((-.04, .06, .262), (.09, -.01, .245),
                                   (-.11, -.03, .225), (.17, -.07, .145))):
        meadow.peb("Moss on shale", (x, y, z), (.10, .07, .032), "#708549", k * 2.4)


# name, builder, yaw, {part-name prefix: decimate ratio}; "" is the default for
# turned parts larger than .8 units. Smaller turned parts use SMALL below.
# Trees and houses keep the builder's pivot (trunk base, house centre); the
# names in BOX_CENTRED are centred on their bounding box instead.
PIECES = (
    ("Spruce", spruce, 0, {"Flared": 1}),
    ("OakA", scenery("oak", 0), 0, {"Flattened": .62, "Rounded": 1}),
    ("OakB", scenery("oak", 2), 0, {"Flattened": .62, "Rounded": 1}),
    ("Birch", scenery("birch"), 0, {"Upright": .6}),
    ("Bush", scenery("bush"), 0, {"Low": .55}),
    ("BerryBush", scenery("berry-bush"), 0, {"Low": .5, "Muted": .12}),
    ("Cave", cave, 0, {"Shale": .8, "Tunnel": .5, "Moss": .4}),
    # The builders put the door on -Y; a quarter turn puts it on -X.
    ("Cottage", scenery("cottage"), -math.pi/2, {}),
    ("HouseA", house(.90, SLATE), -math.pi/2, {}),
    ("HouseB", house(.76, STRAW), -math.pi/2, {}),
    ("Fence", None, 0, {"Oak gatepost": .6, "Split rail": .6, "Pale": .35}),
    ("Rock", grouped("Mossy boulder", rock), 0, {"Weathered": .42, "Shale": .42, "Moss": .3}),
)
SMALL = ((.16, .2), (.36, .34), (.8, .55))
BOX_CENTRED = ("Bush", "BerryBush", "Cave", "Fence", "Rock")


# ---------------------------------------------------------------- assembly

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    swatches.clear()
    meadow.parent = None
    meadow.material = flat


def measured_ridge():
    root = slice_scenery.build("cottage", flat)
    bpy.context.view_layer.update()
    top = max((part.matrix_world @ Vector(corner)).z
              for part in root.children_recursive if part.name.startswith("Rounded ridge tile")
              for corner in part.bound_box)
    reset()
    return top


def extent(obj):
    size = Vector(obj.bound_box[6]) - Vector(obj.bound_box[0])
    scale = obj.matrix_world.to_scale()
    return max(abs(size[i] * scale[i]) for i in range(3))


def ratio_for(obj, ratios):
    for prefix, ratio in ratios.items():
        if prefix and obj.name.startswith(prefix):
            return ratio
    size = extent(obj)
    for limit, ratio in SMALL:
        if size < limit:
            return ratio
    return ratios.get("", 1)


def prepare(obj, ratios):
    """Lower the builders' resolution in place, before modifiers are applied."""
    if obj.type == "CURVE":
        obj.data.bevel_resolution = 0
        obj.data.resolution_u = 2
        return
    data = obj.data
    bm = bmesh.new()
    bm.from_mesh(data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(data)
    bm.free()
    for face in data.polygons:
        face.use_smooth = True
    bevel = next((m for m in obj.modifiers if m.type == "BEVEL"), None)
    if bevel:
        # Boxes keep one chamfer; with the builder's weighted normals and smooth
        # faces that shares vertices yet still reads as flat sides.
        if len(data.vertices) <= 8:
            if extent(obj) >= .6:
                bevel.segments = 1
            else:
                obj.modifiers.remove(bevel)
            return
        for mod in list(obj.modifiers):
            obj.modifiers.remove(mod)
    ratio = ratio_for(obj, ratios)
    if ratio < 1 and len(data.polygons) > 12:
        mod = obj.modifiers.new("Kit budget", "DECIMATE")
        mod.ratio = ratio


def baked(obj, depsgraph):
    """A copy with modifiers and curves applied and the flat colour per corner."""
    data = bpy.data.meshes.new_from_object(obj.evaluated_get(depsgraph),
                                           preserve_all_data_layers=True,
                                           depsgraph=depsgraph)
    color = tuple(obj.data.materials[0].diffuse_color)
    data.materials.clear()
    for name in [a.name for a in data.color_attributes]:
        data.color_attributes.remove(data.color_attributes[name])
    layer = data.color_attributes.new(COLOR, "FLOAT_COLOR", "CORNER")
    layer.data.foreach_set("color", color * len(data.loops))
    for face in data.polygons:
        face.use_smooth = True
    world = obj.matrix_world.copy()
    low = min((world @ v.co).z for v in data.vertices)
    if low < -.004:
        # Builders bury outcrops and roots; nothing may hang below the ground.
        bm = bmesh.new()
        bm.from_mesh(data)
        inverse = world.inverted()
        normal = (inverse.to_3x3().transposed().inverted() @ Vector((0, 0, 1))).normalized()
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:],
                               plane_co=inverse @ Vector((0, 0, 0)),
                               plane_no=normal, clear_inner=True)
        bm.to_mesh(data)
        bm.free()
    copy = bpy.data.objects.new(obj.name, data)
    bpy.context.collection.objects.link(copy)
    if data.has_custom_normals:
        copy.matrix_world = world    # rotation and uniform scale only
    else:
        data.transform(world)        # may carry the spruce's shear
    return copy


def kit_material():
    m = bpy.data.materials.new(MATERIAL)
    m.use_nodes = True
    m.use_backface_culling = False   # the builders' flags and leaves are single sheets
    nodes, links = m.node_tree.nodes, m.node_tree.links
    shader = nodes["Principled BSDF"]
    shader.inputs["Roughness"].default_value = .9
    shader.inputs["Metallic"].default_value = 0
    paint = nodes.new("ShaderNodeVertexColor")
    paint.layer_name = COLOR
    links.new(paint.outputs["Color"], shader.inputs["Base Color"])
    return m


def piece(name, builder, yaw, ratios, factor, material):
    before = set(bpy.data.objects)
    root = builder()
    pivot = bpy.data.objects.new("pivot", None)
    bpy.context.collection.objects.link(pivot)
    pivot.scale = (factor,) * 3
    pivot.rotation_euler.z = yaw
    root.parent = pivot
    bpy.context.view_layer.update()
    source = [o for o in bpy.data.objects if o not in before]
    parts = sorted((o for o in source if o.type in ("MESH", "CURVE")), key=lambda o: o.name)
    for part in parts:
        prepare(part, ratios)
    bpy.context.view_layer.update()
    depsgraph = bpy.context.evaluated_depsgraph_get()
    copies = [baked(part, depsgraph) for part in parts]
    for obj in source:
        bpy.data.objects.remove(obj, do_unlink=True)
    target = bpy.data.objects.new(name, bpy.data.meshes.new(name))
    bpy.context.collection.objects.link(target)
    target.data.color_attributes.new(COLOR, "FLOAT_COLOR", "CORNER")
    bpy.context.view_layer.update()
    with bpy.context.temp_override(active_object=target, object=target,
                                   selected_objects=[target] + copies,
                                   selected_editable_objects=[target] + copies):
        bpy.ops.object.join()
    data = target.data
    data.materials.clear()
    data.materials.append(material)
    data.color_attributes.active_color = data.color_attributes[COLOR]
    data.color_attributes.render_color_index = data.color_attributes.find(COLOR)
    xs, ys, zs = zip(*(v.co for v in data.vertices))
    centre = name in BOX_CENTRED
    data.transform(Matrix.Translation((-(min(xs) + max(xs)) / 2 if centre else 0,
                                       -(min(ys) + max(ys)) / 2 if centre else 0,
                                       -min(zs))))
    data.update()
    return target


def measure(obj):
    data = obj.data
    xs, ys, zs = zip(*(v.co for v in data.vertices))
    return dict(name=obj.name,
                triangles=sum(len(p.vertices) - 2 for p in data.polygons),
                vertices=len(data.vertices),
                size=[round(max(a) - min(a), 3) for a in (xs, ys, zs)],
                min=[round(min(a), 3) for a in (xs, ys, zs)],
                max=[round(max(a), 3) for a in (xs, ys, zs)])


def build_kit():
    reset()
    factor = RIDGE_HEIGHT / measured_ridge()
    material = kit_material()
    made = []
    for index, (name, builder, yaw, ratios) in enumerate(PIECES):
        if name == "Fence":
            builder = fence(2 / factor)
        obj = piece(name, builder, yaw, ratios, factor, material)
        obj.location = ((index % COLUMNS) * SPACING[0], -(index // COLUMNS) * SPACING[1], 0)
        made.append(obj)
    for block in list(bpy.data.materials):
        if block.name != MATERIAL:
            bpy.data.materials.remove(block)
    for block in list(bpy.data.meshes) + list(bpy.data.curves):
        if not block.users:
            (bpy.data.meshes if isinstance(block, bpy.types.Mesh) else bpy.data.curves).remove(block)
    return factor, made


def export(path, objects):
    path.parent.mkdir(parents=True, exist_ok=True)
    for obj in bpy.context.scene.objects:
        obj.select_set(obj in objects)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.export_scene.gltf(
        filepath=str(path), export_format="GLB", use_selection=True, export_yup=True,
        export_apply=False, export_normals=True, export_texcoords=False,
        export_tangents=False, export_materials="EXPORT",
        export_vertex_color="MATERIAL", export_all_vertex_colors=False,
        export_attributes=False, export_cameras=False, export_lights=False,
        export_animations=False, export_skins=False, export_morph=False,
        export_extras=False, export_draco_mesh_compression_enable=False)


# ---------------------------------------------------------------- preview

def preview(path, closeups, azimuth=-22):
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE_NEXT"
    scene.eevee.taa_render_samples = 16
    scene.view_settings.view_transform = "Standard"
    world = bpy.data.worlds.new("Sky")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (.70, .80, .90, 1)
    world.node_tree.nodes["Background"].inputs[1].default_value = .55
    scene.world = world
    rows = math.ceil(len(PIECES) / COLUMNS)
    centre = Vector(((COLUMNS - 1) * SPACING[0] / 2, -(rows - 1) * SPACING[1] / 2, 0))

    turf = bpy.data.materials.new("Preview turf")
    turf.diffuse_color = (*[linear(c) for c in (0x79, 0x98, 0x4D)], 1)
    turf.use_nodes = True
    turf.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = turf.diffuse_color
    turf.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = .95
    bpy.ops.mesh.primitive_plane_add(size=80, location=(centre.x, centre.y, 0))
    bpy.context.object.data.materials.append(turf)
    # A red bar marks +X beside every piece's pivot row.
    red = bpy.data.materials.new("Preview +X")
    red.use_nodes = True
    red.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (.8, .05, .04, 1)
    bpy.ops.mesh.primitive_cube_add(size=1, location=(-2.6, 1.6, .03))
    arrow = bpy.context.object
    arrow.scale = (1.6, .12, .06)
    arrow.data.materials.append(red)
    bpy.ops.mesh.primitive_cone_add(radius1=.3, depth=.6, location=(-1.6, 1.6, .03),
                                    rotation=(0, math.pi/2, 0))
    bpy.context.object.data.materials.append(red)

    sun = bpy.data.objects.new("Sun", bpy.data.lights.new("Sun", "SUN"))
    sun.data.energy = 3.4
    sun.data.angle = math.radians(4)
    sun.rotation_euler = (math.radians(42), 0, math.radians(-38))
    bpy.context.collection.objects.link(sun)
    camera = bpy.data.objects.new("Camera", bpy.data.cameras.new("Camera"))
    bpy.context.collection.objects.link(camera)
    scene.camera = camera
    camera.data.type = "ORTHO"
    elevation, azimuth = math.radians(50), math.radians(azimuth)
    away = Vector((math.sin(azimuth) * math.cos(elevation),
                   -math.cos(azimuth) * math.cos(elevation), math.sin(elevation)))

    def shot(target, width, size, file):
        camera.location = Vector(target) + away * 60
        camera.rotation_euler = (-away).to_track_quat("-Z", "Y").to_euler()
        camera.data.ortho_scale = width
        scene.render.resolution_x, scene.render.resolution_y = size
        scene.render.filepath = str(file)
        bpy.ops.render.render(write_still=True)

    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    shot(centre + Vector((0, 0, .6)), 27.5, (1400, 800), path)
    if closeups:
        for index in range(0, len(PIECES), 3):
            x = (index % COLUMNS + 1) * SPACING[0]
            y = -(index // COLUMNS) * SPACING[1]
            shot((x, y, 1.4), 11.4, (1400, 760),
                 path.with_name(f"{path.stem}-close-{index // 3}.png"))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", type=Path, default=DEFAULT_OUT)
    parser.add_argument("--check", type=Path)
    parser.add_argument("--preview", type=Path)
    parser.add_argument("--closeups", action="store_true")
    parser.add_argument("--report", type=Path)
    parser.add_argument("--azimuth", type=float, default=-22,
                        help="preview camera bearing in degrees; 0 looks along +Y")
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])
    if args.check:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.import_scene.gltf(filepath=str(args.check))
        rows = [measure(o) for o in bpy.context.scene.objects if o.type == "MESH"]
    else:
        factor, made = build_kit()
        rows = [measure(o) for o in made]
        export(args.out, made)
        print(f"KIT scale factor {factor:.4f}, wrote {args.out} "
              f"({args.out.stat().st_size} bytes)")
    for row in rows:
        print("KIT", row["name"], row["triangles"], "tris", row["vertices"], "verts",
              "size", row["size"], "min", row["min"], "max", row["max"])
    print("KIT total", sum(row["triangles"] for row in rows), "tris")
    if args.report:
        import json
        args.report.write_text(json.dumps(rows, indent=1) + "\n")
    if args.preview:
        preview(args.preview, args.closeups, args.azimuth)


if __name__ == "__main__":
    main()
