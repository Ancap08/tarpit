"""Milestone 62: Switchback scenery kit as one binary glTF.

Run inside Blender 4.5 from the repo root:

  Blender -b --factory-startup -P scripts/art/m62_switchback_kit.py -- [--out FILE]
          [--preview PNG] [--closeups] [--report JSON]

builds every piece and writes assets/art-3d/switchback-kit.glb.

  Blender -b --factory-startup -P scripts/art/m62_switchback_kit.py -- --check FILE
          --preview PNG [--closeups]

imports an exported file into an empty scene and renders the same preview.

The assembly, decimation, export options, scale rule (RIDGE_HEIGHT) and preview
all come from m60_meadow_kit, imported as a module; this file only adds the
upland pieces and sets the kit's piece table and output path.
"""

import math
import random
import sys
from math import cos, sin, tau
from pathlib import Path

from mathutils import Vector

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import m60_meadow_kit as kit
import meadow

OUT = HERE.parents[1] / "assets/art-3d/switchback-kit.glb"

# Upland town: pale stone walls and dark slate roofs. The Cottage keeps its red roof.
GRITSTONE = {"#C16749": "#56626A", "#DF8456": "#6B777D", "#B4543F": "#4B565E",
             "#D67650": "#606C73", "#E39461": "#7A858A", "#A74737": "#3D474F",
             "#F6D8A5": "#B5B1A4", "#437776": "#7A3E2E", "#385653": "#5A2C22"}
FIELDSTONE = {"#C16749": "#5E5A55", "#DF8456": "#77716A", "#B4543F": "#524E4A",
              "#D67650": "#6A655F", "#E39461": "#857E75", "#A74737": "#46423F",
              "#F6D8A5": "#C9BC9C", "#437776": "#3F6390", "#385653": "#2E4A6E",
              "#8D5739": "#6F4A36"}


# ---------------------------------------------------------------- primitives

def sharpen(obj):
    """Flat facets: every edge is sharp, so the smooth-shaded kit still reads cut."""
    for edge in obj.data.edges:
        edge.use_edge_sharp = True
    return obj


def stone(name, pos, radii, color, rng, sides=7, rings=3, jitter=.12, tilt=0, faceted=True):
    """A hand-split stone: a jittered ellipsoid with a few facets and two poles."""
    rx, ry, rz = radii
    turn = rng.uniform(0, tau)
    verts = [(rng.uniform(-.1, .1) * rx, rng.uniform(-.1, .1) * ry, -rz)]
    for k in range(rings):
        phi = -math.pi / 2 + math.pi * (k + 1) / (rings + 1)
        for i in range(sides):
            a = tau * i / sides + turn + (k % 2) * math.pi / sides
            r = 1 + rng.uniform(-jitter, jitter)
            verts.append((rx * r * cos(phi) * cos(a), ry * r * cos(phi) * sin(a),
                          rz * (sin(phi) + rng.uniform(-jitter, jitter) * .5)))
    verts.append((rng.uniform(-.12, .12) * rx, rng.uniform(-.12, .12) * ry,
                  rz * (1 - rng.uniform(0, jitter))))
    top = len(verts) - 1
    faces = [(0, 1 + (i + 1) % sides, 1 + i) for i in range(sides)]
    for k in range(rings - 1):
        for i in range(sides):
            a, b = 1 + k * sides + i, 1 + k * sides + (i + 1) % sides
            faces.append((a, b, b + sides, a + sides))
    last = 1 + (rings - 1) * sides
    faces += [(last + i, last + (i + 1) % sides, top) for i in range(sides)]
    obj = meadow.mesh(name, verts, faces, color, smooth=True)
    obj.location = pos
    obj.rotation_euler.z = tilt
    return sharpen(obj) if faceted else obj


