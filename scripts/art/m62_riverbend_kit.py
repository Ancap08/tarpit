"""Milestone 62: Riverbend scenery kit as one binary glTF.

Run inside Blender 4.5 from the repo root:

  Blender -b --factory-startup -P scripts/art/m62_riverbend_kit.py -- [--out FILE]
          [--preview PNG] [--closeups] [--report JSON]

builds every piece, joins each into one vertex-coloured mesh and writes
assets/art-3d/riverbend-kit.glb.

  Blender -b --factory-startup -P scripts/art/m62_riverbend_kit.py -- --check FILE
          --preview PNG [--closeups]

imports an exported file into an empty scene and renders the same preview.

The assembly, export, check and preview are the Meadow kit's own
(m60_meadow_kit.py), imported as a module; this file only adds the river
pieces and sets the kit's piece table and output path.
"""

import math
import sys
from math import cos, pi, sin
from pathlib import Path

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import m60_meadow_kit as kit
import meadow

TAU = 2 * pi
DEFAULT_OUT = HERE.parents[1] / "assets/art-3d/riverbend-kit.glb"

# A moss-green roof for the larger house; the smaller one takes the Meadow
# kit's blue slate. The Cottage keeps its red roof as the exit landmark.
MOSS = {"#C16749": "#6F8550", "#DF8456": "#869B60", "#B4543F": "#627A49",
        "#D67650": "#7C9258", "#E39461": "#97A86C", "#A74737": "#56693F",
        "#F6D8A5": "#EFE2C4", "#437776": "#8A4B33", "#385653": "#5E3324"}


# ---------------------------------------------------------------- new pieces

def ribbon(name, sections, color):
    """A hanging or standing sheet through (centre, half-width vector) pairs."""
    verts = []
    for (x, y, z), (wx, wy, wz) in sections:
        verts += [(x - wx, y - wy, z - wz), (x + wx, y + wy, z + wz)]
    faces = [(2*i, 2*i + 1, 2*i + 3, 2*i + 2) for i in range(len(sections) - 1)]
    return meadow.mesh(name, verts, faces, color)


def willow():
    bark = "#6B5F4A"
    meadow.twig("Leaning willow trunk", (0, 0, 0), (.17, .04, .62), .155, .10, bark)
    for a in (.4, 2.5, 4.4):
        meadow.twig("Willow root flare", (.17*cos(a), .17*sin(a), .01), (.02, 0, .16),
                    .035, .07, bark, 6)
    domes = ((.10, .02, 1.02, .46, "#8AA079"), (-.30, .12, .93, .38, "#7E9670"),
             (.46, -.06, .95, .38, "#94A983"), (.08, .38, .91, .35, "#869D76"),
             (.04, -.36, .92, .36, "#7A926C"))
    for k, (x, y, z, r, color) in enumerate(domes):
        meadow.twig("Willow bough", (.15, .035, .55), (x*.8, y*.8, z - .08), .055, .03, bark, 6)
        meadow.peb("Willow dome", (x, y, z), (r, r*.9, r*.5), color, k*1.3)
    fronds = ("#9FB28C", "#8DA27B", "#AAB995", "#7F9670")
    for ring, (count, radius, top, length) in enumerate(((34, .58, 1.10, .80), (14, .36, 1.02, .62))):
        for k in range(count):
            a = TAU*k/count + ring*.13 + .05*sin(k*2.7)
            r0 = radius + .05*sin(k*1.9 + ring)
            drop = length*(1 + .16*sin(k*3.1 + 1))
            tx, ty = -sin(a), cos(a)
            sections = []
            # Each frond leaves the crown shoulder, arches out, then hangs.
            for s in range(6):
                t = s / 5
                r = r0 + .24*sin(pi*min(t*1.6, 1)/2)
                w = .055*(1 - .78*t)
                sway = .03*sin(k + t*2)
                sections.append(((.07 + r*cos(a) + sway*tx, r*sin(a) + sway*ty, top - drop*t**1.3),
                                 (w*tx, w*ty, 0)))
            ribbon("Hanging willow frond", sections, fronds[(k + ring) % len(fronds)])


def reeds():
    blades = ("#6E8A4C", "#8A9C55", "#5F7A45", "#A3A762")
    for k in range(12):
        a = k*2.4
        r = .035 + .02*(k % 3)
        bx, by = r*cos(a), r*sin(a)
        h = .36 + .07*((k*5) % 4)
        lean = .10 + .04*(k % 2)
        tx, ty = -sin(a), cos(a)
        sections = []
        for s, (t, w) in enumerate(((0, .016), (.55, .011), (1, .001))):
            out = lean*t*t
            sections.append(((bx + out*cos(a), by + out*sin(a), h*t), (w*tx, w*ty, 0)))
        ribbon("Reed blade", sections, blades[k % len(blades)])
    for k, (x, y, h) in enumerate(((.02, .01, .58), (-.05, .04, .50), (.05, -.05, .46))):
        lean = (.03*cos(k*2.1), .03*sin(k*2.1))
        top = (x + lean[0], y + lean[1], h + .14)
        verts = [(x + .008*cos(TAU*i/3), y + .008*sin(TAU*i/3), 0) for i in range(3)]
        verts += [(top[0] + .005*cos(TAU*i/3), top[1] + .005*sin(TAU*i/3), top[2]) for i in range(3)]
        meadow.mesh("Cattail stem", verts, [(2, 1, 0), (3, 4, 5), (0, 1, 4, 3), (1, 2, 5, 4),
                                            (2, 0, 3, 5)], "#7C8A4E")
        f = h / top[2]
        meadow.ringbody("Cattail head", (x + lean[0]*f, y + lean[1]*f, h),
                        ((0, .016, .016, 0, 0), (.02, .028, .028, 0, 0),
                         (.115, .028, .028, 0, 0), (.135, .016, .016, 0, 0)),
                        ("#6B4630", "#5E3D2A", "#74502F")[k], sides=6, wobble=.03)


