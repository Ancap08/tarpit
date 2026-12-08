"""Milestone 63: the town's state pieces, built by script in the style of the figures.

The town at the end of the road shows how the game is going. The game places
these pieces beside the town's houses (meadow-kit.glb):

  FlagPole      a stout wooden pole 3.0 tall on a stepped stone base with a
                brass ball on top; origin at the foot.
  TownFlag      the town's swallow-tailed pennant: bright green field, gold
                border, a big gold sun. Rigid; origin at the middle of the hoist
                edge, the cloth extends toward +X. The game slides it up and
                down the pole.
  KingsBanner   the King's flag, same size and origin: scarlet field, black
                border, a gold crown, square-ended with three tails.
  Sack          a tan coin sack with a dark tie and gold coins at the mouth.
  Debris        a heap of damage for the roadside: a snapped fence post and
                rails, planks, a toppled barrel, dark scorch marks.
  TownsfolkRig  an armature with one skinned mesh, Townsfolk: a villager with
                a wide straw hat, cream shirt, orange waistcoat, dark breeches.
                Clips Idle (2.0 s loop), Cheer (1.0 s loop), Cower (0.5 s,
                ends held).

Blender space: Z up, +Y is the front. One unit is a figure's height: the
villager is about 0.95 tall. The villager is modelled and posed in the
Guard's units (m63_guard.py: 1.75 to the top of the head, the archer's 18
body bones) and scaled by FIG_SCALE when the mesh and the bones are made, so
it keeps the house proportions exactly. Every pose is solved in this script
(forward kinematics for the trunk, two-bone IK for arms and legs) and baked
to one key per frame; the build has no constraints and is deterministic.

Flag heights on the pole (Z of the flag's origin, flag origin placed on the
pole's surface, 0.09 from its axis toward +X): FLAG_TOP_Z puts the flag at
the top, FLAG_HALF_Z at half-mast.

Run headless (Blender 4.5 LTS):

    Blender -b --factory-startup -P scripts/art/m63_town.py -- --out FILE.glb
        [--preview DIR]     also render preview stills of the built scene
        [--no-export]       build (and preview) without writing a file
"""

import math
import os
import sys

import bpy
from mathutils import Matrix, Quaternion, Vector

sys.dont_write_bytecode = True   # leave no __pycache__ in the repo
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from m63_musketeer import (  # noqa: E402  (module has a __main__ guard)
    Geo, about, aim_camera, aim_delta, clear_scene, ease, export, material, rgb, rot,
    setup_stage, two_bone,
)

FPS = 60
# One frame is one sim tick. A clip of N frames has N + 1 keys (0..N) and
# lasts N/60 s.
IDLE_FRAMES, CHEER_FRAMES, COWER_FRAMES = 120, 60, 30
COWER_HOLD = 22           # Cower reaches its held pose here and keeps it

V = Vector

# Guard units -> file units: the hat crown top (1.895) becomes 0.95 tall.
FIG_SCALE = .95 / 1.895

# Palette. The ground is mid green grass and a light tan road, warm by day and
# dim blue by night, as for the figures. The villager's big shapes: a bright
# straw hat (seen first from above), a warm orange waistcoat (not the
# Guard's blue, not the enemies' greens, not the houses' teal doors), cream
# shirt sleeves, dark breeches. The flags are fully saturated.
STRAW = "#F2C44A"         # hat top and crown
STRAW_DK = "#B98A34"      # under the brim
HATBAND = "#8A2E1E"
SHIRT = "#F6EAD0"
VEST = "#FF7A1A"          # waistcoat
VEST_DK = "#D85A10"       # waistcoat sides, a step darker
BUTTON = "#5A2E18"
BREECH = "#3A2A22"
STOCKING = "#E6D8BC"
SHOE = "#3E2418"
SKIN = "#EDAD80"
HAIR = "#6A3E22"

GOLD = "#FFC93C"
GOLD_LT = "#FFE07A"
GOLD_DK = "#D8A020"
TOWN_GREEN = "#22A847"
KING_RED = "#E3261C"
KING_BLACK = "#16161A"

STONE = "#A8A294"
STONE_LT = "#C8C2B2"
STONE_DK = "#868173"
POLE = "#B06A34"
POLE_DK = "#8A4E26"
IRON = "#34343C"

CLOTH = "#D6AA66"         # sack
CLOTH_DK = "#B08550"
TIE = "#4A2716"

WOOD = "#C98A4A"          # fence rails (town.py fence #DAA766, a step deeper)
WOOD2 = "#A8692F"
LIGHT_WOOD = "#F6C878"    # splinters, fresh breaks
DARK_WOOD = "#5A331C"
STAVE = "#A0612E"         # barrel
CHAR = "#26201C"          # charred ends
SCORCH = "#2E2824"
SCORCH2 = "#463B32"

# ---------------------------------------------------------------- pole and flags

POLE_R = .09
POLE_TOP = 2.86           # top of the shaft; the brass ball reaches 3.0
BALL_R = .11
FLAG_LEN, FLAG_H = 1.1, .7
FLAG_TOP_Z = POLE_TOP - .06 - FLAG_H / 2      # 2.45: flag top edge 2.80, under the collar
FLAG_HALF_Z = 1.50                            # half-mast: flag spans 1.15-1.85
FLAG_OFFSET_X = POLE_R                        # origin on the pole's surface


