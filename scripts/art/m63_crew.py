"""Milestone 63: the gun crew figure (Gunner), built by script in the style of the bold archer.

One Gunner stands at the Cannon's CannonCrewSpot and at the Mortar's
MortarCrewSpot (m61b_guns.py) and works the gun. The figure keeps the
skeleton, proportions, rest pose, material and the weight of shapes of the
Longbow archer (m61b_archer.py) and the Musketeer (m63_musketeer.py): big,
few masses, a dark body and bright trim. What makes it a gunner at 60-110 px
from a high three-quarter camera: a round bright brass helmet (the archer
wears a hood, the Musketeer a wide plumed hat), a dark crimson short coat
with gold edging, near-black slate breeches, a wide cream apron with a dark
belt and brass buckle, big cream gauntlets, pale boot cuffs, and a linstock
about twice as thick as a real one (amber staff, brass forked head, a hot
orange-yellow match at the tip).

The 18 body bones are the archer's; one Linstock bone (location and
rotation, child of Root) carries the staff. The skeleton, the geometry
helpers, the camera and the export settings are imported from
m63_musketeer.py; the poses and clips are this script's own.

Both crew spots lie on the gun's left (-X), a little behind the trunnions,
so the Gunner stands facing +Y (the way the gun aims) with the body
half-turned to its right, toward the gun. The touch-hole the linstock
reaches at Fire frame 10 is about 0.49 to the figure's right (+X) and 0.57
above its feet: the top of the Cannon's breech just ahead of the base ring,
and the back of the Mortar's tube just behind its breech band. No yaw is
needed at either spot.

Run headless (Blender 4.5 LTS):

    Blender -b --factory-startup -P scripts/art/m63_crew.py -- --out FILE.glb
        [--preview DIR]            also render preview stills of the built
                                   scene, alone and at both crew spots of
                                   --guns, and print collision checks
        [--reimport FILE.glb]      instead of building: import a .glb, render
                                   Fire frame 10 from it into --preview DIR,
                                   and the archer, Musketeer and Gunner in a row
        [--guns FILE.glb]          the gun machines (default
                                   assets/art-3d/tower-guns.glb)
        [--archer FILE.glb]        with --reimport (default
                                   assets/art-3d/longbow-archer.glb)
        [--musketeer FILE.glb]     with --reimport (default
                                   assets/art-3d/musketeer.glb)

Blender space: Z up, the Gunner faces +Y, feet on Z=0 at the crew spot,
1.75 units tall (the game scales the figure; nothing here is pre-scaled).
The rest pose is a T-pose facing +Y; every pose is solved in this script
(forward kinematics for the trunk, two-bone IK for arms and legs, the right
hand held to a point on the linstock) and baked to one key per frame, so
the build is deterministic and has no constraints.
"""

import math
import os
import sys

import bpy
from mathutils import Matrix, Quaternion, Vector
from mathutils.bvhtree import BVHTree

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True   # leave no __pycache__ in the repo
import m63_musketeer as mm  # noqa: E402  (module has a __main__ guard)

from m63_musketeer import (  # noqa: E402
    ANKLE_Z, ELB, HAND_LEN, HIP_Z, SHO, WRI, Geo, about, aim_delta, clip_named, ease,
    export, ground_plane, imported, material, rot, setup_stage, shot, show, two_bone)

FPS = 60
# One frame is one sim tick. A clip of N frames has N + 1 keys (0..N) and
# lasts N/60 s, as the archer's and the Musketeer's do.
IDLE_FRAMES, FIRE_FRAMES, CHEER_FRAMES = 120, 30, 40
FIRE_TOUCH = 10           # the linstock touches the vent: the gun fires

# Palette. Same reasoning as the archer: the ground is mid green grass and a
# light tan road, by day and under dim blue night light, so the body is dark
# and the trim light and saturated. Crimson is told apart from the archer's
# green and the Musketeer's navy; the brass helmet and cream apron are the
# big bright shapes.
COAT = "#7A1A26"          # short coat and shoulder cape: dark crimson
SLEEVE = "#8C2231"        # sleeves, a step lighter so the arms read on the body
BREECH = "#1C2030"        # near-black slate
HELMET = "#FFC23A"        # bright brass dome
HELMET_DK = "#D08A24"     # rolled rim, a step darker
TRIM = "#FFC93C"          # gold: coat hem, cape edge, gauntlet tops
CREAM = "#F4E4BC"         # apron, gauntlets, gloves
BELT = "#3A2216"
SKIN = "#EDAD80"
HAIR = "#3A2418"
BOOT = "#3E2418"
BOOT_CUFF = "#F4E4BC"
STAFF = "#F7A436"         # warm amber staff (the archer's stave family)
FERRULE = "#3A4050"
BRASS = "#FFC93C"
MATCH_LO = "#E0301A"      # the match: glowing red below ...
MATCH_MID = "#FF7A1A"     # hot orange ...
MATCH_HI = "#FFD23A"      # ... to a yellow tip

V = Vector

# ---------------------------------------------------------------- skeleton

LS_LEN = 1.10             # butt to the middle of the glowing match (the tip)
GRIP_REST = .95           # the right hand's grip, from the butt, at rest
# Rest: the staff upright in the right hand, which is at its T-pose place.
B0 = V((WRI.x + HAND_LEN, 0, 1.42 - GRIP_REST))

