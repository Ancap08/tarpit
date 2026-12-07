"""Milestone 63: the pots' crew figure (Stoker), built by script in the style of the bold archer.

One Stoker stands at the Tar Pit's TarPitCrewSpot and at the Fire Pot's
FirePotCrewSpot (m61b_pots.py) and works the pot, as the Gunner
(m63_crew.py) works the Cannon and the Mortar. The figure keeps the
skeleton, proportions, rest pose, material and weight of shapes of the
Longbow archer, the Musketeer and the Gunner: big, few masses, a dark body
and bright trim. What makes it a stoker at 60-110 px from a high
three-quarter camera, and not the Gunner (brass helmet, crimson coat, cream
apron, linstock), the archer (hood), the Musketeer (wide plumed hat) or the
Guard (steel helmet, blue surcoat): a bright teal head-cloth knotted at the
back, a dark beard, a soot-grey shirt with the sleeves rolled to the elbow,
bare forearms and big dark leather gloves, a heavy tan leather apron from
chest to knee with a teal neck strap, bib edge and waist tie, and a long
stoking ladle about twice as thick as a real one (pale ash pole with teal
grip wraps, a copper bowl full of glowing coals).

The 18 body bones are the archer's; one Pole bone (location and rotation,
child of Root) carries the ladle. Geometry helpers, camera and export
settings come from m63_musketeer.py, the blend/keyed/collision helpers from
m63_crew.py; the poses and clips are this script's own.

The Stoker faces +Y (the way the pot aims) and holds the pole across the
body, right hand low at the right hip, left hand forward. Fire is one
two-handed shove: wind back (frames 0-4), drive the ladle forward and down
toward the pot (frame 8, the pot lets go), recover to Idle's first pose
(frame 24). At frame 8 the bowl is at FIRE_HEAD from the crew spot: ahead,
a little to the left, above the Tar Pit's kettle lip and short of the Fire
Pot's flames. No yaw is needed at either spot.

Run headless (Blender 4.5 LTS):

    Blender -b --factory-startup -P scripts/art/m63_stoker.py -- --out FILE.glb
        [--no-export]              build (and preview) without writing a .glb
        [--preview DIR]            render preview stills into DIR: alone, at
                                   both crew spots of --pots, the five-figure
                                   lineup by day and night, a 60 px still;
                                   print collision checks
        [--pots FILE.glb]          default assets/art-3d/tower-pots.glb
        [--art DIR]                folder of the other figures for the lineup
                                   (default assets/art-3d)

Blender space: Z up, the Stoker faces +Y, feet on Z=0 at the crew spot,
1.75 units to the top of the head bone like the Gunner (the game scales
the figure with the machine). The rest pose is a T-pose facing +Y; every
pose is solved here (forward kinematics for the trunk, two-bone IK for arms
and legs, both hands held to points on the pole) and baked to one key per
frame, so the build is deterministic and has no constraints.
"""

import math
import os
import sys

import bpy
from mathutils import Matrix, Quaternion, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True   # leave no __pycache__ in the repo
import m63_musketeer as mm  # noqa: E402  (module has a __main__ guard)
import m63_crew as crew  # noqa: E402  (module has a __main__ guard)

from m63_musketeer import (  # noqa: E402
    ANKLE_Z, ELB, HAND_LEN, HIP_Z, SHO, WRI, Geo, about, aim_delta,
    export, ground_plane, imported, material, rot, setup_stage, shot, show, two_bone)
from m63_crew import blend, keyed, select_clip, summarise, world_tris  # noqa: E402

FPS = 60
# One frame is one sim tick. A clip of N frames has N + 1 keys (0..N).
IDLE_FRAMES, FIRE_FRAMES = 120, 24
FIRE_PEAK = 8             # the shove peaks: the pot lets go

# Palette: dark body, bright trim that none of the other four figures use.
SHIRT = "#34343E"         # soot-grey shirt / jerkin
SLEEVE = "#3E3E4A"        # a step lighter so the arms read on the body
CUFF = "#D9CFB6"          # rolled linen at the elbow
BREECH = "#24201E"
APRON = "#BA7638"         # heavy tan leather
APRON_DK = "#8A5028"      # its edge
TEAL = "#1FC2B0"          # the Stoker's own trim colour
TEAL_DK = "#14907F"
SKIN = "#EDAD80"
BEARD = "#4A2C1C"
BOOT = "#3A2418"
GLOVE = "#2A1C15"
ASH = "#E6CC96"           # pale ash pole
IRON = "#3A4050"
COPPER = "#E8762E"        # ladle bowl
COAL_LO = "#FF7A1A"
COAL_HI = "#FFD84A"

V = Vector

# ---------------------------------------------------------------- skeleton

POLE_LEN = 1.42           # butt to the centre of the ladle bowl
GRIP_REST = .50
# Rest: the pole upright in the right hand, which is at its T-pose place.
B0 = V((WRI.x + HAND_LEN, 0, 1.42 - GRIP_REST))

BODY_BONES = crew.BODY_BONES
assert len(BODY_BONES) == 18
BONES = BODY_BONES + [("Pole", "Root", B0.copy(), B0 + V((0, 0, .2)))]
HEAD = {name: head for name, _, head, _ in BONES}
TAIL = {name: tail for name, _, _, tail in BONES}
PARENT = {name: parent for name, parent, _, _ in BONES}
LOC_BONES = ("Hips", "Pole")


# ---------------------------------------------------------------- geometry

# Shirt: (z, half-width along X, half-depth along Y), hem to collar. Broad
# in the shoulder.
SHIRT_PROFILE = [(.76, .222, .17), (.90, .198, .145), (1.05, .178, .126),
                 (1.17, .194, .132), (1.27, .225, .142), (1.38, .238, .148),
                 (1.45, .184, .118), (1.49, .07, .07)]