def build_pole_geo():
    g = Geo()
    # Stepped octagonal stone base, two steps, light top faces.
    g.loft([((0, 0, 0), .36, .36), ((0, 0, .13), .36, .36), ((0, 0, .13), .27, .27),
            ((0, 0, .26), .27, .27), ((0, 0, .26), .15, .15), ((0, 0, .30), .13, .13)],
           STONE, sides=8, axis=(0, 0, 1), smooth=False,
           cols=(STONE_DK, STONE, STONE_LT, STONE, STONE_LT, STONE_LT))
    # The wooden shaft, darker at the foot.
    g.loft([((0, 0, .28), POLE_R * 1.05, POLE_R * 1.05), ((0, 0, 1.2), POLE_R, POLE_R),
            ((0, 0, POLE_TOP), POLE_R * .9, POLE_R * .9)], POLE, sides=8, axis=(0, 0, 1),
           cols=(POLE_DK, POLE, POLE))
    # Iron band at the foot, a brass collar and the brass ball on top.
    g.loft([((0, 0, .34), POLE_R * 1.2, POLE_R * 1.2), ((0, 0, .42), POLE_R * 1.2, POLE_R * 1.2)],
           IRON, sides=8, axis=(0, 0, 1), caps=(False, True))
    g.loft([((0, 0, POLE_TOP - .05), POLE_R * 1.25, POLE_R * 1.25),
            ((0, 0, POLE_TOP + .01), POLE_R * 1.25, POLE_R * 1.25)],
           GOLD_DK, sides=8, axis=(0, 0, 1))
    g.ellipsoid((0, 0, 3.0 - BALL_R * math.sin(math.radians(60))), (0, 0, 1), BALL_R, BALL_R, BALL_R, GOLD, None, sides=8,
                steps=(-60, -20, 20, 60))
    return g


def wave(x):
    """The cloth's stiff ripple along Y; zero at the hoist."""
    return .045 * math.sin(4.4 * x)


def cloth_bands(g, bands, color, off, cols=6):
    """Both faces of flat cloth regions at +-off from the ripple.
    bands: [(x0, x1, top(x), bottom(x))]; the faces face +Y and -Y."""
    c = rgb(color)
    for x0, x1, top, bot in bands:
        xs = [x0 + (x1 - x0) * i / cols for i in range(cols + 1)]
        for xa, xb in zip(xs, xs[1:]):
            for s in (1, -1):
                pts = [(xa, bot(xa)), (xb, bot(xb)), (xb, top(xb)), (xa, top(xa))]
                if abs(top(xb) - bot(xb)) < 1e-6:
                    del pts[2]               # a pointed tip: the column is a triangle
                elif abs(top(xa) - bot(xa)) < 1e-6:
                    del pts[3]
                ids = [g.vert((x, wave(x) + s * off, z), c, None) for x, z in pts]
                if s > 0:
                    ids.reverse()
                g.face(ids, False)


def cloth_poly(g, outline, color, off):
    """A convex device on both faces of the cloth (outline counter-clockwise in XZ)."""
    c = rgb(color)
    for s in (1, -1):
        ids = [g.vert((x, wave(x) + s * off, z), c, None) for x, z in outline]
        if s > 0:
            ids.reverse()
        for k in range(1, len(ids) - 1):
            g.face((ids[0], ids[k], ids[k + 1]), False)


def circle(cx, cz, r, n=10, a0=0.0):
    return [(cx + r * math.cos(a0 + math.tau * i / n), cz + r * math.sin(a0 + math.tau * i / n))
            for i in range(n)]


def hoist(g, color):
    """A roped hoist edge along Z at X=0, the edge that lies on the pole."""
    g.loft([((0, 0, -FLAG_H / 2 - .02), .028, .028), ((0, 0, FLAG_H / 2 + .02), .028, .028)],
           color, sides=6, axis=(0, 0, 1))


def const(v):
    return lambda x: v


def line(x0, z0, x1, z1):
    return lambda x: z0 + (z1 - z0) * (x - x0) / (x1 - x0)


def build_town_flag_geo():
    """Swallow-tailed pennant: notch apex at X 0.72, tips at (1.1, +-0.35)."""
    g = Geo()
    h = FLAG_H / 2
    nx = .72
    # Gold border layer: the whole outline.
    cloth_bands(g, [(0, nx, const(h), const(-h)),
                    (nx, FLAG_LEN, const(h), line(nx, 0, FLAG_LEN, h)),
                    (nx, FLAG_LEN, line(nx, 0, FLAG_LEN, -h), const(-h))], GOLD, .010)
    # Green field: the outline inset by 0.07 (notch apex at 0.618, tail tips at 0.922).
    d, ih = .07, h - .07
    ax = .618
    slope = h / (FLAG_LEN - nx)
    tip = ax + ih / slope
    cloth_bands(g, [(d, ax, const(ih), const(-ih)),
                    (ax, tip, const(ih), line(ax, 0, tip, ih)),
                    (ax, tip, line(ax, 0, tip, -ih), const(-ih))], TOWN_GREEN, .016)
    # The gold sun: a disc and eight rays.
    cx = .34
    cloth_poly(g, circle(cx, 0, .14, 12), GOLD, .036)
    for k in range(8):
        a = math.tau * k / 8 + math.pi / 8
        u = (math.cos(a), math.sin(a))
        n = (-u[1], u[0])
        cloth_poly(g, [(cx + u[0] * .12 - n[0] * .045, u[1] * .12 - n[1] * .045),
                       (cx + u[0] * .245, u[1] * .245),
                       (cx + u[0] * .12 + n[0] * .045, u[1] * .12 + n[1] * .045)], GOLD, .036)
    hoist(g, GOLD_DK)
    return g


def build_kings_banner_geo():
    """Square-ended banner with three square tails, black border, gold crown."""
    g = Geo()
    h = FLAG_H / 2
    mx = .74                                       # main body ends, tails begin
    tails = ((.15, .35), (-.10, .10), (-.35, -.15))  # (bottom, top) of each tail
    b = .05                                        # border width
    cloth_bands(g, [(0, mx, const(h), const(-h))], KING_BLACK, .010)
    cloth_bands(g, [(mx, FLAG_LEN, const(t), const(bo)) for bo, t in tails], KING_BLACK, .010,
                cols=2)
    cloth_bands(g, [(b, mx, const(h - b), const(-h + b))], KING_RED, .016)
    # Red runs out into each tail; the black stays round the tail's three edges.
    cloth_bands(g, [(mx - .01, FLAG_LEN - b, const(t - b), const(bo + b)) for bo, t in tails],
                KING_RED, .016, cols=2)
    # Gold crown: a band, a body, three points, three balls.
    cx = .39
    cloth_poly(g, [(cx - .17, -.19), (cx + .17, -.19), (cx + .17, -.10), (cx - .17, -.10)],
               GOLD_DK, .040)
    cloth_poly(g, [(cx - .16, -.10), (cx + .16, -.10), (cx + .17, .02), (cx - .17, .02)],
               GOLD, .036)
    for px, top in ((-.13, .17), (0, .21), (.13, .17)):
        cloth_poly(g, [(cx + px - .075, .0), (cx + px + .075, .0), (cx + px, top)], GOLD, .036)
        cloth_poly(g, circle(cx + px, top + .015, .035, 8), GOLD_LT, .040)
    hoist(g, KING_BLACK)
    return g


