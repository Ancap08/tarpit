"""Milestone 61b style study: a realistically proportioned Longbow archer.

A second version of scripts/art/m60_archer.py (the stylised low-poly archer).
Same space, skeleton, node names and clips, so the game can play it through
the same TOWER_KINDS.longbow entry; new body: adult proportions (about 7.5
heads), a sculpted face, hands that grip and hook, layered clothes, and one
script-painted texture atlas (cloth, leather, wood, face) instead of vertex
colours.

Run headless (Blender 4.5 LTS):

    Blender -b --factory-startup -P scripts/art/m61b_archer_realistic.py -- [--out FILE.glb]
        [--preview DIR]            also render preview stills of the built scene
        [--reimport FILE.glb]      instead of building: import a .glb and render
                                   full draw from it into --preview DIR

Blender space: Z up, the archer aims along +Y, feet on Z=0, 1.75 units tall.
The rest pose is a T-pose facing +Y; every pose is solved in this script
(forward kinematics for the trunk, two-bone IK for arms and legs) and baked
to one key per frame, so the build is deterministic and has no constraints.
The skeleton, solver and baking are copied from m60_archer.py (importing it
would run its build).
"""

import math
import os
import sys

import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector

FPS = 60
# One draw, loose and reload fills the Longbow's firing interval exactly:
# 2.5 shots a second (src/sim/towers.ts) is 24 ticks.
DRAW_FRAMES, LOOSE_FRAMES, RELOAD_FRAMES = 10, 5, 9
HERE = os.path.dirname(os.path.abspath(__file__))
DEFAULT_OUT = os.path.normpath(
    os.path.join(HERE, "..", "..", "assets", "art-3d", "longbow-archer-realistic.glb"))

# Palette: the stylised archer's colours (sRGB), plus a few for the new parts.
HOOD = "#35776A"
TUNIC = "#285A50"
LINEN = "#E8D3A0"
SKIN = "#E2A77C"
LEATHER = "#713B2C"
QUIVER = "#8F4D2D"
SLATE = "#3E4A5A"
BOOT = "#5B3524"
GOLD = "#DFAD59"
STAVE = "#FFB84C"
PALE = "#F6DFAA"
RED = "#D85537"
SHAFT = "#E5B36F"
PEWTER = "#ADBCC1"
OAK = "#8F4D2D"
BRACE = "#CB8549"
DECK = "#A9683D"
INNER = "#1D3F39"
HAIR = "#4A2E1C"
SOLE = "#2E1E16"
THREAD = "#D9B98A"

V = Vector


def srgb(hex_color):
    return np.array([int(hex_color[i:i+2], 16) / 255 for i in (1, 3, 5)])


def ss(lo, hi, x):
    t = min(max((x - lo) / (hi - lo), 0.0), 1.0)
    return t * t * (3 - 2 * t)


def nss(lo, hi, x):
    t = np.clip((x - lo) / (hi - lo), 0.0, 1.0)
    return t * t * (3 - 2 * t)


def wts(**kw):
    """Bone weights; keyword names use _ for the dot (UpperArm_L)."""
    return {k.replace("_", "."): v for k, v in kw.items() if v > 1e-4}


# ---------------------------------------------------------------- skeleton

HIP_Z, ANKLE_Z = .90, .09
SHO = V((.19, 0, 1.42))
ELB = V((.47, 0, 1.42))
WRI = V((.72, 0, 1.42))
HAND_LEN = .065           # wrist to the bow grip in the left fist
FINGER = .118             # wrist to the string in the hooked right fingers
HALF_BOW = .85
BRACE_H = .16
DRAW_LEN = .50
LIMB_BEND = math.radians(13)
G0 = V((-(WRI.x + HAND_LEN), 0, 1.42))          # bow grip in the rest pose
N0 = G0 + V((BRACE_H, 0, .04))                  # nocking point on the string
A0 = G0 + V((0, -.037, .04))                    # where the arrow passes the bow
ARROW_LEN = .75


def bow_point(s):
    """Point on the braced stave, s from -1 (lower tip) to 1 (upper tip)."""
    return G0 + V((BRACE_H * s * s, 0, HALF_BOW * s))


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
        ("Bow", "Hand.L", G0.copy(), G0 + V((0, 0, .085))),
        ("BowUpper1", "Bow", bow_point(.1), bow_point(.55)),
        ("BowUpper2", "BowUpper1", bow_point(.55), bow_point(1)),
        ("BowLower1", "Bow", bow_point(-.1), bow_point(-.55)),
        ("BowLower2", "BowLower1", bow_point(-.55), bow_point(-1)),
        ("Nock", "Bow", N0.copy(), N0 + V((-.1, 0, 0))),
    ]
    return b


BONES = _bones()
HEAD = {name: head for name, _, head, _ in BONES}
TAIL = {name: tail for name, _, _, tail in BONES}
PARENT = {name: parent for name, parent, _, _ in BONES}
LOC_BONES = ("Hips", "Bow", "Nock")


# ----------------------------------------------------------------- texture

ATLAS = 512
TILES = {
    "hood": (0, 384, 128, 128), "tunic": (128, 384, 128, 128),
    "linen": (256, 384, 128, 128), "face": (384, 384, 128, 128),
    "hose": (0, 256, 128, 128), "strap": (128, 256, 128, 128),
    "quiver": (256, 256, 128, 128), "boot": (384, 256, 128, 128),
    "skin": (0, 128, 128, 128), "stave": (128, 128, 128, 128),
    "deck": (256, 128, 128, 128), "oak": (384, 128, 128, 128),
    "gold": (0, 64, 64, 64), "horn": (64, 64, 64, 64),
    "red": (0, 0, 64, 64), "inner": (64, 0, 64, 64),
    "shaft": (128, 64, 64, 64), "pewter": (192, 64, 64, 64),
    "sole": (128, 0, 64, 64), "string": (192, 0, 64, 64),
    "hair": (256, 64, 64, 64), "white": (320, 64, 64, 64),
    "brace": (256, 0, 64, 64), "mantle": (320, 0, 64, 64),
    "bracer": (384, 0, 128, 128),
}
PAD = 2.5

# The face tile is painted in the head's own (angle, height) coordinates.
FACE_Z0, FACE_Z1 = 1.495, 1.755


def face_u(phi_deg):
    """Head angle (0 = front, + toward the figure's left) to u in the face
    tile; the front 200 degrees get 92% of the width."""
    a = abs(phi_deg)
    h = a / 100 * .46 if a <= 100 else .46 + (a - 100) / 80 * .04
    return .5 + math.copysign(h, phi_deg)


def periodic_noise(rng, w, h, cx, cy):
    g = rng.random((cy, cx))
    xs, ys = np.arange(w) * cx / w, np.arange(h) * cy / h
    x0, y0 = np.floor(xs).astype(int), np.floor(ys).astype(int)
    fx, fy = xs - x0, ys - y0
    fx, fy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
    x1, y1 = (x0 + 1) % cx, (y0 + 1) % cy
    a = g[np.ix_(y0, x0)] * (1 - fx) + g[np.ix_(y0, x1)] * fx
    b = g[np.ix_(y1, x0)] * (1 - fx) + g[np.ix_(y1, x1)] * fx
    return a * (1 - fy[:, None]) + b * fy[:, None]


def fbm(rng, w, h, cx, cy, octaves=4):
    out, amp, tot = np.zeros((h, w)), 1.0, 0.0
    for o in range(octaves):
        out += amp * periodic_noise(rng, w, h, cx * 2 ** o, cy * 2 ** o)
        tot += amp
        amp *= .5
    return out / tot


