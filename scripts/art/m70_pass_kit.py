"""Milestone 70: the Mountain Pass scenery kit as one binary glTF.

Run inside Blender 4.5 from the repo root:

  Blender -b --factory-startup -P scripts/art/m70_pass_kit.py -- [--out FILE]
          [--preview PNG] [--closeups] [--report JSON]

builds every piece and writes assets/art-3d/pass-kit.glb.

  Blender -b --factory-startup -P scripts/art/m70_pass_kit.py -- --check FILE
          --preview PNG [--closeups]

imports an exported file into an empty scene and renders the same preview.

The assembly, decimation, export options, scale rule (RIDGE_HEIGHT) and preview
all come from m60_meadow_kit, imported as a module, and the split stones, slabs
and cairn from m62_switchback_kit; this file adds the alpine pieces (mountain
rock with snow on its ledges in several shapes, far peaks of seven
silhouettes (lopsided, a saddle, a two-summit ridge, a broken horn), scree, the drop's lip, lake-shore
stones, alpine pines, the goat track's waymark) and recolours the cave and the
town for the mountains.

Model axes: +X is east, +Y is north (the glTF export turns it to -Z, which the
game lays toward sim -y). The landscape camera looks from the south, so the
rock's snowy ledges and long slopes face -Y and its summits lean back to +Y.
"""

import math
import random
import sys
from math import cos, sin, tau
from pathlib import Path

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import m60_meadow_kit as kit
import m62_switchback_kit as upland
import meadow

OUT = HERE.parents[1] / "assets/art-3d/pass-kit.glb"

GRANITE = ("#6E747D", "#626872", "#7A8089", "#585E68", "#737982", "#686E78")
SNOW = ("#F4F8FD", "#E8EFF8", "#FAFCFF")
SNOW_SHADE = "#CDD9E8"
SCREE = ("#9A968D", "#A8A499", "#8B8880", "#B3AFA5")
NEEDLES = ("#22372D", "#2A4135", "#1F3229", "#2D463A")

# Mountain houses: grey stone walls and dark slate roofs; HouseA's roof under snow.
STONE_SNOW = {"#C16749": "#E4EAEF", "#DF8456": "#F1F4F7", "#B4543F": "#D3DCE3",
              "#D67650": "#E9EEF2", "#E39461": "#F6F8FA", "#A74737": "#C4CDD5",
              "#F6D8A5": "#A4A39C", "#437776": "#6A3B2E", "#385653": "#4E2A22",
              "#8D5739": "#5C4636"}
STONE_SLATE = {"#C16749": "#4B545C", "#DF8456": "#5D666E", "#B4543F": "#424A52",
               "#D67650": "#555E66", "#E39461": "#6C747B", "#A74737": "#383F46",
               "#F6D8A5": "#B2AEA4", "#437776": "#3F5F80", "#385653": "#2E4762",
               "#8D5739": "#5C4636"}
# The cave: grey granite shoulders, snow where the moss was, a pale granite arch.
GREY_CAVE = {"#56645C": "#6C7178", "#708071": "#868A90", "#7A8375": "#7C8086",
             "#677665": "#767B82", "#708549": "#EDF1F4", "#A5A18A": "#A3A39F",
             "#8D917F": "#8F9093", "#B4AF95": "#B2B1AC"}


# ---------------------------------------------------------------- mountain rock