# ---------------------------------------------------------------- sack and debris

def build_sack_geo():
    g = Geo()
    g.loft([((0, 0, 0), .14, .14), ((0, 0, .03), .185, .18), ((0, 0, .15), .218, .207),
            ((0, 0, .27), .18, .17), ((0, 0, .33), .10, .095),
            ((0, 0, .36), .075, .072)], CLOTH, sides=10, axis=(0, 0, 1), caps=(True, False),
           cols=(CLOTH_DK, CLOTH_DK, CLOTH, CLOTH, CLOTH, CLOTH), wobble=.035)
    # The tie: a fat dark cord round the neck, proud of the mouth below it.
    g.loft([((0, 0, .315), .11, .107), ((0, 0, .33), .135, .132), ((0, 0, .375), .133, .13),
            ((0, 0, .39), .09, .088)], TIE, sides=8, axis=(0, 0, 1), caps=(False, False))
    # The mouth flares open above the tie; the inside faces up and in.
    g.loft([((0, 0, .37), .075, .072), ((0, 0, .425), .115, .11), ((0, 0, .465), .148, .143),
            ((0, 0, .455), .133, .128), ((0, 0, .41), .07, .068)], CLOTH, sides=10,
           axis=(0, 0, 1), caps=(False, False), wobble=.1, phase=1.3,
           cols=(CLOTH, CLOTH, CLOTH, CLOTH_DK, CLOTH_DK))
    # Gold heaped in the mouth, coins on top and two on the ground.
    g.ellipsoid((0, 0, .45), (0, 0, 1), .06, .13, .125, GOLD, None, sides=10,
                steps=(0, 35, 65))
    for (x, y, z), (tx, ty) in (((.05, .03, .505), (.3, -.2)), ((-.06, .02, .50), (-.35, .1)),
                                ((.0, -.06, .495), (.1, .4))):
        n = V((tx, ty, 1)).normalized()
        g.loft([(V((x, y, z)) - n * .008, .048, .048), (V((x, y, z)) + n * .008, .048, .048)],
               GOLD_LT, sides=6, axis=n, smooth=False, caps=(False, True))
    for x, y in ((.27, .10), (.21, .2)):
        g.loft([((x, y, 0), .05, .05), ((x, y, .016), .05, .05)], GOLD_LT, sides=6,
               axis=(0, 0, 1), smooth=False, caps=(False, True))
    return g


def _square(a, b, r, up):
    a, b = V(a), V(b)
    d = (b - a).normalized()
    u = V(up) - d * V(up).dot(d)
    if u.length < 1e-6:
        u = V((1, 0, 0)) - d * d.x
    u.normalize()
    v = d.cross(u)
    offs = [u * r + v * r, -u * r + v * r, -u * r - v * r, u * r - v * r]
    return d, [a + o for o in offs], [b + o for o in offs]


def _quad(g, pts, color):
    col = rgb(color)
    g.face([g.vert(p, col, None) for p in pts], False)


def timber(g, a, b, r, color, end=LIGHT_WOOD, end_b=None, up=(0, 0, 1), rw=None):
    """A square-ish timber from a to b (r across `up`, rw along it)."""
    rw = rw or r
    a, b = V(a), V(b)
    d = (b - a).normalized()
    u = V(up) - d * V(up).dot(d)
    u.normalize()
    v = d.cross(u)
    offs = [u * rw + v * r, -u * rw + v * r, -u * rw - v * r, u * rw - v * r]
    ra, rb = [a + o for o in offs], [b + o for o in offs]
    for i in range(4):
        j = (i + 1) % 4
        _quad(g, (ra[i], ra[j], rb[j], rb[i]), color)
    _quad(g, list(reversed(ra)), end)
    _quad(g, rb, end_b or end)


def splinters(g, at, d, r, up=(0, 0, 1), lengths=(.09, .06, .11)):
    """Jagged light splinters standing off a broken timber end along d."""
    at, d = V(at), V(d).normalized()
    u = V(up) - d * V(up).dot(d)
    u.normalize()
    v = d.cross(u)
    for k, ln in enumerate(lengths):
        o = (u * (.5 - k * .5) + v * (.4 if k % 2 else -.4)) * r
        g.loft([(at + o, r * .45, r * .4), (at + o + d * ln, .004, .004)], LIGHT_WOOD,
               sides=3, ref=tuple(u), smooth=False)


def blot(g, cx, cy, r, color, z, phase, n=10):
    """A flat irregular ground mark (top face only)."""
    c = rgb(color)
    pts = []
    for i in range(n):
        a = math.tau * i / n
        k = 1 + .22 * math.sin(3 * a + phase) + .12 * math.sin(5 * a + 2 * phase)
        pts.append(g.vert((cx + r * k * math.cos(a), cy + r * .8 * k * math.sin(a), z), c, None))
    centre = g.vert((cx, cy, z), c, None)
    for i in range(n):
        g.face((centre, pts[i], pts[(i + 1) % n]), False)