def outline(rx, ry, sides, rng, jitter=.14):
    turn = rng.uniform(0, tau)
    return [(rx * (1 + rng.uniform(-jitter, jitter)) * cos(turn + tau * (i + rng.uniform(-.2, .2)) / sides),
             ry * (1 + rng.uniform(-jitter, jitter)) * sin(turn + tau * (i + rng.uniform(-.2, .2)) / sides))
            for i in range(sides)]


def slab(name, pos, plan, height, color, inset=0, tilt=(0, 0, 0)):
    """A split slab: the plan outline extruded, its top edge chamfered by inset."""
    cx = sum(p[0] for p in plan) / len(plan)
    cy = sum(p[1] for p in plan) / len(plan)
    n = len(plan)
    rings = [(0, 1)] + ([(height * .7, 1), (height, 1 - inset)] if inset else [(height, 1)])
    verts = [(cx + (x - cx) * s, cy + (y - cy) * s, z) for z, s in rings for x, y in plan]
    faces = [tuple(reversed(range(n)))]
    for k in range(len(rings) - 1):
        for i in range(n):
            a, b = k * n + i, k * n + (i + 1) % n
            faces.append((a, b, b + n, a + n))
    faces.append(tuple(range((len(rings) - 1) * n, len(rings) * n)))
    obj = meadow.mesh(name, verts, faces, color, smooth=True)
    obj.location = pos
    obj.rotation_euler = tilt
    return sharpen(obj)


def spikes(name, points, color):
    """Many thin three-sided thorns in one part: (base, tip, width) each.

    The base is left open; it sits inside the mound the thorn grows from."""
    verts, faces = [], []
    for base, tip, width in points:
        base, tip = Vector(base), Vector(tip)
        axis = (tip - base).normalized()
        side = axis.cross(Vector((0, 0, 1)))
        if side.length < .1:
            side = Vector((1, 0, 0))
        side.normalize()
        other = axis.cross(side)
        o = len(verts)
        for k in range(3):
            a = tau * k / 3
            verts.append(tuple(base + (side * cos(a) + other * sin(a)) * width))
        verts.append(tuple(tip))
        faces += [(o, o + 1, o + 3), (o + 1, o + 2, o + 3), (o + 2, o, o + 3)]
    return sharpen(meadow.mesh(name, verts, faces, color, smooth=True))


def dots(name, centres, radius, color):
    """Small four-sided flower heads in one part, seated on the shrub."""
    verts, faces = [], []
    for c in centres:
        o = len(verts)
        x, y, z = c
        verts += [(x + radius, y, z), (x, y + radius, z), (x - radius, y, z),
                  (x, y - radius, z), (x, y, z + radius * .9)]
        for i in range(4):
            a, b = o + i, o + (i + 1) % 4
            faces.append((a, b, o + 4))
    return meadow.mesh(name, verts, faces, color, smooth=True)


def pad(name, pos, r, thickness, color, sides, stretch=.8, wobble=.12):
    """A flat, lumpy needle pad, the layered crown of an upland pine."""
    obj = meadow.ringbody(name, (0, 0, 0), (
        (-thickness * .5, r * .50, r * .50 * stretch, 0, 0),
        (-thickness * .15, r, r * stretch, 0, 0),
        (thickness * .30, r * .80, r * .80 * stretch, .01, 0),
        (thickness * .50, r * .30, r * .30 * stretch, .02, 0),
    ), color, sides=sides, wobble=wobble)
    obj.location = pos
    return obj


def ellipsoid_top(cx, cy, cz, rx, ry, rz, x, y):
    u = 1 - ((x - cx) / rx) ** 2 - ((y - cy) / ry) ** 2
    return cz + rz * math.sqrt(max(u, 0)), Vector(((x - cx) / rx**2, (y - cy) / ry**2,
                                                   math.sqrt(max(u, 0)) / rz)).normalized()


# ---------------------------------------------------------------- new pieces

PINE_PARTS = ("Red pine trunk", "Pine bough", "Dead pine stub", "Pine crown pad",
              "Pine crown top")