def massif(rng, centre, rx, ry, height, *, sides=12, back=.35, slant=.14, snow_from=.55,
           ridge=.7, steps=6, skirt=1.2, lean=(0, 0)):
    """A faceted mountain mass: a scree skirt at its foot, then granite faces
    tapering to a summit, in slanted bands of grey (the strata tilt by `slant`
    across X). Above `snow_from` (a share of the height) it is snow, with a
    ragged snow line and a fringe hanging below it; `steps` rings make the
    faces, and the upper ones carry a narrow ledge, snowy where it is widest.
    The rings shift back (+Y) as they rise, so the long slope faces the camera.
    """
    cx, cy = centre
    turn = rng.uniform(0, tau)
    base = [(1 + rng.uniform(-.16, .16), turn + tau * (i + rng.uniform(-.25, .25)) / sides)
            for i in range(sides)]
    # Profile: (share of height, scale, kind); kind is "base", "scree", "face" or "ledge".
    profile = [(0, skirt, "base"), (.05, 1, "scree")]
    cuts = sorted(rng.uniform(.08, .9) for _ in range(steps - 1))
    cuts = [.05 + .83 * (k + 1) / steps * .5 + .5 * c * .92 for k, c in enumerate(cuts)] + [.9]
    for k, t in enumerate(cuts):
        taper = (1 - t * .9) ** 1.25
        profile.append((t, taper * rng.uniform(.92, 1.06), "face"))
        if .3 < t < .85 and k % 2 == 1:
            profile.append((t + .012, taper * .86, "ledge"))
    rings, kinds = [], []
    wx = wy = 0
    for k, (t, s, kind) in enumerate(profile):
        sx, sy = s ** ridge, s
        if k >= 2:
            wx += rng.uniform(-.06, .06) * rx
            wy += rng.uniform(-.04, .04) * ry
        ox = lean[0] * t * rx + wx
        oy = back * t * ry + lean[1] * t * ry + wy
        ring = []
        for r, a in base:
            j = 1 + (rng.uniform(-.14, .14) if k >= 2 else 0)
            if kind == "ledge":
                j *= .84 + .2 * (.5 + .5 * cos(a * 2 + k * 1.7 + rng.uniform(-.8, .8)))
            x = cx + ox + rx * sx * r * j * cos(a)
            y = cy + oy + ry * sy * r * j * sin(a)
            z = height * t
            if k >= 2:
                z += slant * (x - cx) / rx * height * .12 + rng.uniform(-.025, .025) * height
            ring.append((x, y, max(z, 0)))
        rings.append(ring)
        kinds.append(kind)
    granite = list(GRANITE)
    rng.shuffle(granite)
    snowy = lambda t: t >= snow_from
    for k in range(1, len(rings)):
        t, _, kind = profile[k]
        lo, hi = rings[k - 1], rings[k]
        quads = [(i, (i + 1) % sides, sides + (i + 1) % sides, sides + i) for i in range(sides)]
        if kind == "scree":
            groups = {("Pass scree skirt", SCREE[k % len(SCREE)]): quads}
        elif kind == "ledge":
            # Snow lies on the ledge where it is widest; elsewhere it is bare rock.
            wide = lambda q: math.dist(lo[q[0]][:2], hi[q[0]][:2]) > .06 * rx
            groups = {("Pass snow ledge", SNOW[k % 3]): [q for q in quads if wide(q) and t > snow_from * .6],
                      ("Pass rock ledge", "#A3A39D"): [q for q in quads if not (wide(q) and t > snow_from * .6)]}
        elif snowy(profile[k - 1][0]):
            groups = {("Pass summit snow", SNOW[k % 3]): quads}
        else:
            groups = {("Pass granite face", granite[k % len(granite)]): quads}
        for (name, color), faces in groups.items():
            if faces:
                upland.sharpen(meadow.mesh(name, lo + hi, faces, color, smooth=True))
    top = rings[-1]
    apex = (sum(p[0] for p in top) / sides + rng.uniform(-.05, .05) * rx,
            sum(p[1] for p in top) / sides, height * (1 + rng.uniform(.0, .04)))
    upland.sharpen(meadow.mesh("Pass summit snow", top + [apex],
                               [(i, (i + 1) % sides, sides) for i in range(sides)], SNOW[0], smooth=True))
    # The snow line: a ragged fringe hanging from the first snowy ring down the face below it.
    line = next((k for k, (t, _, kind) in enumerate(profile) if k >= 3 and kind == "face" and snowy(profile[k - 1][0])), None)
    if line is not None:
        hi, lo = rings[line - 1], rings[line - 2]
        verts, faces = [], []
        for i in range(sides):
            a, b = hi[i], hi[(i + 1) % sides]
            m_lo = [(lo[i][c] + lo[(i + 1) % sides][c]) / 2 for c in range(3)]
            m_hi = [(a[c] + b[c]) / 2 for c in range(3)]
            f = rng.uniform(.2, .85)
            tip = [m_hi[c] + (m_lo[c] - m_hi[c]) * f for c in range(3)]
            # Pushed a little out of the face so it sits on it, not in it.
            out = [tip[0] - cx, tip[1] - cy]
            n = math.hypot(*out) or 1
            tip[0] += out[0] / n * .015 * rx
            tip[1] += out[1] / n * .015 * ry
            o = len(verts)
            lift = lambda p: (p[0] + (p[0] - cx) / n * .01 * rx, p[1] + (p[1] - cy) / n * .01 * ry, p[2])
            verts += [lift(a), lift(b), tuple(tip)]
            faces.append((o, o + 1, o + 2))
        upland.sharpen(meadow.mesh("Pass snow fringe", verts, faces, SNOW_SHADE, smooth=True))
    return rings