BODY_BONES = [b for b in mm.BONES if b[0] not in ("Musket", "Ramrod")]
assert len(BODY_BONES) == 18, [b[0] for b in BODY_BONES]
BONES = BODY_BONES + [("Linstock", "Root", B0.copy(), B0 + V((0, 0, .2)))]
HEAD = {name: head for name, _, head, _ in BONES}
TAIL = {name: tail for name, _, _, tail in BONES}
PARENT = {name: parent for name, parent, _, _ in BONES}
LOC_BONES = ("Hips", "Linstock")


# ---------------------------------------------------------------- geometry

# Short coat: (z, half-width along X, half-depth along Y), hem to collar.
COAT_PROFILE = [(.70, .232, .182), (.78, .212, .162), (.90, .19, .138),
                (1.05, .167, .12), (1.17, .184, .127), (1.27, .212, .137),
                (1.38, .222, .142), (1.45, .172, .112), (1.49, .07, .07)]


def coat_r(z):
    if z <= COAT_PROFILE[0][0]:
        z0, x0, y0 = COAT_PROFILE[0]
        return x0 + (z0 - z) * .25, y0 + (z0 - z) * .3     # flare below the hem
    for (z0, x0, y0), (z1, x1, y1) in zip(COAT_PROFILE, COAT_PROFILE[1:]):
        if z <= z1:
            t = (z - z0) / (z1 - z0)
            return x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
    return COAT_PROFILE[-1][1], COAT_PROFILE[-1][2]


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


def apron(g):
    """A wide cream apron on the front of the coat, bib to knee, with a
    thickness so it reads from both sides (the material culls back faces)."""
    col = mm.rgb(CREAM)
    rows = [(1.31, 28), (1.22, 32), (1.10, 38), (1.0, 41), (.88, 44), (.76, 46),
            (.66, 47), (.60, 47)]
    n = 9
    outer, inner = [], []
    for z, half in rows:
        rx, ry = coat_r(z)
        w = body_weights(z)
        ro, ri = [], []
        for i in range(n):
            a = math.radians(90 - half + 2 * half * i / (n - 1))
            for out, ring in ((.03, ro), (.012, ri)):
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


def helmet(g, w):
    """Round brass helmet, a little higher at the front, with a darker
    rolled rim and a small knob on top."""
    ax = V((0, -.2, 1)).normalized()
    c0 = V((0, .006, 1.652))
    secs = [(c0 + ax * -.006, .146, .152), (c0 + ax * .016, .153, .159),
            (c0 + ax * .03, .138, .144), (c0 + ax * .072, .131, .137),
            (c0 + ax * .112, .112, .118), (c0 + ax * .142, .078, .082),
            (c0 + ax * .158, .028, .028)]
    g.loft(secs, HELMET, w, sides=12, ref=(1, 0, 0), axis=ax,
           cols=(HELMET_DK, HELMET_DK, HELMET, HELMET, HELMET, HELMET, HELMET))
    top = c0 + ax * .158
    g.ellipsoid(top + ax * .012, ax, .018, .03, .03, HELMET_DK, w, sides=6, steps=(-50, 0, 50))


def linstock_geo(g):
    """The linstock at rest: upright, butt at B0, along +Z. About twice as
    thick as a real one; the match tip is LS_LEN above the butt."""
    w = {"Linstock": 1}

    def S(s, x=0.0, y=0.0):
        return B0 + V((x, y, s))
    g.loft([(S(-.005), .03, .03), (S(.06), .03, .03)], FERRULE, w, sides=6, ref=(1, 0, 0))
    g.loft([(S(.06), .027, .027), (S(.55), .025, .025), (S(.985), .022, .022)],
           STAFF, w, sides=6, ref=(1, 0, 0), caps=(False, True))
    g.loft([(S(.965), .035, .035), (S(1.01), .035, .035)], BRASS, w, sides=6, ref=(1, 0, 0))
    for sx in (-1, 1):
        g.loft([(S(1.0, sx * .012), .014, .014), (S(1.035, sx * .04), .014, .014),
                (S(1.075, sx * .044), .012, .012)], BRASS, w, sides=4, ref=(0, 1, 0))
    g.loft([(S(1.045), .018, .018), (S(1.065), .042, .042), (S(1.095), .056, .056),
            (S(1.125), .048, .048), (S(1.155), .02, .02)],
           MATCH_LO, w, sides=8, ref=(1, 0, 0),
           cols=(MATCH_LO, MATCH_MID, MATCH_MID, MATCH_HI, MATCH_HI))