def pine():
    bark, upper = "#8E5236", "#B76C43"
    meadow.twig("Red pine trunk", (0, 0, 0), (.035, .01, .90), .072, .052, bark, 8)
    meadow.twig("Red pine trunk", (.035, .01, .88), (-.01, .03, 1.44), .052, .030, upper, 8)
    for a, b in (((.02, 0, .46), (.17, -.05, .56)), ((.03, .01, .68), (-.14, .07, .76))):
        meadow.twig("Dead pine stub", a, b, .020, .010, "#6E4A34", 5)
    crowns = (  # x, y, z, radius, thickness, colour
        (.02, .02, 1.53, .26, .10, "#2E4A39"),
        (.21, -.08, 1.38, .22, .085, "#35523E"),
        (-.19, .10, 1.28, .21, .085, "#2B4636"),
        (.08, .19, 1.15, .19, .075, "#3A5940"),
        (-.07, -.17, 1.04, .18, .075, "#314D3B"),
    )
    tops = ("#4A6A49", "#557650", "#46664A", "#5B7A52", "#4F6F4C")
    for k, (x, y, z, r, t, color) in enumerate(crowns):
        if k:
            meadow.twig("Pine bough", (x * .15, y * .15, z - .16), (x * .8, y * .8, z - .02),
                        .026, .016, upper, 6)
        pad("Pine crown pad", (x, y, z), r, t, color, 12, stretch=.82, wobble=.13
            ).rotation_euler.z = k * 1.3
        pad("Pine crown top", (x + .02, y - .01, z + t * .40), r * .66, t * .6, tops[k], 9,
            stretch=.85, wobble=.15).rotation_euler.z = k * 2.1


GORSE_PARTS = ("Gorse mound", "Gorse thorns", "Dry gorse thorns", "Gorse flower")


def gorse():
    rng = random.Random(6201)
    mounds = ((0, 0, .08, .27, .23, .15, "#66683A"), (.20, .08, .05, .18, .15, .11, "#727040"),
              (-.18, -.07, .04, .17, .14, .10, "#5E6136"))
    for x, y, z, rx, ry, rz, color in mounds:
        stone("Gorse mound", (x, y, z), (rx, ry, rz), color, rng, sides=7, rings=3,
              jitter=.16, faceted=False)
    green, dry, flowers = [], [], []
    for k in range(40):
        x, y, z, rx, ry, rz, _ = mounds[k % 3]
        a, lift = rng.uniform(0, tau), rng.uniform(.25, 1.1)
        n = Vector((cos(a) * cos(lift) / rx, sin(a) * cos(lift) / ry, sin(lift) / rz)).normalized()
        base = Vector((x + rx * .95 * cos(a) * cos(lift), y + ry * .95 * sin(a) * cos(lift),
                       z + rz * .95 * sin(lift)))
        tip = base + (n + Vector((0, 0, .35))).normalized() * rng.uniform(.12, .19)
        (dry if k % 4 == 3 else green).append((tuple(base), tuple(tip), .03))
        if k % 5 == 2:
            flowers.append(tuple(base + n * .045))
    spikes("Gorse thorns", green, "#8A9447")
    spikes("Dry gorse thorns", dry, "#A08A55")
    dots("Gorse flower", flowers, .034, "#F0CC3C")


BOULDER_PARTS = ("Limestone boulder", "Limestone chip", "Lichen")


def boulder():
    rng = random.Random(6202)
    big = (0, 0, .24, .44, .35, .32)
    stone("Limestone boulder", big[:3], big[3:], "#C9C3B0", rng, sides=9, rings=4, jitter=.09)
    stone("Limestone chip", (.42, -.24, .10), (.20, .17, .15), "#B5AF9C", rng, jitter=.12)
    stone("Limestone chip", (-.33, .30, .08), (.18, .15, .13), "#D3CDBA", rng, jitter=.12)
    for k, (x, y, color) in enumerate(((.05, .06, "#A4A35E"), (-.16, -.10, "#8E9858"),
                                       (.20, .14, "#B3AD68"), (-.05, -.20, "#9AA05C"),
                                       (.46, -.21, "#A4A35E"))):
        if k < 4:
            z, normal = ellipsoid_top(*big, x, y)
        else:
            z, normal = ellipsoid_top(.42, -.24, .10, .20, .17, .15, x, y)
        patch = slab("Lichen", (x, y, z - .022), outline(.075, .06, 5, rng, .2), .035, color)
        patch.rotation_euler = normal.to_track_quat("Z", "Y").to_euler()