def scree_stones(rng, centre, spread, count, size, colors=SCREE):
    """Loose flat stones in a fan in front (-Y) of `centre`."""
    cx, cy = centre
    for _ in range(count):
        a = rng.uniform(-math.pi * .85, -math.pi * .15)
        d = spread * math.sqrt(rng.uniform(.2, 1))
        r = size * rng.uniform(.55, 1.2)
        upland.stone("Pass scree stone", (cx + cos(a) * d * 1.3, cy + sin(a) * d, r * .25),
                     (r, r * .8, r * .45), rng.choice(colors), rng, sides=5, rings=2, jitter=.18)


def mountain_tall():
    rng = random.Random(7001)
    massif(rng, (0, .1), 1.0, .78, 1.55, sides=13, snow_from=.5, steps=6, lean=(.12, 0))
    massif(rng, (-.82, -.12), .62, .5, .92, sides=11, snow_from=.55, steps=4)
    massif(rng, (.78, -.18), .55, .46, .74, sides=10, snow_from=.6, steps=3)
    scree_stones(rng, (0, -.55), .55, 7, .09)


def mountain_broad():
    rng = random.Random(7002)
    massif(rng, (-.25, .05), .95, .72, 1.25, sides=13, snow_from=.48, steps=5, lean=(-.1, 0), ridge=.55)
    massif(rng, (.62, .12), .78, .62, 1.05, sides=12, snow_from=.5, steps=5, slant=-.16, ridge=.5)
    massif(rng, (.1, -.42), .5, .34, .42, sides=9, snow_from=.9, steps=2)
    scree_stones(rng, (.2, -.7), .45, 6, .08)


def mountain_wall():
    """A long section of skyline: a jagged ridge about twice as long as it is deep."""
    rng = random.Random(7003)
    for k, (x, h, rx) in enumerate(((-1.35, .62, .5), (-.8, .95, .52), (-.2, .74, .48), (.35, 1.0, .5),
                                    (.9, .66, .46), (1.4, .82, .5))):
        massif(rng, (x, .08 * (k % 3) - .06), rx, .5, h, sides=9, snow_from=.5, steps=4,
               slant=(.18, -.14, .08)[k % 3], back=.3, ridge=.8, lean=(rng.uniform(-.25, .25), 0))
    scree_stones(rng, (0, -.45), .9, 8, .08)


def mountain_low():
    """No taller than about half its width: for the gorge's east wall."""
    rng = random.Random(7004)
    massif(rng, (0, 0), .62, .55, .62, sides=11, snow_from=.6, steps=3, back=.2)
    massif(rng, (.42, -.25), .38, .32, .36, sides=9, snow_from=.75, steps=2)
    scree_stones(rng, (-.1, -.5), .35, 5, .07)


