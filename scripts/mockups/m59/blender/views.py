"""Headless study renders of the Old Keep from other cameras (research only).

Builds the castle from the repo's keep_castle.py functions in memory (nothing
in the repo is written) and renders it from several elevations into the
scratch folder given after `--`.
"""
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

args = sys.argv[sys.argv.index("--") + 1:]
OUT = Path(args[0])
MODE = args[1] if len(args) > 1 else "views"
OUT.mkdir(parents=True, exist_ok=True)


def build(include_far=False):
    scene = render.studio("painted", True, "BLENDER_EEVEE_NEXT")
    for obj in list(bpy.data.objects):
        if obj.type == "LIGHT":
            bpy.data.objects.remove(obj, do_unlink=True)
    kc.stone_palette()
    for name, fn in (("far", kc.far), ("crown", kc.crown), ("gate", kc.gate)):
        kc.layer = name
        fn()
        if name == "crown":
            kc.lower_ward()
    kc.layer = "east-watch"
    kc.spire(7.15, 2.36, -.35, .70, 8.81, 2.89, 8, 2, "slate", "deep")
    kc.spire(8.27, 2.87, -.30, .42, 7.26, 2.08, 8, 2, "stone", "verdigris")
    kc.assemble()
    if not include_far:
        for obj in kc.plates.get("far", []):
            obj.hide_render = True
    return scene


def castle_lights():
    L = render.light
    L("Moon through cloud", (-9, -8, 19), (0, 0, 5), 7, 2150, (.47, .67, 1))
    L("Dusk edge", (8, 4, 16), (0, 0, 7), 3.2, 6700, (.51, .83, 1))
    L("Last sun", (-11, 4, 8), (0, 0, 4), 3.8, 5300, (1, .28, .085))
    L("Moon on the curtain", (-6, -12, 8), (0, -2, 1), 7, 870, (.49, .69, 1))
    L("Gate reflected fire", (0, -7, 1.2), (0, -2, 4), 2.9, 270, (1, .29, .055))
    for side in (-1, 1):
        L("Door torch " + str(side), (side * 1.77, -4.72, 3.97), (side * 1.72, -3.2, 4.29), .83, 60, (1, .29, .034))
        for j in range(4):
            xx = 3.5 + j * 3.78
            yy = -3.07 + (xx - 2.07) * (.122 if side < 0 else .254)
            L(f"Fire {side} {j}", (side * xx, yy - .69, 2.76), (side * xx, yy + .45, 1.76), .70, 85, (1, .34, .07))


def board_lights(scale=1.0):
    """The board's own light: the sprite studio's soft key from the upper
    left and front, a blue bounce and a warm rim, scaled to castle size,
    plus the window and torch glows kept small."""
    s = 6.0  # castle is about six times the sprite studio's span
    L = render.light
    L("Daylight key", (-5 * s, -2 * s, 7 * s), (0, 0, 0), 1.4 * s, 780 * s * s * scale, (1, .92, .79))
    L("Blue bounce", (3 * s, -3 * s, 5 * s), (0, 0, 0), 4 * s, 195 * s * s * scale, (.74, .86, 1))
    L("Varnish rim", (3 * s, 5 * s, 4 * s), (0, 0, 0), 2 * s, 300 * s * s * scale, (1, .93, .72))
    for side in (-1, 1):
        L("Door torch " + str(side), (side * 1.77, -4.72, 3.97), (side * 1.72, -3.2, 4.29), .83, 60, (1, .29, .034))


def ortho(scene, elevation, target, width, heading=0):
    cam = scene.camera
    cam.data.type = "ORTHO"
    a = math.radians(elevation)
    h = math.radians(heading)
    off = Vector((math.sin(h) * math.cos(a), -math.cos(h) * math.cos(a), math.sin(a))) * 80
    cam.location = Vector(target) + off
    cam.rotation_euler = (-off).to_track_quat('-Z', 'Y').to_euler()
    cam.data.ortho_scale = width
    cam.data.clip_end = 400
    cam.data.shift_x = cam.data.shift_y = 0


def shoot(scene, path, w, h, samples=8):
    scene.render.resolution_x, scene.render.resolution_y = w, h
    scene.render.resolution_percentage = 100
    scene.eevee.taa_render_samples = samples
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)
    print("WROTE", path, flush=True)


def report_bounds():
    lo = Vector((1e9,) * 3); hi = Vector((-1e9,) * 3)
    for obj in bpy.data.objects:
        if obj.type != "MESH" or obj.hide_render:
            continue
        for v in obj.bound_box:
            p = obj.matrix_world @ Vector(v)
            lo = Vector(map(min, lo, p)); hi = Vector(map(max, hi, p))
    print("BOUNDS", tuple(round(c, 2) for c in lo), tuple(round(c, 2) for c in hi), flush=True)
    return lo, hi


if MODE == "views":
    scene = build()
    castle_lights()
    scene.world.node_tree.nodes["Background"].inputs[1].default_value = .21
    scene.view_settings.exposure = -.32
    lo, hi = report_bounds()
    centre = ((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, 2)
    for elev in (6, 30, 48, 65, 90):
        ortho(scene, elev, centre, 30)
        shoot(scene, OUT / f"castle-own-light-elev{elev:02d}.png", 1200, 900)
    # the same with the board's light
    for obj in list(bpy.data.objects):
        if obj.type == "LIGHT":
            bpy.data.objects.remove(obj, do_unlink=True)
    board_lights()
    scene.world.node_tree.nodes["Background"].inputs[1].default_value = .35
    scene.view_settings.exposure = -.6
    for elev in (48, 65, 90):
        ortho(scene, elev, centre, 30)
        shoot(scene, OUT / f"castle-board-light-elev{elev:02d}.png", 1200, 900)
    # three-quarter from the side, to see what is behind the facade
    ortho(scene, 40, centre, 32, heading=60)
    shoot(scene, OUT / "castle-board-light-elev40-heading60.png", 1200, 900)
    ortho(scene, 40, centre, 32, heading=180)
    shoot(scene, OUT / "castle-board-light-elev40-from-behind.png", 1200, 900)