def build_debris_geo():
    g = Geo()
    # Scorch marks under everything.
    blot(g, -.05, .0, .42, SCORCH2, .004, .3)
    blot(g, .22, -.08, .3, SCORCH, .007, 1.9)
    blot(g, -.38, .12, .22, SCORCH, .007, 3.1)
    # Toppled barrel on its side, one end charred.
    ax = V((math.cos(math.radians(28)), math.sin(math.radians(28)), 0))
    c = V((.30, -.06, .2))
    secs = []
    for t, r in ((-.25, .165), (-.15, .19), (0, .2), (.15, .19), (.25, .165)):
        secs.append((c + ax * t, r, r))
    g.loft(secs, STAVE, sides=10, axis=tuple(ax), caps=(False, False))
    g.loft([(c - ax * .25, .165, .165), (c - ax * .25 + ax * .002, .0, .0)], CHAR, sides=10,
           axis=tuple(ax), caps=(False, False))
    g.loft([(c + ax * .25, .165, .165), (c + ax * .25 - ax * .03, .14, .14)], DARK_WOOD,
           sides=10, axis=tuple(ax), caps=(False, True))
    for t in (-.19, .19):
        r = .184
        g.loft([(c + ax * (t - .025), r, r), (c + ax * (t + .025), r, r)], IRON, sides=10,
               axis=tuple(ax), caps=(False, False))
    # The snapped fence post, standing, jagged top.
    post = V((-.44, .16, 0))
    timber(g, post, post + V((0, 0, .30)), .05, WOOD2, end=DARK_WOOD, end_b=LIGHT_WOOD,
           up=(1, 0, 0))
    splinters(g, post + V((0, 0, .30)), (0, 0, 1), .05, up=(1, 0, 0), lengths=(.1, .06, .08))
    # A rail still hanging from the post down to the ground, broken end splintered.
    a, b = post + V((.04, -.02, .24)), V((.02, .40, .05))
    timber(g, a, b, .032, WOOD, up=(0, 0, 1), rw=.026)
    splinters(g, b, (b - a) * V((1, 1, 0)), .03, lengths=(.07, .05, .08))
    # A rail lying on the ground, one end burnt black.
    a, b = V((-.60, -.20, .03)), V((.02, -.36, .03))
    timber(g, a, b, .034, WOOD, end=CHAR, end_b=LIGHT_WOOD, rw=.028)
    splinters(g, b, b - a, .03, lengths=(.06, .09, .05))
    # Two planks, one propped on the barrel.
    a, b = V((-.12, .05, .04)), V((.24, .16, .29))
    timber(g, a, b, .075, WOOD2, up=(0, 0, 1), rw=.018)
    a, b = V((-.30, -.02, .017)), V((-.06, -.28, .017))
    timber(g, a, b, .07, WOOD, up=(0, 0, 1), rw=.016, end=CHAR)
    return g


# ---------------------------------------------------------------- villager skeleton

HIP_Z, ANKLE_Z = .90, .09
SHO = V((.19, 0, 1.42))
ELB = V((.47, 0, 1.42))
WRI = V((.72, 0, 1.42))
HAND_LEN = .065
FOOT_LIFT = .002          # shoe soles this far above Z=0 in every grounded pose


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
    return b


BONES = _bones()
HEAD = {name: head for name, _, head, _ in BONES}
TAIL = {name: tail for name, _, _, tail in BONES}
PARENT = {name: parent for name, parent, _, _ in BONES}
LOC_BONES = ("Hips",)


# ---------------------------------------------------------------- villager geometry

# Waistcoat outline: (z, half-width X, half-depth Y), hem to shoulders.
VEST_PROFILE = [(.93, .205, .155), (1.0, .192, .145), (1.10, .178, .132), (1.20, .19, .135),
                (1.30, .21, .14), (1.38, .218, .142)]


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


def vest_r(z):
    for (z0, x0, y0), (z1, x1, y1) in zip(VEST_PROFILE, VEST_PROFILE[1:]):
        if z <= z1:
            t = min(max((z - z0) / (z1 - z0), 0), 1)
            return x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
    return VEST_PROFILE[-1][1], VEST_PROFILE[-1][2]