def shirt_r(z):
    if z <= SHIRT_PROFILE[0][0]:
        z0, x0, y0 = SHIRT_PROFILE[0]
        return x0 + (z0 - z) * .12, y0 + (z0 - z) * .1
    for (z0, x0, y0), (z1, x1, y1) in zip(SHIRT_PROFILE, SHIRT_PROFILE[1:]):
        if z <= z1:
            t = (z - z0) / (z1 - z0)
            return x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
    return SHIRT_PROFILE[-1][1], SHIRT_PROFILE[-1][2]


body_weights = crew.body_weights


def apron(g):
    """Heavy leather apron, bib to below the knee, with a thickness so it
    reads from both sides (the material culls back faces). The bottom row
    is a darker edge."""
    rows = [(1.35, 24), (1.25, 28), (1.12, 34), (1.0, 42), (.88, 48), (.76, 54),
            (.64, 56), (.55, 56), (.52, 56)]
    n = 9
    outer, inner = [], []
    for k, (z, half) in enumerate(rows):
        rx, ry = shirt_r(z)
        w = body_weights(z)
        col = mm.rgb(APRON_DK if k == len(rows) - 1 else APRON)
        ro, ri = [], []
        for i in range(n):
            a = math.radians(90 - half + 2 * half * i / (n - 1))
            for out, ring in ((.032, ro), (.012, ri)):
                p = V(((rx + out) * math.cos(a), (ry + out) * math.sin(a), z))
                ring.append(g.vert(p, col, w))
        outer.append(ro)
        inner.append(ri)
    for k in range(len(rows) - 1):
        for i in range(n - 1):
            g.face((outer[k][i], outer[k][i+1], outer[k+1][i+1], outer[k+1][i]), True)
            g.face((inner[k][i], inner[k+1][i], inner[k+1][i+1], inner[k][i+1]), True)
        for i, flip in ((0, False), (n - 1, True)):
            quad = (outer[k][i], outer[k+1][i], inner[k+1][i], inner[k][i])
            g.face(tuple(reversed(quad)) if flip else quad, False)
    for k, flip in ((0, False), (len(rows) - 1, True)):
        for i in range(n - 1):
            quad = (outer[k][i], inner[k][i], inner[k][i+1], outer[k][i+1])
            g.face(tuple(reversed(quad)) if flip else quad, False)
    # Teal edge along the top of the bib, and the neck strap.
    z = rows[0][0]
    rx, ry = shirt_r(z)
    half = math.radians(rows[0][1])
    secs = []
    for i in range(5):
        a = math.pi / 2 - half + 2 * half * i / 4
        secs.append((V(((rx + .036) * math.cos(a), (ry + .036) * math.sin(a), z - .012)),
                     .018, .014))
    g.loft(secs, TEAL, {"Chest": 1}, sides=4, ref=(0, 0, 1), smooth=False)
    for sx in (-1, 1):
        a = math.pi / 2 - sx * half
        p0 = V(((rx + .03) * math.cos(a), (ry + .03) * math.sin(a), z))
        g.loft([(p0, .018, .01), (V((sx * .1, .07, 1.47)), .018, .01),
                (V((sx * .075, -.02, 1.52)), .018, .01)],
               TEAL, {"Chest": 1}, sides=4, ref=(0, 1, 0), smooth=False)


def head_cloth(g, w):
    """A teal cloth over the crown and the back of the head, a fat knot at
    the nape and two tails hanging from it."""
    ax = V((0, -.25, 1)).normalized()
    c0 = V((0, .0, 1.672))
    secs = [(c0 + ax * -.012, .124, .133), (c0 + ax * .045, .12, .128),
            (c0 + ax * .088, .1, .107), (c0 + ax * .118, .066, .071),
            (c0 + ax * .138, .02, .02)]
    g.loft(secs, TEAL, w, sides=12, ref=(1, 0, 0), axis=ax,
           cols=(TEAL_DK, TEAL, TEAL, TEAL, TEAL))
    knot = V((0, -.135, 1.655))
    g.ellipsoid(knot, (0, -1, .2), .045, .055, .045, TEAL, w, sides=6, steps=(-50, 0, 50))
    for sx in (-1, 1):
        g.loft([(knot + V((sx * .02, -.02, -.01)), .03, .012),
                (knot + V((sx * .05, -.05, -.08)), .028, .011),
                (knot + V((sx * .065, -.06, -.15)), .02, .009)],
               TEAL_DK, w, sides=4, ref=(1, 0, 0), smooth=False)


def pole_geo(g):
    """The stoking ladle at rest: upright, butt at B0, along +Z; the bowl's
    mouth faces local +Y. About twice as thick as a real one."""
    w = {"Pole": 1}

    def S(s, x=0.0, y=0.0):
        return B0 + V((x, y, s))
    g.loft([(S(-.005), .034, .034), (S(.05), .034, .034)], IRON, w, sides=6, ref=(1, 0, 0))
    g.loft([(S(.05), .03, .03), (S(.7), .028, .028), (S(POLE_LEN - .1), .026, .026)],
           ASH, w, sides=6, ref=(1, 0, 0), caps=(False, False))
    for s0, s1 in ((.12, .24), (POLE_LEN - .36, POLE_LEN - .3)):
        g.loft([(S(s0), .036, .036), (S(s1), .036, .036)], TEAL, w, sides=6, ref=(1, 0, 0))
    # iron neck into the side of the bowl
    g.loft([(S(POLE_LEN - .12), .034, .034), (S(POLE_LEN - .07), .03, .03)], IRON, w,
           sides=6, ref=(1, 0, 0))
    # the bowl: a deep copper cup, mouth toward +Y, full of glowing coals
    c = S(POLE_LEN)
    ax = V((0, 1, 0))
    g.loft([(c + ax * -.075, .03, .03), (c + ax * -.055, .08, .08), (c + ax * -.015, .105, .105),
            (c + ax * .03, .11, .11)],
           COPPER, w, sides=10, ref=(1, 0, 0), axis=ax, caps=(True, False))
    g.loft([(c + ax * .018, .1, .1), (c + ax * .045, .07, .07), (c + ax * .055, .02, .02)],
           COAL_LO, w, sides=10, ref=(1, 0, 0), axis=ax, cols=(COAL_LO, COAL_HI, COAL_HI))


