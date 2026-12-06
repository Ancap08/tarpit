"""Milestone 63: the Guard and the Barricade, built by script in the style of the bold archer.

The Guards special puts four foot soldiers across the road for a while; the
Barricade special lays a timber barrier across it. These are the 3D forms
of the two, drawn in 2D by src/game/draw/guards.ts and barricade.ts.

The Guard keeps the archer's and the Musketeer's skeleton, proportions, rest
pose, material and the weight of their shapes: big, few masses, a dark or
strongly coloured body and bright trim. What makes him a guard at 60-110 px
from a high three-quarter camera: a bright pale-steel helmet with a tall
scarlet crest from brow to nape, a royal blue surcoat with a broad cream
cross on chest and back and gold edging, dark slate legs and pale boot
cuffs, a large round royal blue shield with a wide cream rim and a steel
boss on the left arm, and a spear 1.9 long and about twice as thick as a
real one (amber shaft, big pale-steel leaf head, a scarlet tassel).

The body bones are the archer's 18. A Spear bone (child of the right hand)
and a Shield bone (child of the left forearm) carry the two props; both are
keyed with location and rotation, so either can leave the hand (the Fall).

The Barricade is a rigid node: three X trestles joined by a heavy beam,
sharpened stakes pointing toward +Y (the enemy) at 35 degrees, iron bands
and pale bolt heads, in the barricade.ts woods pushed to the saturation of
the archer platform. BarricadeBroken is the same barrier smashed flat.

Run headless (Blender 4.5 LTS):

    Blender -b --factory-startup -P scripts/art/m63_guard.py -- --out FILE.glb
        [--preview DIR]            also render preview stills of the built scene
        [--reimport FILE.glb]      instead of building: import a .glb and render
                                   from it into --preview DIR: Strike frame 5,
                                   the two barricades on the road, four guards
                                   placed as the game places them, and the
                                   archer, Musketeer and Guard side by side
        [--archer FILE.glb]        with --reimport (default assets/art-3d/longbow-archer.glb)
        [--musketeer FILE.glb]     with --reimport (default assets/art-3d/musketeer.glb)

Blender space: Z up, the guard faces +Y (the enemy), feet on Z=0, 1.75 units
tall to the top of the head (the crest stands above). The Barricade spans X
(it lies across a road running along Y), centred on the origin, on Z=0.
The rest pose is a T-pose facing +Y; every pose is solved in this script
(forward kinematics for the trunk, two-bone IK for arms and legs, the hands
held to points on the spear and shield) and baked to one key per frame, so
the build is deterministic and has no constraints. Shared code (mesh
builder, material, IK helpers, export, preview stage) is imported from
m63_musketeer.py, which builds nothing on import.
"""

import math
import os
import sys

import bpy
from mathutils import Matrix, Quaternion, Vector

sys.dont_write_bytecode = True   # leave no __pycache__ in the repo
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from m63_musketeer import (  # noqa: E402
    Geo, about, aim_camera, aim_delta, basis, clear_scene, clip_named, ease,
    export, imported, material, rgb, rot, setup_stage, show, two_bone,
)

FPS = 60
# One frame is one sim tick. A clip of N frames has N + 1 keys (0..N) and
# lasts N/60 s, as the archer's and the Musketeer's do.
IDLE_FRAMES, STRIKE_FRAMES, FALL_FRAMES, LEAVE_FRAMES = 120, 14, 28, 36

# Palette. Same reasoning as the archer (m61b_archer.py): the ground is mid
# green grass and a light tan road, warm by day and dim blue by night, so
# the body is strongly coloured and the trim light and saturated. The
# surcoat is a royal blue, clearly bluer and brighter than the Musketeer's
# navy, and the helmet is the brightest mass on the figure.
SURCOAT = "#2A55C8"       # surcoat, front and back
SURCOAT_DK = "#1E3E9A"    # sides under the arms and the shoulder yoke, a step darker
SLEEVE = "#3060D2"        # sleeves, a step lighter so the arms read on the body
TRIM = "#FFC93C"          # gold: hem, collar, armholes, brow band, crest holder
CREAM = "#F4E4BC"         # cross, shield rim, boot cuffs
SCARLET = "#FF4A2E"       # crest, spear tassel
SCARLET_DK = "#D2341E"
STEEL = "#E4ECF2"         # helmet, spear head, shield boss: bright pale steel
STEEL_DK = "#AEB9C2"      # cheek guards, bracers
SKIN = "#EDAD80"
LEG = "#262C38"           # dark slate hose
BOOT = "#3E2418"
BOOT_CUFF = "#F4E4BC"
BELT = "#4E2A1E"
GLOVE = "#9A5A2C"
SHAFT = "#F7A436"         # warm amber spear shaft
SHAFT_DK = "#C9772A"
SHIELD = "#2A55C8"        # shield field: the surcoat's royal blue
SHIELD_BACK = "#5A3A24"   # the shield's wooden back
# Barricade woods: barricade.ts WOOD #986338, LIGHT_WOOD #e2b779,
# DARK_WOOD #42291c, IRON #343438, BOLT #d9d2b8, pushed to the saturation
# of the archer platform (DECK #A9683D, BRACE #CB8549).
WOOD = "#AE6430"
WOOD2 = "#93512A"         # trestles, a step darker than the beam
LIGHT_WOOD = "#F6C878"    # cut ends, sharpened points, splinters
DARK_WOOD = "#4A2716"     # feet blocks, shadowed undersides
IRON = "#34343C"
BOLT = "#ECE3C4"

V = Vector


# ---------------------------------------------------------------- skeleton
# The 18 body bones are the archer's, joint for joint.

HIP_Z, ANKLE_Z = .90, .09
SHO = V((.19, 0, 1.42))
ELB = V((.47, 0, 1.42))
WRI = V((.72, 0, 1.42))
HAND_LEN = .065           # wrist to the middle of the fist

# The spear, in its own frame: origin at the butt, +Y along the shaft to the
# point, +Z the flat of the leaf (the leaf is wide along X).
SPEAR_LEN = 1.9
SOCKET_Y = 1.58
GRIP = .62                # the right fist this far up the shaft on guard
# Rest: the spear lies in the right hand, level, along +Y.
SP0 = V((WRI.x + HAND_LEN, -GRIP, 1.42))

# The shield, in its own frame: origin at the centre of the disc, +Y the
# face, the grip behind it.
SH_R = .275
SH_GRIP = V((0, -.085, 0))
# Rest: the shield on the left fist, face toward +Y.
SH0 = V((-(WRI.x + HAND_LEN), .085, 1.42))


def _bones():
    b = [
        ("Root", None, V((0, 0, 0)), V((0, .2, 0))),
        ("Hips", "Root", V((0, 0, .95)), V((0, 0, 1.08))),
        ("Spine", "Hips", V((0, 0, 1.08)), V((0, 0, 1.25))),
        ("Chest", "Spine", V((0, 0, 1.25)), V((0, 0, 1.46))),
        ("Neck", "Chest", V((0, 0, 1.46)), V((0, 0, 1.54))),
        ("Head", "Neck", V((0, 0, 1.54)), V((0, 0, 1.75))),
    ]
    for side, sx in (("L", -1), ("R", 1)):
        def p(v):
            return V((sx * v.x, v.y, v.z))
        b += [
            (f"UpperArm.{side}", "Chest", p(SHO), p(ELB)),
            (f"ForeArm.{side}", f"UpperArm.{side}", p(ELB), p(WRI)),
            (f"Hand.{side}", f"ForeArm.{side}", p(WRI), p(WRI + V((.11, 0, 0)))),
            (f"Thigh.{side}", "Hips", V((sx*.095, 0, HIP_Z)), V((sx*.095, 0, .50))),
            (f"Shin.{side}", f"Thigh.{side}", V((sx*.095, 0, .50)), V((sx*.095, 0, ANKLE_Z))),
            (f"Foot.{side}", f"Shin.{side}", V((sx*.095, 0, ANKLE_Z)), V((sx*.095, .15, .02))),
        ]
    b += [
        ("Spear", "Hand.R", SP0 + V((0, GRIP, 0)), SP0 + V((0, GRIP + .2, 0))),
        ("Shield", "ForeArm.L", SH0.copy(), SH0 + V((0, .2, 0))),
    ]
    return b