def build_figure_geo():
    g = Geo()
    hips, chest, head = {"Hips": 1}, {"Chest": 1}, {"Head": 1}

    # Legs: slate breeches, boots with a wide pale cuff below the knee.
    g.ellipsoid((0, 0, .86), (0, 0, 1), .1, .17, .12, BREECH, hips, sides=8,
                steps=(-60, -20, 20, 60))
    for side, sx in (("L", -1), ("R", 1)):
        x = sx * .095
        shin = {f"Shin.{side}": 1}
        g.capsule((x, 0, HIP_Z - .08), (x, 0, .50), .095, .078, BREECH, {f"Thigh.{side}": 1})
        g.capsule((x, 0, .45), (x, 0, ANKLE_Z), .086, .08, BOOT, shin)
        g.loft([((x, 0, .36), .092, .092), ((x, 0, .40), .11, .11), ((x, 0, .46), .12, .12)],
               BOOT_CUFF, shin, axis=(0, 0, 1), caps=(False, True))
        g.loft([((x, -.095, .04), .046, .04), ((x, -.055, .065), .076, .065),
                ((x, .06, .055), .076, .055), ((x, .155, .04), .07, .04),
                ((x, .215, .028), .046, .024)],
               BOOT, {f"Foot.{side}": 1}, axis=(0, 1, 0))

    # Short crimson coat with a gold hem, the cream apron, a dark belt with
    # a brass buckle.
    g.loft([((0, 0, z), rx, ry, body_weights(z)) for z, rx, ry in COAT_PROFILE],
           COAT, sides=10, axis=(0, 0, 1))
    g.loft([((0, 0, .685), .242, .192), ((0, 0, .735), .234, .184)], TRIM, hips, sides=10,
           axis=(0, 0, 1), caps=(True, False))
    apron(g)
    bw = {"Hips": .5, "Spine": .5}
    g.loft([((0, 0, .975), .208, .163), ((0, 0, 1.0), .214, .169), ((0, 0, 1.04), .205, .162)],
           BELT, bw, sides=10, axis=(0, 0, 1))
    rx, ry = coat_r(1.005)
    g.box((0, ry + .052, 1.005), (.08, .03, .065), BRASS, bw)

    # Neck, the archer's big head, hair at the back, the brass helmet.
    g.capsule((0, 0, 1.44), (0, 0, 1.55), .056, .054, SKIN, {"Neck": 1})
    g.ellipsoid((0, .015, 1.655), (0, 0, 1), .135, .112, .118, SKIN, head, sides=10,
                steps=(-78, -48, -18, 12, 42, 72))
    g.box((0, .135, 1.64), (.03, .03, .05), "#D08A62", head)        # nose
    g.loft([((0, -.07, 1.66), .124, .07), ((0, -.08, 1.60), .13, .075),
            ((0, -.085, 1.52), .12, .06), ((0, -.07, 1.47), .08, .04)],
           HAIR, head, sides=10, axis=(0, 0, -1))
    helmet(g, head)

    # Shoulder cape in coat crimson with a gold edge.
    g.loft([((0, 0, 1.30), .29, .19), ((0, 0, 1.38), .29, .19),
            ((0, 0, 1.46), .27, .17), ((0, 0, 1.52), .21, .14),
            ((0, 0, 1.565), .11, .10, {"Chest": .5, "Neck": .5})],
           COAT, chest, sides=12, axis=(0, 0, 1))
    g.loft([((0, 0, 1.282), .302, .198), ((0, 0, 1.322), .298, .196)], TRIM, chest,
           sides=12, axis=(0, 0, 1), caps=(True, False))

    # Arms: crimson sleeves, big flared cream gauntlets with a gold top edge,
    # chunky cream gloved hands.
    for side, sx in (("L", -1), ("R", 1)):
        def p(v):
            return V((sx * v.x, v.y, v.z))
        fore = {f"ForeArm.{side}": 1}
        g.capsule(p(SHO), p(ELB), .078, .07, SLEEVE, {f"UpperArm.{side}": 1}, ref=(0, 0, 1))
        g.capsule(p(ELB), p(WRI), .068, .062, SLEEVE, fore, ref=(0, 0, 1))
        g.loft([(p(WRI), .08, .08), (p(WRI - V((.10, 0, 0))), .106, .106),
                (p(WRI - V((.13, 0, 0))), .11, .11)],
               CREAM, fore, ref=(0, 0, 1), caps=(True, False))
        g.loft([(p(WRI - V((.13, 0, 0))), .11, .11), (p(WRI - V((.155, 0, 0))), .11, .11),
                (p(WRI - V((.155, 0, 0))), .062, .062)],
               TRIM, fore, ref=(0, 0, 1), caps=(False, False))
        g.ellipsoid(p(WRI + V((.062, 0, 0))), (sx, 0, 0), .076, .058, .064, CREAM,
                    {f"Hand.{side}": 1}, ref=(0, 1, 0), steps=(-70, -35, 0, 35, 70))

    linstock_geo(g)
    return g


# ------------------------------------------------------------------ posing

GAPS = {}


def staff_hand(butt, direction, grip):
    """Hand centre on a staff with its butt at `butt`, pointing `direction`."""
    return V(butt) + V(direction).normalized() * grip


def staff_to(tip, hand):
    """Staff through `hand` with its tip at `tip`: (direction, grip)."""
    d = V(tip) - V(hand)
    return d.normalized(), LS_LEN - d.length