def build_figure_geo():
    g = Geo()
    hips, chest, head = {"Hips": 1}, {"Chest": 1}, {"Head": 1}

    # Legs: dark breeches, plain dark boots with a turned-down top.
    g.ellipsoid((0, 0, .86), (0, 0, 1), .1, .17, .12, BREECH, hips, sides=8,
                steps=(-60, -20, 20, 60))
    for side, sx in (("L", -1), ("R", 1)):
        x = sx * .095
        shin = {f"Shin.{side}": 1}
        g.capsule((x, 0, HIP_Z - .08), (x, 0, .50), .098, .08, BREECH, {f"Thigh.{side}": 1})
        g.capsule((x, 0, .45), (x, 0, ANKLE_Z), .088, .082, BOOT, shin)
        g.loft([((x, 0, .38), .096, .096), ((x, 0, .43), .108, .108)],
               "#5A3A26", shin, axis=(0, 0, 1), caps=(False, True))
        # (soles 1 mm up, so float error in the pose never takes them below Z=0)
        g.loft([((x, -.095, .041), .048, .04), ((x, -.055, .066), .078, .065),
                ((x, .06, .056), .078, .055), ((x, .155, .041), .072, .04),
                ((x, .215, .029), .048, .024)],
               BOOT, {f"Foot.{side}": 1}, axis=(0, 1, 0))

    # Soot-grey shirt, the leather apron, a fat teal waist tie knotted at
    # the back.
    g.loft([((0, 0, z), rx, ry, body_weights(z)) for z, rx, ry in SHIRT_PROFILE],
           SHIRT, sides=10, axis=(0, 0, 1))
    apron(g)
    bw = {"Hips": .5, "Spine": .5}
    rx, ry = shirt_r(1.0)
    g.loft([((0, 0, .97), rx + .04, ry + .04), ((0, 0, 1.0), rx + .05, ry + .05),
            ((0, 0, 1.035), rx + .04, ry + .04)], TEAL, bw, sides=10, axis=(0, 0, 1))
    knot = V((0, -ry - .07, 1.0))
    g.ellipsoid(knot, (0, -1, 0), .035, .05, .04, TEAL, bw, sides=6, steps=(-50, 0, 50))
    for sx in (-1, 1):
        g.loft([(knot + V((sx * .02, -.01, -.02)), .028, .012),
                (knot + V((sx * .045, -.02, -.12)), .026, .011),
                (knot + V((sx * .055, -.02, -.2)), .02, .009)],
               TEAL_DK, hips, sides=4, ref=(1, 0, 0), smooth=False)

    # Neck, the archer's big head, the beard, the teal head-cloth.
    g.capsule((0, 0, 1.44), (0, 0, 1.55), .06, .058, SKIN, {"Neck": 1})
    g.ellipsoid((0, .015, 1.655), (0, 0, 1), .135, .112, .118, SKIN, head, sides=10,
                steps=(-78, -48, -18, 12, 42, 72))
    g.box((0, .135, 1.64), (.032, .03, .05), "#D08A62", head)        # nose
    g.ellipsoid((0, .07, 1.56), (0, .45, 1), .06, .1, .07, BEARD, head, sides=8,
                steps=(-60, -20, 20, 60))
    g.loft([((0, -.07, 1.62), .118, .07), ((0, -.08, 1.55), .12, .07),
            ((0, -.07, 1.48), .08, .04)],
           BEARD, head, sides=8, axis=(0, 0, -1))
    head_cloth(g, head)

    # Arms: shirt sleeves rolled to the elbow, bare forearms, big dark
    # leather gloves with a flared cuff.
    for side, sx in (("L", -1), ("R", 1)):
        def p(v):
            return V((sx * v.x, v.y, v.z))
        up = {f"UpperArm.{side}": 1}
        fore = {f"ForeArm.{side}": 1}
        g.capsule(p(SHO), p(ELB - V((.03, 0, 0))), .084, .078, SLEEVE, up, ref=(0, 0, 1))
        g.loft([(p(ELB - V((.075, 0, 0))), .082, .082), (p(ELB - V((.02, 0, 0))), .088, .088)],
               CUFF, up, ref=(0, 0, 1))
        g.capsule(p(ELB), p(WRI), .06, .053, SKIN, fore, ref=(0, 0, 1))
        g.loft([(p(WRI - V((.09, 0, 0))), .064, .064), (p(WRI - V((.035, 0, 0))), .08, .08),
                (p(WRI - V((.022, 0, 0))), .078, .078)],
               GLOVE, fore, ref=(0, 0, 1), caps=(False, True))
        g.ellipsoid(p(WRI + V((.062, 0, 0))), (sx, 0, 0), .08, .064, .07, GLOVE,
                    {f"Hand.{side}": 1}, ref=(0, 1, 0), steps=(-70, -35, 0, 35, 70))

    pole_geo(g)
    return g