BONES = _bones()
HEAD = {name: head for name, _, head, _ in BONES}
TAIL = {name: tail for name, _, _, tail in BONES}
PARENT = {name: parent for name, parent, _, _ in BONES}
LOC_BONES = ("Hips", "Spear", "Shield")


# ---------------------------------------------------------------- geometry

# Surcoat outline: (z, half-width along X, half-depth along Y), hem to collar.
COAT_PROFILE = [(.62, .238, .182), (.70, .224, .168), (.82, .206, .152), (.92, .19, .138),
                (1.05, .172, .124), (1.17, .186, .128), (1.27, .212, .137),
                (1.38, .222, .142), (1.45, .172, .112), (1.49, .07, .07)]


def coat_r(z):
    for (z0, x0, y0), (z1, x1, y1) in zip(COAT_PROFILE, COAT_PROFILE[1:]):
        if z <= z1:
            t = min(max((z - z0) / (z1 - z0), 0), 1)
            return x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
    return COAT_PROFILE[-1][1], COAT_PROFILE[-1][2]


def on_coat(a_deg, z, out=.012):
    """Point on the surcoat at angle a (90 = front, +Y) and height z, `out`
    beyond it, and the outward normal there."""
    rx, ry = coat_r(z)
    a = math.radians(a_deg)
    p = V((rx * math.cos(a), ry * math.sin(a), z))
    n = V((math.cos(a) / rx, math.sin(a) / ry, 0)).normalized()
    return p + n * out, n


def body_weights(z):
    if z < .98:
        return {"Hips": 1}
    if z < 1.12:
        return {"Hips": .5, "Spine": .5}
    if z < 1.22:
        return {"Spine": 1}
    if z < 1.31:
        return {"Spine": .5, "Chest": .5}
    return {"Chest": 1}