def peak(seed, height, shoulders):
    def build():
        rng = random.Random(seed)
        massif(rng, (0, 0), 1.0, .85, height, sides=15, snow_from=.36, steps=7, back=.3,
               ridge=.8, skirt=1.12, lean=(rng.uniform(-.15, .15), 0))
        for x, y, r, h in shoulders:
            massif(rng, (x, y), r, r * .82, h, sides=12, snow_from=.4, steps=5, back=.3,
                   slant=rng.uniform(-.16, .16))
    return build


def peak_lopsided():
    """A far peak leaning hard to one side: a long gentle shoulder east, a steep fall west."""
    rng = random.Random(7044)
    massif(rng, (-.35, 0), .95, .8, 2.05, sides=15, snow_from=.34, steps=7, back=.3, ridge=.85,
           skirt=1.1, lean=(-.32, 0), slant=.3)
    massif(rng, (.75, .05), 1.05, .7, 1.05, sides=13, snow_from=.42, steps=5, back=.3, ridge=.6, slant=-.2,
           lean=(.2, 0))
    massif(rng, (1.55, -.05), .6, .5, .55, sides=10, snow_from=.6, steps=3, back=.25)


def saddle():
    """Two summits with a low snowy saddle slung between them."""
    rng = random.Random(7045)
    massif(rng, (-1.0, 0), .85, .75, 1.75, sides=14, snow_from=.36, steps=6, back=.3, ridge=.8, lean=(-.12, 0))
    massif(rng, (1.05, .05), .8, .7, 1.4, sides=14, snow_from=.38, steps=6, back=.3, ridge=.8, lean=(.15, 0))
    massif(rng, (0, .08), .95, .62, .78, sides=13, snow_from=.42, steps=4, back=.25, ridge=.45, slant=.1)


def twin_ridge():
    """A long ridge running east to west with two summits on it, notched between."""
    rng = random.Random(7046)
    for k, (x, h, rx) in enumerate(((-1.9, .7, .55), (-1.25, 1.35, .6), (-.6, .95, .5), (0, .82, .5),
                                    (.6, 1.12, .52), (1.2, 1.55, .6), (1.85, .8, .55))):
        massif(rng, (x, .06 * (k % 2) - .03), rx, .55, h, sides=11, snow_from=.38, steps=5,
               slant=(.2, -.16, .1)[k % 3], back=.3, ridge=.75, lean=(rng.uniform(-.2, .2), 0))


def horn():
    """A broken horn: a steep tooth of rock with its top snapped off, a second fang beside it."""
    rng = random.Random(7047)
    massif(rng, (0, 0), .62, .55, 2.5, sides=12, snow_from=.42, steps=8, back=.18, ridge=.9, lean=(.1, 0))
    massif(rng, (.48, .1), .4, .36, 1.9, sides=10, snow_from=.48, steps=6, back=.2, lean=(.28, 0))
    massif(rng, (-.7, -.05), .75, .6, .95, sides=12, snow_from=.45, steps=4, back=.3, slant=.2)
    massif(rng, (.95, -.1), .55, .5, .6, sides=10, snow_from=.55, steps=3, back=.3)


def mountain_crag():
    """A near mountain leaning east, its summit off centre, a broken buttress on its west side."""
    rng = random.Random(7005)
    massif(rng, (.15, .1), .95, .75, 1.6, sides=13, snow_from=.5, steps=6, lean=(.35, 0), slant=.28)
    massif(rng, (-.75, -.05), .55, .45, 1.05, sides=10, snow_from=.58, steps=5, lean=(-.1, 0), back=.2)
    massif(rng, (-.3, -.4), .45, .32, .45, sides=9, snow_from=.85, steps=2)
    scree_stones(rng, (-.2, -.6), .5, 6, .085)