# ------------------------------------------------------------------ posing

GAPS = {}


def pole_rot(d, up=V((0, 0, 1))):
    """Rotation taking the pole's +Z to d with its +Y (the bowl's mouth) as
    near `up` as it can go."""
    z = V(d).normalized()
    y = V(up) - z * V(up).dot(z)
    y.normalize()
    x = y.cross(z)
    return Matrix((x, y, z)).transposed()


def solve(spec):
    """Pose spec -> ({bone: 4x4 world delta from rest}, spec).

    The pole is placed by the bowl's centre `bowl` and its direction `dir`
    (butt to bowl); the right hand is `grip` from the butt and the left hand
    `gap` beyond it. Blending these between keys moves the bowl in straight
    lines, so its path past the machines is easy to keep clear. Fist
    directions are derived from the shoulder-to-hand line, square to the
    pole.
    """
    D = {"Root": Matrix.Identity(4)}
    D["Hips"] = (Matrix.Translation(spec["hips_pos"]) @ rot(*spec["hips"])
                 @ Matrix.Translation(-HEAD["Hips"]))
    for name in ("Spine", "Chest", "Neck", "Head"):
        D[name] = D[PARENT[name]] @ about(HEAD[name], rot(*spec[name.lower()]))

    d = V(spec["dir"]).normalized()
    butt = V(spec["bowl"]) - d * POLE_LEN
    rh = butt + d * spec["grip"]
    lh = rh + d * spec["gap"]
    D["Pole"] = (Matrix.Translation(butt) @ pole_rot(d).to_4x4()
                 @ Matrix.Translation(-B0))

    def arm(side, centre, pole):
        ua, fa, hd = f"UpperArm.{side}", f"ForeArm.{side}", f"Hand.{side}"
        s = D["Chest"] @ HEAD[ua]
        v = centre - s
        perp = v - d * v.dot(d)
        direction = (perp.normalized() * .9 + v.normalized() * .1).normalized()
        wrist = centre - direction * HAND_LEN
        e, w = two_bone(s, wrist, (HEAD[fa] - HEAD[ua]).length,
                        (HEAD[hd] - HEAD[fa]).length, pole)
        D[ua] = aim_delta(D["Chest"], HEAD[ua], HEAD[fa], s, e)
        D[fa] = aim_delta(D[ua], HEAD[fa], HEAD[hd], e, w)
        D[hd] = aim_delta(D[fa], HEAD[hd], TAIL[hd], w, w + direction)
        GAPS[side] = (w - wrist).length

    arm("R", rh, V(spec["rpole"]))
    arm("L", lh, V(spec["lpole"]))

    for side in ("L", "R"):
        th, sh, ft = f"Thigh.{side}", f"Shin.{side}", f"Foot.{side}"
        fpos, yaw = V(spec[f"foot_{side}"]), spec[f"yaw_{side}"]
        s = D["Hips"] @ HEAD[th]
        fwd = rot(yaw).to_3x3() @ V((0, 1, 0))
        k, a = two_bone(s, fpos, (HEAD[sh] - HEAD[th]).length,
                        (HEAD[ft] - HEAD[sh]).length, fwd)
        D[th] = aim_delta(D["Hips"], HEAD[th], HEAD[sh], s, k)
        D[sh] = aim_delta(D[th], HEAD[sh], HEAD[ft], k, a)
        D[ft] = Matrix.Translation(a) @ rot(yaw) @ Matrix.Translation(-HEAD[ft])
        GAPS["foot_" + side] = (a - fpos).length
    return D, spec


def head_of(D):
    return D["Pole"] @ (B0 + V((0, 0, POLE_LEN)))


def held(head, rh, gap):
    """Pole spec for the bowl at `head` with the right hand at `rh` and the
    left hand `gap` beyond it."""
    d = (V(head) - V(rh)).normalized()
    return {"bowl": V(head), "dir": d, "grip": POLE_LEN - (V(head) - V(rh)).length,
            "gap": gap}


# Idle: the pole held slanting up across the body, right fist at the right
# hip, left fist in front of the chest, the bowl up by the left shoulder.
IDLE_HEAD = V((-.2, .40, 1.68))
IDLE_RH = V((.29, .29, 1.0))


def base(**kw):
    p = {
        "hips_pos": V((0, -.03, .925)), "hips": (4, 0, 0),
        "spine": (2, -2, 0), "chest": (2, -3, 0), "neck": (0, 0, 0), "head": (4, -6, 0),
        **held(IDLE_HEAD, IDLE_RH, .30),
        "rpole": V((1, -.3, -.6)), "lpole": V((-.3, 1, -.5)),
        "foot_L": V((-.13, -.11, ANKLE_Z)), "yaw_L": 4.0,
        "foot_R": V((.15, -.12, ANKLE_Z)), "yaw_R": -16.0,
    }
    p.update(kw)
    return p


def pose_idle(phase=0.0):
    """Standing at ease, weight rocking from foot to foot, a glance down at
    the pot once a cycle."""
    s, c = math.sin(phase), math.sin(phase + 1.1)
    look = max(0.0, math.sin(phase - .9)) ** 2
    sway = V((.014 * s, 0, .004 * c))
    p = base()
    return base(
        hips_pos=p["hips_pos"] + sway, hips=(6, 0, -2.5 * s),
        spine=(2, -2 - .8 * c, 1.2 * s), chest=(2, -3 - 1.2 * c, 1.0 * s),
        neck=(6 * look, -4 * look, 0), head=(4 + 12 * look, -6 - 10 * look, -1.5 * s),
        bowl=p["bowl"] + sway * 1.2 + V((0, 0, .01 * c)),
    )