def strap(g, path, color, width=.034, thick=.011, out=.012):
    """A flat band lying on the surcoat along [(angle, z), ...]."""
    secs = []
    for a, z in path:
        p, n = on_coat(a, z, out)
        secs.append((p, thick, width, body_weights(z)))
    ref = secs[len(secs) // 2][0].copy()
    ref.z = 0
    g.loft(secs, color, sides=4, ref=ref)


def build_figure_geo():
    g = Geo()
    hips, chest, head = {"Hips": 1}, {"Chest": 1}, {"Head": 1}

    # Legs: dark slate hose, brown boots with a wide pale cuff below the knee.
    for side, sx in (("L", -1), ("R", 1)):
        x = sx * .095
        shin = {f"Shin.{side}": 1}
        g.capsule((x, 0, HIP_Z), (x, 0, .50), .1, .078, LEG, {f"Thigh.{side}": 1})
        g.capsule((x, 0, .46), (x, 0, ANKLE_Z), .086, .08, BOOT, shin)
        g.loft([((x, 0, .36), .092, .092), ((x, 0, .40), .11, .11), ((x, 0, .46), .12, .12)],
               BOOT_CUFF, shin, axis=(0, 0, 1), caps=(False, True))
        g.loft([((x, -.095, .04), .046, .04), ((x, -.055, .065), .076, .065),
                ((x, .06, .055), .076, .055), ((x, .155, .04), .07, .04),
                ((x, .215, .028), .046, .024)],
               BOOT, {f"Foot.{side}": 1}, axis=(0, 1, 0))

    # Royal blue surcoat to mid-thigh, gold hem, darker sides.
    sides = 12
    secs = []
    for z, rx, ry in COAT_PROFILE:
        secs.append(((0, 0, z), rx, ry, body_weights(z)))
    g.loft(secs, SURCOAT, sides=sides, axis=(0, 0, 1))
    g.loft([((0, 0, .605), .248, .192), ((0, 0, .665), .238, .182)], TRIM, hips, sides=sides,
           axis=(0, 0, 1), caps=(True, False))
    # Broad cream cross, front and back.
    for a in (90, 270):
        strap(g, [(a, .67), (a, .90), (a, 1.12), (a, 1.30), (a, 1.43)], CREAM,
                  width=.05, thick=.008, out=.006)
        strap(g, [(a - 42, 1.24), (a - 21, 1.24), (a, 1.24), (a + 21, 1.24), (a + 42, 1.24)],
              CREAM, width=.045, thick=.008, out=.008)
    # Dark leather belt with a gold buckle.
    g.loft([((0, 0, .975), .186, .14), ((0, 0, 1.02), .19, .143), ((0, 0, 1.065), .182, .136)],
           BELT, {"Hips": .5, "Spine": .5}, sides=sides, axis=(0, 0, 1))
    p, _ = on_coat(90, 1.02, .022)
    g.box(p, (.075, .03, .06), TRIM, {"Hips": .5, "Spine": .5})

    # Shoulder yoke in the darker blue with a gold edge, a gold collar.
    g.loft([((0, 0, 1.30), .275, .175), ((0, 0, 1.38), .28, .178),
            ((0, 0, 1.45), .25, .16), ((0, 0, 1.51), .19, .13),
            ((0, 0, 1.555), .10, .095, {"Chest": .5, "Neck": .5})],
           SURCOAT_DK, chest, sides=sides, axis=(0, 0, 1))
    g.loft([((0, 0, 1.285), .288, .186), ((0, 0, 1.322), .285, .183)], TRIM, chest,
           sides=sides, axis=(0, 0, 1), caps=(True, False))
    g.loft([((0, 0, 1.50), .17, .125), ((0, 0, 1.56), .105, .1, {"Chest": .5, "Neck": .5})],
           TRIM, chest, sides=sides, axis=(0, 0, 1), caps=(False, False))
    # Cross bars over the yoke, so the cross reads from above.
    for a in (90, 270):
        y = math.sin(math.radians(a))
        g.loft([((0, y * .176, 1.30), .05, .012), ((0, y * .178, 1.38), .05, .012),
                ((0, y * .161, 1.45), .05, .012), ((0, y * .132, 1.505), .045, .012)],
               CREAM, chest, sides=4, ref=(1, 0, 0))

    # Neck and the archer's big head.
    g.capsule((0, 0, 1.44), (0, 0, 1.55), .056, .054, SKIN, {"Neck": 1})
    g.ellipsoid((0, .015, 1.655), (0, 0, 1), .135, .112, .118, SKIN, head, sides=10,
                steps=(-78, -48, -18, 12, 42, 72))
    g.box((0, .135, 1.625), (.03, .03, .05), "#D08A62", head)        # nose

    # Helmet: a bright steel dome down to the brow, gold brow band, cheek
    # guards, a flared neck guard, a nasal, and a tall scarlet crest from
    # brow to nape on a gold holder.
    hc = V((0, .005, 1.655))
    g.ellipsoid(hc, (0, 0, 1), .175, .146, .152, STEEL, head, sides=14,
                steps=(0, 22, 44, 64, 82))
    g.loft([(hc + V((0, 0, -.004)), .152, .158), (hc + V((0, 0, .032)), .15, .156)],
           TRIM, head, sides=14, axis=(0, 0, 1), caps=(False, False))
    for sx in (-1, 1):
        g.loft([((sx * .14, .04, 1.66), .02, .055), ((sx * .136, .045, 1.58), .018, .045),
                ((sx * .118, .055, 1.53), .016, .03)],
               STEEL_DK, head, sides=4, ref=(1, 0, 0), smooth=False)
    g.loft([((0, -.13, 1.665), .15, .03), ((0, -.16, 1.58), .15, .025),
            ((0, -.19, 1.52), .14, .02)], STEEL, head, sides=6, ref=(1, 0, 0), smooth=False)
    g.box((0, .158, 1.625), (.028, .018, .075), STEEL, head)
    arc = []
    for k, deg in enumerate((22, 50, 80, 110, 140, 168, 188)):
        a = math.radians(deg)
        r = .17 + (.04, .085, .115, .125, .115, .08, .035)[k]
        arc.append((hc + V((0, r * math.cos(a) * .95, r * math.sin(a) + .01)),
                    (.028, .036, .04, .04, .038, .032, .018)[k],
                    (.03, .075, .11, .12, .11, .075, .03)[k]))
    g.loft(arc, SCARLET, head, sides=6, ref=(1, 0, 0),
           cols=(SCARLET_DK, SCARLET, SCARLET, SCARLET, SCARLET, SCARLET, SCARLET_DK))
    g.loft([(hc + V((0, .12, .12)), .03, .02), (hc + V((0, 0, .18)), .03, .02),
            (hc + V((0, -.125, .12)), .03, .02)], TRIM, head, sides=4, ref=(1, 0, 0),
           smooth=False)

    # Arms: blue sleeves with a gold band at the shoulder, steel bracers,
    # chunky leather gloves.
    for side, sx in (("L", -1), ("R", 1)):
        def p(v):
            return V((sx * v.x, v.y, v.z))
        fore = {f"ForeArm.{side}": 1}
        g.capsule(p(SHO), p(ELB), .08, .07, SLEEVE, {f"UpperArm.{side}": 1}, ref=(0, 0, 1))
        g.loft([(p(SHO + V((.03, 0, 0))), .088, .088), (p(SHO + V((.075, 0, 0))), .088, .088)],
               TRIM, {f"UpperArm.{side}": 1}, ref=(0, 0, 1), caps=(False, False))
        g.capsule(p(ELB), p(WRI), .066, .06, SLEEVE, fore, ref=(0, 0, 1))
        g.loft([(p(WRI - V((.0, 0, 0))), .074, .074), (p(WRI - V((.15, 0, 0))), .084, .084)],
               STEEL_DK, fore, ref=(0, 0, 1))
        g.ellipsoid(p(WRI + V((.062, 0, 0))), (sx, 0, 0), .076, .058, .064, GLOVE,
                    {f"Hand.{side}": 1}, ref=(0, 1, 0), steps=(-70, -35, 0, 35, 70))

    spear_geo(g)
    shield_geo(g)
    return g


def spear_geo(g):
    """The spear at rest in the right hand (frame origin at SP0): an amber
    shaft twice as thick as a real one, a gold socket ring, a scarlet tassel
    and a big pale-steel leaf head."""
    w = {"Spear": 1}

    def P(x, y, z):
        return SP0 + V((x, y, z))
    g.loft([(P(0, 0, 0), .034, .034), (P(0, .05, 0), .034, .034)], STEEL_DK, w, sides=6,
           ref=(1, 0, 0))
    g.loft([(P(0, .05, 0), .03, .03), (P(0, .55, 0), .03, .03), (P(0, .70, 0), .031, .031),
            (P(0, SOCKET_Y, 0), .027, .027)], SHAFT, w, sides=6, ref=(1, 0, 0),
           cols=(SHAFT_DK, SHAFT, SHAFT, SHAFT))
    g.loft([(P(0, SOCKET_Y - .1, 0), .036, .036), (P(0, SOCKET_Y - .06, 0), .038, .038)],
           TRIM, w, sides=6, ref=(1, 0, 0))
    g.loft([(P(0, SOCKET_Y - .05, 0), .032, .032), (P(0, SOCKET_Y + .045, 0), .026, .026)],
           STEEL_DK, w, sides=6, ref=(1, 0, 0))
    g.loft([(P(0, SOCKET_Y + .04, 0), .024, .02), (P(0, SOCKET_Y + .10, 0), .066, .026),
            (P(0, SOCKET_Y + .17, 0), .074, .024), (P(0, SOCKET_Y + .25, 0), .042, .016),
            (P(0, SPEAR_LEN, 0), .003, .003)], STEEL, w, sides=4, ref=(1, 0, 0), smooth=False)
    # Tassel: two scarlet tails hanging from under the socket ring.
    for sx in (-1, 1):
        g.loft([(P(sx * .02, SOCKET_Y - .08, -.03), .022, .016),
                (P(sx * .045, SOCKET_Y - .14, -.10), .02, .012),
                (P(sx * .05, SOCKET_Y - .19, -.15), .008, .006)],
               SCARLET, w, sides=4, ref=(0, 1, 0))


def shield_geo(g):
    """The round shield at rest on the left fist (frame origin at SH0): a
    royal blue field, a wide cream rim, a big steel boss with a gold ring,
    a wooden back and a grip."""
    w = {"Shield": 1}

    def P(x, y, z):
        return SH0 + V((x, y, z))
    n = 18
    g.loft([(P(0, -.03, 0), .20, .20), (P(0, -.032, 0), SH_R - .01, SH_R - .01),
            (P(0, -.012, 0), SH_R + .008, SH_R + .008)], SHIELD_BACK, w, sides=n,
           axis=(0, 1, 0), caps=(True, False), ref=(1, 0, 0))
    g.loft([(P(0, -.012, 0), SH_R + .008, SH_R + .008), (P(0, .016, 0), SH_R + .004, SH_R + .004),
            (P(0, .032, 0), SH_R - .022, SH_R - .022), (P(0, .04, 0), SH_R - .08, SH_R - .08)],
           CREAM, w, sides=n, axis=(0, 1, 0), caps=(False, False), ref=(1, 0, 0))
    g.loft([(P(0, .04, 0), SH_R - .08, SH_R - .08), (P(0, .052, 0), .12, .12),
            (P(0, .056, 0), .085, .085)], SHIELD, w, sides=n, axis=(0, 1, 0),
           caps=(False, True), ref=(1, 0, 0))
    g.loft([(P(0, .05, 0), .088, .088), (P(0, .066, 0), .086, .086)], TRIM, w, sides=12,
           axis=(0, 1, 0), caps=(False, False), ref=(1, 0, 0))
    g.ellipsoid(P(0, .06, 0), (0, 1, 0), .06, .07, .07, STEEL, w, sides=10,
                steps=(0, 30, 58, 82), ref=(1, 0, 0))
    # Grip bar behind the boss, on which the fist closes.
    g.loft([(P(-.07, -.03, 0), .016, .016), (P(-.07, -.075, 0), .016, .016),
            (P(.07, -.075, 0), .016, .016), (P(.07, -.03, 0), .016, .016)],
           BELT, w, sides=4, ref=(0, 0, 1))


# -------------------------------------------------------------- barricade

def _square(a, b, r, up):
    """Corners of a square section of half-size r round a->b, one pair of
    faces square to `up`."""
    a, b = V(a), V(b)
    d = (b - a).normalized()
    u = V(up) - d * V(up).dot(d)
    if u.length < 1e-6:
        u = V((1, 0, 0)) - d * d.x
    u.normalize()
    v = d.cross(u)
    offs = [u * r + v * r, -u * r + v * r, -u * r - v * r, u * r - v * r]
    return d, [a + o for o in offs], [b + o for o in offs]


def _quad(g, pts, color, w=None):
    col = rgb(color)
    g.face([g.vert(p, col, w) for p in pts], False)


def timber(g, a, b, r, color, end=LIGHT_WOOD, up=(0, 0, 1)):
    """A square timber from a to b: four flat sides, light cut ends."""
    d, ra, rb = _square(a, b, r, up)
    for i in range(4):
        j = (i + 1) % 4
        _quad(g, (ra[i], ra[j], rb[j], rb[i]), color)
    _quad(g, list(reversed(ra)), end)
    _quad(g, rb, end)


def stake(g, a, b, r, color=WOOD, point=.16, up=(0, 0, 1)):
    """A sharpened stake from butt a to point b; the cut point and the butt
    are light."""
    a, b = V(a), V(b)
    L = (b - a).length
    d, ra, rb = _square(a, a + (b - a) * ((L - point) / L), r, up)
    for i in range(4):
        j = (i + 1) % 4
        _quad(g, (ra[i], ra[j], rb[j], rb[i]), color)
        _quad(g, (rb[i], rb[j], b), LIGHT_WOOD)
    _quad(g, list(reversed(ra)), LIGHT_WOOD)


def band(g, centre, axis, r, width=.05, up=(0, 0, 1)):
    """An iron band round a timber, a pale bolt head on its top and front."""
    c, ax = V(centre), V(axis).normalized()
    timber(g, c - ax * width / 2, c + ax * width / 2, r, IRON, end=IRON, up=up)
    d, _, _ = _square(c - ax, c + ax, r, up)
    u = V(up) - d * V(up).dot(d)
    u.normalize()
    v = d.cross(u)
    g.box(c + u * (r + .01), (.042, .042, .03), BOLT)
    g.box(c + v * (r + .01) if v.y > 0 else c - v * (r + .01), (.042, .03, .042), BOLT)


STAKE_DEG = 35
BEAM_Z = .46
TRESTLE_X = (-.6, 0, .6)
STAKE_X = (-.66, -.40, -.13, .13, .40, .66)


def build_barricade_geo():
    """Three X trestles across X, a heavy beam in their crotches, six
    sharpened stakes through the beam toward +Y at 35 degrees."""
    g = Geo()
    s, c = math.sin(math.radians(STAKE_DEG)), math.cos(math.radians(STAKE_DEG))
    for x in TRESTLE_X:
        # Each trestle is two timbers crossing at the beam, legs on the ground.
        for sy in (-1, 1):
            foot = V((x, sy * .17, .03))
            top = V((x, -sy * .15, .80))
            stake(g, foot, top, .044, WOOD2, point=.13, up=(1, 0, 0))
            g.box((x, sy * .17, .025), (.13, .1, .05), DARK_WOOD)
        band(g, (x, 0, BEAM_Z), (1, 0, 0), .08, .085)
    # The beam: heavy, square, a step proud of the trestles each side.
    timber(g, (-.75, 0, BEAM_Z), (.75, 0, BEAM_Z), .07, WOOD)
    # A dark under-rail low down at the back for weight.
    timber(g, (-.66, -.14, .14), (.66, -.14, .14), .032, DARK_WOOD, end=WOOD)
    # Stakes pass through the beam and point at the enemy.
    d = V((0, c, s))
    for k, x in enumerate(STAKE_X):
        x = x if abs(x) < .7 else math.copysign(.69, x)
        lean = -.04 if k % 2 else .04
        butt = V((x, 0, BEAM_Z)) - d * .2 + V((0, 0, lean))
        tip = V((x, 0, BEAM_Z)) + d * .38 + V((0, 0, lean))
        stake(g, butt, tip, .04, point=.24)
    return g


def build_broken_geo():
    """The barrier smashed: the beam in two pieces lying on the ground at
    angles with splintered ends, the trestles flat, the stakes scattered."""
    g = Geo()

    def lying(a, b, r, color, end=LIGHT_WOOD):
        a, b = V((a[0], a[1], r + .01)), V((b[0], b[1], r + .01))
        timber(g, a, b, r, color, end=end)

    # Beam halves, each with a jagged light break.
    for p0, p1, k in (((-.74, -.06), (-.06, .07), 1), ((.72, .02), (.04, -.12), -1)):
        lying(p0, p1, .066, WOOD)
        a, b = V((p1[0], p1[1], .076)), V((p0[0], p0[1], .076))
        dv = (b - a).normalized()
        side = V((-dv.y, dv.x, 0))
        for j, (off, ln) in enumerate(((-.03, .11), (.035, .07))):
            base = a + side * off
            g.loft([(base, .022, .03), (base - dv * ln + V((0, 0, .02 * j)), .004, .004)],
                   LIGHT_WOOD, sides=4, ref=(0, 0, 1), smooth=False)
        band(g, a.lerp(b, .55), dv, .074, .06)
    # Trestles fallen flat: each an X on the ground.
    for i, x in enumerate(TRESTLE_X):
        rotz = Matrix.Rotation(math.radians((25, -15, 40)[i]), 3, "Z")
        for sy in (-1, 1):
            a = rotz @ V((0, sy * .2, 0)) + V((x * .95, .08 * (1 - i), 0))
            b = rotz @ V((0, -sy * .2, 0)) + V((x * .95, .08 * (1 - i), 0))
            lift = .042 if sy < 0 else .11
            timber(g, (a.x, a.y, lift), (b.x, b.y, lift), .042, WOOD2)
        g.box((x * .95 + .06, .2, .025), (.12, .09, .05), DARK_WOOD)
    # Stakes scattered, points every which way, all on the ground.
    for k, (x, y, deg) in enumerate(((-.52, .2, 28), (-.36, -.2, -15), (-.06, .22, 160),
                                     (.24, .2, 32), (.44, -.18, 170), (.5, .06, 140))):
        a = math.radians(deg)
        d = V((math.cos(a), math.sin(a), 0))
        c = V((x, y, .04))
        stake(g, c - d * .22, c + d * .22, .04, point=.18)
    return g


# ------------------------------------------------------------------ posing

GAPS = {}


def prop_space(spec, key, D):
    """World (pos, quaternion) of a prop spec given in world or chest space."""
    space = spec.get(key + "_space", "world")
    q = spec[key + "_rot"]
    pos = V(spec[key + "_pos"])
    if space == "chest":
        rc = D["Chest"]
        q = rc.to_quaternion() @ q
        pos = rc @ pos
    return pos, q


def solve(spec):
    """Pose spec -> ({bone: 4x4 world delta from rest}, resolved spec).

    The spear is placed by putting its point `sp_at` (spear frame) at
    `sp_pos` with rotation `sp_rot`; the shield's centre goes to `sh_pos`
    with rotation `sh_rot`; either may be given in the chest's rest frame
    (`*_space` "chest"). The right hand holds `rh_at` on the spear and the
    left the shield grip, unless `*_free` blends the hand to a world point.
    """
    D = {"Root": Matrix.Identity(4)}
    D["Hips"] = (Matrix.Translation(spec["hips_pos"]) @ rot(*spec["hips"])
                 @ Matrix.Translation(-HEAD["Hips"]))
    for name in ("Spine", "Chest", "Neck", "Head"):
        D[name] = D[PARENT[name]] @ about(HEAD[name], rot(*spec[name.lower()]))

    sp_pos, sp_q = prop_space(spec, "sp", D)
    sp_origin = sp_pos - sp_q @ V(spec["sp_at"])
    D["Spear"] = (Matrix.Translation(sp_origin) @ sp_q.to_matrix().to_4x4()
                  @ Matrix.Translation(-SP0))
    sh_pos, sh_q = prop_space(spec, "sh", D)
    D["Shield"] = (Matrix.Translation(sh_pos) @ sh_q.to_matrix().to_4x4()
                   @ Matrix.Translation(-SH0))

    def arm(side, centre, direction, pole):
        ua, fa, hand = f"UpperArm.{side}", f"ForeArm.{side}", f"Hand.{side}"
        wrist = centre - direction * HAND_LEN
        s = D["Chest"] @ HEAD[ua]
        e, w = two_bone(s, wrist, (HEAD[fa] - HEAD[ua]).length,
                        (HEAD[hand] - HEAD[fa]).length, pole)
        D[ua] = aim_delta(D["Chest"], HEAD[ua], HEAD[fa], s, e)
        D[fa] = aim_delta(D[ua], HEAD[fa], HEAD[hand], e, w)
        D[hand] = aim_delta(D[fa], HEAD[hand], TAIL[hand], w, w + direction)
        GAPS[side] = (w - wrist).length

    def held(prefix, origin, q):
        t = spec[prefix + "_free"]
        at = origin + q @ V(spec[prefix + "_at"])
        d = (q @ V(spec[prefix + "_dir"])).normalized()
        if t <= 0:
            return at, d
        return at.lerp(V(spec[prefix + "_free_pos"]), t), \
            d.lerp(V(spec[prefix + "_free_dir"]).normalized(), t).normalized()

    c, d = held("rh", sp_origin, sp_q)
    arm("R", c, d, V(spec["rpole"]))
    c, d = held("lh", sh_pos, sh_q)
    arm("L", c, d, V(spec["lpole"]))

    for side, key in (("L", "lf"), ("R", "rf")):
        th, sh, ft = f"Thigh.{side}", f"Shin.{side}", f"Foot.{side}"
        fpos = V(spec[key + "_pos"])
        frot = rot(*spec[key + "_rot"])
        s = D["Hips"] @ HEAD[th]
        fwd = frot.to_3x3() @ V((0, 1, 0))
        pole = fwd + V(spec.get(key + "_knee", (0, 0, 0)))
        k, a = two_bone(s, fpos, (HEAD[sh] - HEAD[th]).length,
                        (HEAD[ft] - HEAD[sh]).length, pole)
        D[th] = aim_delta(D["Hips"], HEAD[th], HEAD[sh], s, k)
        D[sh] = aim_delta(D[th], HEAD[sh], HEAD[ft], k, a)
        D[ft] = Matrix.Translation(a) @ frot @ Matrix.Translation(-HEAD[ft])
    resolved = dict(spec, sp_space="world", sp_pos=sp_pos.copy(), sp_rot=sp_q.copy(),
                    sh_space="world", sh_pos=sh_pos.copy(), sh_rot=sh_q.copy())
    return D, resolved


def resolve(spec):
    return solve(spec)[1]


def spear_tip(D):
    return D["Spear"] @ (SP0 + V((0, SPEAR_LEN, 0)))


def blend(a, b, t):
    if t <= 0:
        return dict(a)
    if t >= 1:
        return dict(b)
    out = {}
    for key, va in a.items():
        vb = b[key]
        if isinstance(va, Quaternion):
            out[key] = va.slerp(vb, t)
        elif isinstance(va, Vector):
            out[key] = va.lerp(vb, t)
        elif isinstance(va, tuple):
            out[key] = tuple(x + (y - x) * t for x, y in zip(va, vb))
        elif isinstance(va, (int, float)):
            out[key] = va + (vb - va) * t
        else:
            out[key] = va
    return out


def keyed(keys):
    """keys: [(time 0..1, resolved spec, easing into this key)] -> f(t)."""
    def f(t):
        for (t0, a, _), (t1, b, kind) in zip(keys, keys[1:]):
            if t <= t1 + 1e-9:
                return blend(a, b, ease(kind, min(max((t - t0) / (t1 - t0), 0), 1)))
        return keys[-1][1]
    return f


# The figure's mesh, for the ground checks (deformed by linear blend skinning).
_GEO = []


def figure_geo():
    if not _GEO:
        _GEO.append(build_figure_geo())
    return _GEO[0]


def deformed(D):
    g = figure_geo()
    out = []
    for co, wt in zip(g.co, g.wt):
        total = sum(wt.values())
        p = V((0, 0, 0))
        for name, value in wt.items():
            p += (D[name] @ co) * (value / total)
        out.append((p, wt))
    return out


def group_of(wt):
    if "Spear" in wt:
        return "sp"
    if "Shield" in wt:
        return "sh"
    return "body"


def lowest(D):
    low = {"body": 9.0, "sp": 9.0, "sh": 9.0}
    for p, wt in deformed(D):
        k = group_of(wt)
        low[k] = min(low[k], p.z)
    return low


def grounded(spec, exact):
    """Lift (and with `exact`, also lower) the body, the spear and the
    shield each so its lowest point is on Z=0. The body moves rigidly: hips,
    feet and free hands together."""
    spec = resolve(spec)
    for _ in range(3):
        low = lowest(solve(spec)[0])
        up = V((0, 0, 1))
        dz = {k: -v for k, v in low.items() if exact or v < 0}
        if all(abs(v) < 1e-5 for v in dz.values()):
            break
        if "body" in dz:
            for key in ("hips_pos", "lf_pos", "rf_pos", "lh_free_pos", "rh_free_pos"):
                spec[key] = V(spec[key]) + up * dz["body"]
        if "sp" in dz:
            spec["sp_pos"] = V(spec["sp_pos"]) + up * dz["sp"]
        if "sh" in dz:
            spec["sh_pos"] = V(spec["sh_pos"]) + up * dz["sh"]
        spec = resolve(spec)
    return spec


def local_dir(q, world):
    return q.inverted() @ V(world)


def base(**kw):
    p = {
        "hips_pos": V((0, -.02, .86)), "hips": (-14, 0, 0),
        "spine": (6, -4, 0), "chest": (6, -3, 0), "neck": (0, 4, 0), "head": (0, 4, 0),
        "sp_space": "world", "sp_at": V((0, GRIP, 0)), "sp_pos": V((.26, .14, 1.0)),
        "sp_rot": Quaternion(),
        "sh_space": "world", "sh_pos": V((-.3, .34, 1.08)), "sh_rot": Quaternion(),
        "rh_at": V((0, GRIP, 0)), "rh_dir": V((-.6, .1, -.8)), "rpole": V((.7, -.6, -.3)),
        "rh_free": 0.0, "rh_free_pos": V((.4, 0, .1)), "rh_free_dir": V((0, 1, 0)),
        "lh_at": SH_GRIP.copy(), "lh_dir": V((1, 0, -.25)), "lpole": V((-.8, -.4, -.6)),
        "lh_free": 0.0, "lh_free_pos": V((-.4, 0, .1)), "lh_free_dir": V((0, 1, 0)),
        "lf_pos": V((-.15, .19, ANKLE_Z)), "lf_rot": (12, 0, 0),
        "rf_pos": V((.17, -.22, ANKLE_Z)), "rf_rot": (-30, 0, 0),
    }
    p.update(kw)
    return p


def pose_idle(phase=0.0):
    """On guard: knees bent, shield forward on the left arm, the spear
    levelled forward at the hip in the right hand. Breathing and a slow
    shift of weight."""
    s, c = math.sin(phase), math.sin(phase + 1.1)
    return base(
        hips_pos=V((.008 * s, -.02, .86 + .005 * c)), hips=(-14, 0, .8 * s),
        spine=(6, -4 - .8 * c, -.5 * s), chest=(6, -3 - 1.2 * c, -.4 * s),
        neck=(0, 4, 0), head=(-2 + 2 * s, 4 + c, 0),
        sp_space="chest", sp_pos=V((.27, .16, 1.08 + .008 * c)),
        sp_rot=basis((-.07, 1, .2 + .01 * s), (0, 0, 1)),
        sh_space="chest", sh_pos=V((-.31, .35, 1.07 + .008 * c)),
        sh_rot=basis((-.22, 1, .55), (0, 0, 1)),
    )


def pose_wind():
    """The spear drawn back a hand's breadth before the thrust."""
    p = pose_idle(0)
    p.update(hips_pos=V((0, -.05, .85)), hips=(-20, 0, 0), spine=(2, -2, 0),
             chest=(0, -2, 0), sp_space="world", sp_pos=V((.30, .02, 1.05)),
             sp_rot=basis((-.07, 1, .12), (0, 0, 1)),
             sh_space="chest", sh_pos=V((-.29, .30, 1.10)),
             sh_rot=basis((-.2, 1, .45), (0, 0, 1)))
    return p


def pose_thrust(reach=1.0):
    """A hard thrust: lunge, the right shoulder driven forward, the arm
    straight, the shield tucked to the chest."""
    p = pose_idle(0)
    p.update(hips_pos=V((0, .06 + .05 * reach, .82)), hips=(4, -4, 0),
             spine=(10, -8, 0), chest=(12, -10 * reach, 0), neck=(-6, 8, 0), head=(-8, 8, 0),
             sp_space="world", sp_pos=V((.14, .44 + .16 * reach, 1.16)),
             sp_rot=basis((-.05, 1, .03), (0, 0, 1)),
             sh_space="chest", sh_pos=V((-.27, .27, 1.12)),
             sh_rot=basis((-.15, 1, .35), (0, 0, 1)), rpole=V((.5, -.6, -.7)),
             lf_pos=V((-.15, .25, ANKLE_Z)), rf_rot=(-30, 0, 0))
    return p


def pose_stagger():
    """Struck: thrown back onto the right foot, arms flung up and out."""
    sp_q = basis((.15, .75, .65), (0, -.3, 1))
    return base(
        hips_pos=V((0, -.18, .84)), hips=(-8, 12, 4),
        spine=(0, 10, 0), chest=(0, 12, -6), neck=(0, 10, 0), head=(8, 14, 0),
        sp_pos=V((.33, -.04, 1.12)), sp_rot=sp_q,
        sh_pos=V((-.46, .14, 1.22)), sh_rot=basis((-.75, .6, .3), (0, 0, 1)),
        lf_pos=V((-.13, .14, ANKLE_Z + .02)), lf_rot=(10, 10, 0),
        rf_pos=V((.17, -.46, ANKLE_Z)), rf_rot=(-30, 0, 0),
    )


def pose_toppling():
    sp_q = basis((.25, .55, .8), (0, -.6, 1))
    return base(
        hips_pos=V((0, -.42, .60)), hips=(-6, 40, 8),
        spine=(0, 14, 0), chest=(0, 14, -6), neck=(0, 6, 0), head=(10, 8, 0),
        sp_pos=V((.43, -.36, .86)), sp_rot=sp_q,
        sh_pos=V((-.50, -.10, .84)), sh_rot=basis((-.6, .2, .8), (0, 1, 0)),
        lf_pos=V((-.13, .22, .14)), lf_rot=(10, 25, 0),
        rf_pos=V((.15, -.30, ANKLE_Z)), rf_rot=(-30, 10, 0),
    )


def pose_down(bounce=0.0, settle=1.0):
    """On his back, rolled a little to his right, head turned; spear and
    shield lying beside him, hands open on the ground."""
    sp_q = basis((.30, 1, 0), (0, 0, 1))
    return base(
        hips_pos=V((0, -.58, .25 + bounce)), hips=(-4, 82 + 8 * settle, 10 * settle),
        spine=(0, 0, 0), chest=(0, 0, 4), neck=(0, 0, 0), head=(20 * settle, -8, 0),
        sp_pos=V((.62, -.20, .04)), sp_rot=sp_q,
        sh_pos=V((-.66, -.66, .04)), sh_rot=basis((.05, .05, 1), (0, 1, 0)),
        rh_free=1.0, rh_free_pos=V((.52, -.70, .07)), rh_free_dir=V((.2, .3, -.1)),
        rpole=V((1, 0, -.2)),
        lh_free=1.0, lh_free_pos=V((-.50, -.78, .07)), lh_free_dir=V((-.2, .4, -.1)),
        lpole=V((-1, 0, -.2)),
        lf_pos=V((-.17, .18, .12)), lf_rot=(6, 70, 0), lf_knee=(0, 0, 1),
        rf_pos=V((.10, .08, .16)), rf_rot=(-14, 55, 0), rf_knee=(0, 0, 1),
    )


def pose_rise():
    """Halfway to standing: the spear swinging upright, the shield coming down."""
    p = base(
        hips_pos=V((0, -.02, .90)), hips=(-6, 0, 0), spine=(2, -1, 0), chest=(2, 0, 0),
        sp_pos=V((.30, .10, 1.02)), sp_rot=basis((.03, .45, .9), (0, -1, .3)),
        rh_at=V((0, .80, 0)),
        sh_pos=V((-.38, .12, .96)), sh_rot=basis((-.9, .4, 0), (0, 0, 1)),
        lf_pos=V((-.13, .10, ANKLE_Z)), lf_rot=(8, 0, 0),
        rf_pos=V((.13, -.08, ANKLE_Z)), rf_rot=(-12, 0, 0),
    )
    p["rh_dir"] = local_dir(p["sp_rot"], (-.8, .3, -.4))
    p["lh_dir"] = local_dir(p["sh_rot"], (0, .6, -1))
    return p


def pose_stand(nod=0.0):
    """Stood down: upright, heels together, the spear upright with its butt
    on the ground at his right foot, the shield lowered at his left side."""
    sp_q = basis((0, 0, 1), (0, 1, 0))
    sh_q = basis((-1, .08, 0), (0, 0, 1))
    p = base(
        hips_pos=V((0, 0, .935)), hips=(0, 0, 0), spine=(0, 1, 0), chest=(0, 1, 0),
        neck=(0, -2, 0), head=(0, -2 + nod, 0),
        sp_at=V((0, 0, 0)), sp_pos=V((.33, .10, 0)), sp_rot=sp_q,
        rh_at=V((0, 1.0, 0)), rpole=V((.6, -.7, -.2)),
        sh_pos=V((-.41, .03, .87)), sh_rot=sh_q, lpole=V((-.4, -.6, -.2)),
        lf_pos=V((-.105, .02, ANKLE_Z)), lf_rot=(5, 0, 0),
        rf_pos=V((.105, .0, ANKLE_Z)), rf_rot=(-5, 0, 0),
    )
    p["rh_dir"] = local_dir(sp_q, (-.9, .3, -.2))
    p["lh_dir"] = local_dir(sh_q, (0, .3, -1))
    return p


def clips():
    idle0 = resolve(pose_idle(0))
    wind, thrust = resolve(pose_wind()), resolve(pose_thrust(1))
    hold = resolve(pose_thrust(.85))
    stagger = grounded(pose_stagger(), False)
    topple = grounded(pose_toppling(), False)
    hit = grounded(pose_down(0, .7), False)
    bounce = grounded(pose_down(.05, .9), False)
    down = grounded(pose_down(0, 1), True)
    rise = resolve(pose_rise())
    stand = resolve(pose_stand())
    stand2 = resolve(pose_stand(3))
    return [
        ("Idle", IDLE_FRAMES, lambda t: resolve(pose_idle(math.tau * t))),
        ("Strike", STRIKE_FRAMES, keyed([
            (0, idle0, ""), (2 / 14, wind, "smooth"), (5 / 14, thrust, "out"),
            (8 / 14, hold, "smooth"), (1, idle0, "smooth")])),
        ("Fall", FALL_FRAMES, keyed([
            (0, idle0, ""), (6 / 28, stagger, "out"), (12 / 28, topple, "in"),
            (17 / 28, hit, "in"), (21 / 28, bounce, "out"), (1, down, "smooth")])),
        ("Leave", LEAVE_FRAMES, keyed([
            (0, idle0, ""), (12 / 36, rise, "smooth"), (24 / 36, stand, "smooth"),
            (1, stand2, "smooth")])),
    ]


# ------------------------------------------------------------------- build

def build_rig():
    data = bpy.data.armatures.new("GuardRig")
    arm = bpy.data.objects.new("GuardRig", data)
    bpy.context.scene.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="EDIT")
    for name, parent, head, tail in BONES:
        eb = data.edit_bones.new(name)
        eb.head, eb.tail = head, tail
        eb.roll = 0
        eb.use_connect = False
        eb.use_deform = True
        if parent:
            eb.parent = data.edit_bones[parent]
    bpy.ops.object.mode_set(mode="OBJECT")
    for pb in arm.pose.bones:
        pb.rotation_mode = "QUATERNION"
    return arm