def cloth(w, h, color, seed, weave=.05, quilt=0, slub=.04):
    rng = np.random.default_rng(seed)
    yy, xx = np.mgrid[0:h, 0:w]
    shade = 1 + .16 * (fbm(rng, w, h, 4, 4) - .5)
    shade += weave * np.where(((xx + yy) // 1) % 4 < 2, 1, -1)
    shade += slub * (rng.random(h)[:, None] - .5) + slub * (rng.random(w)[None, :] - .5)
    if quilt:
        d = np.abs(((xx + quilt / 2) % quilt) - quilt / 2)
        seam = np.exp(-(d / .9) ** 2)
        puff = .07 * np.cos(math.tau * xx / quilt)
        stitch = np.where((yy % 4) < 2, 1.0, .45)
        shade = shade * (1 - .30 * seam * stitch) + puff
    return srgb(color)[None, None, :] * shade[..., None]


def leather(w, h, color, seed, stitches=(), mottle=.24, grain=.10):
    rng = np.random.default_rng(seed)
    yy, xx = np.mgrid[0:h, 0:w]
    shade = 1 + mottle * (fbm(rng, w, h, 3, 3) - .5) \
        + grain * (periodic_noise(rng, w, h, 64, 64) - .5)
    img = srgb(color)[None, None, :] * shade[..., None]
    thread = srgb(THREAD)
    for fx in stitches:
        cx = fx * w
        line = (np.abs(xx - cx) < .8) & ((yy % 5) < 3)
        img[line] = thread * .9
        img[np.abs(xx - cx - 1.3) < .6] *= .8
    return img


def wood(w, h, color, seed, freq=7.0, contrast=.18, along_y=True):
    rng = np.random.default_rng(seed)
    yy, xx = np.mgrid[0:h, 0:w]
    warp = fbm(rng, w, h, 2, 3, 3)
    across = xx if along_y else yy
    stripes = .5 + .5 * np.sin(math.tau * (across / freq + 3 * warp))
    shade = 1 - contrast * stripes ** 3 + .10 * (fbm(rng, w, h, 4, 8) - .5)
    return srgb(color)[None, None, :] * shade[..., None]


def solid(w, h, color, seed, amount=.06):
    rng = np.random.default_rng(seed)
    shade = 1 + amount * (fbm(rng, w, h, 4, 4) - .5)
    return srgb(color)[None, None, :] * shade[..., None]


def boot_tile(w, h, seed):
    img = leather(w, h, BOOT, seed, stitches=(.25, .75), mottle=.3)
    yy = np.arange(h)[:, None]
    crease = .5 + .5 * np.sin(yy * 1.3 + 2 * np.sin(np.arange(w)[None, :] * math.tau / w * 3))
    band = np.exp(-((yy / h - .55) / .18) ** 2)
    img *= (1 - .18 * crease * band)[..., None]
    return img


def deck_tile(w, h, seed):
    img = wood(w, h, DECK, seed, freq=9, contrast=.22)
    xx = np.arange(w)[None, :]
    edge = (np.abs(xx - 0) < 2) | (np.abs(xx - (w - 1)) < 2)
    img[np.broadcast_to(edge, (h, w))] *= .7
    return img


def bracer_tile(w, h, seed):
    img = leather(w, h, LEATHER, seed, stitches=(.08, .92), mottle=.2)
    yy, xx = np.mgrid[0:h, 0:w]
    # Tooled border lines and laces across the inside of the arm.
    img[(np.abs(xx - w * .16) < .7) | (np.abs(xx - w * .84) < .7)] *= .65
    lace = (np.abs(xx - w * .5) < w * .05) & ((yy % 22) < 3)
    img[lace] = srgb(THREAD) * .85
    return img


def face_tile(w, h, seed):
    """Skin, eyes, brows, lips, a short beard and a fringe of hair, painted at
    the head's own angle (u) and height (v)."""
    rng = np.random.default_rng(seed)
    u = (np.arange(w) + .5) / w
    v = (np.arange(h) + .5) / h
    # Inverse of face_u: u -> angle in degrees.
    hu = np.abs(u - .5)
    ang = np.where(hu <= .46, hu / .46 * 100, 100 + (hu - .46) / .04 * 80) * np.sign(u - .5)
    z = FACE_Z0 + v * (FACE_Z1 - FACE_Z0)
    A, Z = np.meshgrid(ang, z)
    aa = np.abs(A)
    skin = srgb(SKIN)
    img = skin[None, None, :] * (1 + .06 * (fbm(rng, w, h, 6, 6) - .5))[..., None]

    def mix(mask, color, amount=1.0):
        m = np.clip(mask * amount, 0, 1)[..., None]
        img[:] = img * (1 - m) + np.asarray(color)[None, None, :] * m

    def blob(a0, z0, sa, sz):
        return np.exp(-((aa - a0) / sa) ** 2 - ((Z - z0) / sz) ** 2)

    mix(blob(42, 1.605, 16, .018), srgb("#D9806A"), .35)           # cheeks
    mix(blob(24, 1.647, 15, .014), srgb("#B57A5B"), .55)           # eye sockets
    mix(blob(9, 1.60, 4, .02), srgb("#C98B68"), .5)                # nose sides
    # Beard: jaw, chin and upper lip, thinning up the cheeks.
    beard_col = srgb(HAIR) * 1.15
    hairy = fbm(rng, w, h, 16, 16)
    jaw = nss(1.598, 1.578, Z) * nss(88, 64, aa)
    side = nss(1.625, 1.60, Z) * nss(52, 62, aa) * nss(92, 80, aa)
    lip_gap = blob(0, 1.562, 15, .0035)
    mous = blob(0, 1.575, 17, .005)
    beard = np.clip(np.maximum(jaw, side) * (1 - lip_gap) + mous, 0, 1)
    mix(beard * (.55 + .45 * hairy), beard_col, .9)
    mix(np.exp(-(aa / 13) ** 4 - ((Z - 1.5625) / .0032) ** 2), srgb("#9A4A3A"), .8)   # lips
    mix(np.exp(-(aa / 11) ** 4 - ((Z - 1.5625) / .0012) ** 2), srgb("#3A1E16"), .7)   # mouth line
    mix(np.exp(-((aa - 5.5) / 2.2) ** 2 - ((Z - 1.592) / .003) ** 2), srgb("#4A2A1E"), .8)  # nostrils
    # Eyes: white, a dark iris, the upper lid.
    eye = np.exp(-((aa - 25) / 8.5) ** 4 - ((Z - 1.647) / .0055) ** 4)
    mix(eye, srgb("#E9E2D2"), .95)
    iris = np.exp(-((aa - 23) / 3.6) ** 2 - ((Z - 1.6465) / .0045) ** 2)
    mix(iris, srgb("#3B2A1C"), 1.3)
    lid = np.exp(-((aa - 25) / 9.5) ** 4 - ((Z - 1.6525) / .0018) ** 2)
    mix(lid, srgb("#2A1810"), .9)
    brow = np.exp(-((aa - 27) / 14) ** 4 - ((Z - (1.6665 + .0025 * np.cos((aa - 27) / 20))) / .0032) ** 2)
    mix(brow * (.7 + .3 * hairy), srgb(HAIR), 1.0)
    # Hair: a fringe under the hood, all of the back.
    fringe = nss(1.708, 1.722, Z + .006 * (hairy - .5)) + nss(95, 110, aa)
    mix(np.clip(fringe, 0, 1) * (.75 + .25 * hairy), srgb(HAIR), 1.0)
    return img


def build_atlas():
    img = np.zeros((ATLAS, ATLAS, 3))
    painters = {
        "hood": lambda w, h: cloth(w, h, HOOD, 1, weave=.04),
        "mantle": lambda w, h: cloth(w, h, HOOD, 2, weave=.04),
        "tunic": lambda w, h: cloth(w, h, TUNIC, 3, weave=.03, quilt=11),
        "linen": lambda w, h: cloth(w, h, LINEN, 4, weave=.05, slub=.06),
        "face": lambda w, h: face_tile(w, h, 5),
        "hose": lambda w, h: cloth(w, h, SLATE, 6, weave=.06),
        "strap": lambda w, h: leather(w, h, LEATHER, 7, stitches=(.2, .3, .7, .8)),
        "quiver": lambda w, h: leather(w, h, QUIVER, 8, stitches=(.02, .5)),
        "boot": lambda w, h: boot_tile(w, h, 9),
        "skin": lambda w, h: solid(w, h, SKIN, 10, .07),
        "stave": lambda w, h: wood(w, h, STAVE, 11, freq=5.3, contrast=.16),
        "deck": lambda w, h: deck_tile(w, h, 12),
        "oak": lambda w, h: wood(w, h, OAK, 13, freq=8, contrast=.25),
        "gold": lambda w, h: solid(w, h, GOLD, 14, .12),
        "horn": lambda w, h: solid(w, h, PALE, 15, .08),
        "red": lambda w, h: solid(w, h, RED, 16, .10),
        "inner": lambda w, h: solid(w, h, INNER, 17, .05),
        "shaft": lambda w, h: wood(w, h, SHAFT, 18, freq=6, contrast=.10),
        "pewter": lambda w, h: solid(w, h, PEWTER, 19, .10),
        "sole": lambda w, h: solid(w, h, SOLE, 20, .10),
        "string": lambda w, h: solid(w, h, "#EADCB4", 21, .05),
        "hair": lambda w, h: solid(w, h, HAIR, 22, .2),
        "white": lambda w, h: solid(w, h, "#EFE6D2", 23, .06),
        "brace": lambda w, h: wood(w, h, BRACE, 24, freq=8, contrast=.2),
        "bracer": lambda w, h: bracer_tile(w, h, 25),
    }
    for name, (x0, y0, w, h) in TILES.items():
        img[y0:y0+h, x0:x0+w] = painters[name](w, h)
    return np.clip(img, 0, 1)


def atlas_image():
    pix = build_atlas()
    rgba = np.concatenate([pix, np.ones((ATLAS, ATLAS, 1))], axis=2)
    # Quantise to bytes so the pixels (and the encoded file) never depend on
    # float rounding in the image buffer.
    rgba = np.round(rgba * 255) / 255
    image = bpy.data.images.new("ArcherAtlas", ATLAS, ATLAS, alpha=False)
    image.pixels.foreach_set(rgba.astype(np.float32).ravel())
    image.pack()
    return image


# ---------------------------------------------------------------- geometry

class Geo:
    """Accumulates one mesh: positions, bone weights, faces and atlas UVs."""

    def __init__(self):
        self.co, self.wt, self.faces, self.uvs, self.smooth = [], [], [], [], []

    def vert(self, co, weights):
        self.co.append(V(co))
        self.wt.append(weights)
        return len(self.co) - 1

    def face(self, idx, uv, tile, smooth):
        x0, y0, w, h = TILES[tile]
        self.faces.append(tuple(idx))
        self.uvs.append([((x0 + PAD + u * (w - 2 * PAD)) / ATLAS,
                          (y0 + PAD + v * (h - 2 * PAD)) / ATLAS) for u, v in uv])
        self.smooth.append(smooth)

    @staticmethod
    def _w(w, p, k, i):
        if callable(w):
            return w(p, k, i)
        if isinstance(w, list):
            return w[k]
        return w

    def grid(self, rows, tile, w, us=None, vs=None, closed=True, caps=(False, False),
             smooth=True):
        """Quads between rows of points. Each row runs around (closed) or
        across a part; faces wind outward when rows go round counter-clockwise
        about the direction from row to row."""
        n, m = len(rows[0]), len(rows)
        if us is None:
            us = [i / n for i in range(n)] if closed else [i / (n - 1) for i in range(n)]
        if vs is None:
            acc = [0.0]
            for k in range(1, m):
                acc.append(acc[-1] + sum((V(rows[k][i]) - V(rows[k-1][i])).length
                                         for i in range(n)) / n)
            vs = [a / (acc[-1] or 1) for a in acc]
        ids = [[self.vert(p, self._w(w, V(p), k, i)) for i, p in enumerate(row)]
               for k, row in enumerate(rows)]
        span = n if closed else n - 1
        for k in range(m - 1):
            for i in range(span):
                j = (i + 1) % n
                uj = 1.0 if closed and j == 0 else us[j]
                self.face((ids[k][i], ids[k][j], ids[k+1][j], ids[k+1][i]),
                          [(us[i], vs[k]), (uj, vs[k]), (uj, vs[k+1]), (us[i], vs[k+1])],
                          tile, smooth)
        for end, flip in ((0, True), (m - 1, False)):
            if not caps[0 if end == 0 else 1]:
                continue
            c = sum((V(p) for p in rows[end]), V()) / n
            centre = self.vert(c, self._w(w, c, end, 0))
            for i in range(span):
                j = (i + 1) % n
                uj = 1.0 if closed and j == 0 else us[j]
                cu = (us[i] + uj) / 2
                if flip:
                    self.face((centre, ids[end][j], ids[end][i]),
                              [(cu, vs[end]), (uj, vs[end]), (us[i], vs[end])], tile, smooth)
                else:
                    self.face((centre, ids[end][i], ids[end][j]),
                              [(cu, vs[end]), (us[i], vs[end]), (uj, vs[end])], tile, smooth)
        return ids

    def loft(self, secs, tile, w=None, sides=8, ref=(1, 0, 0), axis=None,
             caps=(True, True), smooth=True, vs=None):
        """Skin rings along a path. Section: (centre, r_ref, r_other[, weights]).

        r_ref is the radius along `ref` (made perpendicular to the path) and
        r_other the radius along path x ref."""
        ref = V(ref)
        rows, ws = [], []
        n = len(secs)
        for k, sec in enumerate(secs):
            c = V(sec[0])
            if axis is not None:
                t = V(axis).normalized()
            else:
                t = (V(secs[min(k+1, n-1)][0]) - V(secs[max(k-1, 0)][0])).normalized()
            u = (ref - t * ref.dot(t)).normalized()
            v = t.cross(u)
            ws.append(sec[3] if len(sec) > 3 else w)
            rows.append([c + u * (sec[1] * math.cos(math.tau * i / sides))
                         + v * (sec[2] * math.sin(math.tau * i / sides)) for i in range(sides)])
        return self.grid(rows, tile, w if callable(w) else ws, vs=vs, caps=caps, smooth=smooth)

    def box(self, centre, size, tile, w, rot=None):
        c = V(centre)
        hx, hy, hz = size[0]/2, size[1]/2, size[2]/2
        ids = []
        for dz in (-hz, hz):
            for dx, dy in ((-hx, -hy), (hx, -hy), (hx, hy), (-hx, hy)):
                o = V((dx, dy, dz))
                if rot is not None:
                    o = rot @ o
                ids.append(self.vert(c + o, w))
        for f in ((3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5),
                  (2, 3, 7, 6), (3, 0, 4, 7)):
            self.face([ids[i] for i in f], [(0, 0), (1, 0), (1, 1), (0, 1)], tile, False)

    def tris(self):
        return sum(len(f) - 2 for f in self.faces)

    def to_object(self, name, mat, transform=None):
        mesh = bpy.data.meshes.new(name)
        co = self.co if transform is None else [transform @ p for p in self.co]
        mesh.from_pydata([tuple(p) for p in co], [], self.faces)
        mesh.polygons.foreach_set("use_smooth", self.smooth)
        uv = mesh.uv_layers.new(name="UVMap")
        flat = [c for face in self.uvs for corner in face for c in corner]
        uv.data.foreach_set("uv", flat)
        mesh.materials.append(mat)
        mesh.validate()
        mesh.update()
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.scene.collection.objects.link(obj)
        return obj


def material(name, image):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.use_backface_culling = True
    nodes = mat.node_tree.nodes
    bsdf = nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = .85
    bsdf.inputs["Metallic"].default_value = 0
    tex = nodes.new("ShaderNodeTexImage")
    tex.image = image
    tex.interpolation = "Linear"
    mat.node_tree.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    return mat


# ------------------------------------------------------------------- body

def ring(c, t, u, rx, ry, sides, phase=0.0, n=2.0):
    """Superellipse ring around centre c, path direction t, `u` the rx axis."""
    t, u = V(t).normalized(), V(u)
    u = (u - t * u.dot(t)).normalized()
    v = t.cross(u)
    out = []
    for i in range(sides):
        a = math.tau * i / sides + phase
        ca, sa = math.cos(a), math.sin(a)
        out.append(V(c) + u * (rx * math.copysign(abs(ca) ** (2 / n), ca))
                   + v * (ry * math.copysign(abs(sa) ** (2 / n), sa)))
    return out


# Torso: z -> (half-width, front depth, back depth), gambeson over a shirt.
TORSO = [
    (.615, .238, .192, .186), (.70, .222, .170, .166), (.80, .204, .150, .146),
    (.90, .180, .128, .128), (.98, .152, .110, .112), (1.05, .146, .107, .106),
    (1.15, .152, .116, .106), (1.25, .164, .126, .110), (1.33, .170, .128, .112),
    (1.40, .160, .114, .106), (1.46, .118, .086, .086), (1.50, .068, .064, .07),
]


def torso_dims(z):
    for (z0, *a), (z1, *b) in zip(TORSO, TORSO[1:]):
        if z <= z1:
            t = (z - z0) / (z1 - z0)
            return [x + (y - x) * t for x, y in zip(a, b)]
    return TORSO[-1][1:]


def torso_point(z, phi, off=0.0, n=2.3):
    """Point on the gambeson at height z, angle phi (0 front, + toward the
    figure's left, -X), pushed out by `off`."""
    a, f, b = torso_dims(z)
    s, c = math.sin(phi), math.cos(phi)
    x = -(a + off) * math.copysign(abs(s) ** (2 / n), s)
    y = ((f if c > 0 else b) + off) * math.copysign(abs(c) ** (2 / n), c)
    return V((x, y, z))


def trunk_w(z):
    if z < 1.0:
        return {"Hips": 1}
    if z < 1.10:
        t = ss(1.0, 1.10, z)
        return wts(Hips=1 - t, Spine=t)
    if z < 1.30:
        t = ss(1.18, 1.30, z)
        return wts(Spine=1 - t, Chest=t)
    return {"Chest": 1}


def skirt_w(p, z_hem=.615):
    """The skirt follows the thighs toward its hem, side by side."""
    z = p.z
    if z >= .92:
        return trunk_w(z)
    t = ss(.92, z_hem, z)
    a = torso_dims(z)[0]
    fx = p.x / a
    left, right = .2 + .8 * ss(-.4, .9, -fx), .2 + .8 * ss(-.4, .9, fx)
    share = .85 * t
    wl, wr = share * left / (left + right), share * right / (left + right)
    return wts(Hips=1 - share, Thigh_L=wl, Thigh_R=wr)


TORSO_SIDES = 22


def build_torso(g):
    zs = [.615, .64, .70, .76, .82, .88, .93, .98, 1.04, 1.10, 1.16, 1.22, 1.28,
          1.33, 1.38, 1.42, 1.46, 1.50]
    rows = []
    for z in zs:
        rows.append([torso_point(z, math.tau * i / TORSO_SIDES) for i in range(TORSO_SIDES)])
    # A turned hem: the skirt's lowest ring tucks in.
    hem = [torso_point(.64, math.tau * i / TORSO_SIDES, off=-.022) for i in range(TORSO_SIDES)]
    rows.insert(0, hem)
    g.grid(rows, "tunic", lambda p, k, i: skirt_w(p), caps=(False, True))

    # Belt over the gambeson, buckle, tail and a pouch on the right hip.
    belt = []
    for z, off in ((.982, .002), (.988, .009), (1.032, .009), (1.038, .002)):
        belt.append([torso_point(z, math.tau * i / TORSO_SIDES, off) for i in range(TORSO_SIDES)])
    g.grid(belt, "strap", lambda p, k, i: trunk_w(p.z), closed=True)
    front = torso_point(1.01, 0, .012)
    bw = trunk_w(1.01)
    for dx, dz, sx, sz in ((-.022, 0, .007, .05), (.022, 0, .007, .05),
                           (0, .022, .05, .007), (0, -.022, .05, .007)):
        g.box(front + V((dx, .002, dz)), (sx, .008, sz), "gold", bw)
    g.box(front + V((.004, .003, 0)), (.03, .004, .005), "gold", bw)
    tail = torso_point(1.01, -.25, .013)
    g.loft([(tail + V((0, 0, .0)), .014, .003), (tail + V((-.01, .006, -.06)), .014, .003),
            (tail + V((-.015, .004, -.12)), .013, .003)],
           "strap", {"Hips": 1}, sides=4, ref=(1, 0, 0), caps=(False, True))
    phi = -1.15
    pc = torso_point(.95, phi, .03)
    pdir = V((-math.sin(phi), math.cos(phi), 0))
    side = V((-pdir.y, pdir.x, 0))
    g.loft([(pc + V((0, 0, .055)), .045, .016), (pc + V((0, 0, .02)), .05, .024),
            (pc + V((0, 0, -.035)), .046, .022), (pc + V((0, 0, -.05)), .03, .012)],
           "strap", {"Hips": 1}, sides=8, ref=side, axis=(0, 0, -1))
    g.loft([(pc + V((0, 0, .062)) + pdir * .004, .048, .02),
            (pc + V((0, 0, .055)) + pdir * .026, .047, .006),
            (pc + V((0, 0, .02)) + pdir * .03, .042, .004)],
           "strap", {"Hips": 1}, sides=6, ref=side, caps=(True, True))


def build_neck_head(g):
    # Neck, from inside the gambeson's collar into the head.
    g.loft([((0, -.004, 1.44), .052, .050, {"Chest": 1}),
            ((0, -.002, 1.48), .050, .049, wts(Chest=.5, Neck=.5)),
            ((0, .0, 1.52), .048, .047, {"Neck": 1}),
            ((0, .004, 1.56), .046, .046, wts(Neck=.4, Head=.6))],
           "skin", sides=10, ref=(1, 0, 0), axis=(0, 0, 1), caps=(False, False))

    # Head: rings around Z, sculpted by angle and height, front dense.
    half = [0, 6, 12, 19, 27, 36, 47, 60, 76, 95, 120, 150]
    angles = half + [180] + [360 - a for a in reversed(half[1:])]
    zs = [1.503, 1.512, 1.524, 1.538, 1.552, 1.564, 1.576, 1.588, 1.600, 1.613,
          1.626, 1.638, 1.650, 1.662, 1.674, 1.688, 1.703, 1.718, 1.732, 1.743]

    def dims(z):
        if z >= 1.60:
            q = max(1 - ((z - 1.645) / .109) ** 2, 0) ** .5
            q0 = (1 - ((1.60 - 1.645) / .109) ** 2) ** .5
            k = q / q0
            return .072 * k, .092 * min(k * 1.02, 1.0) if z < 1.70 else .092 * k * 1.02, .100 * k
        t = (1.60 - z) / (1.60 - 1.503)
        a = .072 - .036 * t ** 1.4
        f = .092 - .006 * t - .026 * t ** 6
        b = .095 - .055 * t
        return a, f, b

    def bump(x, x0, s):
        return math.exp(-((x - x0) / s) ** 2)

    def nose(z):
        pts = ((1.580, 0), (1.587, .010), (1.594, .024), (1.602, .026), (1.62, .016),
               (1.64, .009), (1.655, .006), (1.668, .004), (1.68, 0))
        for (z0, a0), (z1, a1) in zip(pts, pts[1:]):
            if z0 <= z <= z1:
                return a0 + (a1 - a0) * (z - z0) / (z1 - z0)
        return 0.0

    def point(z, phi_deg):
        p = math.radians(phi_deg)
        a, f, b = dims(z)
        s, c = math.sin(p), math.cos(p)
        n = 2.25
        x = -a * math.copysign(abs(s) ** (2 / n), s)
        y = (f if c > 0 else b) * math.copysign(abs(c) ** (2 / n), c)
        pa = abs(((phi_deg + 180) % 360) - 180)          # 0..180 from the front
        d = 0.0
        d += .007 * bump(z, 1.672, .008) * ss(50, 30, pa)                  # brow ridge
        d -= .009 * bump(z, 1.648, .009) * bump(pa, 26, 11)                 # eye sockets
        d += .006 * bump(z, 1.618, .013) * bump(pa, 50, 15)                 # cheekbones
        d += .005 * bump(z, 1.566, .007) * ss(20, 8, pa)                    # lips
        d += .010 * bump(z, 1.527, .011) * ss(26, 10, pa)                   # chin
        d += .007 * bump(z, 1.548, .016) * bump(pa, 68, 16)                 # jaw angle
        d += .004 * ss(1.595, 1.575, z) * ss(85, 60, pa)                    # beard
        d += .006 * bump(z, 1.594, .006) * bump(pa, 10, 4)                  # nostril wings
        rn = V((-s, c, 0))
        out = V((x, y, z)) + rn * d
        out.y += nose(z) * bump(pa, 0, 6.5)
        if z < 1.6:
            out.y += .006                                                   # a forward jaw
        return out

    rows = [[point(z, a) for a in angles] for z in zs]
    us = [face_u(a) for a in angles if a <= 180]
    vs = [(z - FACE_Z0) / (FACE_Z1 - FACE_Z0) for z in zs]

    def head_w(p, k, i):
        if p.z < 1.54:
            t = ss(1.50, 1.54, p.z)
            return wts(Neck=.35 * (1 - t), Head=1 - .35 * (1 - t))
        return {"Head": 1}
    # The back of the ring (u from .5 around to 1 then 0 to .5) needs a seam
    # at 180 degrees: build two open halves so u never wraps.
    i180 = angles.index(180)
    left = [r[:i180 + 1] for r in rows]
    right = [[r[i] for i in list(range(i180, len(angles))) + [0]] for r in rows]
    g.grid(left, "face", head_w, us=us, vs=vs, closed=False)
    ur = [face_u(a - 360) for a in angles[i180:]] + [face_u(0)]
    ur[0] = face_u(-180)
    g.grid(right, "face", head_w, us=ur, vs=vs, closed=False)
    top = V((0, -.004, 1.752))
    # Close the crown with a fan (hidden under the hood).
    c = g.vert(top, {"Head": 1})
    last = rows[-1]
    ids = [g.vert(p, {"Head": 1}) for p in last]
    for i in range(len(last)):
        j = (i + 1) % len(last)
        g.face((c, ids[i], ids[j]), [(.5, .5), (.5, .5), (.5, .5)], "hair", True)


def hood_w(p, k, i):
    if p.z > 1.56:
        return {"Head": 1}
    t = ss(1.47, 1.56, p.z)
    return wts(Neck=.45 * (1 - t), Head=1 - .45 * (1 - t))


def build_hood(g):
    # The cowl: rings in the XZ plane from the tail at the back to the face
    # opening at the front, then a dark lining turning inward.
    secs = [
        ((0, -.235, 1.565), .010, .010), ((0, -.21, 1.585), .03, .032),
        ((0, -.175, 1.612), .068, .078), ((0, -.13, 1.632), .104, .118),
        ((0, -.07, 1.636), .122, .140), ((0, -.005, 1.632), .126, .146),
        ((0, .055, 1.626), .120, .140), ((0, .098, 1.622), .106, .128),
        ((0, .118, 1.622), .098, .121),
    ]
    sides = 18
    rows = [ring(c, (0, 1, 0), (1, 0, 0), rx, rz, sides, n=2.1) for c, rx, rz in secs]
    # Tilt the face opening: the brow overhangs, the chin edge sits back.
    for row in rows[-2:]:
        for p in row:
            p.y += .02 * (p.z - 1.62) / .12
    g.grid(rows, "hood", hood_w, caps=(True, False))
    rim = rows[-1]
    lining = [[p.copy() for p in rim]]
    inner = ring((0, .07, 1.622), (0, 1, 0), (1, 0, 0), .086, .112, sides, n=2.1)
    lining.append(inner)
    # Rows run backward, so the faces point in toward the face.
    g.grid(lining, "inner", hood_w)


def build_mantle(g):
    """The hood's shoulder cape, with a dagged hem."""
    sides = 32
    prof = [(1.555, .074, .074, .084), (1.53, .112, .098, .108), (1.50, .19, .128, .138),
            (1.46, .238, .150, .158), (1.40, .266, .168, .170), (1.34, .276, .176, .178),
            (1.31, .277, .177, .179)]
    rows = []
    for k, (z, a, f, b) in enumerate(prof):
        row = []
        for i in range(sides):
            phi = math.tau * i / sides
            s, c = math.sin(phi), math.cos(phi)
            zz = z
            if k == len(prof) - 1:
                zz -= .024 * (.5 + .5 * math.cos(8 * phi)) ** 2
            n = 2.4
            row.append(V((-a * math.copysign(abs(s) ** (2 / n), s),
                          (f if c > 0 else b) * math.copysign(abs(c) ** (2 / n), c), zz)))
        rows.append(row)
    under = []
    for p in rows[-1]:
        q = p.copy()
        q.x *= .955
        q.y *= .94
        q.z += .012
        under.append(q)
    rows.append(under)

    def w(p, k, i):
        side = ss(.15, .27, abs(p.x)) * ss(1.50, 1.34, p.z)
        if k == 0:
            return wts(Chest=.5, Neck=.5)
        arm = .45 * side
        return wts(Chest=1 - arm, **{("UpperArm_L" if p.x < 0 else "UpperArm_R"): arm})
    # Rows were listed top down; run them bottom up so the faces point out.
    rows.reverse()
    n_rows = len(rows)
    g.grid(rows, "mantle", lambda p, k, i: w(p, n_rows - 1 - k, i))


def arm_w(side, x):
    """Sleeve weights along the rest arm, |x| from the body centre."""
    ua, fa, hd = f"UpperArm.{side}", f"ForeArm.{side}", f"Hand.{side}"
    if x < .21:
        t = ss(.12, .21, x)
        return {k: v for k, v in (("Chest", 1 - t), (ua, t)) if v > 1e-4}
    if x < .52:
        t = ss(.42, .52, x)
        return {k: v for k, v in ((ua, 1 - t), (fa, t)) if v > 1e-4}
    t = ss(.68, .74, x)
    return {k: v for k, v in ((fa, 1 - t), (hd, t)) if v > 1e-4}


def build_arms(g):
    # Linen sleeves: x along the rest arm, (ry, rz) radii.
    prof = [(.11, .060, .066), (.16, .060, .066), (.21, .056, .060), (.27, .050, .053),
            (.33, .046, .048), (.39, .043, .044), (.44, .040, .040), (.47, .038, .040),
            (.50, .040, .041), (.55, .043, .040), (.60, .040, .036), (.65, .036, .031),
            (.69, .036, .030), (.715, .040, .034), (.725, .036, .03)]
    for side, sx in (("L", -1), ("R", 1)):
        secs = [((sx * x, 0, 1.42 - .004 * (x < .3)), rz, ry, arm_w(side, x)) for x, ry, rz in prof]
        g.loft(secs, "linen", sides=10, ref=(0, 0, 1), caps=(False, False))
    # Bracer on the bow arm's forearm.
    g.loft([((-x, 0, 1.42), rz, ry, arm_w("L", x)) for x, ry, rz in
            ((.545, .047, .045), (.56, .049, .047), (.62, .046, .042), (.68, .041, .036),
             (.695, .039, .034))],
           "bracer", sides=10, ref=(0, 0, 1), caps=(False, False))


def finger(g, pts, r0, r1, w, sides=6):
    n = len(pts)
    g.loft([(p, r0 + (r1 - r0) * k / (n - 1), (r0 + (r1 - r0) * k / (n - 1)) * .92)
            for k, p in enumerate(pts)], "skin", w, sides=sides, ref=(0, 0, 1),
           caps=(False, True))


def build_hands(g):
    # Bow hand (left): a fist round the grip, palm facing the string (+Y in
    # the rest frame), thumb on top, the arrow resting on the index knuckle.
    W = mir(WRI)
    a, p, up = V((-1, 0, 0)), V((0, 1, 0)), V((0, 0, 1))
    hw = {"Hand.L": 1}

    def L(da, dp, du):
        return W + a * da + p * dp + up * du
    g.loft([(L(-.005, -.002, 0), .030, .044, wts(ForeArm_L=.5, Hand_L=.5)),
            (L(.015, -.008, .001), .021, .047, wts(ForeArm_L=.15, Hand_L=.85)),
            (L(.04, -.022, .002), .019, .046, hw), (L(.068, -.033, .0), .017, .044, hw),
            (L(.084, -.034, -.002), .013, .038, hw)],
           "skin", sides=10, ref=p, caps=(False, True))
    C = G0
    for du, r, curl in ((.025, .0088, 1.0), (.008, .0092, 1.0), (-.010, .0088, 1.0),
                        (-.026, .0074, .9)):
        pts = []
        for k, ang in enumerate((-60, -25, 15, 55, 95, 125)):
            ang *= curl
            rad = .034 - .004 * k / 5
            t = math.radians(ang)
            pts.append(C + up * du + a * (rad * math.cos(t)) + p * (rad * math.sin(t))
                       + p * -.004)
        finger(g, pts, r, r * .85, hw)
    finger(g, [L(.012, .004, .026), L(.035, .018, .036), L(.058, .027, .036),
               L(.078, .026, .032)], .012, .009, hw)

    # String hand (right): a Mediterranean hook, three fingers on the string,
    # index above the arrow; the palm faces the face at full draw.
    W = WRI
    a = V((1, 0, 0))
    p = V((0, -.81, .58)).normalized()
    up = V((0, -.58, -.81)).normalized()
    hw = {"Hand.R": 1}

    def R(da, dp, du):
        return W + a * da + p * dp + up * du
    g.loft([(R(-.005, 0, 0), .030, .042, wts(ForeArm_R=.5, Hand_R=.5)),
            (R(.015, -.004, 0), .020, .045, wts(ForeArm_R=.15, Hand_R=.85)),
            (R(.045, -.008, -.004), .018, .045, hw), (R(.07, -.012, -.008), .016, .043, hw),
            (R(.085, -.014, -.010), .012, .037, hw)],
           "skin", sides=10, ref=p, caps=(False, True))
    hook = ((.082, -.016), (.100, -.016), (.116, -.013), (.128, -.006), (.130, .006),
            (.122, .013))
    for du, r, scale in ((.016, .0085, 1.0), (-.006, .0088, 1.02), (-.026, .0083, .97)):
        finger(g, [R(.082 + (x - .082) * scale, y, du - .002 * k)
                   for k, (x, y) in enumerate(hook)], r, r * .85, hw)
    finger(g, [R(.08, -.014, -.043), R(.095, -.008, -.044), R(.104, .004, -.042),
               R(.098, .016, -.040), R(.086, .018, -.038)], .0072, .0062, hw)
    finger(g, [R(.015, .006, .026), R(.04, .022, .03), R(.062, .03, .022),
               R(.078, .03, .012)], .0115, .0088, hw)


def mir(v):
    return V((-v.x, v.y, v.z))


def build_legs(g):
    for side, sx in (("L", -1), ("R", 1)):
        x = sx * .095
        th, sh, ft = f"Thigh.{side}", f"Shin.{side}", f"Foot.{side}"

        def lw(z):
            if z > .86:
                t = ss(.98, .86, z)
                return {k: v for k, v in (("Hips", 1 - t), (th, t)) if v > 1e-4}
            if z > .45:
                t = ss(.56, .45, z)
                return {k: v for k, v in ((th, 1 - t), (sh, t)) if v > 1e-4}
            return {sh: 1}
        prof = [(.98, .066, .074, 0), (.90, .076, .082, 0), (.82, .074, .079, .004),
                (.72, .071, .075, .006), (.62, .062, .066, .004), (.54, .052, .057, 0),
                (.50, .050, .054, -.002), (.46, .049, .053, -.004), (.41, .053, .058, -.010),
                (.36, .051, .056, -.008), (.30, .045, .049, -.004), (.26, .040, .044, 0)]
        def cx(z):
            return x - sx * (.006 * (z < .7) + .025 * ss(.90, .98, z) + .012 * ss(.84, .90, z))
        secs = [((cx(z), dy, z), rx, ry, lw(z)) for z, rx, ry, dy in prof]
        g.loft(secs, "hose", sides=12, ref=(1, 0, 0), axis=(0, 0, -1), caps=(False, False))

        # Boot: shaft, a folded cuff, the foot and a sole.
        bw = {sh: 1}
        g.loft([((x, -.004, .335), .056, .060, bw), ((x, -.004, .30), .052, .056, bw),
                ((x, -.002, .24), .046, .050, bw), ((x, 0, .17), .042, .047, bw),
                ((x, .002, .12), .044, .052, wts(**{sh.replace(".", "_"): .7,
                                                     ft.replace(".", "_"): .3}))],
               "boot", sides=12, ref=(1, 0, 0), axis=(0, 0, -1), caps=(False, False))
        g.loft([((x, -.004, .372), .058, .062, bw), ((x, -.004, .375), .064, .068, bw),
                ((x, -.004, .33), .066, .070, bw), ((x, -.004, .31), .061, .065, bw)],
               "boot", sides=12, ref=(1, 0, 0), axis=(0, 0, -1), caps=(False, False))
        fw = {ft: 1}
        g.loft([((x, -.075, .052), .030, .034, wts(**{sh.replace(".", "_"): .4,
                                                      ft.replace(".", "_"): .6})),
                ((x, -.058, .065), .042, .050, wts(**{sh.replace(".", "_"): .4,
                                                      ft.replace(".", "_"): .6})),
                ((x, -.02, .068), .047, .056, wts(**{sh.replace(".", "_"): .25,
                                                     ft.replace(".", "_"): .75})),
                ((x, .04, .052), .049, .042, fw), ((x + sx * .004, .10, .040), .047, .030, fw),
                ((x + sx * .006, .15, .033), .040, .022, fw),
                ((x + sx * .006, .185, .028), .026, .016, fw)],
               "boot", sides=10, ref=(1, 0, 0), axis=(0, 1, 0), caps=(True, True))
        g.loft([((x, -.085, .012), .034, .012), ((x, -.06, .012), .044, .012),
                ((x, .04, .012), .050, .012), ((x + sx * .005, .14, .012), .044, .012),
                ((x + sx * .006, .195, .013), .024, .011)],
               "sole", fw, sides=8, ref=(1, 0, 0), axis=(0, 1, 0), caps=(True, True),
               smooth=True)


def arrow_geo(g, tail, direction, w=None, wide=(1, 0, 0), length=ARROW_LEN, shaft_r=.0065):
    """Arrow from `tail` along `direction`; the head lies flat along `wide`.
    One cock feather is pale, two are red."""
    tail, d = V(tail), V(direction).normalized()
    wide = V(wide)
    wide = (wide - d * wide.dot(d)).normalized()
    up = d.cross(wide)
    g.loft([(tail - d * .004, shaft_r * .9, shaft_r * .9), (tail + d * .018, shaft_r * 1.05,
                                                             shaft_r * 1.05)],
           "horn", w, sides=6, ref=wide)
    g.loft([(tail + d * .018, shaft_r, shaft_r), (tail + d * (length - .07), shaft_r, shaft_r)],
           "shaft", w, sides=6, ref=wide, caps=(False, False))
    g.loft([(tail + d * (length - .075), shaft_r * 1.1, shaft_r * 1.1),
            (tail + d * (length - .06), shaft_r * 1.3, shaft_r * 1.3),
            (tail + d * (length - .045), shaft_r * 3.4, shaft_r * 1.1),
            (tail + d * length, .0015, .0015)], "pewter", w, sides=4, ref=wide, smooth=False)
    for k in range(3):
        a = math.tau * k / 3 + math.pi / 2
        r = wide * math.cos(a) + up * math.sin(a)
        tile = "white" if k == 0 else "red"
        g.loft([(tail + d*.03 + r*(shaft_r + .001), .0015, .0010),
                (tail + d*.05 + r*(shaft_r + .005), .005, .0010),
                (tail + d*.12 + r*(shaft_r + .006), .006, .0010),
                (tail + d*.15 + r*(shaft_r + .002), .002, .0010)],
               tile, w, sides=4, ref=r, smooth=False)


def build_quiver(g):
    # The foot rests on the back of the belt; the mouth clears the mantle.
    qa, qb = V((-.115, -.142, 1.00)), V((.15, -.252, 1.47))
    qd = (qb - qa).normalized()
    cw = {"Chest": 1}
    g.loft([(qa - qd*.03, .025, .022), (qa - qd*.012, .046, .040), (qa, .05, .044),
            (qa + (qb - qa) * .5, .056, .048), (qb - qd * .02, .062, .054)],
           "quiver", cw, sides=12, ref=(0, 1, 0), caps=(True, False))
    # A rolled leather rim, open mouth, dark inside.
    g.loft([(qb - qd*.045, .064, .056), (qb - qd*.04, .068, .06), (qb, .068, .06),
            (qb + qd*.004, .062, .054), (qb - qd*.03, .056, .048)],
           "strap", cw, sides=12, ref=(0, 1, 0), caps=(False, True))
    for f in (.22, .62):
        c = qa + (qb - qa) * f
        g.loft([(c - qd*.012, .058 + .006 * f, .05 + .006 * f),
                (c + qd*.012, .058 + .006 * f, .05 + .006 * f)],
               "strap", cw, sides=12, ref=(0, 1, 0), caps=(False, False))
    for dx, dy, tilt in ((-.026, .016, -.04), (.022, .018, .03), (0, -.022, 0),
                         (-.03, -.012, -.05), (.03, -.01, .05), (.004, .006, .01)):
        side = qd.cross(V((0, 1, 0))).normalized()
        base = qb + side * dx + V((0, 1, 0)) * dy - qd * .05
        d = (qd + side * tilt).normalized()
        arrow_geo(g, base + d * .19, -d, cw, wide=side, length=.24, shaft_r=.006)
    # The baldric: from the quiver's mouth over the right shoulder (under the
    # mantle), across the chest to the left hip and back to the quiver's foot.
    path = [(1.33, -2.55), (1.30, -1.85), (1.27, -.95), (1.22, -.45), (1.16, .05),
            (1.11, .55), (1.075, 1.05), (1.06, 1.55), (1.06, 2.05), (1.07, 2.45)]
    pts = [torso_point(z, phi, .008) for z, phi in path]
    ribbon(g, pts, [V((p.x, p.y, 0)).normalized() for p in pts], .021, .0035, "strap",
           [trunk_w(z) for z, _ in path])


def ribbon(g, pts, normals, half_w, half_t, tile, ws):
    """A flat strap along pts, lying on the surface with the given normals."""
    rows = []
    for k, (p, n) in enumerate(zip(pts, normals)):
        t = (pts[min(k + 1, len(pts) - 1)] - pts[max(k - 1, 0)]).normalized()
        s = t.cross(n).normalized()
        # Counter-clockwise about t: n, s, -n, -s (s = t x n).
        rows.append([p + n * half_t, p + s * half_w, p - n * half_t, p - s * half_w])
    g.grid(rows, tile, ws, us=[.0, .25, .5, .75], caps=(True, True))


def build_bow(g):
    def bow_w(s):
        a = abs(s)
        # Wide blends so the limbs bend as one curve, not at two hinges.
        w1, w2 = ss(.0, .42, a), ss(.32, .86, a)
        up = "Upper" if s > 0 else "Lower"
        return {k: v for k, v in (("Bow", 1 - w1), (f"Bow{up}1", w1 * (1 - w2)),
                                  (f"Bow{up}2", w1 * w2)) if v > 1e-4}
    marks = (0, .08, .16, .26, .36, .46, .56, .66, .76, .86, .94, 1)
    ss_ = [-m for m in reversed(marks[1:])] + list(marks)
    g.loft([(bow_point(s), .021 - .011 * abs(s) ** 1.2, .018 - .009 * abs(s) ** 1.2, bow_w(s))
            for s in ss_], "stave", sides=8, ref=(1, 0, 0), vs=[(s + 1) / 2 for s in ss_])
    g.loft([(bow_point(s), .0235, .0205) for s in (-.075, -.07, 0, .07, .075)], "strap",
           {"Bow": 1}, sides=8, ref=(1, 0, 0), caps=(False, False))
    for s in (-1, 1):
        tip = bow_point(s)
        g.loft([(tip - V((0, 0, .035 * s)), .0105, .0095), (tip, .009, .008),
                (tip + V((0, 0, .02 * s)), .004, .004)], "horn", bow_w(s), sides=6,
               ref=(1, 0, 0), axis=(0, 0, s))
    tip_lo = bow_point(-1) + V((0, 0, .01))
    tip_hi = bow_point(1) - V((0, 0, .01))
    g.loft([(tip_lo, .0032, .0032, bow_w(-1)), (N0, .0032, .0032, {"Nock": 1}),
            (tip_hi, .0032, .0032, bow_w(1))], "string", sides=4, axis=(0, 0, 1))


def build_archer_geo():
    g = Geo()
    build_legs(g)
    build_torso(g)
    build_neck_head(g)
    build_hood(g)
    build_mantle(g)
    build_arms(g)
    build_hands(g)
    build_quiver(g)
    build_bow(g)
    return g


def build_platform_geo():
    """The stylised archer's platform, the same shape, textured."""
    g = Geo()
    for i in range(5):
        g.box(((i - 2) * .22, 0, -.03), (.212, 1.0, .06), "deck", None)
    g.box((0, 0, -.085), (1.0, .9, .05), "oak", None)
    g.box((0, .5, -.045), (.5, .03, .09), "hood", None)
    for sx in (-1, 1):
        for sy in (-1, 1):
            g.loft([((sx*.41, sy*.36, -.08), .05, .05), ((sx*.52, sy*.45, -.25), .058, .058)],
                   "oak", None, sides=6, ref=(0, 1, 0))
        g.loft([((sx*.5, -.42, -.215), .028, .028), ((sx*.44, .36, -.105), .028, .028)],
               "brace", None, sides=5, ref=(0, 0, 1))
    return g


# ------------------------------------------------------------------ posing

def rot(yaw=0, pitch=0, roll=0):
    """Yaw about Z (left turn positive), pitch about X (lean back positive),
    roll about Y (lean to the figure's right positive); degrees."""
    return (Matrix.Rotation(math.radians(yaw), 4, "Z")
            @ Matrix.Rotation(math.radians(pitch), 4, "X")
            @ Matrix.Rotation(math.radians(roll), 4, "Y"))


def about(point, rotation):
    return Matrix.Translation(point) @ rotation @ Matrix.Translation(-V(point))


def aim_delta(d_parent, head0, tail0, head1, tail1):
    """World delta that moves a bone to head1->tail1 with the least twist
    relative to its parent's delta."""
    rp = d_parent.to_3x3()
    q = (rp @ (tail0 - head0)).rotation_difference(tail1 - head1)
    return (Matrix.Translation(head1) @ (q.to_matrix() @ rp).to_4x4()
            @ Matrix.Translation(-head0))


def two_bone(s, w, l1, l2, pole):
    d = w - s
    length = min(max(d.length, abs(l1 - l2) + .01), (l1 + l2) * .999)
    dn = d.normalized()
    a = (l1*l1 - l2*l2 + length*length) / (2 * length)
    h = math.sqrt(max(l1*l1 - a*a, 0))
    p = V(pole) - dn * V(pole).dot(dn)
    p.normalize()
    return s + dn*a + p*h, s + dn*length


FEET = {"L": (V((.03, .21, ANKLE_Z)), -45), "R": (V((-.02, -.21, ANKLE_Z)), -88)}


def solve(spec):
    """Pose spec -> ({bone: 4x4 world delta from rest}, resolved world hand)."""
    D = {"Root": Matrix.Identity(4)}
    D["Hips"] = (Matrix.Translation(spec["hips_pos"]) @ rot(*spec["hips"])
                 @ Matrix.Translation(-HEAD["Hips"]))
    for name in ("Spine", "Chest", "Neck", "Head"):
        D[name] = D[PARENT[name]] @ about(HEAD[name], rot(*spec[name.lower()]))

    def arm(side, wrist, direction, pole):
        ua, fa, hand = f"UpperArm.{side}", f"ForeArm.{side}", f"Hand.{side}"
        s = D["Chest"] @ HEAD[ua]
        e, w = two_bone(s, wrist, (HEAD[fa] - HEAD[ua]).length,
                        (HEAD[hand] - HEAD[fa]).length, pole)
        D[ua] = aim_delta(D["Chest"], HEAD[ua], HEAD[fa], s, e)
        D[fa] = aim_delta(D[ua], HEAD[fa], HEAD[hand], e, w)
        D[hand] = aim_delta(D[fa], HEAD[hand], TAIL[hand], w, w + direction)
        return w

    lh_dir = V(spec["lh_dir"]).normalized()
    w = arm("L", V(spec["grip"]) - lh_dir * HAND_LEN, lh_dir, spec["lpole"])
    grip = w + lh_dir * HAND_LEN
    rbow = spec["bow"].to_matrix()
    D["Bow"] = Matrix.Translation(grip) @ rbow.to_4x4() @ Matrix.Translation(-G0)
    ns = D["Bow"] @ N0

    rh_dir, rpole = V(spec["rh_dir"]).normalized(), V(spec["rpole"])
    mode = spec.get("rh_mode", "world")
    if mode == "string":
        wrist = ns + (rbow @ V((1, 0, 0))) * (spec["draw"] * DRAW_LEN) - rh_dir * FINGER
    elif mode == "chest":
        rc = D["Chest"].to_3x3()
        wrist, rh_dir, rpole = D["Chest"] @ V(spec["rh"]), (rc @ rh_dir).normalized(), rc @ rpole
    else:
        wrist = V(spec["rh"])
    w = arm("R", wrist, rh_dir, rpole)
    finger = w + rh_dir * FINGER

    g = spec["g"] ** 3
    nock = ns.lerp(finger, g)
    bend = min((nock - ns).length / DRAW_LEN, 1.15) * LIMB_BEND
    for part, sign in (("Upper", 1), ("Lower", -1)):
        r = Matrix.Rotation(sign * bend, 4, "Y")
        D[f"Bow{part}1"] = D["Bow"] @ about(HEAD[f"Bow{part}1"], r)
        D[f"Bow{part}2"] = D[f"Bow{part}1"] @ about(HEAD[f"Bow{part}2"], r)
    aim = ((D["Bow"] @ A0) - nock).normalized()
    q = (rbow @ (A0 - N0).normalized()).rotation_difference(aim)
    D["Nock"] = (Matrix.Translation(nock) @ (q.to_matrix() @ rbow).to_4x4()
                 @ Matrix.Translation(-N0))

    for side in ("L", "R"):
        th, sh, ft = f"Thigh.{side}", f"Shin.{side}", f"Foot.{side}"
        pos, yaw = FEET[side]
        s = D["Hips"] @ HEAD[th]
        fwd = rot(yaw).to_3x3() @ V((0, 1, 0))
        k, a = two_bone(s, pos, (HEAD[sh] - HEAD[th]).length,
                        (HEAD[ft] - HEAD[sh]).length, fwd)
        D[th] = aim_delta(D["Hips"], HEAD[th], HEAD[sh], s, k)
        D[sh] = aim_delta(D[th], HEAD[sh], HEAD[ft], k, a)
        D[ft] = Matrix.Translation(a) @ rot(yaw) @ Matrix.Translation(-HEAD[ft])
    resolved = dict(spec, rh=wrist.copy(), rh_dir=rh_dir.copy(), rpole=V(rpole), rh_mode="world")
    return D, resolved


def resolve(spec):
    return solve(spec)[1]


def blend(a, b, t):
    out = {"rh_mode": "world"}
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
    return out


def q_bow(yaw, cant):
    """Bow delta: `cant` tips the upper limb forward, then `yaw` about Z.
    yaw -90 points the rest arrow direction (-X) along +Y."""
    return (Matrix.Rotation(math.radians(cant), 3, "X").to_quaternion()
            @ Matrix.Rotation(math.radians(yaw), 3, "Z").to_quaternion())


def pose_idle(phase=0.0):
    s, c = math.sin(phase), math.sin(phase + 1.1)
    return {
        "hips_pos": V((.006 * s, 0, .922 + .004 * c)), "hips": (-55, 0, 0),
        "spine": (8, -.6 * c, .5 * s), "chest": (8, -1.2 * c, .6 * s),
        "neck": (20, 0, 0), "head": (22 + 3 * s, 2 * c, 0),
        "grip": V((-.275, .20, .90 + .006 * c)), "bow": q_bow(-90, -18 + 1.5 * s),
        "lh_dir": V((0, .3, -.95)), "lpole": V((-.5, -.8, 0)),
        "rh_mode": "chest", "rh": V((.255, .04, .915)), "rh_dir": V((0, .25, -1)),
        "rpole": V((.2, -1, 0)), "draw": 0.0, "g": 0.0,
    }


def pose_ready():
    return {
        "hips_pos": V((0, -.01, .92)), "hips": (-68, 0, 0),
        "spine": (4, 0, 0), "chest": (6, 0, 0), "neck": (25, 0, 0), "head": (30, 0, 0),
        "grip": V((.11, .52, 1.22)), "bow": q_bow(-92, -18),
        "lh_dir": V((.45, .8, -.4)), "lpole": V((-.7, -.2, -.7)),
        "rh_mode": "string", "rh": V((0, 0, 0)), "rh_dir": V((.05, .95, -.3)),
        "rpole": V((.5, -.7, -.5)), "draw": 0.0, "g": 1.0,
    }


def pose_full():
    return {
        "hips_pos": V((-.01, -.025, .92)), "hips": (-80, 0, 0),
        "spine": (-4, 0, 3), "chest": (-6, 0, 2), "neck": (40, 0, -2), "head": (45, 0, -3),
        "grip": V((.09, .74, 1.495)), "bow": q_bow(-93.5, 0),
        "lh_dir": V((.6, .8, 0)), "lpole": V((-.4, 0, -1)),
        "rh_mode": "string", "rh": V((0, 0, 0)), "rh_dir": V((0, 1, 0)),
        "rpole": V((-.76, -.28, .58)), "draw": 1.0, "g": 1.0,
    }


def pose_follow():
    p = pose_full()
    p.update({
        "chest": (-10, 0, 3), "grip": V((.09, .745, 1.475)), "bow": q_bow(-93.5, -8),
        "rh_mode": "world", "rh": V((.10, -.24, 1.58)), "rh_dir": V((.25, .85, .35)),
        "rpole": V((-.2, -1, .45)), "draw": 0.0, "g": 0.0,
    })
    return p


def pose_quiver():
    p = pose_ready()
    p.update({
        "hips": (-72, 0, 0), "spine": (0, 0, 2), "chest": (0, 0, 2),
        "neck": (32, 0, 0), "head": (37, 0, 0),
        "grip": V((.11, .64, 1.34)), "bow": q_bow(-93, -12),
        "lh_dir": V((.5, .8, -.2)), "lpole": V((-.6, -.1, -.8)),
        "rh_mode": "chest", "rh": V((.17, -.10, 1.60)), "rh_dir": V((-.1, -.7, -.5)),
        "rpole": V((.7, .5, .8)), "draw": 0.0, "g": 0.0,
    })
    return p


def pose_carry():
    """Reload: the fresh arrow swings round the outside of the shoulder."""
    p = blend(resolve(pose_quiver()), resolve(pose_ready()), .6)
    p.update({"rh": V((.30, .06, 1.40)), "rh_dir": V((-.3, .9, -.2)),
              "rpole": V((.7, -.5, -.3)), "g": 0.0})
    return p


def ease(kind, t):
    if kind == "smooth":
        return t * t * (3 - 2 * t)
    if kind == "in":
        return t * t
    if kind == "out":
        return 1 - (1 - t) ** 2
    return t


def keyed(keys):
    """keys: [(time 0..1, resolved spec, easing into this key)] -> f(t)."""
    def f(t):
        for (t0, a, _), (t1, b, kind) in zip(keys, keys[1:]):
            if t <= t1 + 1e-9:
                return blend(a, b, ease(kind, min(max((t - t0) / (t1 - t0), 0), 1)))
        return keys[-1][1]
    return f


def clips():
    ready, full, follow = resolve(pose_ready()), resolve(pose_full()), resolve(pose_follow())
    ready_open = dict(ready, g=0.0)       # same pose: the hand rests on the straight string
    snap = dict(blend(full, follow, .5), g=0.0)
    return [
        ("Idle", 120, lambda t: resolve(pose_idle(math.tau * t))),
        ("Draw", DRAW_FRAMES, keyed([(0, ready, ""), (1, full, "smooth")])),
        # The string snaps forward in the first frame; the arm follows through.
        ("Loose", LOOSE_FRAMES, keyed([(0, full, ""), (1 / LOOSE_FRAMES, snap, "linear"),
                                       (1, follow, "out")])),
        ("Reload", RELOAD_FRAMES, keyed([(0, follow, ""), (.36, resolve(pose_quiver()), "smooth"),
                                         (.68, pose_carry(), "in"), (1, ready_open, "out")])),
        ("Ready", 1, lambda t: ready),
    ]


# ------------------------------------------------------------------- build

def clear_scene():
    for obj in list(bpy.data.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    for block in (bpy.data.meshes, bpy.data.materials, bpy.data.cameras, bpy.data.lights,
                  bpy.data.armatures, bpy.data.actions, bpy.data.images):
        for item in list(block):
            block.remove(item)


def build_rig():
    data = bpy.data.armatures.new("ArcherRig")
    arm = bpy.data.objects.new("ArcherRig", data)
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
        assert weights, i
        top = sorted(weights.items(), key=lambda kv: (-kv[1], kv[0]))[:4]
        total = sum(v for _, v in top)
        for name, value in top:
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
        for frame in range(frames + 1):
            D, _ = solve(fn(frame / frames))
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
        made.append(action)
    # Self-check: the keyed pose reproduces the solved world matrices.
    name, frames, fn = clips()[1]
    select_clip(arm, name, frames)
    D, _ = solve(fn(1.0))
    for bone in D:
        got, want = arm.pose.bones[bone].matrix, D[bone] @ rest[bone]
        err = max(abs(got[r][c] - want[r][c]) for r in range(4) for c in range(4))
        assert err < 1e-4, (bone, err)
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


def select_clip(arm, name, frame):
    """Show one clip at one frame (preview only)."""
    ad = arm.animation_data
    for track in ad.nla_tracks:
        track.mute = True
    action = next(a for a in bpy.data.actions if a.name == name or a.name.startswith(name))
    ad.action = action
    if hasattr(ad, "action_slot") and ad.action_slot is None and len(action.slots):
        ad.action_slot = action.slots[0]
    bpy.context.scene.frame_set(frame)
    bpy.context.view_layer.update()


def build():
    clear_scene()
    scene = bpy.context.scene
    scene.render.fps, scene.render.fps_base = FPS, 1
    scene.frame_start, scene.frame_end = 0, 120
    arm = build_rig()
    mat = material("ArcherMat", atlas_image())

    geo = build_archer_geo()
    archer = geo.to_object("Archer", mat)
    skin(archer, arm, geo)

    nocked = Geo()
    aim = (A0 - N0).normalized()
    arrow_geo(nocked, N0 - aim * .012, aim, wide=(0, 1, 0))
    bone = arm.data.bones["Nock"]
    to_bone = (bone.matrix_local @ Matrix.Translation((0, bone.length, 0))).inverted()
    nocked_obj = nocked.to_object("NockedArrow", mat, transform=to_bone)
    nocked_obj.parent, nocked_obj.parent_type, nocked_obj.parent_bone = arm, "BONE", "Nock"
    nocked_obj.matrix_parent_inverse = Matrix.Identity(4)

    flying = Geo()
    arrow_geo(flying, (0, -ARROW_LEN / 2, 0), (0, 1, 0), wide=(1, 0, 0), shaft_r=.008)
    flying.to_object("Arrow", mat)

    platform = build_platform_geo()
    platform.to_object("Platform", mat)

    bake(arm)
    tris = {"Archer": geo.tris(), "NockedArrow": nocked.tris(), "Arrow": flying.tris(),
            "Platform": platform.tris()}
    print("M61B triangles", tris, "total", sum(tris.values()))
    print("M61B joints", len(arm.data.bones))
    return arm


def export(path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    bpy.ops.export_scene.gltf(
        filepath=path, export_format="GLB", export_yup=True, use_selection=False,
        export_apply=False, export_cameras=False, export_lights=False,
        export_texcoords=True, export_normals=True, export_tangents=False,
        export_materials="EXPORT", export_image_format="JPEG", export_image_quality=88,
        export_vertex_color="NONE", export_morph=False, export_skins=True,
        export_influence_nb=4, export_all_influences=False, export_def_bones=False,
        export_rest_position_armature=True, export_animations=True,
        export_animation_mode="ACTIONS", export_force_sampling=True,
        export_frame_range=False, export_frame_step=1, export_anim_slide_to_zero=True,
        export_optimize_animation_size=True,
        export_optimize_animation_keep_anim_armature=True, export_extras=False,
    )
    print("M61B wrote", path, os.path.getsize(path), "bytes")


# ----------------------------------------------------------------- preview

def setup_stage(res=700):
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE_NEXT"
    scene.render.resolution_x = scene.render.resolution_y = res
    scene.render.image_settings.file_format = "PNG"
    scene.view_settings.view_transform = "Standard"
    world = bpy.data.worlds.new("PreviewWorld")
    world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs[0].default_value = (.42, .5, .38, 1)
    bg.inputs[1].default_value = .9
    scene.world = world
    sun = bpy.data.objects.new("PreviewSun", bpy.data.lights.new("PreviewSun", "SUN"))
    sun.data.energy = 3.2
    sun.rotation_euler = (math.radians(48), 0, math.radians(35))
    scene.collection.objects.link(sun)
    cam = bpy.data.objects.new("PreviewCam", bpy.data.cameras.new("PreviewCam"))
    cam.data.type = "ORTHO"
    scene.collection.objects.link(cam)
    scene.camera = cam
    return cam


def aim_camera(cam, azimuth, elevation, scale=2.0, target=(0, .12, .86)):
    az, el = math.radians(azimuth), math.radians(elevation)
    d = V((math.cos(el) * math.sin(az), math.cos(el) * math.cos(az), math.sin(el)))
    cam.location = V(target) + d * 12
    cam.rotation_euler = d.to_track_quat("Z", "Y").to_euler()
    cam.data.ortho_scale = scale


def shot(cam, path, azimuth, elevation, **kw):
    aim_camera(cam, azimuth, elevation, **kw)
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print("M61B preview", path)


def previews(arm, folder):
    os.makedirs(folder, exist_ok=True)
    flying = bpy.data.objects.get("Arrow")
    if flying:
        flying.hide_render = True
    cam = setup_stage()
    poses = [("idle", "Idle", 0), ("full_draw", "Draw", DRAW_FRAMES),
             ("follow_through", "Loose", LOOSE_FRAMES), ("quiver_reach", "Reload", 3),
             ("ready", "Draw", 0), ("reload_carry", "Reload", 6)]
    views = [("front", 0, 8), ("threequarter", 40, 25), ("side", 90, 5), ("back", 215, 25)]
    nocked = bpy.data.objects.get("NockedArrow")
    for label, clip, frame in poses:
        select_clip(arm, clip, frame)
        if nocked:
            nocked.hide_render = clip in ("Idle", "Loose") or label == "quiver_reach"
        for vlabel, az, el in views:
            shot(cam, os.path.join(folder, f"{label}_{vlabel}.png"), az, el)
    # Close-ups at full draw: the face and both hands.
    select_clip(arm, "Draw", DRAW_FRAMES)
    nocked.hide_render = False
    D, _ = solve(resolve(pose_full()))
    head = D["Head"] @ V((0, .05, 1.62))
    bow_hand = D["Bow"] @ G0
    string_hand = D["Nock"] @ N0
    shot(cam, os.path.join(folder, "closeup_face.png"), 25, 10, scale=.45, target=head)
    shot(cam, os.path.join(folder, "closeup_face_side.png"), 95, 5, scale=.45, target=head)
    shot(cam, os.path.join(folder, "closeup_bowhand.png"), 60, 15, scale=.35, target=bow_hand)
    shot(cam, os.path.join(folder, "closeup_stringhand.png"), 55, 10, scale=.35,
         target=string_hand)
    shot(cam, os.path.join(folder, "closeup_stringhand_above.png"), 150, 60, scale=.35,
         target=string_hand)
    select_clip(arm, "Idle", 0)
    D, _ = solve(resolve(pose_idle()))
    head = D["Head"] @ V((0, .05, 1.62))
    shot(cam, os.path.join(folder, "closeup_idle_face.png"), 0, 5, scale=.5, target=head)


def reimport(path, folder):
    clear_scene()
    bpy.ops.import_scene.gltf(filepath=path)
    arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    print("M61B reimport objects", sorted(o.name for o in bpy.data.objects))
    print("M61B reimport actions", sorted(a.name for a in bpy.data.actions))
    print("M61B reimport images", [(i.name, tuple(i.size)) for i in bpy.data.images])
    os.makedirs(folder, exist_ok=True)
    cam = setup_stage()
    flying = bpy.data.objects.get("Arrow")
    if flying:
        flying.hide_render = True
    select_clip(arm, "Draw", DRAW_FRAMES)
    shot(cam, os.path.join(folder, "reimport_full_draw.png"), 40, 25)
    shot(cam, os.path.join(folder, "reimport_full_draw_side.png"), 90, 5)
    select_clip(arm, "Idle", 0)
    shot(cam, os.path.join(folder, "reimport_idle.png"), 40, 25)


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []

    def opt(flag, default=None):
        return argv[argv.index(flag) + 1] if flag in argv else default
    preview = opt("--preview")
    if "--reimport" in argv:
        reimport(os.path.abspath(opt("--reimport")), preview or ".")
        return
    out = os.path.abspath(opt("--out", DEFAULT_OUT))
    arm = build()
    export(out)
    if preview:
        previews(arm, preview)


main()