OUTCROP_PARTS = ("Pale bedrock slab", "Upper bedding slab", "Loose limestone flake",
                 "Dry upland grass")


def outcrop():
    rng = random.Random(6203)
    # Two bedding planes of pale limestone breaking the turf in a ragged crescent.
    lower = ((-.40, .05, .27, .20, "#BDB8A6"), (.02, -.08, .30, .22, "#C8C3B1"),
             (.43, .06, .25, .19, "#B6B19F"))
    for x, y, rx, ry, color in lower:
        slab("Pale bedrock slab", (x, y, -.04), outline(rx, ry, 7, rng), .22, color, inset=.12,
             tilt=(rng.uniform(-.05, .05), rng.uniform(-.06, .06), 0))
    upper = ((-.28, .10, .18, .13, "#DAD5C4"), (.12, -.04, .20, .14, "#E3DECD"),
             (.42, .10, .13, .10, "#D2CDBC"))
    for x, y, rx, ry, color in upper:
        slab("Upper bedding slab", (x, y, .14), outline(rx, ry, 7, rng), .13, color, inset=.15,
             tilt=(rng.uniform(-.07, .07), rng.uniform(-.08, .08), 0))
    for x, y in ((-.66, -.12), (.68, -.10)):
        slab("Loose limestone flake", (x, y, -.01), outline(.07, .05, 5, rng, .2), .05, "#CFCAB8")
    for k, (x, y) in enumerate(((-.14, .26), (.25, -.27), (-.55, -.10), (.60, .22))):
        meadow.leaf("Dry upland grass", (x, y, 0), .14, .03, k * 1.9, .12,
                    ("#8D9A55", "#9C9A5A")[k % 2])


CRAG_PARTS = ("Crag bed", "Crag crack", "Ledge turf", "Ledge grass", "Crag scree")


def crag():
    rng = random.Random(6204)
    beds = (  # base z, thickness, rx, ry, dx, dy
        (-.04, .23, .37, .32, 0, 0), (.19, .18, .34, .29, .04, -.02),
        (.38, .21, .33, .27, -.03, .03), (.59, .15, .28, .25, .05, 0),
        (.74, .19, .26, .22, -.02, -.03), (.93, .14, .21, .19, .04, .02),
        (1.07, .14, .17, .15, 0, 0), (1.21, .11, .12, .11, .02, -.01),
    )
    tones = ("#A9A69B", "#BDBAAE", "#B2AFA3", "#C6C3B6", "#A4A196", "#BCB9AC", "#B0ADA1", "#C3C0B3")
    plans = []
    for k, (z, t, rx, ry, dx, dy) in enumerate(beds):
        plan = [(dx + x, dy + y) for x, y in outline(rx, ry, 8, rng, .13)]
        plans.append(plan)
        slab("Crag bed", (0, 0, z), plan, t, tones[k], inset=.10)
    # Dark joints split the beds; turf and grass hold on the wider ledges.
    for k, i in ((0, 1), (0, 5), (1, 3), (2, 6), (3, 2), (4, 4), (5, 0)):
        z, t = beds[k][:2]
        x, y = plans[k][i]
        a = math.atan2(y, x)
        crack = slab("Crag crack", (x * .96, y * .96, z + t * .1),
                     [(-.03, -.012), (.03, -.012), (.03, .012), (-.03, .012)], t * .75, "#5D5C56")
        crack.rotation_euler.z = a
    for k, i in ((0, 6), (1, 1), (2, 3), (4, 7)):
        z, t = beds[k][:2]
        x, y = plans[k][i]
        ux, uy = x * .86, y * .86
        slab("Ledge turf", (ux, uy, z + t - .015), outline(.07, .05, 6, rng, .2), .035,
             ("#6F7F42", "#7D8A49")[k % 2])
        for j in range(2):
            meadow.leaf("Ledge grass", (ux, uy, z + t + .01), .12, .025, k + j * 2.6, .10,
                        ("#8D9A55", "#738545")[j])
    for x, y, r in ((.36, -.12, .08), (-.30, .22, .07), (.08, .34, .06)):
        stone("Crag scree", (x, y, r * .4), (r, r * .8, r * .6), "#B7B4A8", rng, sides=5, rings=2)