def skin(obj, arm, geo):
    groups = {name: obj.vertex_groups.new(name=name) for name, *_ in BONES}
    for i, weights in enumerate(geo.wt):
        total = sum(weights.values())
        assert weights and len(weights) <= 4, (i, weights)
        for name, value in weights.items():
            groups[name].add([i], value / total, "REPLACE")
    obj.parent = arm
    mod = obj.modifiers.new("Armature", "ARMATURE")
    mod.object = arm


def bake(arm):
    rest = {b.name: b.matrix_local.copy() for b in arm.data.bones}
    arm.animation_data_create()
    made = []
    for name, frames, fn in clips():
        action = bpy.data.actions.new(name)
        arm.animation_data.action = action
        last = {}
        worst = {"L": (0, 0), "R": (0, 0)}
        low = 9.0
        for frame in range(frames + 1):
            D, _ = solve(fn(frame / frames))
            for side in worst:
                worst[side] = max(worst[side], (round(GAPS[side], 4), frame))
            low = min(low, min(lowest(D).values()))
            for bone, parent, _, _ in BONES:
                pose = D[bone] @ rest[bone]
                if parent:
                    local0 = rest[parent].inverted() @ rest[bone]
                    local1 = (D[parent] @ rest[parent]).inverted() @ pose
                else:
                    local0, local1 = rest[bone], pose
                loc, q, _ = (local0.inverted() @ local1).decompose()
                if q.dot(last.get(bone, Quaternion())) < 0:
                    q.negate()
                last[bone] = q
                pb = arm.pose.bones[bone]
                pb.rotation_quaternion = q
                pb.keyframe_insert("rotation_quaternion", frame=frame, group=bone)
                if bone in LOC_BONES:
                    pb.location = loc
                    pb.keyframe_insert("location", frame=frame, group=bone)
                else:
                    assert loc.length < 1e-4, (name, frame, bone, loc)
        print("M63G hand reach gap (units, frame)", name, worst, "lowest point %.4f" % low)
        made.append(action)
    # Self-check: the keyed pose reproduces the solved world matrices.
    name, frames, fn = clips()[1]
    select_clip(arm, name, 5)
    D, _ = solve(fn(5 / frames))
    for bone in D:
        got, want = arm.pose.bones[bone].matrix, D[bone] @ rest[bone]
        err = max(abs(got[r][c] - want[r][c]) for r in range(4) for c in range(4))
        assert err < 1e-4, (bone, err)
    report_points()
    for action in made:
        for fc in getattr(action, "fcurves", []):
            for kp in fc.keyframe_points:
                kp.interpolation = "LINEAR"
    arm.animation_data.action = None
    for action in made:
        track = arm.animation_data.nla_tracks.new()
        track.name = action.name
        track.strips.new(action.name, 0, action).name = action.name
    for pb in arm.pose.bones:
        pb.location, pb.rotation_quaternion = (0, 0, 0), (1, 0, 0, 0)