def mountain_twin():
    """A near mountain with two summits and a snowy notch between them."""
    rng = random.Random(7006)
    massif(rng, (-.48, .08), .7, .62, 1.38, sides=12, snow_from=.48, steps=5, lean=(-.15, 0))
    massif(rng, (.52, .12), .66, .6, 1.2, sides=12, snow_from=.5, steps=5, lean=(.12, 0), slant=-.2)
    massif(rng, (0, -.2), .62, .4, .55, sides=10, snow_from=.75, steps=3, ridge=.5)
    scree_stones(rng, (0, -.62), .5, 6, .08)


# ---------------------------------------------------------------- low rock

def boulders(snowy):
    """Granite boulders; snowy ones carry a cap on each stone, the others a dusting on the largest."""
    def build():
        rng = random.Random(7011)
        for k, (x, y, rx, ry, rz) in enumerate(((0, 0, .42, .34, .28), (.40, -.18, .24, .2, .17), (-.34, .16, .2, .17, .13))):
            upland.stone("Pass boulder", (x, y, rz * .85), (rx, ry, rz), rng.choice(GRANITE), rng,
                         sides=8, rings=3, jitter=.12)
            cap = .72 if snowy else .4
            if snowy or k == 0:
                upland.stone("Pass boulder snow", (x - .02, y + .03, rz * 1.55), (rx * cap, ry * cap * .97, rz * .32),
                             rng.choice(SNOW), rng, sides=7, rings=2, jitter=.14)
    return build


def scree_fan():
    rng = random.Random(7012)
    for _ in range(16):
        x, y = rng.uniform(-.7, .7), rng.uniform(-.35, .35)
        r = rng.uniform(.07, .17) * (1.2 - abs(x))
        upland.stone("Pass scree stone", (x, y, r * .22), (r, r * .8, r * .4),
                     rng.choice(SCREE + GRANITE[:2]), rng, sides=5, rings=2, jitter=.2)


def lip():
    """The drop's lip: split granite slabs along X, tipped out toward -Y."""
    rng = random.Random(7013)
    x = -1.55
    while x < 1.55:
        w = rng.uniform(.22, .36)
        plan = upland.outline(w, rng.uniform(.16, .22), 6, rng, .18)
        upland.slab("Pass lip slab", (x + w, rng.uniform(-.06, .06), 0), plan, rng.uniform(.14, .26),
                    rng.choice(GRANITE), inset=.18,
                    tilt=(rng.uniform(-.28, -.12), rng.uniform(-.08, .08), rng.uniform(-.3, .3)))
        x += w * 1.75
    for _ in range(8):
        r = rng.uniform(.05, .09)
        upland.stone("Pass scree stone", (rng.uniform(-1.5, 1.5), rng.uniform(.2, .32), r * .3),
                     (r, r * .8, r * .4), rng.choice(SCREE), rng, sides=5, rings=2)


def shore():
    """Lake-shore stones: rounded and flat, in a loose line along X."""
    rng = random.Random(7014)
    for k in range(9):
        r = rng.uniform(.08, .16)
        upland.stone("Pass shore stone", (-.8 + k * .2 + rng.uniform(-.05, .05), rng.uniform(-.08, .08), r * .2),
                     (r, r * .8, r * .32), rng.choice(("#7E8186", "#94958F", "#6A6E72", "#A3A29A")),
                     rng, sides=6, rings=2, jitter=.12)


# ---------------------------------------------------------------- trees

def cone(name, z, height, radius, color, rng, sides=7, x=0, y=0):
    obj = meadow.ringbody(name, (x, y, z), (
        (0, radius * .55, radius * .55, 0, 0),
        (height * .14, radius, radius * .92, 0, 0),
        (height * .55, radius * .48, radius * .45, rng.uniform(-.01, .01), 0),
        (height, radius * .04, radius * .04, 0, 0),
    ), color, sides=sides, wobble=.08)
    obj.rotation_euler.z = rng.uniform(0, tau)
    return upland.sharpen(obj)