def solve(spec):
    """Pose spec -> ({bone: 4x4 world delta from rest}, resolved spec).

    The staff is placed by the right hand's centre `ls_hand`, its direction
    `ls_dir` (butt to tip) and `grip`, the hand's distance from the butt.
    The left hand goes to `lh` in the frame of `lh_space` (hips, chest or
    world); the resolved spec has it in world space so poses blend in one
    frame.
    """
    D = {"Root": Matrix.Identity(4)}
    D["Hips"] = (Matrix.Translation(spec["hips_pos"]) @ rot(*spec["hips"])
                 @ Matrix.Translation(-HEAD["Hips"]))
    for name in ("Spine", "Chest", "Neck", "Head"):
        D[name] = D[PARENT[name]] @ about(HEAD[name], rot(*spec[name.lower()]))

    d = V(spec["ls_dir"]).normalized()
    hand = V(spec["ls_hand"])
    butt = hand - d * spec["grip"]
    q = V((0, 0, 1)).rotation_difference(d)
    D["Linstock"] = (Matrix.Translation(butt) @ q.to_matrix().to_4x4()
                     @ Matrix.Translation(-B0))

    def arm(side, centre, direction, pole):
        ua, fa, hd = f"UpperArm.{side}", f"ForeArm.{side}", f"Hand.{side}"
        wrist = centre - direction * HAND_LEN
        s = D["Chest"] @ HEAD[ua]
        e, w = two_bone(s, wrist, (HEAD[fa] - HEAD[ua]).length,
                        (HEAD[hd] - HEAD[fa]).length, pole)
        D[ua] = aim_delta(D["Chest"], HEAD[ua], HEAD[fa], s, e)
        D[fa] = aim_delta(D[ua], HEAD[fa], HEAD[hd], e, w)
        D[hd] = aim_delta(D[fa], HEAD[hd], TAIL[hd], w, w + direction)
        GAPS[side] = (w - wrist).length

    arm("R", hand, V(spec["rh_dir"]).normalized(), V(spec["rpole"]))
    space = spec["lh_space"]
    m = Matrix.Identity(4) if space == "world" else D["Hips" if space == "hips" else "Chest"]
    lh = m @ V(spec["lh"])
    lh_dir = (m.to_3x3() @ V(spec["lh_dir"])).normalized()
    lpole = m.to_3x3() @ V(spec["lpole"])
    arm("L", lh, lh_dir, lpole)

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
    resolved = dict(spec, lh_space="world", lh=lh.copy(), lh_dir=lh_dir.copy(),
                    lpole=lpole.copy())
    return D, resolved


def resolve(spec):
    return solve(spec)[1]


def tip_of(D):
    return D["Linstock"] @ (B0 + V((0, 0, LS_LEN)))


def blend(a, b, t):
    out = {}
    for key, va in a.items():
        vb = b[key]
        if isinstance(va, Vector):
            out[key] = va.lerp(vb, t)
        elif isinstance(va, tuple):
            out[key] = tuple(x + (y - x) * t for x, y in zip(va, vb))
        elif isinstance(va, (int, float)):
            out[key] = va + (vb - va) * t
        else:
            out[key] = va
    return out


def keyed(keys):
    """keys: [(time 0..1, resolved spec, easing into this key)] -> f(t).
    At a key time the key's own spec is returned, so clips that start or end
    on Idle frame 0 match it exactly."""
    def f(t):
        for (t0, a, _), (t1, b, kind) in zip(keys, keys[1:]):
            if t <= t1 + 1e-9:
                u = ease(kind, min(max((t - t0) / (t1 - t0), 0), 1))
                if u <= 0:
                    return a
                if u >= 1:
                    return b
                return blend(a, b, u)
        return keys[-1][1]
    return f


# Idle stance: half-turned to the right, toward the gun; the linstock planted
# ahead of the right foot (the gap between the right leg and the gun is too
# narrow for it), the left fist on the hip.
IDLE_BUTT = V((.15, .31, 0))
IDLE_DIR = V((0, -.06, 1)).normalized()


def base(**kw):
    p = {
        "hips_pos": V((0, 0, .925)), "hips": (-32, 0, 0),
        "spine": (8, 0, 0), "chest": (10, 0, 0), "neck": (6, 0, 0), "head": (8, 0, 0),
        "ls_hand": staff_hand(IDLE_BUTT, IDLE_DIR, GRIP_REST), "ls_dir": IDLE_DIR.copy(),
        "grip": GRIP_REST, "rh_dir": V((.55, .8, -.15)), "rpole": V((1, -.2, 0)),
        "lh_space": "hips", "lh": V((-.27, .03, 1.0)), "lh_dir": V((.35, .25, -.9)),
        "lpole": V((-1, -.35, .1)),
        "foot_L": V((-.13, .04, ANKLE_Z)), "yaw_L": -12.0,
        "foot_R": V((.09, -.06, ANKLE_Z)), "yaw_R": -25.0,
    }
    p.update(kw)
    return p


def pose_idle(phase=0.0):
    s, c = math.sin(phase), math.sin(phase + 1.1)
    return base(
        hips_pos=V((.005 * s, 0, .925 + .004 * c)),
        spine=(8, -.8 * c, .4 * s), chest=(10, -1.4 * c, .5 * s),
        head=(8 + 7 * math.sin(phase + .6), 2 * c, 0),
    )


# The vent, relative to the crew spot, that both guns share closely enough:
# 0.49 to the right (+X), just ahead (+Y), 0.565 above the feet: the
# match (radius 0.056) then just meets the metal of either gun.
VENT = V((.49, .03, .565))