def report_points():
    cl = {name: (frames, fn) for name, frames, fn in clips()}
    D0, _ = solve(cl["Idle"][1](0))
    D5, _ = solve(cl["Strike"][1](5 / STRIKE_FRAMES))
    t0, t5 = spear_tip(D0), spear_tip(D5)
    pts = [p for p, wt in deformed(D0) if group_of(wt) == "body"]
    top = max(p.z for p in pts)
    print("M63G crest top at Idle 0: %.3f" % top)
    chest = D0["Chest"] @ V((0, 0, 1.30))
    print("M63G chest (Chest bone at the cross bar) at Idle 0: height %.3f" % chest.z)
    for label, t in (("Idle 0", t0), ("Strike 5", t5)):
        print("M63G spear tip %s (Blender, feet at Z=0): x %.3f, ahead (+Y) %.3f, height %.3f"
              % (label, t.x, t.y, t.z))
    print("M63G spear tip forward travel Idle 0 -> Strike 5: %.3f" % (t5.y - t0.y))
    Df, _ = solve(cl["Fall"][1](1.0))
    hi = max(p.z for p, _ in deformed(Df))
    print("M63G Fall last frame: lowest %.4f, highest %.3f" % (min(lowest(Df).values()), hi))


def select_clip(arm, name, frame):
    """Show one clip at one frame (preview only)."""
    ad = arm.animation_data
    for track in ad.nla_tracks:
        track.mute = True
    action = next(a for a in bpy.data.actions if a.name == name)
    ad.action = action
    if hasattr(ad, "action_slot") and len(action.slots):
        ad.action_slot = action.slots[0]
    bpy.context.scene.frame_set(frame)
    bpy.context.view_layer.update()