CAIRN_PARTS = ("Cairn stone",)


def cairn():
    rng = random.Random(6205)
    stones = (  # z centre, rx, ry, rz, dx, dy, sides, colour
        (.060, .22, .19, .075, 0, 0, 7, "#A8A496"),
        (.170, .185, .155, .065, .02, -.01, 7, "#BDB8A8"),
        (.270, .15, .125, .060, -.02, .015, 7, "#9C998C"),
        (.362, .12, .10, .055, .015, 0, 6, "#B4B0A1"),
        (.445, .09, .08, .050, -.01, -.01, 6, "#A29F92"),
        (.525, .06, .055, .050, .005, .005, 6, "#C2BEAF"),
    )
    for z, rx, ry, rz, dx, dy, sides, color in stones:
        stone("Cairn stone", (dx, dy, z), (rx, ry, rz), color, rng, sides=sides, rings=2,
              jitter=.10, tilt=rng.uniform(0, tau))


# ---------------------------------------------------------------- kit table

def keep(parts):
    """These parts are already low; the Meadow kit's decimation leaves them alone."""
    return {name: 1 for name in parts}


PIECES = (
    ("Spruce", kit.spruce, 0, {"Flared": 1}),
    ("Pine", kit.grouped("Upland pine", pine), 0, keep(PINE_PARTS)),
    ("OakA", kit.scenery("oak", 0), 0, {"Flattened": .62, "Rounded": 1}),
    ("Bush", kit.scenery("bush"), 0, {"Low": .55}),
    ("Gorse", kit.grouped("Gorse", gorse), 0, keep(GORSE_PARTS)),
    ("Rock", kit.grouped("Mossy boulder", kit.rock), 0,
     {"Weathered": .42, "Shale": .42, "Moss": .3}),
    ("Boulder", kit.grouped("Limestone boulder", boulder), 0, keep(BOULDER_PARTS)),
    ("Outcrop", kit.grouped("Limestone outcrop", outcrop), 0, keep(OUTCROP_PARTS)),
    ("Crag", kit.grouped("Limestone crag", crag), 0, keep(CRAG_PARTS)),
    ("Cairn", kit.grouped("Cairn", cairn), 0, keep(CAIRN_PARTS)),
    ("Cave", kit.cave, 0, {"Shale": .8, "Tunnel": .5, "Moss": .4}),
    # The builders put the door on -Y; a quarter turn puts it on -X.
    ("Cottage", kit.scenery("cottage"), -math.pi/2, {}),
    ("HouseA", kit.house(.90, GRITSTONE), -math.pi/2, {}),
    ("HouseB", kit.house(.76, FIELDSTONE), -math.pi/2, {}),
    ("Fence", None, 0, {"Oak gatepost": .6, "Split rail": .6, "Pale": .35}),
)
BOX_CENTRED = ("Bush", "Gorse", "Rock", "Boulder", "Outcrop", "Crag", "Cairn", "Cave", "Fence")


def main():
    kit.PIECES = PIECES
    kit.BOX_CENTRED = BOX_CENTRED
    kit.DEFAULT_OUT = OUT
    kit.main()


if __name__ == "__main__":
    main()