def pose_lift():
    """Frame 4: turning in, the staff raised and tipping forward."""
    return base(
        hips_pos=V((.02, -.01, .905)), hips=(-52, -3, 0), spine=(-2, -3, 0), chest=(-4, -4, 0),
        neck=(-2, -6, 0), head=(-4, -8, 0),
        ls_hand=V((.29, -.02, 1.10)), ls_dir=V((.15, .55, .82)), grip=.80,
        rh_dir=V((.3, .5, -.8)), rpole=V((.2, -1, -.5)),
        foot_R=V((.07, -.11, ANKLE_Z)), yaw_R=-22.0,
    )


LOWER_HAND, LOWER_TIP = V((.19, -.30, 1.0)), V((.44, -.06, .90))


def pose_lower():
    """Frame 7: the tip forward, past level, coming down; the butt swings
    out behind on the figure's right."""
    return base(
        hips_pos=V((.05, -.04, .89)), hips=(-66, -7, 0), spine=(0, -7, 0), chest=(-4, -8, 0),
        neck=(0, -10, 0), head=(0, -14, 0),
        ls_hand=LOWER_HAND, ls_dir=staff_to(LOWER_TIP, LOWER_HAND)[0],
        grip=staff_to(LOWER_TIP, LOWER_HAND)[1],
        rh_dir=V((.1, .45, -.9)), rpole=V((.1, -1, -.6)),
        foot_L=V((-.12, .04, ANKLE_Z)), yaw_L=-28.0,
        foot_R=V((.04, -.17, ANKLE_Z)), yaw_R=-45.0,
    )


def pose_touch():
    """Frame 10: leaning in and crouched, the staff sloping down from the
    hand at the figure's right to the vent, the match on the vent."""
    hand = V((.20, -.31, .88))
    d, grip = staff_to(VENT, hand)
    return base(
        hips_pos=V((.05, -.06, .86)), hips=(-70, -10, 0), spine=(0, -9, 0), chest=(-4, -10, 0),
        neck=(0, -10, 0), head=(0, -18, 0),
        ls_hand=hand, ls_dir=d, grip=grip, rh_dir=V((0, .4, -.9)), rpole=V((.1, -1, -.5)),
        foot_L=V((-.11, .05, ANKLE_Z)), yaw_L=-32.0,
        foot_R=V((.04, -.17, ANKLE_Z)), yaw_R=-45.0,
    )


def pose_flinch(k=1.0):
    """Frames 10-18: rocked back from the blast, the left forearm thrown up
    across the face, head ducked and turned away, the staff snatched up."""
    return base(
        hips_pos=V((-.07, -.06, .89)), hips=(-52, 10 * k, 0), spine=(4, 10 * k, 0),
        chest=(8, 12 * k, 0), neck=(22, -14 * k, 0), head=(18, -14 * k, -6 * k),
        ls_hand=V((.23, .0, 1.08)), ls_dir=V((0, -.15, 1)), grip=.36,
        rh_dir=V((.4, .6, -.6)), rpole=V((.6, -.8, -.3)),
        lh_space="chest", lh=V((.0, .38, 1.72)), lh_dir=V((1, .2, .35)),
        lpole=V((-.6, .2, -1)),
        foot_L=V((-.13, .03, ANKLE_Z)), yaw_L=-22.0,
        foot_R=V((.06, -.10, ANKLE_Z)), yaw_R=-30.0,
    )


def pose_recover():
    """Frame 24: nearly back at ease, the left arm coming down outside the
    body to the hip, the staff upright and lowering to the ground."""
    return base(
        hips_pos=V((0, -.01, .92)), hips=(-36, 2, 0), spine=(6, 2, 0), chest=(8, 2, 0),
        ls_hand=V((.15, .22, .98)), ls_dir=V((0, -.05, 1)), grip=.62,
        lh=V((-.36, .08, 1.12)), lh_dir=V((.2, .3, -.9)),
        foot_R=V((.07, -.08, ANKLE_Z)), yaw_R=-28.0,
    )


def pose_guard():
    """On the way to the flinch, the left hand passes in front of the chest."""
    p = pose_flinch(.6)
    p.update(lh=V((-.14, .30, 1.36)), lh_dir=V((.7, .4, .5)))
    return p


def pose_pump(up=True):
    """Cheer: the left fist punched up (or drawn back to the ear)."""
    if up:
        lh, ldir = V((-.24, .10, 1.98)), V((0, .2, 1))
    else:
        lh, ldir = V((-.30, .10, 1.66)), V((.25, .3, .9))
    return base(
        hips_pos=V((0, 0, .93)), spine=(8, 0, 0), chest=(8, 1, 0) if up else (10, 0, 0),
        neck=(8, 6 if up else 0, 0), head=(10, 10 if up else 2, 0),
        lh_space="chest", lh=lh, lh_dir=ldir, lpole=V((-1, -.4, -.3)),
    )


