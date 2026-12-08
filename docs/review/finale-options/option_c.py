"""Option C: the Spiral Keep. One road winds twice round a steep hill to the keep on top,
through two gates; the fight climbs, the player falls back ring by ring, and the night
turns to dawn as the waves go by.

    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup \
        -P docs/review/finale-options/option_c.py -- [portrait] [landscape] [wow]
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
import finale_kit as K  # noqa: E402
from mathutils import Vector  # noqa: E402

R0, R1, H = 14.5, 4.6, 8.5      # hill: base radius, top radius, height
TURNS = 2.0
ROAD_W = 1.5
GATES = (0.40, 0.84)            # where the two gates stand, as a fraction of the spiral


def surface(r):
    return max(0.0, min(H, H * (R0 - r) / (R0 - R1)))


def spiral_at(u):
    th = -math.pi / 2 + TURNS * math.tau * u
    r = 13.2 - (13.2 - (R1 + 0.4)) * u
    z = surface(r - ROAD_W / 2) + 0.02
    return Vector((r * math.cos(th), r * math.sin(th), z)), th + math.pi / 2, r


def gate_rot(x, y, z, heading, state="shut", emit=0.0):
    """A small gatehouse straddling the road, turned to face along it."""
    g = K.group((x, y, z), heading)
    for s in (-1, 1):
        K.prim("cyl", (0, s * 1.35, 1.6), (0.65, 0.65, 3.2), "stone", parent=g)
        K.prim("cone", (0, s * 1.35, 3.2 + 0.75), (0.8, 0.8, 1.5), "roofred", parent=g)
        K.prim("sphere", (0, s * 1.35, 4.75), 0.1, "gold", parent=g)
        K.prim("cube", (-0.66, s * 1.35, 2.2), (0.04, 0.2, 0.4), "window" if emit else "door", emit=emit, parent=g)
    K.prim("cube", (0, 0, 2.35), (1.2, 2.2, 1.3), "stone", parent=g)
    K.prim("cube", (-0.61, 0, 1.68), (0.05, 1.6, 0.1), "gold", parent=g)
    if state == "shut":
        K.prim("cube", (-0.5, 0, 0.85), (0.15, 1.5, 1.7), "wood", parent=g)
        for i in range(3):
            K.prim("cube", (-0.6, -0.5 + i * 0.5, 0.85), (0.05, 0.08, 1.7), "iron", parent=g)
    else:
        K.prim("cube", (-0.4, 0, 0.85), (0.1, 1.5, 1.7), "black", parent=g)
        for i in range(5):
            K.prim("cube", (-1.2 - i * 0.3, -0.6 + i * 0.3, 0.1), (0.9, 0.2, 0.1), "wood", rot=(0.2, 0.3, i), parent=g)
    return g


def build(shot):
    K.reset()
    random.seed(21)
    wow = shot == "wow"
    if wow:
        # Dawn rises behind the keep as seen from the wow camera (which looks from the north-west).
        K.SKIES["dawn"] = ("ffcf9a", "6f98d8", 0.6, "ffcf8a", 3.0, 9, 65)
    K.sky("dawn" if wow else "dusk")
    K.ground(0, size=600, color="grass")
    emit = 4.0 if wow else 0.0

    # The hill.
    bpy.ops.mesh.primitive_cone_add(vertices=64, radius1=R0, radius2=R1, depth=H, location=(0, 0, H / 2))
    hill = bpy.context.active_object
    hill.data.materials.append(K.mat("meadow"))
    for i in range(30):
        a = random.uniform(0, math.tau)
        r = random.uniform(R0 - 0.5, R0 + 0.8)
        K.rock(r * math.cos(a), r * math.sin(a), 0, random.uniform(1.0, 1.8))

    # The spiral road, cut into the hill with a stone retaining wall on its outer side.
    us = [i / 900 for i in range(901)]
    pts = [spiral_at(u)[0] for u in us]
    K.ribbon(pts, ROAD_W, "road", lift=0.03, skirt=1.6, skirt_color="stone2")
    for k, u in enumerate(us[::9]):
        p, h, r = spiral_at(u)
        if k % 2 == 0 and all(abs(u - g) > 0.03 for g in GATES):
            out = Vector((math.cos(h - math.pi / 2), math.sin(h - math.pi / 2), 0))
            q = p + out * (ROAD_W / 2 + 0.1)
            K.prim("cube", (q.x, q.y, p.z + 0.2), (0.35, 0.22, 0.4), "stone", rot=(0, 0, h))
    # the approach across the field
    approach = K.resample(K.catmull([(-9, -40), (-5, -28), (2, -20), (0, -13.2)], 10), 0.25)
    for p in approach:
        p.z = 0
    K.ribbon(approach, ROAD_W, "road", edge_color="roadedge")
    top_walk = K.resample(K.catmull([(0, -R1 - 0.4, H), (0, -3.2, H), (0, -2.0, H)], 4), 0.2)
    for p in top_walk:
        p.z = H
    K.ribbon(top_walk, ROAD_W, "road")

    # The keep on top.
    K.keep(0, 0.4, H, 4.6, 3.6, 3.6, roof="roofblue", win_emit=emit, big=0.9)
    for a in range(10):
        ang = a * math.tau / 10
        if abs(ang - 3 * math.pi / 2) < 0.5:
            continue
        K.prim("cube", (R1 * 0.97 * math.cos(ang), R1 * 0.97 * math.sin(ang), H + 0.3), (0.9, 0.3, 0.6), "stone",
               rot=(0, 0, ang + math.pi / 2))

    # Gates.
    gate_states = ("broken", "shut") if wow else ("shut", "shut")
    for u, st in zip(GATES, gate_states):
        p, h, r = spiral_at(u)
        gate_rot(p.x, p.y, p.z, h, st, emit)

    # Build spots: on the slope between the rings (yellow) and on the gate towers and keep top (blue).
    spots = []
    for u in [0.06, 0.13, 0.2, 0.27, 0.34, 0.47, 0.54, 0.61, 0.68, 0.76, 0.92]:
        p, h, r = spiral_at(u)
        ro = r + ROAD_W / 2 + 0.95
        th = h - math.pi / 2
        x, y = ro * math.cos(th), ro * math.sin(th)
        top = surface(ro - 0.6) + 0.05
        K.prim("cyl", (x, y, (top + surface(ro + 0.7)) / 2 - 0.1), (0.62, 0.62, top - surface(ro + 0.7) + 0.2), "stone2")
        spots.append((x, y, top, h))
    kinds = ["archer", None, "musket", None, "cannon", "archer", None, "musket", "tar", None, "cannon"]
    for (x, y, z, h), kind in zip(spots, kinds):
        if kind:
            K.defender(kind, x, y, z, face=h - math.pi / 2)
        else:
            K.pad(x, y, z)
    for u in GATES:
        p, h, r = spiral_at(u)
        for s in (-1, 1):
            q = p + Vector((math.cos(h + math.pi / 2), math.sin(h + math.pi / 2), 0)) * (s * 1.35)
            if s < 0 or wow:
                K.defender("musket", q.x, q.y, p.z + 3.2 + 0.05, face=h + math.pi, wall_spot=True, flash=8 if wow else 0)
            else:
                K.pad(q.x, q.y, p.z + 3.25, "wall")
    for ang in (-2.2, -0.9, 0.9, 2.3):
        x, y = (R1 - 0.9) * math.cos(ang), (R1 - 0.9) * math.sin(ang)
        K.defender("cannon" if ang < 0 else "archer", x, y, H, face=ang, wall_spot=True, flash=8 if wow else 0)

    # Enemies.
    def climbers(u0, u1, n, torches, roster=("goblin", "goblin", "wolf", "goblin", "shield", "goblin")):
        for i in range(n):
            u = u0 + (u1 - u0) * i / max(1, n - 1)
            p, h, r = spiral_at(u)
            kind = roster[i % len(roster)]
            if kind == "goblin":
                K.goblin(p.x, p.y, p.z, h, torch=torches)
            else:
                dict(wolf=K.wolf, shield=K.shieldbearer)[kind](p.x, p.y, p.z, h)

    if not wow:
        climbers(0.02, 0.38, 16, False)
        K.troll(*spiral_at(0.1)[0], spiral_at(0.1)[1])
        K.harpy(6, -6, H + 3, 2.0)
        K.harpy(7.5, -5, H + 2.4, 2.2, flap=-0.3)
    else:
        # Dawn on the last wave: the first gate has fallen, the horde climbs with torches,
        # Grumblemaw is at the second gate, the lower ring burns.
        climbers(0.0, 0.8, 40, True)
        for u in (0.05, 0.25, 0.4, 0.52, 0.7, 0.8):
            p, h, r = spiral_at(u)
            K.point_light((p.x, p.y, p.z + 1.5), "torch", 260, 0.5)
        p, h, r = spiral_at(0.80)
        K.grumblemaw(p.x, p.y, p.z, h, s=2.1, emit_eyes=15)
        K.ram(*spiral_at(0.33)[0], spiral_at(0.33)[1], s=0.8)
        for u in (0.18, 0.42):
            p, h, r = spiral_at(u)
            out = Vector((math.cos(h - math.pi / 2), math.sin(h - math.pi / 2), 0)) * 2.1
            K.fire(p.x + out.x, p.y + out.y, surface(r + 2.1), 1.1, light=400)
        for i in range(5):
            a = i * 1.2 + 0.4
            K.harpy(7 * math.cos(a), 7 * math.sin(a), H + 4 + i * 0.5, a + math.pi / 2, flap=0.5 - 0.2 * i)
        K.point_light((0, 0, H + 6), "window", 600, 2)
        K.prim("sphere", (150, -72, 22), 10, "fire2", emit=8, shadow=False)  # the sun coming up behind the keep

    avoid = [K.near_path(approach, 1.8), lambda x, y: x * x + y * y < (R0 + 1.2) ** 2]
    K.forest((-45, 45), (-45, 45), 520, avoid, seed=8)
    return pts


def main():
    for shot in K.cli_shots():
        build(shot)
        if shot == "landscape":
            K.camera((0, -2.5, 3.5), 52, 0, 62, 28, K.LANDSCAPE)
            K.render(K.out("option-c-landscape.png"))
        elif shot == "portrait":
            K.camera((0, -5.0, 2.5), 60, 0, 78, 44, K.PORTRAIT)
            K.render(K.out("option-c-portrait.png"))
        else:
            # The camera pulled back and turned for the last wave, sun coming up behind the keep.
            K.camera((0, 0, 6.5), 11, -115, 50, 34, K.LANDSCAPE)
            K.render(K.out("option-c-wow.png"), glow=True, samples=48)


main()
