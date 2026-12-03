"""Render the Old Keep from the board's own camera (research only).

The board is drawn in plan. A 3/4 render at elevation E, stretched vertically
by 1/sin(E) afterwards, is an oblique projection: ground positions land 1:1 on
the plan and heights are drawn upward by cot(E). Light comes from the sprite
studio's direction (upper left, a little toward the viewer). A Cycles shadow
catcher at the stair's toe records the castle's shadow on the ground.

Usage: Blender -b -P boardcam.py -- OUTDIR SAMPLES [elev ...]
Nothing in the repo is written.
"""
import json
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

REPO = Path("/Users/protoned/Projects/tarpit-ui/scripts/art")
sys.dont_write_bytecode = True
sys.path.insert(0, str(REPO))
import keep_castle as kc  # noqa: E402
import render  # noqa: E402
from bpy_extras.object_utils import world_to_camera_view  # noqa: E402

args = sys.argv[sys.argv.index("--") + 1:]
OUT = Path(args[0]); OUT.mkdir(parents=True, exist_ok=True)
SAMPLES = int(args[1])
ELEVS = [int(a) for a in args[2:]] or [48]
GROUND = -.479 * 2.12  # the stair's toe, the road's level

kc.wall_rise = lambda x: 0.0  # the eye-level camera's perspective cheat; off for a plan board

scene = render.studio("painted", True, "CYCLES")
scene.cycles.samples = SAMPLES
scene.cycles.use_denoising = True
for obj in list(bpy.data.objects):
    if obj.type == "LIGHT":
        bpy.data.objects.remove(obj, do_unlink=True)
kc.stone_palette()
for name, fn in (("crown", kc.crown), ("gate", kc.gate)):
    kc.layer = name
    fn()
    if name == "crown":
        kc.lower_ward()
# Phone targets (DPR 2 page px, level 21 portrait): wall-walk sites on the
# drums and the gallery, the board gate's right post.
PHONE = {"site13_7": (390, 462), "gateR": (404, 792)}
P = 50.0  # render px per model unit (portrait: 1800 px over 36 units)
def proj_p(x, y, z, e):
    se, ce = math.sin(math.radians(e)), math.cos(math.radians(e))
    return 900 + x * P, (700 - ((y + 2) * se + (z - 3) * ce) * P) / se  # stretched v
def phone_to_render(px, py, e):
    pl, pr = proj_p(-3.87, -4.03, .94, e), proj_p(3.87, -4.03, .94, e)
    k = (pr[0] - pl[0]) / (486 - 196)
    return pl[0] + (px - 196) * k, pl[1] + (py - 536) * k
GALLERY_AT = {}
for elev in ELEVS:
    se, ce = math.sin(math.radians(elev)), math.cos(math.radians(elev))
    u, vs = phone_to_render(*PHONE["gateR"], elev)
    v = vs * se
    gx = (u - 900) / P
    gy = ((700 - v) / P - (GROUND - 3) * ce) / se - 2
    kc.layer = f"bailey-{elev}"
    kc.ashlar_wall(gx, gy, 4.35, -4.45, 1.9)
    print("BAILEY", elev, round(gx, 2), round(gy, 2), flush=True)
    u, vs = phone_to_render(*PHONE["site13_7"], elev)
    v = vs * se
    gyy = -3.25
    gz = ((700 - v) / P - (gyy + 2) * se) / ce + 3
    GALLERY_AT[elev] = ((u - 900) / P, gyy, gz)
    print("GALLERY", elev, GALLERY_AT[elev], flush=True)
    kc.layer = f"gallery-{elev}"
    kc.watch_gallery(0, 0, 0, .64, 1)
kc.assemble()
for part, objs in kc.plates.items():
    if part.startswith("bailey-"):
        for o in objs:
            o.location.z = GROUND + .37
# Opened portal scale as in the shipped portrait plate.
bpy.ops.mesh.primitive_plane_add(size=400, location=(0, 0, GROUND))
catcher = bpy.context.active_object
catcher.is_shadow_catcher = True
scene.render.film_transparent = True
scene.world.node_tree.nodes["Background"].inputs[1].default_value = .30
scene.view_settings.look = "AgX - Medium High Contrast"

ANCHORS = {
    "foot": (0, -4.88, GROUND), "threshold": (0, -3.70, -.16 * 2.12),
    "platformL": (-3.87, -4.03, .94), "platformR": (3.87, -4.03, .94),
    "walkL": (-4.5, -2, 2.19), "walkR": (4.5, -2, 2.19),
    
}

lights = []


def set_lights(right, toward):
    for obj in lights:
        bpy.data.objects.remove(obj, do_unlink=True)
    lights.clear()
    s = 6.0
    up = Vector((0, 0, 1))
    def place(name, offset, size, energy, color):
        pos = Vector((0, -2, 0)) + s * (offset[0] * right + offset[1] * toward + offset[2] * up)
        render.light(name, tuple(pos), (0, -2, 0), size * s, energy * s * s, color)
        lights.append(bpy.data.objects[name])
    # The sprite studio (render.studio, painted): key left and toward the
    # viewer, blue bounce right, warm rim from behind. Dimmed for dusk.
    place("Daylight key", (-5, 2, 7), 1.4, 780 * .80, (1, .90, .76))
    place("Blue bounce", (3, 3, 5), 4, 195 * .9, (.70, .82, 1))
    place("Varnish rim", (3, -5, 4), 2, 300 * .8, (1, .80, .55))
    for side in (-1, 1):
        render.light("Door torch " + str(side), (side * 1.77, -4.72, 3.97), (side * 1.72, -3.2, 4.29), .83, 60, (1, .29, .034))
        lights.append(bpy.data.objects["Door torch " + str(side)])


result = {}
cam = scene.camera
cam.data.type = "ORTHO"
cam.data.clip_end = 500
for elev in ELEVS:
    for orient, heading in (("portrait", 0), ("landscape", -90)):
        a, h = math.radians(elev), math.radians(heading)
        toward = Vector((math.sin(h), -math.cos(h), 0))  # horizontal, toward camera
        right = toward.cross(Vector((0, 0, 1))) * -1
        set_lights(right, toward)
        target = Vector((0, -2, 3))
        off = (toward * math.cos(a) + Vector((0, 0, math.sin(a)))) * 120
        cam.location = target + off
        cam.rotation_euler = (-off).to_track_quat('-Z', 'Y').to_euler()
        width = 36 if orient == "portrait" else 34
        cam.data.ortho_scale = width
        res = (1800, 1400) if orient == "portrait" else (1500, 1700)
        scene.render.resolution_x, scene.render.resolution_y = res
        scene.view_settings.exposure = -.15
        for part, objs in kc.plates.items():
            for o in objs:
                if part.startswith(("bailey-", "gallery-")):
                    o.hide_render = part.split("-")[1] != str(elev)
        for o in kc.plates.get(f"gallery-{elev}", []):
            o.location = GALLERY_AT[elev]
        bpy.context.view_layer.update()
        path = OUT / f"keep-{orient}-e{elev}.png"
        scene.render.filepath = str(path)
        bpy.ops.render.render(write_still=True)
        pts = {}
        for k, p in ANCHORS.items():
            u = world_to_camera_view(scene, cam, Vector(p))
            pts[k] = [u.x * res[0], (1 - u.y) * res[1]]
        result[f"{orient}-e{elev}"] = {"file": str(path), "size": res, "anchors": pts,
                                         "px_per_unit": res[0] / (width if res[0] >= res[1] else width * res[0] / res[0])}
        print("WROTE", path, flush=True)
(OUT / "anchors.json").write_text(json.dumps(result, indent=1))