def clear_hand(p):
    """Keep the left hand outside the chest and cape and off the head while
    it moves between poses (a continuous push to the nearest clear point)."""
    D, _ = solve(p)
    lh = V(p["lh"])
    m = D["Chest"]
    q = m.inverted() @ lh
    if 1.05 < q.z < 1.6:
        rx, ry = .36, .27
        e = (q.x / rx) ** 2 + (q.y / ry) ** 2
        if e < 1:
            k = 1 / math.sqrt(max(e, 1e-6))
            q = V((q.x * k, q.y * k, q.z))
            lh = m @ q
    hc = D["Head"] @ V((0, .015, 1.66))
    if (lh - hc).length < .21:
        lh = hc + (lh - hc).normalized() * .21
    if (lh - V(p["lh"])).length < 1e-9:
        return p
    p = dict(p)
    p["lh"] = lh
    return p


def clips():
    idle0 = resolve(pose_idle(0))
    lift, lower, touch = resolve(pose_lift()), resolve(pose_lower()), resolve(pose_touch())
    guard, flinch = resolve(pose_guard()), resolve(pose_flinch())
    settle = blend(resolve(pose_flinch(.8)), idle0, .3)
    settle["lh"] = settle["lh"].lerp(flinch["lh"], .5)
    recover = resolve(pose_recover())
    up, mid = resolve(pose_pump(True)), resolve(pose_pump(False))
    F = FIRE_FRAMES
    C = CHEER_FRAMES

    def idle(t):
        return resolve(pose_idle(math.tau * (t % 1.0)))

    def fire(t):
        p = keyed([(0, idle0, ""), (4 / F, lift, "smooth"), (7 / F, lower, "smooth"),
                   (10 / F, touch, "in"), (11.5 / F, guard, "out"), (13 / F, flinch, "out"),
                   (18 / F, settle, "smooth"), (24 / F, recover, "smooth"),
                   (1, idle0, "smooth")])(t)
        # The right foot steps in (frames 1-7) and back (frames 18-27), lifting
        # a little (more would push the knee into the Cannon's wheel).
        f = t * F
        for f0, f1 in ((1, 7), (18, 27)):
            if f0 < f < f1:
                p = dict(p)
                up_z = .025 * math.sin(math.pi * (f - f0) / (f1 - f0))
                p["foot_R"] = p["foot_R"] + V((0, 0, up_z))
        return clear_hand(p)

    cheer_keys = keyed([(0, idle0, ""), (7 / C, up, "out"), (13 / C, mid, "smooth"),
                        (19 / C, up, "out"), (28 / C, mid, "smooth"), (1, idle0, "smooth")])

    def cheer(t):
        return clear_hand(cheer_keys(t))
    return [("Idle", IDLE_FRAMES, idle), ("Fire", FIRE_FRAMES, fire),
            ("Cheer", CHEER_FRAMES, cheer)]


# ------------------------------------------------------------------- build

def build_rig():
    data = bpy.data.armatures.new("GunnerRig")
    arm = bpy.data.objects.new("GunnerRig", data)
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
        worst = {}
        for frame in range(frames + 1):
            D, _ = solve(fn(frame / frames))
            for k, v in GAPS.items():
                worst[k] = max(worst.get(k, (0, 0)), (round(v, 4), frame))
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
        print("M63 crew reach gaps (units, frame)", name, worst)
        made.append(action)
    # Self-check: the keyed pose reproduces the solved world matrices, and
    # the match sits on the vent at the firing frame.
    name, frames, fn = clips()[1]
    select_clip(arm, name, FIRE_TOUCH, made)
    D, _ = solve(fn(FIRE_TOUCH / frames))
    for bone in D:
        got, want = arm.pose.bones[bone].matrix, D[bone] @ rest[bone]
        err = max(abs(got[r][c] - want[r][c]) for r in range(4) for c in range(4))
        assert err < 1e-4, (bone, err)
    tip = tip_of(D)
    print("M63 crew match tip at Fire %d (Blender, from the crew spot): x %.3f, ahead (+Y) "
          "%.3f, height %.3f" % (FIRE_TOUCH, tip.x, tip.y, tip.z))
    assert (tip - VENT).length < 1e-3, tip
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


def select_clip(arm, name, frame, actions):
    """Show one clip at one frame (preview only)."""
    ad = arm.animation_data
    for track in ad.nla_tracks:
        track.mute = True
    action = clip_named(actions, name)
    ad.action = action
    if hasattr(ad, "action_slot") and len(action.slots):
        ad.action_slot = action.slots[0]
    bpy.context.scene.frame_set(frame)
    bpy.context.view_layer.update()


def build():
    mm.clear_scene()
    scene = bpy.context.scene
    scene.render.fps, scene.render.fps_base = FPS, 1
    scene.frame_start, scene.frame_end = 0, IDLE_FRAMES
    arm = build_rig()
    geo = build_figure_geo()
    figure = geo.to_object("Gunner", material("GunnerMat"))
    skin(figure, arm, geo)
    actions = bake(arm)
    print("M63 crew triangles", {"Gunner": geo.tris()}, "joints", len(BONES))
    assert geo.tris() <= 3600, geo.tris()
    return arm, figure, actions


# ----------------------------------------------------------------- checks

PARTS = {"Linstock": "staff", "Hand.L": "larm", "ForeArm.L": "larm", "Hand.R": "rarm",
         "ForeArm.R": "rarm", "UpperArm.L": "uarm", "UpperArm.R": "uarm",
         "Thigh.L": "legL", "Shin.L": "legL", "Foot.L": "legL",
         "Thigh.R": "legR", "Shin.R": "legR", "Foot.R": "legR"}