def build_figure_geo():
    g = Geo()
    hips, chest, head = {"Hips": 1}, {"Chest": 1}, {"Head": 1}

    # Legs: dark breeches to the knee with a band, pale stockings, brown shoes.
    for side, sx in (("L", -1), ("R", 1)):
        x = sx * .095
        shin = {f"Shin.{side}": 1}
        g.capsule((x, 0, HIP_Z), (x, 0, .50), .105, .088, BREECH, {f"Thigh.{side}": 1})
        g.loft([((x, 0, .44), .086, .086), ((x, 0, .50), .094, .094)], BREECH, shin,
               axis=(0, 0, 1), caps=(True, False))
        g.capsule((x, 0, .47), (x, 0, ANKLE_Z + .02), .07, .058, STOCKING, shin)
        g.loft([((x, -.09, .04 + FOOT_LIFT), .05, .04), ((x, -.05, .06 + FOOT_LIFT), .072, .06),
                ((x, .06, .05 + FOOT_LIFT), .07, .05), ((x, .15, .036 + FOOT_LIFT), .062, .036),
                ((x, .2, .026 + FOOT_LIFT), .042, .022)],
               SHOE, {f"Foot.{side}": 1}, axis=(0, 1, 0))

    # Breeches seat, under the waistcoat.
    g.loft([((0, 0, .76), .17, .13, hips), ((0, 0, .86), .205, .15, hips),
            ((0, 0, .98), .195, .145, hips)], BREECH, hips, sides=10, axis=(0, 0, 1),
           caps=(True, False))
    # Orange waistcoat, darker at the sides (column colours by angle are not
    # available in loft, so the sides are a second, slightly wider loft).
    secs = [((0, 0, z), rx, ry, body_weights(z)) for z, rx, ry in VEST_PROFILE]
    g.loft(secs, VEST, sides=12, axis=(0, 0, 1), caps=(True, False))
    # Cream shirt front showing between the waistcoat's edges, and buttons.
    secs = []
    for z in (.96, 1.1, 1.24, 1.37):
        rx, ry = vest_r(z)
        w = .03 if z < 1.2 else .05
        secs.append(((0, ry + .006, z), w, .008, body_weights(z)))
    g.loft(secs, SHIRT, sides=4, ref=(1, 0, 0), smooth=False)
    for z in (1.0, 1.1, 1.2):
        rx, ry = vest_r(z)
        for sx in (-1, 1):
            g.box((sx * .055, ry + .008, z), (.03, .02, .03), BUTTON, body_weights(z))
    # Shirt shoulders and collar (cream), the waistcoat's straps over them.
    g.loft([((0, 0, 1.34), .225, .145), ((0, 0, 1.40), .25, .155), ((0, 0, 1.45), .23, .145),
            ((0, 0, 1.50), .17, .12), ((0, 0, 1.545), .09, .085, {"Chest": .5, "Neck": .5})],
           SHIRT, chest, sides=12, axis=(0, 0, 1), caps=(False, True))
    for sx in (-1, 1):
        g.loft([((sx * .12, .15, 1.33), .045, .012), ((sx * .12, .15, 1.44), .045, .012),
                ((sx * .11, 0, 1.51), .045, .012), ((sx * .12, -.15, 1.44), .045, .012),
                ((sx * .12, -.15, 1.33), .045, .012)], VEST_DK, chest, sides=4, ref=(1, 0, 0),
               smooth=False)
    g.loft([((0, 0, .925), .212, .161), ((0, 0, .96), .21, .159)], VEST_DK, hips, sides=12,
           axis=(0, 0, 1), caps=(False, False))

    # Neck, head, hair, nose.
    g.capsule((0, 0, 1.44), (0, 0, 1.55), .056, .054, SKIN, {"Neck": 1})
    g.ellipsoid((0, .015, 1.655), (0, 0, 1), .135, .112, .118, SKIN, head, sides=10,
                steps=(-78, -48, -18, 12, 42, 72))
    g.ellipsoid((0, -.03, 1.67), (0, 0, 1), .118, .12, .112, HAIR, head, sides=10,
                steps=(-70, -40, -10, 20, 50))
    g.box((0, .135, 1.625), (.032, .032, .05), "#D08A62", head)

    # The wide straw hat: crown, band, and a brim traced underside -> rim -> top.
    g.loft([((0, 0, 1.70), .145, .14), ((0, 0, 1.80), .145, .14), ((0, 0, 1.865), .13, .125),
            ((0, 0, 1.895), .09, .085)], STRAW, head, sides=12, axis=(0, 0, 1),
           caps=(False, True))
    g.loft([((0, 0, 1.745), .152, .147), ((0, 0, 1.795), .15, .145)], HATBAND, head,
           sides=12, axis=(0, 0, 1), caps=(False, False))
    g.loft([((0, 0, 1.735), .14, .135), ((0, 0, 1.715), .28, .27), ((0, 0, 1.70), .31, .30),
            ((0, 0, 1.722), .32, .31), ((0, 0, 1.75), .28, .27), ((0, 0, 1.755), .14, .135)],
           STRAW, head, sides=16, axis=(0, 0, 1), caps=(False, False),
           cols=(STRAW_DK, STRAW_DK, STRAW, STRAW, STRAW, STRAW))

    # Arms: full cream shirt sleeves, thick so a raised arm reads from above,
    # a gathered cuff, big bare hands.
    for side, sx in (("L", -1), ("R", 1)):
        def p(v):
            return V((sx * v.x, v.y, v.z))
        up, fore = {f"UpperArm.{side}": 1}, {f"ForeArm.{side}": 1}
        g.capsule(p(SHO), p(ELB), .095, .085, SHIRT, up, ref=(0, 0, 1))
        g.capsule(p(ELB), p(WRI - V((.03, 0, 0))), .082, .075, SHIRT, fore, ref=(0, 0, 1))
        g.loft([(p(WRI - V((.05, 0, 0))), .07, .07), (p(WRI), .06, .06)], SHIRT, fore,
               ref=(0, 0, 1), caps=(False, True))
        g.ellipsoid(p(WRI + V((.062, 0, 0))), (sx, 0, 0), .078, .06, .068, SKIN,
                    {f"Hand.{side}": 1}, ref=(0, 1, 0), steps=(-70, -35, 0, 35, 70))
    return g


# ------------------------------------------------------------------ posing

GAPS = {}


def space_matrix(D, space):
    return D[space.capitalize()] if space in ("chest", "head") else Matrix.Identity(4)


def solve(spec):
    """Pose spec -> {bone: 4x4 world delta from rest}, in guard units.

    Hands: `rh_pos` / `lh_pos` (the middle of the fist) and `rh_dir` /
    `lh_dir` (wrist to fist) in the space `*_space` ("world", or the chest's
    or head's rest frame, which then follows that bone). Feet: ankle position
    and yaw/pitch/roll; the knee bends toward the foot's front.
    """
    D = {"Root": Matrix.Identity(4)}
    D["Hips"] = (Matrix.Translation(spec["hips_pos"]) @ rot(*spec["hips"])
                 @ Matrix.Translation(-HEAD["Hips"]))
    for name in ("Spine", "Chest", "Neck", "Head"):
        D[name] = D[PARENT[name]] @ about(HEAD[name], rot(*spec[name.lower()]))

    def arm(side, key):
        ua, fa, hand = f"UpperArm.{side}", f"ForeArm.{side}", f"Hand.{side}"
        m = space_matrix(D, spec[key + "_space"])
        centre = m @ V(spec[key + "_pos"])
        direction = (m.to_3x3() @ V(spec[key + "_dir"])).normalized()
        wrist = centre - direction * HAND_LEN
        s = D["Chest"] @ HEAD[ua]
        e, w = two_bone(s, wrist, (HEAD[fa] - HEAD[ua]).length,
                        (HEAD[hand] - HEAD[fa]).length, V(spec[key + "_pole"]))
        D[ua] = aim_delta(D["Chest"], HEAD[ua], HEAD[fa], s, e)
        D[fa] = aim_delta(D[ua], HEAD[fa], HEAD[hand], e, w)
        D[hand] = aim_delta(D[fa], HEAD[hand], TAIL[hand], w, w + direction)
        GAPS[side] = (w - wrist).length

    arm("R", "rh")
    arm("L", "lh")
    for side, key in (("L", "lf"), ("R", "rf")):
        th, sh, ft = f"Thigh.{side}", f"Shin.{side}", f"Foot.{side}"
        fpos = V(spec[key + "_pos"])
        frot = rot(*spec[key + "_rot"])
        s = D["Hips"] @ HEAD[th]
        pole = frot.to_3x3() @ V((0, 1, 0)) + V(spec.get(key + "_knee", (0, 0, 0)))
        k, a = two_bone(s, fpos, (HEAD[sh] - HEAD[th]).length,
                        (HEAD[ft] - HEAD[sh]).length, pole)
        D[th] = aim_delta(D["Hips"], HEAD[th], HEAD[sh], s, k)
        D[sh] = aim_delta(D[th], HEAD[sh], HEAD[ft], k, a)
        D[ft] = Matrix.Translation(a) @ frot @ Matrix.Translation(-HEAD[ft])
        GAPS[side + "foot"] = (a - fpos).length
    return D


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
            out[key] = va if t < .5 else vb
    return out