def build():
    clear_scene()
    scene = bpy.context.scene
    scene.render.fps, scene.render.fps_base = FPS, 1
    scene.frame_start, scene.frame_end = 0, IDLE_FRAMES
    arm = build_rig()

    geo = figure_geo()
    figure = geo.to_object("Guard", material("GuardMat"))
    skin(figure, arm, geo)

    bar = build_barricade_geo()
    bar.to_object("Barricade", material("BarricadeMat"))
    broken = build_broken_geo()
    broken.to_object("BarricadeBroken", material("BarricadeBrokenMat"))

    bake(arm)
    tris = {"Guard": geo.tris(), "Barricade": bar.tris(), "BarricadeBroken": broken.tris()}
    print("M63G triangles", tris, "total", sum(tris.values()))
    assert tris["Guard"] <= 3800 and bar.tris() <= 700 and broken.tris() <= 700, tris
    return arm


# ----------------------------------------------------------------- preview

def strip(name, hex_color, size, z, centre=(0, 0)):
    g = Geo()
    g.box((centre[0], centre[1], z - .01), (size[0], size[1], .02), hex_color)
    return g.to_object(name, material(name + "Mat"))


def road():
    """Mid-green ground with a tan road 1.3125 wide running along Y."""
    return [strip("PreviewGrass", "#5C8040", (30, 30), -.002),
            strip("PreviewRoad", "#B89868", (1.3125, 30), 0)]