# Where the bowl's centre is at the shove's peak, from the crew spot: just
# short of the Fire Pot's flames (which sweep round the bowl as the pot
# turns) and right of the Tar Pit's ladle arm, above both rims.
FIRE_HEAD = V((-.04, .33, .86))
FIRE_DIR = V((-.7, .6, -.4))


def pose_draw():
    """Frame 4: wound back and up, weight on the back foot, the bowl lifted
    high."""
    rh = V((.32, .20, 1.12))
    head = V((-.04, .30, 1.98))
    return base(
        hips_pos=V((.015, -.10, .935)), hips=(-8, 3, -2), spine=(-6, 3, 0), chest=(-6, 4, 0),
        neck=(4, -2, 0), head=(10, -6, 0),
        **held(head, rh, .36), rpole=V((1, -.6, -.3)), lpole=V((-.3, 1, -.3)),
    )


def pose_shove():
    """Frame 8: leaning in, both arms driving the ladle forward and down."""
    return base(
        hips_pos=V((-.01, -.15, .90)), hips=(-6, -16, 0), spine=(-4, -8, 0), chest=(-4, -6, 0),
        neck=(6, -2, 0), head=(6, -10, 0),
        bowl=FIRE_HEAD.copy(), dir=FIRE_DIR.normalized(), grip=.78, gap=.42,
        rpole=V((1, -.3, -.5)), lpole=V((-.3, 1, -.2)),
    )


def pose_follow():
    """Frame 11: the pot throws; the ladle bounces up a little."""
    p = pose_shove()
    p.update(bowl=p["bowl"] + V((0, -.02, .10)), dir=(p["dir"] + V((0, 0, .1))).normalized(),
             hips=(-4, -12, 0), spine=(-2, -6, 0), chest=(-2, -5, 0))
    return p


def pose_rise():
    """Frame 16: the ladle lifted straight back up out of the pot (clear of
    the Tar Pit's swinging arm and the Fire Pot's flames) before it swings
    back across to rest."""
    rh = V((.31, .28, 1.04))
    head = V((-.12, .32, 1.66))
    return base(
        hips_pos=V((0, -.09, .92)), hips=(0, -4, 0), spine=(0, -3, 0), chest=(0, -3, 0),
        neck=(2, -2, 0), head=(6, -8, 0),
        **held(head, rh, .36),
    )


def clips():
    idle0 = pose_idle(0)
    draw, shove, follow, rise = pose_draw(), pose_shove(), pose_follow(), pose_rise()
    F = FIRE_FRAMES

    def idle(t):
        return pose_idle(math.tau * (t % 1.0))

    fire = keyed([(0, idle0, ""), (4 / F, draw, "smooth"), (FIRE_PEAK / F, shove, "in"),
                  (11 / F, follow, "out"), (16 / F, rise, "smooth"), (1, idle0, "smooth")])
    return [("Idle", IDLE_FRAMES, idle), ("Fire", FIRE_FRAMES, fire)]


# ------------------------------------------------------------------- build

def build_rig():
    data = bpy.data.armatures.new("StokerRig")
    arm = bpy.data.objects.new("StokerRig", data)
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


KEYS = {}                 # clip -> [ {bone: (loc, quat)} per frame ], for the seam checks


def bake(arm):
    rest = {b.name: b.matrix_local.copy() for b in arm.data.bones}
    arm.animation_data_create()
    made = []
    for name, frames, fn in clips():
        action = bpy.data.actions.new(name)
        arm.animation_data.action = action
        last = {}
        worst = {}
        KEYS[name] = []
        for frame in range(frames + 1):
            D, _ = solve(fn(frame / frames))
            for k, v in GAPS.items():
                worst[k] = max(worst.get(k, (0, 0)), (round(v, 4), frame))
            keys = {}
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
                keys[bone] = (loc.copy(), q.copy())
                pb = arm.pose.bones[bone]
                pb.rotation_quaternion = q
                pb.keyframe_insert("rotation_quaternion", frame=frame, group=bone)
                if bone in LOC_BONES:
                    pb.location = loc
                    pb.keyframe_insert("location", frame=frame, group=bone)
                else:
                    assert loc.length < 1e-4, (name, frame, bone, loc)
            KEYS[name].append(keys)
        print("M63 stoker reach gaps (units, frame)", name, worst)
        made.append(action)

    def pose_err(a, b):
        err = 0.0
        for bone in a:
            (la, qa), (lb, qb) = a[bone], b[bone]
            err = max(err, (la - lb).length, min((qa - qb).magnitude, (qa + qb).magnitude))
        return err
    print("M63 stoker Idle seam error (last key vs first): %.3g" %
          pose_err(KEYS["Idle"][-1], KEYS["Idle"][0]))
    print("M63 stoker Fire last key vs Idle first key: %.3g" %
          pose_err(KEYS["Fire"][-1], KEYS["Idle"][0]))
    print("M63 stoker Fire first key vs Idle first key: %.3g" %
          pose_err(KEYS["Fire"][0], KEYS["Idle"][0]))
    # Self-check: the keyed pose reproduces the solved world matrices, and
    # the bowl is where it should be at the peak.
    name, frames, fn = clips()[1]
    select_clip(arm, name, FIRE_PEAK, made)
    D, _ = solve(fn(FIRE_PEAK / frames))
    for bone in D:
        got, want = arm.pose.bones[bone].matrix, D[bone] @ rest[bone]
        err = max(abs(got[r][c] - want[r][c]) for r in range(4) for c in range(4))
        assert err < 1e-4, (bone, err)
    tip = head_of(D)
    print("M63 stoker bowl at Fire %d (Blender, from the crew spot): x %.3f, ahead (+Y) "
          "%.3f, height %.3f" % (FIRE_PEAK, tip.x, tip.y, tip.z))
    assert (tip - FIRE_HEAD).length < 1e-3, tip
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
    return made