def keyed(keys):
    """keys: [(time 0..1, spec, easing into this key)] -> f(t)."""
    def f(t):
        for (t0, a, _), (t1, b, kind) in zip(keys, keys[1:]):
            if t <= t1 + 1e-9:
                return blend(a, b, ease(kind, min(max((t - t0) / (t1 - t0), 0), 1)))
        return keys[-1][1]
    return f


def base(**kw):
    p = {
        "hips_pos": V((0, 0, .935)), "hips": (0, -3, 0),
        "spine": (0, 2, 0), "chest": (0, 1, 0), "neck": (0, 0, 0), "head": (0, 0, 0),
        "rh_space": "world", "rh_pos": V((.25, .03, .85)), "rh_dir": V((.08, .12, -1)),
        "rh_pole": V((.3, -1, 0)),
        "lh_space": "world", "lh_pos": V((-.25, .03, .85)), "lh_dir": V((-.08, .12, -1)),
        "lh_pole": V((-.3, -1, 0)),
        "lf_pos": V((-.105, .02, ANKLE_Z)), "lf_rot": (8, 0, 0),
        "rf_pos": V((.105, .0, ANKLE_Z)), "rf_rot": (-8, 0, 0),
    }
    p.update(kw)
    return p


def pose_idle(t):
    """Standing easy: weight shifting side to side, breathing, a slow look
    left and right. Periodic in t (0..1)."""
    a = math.tau * t
    s, c = math.sin(a), math.cos(a)
    look = math.sin(a) * 34                    # head turns left then right
    breathe = math.sin(2 * a)
    return base(
        hips_pos=V((.025 * s, 0, .932 + .004 * breathe)), hips=(4 * s, -3, -2.5 * s),
        spine=(2 * s, 2, 1.2 * s), chest=(3 * s, 1 + .8 * breathe, 1.0 * s),
        neck=(.35 * look, 0, -1 * s), head=(.65 * look, -3 + 3 * math.sin(2 * a + .6), 5 * s),
        rh_pos=V((.255 + .02 * s, .03 + .02 * c, .855)),
        lh_pos=V((-.255 + .02 * s, .03 - .02 * c, .855)),
    )


def pose_cheer(lift, crouch, wave, airborne):
    """Arms thrown up in a wide V over the hat, chest back; a hop of `lift`."""
    z = .935 + lift - crouch
    fz = ANKLE_Z + max(lift - .01, 0) if airborne else ANKLE_Z
    toe = -18 * min(lift / .1, 1) if airborne else 0
    return base(
        hips_pos=V((0, 0, z)), hips=(0, -4 + 30 * crouch, 0),
        spine=(0, 4 - 20 * crouch, 0), chest=(0, 8 - 10 * crouch, 0),
        neck=(0, 6, 0), head=(0, 10 + 4 * wave, 0),
        rh_space="chest", rh_pos=V((.40 + .03 * wave, -.07, 1.985 - .02 * abs(wave))),
        rh_dir=V((.37, -.12, .92)), rh_pole=V((1, -1, 0)),
        lh_space="chest", lh_pos=V((-.40 - .03 * wave, -.07, 1.985 - .02 * abs(wave))),
        lh_dir=V((-.37, -.12, .92)), lh_pole=V((-1, -1, 0)),
        lf_pos=V((-.11, .03, fz)), lf_rot=(8, toe, 0),
        rf_pos=V((.11, .0, fz)), rf_rot=(-8, toe, 0),
    )


def pose_cower(k=1.0):
    """Hunched low, back bowed, head down, both hands clamped over the hat."""
    return base(
        hips_pos=V((0, -.06, .935 - .33 * k)), hips=(0, -30 * k, 0),
        spine=(0, -16 * k, 0), chest=(0, -14 * k, 0), neck=(0, -8 * k, 0),
        head=(0, -14 * k, 0),
        rh_space="head", rh_pos=V((.11, .05, 1.94)), rh_dir=V((-.6, .1, .3)),
        rh_pole=V((.7, .8, -.3)),
        lh_space="head", lh_pos=V((-.11, .0, 1.95)), lh_dir=V((.6, .1, .3)),
        lh_pole=V((-.7, .8, -.3)),
        lf_pos=V((-.13, .06, ANKLE_Z)), lf_rot=(14, 0, 0),
        rf_pos=V((.13, -.04, ANKLE_Z)), rf_rot=(-14, 0, 0),
    )


def clips():
    up0 = pose_cheer(0, .04, 0, False)
    push = pose_cheer(0, -.0, .5, False)
    peak = pose_cheer(.15, 0, 1, True)
    land = pose_cheer(0, .02, .3, False)
    absorb = pose_cheer(0, .07, -1, False)
    stand = pose_idle(0)
    flinch = pose_cower(.45)
    flinch["hips"] = (0, -8, 0)
    low = pose_cower(1.0)
    return [
        # Looped clips use t = (frame mod N) / N, so the last key equals the first.
        ("Idle", IDLE_FRAMES, True, pose_idle),
        ("Cheer", CHEER_FRAMES, True, keyed([
            (0, up0, ""), (8 / 60, push, "smooth"), (22 / 60, peak, "out"),
            (36 / 60, land, "in"), (46 / 60, absorb, "out"), (1, up0, "smooth")])),
        ("Cower", COWER_FRAMES, False, keyed([
            (0, stand, ""), (8 / 30, flinch, "out"), (COWER_HOLD / 30, low, "smooth"),
            (1, low, "")])),
    ]


# ------------------------------------------------------------------- build

S = Matrix.Scale(FIG_SCALE, 4)
S_INV = S.inverted()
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
        out.append(p * FIG_SCALE)
    return out


def build_rig():
    data = bpy.data.armatures.new("TownsfolkRig")
    arm = bpy.data.objects.new("TownsfolkRig", data)
    bpy.context.scene.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="EDIT")
    for name, parent, head, tail in BONES:
        eb = data.edit_bones.new(name)
        eb.head, eb.tail = head * FIG_SCALE, tail * FIG_SCALE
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


