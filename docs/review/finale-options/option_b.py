"""Option B: the true siege. Two roads climb to one gate in a bastioned wall; the player builds
in the field, on the wall and in the yard, and fights in three phases.

    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup \
        -P docs/review/finale-options/option_b.py -- [portrait] [landscape] [wow]
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import finale_kit as K  # noqa: E402

TOP = 1.2        # the fort's terrace
WALL_Y = 6.5
WALL_H = 3.0
BRIDGE = (0.3, 2.4)
YARD_END = 12.6

ROADS = {
    "landscape": {
        "west": [(-30, -13), (-22, -10), (-14, -10.5), (-8, -7.5), (-13, -3.5), (-7, -1.2), (-2, -0.6), (0, 0.3)],
        "east": [(30, -14), (22, -7), (13, -8), (8, -4.8), (13, -1.6), (6, -0.8), (2, -0.6), (0, 0.3)],
    },
    "portrait": {
        "west": [(-6, -34), (-6, -22), (-1, -19.5), (-5.5, -14.5), (-6, -9), (-1.5, -6.5), (-5, -2.5), (-1.2, -0.4),
                 (0, 0.3)],
        "east": [(6.5, -34), (6.5, -26), (2.5, -23.5), (6, -17.5), (6, -12), (2.5, -10), (5.5, -4.5), (1.2, -0.4),
                 (0, 0.3)],
    },
}


def road_z(y):
    if y <= BRIDGE[0]:
        return 0.0
    if y >= BRIDGE[1]:
        return TOP
    return TOP * (y - BRIDGE[0]) / (BRIDGE[1] - BRIDGE[0])


def bastion(cx, half=3.4, tip=2.7):
    poly = [(cx - half, 8.0), (cx - half * 0.9, 4.3), (cx, tip), (cx + half * 0.9, 4.3), (cx + half, 8.0)]
    K.prism(poly, TOP, TOP + WALL_H, "stone")
    K.prism([(x, y) for x, y in poly], TOP, TOP + 0.5, "stone2")
    K.merlons_along(poly[:4] + [poly[4]], TOP + WALL_H, "stone", closed=False)
    return poly


def build(shot):
    K.reset()
    random.seed(11)
    wow = shot == "wow"
    orient = "portrait" if shot == "portrait" else "landscape"
    K.sky("sunset" if wow else "day")
    K.ground(0, size=600, color="grass")

    # Terrace, moat full of tea, bastioned wall, gate, yard, keep.
    K.prim("cube", (0, 22, TOP / 2), (80, 40, TOP), "grass2")
    K.prim("cube", (0, 2.3, TOP / 2), (80, 0.3, TOP), "rock")
    for i in range(40):
        K.rock(-40 + i * 2.05, 2.35 + random.uniform(-0.1, 0.15), 0, random.uniform(0.7, 1.0), "rock")
    K.prim("cube", (0, 1.5, 0.02), (80, 1.6, 0.06), "tea")
    K.prim("cube", (0, 0.55, 0.06), (80, 0.3, 0.12), "stone2")
    for i in range(8):
        K.prim("cube", (-14 + i * 4.1, 1.5, 0.12), (0.35, 0.35, 0.25), "wood", rot=(0.3, 0.2, i))  # tea chests
    spread = 1.0 if orient == "landscape" else 0.68
    bx = 10.0 * spread
    bastions = [bastion(-bx, 3.4 * max(spread, 0.8)), bastion(bx, 3.4 * max(spread, 0.8))]
    inner = 2.3
    K.wall((-bx + 3.4, WALL_Y), (-inner, WALL_Y), TOP, WALL_H, 1.4)
    K.wall((inner, WALL_Y), (bx - 3.4, WALL_Y), TOP, WALL_H, 1.4)
    K.wall((-40, WALL_Y), (-bx - 3.4, WALL_Y), TOP, WALL_H, 1.4)
    K.wall((bx + 3.4, WALL_Y), (40, WALL_Y), TOP, WALL_H, 1.4)
    K.gatehouse(0, WALL_Y, TOP, width=4.0, h=WALL_H + 0.6, state="broken" if wow else "shut", win_emit=3 if wow else 0)
    K.prim("cube", (0, (BRIDGE[0] + BRIDGE[1]) / 2, TOP / 2 - 0.05), (2.2, BRIDGE[1] - BRIDGE[0] + 0.1, 0.12), "wood",
           rot=(-math.atan2(TOP, BRIDGE[1] - BRIDGE[0]), 0, 0))
    for s in (-1, 1):
        K.prim("cyl8", (s * 1.2, BRIDGE[1] - 0.1, TOP + 0.7), (0.06, 0.06, 1.4), "iron")
    K.prim("cube", (0, 10, TOP + 0.02), (10, 6.6, 0.04), "stone2")  # the yard
    for x in (-5.5, 5.5):
        K.wall((x, WALL_Y + 0.7), (x, YARD_END + 0.5), TOP, WALL_H - 0.6, 1.0, merlon=False)
    K.keep(0, YARD_END + 3.3, TOP, 8.5, 5, 6.5, roof="roofblue", win_emit=3 if wow else 0, big=1.3)
    K.square_tower(-8.5, 14, TOP, 2.6, 8, roof="roofred", win_emit=3 if wow else 0)
    K.square_tower(8.5, 14, TOP, 2.6, 8, roof="roofred", win_emit=3 if wow else 0)

    # Roads: two in the field, meeting at the bridge; then the gate passage and the yard.
    roads = {}
    for name, ctrl in ROADS[orient].items():
        pts = K.resample(K.catmull(ctrl, 10), 0.25)
        for p in pts:
            p.z = 0.0
        K.ribbon(pts, 1.5, "road", edge_color="roadedge")
        roads[name] = pts
    trunk = K.resample(K.catmull([(0, 0.3), (0, BRIDGE[1]), (0, WALL_Y), (0, 9.5), (0, YARD_END + 0.6)], 6), 0.25)
    for p in trunk:
        p.z = road_z(p.y)
    K.ribbon(trunk, 1.7, "road", lift=0.04)

    # Build spots: the field (yellow), the wall (blue), the yard (yellow, the last stand).
    fracs = [0.25, 0.38, 0.5, 0.62, 0.74, 0.86]
    spots = K.auto_pads(roads["west"], fracs) + K.auto_pads(roads["east"], fracs, start_side=-1)
    kinds = ["archer", None, "musket", "tar", None, "archer", "musket", None, "cannon", None, "archer", None]
    for (x, y, z, h), kind in zip(spots, kinds):
        if kind:
            K.defender(kind, x, y, 0, face=h + math.pi)
        else:
            K.pad(x, y, 0)
    wtop = TOP + WALL_H
    wall_spots = [(-bx - 1.2, 4.6), (-bx + 1.2, 4.6), (bx - 1.2, 4.6), (bx + 1.2, 4.6),
                  (-inner - 1.4 * spread - 0.4, WALL_Y), (inner + 1.4 * spread + 0.4, WALL_Y)]
    wall_kinds = ["cannon", "musket", "musket", "cannon", "archer", None]
    for (x, y), kind in zip(wall_spots, wall_kinds):
        if kind:
            K.defender(kind, x, y, wtop, face=-math.pi / 2, wall_spot=True, flash=8 if wow else 0)
        else:
            K.pad(x, y, wtop, "wall")
    for x in (-3.2, 3.2):
        K.pad(x, 10.5, TOP + 0.04)

    # Enemies on both roads; the head of each column at the bridge.
    def column(pts, roster, start, gap, torches):
        for i, kind in enumerate(roster):
            p, h = K.along(pts, start - i * gap)
            off = 0.3 if i % 2 else -0.3
            x, y = p.x + math.cos(h + math.pi / 2) * off, p.y + math.sin(h + math.pi / 2) * off
            if kind == "goblin":
                K.goblin(x, y, 0, h, torch=torches)
            elif kind == "ram":
                K.ram(x, y, 0, h)
            else:
                dict(wolf=K.wolf, shield=K.shieldbearer, troll=K.troll)[kind](x, y, 0, h)

    if not wow:
        column(roads["west"], ["goblin", "wolf", "goblin", "goblin", "shield", "goblin", "wolf", "goblin"], 0.93, 0.045,
               False)
        column(roads["east"], ["shield", "goblin", "goblin", "troll", "goblin", "goblin", "wolf"], 0.9, 0.05, False)
        K.harpy(-3, 3, 6.5, 0.5)
    else:
        # Sunset, the last wave: the Final Notice has broken the gate; tar pours from the arch.
        K.ram(0.3, WALL_Y - 3.1, 0.9, math.pi / 2 + 0.45, s=1.0)
        for dx in (-0.35, 0.3):
            K.prim("cyl8", (dx, WALL_Y - 0.95, TOP + 2.0), (0.09, 0.09, 2.2), "black")
        K.prim("cyl", (0, WALL_Y - 1.8, TOP + 0.03), (1.6, 1.0, 0.04), "black")
        rnd = random.Random(3)
        for i in range(14):  # sparks and splinters where the Notice hits the gate
            K.prim("ico", (rnd.uniform(-1.3, 1.3), WALL_Y - 1.3 + rnd.uniform(-0.4, 0.3), TOP + rnd.uniform(0.3, 2.4)),
                   0.07, "fire2", emit=12, shadow=False)
        for i in range(8):
            K.prim("cube", (rnd.uniform(-2, 2), rnd.uniform(-1.0, 3.0), rnd.uniform(0.05, 1.3)), (0.18, 0.9, 0.1),
                   "wood", rot=(rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(0, 3)))
        column(roads["west"], ["goblin"] * 4 + ["shield", "goblin", "troll", "goblin", "goblin", "wolf", "goblin"], 0.9,
               0.04, True)
        column(roads["east"], ["goblin", "wolf", "goblin", "shield", "goblin", "goblin", "troll", "goblin"], 0.88, 0.045,
               True)
        for x, y, z, s in ((bx + 1.5, 7.2, wtop + 0.2, 1.2), (5.5, 13.5, TOP + 6, 1.0), (-13, -6, 0, 1.2),
                           (2.5, WALL_Y + 0.3, wtop + 0.4, 1.0)):
            K.fire(x, y, z, s, light=350)
        for x in (-3.5, 3.5, -bx, bx):
            K.torch(x, WALL_Y - 0.6, TOP + WALL_H, light=40)
        K.point_light((0, WALL_Y - 3, 3), "fire", 900, 1.5)
        for i in range(3):
            K.harpy(-6 + i * 3, 1 + i, 6 + i * 0.6, 0.4 + i * 0.3, flap=0.4 - i * 0.3)

    avoid = [K.near_path(roads["west"], 1.8), K.near_path(roads["east"], 1.8),
             lambda x, y: any((x - s[0]) ** 2 + (y - s[1]) ** 2 < 1.6 for s in spots), lambda x, y: y > -0.3]
    K.forest((-40, 40), (-45, 0), 380, avoid, seed=4)
    in_fort = [lambda x, y: abs(x) < 12 and y < 20, lambda x, y: y < 8.5]
    K.forest((-40, 40), (8.5, 30), 140, in_fort, z_of=lambda x, y: TOP, seed=6)
    return roads


def main():
    for shot in K.cli_shots():
        build(shot)
        if shot == "landscape":
            K.camera((0, 3.0, 2.5), 50, 0, 48, 28, K.LANDSCAPE)
            K.render(K.out("option-b-landscape.png"))
        elif shot == "portrait":
            K.camera((0, -4.0, 2.0), 58, 0, 74, 44, K.PORTRAIT)
            K.render(K.out("option-b-portrait.png"))
        else:
            # Low in the field, looking up at the broken gate, the ram and the wall firing down.
            K.camera_at((5.5, -10.5, 5.0), (-0.5, 5.0, 3.6), 40, K.LANDSCAPE)
            K.render(K.out("option-b-wow.png"), glow=True, samples=48)


main()