def build():
    mm.clear_scene()
    scene = bpy.context.scene
    scene.render.fps, scene.render.fps_base = FPS, 1
    scene.frame_start, scene.frame_end = 0, IDLE_FRAMES
    arm = build_rig()
    geo = build_figure_geo()
    figure = geo.to_object("Stoker", material("StokerMat"))
    skin(figure, arm, geo)
    actions = bake(arm)
    print("M63 stoker triangles", geo.tris(), "joints", len(BONES))
    assert geo.tris() <= 2900, geo.tris()
    assert len(BONES) <= 20
    return arm, figure, actions


# ----------------------------------------------------------------- checks

PARTS = {"Pole": "pole", "Hand.L": "lhand", "Hand.R": "rhand", "ForeArm.L": "larm",
         "ForeArm.R": "rarm", "UpperArm.L": "uarm", "UpperArm.R": "uarm",
         "Thigh.L": "legL", "Shin.L": "legL", "Foot.L": "legL",
         "Thigh.R": "legR", "Shin.R": "legR", "Foot.R": "legR"}


def part_labeller(figure):
    names = {g.index: g.name for g in figure.vertex_groups}
    vpart = []
    for v in figure.data.vertices:
        best = max(v.groups, key=lambda g: g.weight)
        vpart.append(PARTS.get(names[best.group], "torso"))

    def label(o, p):
        parts = {vpart[i] for i in p.vertices}
        return "pole" if "pole" in parts else sorted(parts)[0]
    return label


SELF_PAIRS = [("pole", "torso"), ("pole", "legL"), ("pole", "legR"), ("pole", "larm"),
              ("pole", "rarm"), ("pole", "uarm"), ("larm", "torso"), ("rarm", "torso"),
              ("lhand", "torso"), ("rhand", "torso"), ("legL", "legR")]


def self_check(arm, figure, actions):
    label = part_labeller(figure)
    for name, frames, _ in clips():
        found = {}
        for f in range(frames + 1):
            select_clip(arm, name, f, actions)
            t = world_tris([figure], label)
            for a, b in SELF_PAIRS:
                if a in t and b in t and t[a].overlap(t[b]):
                    found.setdefault(f"{a}/{b}", []).append(f)
        print("M63 stoker self-overlap", name, summarise(found) or "none")


def low_point(arm, figure, actions):
    """The lowest vertex and the posed bounding box over both clips."""
    lo, hi = V((9, 9, 9)), V((-9, -9, -9))
    for name, frames, _ in clips():
        for f in range(frames + 1):
            select_clip(arm, name, f, actions)
            deps = bpy.context.evaluated_depsgraph_get()
            eo = figure.evaluated_get(deps)
            me = eo.to_mesh()
            m = figure.matrix_world
            for v in me.vertices:
                p = m @ v.co
                lo = V((min(lo.x, p.x), min(lo.y, p.y), min(lo.z, p.z)))
                hi = V((max(hi.x, p.x), max(hi.y, p.y), max(hi.z, p.z)))
            eo.to_mesh_clear()
    print("M63 stoker lowest vertex over both clips: z %.3g" % lo.z)
    print("M63 stoker posed bounds over both clips (Blender): min (%.3f, %.3f, %.3f) "
          "max (%.3f, %.3f, %.3f)" % (*lo, *hi))
    return lo.z


def root_of(o):
    while o.parent:
        o = o.parent
    return o


def pot_parts(machine):
    return [o for o in bpy.data.objects if o.type == "MESH" and root_of(o).name == machine]


def pot_state(machine, yaw=0.0, swing=0.0, lively=1.0):
    """The base turned by -yaw under the crew (the crew turns with the
    machine's Turn node, the base does not), the arm or spout swung, the
    bubbles or flames at `lively` (0 rest, 1 their largest in the game)."""
    obs = bpy.data.objects
    for o in obs:
        if o.type == "MESH" and "rest_rot" not in o:
            o.rotation_mode = "QUATERNION"
            o["rest_rot"] = list(o.rotation_quaternion)
            o["rest_scale"] = list(o.scale)
    if machine == "TarPit":
        obs["TarPitBase"].rotation_quaternion = Quaternion((0, 0, 1), math.radians(-yaw))
        obs["TarPitArm"].rotation_quaternion = Quaternion((1, 0, 0), swing)
        for k in (1, 2, 3):
            obs[f"TarBubble{k}"].scale = [1 + .25 * lively] * 3
    else:
        obs["FirePotBase"].rotation_quaternion = Quaternion((0, 0, 1), math.radians(-yaw))
        obs["FirePotSpout"].rotation_quaternion = Quaternion((1, 0, 0), swing)
        for k in (1, 2, 3):
            f = obs[f"Flame{k}"]
            # Game: y (up) to 1.24 * 1.5 while it fires, x and z by 6 %, a lean of .06 rad.
            f.scale = (1 + .06 * lively, 1 + .06 * lively, 1 + .86 * lively)
            f.rotation_quaternion = Quaternion((0, 1, 0), .06 * lively)
    bpy.context.view_layer.update()