def frame_pose(fn, frames, loop, frame):
    t = (frame % frames) / frames if loop else frame / frames
    return solve(fn(t))


def bake(arm):
    rest = {b.name: b.matrix_local.copy() for b in arm.data.bones}
    arm.animation_data_create()
    made, stats = [], {}
    for name, frames, loop, fn in clips():
        action = bpy.data.actions.new(name)
        arm.animation_data.action = action
        last = {}
        worst, low, high = 0.0, 9.0, 0.0
        for frame in range(frames + 1):
            D = frame_pose(fn, frames, loop, frame)
            worst = max(worst, max(GAPS.values()))
            pts = deformed(D)
            low = min(low, min(p.z for p in pts))
            high = max(high, max(p.z for p in pts))
            Ds = {bone: S @ m @ S_INV for bone, m in D.items()}
            for bone, parent, _, _ in BONES:
                pose = Ds[bone] @ rest[bone]
                if parent:
                    local0 = rest[parent].inverted() @ rest[bone]
                    local1 = (Ds[parent] @ rest[parent]).inverted() @ pose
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
        print("M63T clip %s: %d frames, worst IK gap %.4f (guard units), lowest %.5f, "
              "highest %.4f" % (name, frames, worst, low, high))
        assert low >= 0, (name, low)
        stats[name] = (low, high)
        made.append(action)
    for action in made:
        for fc in getattr(action, "fcurves", []):
            for kp in fc.keyframe_points:
                kp.interpolation = "LINEAR"
    # Self-check: the keyed pose reproduces the solved world matrices.
    name, frames, loop, fn = clips()[1]
    select_clip(arm, name, 22)
    D = frame_pose(fn, frames, loop, 22)
    for bone in D:
        got, want = arm.pose.bones[bone].matrix, S @ D[bone] @ S_INV @ rest[bone]
        err = max(abs(got[r][c] - want[r][c]) for r in range(4) for c in range(4))
        assert err < 1e-4, (bone, err)
    arm.animation_data.action = None
    for action in made:
        track = arm.animation_data.nla_tracks.new()
        track.name = action.name
        track.strips.new(action.name, 0, action).name = action.name
    for pb in arm.pose.bones:
        pb.location, pb.rotation_quaternion = (0, 0, 0), (1, 0, 0, 0)
    return stats


def select_clip(arm, name, frame):
    ad = arm.animation_data
    for track in ad.nla_tracks:
        track.mute = True
    action = bpy.data.actions[name]
    ad.action = action
    if hasattr(ad, "action_slot") and len(action.slots):
        ad.action_slot = action.slots[0]
    bpy.context.scene.frame_set(frame)
    bpy.context.view_layer.update()


RIGID = (("FlagPole", build_pole_geo), ("TownFlag", build_town_flag_geo),
         ("KingsBanner", build_kings_banner_geo), ("Sack", build_sack_geo),
         ("Debris", build_debris_geo))


def build():
    clear_scene()
    scene = bpy.context.scene
    scene.render.fps, scene.render.fps_base = FPS, 1
    scene.frame_start, scene.frame_end = 0, IDLE_FRAMES
    tris = {}
    for name, fn in RIGID:
        g = fn()
        g.to_object(name, material(name + "Mat"))
        tris[name] = g.tris()
    arm = build_rig()
    geo = figure_geo()
    fig = geo.to_object("Townsfolk", material("TownsfolkMat"), transform=S)
    skin(fig, arm, geo)
    tris["Townsfolk"] = geo.tris()
    bake(arm)
    rigid = sum(v for k, v in tris.items() if k != "Townsfolk")
    print("M63T triangles", tris, "rigid total", rigid)
    assert tris["Townsfolk"] <= 2600 and rigid <= 1400, tris
    for name, _ in RIGID:
        o = bpy.data.objects[name]
        zs = [v.co.z for v in o.data.vertices]
        xs = [v.co.x for v in o.data.vertices]
        ys = [v.co.y for v in o.data.vertices]
        print("M63T %s bounds x %.3f..%.3f y %.3f..%.3f z %.3f..%.3f" % (
            name, min(xs), max(xs), min(ys), max(ys), min(zs), max(zs)))
    return arm


# ----------------------------------------------------------------- preview

GRASS = "#5C8040"


def flat_ground(hex_color, size=40):
    g = Geo()
    g.box((0, 0, -.011), (size, size, .02), hex_color)
    return g.to_object("PreviewGround", material("PreviewGroundMat"))


def light_day():
    w = bpy.context.scene.world.node_tree.nodes["Background"]
    w.inputs[0].default_value = (.42, .5, .38, 1)
    w.inputs[1].default_value = .9
    sun = bpy.data.objects["PreviewSun"]
    sun.data.energy, sun.data.color = 3.2, (1, .97, .9)


def light_night():
    w = bpy.context.scene.world.node_tree.nodes["Background"]
    w.inputs[0].default_value = (.10, .14, .32, 1)
    w.inputs[1].default_value = .55
    sun = bpy.data.objects["PreviewSun"]
    sun.data.energy, sun.data.color = .9, (.55, .65, 1.0)


def snap(cam, path, az, el, scale, target, res):
    scene = bpy.context.scene
    scene.render.resolution_x, scene.render.resolution_y = res
    aim_camera(cam, az, el, scale=scale, target=target)
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print("M63T preview", path)
    return path


def tile(paths, cols, out):
    """Lay rendered PNGs out in a grid (left to right, top to bottom)."""
    import numpy as np
    imgs = []
    for p in paths:
        im = bpy.data.images.load(p)
        w, h = im.size
        a = np.empty(w * h * 4, dtype=np.float32)
        im.pixels.foreach_get(a)
        imgs.append(a.reshape(h, w, 4))
        bpy.data.images.remove(im)
    h, w = imgs[0].shape[:2]
    rows = (len(imgs) + cols - 1) // cols
    sheet = np.ones((rows * h, cols * w, 4), dtype=np.float32)
    for i, a in enumerate(imgs):
        r, c = divmod(i, cols)
        y0 = (rows - 1 - r) * h          # Blender pixel rows run bottom-up
        sheet[y0:y0 + h, c * w:(c + 1) * w] = a
    img = bpy.data.images.new("Sheet", cols * w, rows * h, alpha=True)
    img.pixels.foreach_set(sheet.ravel())
    img.filepath_raw = out
    img.file_format = "PNG"
    img.save()
    bpy.data.images.remove(img)
    for p in paths:
        os.remove(p)
    print("M63T sheet", out)