def world_tris(objs, label_of=None):
    """Evaluated, world-space polygons of objects, optionally split by a
    label per polygon: {label: BVHTree}."""
    deps = bpy.context.evaluated_depsgraph_get()
    verts, polys = {}, {}
    for o in objs:
        eo = o.evaluated_get(deps)
        me = eo.to_mesh()
        m = o.matrix_world
        co = [m @ v.co for v in me.vertices]
        for p in me.polygons:
            lab = label_of(o, p) if label_of else "all"
            vl, pl = verts.setdefault(lab, []), polys.setdefault(lab, [])
            base_i = len(vl)
            vl.extend(co[i] for i in p.vertices)
            pl.append(list(range(base_i, base_i + len(p.vertices))))
        eo.to_mesh_clear()
    return {k: BVHTree.FromPolygons(verts[k], polys[k]) for k in verts}


def part_labeller(figure):
    names = {g.index: g.name for g in figure.vertex_groups}
    vpart = []
    for v in figure.data.vertices:
        best = max(v.groups, key=lambda g: g.weight)
        vpart.append(PARTS.get(names[best.group], "torso"))

    def label(o, p):
        parts = {vpart[i] for i in p.vertices}
        return "staff" if "staff" in parts else sorted(parts)[0]
    return label


SELF_PAIRS = [("staff", "torso"), ("staff", "legL"), ("staff", "legR"), ("staff", "larm"),
              ("larm", "torso"), ("rarm", "torso"), ("legL", "legR")]


def summarise(found):
    """{key: [frames]} -> 'key frames a-b (n)' strings."""
    return ["%s f%d-%d (%d frames)" % (k, min(v), max(v), len(v)) for k, v in sorted(found.items())]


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
        print("M63 crew self-overlap", name, summarise(found) or "none")


def gun_parts(machine):
    """Mesh objects of the imported machine, its base excluded (the feet stand on it)."""
    out = []
    for o in bpy.data.objects:
        if o.type != "MESH":
            continue
        r = o
        while r.parent:
            r = r.parent
        if r.name == machine and not o.name.startswith(machine + "Base"):
            out.append(o)
    return out


def gun_state(machine, state):
    """rest, or recoiled as in the game (both senses of the tilt/slide)."""
    obs = bpy.data.objects
    for o in obs:
        if "rest_loc" not in o and o.parent is not None:
            o["rest_loc"] = list(o.location)
            o["rest_rot"] = list(o.rotation_quaternion)
    for name in ("CannonCarriage", "CannonBarrel", "MortarSled", "MortarTube"):
        o = obs[name]
        o.location = V(o["rest_loc"])
        o.rotation_quaternion = Quaternion(o["rest_rot"])
    if state != "rest":
        sign = 1 if state == "recoil+" else -1
        if machine == "Cannon":
            obs["CannonCarriage"].location.y -= .12
            obs["CannonBarrel"].rotation_quaternion = Quaternion((1, 0, 0), .1 * sign)
        else:
            obs["MortarSled"].location.z -= .05
            ax = V((0, math.cos(math.radians(50)), math.sin(math.radians(50))))
            obs["MortarTube"].location -= ax * .05 * sign
    bpy.context.view_layer.update()


def gun_check(arm, figure, actions, machine):
    parts = gun_parts(machine)
    label = part_labeller(figure)
    for state in ("rest", "recoil+", "recoil-"):
        gun_state(machine, state)
        g = world_tris(parts, lambda o, p: o.name)
        found = {}
        for name, frames, _ in clips():
            for f in range(frames + 1):
                select_clip(arm, name, f, actions)
                t = world_tris([figure], label)
                for a, ta in t.items():
                    for b, tb in g.items():
                        if ta.overlap(tb):
                            found.setdefault(f"{name}:{a}/{b}", []).append(f)
        print("M63 crew vs", machine, state, "overlaps:", summarise(found) or "none")
    gun_state(machine, "rest")


def show_only(machine):
    for o in bpy.data.objects:
        if o.type != "MESH" or o.name in ("Gunner", "PreviewGround"):
            continue
        r = o
        while r.parent:
            r = r.parent
        o.hide_render = r.name != machine


# ----------------------------------------------------------------- preview