def bank_stone():
    stones = ((0, 0, .17, .14, .20, "#4E5A58"), (.20, .05, .12, .10, .12, "#5B6663"),
              (-.18, -.03, .12, .09, .10, "#465150"), (.04, -.15, .10, .08, .07, "#626B64"))
    for k, (x, y, rx, ry, h, color) in enumerate(stones):
        stone = meadow.ringbody("Wet river stone", (0, 0, 0), (
            (0, rx*.85, ry*.85, 0, 0), (h*.45, rx, ry, rx*.04, 0),
            (h*.85, rx*.74, ry*.70, rx*.06, 0), (h, rx*.34, ry*.30, rx*.05, 0)),
            color, sides=7, wobble=.07)
        stone.location = (x, y, 0)
        stone.rotation_euler.z = k*1.7
    for x, y, z, l in ((-.02, .02, .201, .05), (.21, .05, .121, .035)):
        meadow.mesh("Wet stone sheen", [(x - l, y - .012, z), (x + l, y - .02, z),
                                        (x + l*.8, y + .014, z), (x - l*.7, y + .02, z)],
                    [(0, 1, 2, 3)], "#9AA8A4")


def lily():
    pads = ((0, 0, .15, .5, "#557F48"), (.24, .08, .11, 2.2, "#6B9353"),
            (-.20, .10, .10, 4.1, "#4F7A45"), (.06, -.22, .10, 1.2, "#5E8A4C"),
            (-.15, -.15, .08, 3.3, "#47703F"))
    for k, (x, y, r, notch, color) in enumerate(pads):
        z = .0012*k
        verts = [(x, y, z)]
        for i in range(9):
            a = notch + .35 + (TAU - .7)*i/8
            rr = r*(1 + .04*sin(3*a + k))
            verts.append((x + rr*cos(a), y + rr*sin(a), z + .003))
        meadow.mesh("Lily pad", verts, [(0, i, i + 1) for i in range(1, 9)], color)
    fx, fy, fz = .015, .01, .006
    for i in range(6):
        a = TAU*i/6 + .3
        meadow.leaf("Lily petal", (fx, fy, fz), .065, .022, a, .028,
                    ("#F6EEF0", "#F0DCE4")[i % 2])
    meadow.mesh("Lily heart", [(fx - .015, fy - .012, fz + .01), (fx + .016, fy - .01, fz + .01),
                               (fx, fy + .017, fz + .01), (fx, fy, fz + .03)],
                [(0, 1, 3), (1, 2, 3), (2, 0, 3), (2, 1, 0)], "#E9C24F")


# Bridge proportions: length : width : height to rail top = 128 : 54 : 9.
BRIDGE = (1.28, .54, .09)


def bridge():
    length, width, height = BRIDGE
    half_l, half_w = length / 2, width / 2
    planks = ("#9A7148", "#A97E52", "#8C6640", "#B38A5C")
    count, size = 14, .084
    step = (length - size) / (count - 1)
    for i in range(count):
        x = -half_l + size/2 + i*step
        y_len = width - .07 - .012*(1 + sin(i*2.3))
        thick = .011 + .0015*(1 + sin(i*1.7)) / 2
        meadow.box("Deck plank", (x, .006*sin(i*3.1), thick/2), (size, y_len, thick),
                   planks[i % len(planks)], 0)
    beam, post_w = .028, .028
    y_edge = half_w - beam/2
    for side in (-1, 1):
        meadow.box("Side stringer", (0, side*y_edge, .0065), (length, beam, .013), "#7A5A3C", 0)
        for x in (-.60, -.30, 0, .30, .60):
            meadow.box("Rail post", (x, side*y_edge, (height - .006)/2),
                       (post_w, post_w - .004, height - .006), "#6E4E36", 0)
        meadow.box("Hand rail", (0, side*y_edge, height - .009), (1.20 + post_w, beam, .018),
                   "#86603F", 0)


# ---------------------------------------------------------------- kit table

PIECES = kit.PIECES[:7] + (
    kit.PIECES[7],                                     # Cottage, unchanged
    ("HouseA", kit.house(.90, MOSS), -math.pi/2, {}),
    ("HouseB", kit.house(.76, kit.SLATE), -math.pi/2, {}),
) + kit.PIECES[10:] + (
    ("Willow", kit.grouped("Weeping willow", willow), 0,
     {"Willow dome": .55, "Hanging": 1, "Leaning": .8}),
    ("Reeds", kit.grouped("Reed clump", reeds), 0, {"Reed": 1, "Cattail": 1}),
    ("BankStone", kit.grouped("Bank stones", bank_stone), 0, {"Wet": 1}),
    ("Lily", kit.grouped("Lily pads", lily), 0, {"Lily": 1}),
    ("Bridge", kit.grouped("Plank bridge", bridge), 0, {"": 1}),
)
BOX_CENTRED = kit.BOX_CENTRED + ("Reeds", "BankStone", "Lily", "Bridge")


def main():
    kit.PIECES = PIECES
    kit.BOX_CENTRED = BOX_CENTRED
    kit.DEFAULT_OUT = DEFAULT_OUT
    kit.main()


if __name__ == "__main__":
    main()