def only(objs):
    keep = set(objs)
    for o in bpy.data.objects:
        if o.type in ("MESH", "ARMATURE") and o.name != "PreviewGround":
            o.hide_render = o not in keep


def villager_px(cam, arm):
    """Projected height in pixels of the villager in the current shot."""
    from bpy_extras.object_utils import world_to_camera_view
    scene = bpy.context.scene
    fig = bpy.data.objects["Townsfolk"]
    dg = bpy.context.evaluated_depsgraph_get()
    ev = fig.evaluated_get(dg)
    mesh = ev.to_mesh()
    ys = [world_to_camera_view(scene, cam, ev.matrix_world @ v.co).y for v in mesh.vertices]
    ev.to_mesh_clear()
    return (max(ys) - min(ys)) * scene.render.resolution_y


def previews(arm, folder):
    os.makedirs(folder, exist_ok=True)
    cam = setup_stage()
    ground = flat_ground(GRASS)
    fig = bpy.data.objects["Townsfolk"]
    pole, flag, king = (bpy.data.objects[n] for n in ("FlagPole", "TownFlag", "KingsBanner"))
    sack, debris = bpy.data.objects["Sack"], bpy.data.objects["Debris"]
    J = os.path.join

    # Every piece alone: game angle (high three-quarter) and side.
    select_clip(arm, "Idle", 0)
    pieces = [("flagpole", [pole], 4.0, (0, 0, 1.5)), ("townflag", [flag], 1.6, (.55, 0, 0)),
              ("kingsbanner", [king], 1.6, (.55, 0, 0)), ("sack", [sack], .9, (0, 0, .25)),
              ("debris", [debris], 1.8, (0, 0, .2)), ("townsfolk", [arm, fig], 1.4, (0, 0, .48))]
    for label, objs, scale, target in pieces:
        only(objs)
        ground.hide_render = label in ("townflag", "kingsbanner")
        snap(cam, J(folder, f"{label}_game.png"), 40, 55, scale, target, (500, 500))
        snap(cam, J(folder, f"{label}_side.png"), 90, 6, scale, target, (500, 500))
        if label in ("townflag", "kingsbanner"):
            snap(cam, J(folder, f"{label}_front.png"), 0, 4, scale, target, (500, 500))
    ground.hide_render = False

    # Scenes: pole + flag + villager, by day and by night.
    fig_at = V((.75, .35, 0))
    arm.location = fig_at
    sack.location, debris.location = V((-.6, .55, 0)), V((-1.6, .4, 0))
    scenes = [("flag_top", flag, FLAG_TOP_Z, "Cheer", 22),
              ("flag_half", flag, FLAG_HALF_Z, "Cower", COWER_FRAMES),
              ("king_top", king, FLAG_TOP_Z, "Cower", COWER_FRAMES)]
    for label, cloth, z, clip, frame in scenes:
        only([pole, cloth, arm, fig, sack] + ([debris] if label != "flag_top" else []))
        cloth.location = V((FLAG_OFFSET_X, 0, z))
        select_clip(arm, clip, frame)
        for light, fn in (("day", light_day), ("night", light_night)):
            fn()
            snap(cam, J(folder, f"scene_{label}_{light}.png"), 40, 55, 4.6, (-.2, .3, 1.3),
                 (600, 600))
        cloth.location = V((0, 0, 0))
    light_day()

    # Villager at game size: about 45 px tall.
    only([pole, flag, arm, fig, sack, debris])
    flag.location = V((FLAG_OFFSET_X, 0, FLAG_TOP_Z))
    select_clip(arm, "Idle", 0)
    res = (160, 160)
    aim_camera(cam, 40, 55, scale=4.6, target=(-.2, .3, 1.3))
    bpy.context.scene.render.resolution_x, bpy.context.scene.render.resolution_y = res
    px = villager_px(cam, arm)
    scale = 4.6 * px / 45
    snap(cam, J(folder, "small_45px_idle.png"), 40, 55, scale, (-.2, .3, 1.3), res)
    print("M63T villager height at small size: %.1f px (ortho scale %.2f, %dx%d)"
          % (villager_px(cam, arm), scale, *res))
    select_clip(arm, "Cheer", 22)
    snap(cam, J(folder, "small_45px_cheer.png"), 40, 55, scale, (-.2, .3, 1.3), res)
    flag.location = V((0, 0, 0))
    sack.location = debris.location = V((0, 0, 0))

    # Clip sheets: game angle row, side row.
    arm.location = V((0, 0, 0))
    only([arm, fig])
    for clip, frames in (("Idle", list(range(0, 121, 15))), ("Cheer", list(range(0, 61, 6))),
                         ("Cower", [0, 4, 8, 12, 16, 20, 22, 26, 30])):
        paths = []
        for view, az, el in (("game", 40, 55), ("side", 90, 6)):
            for f in frames:
                select_clip(arm, clip, f)
                paths.append(snap(cam, J(folder, f"_tmp_{clip}_{view}_{f}.png"), az, el, 1.6,
                                  (0, .1, .55), (220, 240)))
        tile(paths, len(frames), J(folder, f"sheet_{clip.lower()}.png"))


# ----------------------------------------------------------------- main

def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []

    def opt(flag, default=None):
        return argv[argv.index(flag) + 1] if flag in argv else default
    preview = opt("--preview")
    out = opt("--out")
    if out is None and "--no-export" not in argv:
        sys.exit("m63_town.py: --out FILE.glb (or --no-export) is required")
    arm = build()
    print("M63T flag origin Z: top %.3f, half-mast %.3f, X offset from pole axis %.3f"
          % (FLAG_TOP_Z, FLAG_HALF_Z, FLAG_OFFSET_X))
    if "--no-export" not in argv:
        export(os.path.abspath(out))
    if preview:
        previews(arm, os.path.abspath(preview))


if __name__ == "__main__":
    main()
