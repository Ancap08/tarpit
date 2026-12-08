"""Option A: the Keep as a backdrop. A normal road level whose road ends at a huge castle.

    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup \
        -P docs/review/finale-options/option_a.py -- [portrait] [landscape] [wow]
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import finale_kit as K  # noqa: E402
from mathutils import Vector  # noqa: E402

PLATEAU = 1.6       # height of the crag the castle stands on
WALL_Y = 9.5        # curtain wall line
WALL_H = 3.0


def road_z(y):
    if y < 5.0:
        return 0.0
    if y > WALL_Y - 0.6:
        return PLATEAU
    return PLATEAU * (y - 5.0) / (WALL_Y - 0.6 - 5.0)


ROADS = {
    "landscape": [(-19, -3), (-12, -3.5), (-9, 2), (-4, 3), (-3, -4.5), (3, -5), (5, 1.5), (10, 2),
                  (11, 5.5), (5, 5.8), (0, 5.5), (0, WALL_Y), (0, 14.5)],
    "portrait": [(-3, -40), (-3, -28), (-2, -22), (-3, -15), (4, -13), (5, -8.5), (-4, -6.5), (-5, -1.5), (3, -0.5), (4.5, 4),
                 (0, 5.2), (0, WALL_Y), (0, 14.5)],
}


def build(shot):
    K.reset()
    random.seed(5)
    night = shot == "wow"
    win = 6.0 if night else 0.0
    orient = "portrait" if shot == "portrait" else "landscape"
    K.sky("storm" if night else "dusk")
    K.ground(0, size=600, color="grassdark" if night else "grass")

    # The crag and the castle: much larger than the board's things, standing behind it.
    K.prim("cube", (0, 22, PLATEAU / 2), (40, 26, PLATEAU), "rock")
    for i in range(26):
        K.rock(-19 + i * 1.5, 9.0 + random.uniform(-0.3, 0.3), 0, random.uniform(1.0, 1.6), "rock")
    for x0, x1 in ((-18, -9), (-9, -2.2), (2.2, 9), (9, 18)):
        K.wall((x0, WALL_Y), (x1, WALL_Y), PLATEAU, WALL_H, 1.3)
    for x in (-18, 18):
        K.wall((x, WALL_Y), (x, 30), PLATEAU, WALL_H, 1.3)
    for x in (-18, -9, 9, 18):
        K.round_tower(x, WALL_Y, PLATEAU, 1.4, WALL_H + 2.5, roof="roofblue", banner="roofred", windows=2,
                      win_emit=win)
    K.gatehouse(0, WALL_Y, PLATEAU, width=4.4, h=WALL_H + 0.6, win_emit=win)
    # inner ward and the great keep
    K.wall((-12, 16), (12, 16), PLATEAU, WALL_H + 2.5, 1.2)
    for x in (-12, 12):
        K.round_tower(x, 16, PLATEAU, 1.6, WALL_H + 6, roof="roofred", banner="gold", windows=2, win_emit=win)
    K.keep(0, 22, PLATEAU, 11, 7, 9, roof="roofblue", win_emit=win, big=1.6)
    K.square_tower(-7.5, 20, PLATEAU, 3, 11, roof="roofred", win_emit=win)
    K.square_tower(7.5, 20, PLATEAU, 3, 11, roof="roofred", win_emit=win)
    K.round_tower(0, 27, PLATEAU, 2.2, 15, roof="roofred", banner="roofred", windows=2, win_emit=win)

    # The road, ramp and yard.
    ctrl = [(x, y, road_z(y)) for x, y in ROADS[orient]]
    pts = K.resample(K.catmull(ctrl, 10), 0.25)
    for p in pts:
        p.z = road_z(p.y)
    K.ribbon(pts, 1.6, "road", edge_color="roadedge", skirt=1.8, skirt_color="stone2")

    # Ground spots beside the road and wall-walk spots by the gate (high ground).
    road_only = [p for p in pts if p.y < 6.0]
    end = len(road_only) / len(pts)
    fracs = [end * f for f in (0.08, 0.12, 0.2, 0.3, 0.38, 0.47, 0.55, 0.63, 0.72, 0.8, 0.9)]
    spots = K.auto_pads(pts, fracs)
    kinds = [None, "archer", "musket", None, "cannon", "musket", None, "archer", "tar", None, "cannon"]
    for (x, y, z, h), kind in zip(spots, kinds):
        if kind:
            K.defender(kind, x, y, 0, face=h + math.pi, flash=0)
        else:
            K.pad(x, y, 0)
    wall_top = PLATEAU + WALL_H
    for x in (-6.5, -4.0, 4.0, 6.5):
        K.pad(x, WALL_Y - 0.1, wall_top + 0.02, "wall")
    K.musketeer(-4.0, WALL_Y - 0.1, wall_top + 0.14, -math.pi / 2)
    K.archer(4.0, WALL_Y - 0.1, wall_top + 0.14, -math.pi / 2)

    # Enemies: a column on the road, the front held at the gate.
    roster = ["goblin", "goblin", "wolf", "goblin", "shield", "goblin", "wolf", "goblin", "troll", "goblin",
              "goblin", "shield"]
    gate_frac = len([p for p in pts if p.y < WALL_Y - 1.0]) / len(pts)
    for i, kind in enumerate(roster):
        f = gate_frac - 0.012 - i * 0.022
        p, h = K.along(pts, f)
        off = (0.35 if i % 2 else -0.35)
        x, y = p.x + math.cos(h + math.pi / 2) * off, p.y + math.sin(h + math.pi / 2) * off
        if kind == "goblin":
            K.goblin(x, y, p.z, h, torch=night)
        else:
            dict(wolf=K.wolf, shield=K.shieldbearer, troll=K.troll)[kind](x, y, p.z, h)
    K.harpy(-6, 4, 5.5, 0.4)
    K.harpy(-4.8, 3.2, 5.0, 0.6, flap=-0.3)

    # Forest at the edges, away from the road and spots.
    avoid = [K.near_path(pts, 1.9), lambda x, y: any((x - s[0]) ** 2 + (y - s[1]) ** 2 < 1.4 for s in spots),
             lambda x, y: y > 7.6]
    K.forest((-26, 26), (-26, 8), 260, avoid, dark=night, seed=2)
    for x in (-15, -13, 13, 15, -11, 11):
        K.tree(x, 12 + random.uniform(-1, 1), PLATEAU, 1.2, dark=night)

    if night:
        torch_light = 25
        for x in (-2.6, 2.6, -9, 9, -18, 18):
            K.torch(x, WALL_Y - 0.8, wall_top, light=torch_light)
        for x, y in ((-6, 15.3), (6, 15.3), (-2, 18.4), (2, 18.4)):
            K.point_light((x, y, PLATEAU + 5), "window", 120, 1.0)
        K.fire(-9, WALL_Y, wall_top + 4.6, 1.6, light=500)
        K.fire(12, 16, PLATEAU + WALL_H + 9.5, 1.3, light=300)
        for x, y in ((-7.5, 6.2), (8.5, 6.8)):
            K.fire(x, y, 0, 1.3, light=300)
        # Grumblemaw steps out of the forest at the road's start, with a torch line behind him.
        p, h = K.along(pts, 0.13)
        K.grumblemaw(p.x, p.y, 0, K.face_to(p.x, p.y, 0, WALL_Y) - 0.5, s=2.6, emit_eyes=15)
        K.point_light((p.x + 3, p.y - 1.5, 4), "torch", 700, 2)
        for i in range(14):
            q, hh = K.along(pts, 0.15 + i * 0.008)
            off = (i % 3 - 1) * 0.5
            K.goblin(q.x, q.y + off, 0, hh, torch=True)
            K.point_light((q.x, q.y + off, 1.2), "torch", 20, 0.2)
        K.bolt([(7, 28, 44), (9, 27.5, 37), (5.5, 27.5, 31), (7, 27, 26), (2, 27, PLATEAU + 18.5)])
        K.point_light((3, 24, 26), "bolt", 9000, 3)
        K.rain((-25, 25), (-2, 30), (0, 22), 700)
    return pts


BUILT = {}


def main():
    for shot in K.cli_shots():
        BUILT["pts"] = build(shot)
        if shot == "landscape":
            K.camera((0, 8.5, 4.0), 45, 0, 61, 28, K.LANDSCAPE)
            K.render(K.out("option-a-landscape.png"))
        elif shot == "portrait":
            K.camera((0, 0.5, 3.0), 57, 0, 80, 44, K.PORTRAIT)
            K.render(K.out("option-a-portrait.png"))
        else:
            # Cinematic: the camera drops behind Grumblemaw as the last wave starts.
            boss, _ = K.along(BUILT["pts"], 0.13)
            K.camera_at((boss.x + 6, boss.y - 10, 3.5), (boss.x + 6.5, boss.y + 10, 6.5), 46, K.LANDSCAPE)
            K.render(K.out("option-a-wow.png"), glow=True, samples=48)


main()