def pot_check(arm, figure, actions, machine):
    swings = (0, -.4, -.8, -1.2) if machine == "TarPit" else (0, .3, .6, .85)
    parts = pot_parts(machine)
    label = part_labeller(figure)
    states = []
    for yaw in (0, 60, 120, 180, 240, 300):
        for swing in swings:
            pot_state(machine, yaw, swing, 1.0 if swing else 0.0)
            merged = world_tris(parts)["all"]
            states.append(((yaw, swing), merged, world_tris(parts, lambda o, p: o.name)))
    found, gap = {}, {}
    for name, frames, _ in clips():
        for f in range(frames + 1):
            select_clip(arm, name, f, actions)
            t = world_tris([figure], label)
            for (yaw, swing), merged, per in states:
                for a, ta in t.items():
                    if ta.overlap(merged):
                        for b, tb in per.items():
                            if ta.overlap(tb):
                                found.setdefault(f"{name}:{a}/{b}", []).append(f)
    print("M63 stoker vs", machine, "(6 base yaws x swings", swings, ") overlaps:",
          summarise(found) or "none")
    pot_state(machine)
    return found


def clearance(arm, figure, actions, machine):
    """Smallest distance from the figure's vertices to the machine at rest
    (a rough margin: vertex to nearest surface)."""
    pot_state(machine)
    tree = world_tris(pot_parts(machine))["all"]
    best = (9.0, None)
    for name, frames, _ in clips():
        for f in range(0, frames + 1, 2):
            select_clip(arm, name, f, actions)
            deps = bpy.context.evaluated_depsgraph_get()
            eo = figure.evaluated_get(deps)
            me = eo.to_mesh()
            m = figure.matrix_world
            for v in me.vertices:
                hit = tree.find_nearest(m @ v.co)
                if hit[0] is not None and hit[3] < best[0]:
                    best = (hit[3], (name, f))
            eo.to_mesh_clear()
    print("M63 stoker nearest approach to", machine, "at rest: %.3f" % best[0], best[1])


# ----------------------------------------------------------------- preview

def light(kind):
    scene = bpy.context.scene
    bg = scene.world.node_tree.nodes["Background"]
    sun = bpy.data.objects["PreviewSun"]
    if kind == "night":
        bg.inputs[0].default_value = (.05, .08, .2, 1)
        bg.inputs[1].default_value = .55
        sun.data.energy = .9
        sun.data.color = (.55, .68, 1.0)
    else:
        bg.inputs[0].default_value = (.42, .5, .38, 1)
        bg.inputs[1].default_value = .9
        sun.data.energy = 3.2
        sun.data.color = (1, 1, 1)


def previews(arm, figure, actions, folder, pots_path):
    os.makedirs(folder, exist_ok=True)
    cam = setup_stage()
    self_check(arm, figure, actions)
    low_point(arm, figure, actions)
    keys = [("idle_f0", "Idle", 0), ("idle_f40", "Idle", 40), ("idle_f80", "Idle", 80),
            ("fire_f4", "Fire", 4), ("fire_f7", "Fire", 7), ("fire_f8", "Fire", 8),
            ("fire_f11", "Fire", 11), ("fire_f13", "Fire", 13), ("fire_f16", "Fire", 16),
            ("fire_f24", "Fire", 24)]
    for label, clip, frame in keys:
        select_clip(arm, clip, frame, actions)
        shot(cam, os.path.join(folder, f"alone_{label}_game.png"), 40, 55)
        shot(cam, os.path.join(folder, f"alone_{label}_side.png"), 90, 5)
    select_clip(arm, "Idle", 0, actions)
    shot(cam, os.path.join(folder, "alone_idle_f0_front.png"), 0, 5)
    shot(cam, os.path.join(folder, "alone_idle_f0_back.png"), 200, 30)
    select_clip(arm, "Fire", 8, actions)
    shot(cam, os.path.join(folder, "alone_fire_f8_top.png"), 0, 89.9)

    # At the pots.
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=pots_path)
    for o in set(bpy.data.objects) - before:
        if o.parent is None and o.name.split(".")[0] in ("Glob", "FlameShot", "MarkL2",
                                                         "MarkA", "MarkB"):
            o.hide_render = True
    bpy.context.view_layer.update()
    for machine in ("TarPit", "FirePot"):
        spot = bpy.data.objects[machine + "CrewSpot"]
        turn = bpy.data.objects[machine + "Turn"]
        rel = turn.matrix_world.inverted() @ spot.matrix_world.translation
        print("M63 stoker", spot.name, "relative to", turn.name, "(Blender):",
              tuple(round(c, 3) for c in rel), "spot rotation",
              tuple(round(c, 4) for c in spot.matrix_world.to_quaternion()))
        arm.matrix_world = spot.matrix_world.copy()
        bpy.context.view_layer.update()
        for o in bpy.data.objects:
            if o.type == "MESH" and o.name != "Stoker":
                r = root_of(o).name
                o.hide_render = r != machine
        pot_check(arm, figure, actions, machine)
        clearance(arm, figure, actions, machine)
        tgt = (spot.matrix_world.translation + turn.matrix_world.translation) / 2
        tgt = (tgt.x, tgt.y, .75)
        for label, clip, frame, swing in (("idle_f0", "Idle", 0, 0.0),
                                          ("fire_f8", "Fire", 8, 0.0),
                                          ("fire_f12", "Fire", 12, None)):
            if swing is None:
                swing = -.8 if machine == "TarPit" else .6
            pot_state(machine, 0, swing, 1.0 if swing else 0.0)
            select_clip(arm, clip, frame, actions)
            base_name = f"{machine.lower()}_{label}"
            shot(cam, os.path.join(folder, base_name + "_game.png"), 40, 55, scale=2.6, target=tgt)
            shot(cam, os.path.join(folder, base_name + "_side.png"), 90, 5, scale=2.6, target=tgt)
            if frame == 8:
                shot(cam, os.path.join(folder, base_name + "_top.png"), 0, 89.9, scale=2.6,
                     target=tgt)
        pot_state(machine)
    arm.matrix_world = Matrix.Identity(4)
    for o in set(bpy.data.objects) - before:
        bpy.data.objects.remove(o, do_unlink=True)