def alpine_pine(snowy):
    def build():
        rng = random.Random(7021 + snowy)
        meadow.twig("Pass pine trunk", (0, 0, 0), (0, 0, .5), .05, .03, "#5A4434", 6)
        tiers = 5
        for k in range(tiers):
            z = .14 + k * .17
            h = .42 - k * .035
            r = .26 - k * .042
            cone("Pass pine tier", z, h, r, NEEDLES[k % len(NEEDLES)], rng)
            if snowy or k in (1, 3):
                # Snow lying on the tier's upper slope: a pale cone a shade proud of it.
                cone("Pass pine snow", z + h * .5, h * .5, r * .52, SNOW[k % len(SNOW)], rng, sides=6)
    return build


def dead_pine():
    rng = random.Random(7023)
    grey = "#8A8178"
    meadow.twig("Pass dead trunk", (0, 0, 0), (.03, .02, 1.05), .055, .018, grey, 6)
    for k in range(7):
        z = .32 + k * .1
        a = rng.uniform(0, tau)
        length = .3 - k * .03
        meadow.twig("Pass dead branch", (.004 * k, 0, z),
                    (cos(a) * length, sin(a) * length, z + length * .35), .018, .006, "#7C736B", 5)


def shrub():
    rng = random.Random(7024)
    for x, y, rx, rz, color in ((0, 0, .26, .13, "#3B5042"), (.22, .06, .17, .1, "#465A48"),
                                (-.2, -.05, .16, .09, "#34483B")):
        upland.stone("Pass juniper", (x, y, rz * .6), (rx, rx * .85, rz), color, rng, sides=7, rings=3,
                     jitter=.2)
    upland.dots("Pass heather", [(rng.uniform(-.25, .25), rng.uniform(-.15, .15), rng.uniform(.12, .2))
                                 for _ in range(9)], .03, "#9C82A8")


# ---------------------------------------------------------------- waymarks

