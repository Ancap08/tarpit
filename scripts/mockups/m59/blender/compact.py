"""Render a board-registered keep layout (research only).

Usage: Blender -b -P compact.py -- LAYOUT.json OUT.png SAMPLES

The layout is in page px. The camera is orthographic at elevation `elev`
from the screen's bottom; the caller stretches the render vertically by
1/sin(elev), which makes ground positions land 1:1 on the page (an oblique
projection, the same cheat a plan board with 3/4 sprites uses).
- castle: the keep's core (crown, lower ward, portal; optionally the long
  curtain walls), scaled by `scale` about the stair's toe, turned by
  `heading`, its toe placed on page point `foot`.
- drums: wall-walk towers whose drawn deck lands on each page point.
- walls: wall runs whose drawn wall-walk follows the page line.
Nothing in the repo is written.
"""
import json
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector, Matrix

REPO = Path("/Users/protoned/Projects/tarpit-ui/scripts/art")
sys.dont_write_bytecode = True
sys.path.insert(0, str(REPO))
import keep_castle as kc  # noqa: E402
import render  # noqa: E402

args = sys.argv[sys.argv.index("--") + 1:]
L = json.load(open(args[0]))
OUTPNG = Path(args[1])
SAMPLES = int(args[2])
W, H = L["page"]
K = L["K"]
E = math.radians(L["elev"])
COT = 1 / math.tan(E)
WALL_H = L.get("wall_h", 1.9)
TOE = (0, -4.88, -.479 * 2.12)

kc.wall_rise = lambda x: 0.0
scene = render.studio("painted", True, "CYCLES")
scene.cycles.samples = SAMPLES
scene.cycles.use_denoising = True
for obj in list(bpy.data.objects):
    if obj.type == "LIGHT":
        bpy.data.objects.remove(obj, do_unlink=True)
kc.stone_palette()


def ground(px, py, lift=0.0):
    """Model ground point whose point `lift` units up is drawn at page (px, py)."""
    return (px - W / 2) / K, (H / 2 - py) / K - lift * COT


c = L.get("castle")
if c:
    keep_curtain = c.get("curtain", False)
    real_wall, real_scarp = kc.ashlar_wall, kc.escarpment
    if not keep_curtain:
        kc.ashlar_wall = lambda *a, **k: None
        kc.escarpment = lambda *a, **k: None
    for name, fn in (("crown", kc.crown), ("gate", kc.gate)):
        kc.layer = name
        fn()
        if name == "crown":
            kc.lower_ward()
    kc.ashlar_wall, kc.escarpment = real_wall, real_scarp
for i, (px, py) in enumerate(L.get("drums", [])):
    kc.layer = f"drum{i}"
    x, y = ground(px, py, WALL_H + .35)
    kc.watch_gallery(x, y, WALL_H + .35 - 1.12, .66, 1 if px > W / 2 else -1)
for i, (a, b) in enumerate(L.get("walls", [])):
    kc.layer = f"wall{i}"
    x1, y1 = ground(*a, WALL_H)
    x2, y2 = ground(*b, WALL_H)
    kc.ashlar_wall(x1, y1, x2, y2, WALL_H)
kc.assemble()
bpy.context.view_layer.update()

for part, objs in kc.plates.items():
    for o in objs:
        if part.startswith("drum"):
            o.location.z += 1.12
        elif part.startswith("wall"):
            o.location.z += .37
        elif c:
            s = c["scale"]
            fx, fy = ground(*c["foot"])
            rot = Matrix.Rotation(math.radians(c.get("heading", 0)), 4, 'Z')
            # about the toe: move toe to origin, scale, turn, then onto the page point
            T = (Matrix.Translation((fx, fy, 0)) @ rot @ Matrix.Scale(s, 4) @
                 Matrix.Translation(Vector(TOE) * -1))
            o.matrix_world = T @ o.matrix_world

bpy.ops.mesh.primitive_plane_add(size=600, location=(0, 0, 0))
bpy.context.active_object.is_shadow_catcher = True
scene.render.film_transparent = True
scene.world.node_tree.nodes["Background"].inputs[1].default_value = .30
scene.view_settings.look = "AgX - Medium High Contrast"
scene.view_settings.exposure = L.get("exposure", -.15)

s6 = 6.0
right, toward, up = Vector((1, 0, 0)), Vector((0, -1, 0)), Vector((0, 0, 1))
def lamp(name, off, size, energy, colour):
    pos = s6 * (off[0] * right + off[1] * toward + off[2] * up)
    render.light(name, tuple(pos), (0, 0, 0), size * s6, energy * s6 * s6, colour)
lamp("Daylight key", (-5, 2, 7), 1.4, 780 * .80, (1, .90, .76))
lamp("Blue bounce", (3, 3, 5), 4, 195 * .9, (.70, .82, 1))
lamp("Varnish rim", (3, -5, 4), 2, 300 * .8, (1, .80, .55))

P = L.get("P", 50.0)
rw, rh = round(W * P / K), round(H * P / K * math.sin(E))
cam = scene.camera
cam.data.type = "ORTHO"
cam.data.clip_end = 600
cam.data.ortho_scale = max(rw, rh) / P
off = Vector((0, -math.cos(E), math.sin(E))) * 150
cam.location = off
cam.rotation_euler = (-off).to_track_quat('-Z', 'Y').to_euler()
scene.render.resolution_x, scene.render.resolution_y = rw, rh
scene.render.resolution_percentage = 100
scene.render.filepath = str(OUTPNG)
bpy.ops.render.render(write_still=True)
print("WROTE", OUTPNG, rw, rh, flush=True)