def lineup(folder, art, stoker_path=None):
    """Archer, Musketeer, Gunner, Guard and Stoker in a row across the game
    camera's view, by day and night on grass, and a small still where the
    Stoker is about 60 px tall."""
    os.makedirs(folder, exist_ok=True)
    scene = bpy.context.scene
    if stoker_path:
        mm.clear_scene()
        scene.render.fps, scene.render.fps_base = FPS, 1
        s_arm, s_acts, s_objs = imported(stoker_path)
        print("M63 stoker reimport objects", sorted(o.name for o in s_objs))
        print("M63 stoker reimport actions", sorted(a.name for a in s_acts))
    else:
        keep = {"StokerRig", "Stoker"}
        for o in list(bpy.data.objects):
            if o.name not in keep:
                bpy.data.objects.remove(o, do_unlink=True)
        s_arm = bpy.data.objects["StokerRig"]
        s_acts = [a for a in bpy.data.actions if a.name in ("Idle", "Fire")]
        s_objs = [s_arm, bpy.data.objects["Stoker"]]
    cam = setup_stage()
    figures = [("longbow-archer.glb", "Idle", 0, "Draw", 10),
               ("musketeer.glb", "Idle", 0, "Draw", 8),
               ("crew.glb", "Idle", 0, "Fire", 10),
               ("guard.glb", "Idle", 0, "Strike", 7)]
    hide = ("Platform", "Arrow", "NockedArrow", "MusketBall", "Barricade", "BarricadeBroken")
    across = V((-math.cos(math.radians(40)), math.sin(math.radians(40)), 0))
    rows = []
    for k, (fname, i_clip, i_frame, a_clip, a_frame) in enumerate(figures):
        a, acts, objs = imported(os.path.join(art, fname))
        for o in objs:
            if o.parent is None:
                o.location += across * (k - 2) * 1.2
            if o.name.split(".")[0] in hide:
                o.hide_render = True
        rows.append((a, acts, i_clip, i_frame, a_clip, a_frame))
    for o in s_objs:
        if o.parent is None:
            o.location += across * 2 * 1.2
    rows.append((s_arm, s_acts, "Idle", 0, "Fire", FIRE_PEAK))
    scene.render.resolution_x, scene.render.resolution_y = 640, 200
    ground_plane("#5C8040", z=0)
    for when in ("day", "night"):
        light(when)
        for pose in ("idle", "action"):
            for a, acts, i_clip, i_frame, a_clip, a_frame in rows:
                if pose == "idle":
                    show(a, acts, i_clip, i_frame)
                else:
                    show(a, acts, a_clip, a_frame)
            shot(cam, os.path.join(folder, f"lineup_{pose}_{when}.png"), 40, 55,
                 scale=640 / 85, target=(0, 0, .8))
    light("day")

    # The Stoker alone, small: find the scale that makes it ~60 px tall.
    for a, *_ in rows[:-1]:
        for o in bpy.data.objects:
            if root_of(o) == root_of(a) and o.type == "MESH":
                o.hide_render = True
    for o in s_objs:
        if o.parent is None:
            o.location -= across * 2 * 1.2
    ground = bpy.data.objects["PreviewGround"]
    scene.render.resolution_x = scene.render.resolution_y = 120
    scene.render.film_transparent = True
    ground.hide_render = True
    s_target = (0, 0, .85)
    scale = 3.0
    path = os.path.join(folder, "small_probe.png")
    for pose, clip, frame in (("idle", "Idle", 0), ("fire_f8", "Fire", FIRE_PEAK)):
        show(s_arm, s_acts, clip, frame)
        for _ in range(3):
            shot(cam, path, 40, 55, scale=scale, target=s_target)
            img = bpy.data.images.load(path)
            w, h = img.size
            px = list(img.pixels)
            rows_hit = [y for y in range(h) if any(px[(y * w + x) * 4 + 3] > .5 for x in range(w))]
            tall = (max(rows_hit) - min(rows_hit) + 1) if rows_hit else 0
            bpy.data.images.remove(img)
            if pose != "idle" or abs(tall - 60) <= 1:
                break
            scale *= tall / 60
        print("M63 stoker small", pose, "height %d px at ortho scale %.3f" % (tall, scale))
        scene.render.film_transparent = False
        ground.hide_render = False
        shot(cam, os.path.join(folder, f"small_60px_{pose}.png"), 40, 55, scale=scale,
             target=s_target)
        scene.render.film_transparent = True
        ground.hide_render = True
    os.remove(path)
    scene.render.film_transparent = False


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []

    def opt(flag, default=None):
        return argv[argv.index(flag) + 1] if flag in argv else default
    here = os.path.dirname(os.path.abspath(__file__))
    art = os.path.abspath(opt("--art", os.path.join(here, "..", "..", "assets", "art-3d")))
    preview = opt("--preview")
    no_export = "--no-export" in argv
    if "--out" not in argv and not no_export:
        sys.exit("m63_stoker.py: --out FILE.glb (or --no-export) is required")
    out = None if no_export else os.path.abspath(opt("--out"))
    arm, figure, actions = build()
    if out:
        export(out)
    if preview:
        previews(arm, figure, actions, preview,
                 os.path.abspath(opt("--pots", os.path.join(art, "tower-pots.glb"))))
        lineup(preview, art, out)


if __name__ == "__main__":
    main()