def waymark():
    rng = random.Random(7031)
    meadow.twig("Pass waymark post", (0, 0, 0), (.1, -.06, .95), .045, .036, "#6E5A47", 6)
    meadow.twig("Pass waymark arm", (-.14, -.05, .74), (.32, -.11, .8), .025, .022, "#7B6650", 5)
    meadow.box("Pass waymark rag", (.09, -.07, .86), (.06, .03, .12), "#B6463A", 0)
    for k in range(5):
        r = .1 - k * .012
        upland.stone("Pass waymark stone", (rng.uniform(-.1, .1), rng.uniform(-.1, .1), .05 + (k // 3) * .08),
                     (r, r * .85, r * .55), rng.choice(GRANITE), rng, sides=6, rings=2)


def scaled(builder, factor):
    """Mountains are drawn by their height in the game; this keeps the preview sheet's pieces apart."""
    def build():
        root = builder()
        root.scale = (factor,) * 3
        return root
    return build


def recoloured(builder, colors):
    def build():
        kit.remap.update(colors)
        try:
            return builder()
        finally:
            kit.remap.clear()
    return build


# ---------------------------------------------------------------- kit table

ROCK = ("Pass scree skirt", "Pass snow ledge", "Pass rock ledge", "Pass summit snow",
        "Pass granite face", "Pass snow fringe", "Pass scree stone")


def keep(*parts):
    return upland.keep(sum(parts, ()))


PIECES = (
    ("MountainTall", scaled(kit.grouped("Granite mountain", mountain_tall), 0.46), 0, keep(ROCK)),
    ("MountainBroad", scaled(kit.grouped("Granite shoulder", mountain_broad), 0.48), 0, keep(ROCK)),
    ("MountainWall", scaled(kit.grouped("Granite skyline", mountain_wall), 0.36), 0, keep(ROCK)),
    ("MountainLow", scaled(kit.grouped("Low granite", mountain_low), 0.8), 0, keep(ROCK)),
    ("PeakA", scaled(kit.grouped("Far peak", peak(7041, 1.9, ((-1.0, -.1, .62, .95), (.95, .05, .55, .8)))), .42), 0, keep(ROCK)),
    ("PeakB", scaled(kit.grouped("Far peak", peak(7042, 1.6, ((.9, -.15, .7, 1.05),))), .42), 0, keep(ROCK)),
    ("PeakC", scaled(kit.grouped("Far peak", peak(7043, 2.2, ((-.85, .1, .6, 1.1), (.8, -.05, .5, .7)))), .42), 0, keep(ROCK)),
    ("PeakD", scaled(kit.grouped("Far peak", peak_lopsided), .42), 0, keep(ROCK)),
    ("PeakSaddle", scaled(kit.grouped("Far saddle", saddle), .42), 0, keep(ROCK)),
    ("PeakRidge", scaled(kit.grouped("Far ridge", twin_ridge), .4), 0, keep(ROCK)),
    ("PeakHorn", scaled(kit.grouped("Far horn", horn), .42), 0, keep(ROCK)),
    ("MountainCrag", scaled(kit.grouped("Granite crag", mountain_crag), 0.46), 0, keep(ROCK)),
    ("MountainTwin", scaled(kit.grouped("Granite twins", mountain_twin), 0.48), 0, keep(ROCK)),
    ("SnowBoulder", kit.grouped("Snowy boulder", boulders(True)), 0,
     keep(("Pass boulder", "Pass boulder snow"))),
    ("Boulder", kit.grouped("Granite boulder", boulders(False)), 0,
     keep(("Pass boulder", "Pass boulder snow"))),
    ("Scree", kit.grouped("Scree fan", scree_fan), 0, keep(("Pass scree stone",))),
    ("Lip", scaled(kit.grouped("Drop lip", lip), 0.45), 0, keep(("Pass lip slab", "Pass scree stone"))),
    ("Shore", scaled(kit.grouped("Shore stones", shore), 0.7), 0, keep(("Pass shore stone",))),
    ("AlpinePine", kit.grouped("Alpine pine", alpine_pine(False)), 0,
     keep(("Pass pine trunk", "Pass pine tier", "Pass pine snow"))),
    ("SnowPine", kit.grouped("Snowy pine", alpine_pine(True)), 0,
     keep(("Pass pine trunk", "Pass pine tier", "Pass pine snow"))),
    ("DeadPine", kit.grouped("Dead pine", dead_pine), 0, keep(("Pass dead",))),
    ("Shrub", kit.grouped("Juniper", shrub), 0, keep(("Pass juniper", "Pass heather"))),
    ("Cairn", kit.grouped("Cairn", upland.cairn), 0, keep(upland.CAIRN_PARTS)),
    ("Waymark", kit.grouped("Waymark", waymark), 0, keep(("Pass waymark",))),
    ("Cave", recoloured(kit.cave, GREY_CAVE), 0, {"Shale": .8, "Tunnel": .5, "Moss": .4}),
    # The builders put the door on -Y; a quarter turn puts it on -X.
    ("Cottage", kit.scenery("cottage"), -math.pi/2, {}),
    ("HouseA", kit.house(.90, STONE_SNOW), -math.pi/2, {}),
    ("HouseB", kit.house(.76, STONE_SLATE), -math.pi/2, {}),
    ("Fence", None, 0, {"Oak gatepost": .6, "Split rail": .6, "Pale": .35}),
)
BOX_CENTRED = ("MountainTall", "MountainBroad", "MountainWall", "MountainLow", "PeakA", "PeakB", "PeakC",
               "PeakD", "PeakSaddle", "PeakRidge", "PeakHorn", "MountainCrag", "MountainTwin",
               "SnowBoulder", "Boulder", "Scree", "Lip", "Shore", "Shrub", "Cairn", "Waymark", "Cave", "Fence")


def main():
    kit.PIECES = PIECES
    kit.BOX_CENTRED = BOX_CENTRED
    kit.DEFAULT_OUT = OUT
    # Thirty pieces: rows a little closer, so the preview sheet's one frame holds them all.
    kit.COLUMNS = 6
    kit.SPACING = (4.0, 3.1)
    kit.main()


if __name__ == "__main__":
    main()