def render(cam, path, azimuth, elevation, scale=2.9, target=(0, .12, .82), res=None):
    scene = bpy.context.scene
    if res:
        scene.render.resolution_x, scene.render.resolution_y = res
    aim_camera(cam, azimuth, elevation, scale=scale, target=target)
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print("M63G preview", path)


def previews(arm, folder):
    os.makedirs(folder, exist_ok=True)
    cam = setup_stage()
    bar = [bpy.data.objects["Barricade"], bpy.data.objects["BarricadeBroken"]]
    for o in bar:
        o.hide_render = True
    ground = road()
    keys = [("idle_f0", "Idle", 0), ("idle_f60", "Idle", 60), ("strike_f2", "Strike", 2),
            ("strike_f5", "Strike", 5), ("strike_f9", "Strike", 9),
            ("fall_f6", "Fall", 6), ("fall_f12", "Fall", 12), ("fall_f17", "Fall", 17),
            ("fall_f28", "Fall", 28), ("leave_f12", "Leave", 12), ("leave_f24", "Leave", 24),
            ("leave_f36", "Leave", 36)]
    for label, clip, frame in keys:
        select_clip(arm, clip, frame)
        render(cam, os.path.join(folder, f"{label}_game.png"), 40, 55, res=(700, 700))
    for label, clip, frame in (("idle_f0", "Idle", 0), ("strike_f5", "Strike", 5),
                               ("fall_f12", "Fall", 12), ("fall_f28", "Fall", 28),
                               ("leave_f36", "Leave", 36)):
        select_clip(arm, clip, frame)
        render(cam, os.path.join(folder, f"{label}_side.png"), 90, 5)
        render(cam, os.path.join(folder, f"{label}_behind.png"), 200, 50)
    select_clip(arm, "Idle", 0)
    render(cam, os.path.join(folder, "idle_f0_top.png"), 0, 89)
    render(cam, os.path.join(folder, "idle_f0_front.png"), 0, 8)
    arm.hide_render = True
    for o in arm.children:
        o.hide_render = True
    for o in bar:
        o.hide_render = False
        for other in bar:
            other.hide_render = other is not o
        render(cam, os.path.join(folder, f"{o.name.lower()}_game.png"), 40, 55,
               scale=2.2, target=(0, 0, .3))
        render(cam, os.path.join(folder, f"{o.name.lower()}_side.png"), 90, 10,
               scale=2.2, target=(0, 0, .3))
    for o in ground:
        o.hide_render = True