def previews(arm, figure, actions, folder, guns_path):
    os.makedirs(folder, exist_ok=True)
    cam = setup_stage()
    self_check(arm, figure, actions)
    keys = [("idle_f0", "Idle", 0), ("idle_f60", "Idle", 60), ("fire_f4", "Fire", 4),
            ("fire_f7", "Fire", 7), ("fire_f10", "Fire", 10), ("fire_f12", "Fire", 12),
            ("fire_f14", "Fire", 14), ("fire_f18", "Fire", 18), ("fire_f24", "Fire", 24),
            ("cheer_f7", "Cheer", 7), ("cheer_f13", "Cheer", 13)]
    for label, clip, frame in keys:
        select_clip(arm, clip, frame, actions)
        shot(cam, os.path.join(folder, f"{label}_game.png"), 40, 55)
        shot(cam, os.path.join(folder, f"{label}_side.png"), 90, 5)
        shot(cam, os.path.join(folder, f"{label}_top.png"), 0, 89.9)
    select_clip(arm, "Fire", 10, actions)
    shot(cam, os.path.join(folder, "fire_f10_front.png"), 0, 5)
    shot(cam, os.path.join(folder, "fire_f10_back.png"), 200, 30)

    # At the guns.
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=guns_path)
    for o in set(bpy.data.objects) - before:
        if o.parent is None and o.name in ("Ball", "Shell"):
            o.hide_render = True
    bpy.context.view_layer.update()
    for machine in ("Cannon", "Mortar"):
        spot = bpy.data.objects[machine + "CrewSpot"]
        turn = bpy.data.objects[machine + "Turn"]
        rel = turn.matrix_world.inverted() @ spot.matrix_world.translation
        print("M63 crew", machine + "CrewSpot", "relative to", turn.name, "(Blender):",
              tuple(round(c, 3) for c in rel))
        arm.matrix_world = spot.matrix_world.copy()
        bpy.context.view_layer.update()
        show_only(machine)
        gun_check(arm, figure, actions, machine)
        tgt = (spot.matrix_world.translation + turn.matrix_world.translation) / 2
        tgt = (tgt.x, tgt.y, .8)
        for label, frame in (("idle_f0", None), ("fire_f10", 10), ("fire_f14", 14)):
            gun_state(machine, "recoil+" if frame == 14 else "rest")
            if frame is None:
                select_clip(arm, "Idle", 0, actions)
            else:
                select_clip(arm, "Fire", frame, actions)
            base_name = f"{machine.lower()}_{label}"
            shot(cam, os.path.join(folder, base_name + "_game.png"), 40, 55, scale=2.9, target=tgt)
            shot(cam, os.path.join(folder, base_name + "_top.png"), 0, 89.9, scale=2.9, target=tgt)
            shot(cam, os.path.join(folder, base_name + "_back.png"), 200, 35, scale=2.9,
                 target=tgt)
        gun_state(machine, "rest")
    arm.matrix_world = Matrix.Identity(4)


def reimport(path, folder, archer_path, musketeer_path):
    mm.clear_scene()
    os.makedirs(folder, exist_ok=True)
    # The importer turns seconds into frames at the scene's rate.
    bpy.context.scene.render.fps, bpy.context.scene.render.fps_base = FPS, 1
    arm, acts, objs = imported(path)
    print("M63 crew reimport objects", sorted(o.name for o in objs))
    print("M63 crew reimport actions", sorted(a.name for a in acts))
    cam = setup_stage()
    show(arm, acts, "Fire", FIRE_TOUCH)
    shot(cam, os.path.join(folder, "reimport_fire_f10_game.png"), 40, 55)
    shot(cam, os.path.join(folder, "reimport_fire_f10_side.png"), 90, 5)

    # Archer, Musketeer and Gunner in a row across the game camera's view,
    # about 100 px tall each.
    a_arm, a_acts, a_objs = imported(archer_path)
    m_arm, m_acts, m_objs = imported(musketeer_path)
    across = V((-math.cos(math.radians(40)), math.sin(math.radians(40)), 0))
    for group, off in ((a_objs, -1.05), (m_objs, 0), (objs, 1.05)):
        for o in group:
            if o.parent is None:
                o.location += across * off
            if o.name.split(".")[0] in ("Platform", "Arrow", "NockedArrow", "MusketBall"):
                o.hide_render = True
    scene = bpy.context.scene
    scene.render.resolution_x, scene.render.resolution_y = 480, 200
    ground = None
    for gname, hexc in (("green", "#5C8040"), ("tan", "#B89868")):
        if ground is not None:
            bpy.data.objects.remove(ground, do_unlink=True)
        ground = ground_plane(hexc, z=0)
        for pose, a_clip, a_frame, m_clip, m_frame, g_clip, g_frame in (
                ("idle", "Idle", 0, "Idle", 0, "Idle", 0),
                ("action", "Draw", 10, "Draw", 8, "Fire", FIRE_TOUCH)):
            show(a_arm, a_acts, a_clip, a_frame)
            show(m_arm, m_acts, m_clip, m_frame)
            show(arm, acts, g_clip, g_frame)
            shot(cam, os.path.join(folder, f"lineup_{pose}_{gname}.png"), 40, 55,
                 scale=480 / 80, target=(0, 0, .8))


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []

    def opt(flag, default=None):
        return argv[argv.index(flag) + 1] if flag in argv else default
    here = os.path.dirname(os.path.abspath(__file__))
    art = os.path.join(here, "..", "..", "assets", "art-3d")
    preview = opt("--preview")
    if "--reimport" in argv:
        reimport(os.path.abspath(opt("--reimport")), preview or ".",
                 os.path.abspath(opt("--archer", os.path.join(art, "longbow-archer.glb"))),
                 os.path.abspath(opt("--musketeer", os.path.join(art, "musketeer.glb"))))
        return
    if "--out" not in argv:
        sys.exit("m63_crew.py: --out FILE.glb is required")
    out = os.path.abspath(opt("--out"))
    arm, figure, actions = build()
    export(out)
    if preview:
        previews(arm, figure, actions, preview,
                 os.path.abspath(opt("--guns", os.path.join(art, "tower-guns.glb"))))


if __name__ == "__main__":
    main()