def pose_at(arm, acts, name, frame):
    """Show one imported clip at one frame. Set twice: the first evaluation
    after the importer assigns actions can still show the previous pose."""
    show(arm, acts, name, frame)
    bpy.context.scene.frame_set(frame + 1)
    show(arm, acts, name, frame)


def reimport(path, folder, archer_path, musketeer_path):
    clear_scene()
    os.makedirs(folder, exist_ok=True)
    arm, acts, objs = imported(path)
    print("M63G reimport objects", sorted(o.name for o in objs))
    print("M63G reimport actions", sorted(a.name for a in acts))
    cam = setup_stage()
    bar = next(o for o in objs if o.name == "Barricade")
    broken = next(o for o in objs if o.name == "BarricadeBroken")
    grounds = road()
    bar.hide_render = broken.hide_render = True
    pose_at(arm, acts, "Strike", 5)
    render(cam, os.path.join(folder, "reimport_strike_f5.png"), 40, 55, res=(700, 700))
    render(cam, os.path.join(folder, "reimport_strike_f5_side.png"), 90, 5)
    for o in objs:
        if o.type in ("ARMATURE", "MESH") and o not in (bar, broken):
            o.hide_render = True
    for obj in (bar, broken):
        bar.hide_render = obj is not bar
        broken.hide_render = obj is not broken
        render(cam, os.path.join(folder, f"reimport_{obj.name.lower()}.png"), 40, 55,
               scale=2.2, target=(0, 0, .3))
        # At game size: about 45 px across.
        render(cam, os.path.join(folder, f"reimport_{obj.name.lower()}_45px.png"), 40, 55,
               scale=3.0, target=(0, 0, .3), res=(90, 90))
    bar.hide_render = broken.hide_render = True

    # Four guards as the game places them: two rows across the road.
    rigs = [arm]
    sets = [acts]
    for _ in range(3):
        a2, acts2, objs2 = imported(path)
        for o in objs2:
            if o.name.startswith("Barricade"):
                o.hide_render = True
        rigs.append(a2)
        sets.append(acts2)
    for o in objs:
        if o.type in ("ARMATURE", "MESH") and o not in (bar, broken):
            o.hide_render = False
    along = (.16, .05, -.05, -.16)
    for i, rig in enumerate(rigs):
        rig.location = V(((-1 if i % 2 == 0 else 1) * .31, along[i], 0))
    for pose, clip, frame in (("idle", "Idle", 0), ("strike", "Strike", 5)):
        for i, rig in enumerate(rigs):
            pose_at(rig, sets[i], clip, frame if clip == "Strike" else 30 * i)
        render(cam, os.path.join(folder, f"four_guards_{pose}_game.png"), 40, 55,
               scale=3.4, target=(0, .3, .7), res=(700, 600))
        render(cam, os.path.join(folder, f"four_guards_{pose}_small.png"), 40, 55,
               scale=4.6, target=(0, .3, .7), res=(320, 260))
        render(cam, os.path.join(folder, f"four_guards_{pose}_behind.png"), 200, 50,
               scale=3.4, target=(0, .3, .7), res=(700, 600))
    for rig in rigs[1:]:
        rig.hide_render = True
        for o in rig.children:
            o.hide_render = True
    arm.location = V((0, 0, 0))

    # Archer, Musketeer and Guard side by side, about 100 px tall each.
    across = V((-math.cos(math.radians(40)), math.sin(math.radians(40)), 0))
    lineup = []
    for p, off in ((archer_path, -1), (musketeer_path, 0)):
        a2, acts2, objs2 = imported(p)
        for o in objs2:
            if o.parent is None and o is not a2:
                o.hide_render = True
        a2.location = across * (1.0 * off)
        lineup.append((a2, acts2))
    arm.location = across * 1.0
    lineup.append((arm, acts))
    for o in grounds:
        bpy.data.objects.remove(o, do_unlink=True)
    for gname, hexc in (("green", "#5C8040"), ("tan", "#B89868")):
        g = strip("PreviewFlat", hexc, (30, 30), 0)
        for a2, acts2 in lineup:
            pose_at(a2, acts2, "Idle", 0)
        render(cam, os.path.join(folder, f"lineup_idle_{gname}.png"), 40, 55,
               scale=4.4, target=(0, 0, .75), res=(330, 170))
        render(cam, os.path.join(folder, f"lineup_idle_{gname}_large.png"), 40, 55,
               scale=4.4, target=(0, 0, .75), res=(990, 510))
        bpy.data.objects.remove(g, do_unlink=True)


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []

    def opt(flag, default=None):
        return argv[argv.index(flag) + 1] if flag in argv else default
    preview = opt("--preview")
    here = os.path.dirname(os.path.abspath(__file__))
    art = os.path.join(here, "..", "..", "assets", "art-3d")
    if "--reimport" in argv:
        reimport(os.path.abspath(opt("--reimport")), preview or ".",
                 os.path.abspath(opt("--archer", os.path.join(art, "longbow-archer.glb"))),
                 os.path.abspath(opt("--musketeer", os.path.join(art, "musketeer.glb"))))
        return
    if "--out" not in argv:
        sys.exit("m63_guard.py: --out FILE.glb is required")
    out = os.path.abspath(opt("--out"))
    arm = build()
    export(out)
    if preview:
        previews(arm, preview)


if __name__ == "__main__":
    main()
