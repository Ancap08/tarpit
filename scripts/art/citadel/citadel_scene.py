"""Round five of the citadel stills: B1 (round four, approved) brought into
exact agreement with the merged grey board, and rendered through the game's
real cameras with a mid-game set-up.

The board's heights, road, gate, yard, cells and structure sizes come from
relief31.py, a port of src/game/look3d/citadel/relief.ts and
src/sim/citadel.ts as merged on origin/main. The cameras and the part of the
page the 3D picture covers come from capture/frames.json, measured in the
running game by grey_capture.spec.ts. The towers and enemies are the game's
own models (assets/art-3d), at the game's sizes, where the capture put them.

Run from the repo root (OUT is a scratch folder):

  B=/Applications/Blender.app/Contents/MacOS/Blender
  $B -b --factory-startup -P docs/review/citadel-stills/round-5/citadel_r5.py -- OUT [--only upright|sideways|none]
      [--look a|b] [--scale 2] [--no-figures] [--wide]

Builds on round one's kit (../stills_kit.py) and round four's plan
(../round-4/citadel_plan.py), both unchanged.
"""

import json
import math
import random
import sys
from collections import Counter
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Vector

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import stills_kit as K  # noqa: E402
from stills_kit import B, CELL  # noqa: E402
import citadel_plan as P  # noqa: E402
import relief31 as R  # noqa: E402

R2 = math.sqrt(0.5)
U = (R2, -R2)   # along a south-east-facing wall, toward the north-east (sim)
F = (R2, R2)    # facing south-east, toward the enemy (sim)
SE = -math.pi / 4
T1, T2 = 24, 48                 # terrace heights, px
PLATEAU = 48                    # the castle's ground, px
RAVINE = (612, 800)             # the ravine lies between these values of x + y
WALL_S = 588                    # the castle wall runs along x + y = WALL_S
DEEP = -3.6                     # ravine floor, cells
SHELF = -1.25                   # the waterfall's basin, cells
PAVING = "#706C64"
BRIDGE = "#A29C91"
GORGE = ("#5C626B", "#525861", "#666C75", "#4A5059", "#60666F", "#575D66")  # the ravine's walls, a shade darker than the Pass granite
SNOW = "#EEF3F8"
RED = "#A63A30"
FIRE = ("#FF6A1C", "#FFB040")
WATER_TOP, WATER_MID, WATER_WHITE = "#7A9CAB", "#A9C4CF", "#E8EFF2"

# The merged road (src/sim/citadel.ts), each point at the merged ground's height (relief.ts heightAt).
PATH = [(x, y, R.height_at(x, y)) for (x, y) in R.PATH]
ROAD_IN = [(1160, 424, 0)] + PATH          # with the camp's end carried off the board
GATE = R.GATE
HEAD = R.HEAD                               # the bridgehead on the top terrace
BASTION_H = (R.BASTION_TOP - PLATEAU) / CELL   # 2.2 cells over the plateau: 118 px
BASTION_R = R.BASTION_R / CELL                 # 0.8 cells
HIGH = {c: h for c, h, hi, _ in R.CELLS if hi}
GROUND = {c: h for c, h, hi, _ in R.CELLS if not hi}
WALL_FOOT = ((13, 5), (16, 2))
GATE_S = R.GATE_S                           # the gatehouse's scale on tier one
GATE_BACK = R.GATE_BACK                     # px the gatehouse stands back from the gate point
FOOT_F = R.FOOT_F                           # px from the gate point to the gatehouse's front, along F
OPTS = {"crest": "within", "roofs": False, "look": "a"}   # set from the command line
FALL = (330, 282)                           # the waterfall's lip, on the plateau edge
CRAG = (838, 28)                            # B2's snowy crag, behind the top leg
FIRST = (200, -70)                          # centre of tier two's front edge
LIGHTS = []                                 # warm brazier lights: (Blender point, power)
GATE_GLOW = []                              # warm patches on gate faces: (centre, outward normal, size)
KIT = {}                                    # the shared pieces: name -> template object (hidden)
USES = Counter()                            # (tier, piece) -> copies placed
TIER = [1]                                  # the tier Pass kit pieces are being placed on (0: backdrop)
SPRAY = []                                  # the spray's see-through material, made per build
MIST = []


def yaw(dx, dy):
    """The game's yawTo: turn a model to face the sim direction (dx, dy)."""
    return math.atan2(-dx, -dy)


def frame(c, u, f):
    return (c[0] + u * U[0] + f * F[0], c[1] + u * U[1] + f * F[1])


def seg_dist(p, a, b):
    dx, dy = b[0] - a[0], b[1] - a[1]
    t = max(0, min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy)))
    return math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy)


def road_dist(p, path=PATH):
    return min(seg_dist(p, a[:2], b[:2]) for a, b in zip(path, path[1:]))


def path_len(path):
    return sum(math.dist(a[:2], b[:2]) for a, b in zip(path, path[1:]))


def point_at(path, dist):
    for a, b in zip(path, path[1:]):
        L = math.dist(a[:2], b[:2])
        if dist <= L:
            f = dist / L
            return tuple(a[i] + (b[i] - a[i]) * f for i in range(3)), (b[0] - a[0], b[1] - a[1])
        dist -= L
    return path[-1], (path[-1][0] - path[-2][0], path[-1][1] - path[-2][1])


def gate_dist():
    return R.GATE_DIST


def centre(c):
    return ((c[0] + .5) * CELL, (c[1] + .5) * CELL)


def height(x, y):
    """Ground height in px at a sim point (the merged relief's level ground); None inside the ravine."""
    if RAVINE[0] <= x + y <= RAVINE[1]:
        return None
    return R.ground_at(x, y)


def rock_open(geo, poly2, z0, z1, rng, seen, top, rings=3, jitter=0.3, colours=K.GRANITE, skirt=0.0):
    """K.Geo.rock, cheaper: edges for which seen(a, b) is false (sim points) get
    one plain face from foot to top and are not subdivided. Used for the backs
    and far ends of tier one's blocks, which no camera shows."""
    pts, vis = [], []
    for i, a in enumerate(poly2):
        b = poly2[(i + 1) % len(poly2)]
        v = seen(a, b)
        A, Bv = B(*a), B(*b)
        k = max(1, int((A - Bv).length / 1.4)) if v else 1
        for t in range(k):
            pts.append((A.x + (Bv.x - A.x) * t / k, A.y + (Bv.y - A.y) * t / k))
            vis.append(v)
    n = len(pts)
    area = sum(pts[i][0] * pts[(i + 1) % n][1] - pts[(i + 1) % n][0] * pts[i][1] for i in range(n))
    sign = 1 if area > 0 else -1
    normals = []
    for i in range(n):
        a, b, c = pts[i - 1], pts[i], pts[(i + 1) % n]
        e1 = Vector((b[0] - a[0], b[1] - a[1])).normalized()
        e2 = Vector((c[0] - b[0], c[1] - b[1])).normalized()
        nn = Vector((e1.y + e2.y, -(e1.x + e2.x))) * sign
        normals.append(nn.normalized() if nn.length > 1e-6 else Vector((0, 0)))
    levels = []
    for r in range(rings + 1):
        f = r / rings
        z = z0 + (z1 - z0) * f
        ring = []
        for (x, y), nv, v in zip(pts, normals, vis):
            j = (0.15 * jitter if r in (0, rings) or not v else jitter)
            out = skirt * (1 - f) ** 1.6
            ring.append((x + nv.x * out + rng.uniform(-j, j), y + nv.y * out + rng.uniform(-j, j),
                         z + (rng.uniform(-j, j) * 0.6 if 0 < r < rings and v else 0)))
        levels.append(ring)
    for i in range(n):
        j = (i + 1) % n
        if not vis[i]:
            geo.face([levels[0][i], levels[0][j], levels[-1][j], levels[-1][i]], colours[0])
            continue
        for r in range(rings):
            lo, hi = levels[r], levels[r + 1]
            geo.face([lo[i], lo[j], hi[j]], rng.choice(colours[:4] if r == 0 else colours))
            geo.face([lo[i], hi[j], hi[i]], rng.choice(colours))
    geo.face(levels[-1], top)


def poly(*pts):
    return [tuple(B(*p))[:2] for p in pts]


def band(s0, s1, far=2600):
    return poly((s0 + far, -far), (s1 + far, -far), (s1 - far, far), (s0 - far, far))


# ---------------------------------------------------------------- materials


def glass(name, hexstr, alpha, emit=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = K.srgb(hexstr)
    bsdf.inputs["Alpha"].default_value = alpha
    bsdf.inputs["Roughness"].default_value = 1.0
    if emit:
        bsdf.inputs["Emission Color"].default_value = K.srgb(hexstr)
        bsdf.inputs["Emission Strength"].default_value = emit
    m.surface_render_method = "BLENDED"
    m.use_transparent_shadow = True
    return m


def snow_turf():
    """The upper tiers' ground: turf going pale and snowy as it climbs."""
    m = bpy.data.materials.new("snowturf")
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = 0.95
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 0.5
    noise.inputs["Detail"].default_value = 4
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    els = ramp.color_ramp.elements
    els[0].position, els[0].color = 0.42, K.srgb("#6A7266")
    els[1].position, els[1].color = 0.55, K.srgb("#E4EAEE")
    nt.links.new(noise.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    return m


# ---------------------------------------------------------------- the painted ground

TEX = dict(x0=-700.0, y0=-700.0, w=2400.0, h=1700.0, res=1.5)


def hexrgb(h):
    h = h.lstrip("#")
    return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)], np.float32)


def paint_ground():
    """The board's ground picture, as the shipped boards paint theirs
    (src/game/look3d/ground.ts): turf with patches, the road as trodden verge,
    bank, earth and crown with broken edges, stone patches, flowers, and
    snow drifts lying thicker as the ground climbs. Projected from above onto
    every turf top."""
    R = TEX["res"]
    W, H = int(TEX["w"] * R), int(TEX["h"] * R)
    xs = (TEX["x0"] + (np.arange(W, dtype=np.float32) + .5) / R)
    ys = (TEX["y0"] + (np.arange(H, dtype=np.float32) + .5) / R)
    X, Y = np.meshgrid(xs, ys)
    rs = np.random.RandomState(3170)

    def noise(scale, octaves=3):
        out = np.zeros((H, W), np.float32)
        amp, tot = 1.0, 0.0
        for o in range(octaves):
            s = scale / 2 ** o
            gw, gh = int(TEX["w"] / s) + 3, int(TEX["h"] / s) + 3
            g = rs.rand(gh, gw).astype(np.float32)
            fx, fy = (X - TEX["x0"]) / s, (Y - TEX["y0"]) / s
            ix, iy = fx.astype(np.int32), fy.astype(np.int32)
            tx, ty = fx - ix, fy - iy
            tx, ty = tx * tx * (3 - 2 * tx), ty * ty * (3 - 2 * ty)
            a, b, c, d = g[iy, ix], g[iy, ix + 1], g[iy + 1, ix], g[iy + 1, ix + 1]
            out += amp * ((a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty)
            tot += amp
            amp *= 0.5
        return out / tot

    def smooth(e0, e1, v):
        t = np.clip((v - e0) / (e1 - e0), 0, 1)
        return t * t * (3 - 2 * t)

    def lay(mask, colour, alpha=1.0):
        m = (mask * alpha)[..., None]
        A[:] = A * (1 - m) + hexrgb(colour) * m if isinstance(colour, str) else A * (1 - m) + colour * m

    A = np.empty((H, W, 3), np.float32)
    A[:] = hexrgb("#636D5E")
    n1, n2, n3 = noise(110), noise(46), noise(18, 2)
    lay(smooth(0.40, 0.30, n1), "#596356", 0.8)
    lay(smooth(0.60, 0.70, n1), "#77796E", 0.7)
    lay(smooth(0.62, 0.72, n2), "#6E7568", 0.8)
    lay(smooth(0.34, 0.26, n2), "#525C50", 0.7)
    lay(smooth(0.66, 0.74, n3), "#80847A", 0.5)

    S = X + Y
    plateau = S < RAVINE[0]
    t2 = ((X >= 548) & (Y < 262)) | ((X >= 548) & (X <= 900) & (Y < 290))
    t2 &= ~plateau
    north = smooth(-200, -520, Y)
    # the road: distance to its centre line
    D = np.full((H, W), 1e9, np.float32)
    for a, b in zip(ROAD_IN, ROAD_IN[1:]):
        ax, ay, bx, by = a[0], a[1], b[0], b[1]
        dx, dy = bx - ax, by - ay
        t = np.clip(((X - ax) * dx + (Y - ay) * dy) / (dx * dx + dy * dy), 0, 1)
        D = np.minimum(D, np.hypot(X - ax - t * dx, Y - ay - t * dy))
    # no road painted over the ravine or past the gate (the bridge and the yard carry their own)
    beyond = S < RAVINE[1] + 4
    D = np.where(beyond, 1e9, D)
    cells = [centre(c) for c in list(GROUND) + list(HIGH)]
    C = np.full((H, W), 1e9, np.float32)
    for cx, cy in cells:
        C = np.minimum(C, np.maximum(np.abs(X - cx), np.abs(Y - cy)))
    # snow: little on the low ground, more on the terraces, most on the plateau and north
    frac = 0.05 + 0.1 * t2 + 0.14 * plateau + 0.3 * north
    sn = noise(34) * 0.7 + noise(10, 2) * 0.3
    drift = smooth(1 - frac, 1 - frac + 0.05, sn) * smooth(30, 44, D) * smooth(20, 30, C)
    lay(np.clip(drift * 1.6, 0, 1), "#B7C0BE", 0.55)   # the drift's thin grey-blue edge
    lay(smooth(1 - frac + 0.03, 1 - frac + 0.07, sn) * smooth(30, 44, D) * smooth(20, 30, C), "#E8EEF2")
    # snow lying along the cliff tops: the ravine's two lips and the terraces' front edges, broken up
    en = noise(12, 2)
    rim = np.zeros((H, W), np.float32)
    rim = np.maximum(rim, plateau * smooth(14, 5, (RAVINE[0] - S) * 0.7071))
    rim = np.maximum(rim, (S > RAVINE[1]) * smooth(14, 5, (S - RAVINE[1]) * 0.7071) * (Y < 900))
    rim = np.maximum(rim, t2 * smooth(12, 4, 262 - Y) * (X > 904))
    rim = np.maximum(rim, t2 * smooth(12, 4, 290 - Y) * (X < 852))
    rim = np.maximum(rim, ((X >= 540) & (Y >= 262) & (Y < 386)) * smooth(12, 4, 386 - Y) * (X > 584))
    rim *= smooth(0.38, 0.5, en) * smooth(26, 34, D)
    lay(rim, "#E6ECF0", 0.95)
    # the road's paint, its edges broken up
    e = noise(9, 2) - 0.5
    lay(smooth(27 + 4 * e, 22 + 4 * e, D), np.array([80 / 255, 84 / 255, 76 / 255], np.float32), 0.5)
    lay(smooth(20.5 + 2.5 * e, 19 + 2.5 * e, D), "#8C897E")
    lay(smooth(18 + 2 * e, 16.5 + 2 * e, D), "#C8C2B2")
    lay(smooth(11 + 2 * e, 9 + 2 * e, D), np.array([230 / 255, 226 / 255, 210 / 255], np.float32), 0.6)
    ruts = smooth(1.4, 0.4, np.abs(D - 7.5)) * smooth(0.45, 0.6, noise(12, 2))
    lay(ruts, np.array([110 / 255, 106 / 255, 96 / 255], np.float32), 0.45)
    grown = smooth(0.70, 0.78, noise(6, 1)) * smooth(15, 18, D) * smooth(22, 19, D)
    lay(grown, "#636C5A", 0.8)

    def dot(cx, cy, rx, ry, turn, colour, alpha=1.0):
        px, py = (cx - TEX["x0"]) * R, (cy - TEX["y0"]) * R
        r = int(max(rx, ry) * R) + 2
        x0, x1, y0, y1 = int(px) - r, int(px) + r + 1, int(py) - r, int(py) + r + 1
        if x0 < 0 or y0 < 0 or x1 >= W or y1 >= H:
            return
        gx, gy = np.meshgrid(np.arange(x0, x1) - px, np.arange(y0, y1) - py)
        ct, st = math.cos(turn), math.sin(turn)
        u, v = (gx * ct + gy * st) / (rx * R), (-gx * st + gy * ct) / (ry * R)
        m = smooth(1.0, 0.75, np.hypot(u, v))[..., None] * alpha
        A[y0:y1, x0:x1] = A[y0:y1, x0:x1] * (1 - m) + hexrgb(colour) * m

    rng = random.Random(63)
    stones = ("#A6A6A0", "#94958F", "#B8B7AE", "#878883")
    # stone patches, thicker at the foot of each terrace face and along the road's verges
    feet = [((600, 386), (1100, 386)), ((548, 262), (1100, 262)), ((900, 290), (548, 290)), ((420, 340), (500, 340))]
    for i in range(110):
        if i < 60:
            (ax, ay), (bx, by) = rng.choice(feet)
            f = rng.random()
            cx, cy = ax + (bx - ax) * f, ay + (by - ay) * f + rng.uniform(4, 22)
        else:
            cx, cy = rng.uniform(-300, 1400), rng.uniform(-300, 800)
        if height(cx, cy) is None or road_dist((cx, cy), ROAD_IN) < 24:
            continue
        if min(max(abs(cx - a), abs(cy - b)) for a, b in cells) < 22:
            continue
        for k in range(rng.randint(3, 8)):
            sx, sy = cx + rng.gauss(0, 9), cy + rng.gauss(0, 6)
            rx, ry, turn = 1.5 + rng.random() * 3.5, 1 + rng.random() * 2, rng.uniform(-.4, .4)
            dot(sx + 0.8, sy + 1.2, rx * 1.1, ry * 1.1, turn, "#2A2E2C", 0.45)
            dot(sx, sy, rx, ry, turn, rng.choice(stones))
    # flowers in the low turf
    for i in range(450):
        cx, cy = rng.uniform(-300, 1300), rng.uniform(250, 800)
        if height(cx, cy) != 0 or road_dist((cx, cy), ROAD_IN) < 26:
            continue
        dot(cx, cy, 0.9, 0.9, 0, rng.choice(("#F0F0EA", "#D8D6E6", "#E6DC8A", "#C8CCD8")), 0.9)
    # fade to the plain turf at the picture's edge, so the far ground does not streak
    edge = (smooth(0, 120, X - TEX["x0"]) * smooth(0, 120, TEX["x0"] + TEX["w"] - X) *
            smooth(0, 120, Y - TEX["y0"]) * smooth(0, 120, TEX["y0"] + TEX["h"] - Y))[..., None]
    A[:] = A * edge + hexrgb("#636D5E") * (1 - edge)
    img = bpy.data.images.new("ground", W, H, alpha=False)
    rgba = np.concatenate([np.clip(A, 0, 1), np.ones((H, W, 1), np.float32)], axis=2)
    img.pixels.foreach_set(rgba.ravel())
    return img


def ground_material(img):
    m = bpy.data.materials.new("groundpaint")
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = 0.95
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(geo.outputs["Position"], sep.inputs[0])
    mu = nt.nodes.new("ShaderNodeMath")
    mu.operation = "MULTIPLY_ADD"
    mu.inputs[1].default_value = CELL / TEX["w"]
    mu.inputs[2].default_value = -TEX["x0"] / TEX["w"]
    mv = nt.nodes.new("ShaderNodeMath")
    mv.operation = "MULTIPLY_ADD"
    mv.inputs[1].default_value = -CELL / TEX["h"]
    mv.inputs[2].default_value = -TEX["y0"] / TEX["h"]
    nt.links.new(sep.outputs["X"], mu.inputs[0])
    nt.links.new(sep.outputs["Y"], mv.inputs[0])
    comb = nt.nodes.new("ShaderNodeCombineXYZ")
    nt.links.new(mu.outputs[0], comb.inputs["X"])
    nt.links.new(mv.outputs[0], comb.inputs["Y"])
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = img
    tex.extension = "EXTEND"
    tex.interpolation = "Linear"
    nt.links.new(comb.outputs[0], tex.inputs["Vector"])
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    return m


def tufts(geo, n, rng):
    """Grass tufts (src/game/look3d/tufts.ts): five blades, lower than a platform, off the road."""
    feet = ("#4F5A4A", "#465042", "#636C5A")
    tips = ("#8A8F80", "#7D8574", "#9AA08C")
    cells = [centre(c) for c in list(GROUND) + list(HIGH)]
    made = 0
    for i in range(n * 6):
        if made >= n:
            break
        x, y = rng.uniform(-260, 1300), rng.uniform(-260, 760)
        h = height(x, y)
        if h is None or road_dist((x, y), ROAD_IN) < 26 or min(math.dist((x, y), c) for c in cells) < 20:
            continue
        if x + y < WALL_S + 6 and x + y > WALL_S - 30:
            continue
        sc = rng.uniform(0.7, 1.3)
        col = rng.randrange(3)
        for ang, lean, tall in ((0, 2.2, 1), (1.3, 3.4, .7), (2.5, 2.8, .85), (3.8, 3.6, .65), (5.0, 2.6, .9)):
            a = ang + rng.uniform(-.3, .3)
            ca, sa = math.cos(a), math.sin(a)
            p0 = B(x - sa * 1.5 * sc, y + ca * 1.5 * sc, h)
            p1 = B(x + sa * 1.5 * sc, y - ca * 1.5 * sc, h)
            p2 = B(x + ca * lean * sc, y + sa * lean * sc, h + 7 * tall * sc)
            geo.face([tuple(p0), tuple(p1), tuple(p2)], feet[col] if tall < .8 else tips[col])
        made += 1


# ---------------------------------------------------------------- small solids


def blob(geo, c, r, colour, squash=0.7, seg=7, rings=4, turn=0.0):
    """A faceted lump (foam, snow, mist), its foot at c.z."""
    pts = []
    for i in range(1, rings):
        th = math.pi * i / rings
        pts.append([(c[0] + r * math.sin(th) * math.cos(turn + math.tau * j / seg),
                     c[1] + r * math.sin(th) * math.sin(turn + math.tau * j / seg),
                     c[2] + r * squash * (1 + math.cos(math.pi - th))) for j in range(seg)])
    top, bot = (c[0], c[1], c[2] + 2 * r * squash), (c[0], c[1], c[2])
    for j in range(seg):
        k = (j + 1) % seg
        geo.face([bot, pts[0][k], pts[0][j]], colour)
        geo.face([pts[-1][j], pts[-1][k], top], colour)
        for i in range(rings - 2):
            geo.face([pts[i][j], pts[i][k], pts[i + 1][k], pts[i + 1][j]], colour)


def quad_on(geo, o, side, up, out, u0, u1, v0, v1, colour, off=0.01):
    """A flat quad on a face: origin o (3D), along side and up, pushed out by off."""
    def p(u, v):
        return tuple(o + side * u + up * v + out * off)
    geo.face([p(u0, v0), p(u1, v0), p(u1, v1), p(u0, v1)], colour)


def brazier(geo, c, z, light=True, post=0.0, power=40.0):
    """An iron bowl of fire on a stone post; a warm light over it."""
    if post:
        geo.box((c[0], c[1], z), (0.34, 0.34, post), 0.3, K.MASONRY[2], top=K.CAP)
        z += post
    geo.prism(c, 0.07, 0.22, 6, K.IRON, z0=z)
    geo.prism(c, 0.15, 0.18, 8, K.IRON, z0=z + 0.2, r_top=0.32)
    # round five: unlit (fire and glow are a later step): a bowl of dark coals
    geo.disc((c[0], c[1], z + 0.37), 0.29, "#2B2522", sides=8)
    if light:
        LIGHTS.append((Vector((c[0], c[1], z + 0.75)), power))


def wedge(geo, a, b, n, out, z0, h_back, h_front, colour, top=None):
    """A sloped solid against a face: from the line a-b (2D) out along n, tall h_back
    at the face and h_front at its outer edge."""
    a3, b3 = Vector((a.x, a.y)), Vector((b.x, b.y))
    a4, b4 = a3 + n * out, b3 + n * out
    lo = [(*a3, z0), (*b3, z0), (*b4, z0), (*a4, z0)]
    hi = [(*a3, z0 + h_back), (*b3, z0 + h_back), (*b4, z0 + h_front), (*a4, z0 + h_front)]
    geo.face([lo[2], lo[3], hi[3], hi[2]], colour)   # front
    geo.face([lo[0], lo[3], hi[3], hi[0]], colour)   # ends
    geo.face([lo[1], lo[2], hi[2], hi[1]], colour)
    geo.face(hi, top or colour)


# ---------------------------------------------------------------- the castle


def banner(geo, top, side, n, w, length, colour=K.BLUE, emblem=K.GOLD):
    """A long hanging banner with a swallow tail, hung on a face whose outward normal is n."""
    o = Vector((top.x, top.y, top.z)) + Vector((n.x, n.y, 0)) * 0.03
    s3 = Vector((side.x, side.y, 0))
    z = Vector((0, 0, 1))
    pts = [o - s3 * w / 2, o + s3 * w / 2, o + s3 * w / 2 - z * length, o - z * (length - 0.28),
           o - s3 * w / 2 - z * length]
    geo.face([tuple(p) for p in pts], colour)
    geo.face([tuple(o - s3 * w * 0.5 - z * 0.08 + Vector((n.x, n.y, 0)) * 0.005),
              tuple(o + s3 * w * 0.5 - z * 0.08 + Vector((n.x, n.y, 0)) * 0.005),
              tuple(o + s3 * w * 0.5 - z * 0.16 + Vector((n.x, n.y, 0)) * 0.005),
              tuple(o - s3 * w * 0.5 - z * 0.16 + Vector((n.x, n.y, 0)) * 0.005)], emblem)
    e = o - z * length * 0.42 + Vector((n.x, n.y, 0)) * 0.006
    r = w * 0.26
    geo.face([tuple(e + z * r), tuple(e + s3 * r), tuple(e - z * r), tuple(e - s3 * r)], emblem)


def wall3(geo, a, b, z0, h, inside, rng, thick=0.8, slits=True, banners=True, braziers=0, buttress=True,
          light=True, foot=True):
    """A curtain wall from a to b (Blender 2D) on a battered plinth, with
    buttresses, arrow slits, a shadow course under the walk, crenellation,
    banners and braziers on the side away from `inside`."""
    d = (b - a)
    L = d.length
    if L < 0.3:
        return
    dn = d.normalized()
    n = Vector((dn.y, -dn.x))
    mid = (a + b) / 2
    if n.dot(mid - inside) < 0:
        n = -n
    rot = math.atan2(d.y, d.x)
    col = rng.choice(K.MASONRY)
    geo.box((mid.x, mid.y, z0), (L + thick * 0.6, thick, h), rot, col, top=K.CAP)
    face = lambda u: a + dn * u + n * (thick / 2)
    # the battered foot (not on the short walls behind the wall-foot platforms: it would cover their cells)
    if foot:
        wedge(geo, a - dn * thick * 0.3 + n * thick / 2, b + dn * thick * 0.3 + n * thick / 2, n, 0.28, z0 - 0.1,
              0.75, 0.1, K.MASONRY_DARK)
    # a shadow course just under the crenellation
    geo.box(((face(L / 2) + n * 0.05).x, (face(L / 2) + n * 0.05).y, z0 + h - 0.32), (L + thick * 0.6, 0.12, 0.12),
            rot, K.MASONRY_DARK)
    geo.merlons([(a + n * (thick / 2 - 0.1)).to_tuple(), (b + n * (thick / 2 - 0.1)).to_tuple()], z0 + h,
                every=0.55, size=(0.32, 0.22, 0.3), colour=col)
    up = Vector((0, 0, 1))
    side3, n3 = Vector((dn.x, dn.y, 0)), Vector((n.x, n.y, 0))
    ub = 2.4
    nb = int(L / ub)
    if buttress and nb >= 1:
        for k in range(nb):
            u = (k + 1) * L / (nb + 1)
            c = face(u)
            wedge(geo, c - dn * 0.22, c + dn * 0.22, n, 0.36, z0, h * 0.72, h * 0.45, col, top=K.CAP)
    if slits:
        ns = max(1, int(L / 1.2))
        for k in range(ns):
            u = (k + 0.5) * L / ns
            if buttress and nb and min(abs(u - (j + 1) * L / (nb + 1)) for j in range(nb)) < 0.4:
                continue
            o = Vector((*face(u), z0))
            quad_on(geo, o, side3, up, n3, -0.045, 0.045, h * 0.42, h * 0.42 + 0.5, K.VOID)
            quad_on(geo, o, side3, up, n3, -0.13, 0.13, h * 0.42 + 0.2, h * 0.42 + 0.27, K.VOID)
    if banners and L > 2.6:
        nbn = max(1, int(L / 3.6))
        for k in range(nbn):
            u = (k + 0.5) * L / nbn + 0.6
            if u > L - 0.4 or (buttress and nb and min(abs(u - (j + 1) * L / (nb + 1)) for j in range(nb)) < 0.6):
                continue
            o = Vector((*face(u), z0 + h - 0.36))
            banner(geo, o, dn, n, 0.5, 1.35)
    for k in range(braziers):
        u = (k + 0.5) * L / braziers
        p = a + dn * u + n * (thick / 2 - 0.36)
        brazier(geo, (p.x, p.y), z0 + h, light=light, power=25)


def drum3(geo, c, r, h, z0, rng, roof=True, flag=None, slits_toward=None, snow=True):
    col = rng.choice(K.MASONRY)
    geo.prism((c[0], c[1]), r, h, 12, col, top=K.CAP, z0=z0)
    geo.prism((c[0], c[1]), r * 1.12, 0.6, 12, K.MASONRY_DARK, z0=z0 - 0.1, r_top=r * 1.0, top=False)
    geo.prism((c[0], c[1]), r * 1.05, 0.1, 12, K.MASONRY_DARK, z0=z0 + h * 0.62, top=False)
    if slits_toward is not None:
        f = Vector(slits_toward).normalized()
        for ang in (-0.55, 0.0, 0.55):
            ca, sa = math.cos(ang), math.sin(ang)
            dirv = Vector((f.x * ca - f.y * sa, f.x * sa + f.y * ca))
            side = Vector((-dirv.y, dirv.x, 0))
            for zz in (h * 0.35, h * 0.75):
                o = Vector((c[0] + dirv.x * r, c[1] + dirv.y * r, z0))
                quad_on(geo, o, side, Vector((0, 0, 1)), Vector((dirv.x, dirv.y, 0)), -0.045, 0.045, zz, zz + 0.42,
                        K.VOID, off=0.02)
    if roof:
        geo.prism((c[0], c[1]), r * 1.14, 0.22, 12, K.MASONRY_DARK, z0=z0 + h - 0.05, top=False)
        geo.cone((c[0], c[1]), r * 1.2, r * 2.3, 12, K.SLATE, z0=z0 + h + 0.15)
        if snow:
            geo.prism((c[0], c[1]), r * 1.21, r * 0.5, 12, SNOW, z0=z0 + h + 0.15, r_top=r * 0.95, top=False)
        if flag:
            geo.flag(c, z0 + h + r * 2.3, 0.9, flag)
    else:
        ring = [(c[0] + (r - 0.07) * math.cos(math.tau * i / 12), c[1] + (r - 0.07) * math.sin(math.tau * i / 12))
                for i in range(12)]
        geo.merlons(ring, z0 + h, every=0.35, colour=col, closed=True)


def bastion3(geo, c, r, h, z0, rng, toward):
    col = rng.choice(K.MASONRY)
    # a low battered plinth (round four's flared 3 px wider and 22 px up, and hid two samples of platform (13,5))
    geo.prism((c[0], c[1]), r * 1.04, 0.45, 14, K.MASONRY_DARK, z0=z0 - 0.15, r_top=r, top=False)
    geo.prism((c[0], c[1]), r, h, 14, col, top="#8E8A80", z0=z0, r_top=r * 0.96)
    geo.prism((c[0], c[1]), r * 1.0, 0.1, 14, K.MASONRY_DARK, z0=z0 + h - 0.3, top=False, r_top=r * 1.02)
    # round five: no merlons. A parapet on the rim hid a 4 px strip of the top behind it from both cameras and
    # crossed the tower's stand (a cell wide, 8 px off the bastion's centre). A flat top with a projecting
    # coping, a gun platform, as the grey board's bastion is flat.
    geo.prism((c[0], c[1]), r * 0.96 * 1.04, 0.14, 14, K.CAP, z0=z0 + h - 0.14, r_top=r * 0.96 * 1.04, top=False)
    f = Vector(toward).normalized()
    for ang in (-0.7, 0.0, 0.7):
        ca, sa = math.cos(ang), math.sin(ang)
        dv = Vector((f.x * ca - f.y * sa, f.x * sa + f.y * ca))
        o = Vector((c[0] + dv.x * r, c[1] + dv.y * r, z0))
        quad_on(geo, o, Vector((-dv.y, dv.x, 0)), Vector((0, 0, 1)), Vector((dv.x, dv.y, 0)), -0.045, 0.045,
                h * 0.35, h * 0.35 + 0.4, K.VOID, off=0.02)


def gatehouse3(geo, c, facing, z0, s, rng, light=False):
    """The gatehouse at the merged board's sizes (relief.ts GATEHOUSE, at scale
    s / 1.45): a block 1.7s across, 1.5s deep and 2.5s high with an open
    passage through it (0.95s + 8 px wide, its lintel 1.35s up), two drums 3.1s
    high either side, an oversailing parapet on corbels, banners. Round four's
    gatehouse was solid with the arch painted on its face; here the passage
    is open, as the grey board's is, so the road and the figures in it show.
    GATE_CREST: "above" puts the crenellation on top of the merged heights
    (round four's way); "within" keeps it inside them. GATE_ROOFS: slate roofs
    on the drums (round four) or open crenellated tops."""
    k = s / GATE_S
    fx, fy = math.cos(facing), math.sin(facing)
    sx, sy = -fy, fx
    f2, s2 = Vector((fx, fy)), Vector((sx, sy))
    rot = facing + math.pi / 2
    Wd, D, Hh = R.GATEHOUSE["width"] / CELL * k, R.GATEHOUSE["depth"] / CELL * k, R.GATEHOUSE["height"] / CELL * k
    wp, hh = R.GATEHOUSE["passage"] / CELL * k, R.GATEHOUSE["arch"] / CELL * k
    within = OPTS["crest"] == "within"
    crest = 0.35 if not within else 0.0          # how far the crenellation stands over the merged height
    body = Hh - (0.0 if not within else 0.32)    # the walk behind the merlons
    sw = (Wd - wp) / 2
    C = Vector(c)
    # the two side blocks either side of the passage, on a battered plinth that leaves the passage clear
    for side in (-1, 1):
        q = C + s2 * side * (wp / 2 + sw / 2)
        geo.box((q.x, q.y, z0 - 0.1), (sw + 0.3, D + 0.3, 0.5), rot, K.MASONRY_DARK)
        geo.box((q.x, q.y, z0), (sw, D, body), rot, K.MASONRY[1], top=K.CAP)
    # over the passage: the block above the lintel, and the passage's dark ceiling
    geo.box((C.x, C.y, z0 + hh), (wp + 0.02, D, body - hh), rot, K.MASONRY[1], top=K.CAP)
    # (a hair's breadth inside the merged passage, so the art hides nothing the grey board does not)
    geo.box((C.x, C.y, z0 + hh - 0.001), (wp, D - 0.02, 0.02), rot, "#2E2A27")
    # the passage: dark side walls inside, paving on its floor
    for side in (-1, 1):
        q = C + s2 * side * (wp / 2 + 0.009)
        geo.box((q.x, q.y, z0), (0.02, D - 0.02, hh - 0.002), rot, "#3A3532")
    if not OPTS.get("game"):   # in the game the painted road runs through the passage on the plateau's ground
        geo.box((C.x, C.y, z0), (wp, D + 0.1, 0.02), rot, PAVING)
    # the parapet oversailing the front on a row of corbels
    pc = C + f2 * (D / 2 + 0.1)
    geo.box((pc.x, pc.y, z0 + body - 0.5 + crest), (Wd + 0.1, 0.42, 0.5), rot, K.MASONRY[2], top=K.CAP)
    for i in range(7):
        u = (i - 3) * (Wd / 7)
        q = C + f2 * (D / 2 + 0.06) + s2 * u
        geo.box((q.x, q.y, z0 + body - 0.77 + crest), (0.14, 0.26, 0.28), rot, K.MASONRY_DARK)
    mz = z0 + body + crest - (0.26 if within else 0.0)
    geo.merlons([tuple(pc + f2 * 0.12 - s2 * (Wd / 2)), tuple(pc + f2 * 0.12 + s2 * (Wd / 2))], mz,
                every=0.42, size=(0.24, 0.18, 0.26), colour=K.MASONRY[2])
    front = C + f2 * (D / 2)
    back = C - f2 * (D / 2)
    up = Vector((0, 0, 1))
    S3, F3 = Vector((sx, sy, 0)), Vector((fx, fy, 0))
    for o2, out in ((front, 1), (back, -1)):
        o = Vector((o2.x, o2.y, z0))
        n3 = F3 * out

        def fp(u, v, off):
            return tuple(o + S3 * u + up * v + n3 * off)
        # a dressed frame round the opening: jambs, and a shallow arch of voussoirs over the lintel
        for sg in (-1, 1):
            geo.face([fp(sg * wp / 2, 0, 0.02), fp(sg * (wp / 2 + 0.16), 0, 0.02), fp(sg * (wp / 2 + 0.16), hh, 0.02),
                      fp(sg * wp / 2, hh, 0.02)][::sg * out], K.CAP)
        arc_o = [(-(wp / 2 + 0.16) + (wp + 0.32) * i / 10, hh + 0.42 * math.sin(math.pi * i / 10) + 0.16) for i in range(11)]
        arc_i = [(-(wp / 2) + wp * i / 10, hh + 0.3 * math.sin(math.pi * i / 10)) for i in range(11)]
        band = [(-(wp / 2 + 0.16), hh)] + arc_o + [((wp / 2 + 0.16), hh)] + arc_i[::-1]
        geo.face([fp(u, v, 0.02) for u, v in band][::out], K.CAP)
        tymp = [(-wp / 2, hh)] + arc_i[1:-1] + [(wp / 2, hh)]
        geo.face([fp(u, v, 0.015) for u, v in tymp][::-out], K.MASONRY_DARK)
    # arrow slits over the arch, the king's blue panel
    o = Vector((front.x, front.y, z0))

    def face_pts(pts, off):
        return [tuple(o + S3 * u + up * v + F3 * off) for (u, v) in pts]
    for u in (-0.35 * k * GATE_S, 0.35 * k * GATE_S):
        geo.face(face_pts([(u - 0.045, hh + 0.55), (u + 0.045, hh + 0.55), (u + 0.045, hh + 1.0), (u - 0.045, hh + 1.0)],
                          0.02), K.VOID)
    geo.face(face_pts([(-0.26, hh + 0.55), (0.26, hh + 0.55), (0.26, hh + 1.05), (-0.26, hh + 1.05)], 0.025), K.BLUE)
    geo.face(face_pts([(-0.08, hh + 0.72), (0.08, hh + 0.72), (0.08, hh + 0.9), (-0.08, hh + 0.9)], 0.03), K.GOLD)
    # cressets either side of the passage, on the drums' faces
    for side in (-1, 1):
        q = front + f2 * 0.3 + s2 * side * (wp / 2 + 0.5)
        geo.box((q.x - f2.x * 0.12, q.y - f2.y * 0.12, z0 + 1.05 * s), (0.2, 0.4, 0.14), rot, K.IRON)
        brazier(geo, (q.x, q.y), z0 + 1.05 * s - 0.2, light=light, power=20)
    dr, dh = R.GATEHOUSE["drumRadius"] / CELL * k, R.GATEHOUSE["drumHeight"] / CELL * k
    for side in (-1, 1):
        tc = (c[0] + sx * side * 1.05 * s + fx * .09 * s, c[1] + sy * side * 1.05 * s + fy * .09 * s)
        if OPTS["roofs"]:
            drum3(geo, tc, dr, dh, z0, rng, roof=True, flag=K.BLUE if side < 0 else K.GOLD, slits_toward=(fx, fy))
        else:
            # open top: the crenellation stands on the drum (above), or the drum's body stops short of it (within)
            drum3(geo, tc, dr, dh - (0.3 if within else 0.0), z0, rng, roof=False, slits_toward=(fx, fy))
            geo.flag(tc, z0 + dh + (0.0 if within else 0.3), 0.8, K.BLUE if side < 0 else K.GOLD)
        top = Vector((tc[0], tc[1], z0 + (dh - 0.15))) + F3 * dr * 0.98
        banner(geo, top, s2, f2, 0.62, 2.4)


def gate_leaf(geo, fallen=True):
    """The gate (relief.ts GATEHOUSE: the passage less 2 px wide, the arch less 1 px high, 7 px thick), lying
    flat in the yard where it fell back about its foot at the gate point, as the grey board's gate falls."""
    w, h, t = (R.GATEHOUSE["passage"] - 2) / CELL, (R.GATEHOUSE["arch"] - 1) / CELL, 7 / CELL
    g = Vector(B(*GATE).to_2d())
    f = Vector((R2, -R2))            # sim F (toward the enemy) in Blender
    u = Vector((R2, R2))             # sim U in Blender
    mid = g - f * (h / 2)
    rot = math.atan2(u.y, u.x)
    zp = PLATEAU / CELL
    geo.box((mid.x, mid.y, zp), (w, h, t), rot, K.GATE_WOOD, top="#9A6A3E")
    for v in (0.2, 0.5, 0.8):
        q = g - f * (h * v)
        geo.box((q.x, q.y, zp + t), (w + 0.02, 0.07, 0.02), rot, K.IRON)


# ---------------------------------------------------------------- the shared kit
# Each piece is built once at the origin (local +Y faces out, toward the enemy;
# +X runs along the wall) and placed as linked copies, as the game would place
# one glTF node many times. Walls are cut into modules of a fixed length and
# stretched at most a quarter to fit a run.

MODULE = 2.4          # cells: a wall module, one buttress
MODULE_SHORT = 1.2    # cells: the short module for runs under 1.8 cells
STAIR_RISE, STAIR_RUN, STAIR_W = 3.0, 150 / CELL, 1.7   # cells: every tier is 96 px above the last


def facing_rot(fx, fy):
    """Z rotation that turns local +Y to face the Blender direction (fx, fy)."""
    return math.atan2(-fx, fy)


SE_ROT = facing_rot(R2, -R2)     # sim south-east, the way every wall faces


def wall_module(geo, length, banner_mid):
    wall3(geo, Vector((-length / 2, 0)), Vector((length / 2, 0)), 0.0, 2.0, Vector((0, -5)), random.Random(3),
          banners=False, buttress=length > 2.0, light=False, foot=length > 2.0)
    if banner_mid:
        banner(geo, Vector((-0.6, 0.4, 2.0 - 0.36)), Vector((1, 0)), Vector((0, 1)), 0.5, 1.35)


def wall_foot(geo):
    """The platform at the wall's foot (cells (13,5), (16,2)): a round stone
    floor flush with the plateau, corbelled out over the ravine's lip on a
    tapering skirt, with a low crenellated rim on its outer half."""
    r = 0.95
    geo.prism((0, 0), r, 0.2, 16, K.MASONRY[1], top="#8E8A80", z0=-0.2)
    geo.prism((0, 0), r * 1.04, 0.12, 16, K.MASONRY_DARK, z0=-0.34, r_top=r * 1.06, top=False)
    geo.prism((0, 0), 0.4, 1.05, 12, K.MASONRY[2], z0=-1.39, r_top=r, top=False)
    for k in range(9):
        a = math.pi / 2 + (k - 4) * 0.36
        c = Vector((math.cos(a), math.sin(a))) * (r * 0.98)
        geo.box((c.x, c.y, -0.52), (0.14, 0.2, 0.2), a, K.MASONRY_DARK)
    arc = [((r - 0.07) * math.cos(math.pi / 2 + t), (r - 0.07) * math.sin(math.pi / 2 + t))
           for t in [i * 0.2 - 1.6 for i in range(17)]]
    geo.merlons(arc, 0.0, every=0.34, size=(0.16, 0.1, 0.13), colour=K.MASONRY[2])


def stair(geo):
    """A straight flight of stone steps from the foot (origin) up local +Y to a
    landing, between parapet walls with newel posts at the foot."""
    n = 16
    rise, tread = STAIR_RISE / n, STAIR_RUN / n
    w = STAIR_W
    for k in range(n):
        geo.box((0, (k + 0.5) * tread, -0.3), (w, tread + 0.004, (k + 1) * rise + 0.3), 0,
                K.MASONRY[k % 3], top=K.CAP)
    geo.box((0, STAIR_RUN + 0.5, -0.3), (w + 0.5, 1.0, STAIR_RISE + 0.3), 0, K.MASONRY[1], top=K.CAP)
    for side in (-1, 1):
        x0, x1 = side * w / 2, side * (w / 2 + 0.26)
        lo = [(x0, 0, -0.3), (x1, 0, -0.3), (x1, STAIR_RUN, -0.3), (x0, STAIR_RUN, -0.3)]
        hi = [(x0, 0, 0.45), (x1, 0, 0.45), (x1, STAIR_RUN, STAIR_RISE + 0.45), (x0, STAIR_RUN, STAIR_RISE + 0.45)]
        geo.face([lo[1], lo[2], hi[2], hi[1]] if side > 0 else [lo[0], hi[0], hi[3], lo[3]], K.MASONRY[2])
        geo.face([lo[0], lo[3], hi[3], hi[0]] if side > 0 else [lo[1], hi[1], hi[2], lo[2]], K.MASONRY[2])
        geo.face([hi[0], hi[1], hi[2], hi[3]], K.CAP)
        geo.face([lo[0], lo[1], hi[1], hi[0]], K.MASONRY_DARK)
        geo.box((side * (w / 2 + 0.13), -0.1, -0.3), (0.42, 0.42, 1.2), 0, K.MASONRY[2], top=K.CAP)
    # a relieving arch under the flight, so it reads as built, not a heap
    o = Vector((0, STAIR_RUN * 0.45, 0))
    for side in (-1, 1):
        x = side * (w / 2 + 0.265)
        pts = [(x, o.y - 0.9, -0.29)] + [(x, o.y + 0.9 * math.cos(math.pi * i / 8), 0.4 + 0.9 * math.sin(math.pi * i / 8))
                                         for i in range(9)][::-1 if side > 0 else 1] + [(x, o.y + 0.9, -0.29)]
        geo.face(pts if side > 0 else pts[::-1], K.VOID)


def brazier_piece(geo):
    brazier(geo, (0, 0), 0.0, light=False)


def build_kit(coll):
    """Make every piece once, hidden, at the origin."""
    makers = {
        "Wall": lambda g: wall_module(g, MODULE, False),
        "WallBanner": lambda g: wall_module(g, MODULE, True),
        "WallShort": lambda g: wall_module(g, MODULE_SHORT, False),
        "Drum": lambda g: drum3(g, (0, 0), 1.0, 3.2, 0.0, random.Random(5), roof=True, flag=K.BLUE,
                                slits_toward=(0, 1)),
        "DrumOpen": lambda g: drum3(g, (0, 0), 0.62, 2.6, 0.0, random.Random(5), roof=False),
        "Bastion": lambda g: bastion3(g, (0, 0), BASTION_R, BASTION_H, 0.0, random.Random(6), toward=(0, 1)),
        "WallFoot": wall_foot,
        "Gatehouse": lambda g: gatehouse3(g, (0, 0), math.pi / 2, 0.0, GATE_S, random.Random(7)),
        "Stair": stair,
        "Brazier": brazier_piece,
        "TentRed": lambda g: tent(g, (0, 0), 0.3, RED),
        "TentTan": lambda g: tent(g, (0, 0), 0.3, "#B9A27A"),
        "Wagon": lambda g: wagon(g, (0, 0), 0.0),
        "Signpost": lambda g: signpost(g, (0, 0), math.pi),
        "KingsBanner": lambda g: kings_banner(g, (0, 0)),
    }
    for name, make in makers.items():
        g = K.Geo(name)
        make(g)
        KIT[name] = g.build(coll)
    LIGHTS.clear()   # the cressets' lights were made at the origin; placed copies add their own


def put(name, loc, rot=0.0, scale=1.0, tier=1, coll=None):
    """A linked copy of a kit piece. loc is a Blender point; scale a number or (x, y, z)."""
    src = KIT[name]
    ob = bpy.data.objects.new(f"{name}.t{tier}", src.data)
    (coll or bpy.context.scene.collection).objects.link(ob)
    ob.location = loc
    ob.rotation_euler = (0, 0, rot)
    ob.scale = scale if isinstance(scale, tuple) else (scale, scale, scale)
    ob["tris"] = src["tris"]
    ob["tier"] = tier
    ob["piece"] = name
    USES[(tier, name)] += 1
    return ob


def wall_run(a, b, z, h, inside, tier, coll, braziers=0, light=True, banners=True):
    """Walls from a to b (Blender 2D) in modules, with braziers on the walk."""
    d = b - a
    L = d.length
    if L < 0.3:
        return
    dn = d.normalized()
    n = Vector((dn.y, -dn.x))
    if n.dot((a + b) / 2 - inside) < 0:
        n = -n
    left = Vector((-dn.y, dn.x))
    rot = math.atan2(d.y, d.x) + (0 if left.dot(n) > 0 else math.pi)
    short = L < 1.8
    M = MODULE_SHORT if short else MODULE
    k = max(1, round(L / M))
    sx = L / (k * M)
    for i in range(k):
        c = a + dn * (i + 0.5) * L / k
        name = "WallShort" if short else ("WallBanner" if banners and i % 3 == 1 else "Wall")
        put(name, (c.x, c.y, z), rot, (sx, 1.0, h / 2.0), tier, coll)
    for j in range(braziers):
        p = a + dn * (j + 0.5) * L / braziers + n * (0.4 - 0.36)
        put("Brazier", (p.x, p.y, z + h), 0.0, 1.0, tier, coll)
        if light:
            LIGHTS.append((Vector((p.x, p.y, z + h + 0.75)), 25))


def wall_line(pts_sim, z_px, h, inside_sim, trims, tier, coll, braziers=None, light=True):
    Ps = [B(*p).to_2d() for p in pts_sim]
    inside = B(*inside_sim).to_2d()
    for i in range(len(Ps) - 1):
        a, b = Ps[i], Ps[i + 1]
        d = (b - a).normalized()
        wall_run(a + d * trims[i], b - d * trims[i + 1], z_px / CELL, h, inside, tier, coll,
                 braziers=(braziers[i] if braziers else 0), light=light)


def put_gatehouse(c2, z, scale, tier, coll, light):
    """The gatehouse at Blender point c2 facing south-east; its cressets' lights if lit."""
    put("Gatehouse", (c2.x, c2.y, z), SE_ROT, scale / GATE_S, tier, coll)
    if light:
        s = scale
        f2, s2 = Vector((R2, -R2)), Vector((R2, R2))
        face = c2 + f2 * (0.75 * s + 0.06)
        GATE_GLOW.append((Vector((face.x, face.y, z + 1.0 * s)), f2, 1.8 * s))


def gate_drums(gc_sim, scale):
    """Sim centres of a gatehouse's two drums (gc_sim: the gatehouse's centre)."""
    a, f = 1.05 * scale * CELL, 0.09 * scale * CELL
    return [(gc_sim[0] + side * a * U[0] + f * F[0], gc_sim[1] + side * a * U[1] + f * F[1]) for side in (-1, 1)]


# ---------------------------------------------------------------- the bridge and the waterfall


def bridge(geo, head, foot, z_deck, z_floor):
    """A stone bridge on two tall piers and three round arches, from the
    bridgehead to the gate; parapets, a string course, cutwaters on the piers."""
    A2, B2 = B(*head).to_2d(), B(*foot).to_2d()
    d = B2 - A2
    L = d.length
    dn = d.normalized()
    n = Vector((-dn.y, dn.x))
    half = 0.85
    s_head, s_foot = head[0] + head[1], foot[0] + foot[1]
    ua = (s_head - RAVINE[1]) / (s_head - s_foot) * L
    ub = (s_head - RAVINE[0]) / (s_head - s_foot) * L
    pw = 14 / CELL                     # mesh.ts: each pier 14 px thick
    # the piers where the grey board has them (mesh.ts): at x + y = 737 and 675, the thirds of the ravine
    pu = sorted(((head[0] + head[1] - (p[0] + p[1])) / (s_head - s_foot) * L) for p in R.PIERS)
    zb = z_floor - 0.4
    crown = z_deck - 0.38
    outline = [(0, z_deck), (L, z_deck), (L, zb)]
    piers = list(pu)
    spans = [(pu[1] + pw / 2, ub), (pu[0] + pw / 2, pu[1] - pw / 2), (ua, pu[0] - pw / 2)]
    for u0, u1 in spans:
        span = u1 - u0
        r = span / 2
        spring = crown - r
        outline.append((u1, zb))
        outline.append((u1, spring))
        for i in range(1, 10):
            th = math.pi * i / 10
            outline.append((u0 + r + r * math.cos(th), spring + r * math.sin(th)))
        outline.append((u0, spring))
        outline.append((u0, zb))
    span = min(u1 - u0 for u0, u1 in spans)
    outline.append((0, zb))

    def P3(u, z, side):
        p = A2 + dn * u + n * half * side
        return (p.x, p.y, z)
    front = [P3(u, z, 1) for u, z in outline]
    back = [P3(u, z, -1) for u, z in outline]
    geo.face(front, BRIDGE)
    geo.face(back[::-1], BRIDGE)
    m = len(outline)
    for i in range(m):
        j = (i + 1) % m
        (u0, z0), (u1, z1) = outline[i], outline[j]
        if z0 == z_deck and z1 == z_deck:
            col = K.CAP
        elif abs(u0 - u1) < 1e-6:
            col = "#8F897F"
        else:
            col = "#5A554F"
        geo.face([front[i], front[j], back[j], back[i]], col)
    rot = math.atan2(d.y, d.x)
    mid = (A2 + B2) / 2
    for side in (-1, 1):
        q = mid + n * (half - 0.08) * side
        geo.box((q.x, q.y, z_deck), (L, 0.18, 0.4), rot, BRIDGE, top=K.CAP)
        q2 = mid + n * (half + 0.03) * side
        geo.box((q2.x, q2.y, z_deck - 0.2), (L, 0.1, 0.12), rot, K.MASONRY_DARK)
        # the piers' cutwaters, pointed both ways, up to under the arches
        for u in piers:
            c = A2 + dn * u
            tip = c + n * (half + 0.45) * side
            l, r_ = c + n * half * side - dn * pw / 2, c + n * half * side + dn * pw / 2
            ztop = crown - span / 2 - 0.3
            for (p, q_) in ((l, tip), (tip, r_)):
                geo.face([(p.x, p.y, zb), (q_.x, q_.y, zb), (q_.x, q_.y, ztop), (p.x, p.y, ztop)], BRIDGE)
            apex = c + n * half * side
            geo.face([(l.x, l.y, ztop), (tip.x, tip.y, ztop), (apex.x, apex.y, ztop + 0.3)], K.CAP)
            geo.face([(tip.x, tip.y, ztop), (r_.x, r_.y, ztop), (apex.x, apex.y, ztop + 0.3)], K.CAP)
    # (the deck's road is laid with the other road ribbons, in build_board)


def fall_sheet(geo, top, out, side, z0, z1, w0, w1, o0, o1, rng, rows=8, cols=6, bulge=0.5, clear_top=0.3):
    """A falling sheet of water with body: an outward-bulging curtain of
    facets that arcs out and widens as it drops, its sides wrapped back to the
    rock; glassy where it leaves the lip, white below."""
    rings = []
    for i in range(rows + 1):
        t = i / rows
        z = z0 + (z1 - z0) * t
        o = o0 + (o1 - o0) * (t ** 0.55)
        w = w0 + (w1 - w0) * t
        ring = []
        for j in range(cols + 1):
            a = j / cols * 2 - 1
            b = bulge * w / 2 * (1 - a * a) * (0.55 + 0.45 * t)
            jit = rng.uniform(-.05, .05) if 0 < i < rows and 0 < j < cols else 0
            p = top + side * (a * w / 2 + jit) + out * (o + b + jit)
            ring.append((p.x, p.y, z + (rng.uniform(-.06, .06) if 0 < i < rows else 0)))
        rings.append(ring)
    # streaks run down the fall: each column keeps its tone, glassy at the lip, white below
    streak = [rng.choice((WATER_WHITE, "#F3F6F7", "#CFDDE3", WATER_WHITE, "#B9CDD6")) for j in range(cols)]
    glassy = [rng.choice((WATER_TOP, "#6A8D9C", "#86A7B4")) for j in range(cols)]
    for i in range(rows):
        t = i / rows
        for j in range(cols):
            if t < clear_top:
                col = glassy[j]
            elif t < clear_top + 0.15:
                col = WATER_MID if streak[j] != WATER_WHITE else "#C9DEE6"
            else:
                col = streak[j]
            geo.face([rings[i][j], rings[i][j + 1], rings[i + 1][j + 1], rings[i + 1][j]], K.mat(col, rough=0.4,
                                                                                               emit=0.1))
    for je in (0, cols):
        for i in range(rows):
            p, q = Vector(rings[i][je]), Vector(rings[i + 1][je])
            back = lambda v: (v.x - out.x * 0.35, v.y - out.y * 0.35, v.z)
            geo.face([tuple(p), tuple(q), back(q), back(p)], K.mat(WATER_MID, rough=0.4, emit=0.2))


def waterfall(geo, mist, lip_sim, rng):
    """The castle's outflow: a culvert under the wall, a short stone channel,
    a stepped fall into a rock basin on a shelf of the cliff, and a second
    fall from the basin into the gorge; foam where each lands, spray rising."""
    c = B(*lip_sim).to_2d()
    out = Vector((F[0], -F[1])).normalized()
    side = Vector((U[0], -U[1])).normalized()
    zp = PLATEAU / CELL
    # the culvert: an arch in the wall's battered foot, the water pouring out over a stone spout
    wall_face = c - out * ((RAVINE[0] - WALL_S) / CELL * R2 - 0.4)
    o = Vector((wall_face.x, wall_face.y, zp))
    S3, O3 = Vector((side.x, side.y, 0)), Vector((out.x, out.y, 0))
    up = Vector((0, 0, 1))
    pts = [(-0.45, 0)] + [(0.45 * math.cos(math.pi - math.pi * i / 6), 0.3 + 0.45 * math.sin(math.pi - math.pi * i / 6))
                          for i in range(7)] + [(0.45, 0)]
    geo.face([tuple(o + S3 * (u * 1.3) + up * (v * 1.3) + O3 * 0.3) for u, v in pts], K.CAP)
    geo.face([tuple(o + S3 * u + up * v + O3 * 0.33) for u, v in pts], K.VOID)
    # the spout: a stone lip jutting over the drop
    sp = c + out * 0.3
    geo.box((sp.x, sp.y, zp - 0.3), (1.3, 1.0, 0.34), math.atan2(side.y, side.x), K.MASONRY[2], top=K.CAP)
    geo.face([tuple((wall_face + out * 0.3 + side * sg * 0.45).to_3d() + Vector((0, 0, zp + 0.06))) for sg in (-1, 1)] +
             [tuple((c + out * 0.78 + side * sg * 0.45).to_3d() + Vector((0, 0, zp + 0.03))) for sg in (1, -1)],
             K.mat(WATER_TOP, rough=0.3, emit=0.15))
    lip = c + out * 0.78
    # the upper fall to the basin
    zs = SHELF
    fall_sheet(geo, lip, out, side, zp + 0.02, zs + 0.15, 1.15, 1.9, 0.05, 1.05, rng, rows=9, cols=7, bulge=0.55)
    # the basin's shelf: a rock block out from the cliff, the pool on it, a rim of rock
    basin = c + out * 2.0
    shelf = [basin + side * 1.9 - out * 1.6, basin + side * 2.1 + out * 0.5, basin + side * 0.9 + out * 1.2,
             basin - side * 1.3 + out * 1.2, basin - side * 2.2 + out * 0.4, basin - side * 1.8 - out * 1.6]
    geo.rock([tuple(p) for p in shelf], DEEP, zs, rng, top="#4E555C", rings=3, jitter=0.12, skirt=0.15)
    pool = c + out * 1.85
    geo.disc((pool.x, pool.y, zs + 0.03), 1.35, K.mat("#2C5566", rough=0.2), sides=11)
    geo.disc((pool.x, pool.y, zs + 0.035), 0.95, K.mat("#3F7286", rough=0.2), sides=9)
    for k in range(6):
        a = math.tau * k / 6 + rng.uniform(-.2, .2)
        p = pool + Vector((math.cos(a), math.sin(a))) * rng.uniform(1.25, 1.5)
        blob(geo, (p.x, p.y, zs - 0.05), rng.uniform(0.16, 0.3), rng.choice(K.GRANITE), squash=0.6, seg=5, rings=3)
    land = c + out * 1.7
    for k in range(6):
        p = land + side * rng.uniform(-0.75, 0.75) + out * rng.uniform(-0.25, 0.35)
        blob(geo, (p.x, p.y, zs - 0.02), rng.uniform(0.22, 0.4), K.mat(rng.choice((WATER_WHITE, "#FFFFFF")), emit=0.3),
             squash=0.65, seg=5, rings=3, turn=rng.random())
    # spray rising off the basin
    for k in range(3):
        p = land + side * rng.uniform(-0.6, 0.6) + out * rng.uniform(0.3, 0.9)
        blob(mist, (p.x, p.y, zs + 0.05 + k * 0.16), 0.4 + 0.08 * k, SPRAY[0], squash=0.6, seg=7, rings=4)
    # the lower fall: over the basin's front edge, wider and whiter, into the gorge
    lip2 = basin + out * 1.25 - side * 0.2
    fall_sheet(geo, lip2, out, side, zs + 0.02, DEEP + 0.2, 1.5, 2.2, 0.12, 0.95, rng, rows=7, cols=7, bulge=0.45,
               clear_top=0.1)
    low = lip2 + out * 0.9
    for k in range(5):
        p = low + side * rng.uniform(-0.9, 0.9) + out * rng.uniform(-0.2, 0.6)
        blob(geo, (p.x, p.y, DEEP + 0.15), rng.uniform(0.3, 0.5), K.mat(WATER_WHITE, emit=0.3), squash=0.6, seg=5, rings=3)
    for k in range(3):
        p = low + side * rng.uniform(-0.6, 0.6) + out * rng.uniform(0.2, 0.8)
        blob(mist, (p.x, p.y, DEEP + 0.2 + k * 0.3), 0.6 + 0.12 * k, SPRAY[0], squash=0.6, seg=7, rings=4)
    return low


# ---------------------------------------------------------------- camp pieces


def tent(geo, c, turn, colour):
    geo.prism(c, 0.8, 0.5, 6, colour, z0=0, r_top=0.8, turn=turn, top=False)
    geo.cone(c, 0.85, 1.2, 6, colour, z0=0.5, turn=turn)


def wagon(geo, c, turn):
    geo.box((c[0], c[1], 0.25), (1.5, 0.8, 0.45), turn, K.TIMBER)
    for sx in (-0.5, 0.5):
        for sy in (-0.45, 0.45):
            x = c[0] + sx * math.cos(turn) - sy * math.sin(turn)
            y = c[1] + sx * math.sin(turn) + sy * math.cos(turn)
            geo.prism((x, y), 0.24, 0.08, 8, "#3A2A1E", z0=0.12, turn=0)
    geo.box((c[0], c[1], 0.7), (1.2, 0.7, 0.35), turn, "#D8CCAA")


def signpost(geo, c, turn):
    geo.box((c[0], c[1], 0), (0.1, 0.1, 1.5), 0, K.TIMBER)
    geo.box((c[0] + 0.25 * math.cos(turn), c[1] + 0.25 * math.sin(turn), 1.05), (0.75, 0.06, 0.26), turn, "#C9A66B")


def kings_banner(geo, c, h=2.6):
    geo.box((c[0], c[1], 0), (0.09, 0.09, h), 0, K.TIMBER)
    geo.face([(c[0] - 0.02, c[1], h - 0.1), (c[0] + 0.6, c[1] - 0.2, h - 0.1), (c[0] + 0.6, c[1] - 0.2, h - 1.15),
              (c[0] + 0.3, c[1] - 0.1, h - 0.9), (c[0] - 0.02, c[1], h - 1.15)], RED)
    geo.face([(c[0] + 0.15, c[1] - 0.06, h - 0.4), (c[0] + 0.42, c[1] - 0.15, h - 0.4), (c[0] + 0.42, c[1] - 0.15, h - 0.65),
              (c[0] + 0.15, c[1] - 0.06, h - 0.65)], K.GOLD)


# ---------------------------------------------------------------- the tiers above


TIER_HALF = {2: 760, 3: 640, 4: 520, 5: 420}   # px along each upper tier's wall, from its centre


def tiers_above(geos, lib, coll, rng, turf):
    """Tiers two to five as citadel_plan.py lays them out: each a block of rock
    96 px above the last, its wall and gatehouse on the plan's gate, a stone
    stair from the tier below; houses and pines behind, the keep on tier five."""
    g1u = (P.GATE[1][0] - P.GATE[1][1]) * R2
    for n in (2, 3, 4, 5):
        TIER[0] = n
        geo = geos[n]
        k = n - 2
        g = P.GATE[n]
        z = P.HEIGHT[n] / CELL
        gu = (g[0] - g[1]) * R2 - g1u
        uc = -0.6 * gu                      # the tier's centre, part way back to the common axis
        hw = TIER_HALF[n]
        fc = (P.cliff_s(n) - (g[0] + g[1])) * R2
        fw = (P.wall_s(n) - (g[0] + g[1])) * R2
        # round five: the cliff stands where the merged board has it (relief.ts TIER_TWO: x + y = 167.9 for tier
        # two), from the tier below's top. Round four's rock began at 0 with a flared foot that, at the plateau's
        # height, reached about 45 px out over the plateau and covered the end of level 31's yard road.
        fc -= 7
        pl = [frame(g, uc - hw, fc), frame(g, uc + hw, fc), frame(g, uc + 0.85 * hw, fc - 800),
              frame(g, uc - 0.85 * hw, fc - 800)]
        geo.rock([tuple(B(*p))[:2] for p in pl], P.HEIGHT[n - 1] / CELL - 0.1, z, rng, top=turf, rings=3, jitter=0.2,
                 skirt=0.0)
        h = 1.8 + 0.15 * k
        ends = [frame(g, uc - hw + 30, fw), frame(g, 0, fw), frame(g, uc + hw - 30, fw)]
        gs = 1.15 + 0.1 * k
        wall_line(ends, P.HEIGHT[n], h, frame(g, 0, -200), trims=[0.6, 1.25 * gs + 0.4, 0.6], tier=n, coll=coll,
                  braziers=[2, 2], light=False)
        for p in (ends[0], ends[2]):
            put("Drum", B(*p, P.HEIGHT[n]), SE_ROT, 0.85, n, coll)
        for u in (uc - hw / 2, uc + hw / 2):
            if abs(u) > 3 * CELL:
                put("DrumOpen", B(*frame(g, u, fw), P.HEIGHT[n]), SE_ROT, 1.0, n, coll)
        put_gatehouse(B(*g).to_2d(), z, gs, n, coll, light=False)
        if n < 5:
            for i in range(7):
                u = uc + rng.uniform(-hw + 70, hw - 70)
                if abs(u) < 80:
                    continue
                p = B(*frame(g, u, -rng.uniform(80, 200)))
                house = rng.choice(("HouseA", "HouseB", "Cottage"))
                if OPTS.get("game") and house == "Cottage":
                    house = "HouseB"   # C5: only the Pass pieces tier one uses are copied
                lib.place(house, (p.x, p.y, z),
                          rot=SE + math.pi / 2 + rng.uniform(-.3, .3) + math.pi, scale=0.75, coll=coll)
            for i in range(3):
                cc = frame(g, uc + rng.uniform(-hw / 1.3, hw / 1.3), -rng.uniform(230, 320))
                for j in range(rng.randint(3, 5)):
                    p = B(cc[0] + rng.gauss(0, 18), cc[1] + rng.gauss(0, 18))
                    lib.place("SnowPine", (p.x, p.y, z), rot=rng.uniform(0, 6), scale=rng.uniform(0.9, 1.2), coll=coll)
        else:
            K.keep_tower(geo, B(*frame(g, 0, -5.0 * CELL)).to_2d(), z, w=3.6, h=5.6)
            for dx in (-1, 1):
                p = B(*frame(g, dx * 2.4 * CELL, -5.0 * CELL))
                put("Brazier", (p.x, p.y, z + 0.05), 0.0, 1.0, n, coll)
        # the stair from the tier below, foot on its top, landing at this tier's cliff edge
        foot = P.to_world(n, P.STAIR_FOOT)
        put("Stair", B(*foot, P.HEIGHT[n - 1]), facing_rot(-R2, R2), 1.0, n, coll)
        for side in (-1, 1):
            p = B(*frame(foot, side * (STAIR_W / 2 + 0.13) * CELL, 0.1 * CELL))
            put("Brazier", (p.x, p.y, P.HEIGHT[n - 1] / CELL + 0.9), 0.0, 1.0, n, coll)


def ramp_solid(geo, a, b, rng, top, width=K.ROAD_W + 0.2):
    pa, pb = B(*a), B(*b)
    d = (pb - pa).to_2d().normalized()
    n = Vector((-d.y, d.x)) * width / 2
    base = min(pa.z, pb.z) - 0.05
    al, ar = Vector((pa.x + n.x, pa.y + n.y, pa.z)), Vector((pa.x - n.x, pa.y - n.y, pa.z))
    bl, br = Vector((pb.x + n.x, pb.y + n.y, pb.z)), Vector((pb.x - n.x, pb.y - n.y, pb.z))
    down = lambda v: Vector((v.x, v.y, base))
    for s0, s1 in ((al, bl), (br, ar)):
        geo.face([down(s0), down(s1), s1, s0], rng.choice(K.GRANITE))
    geo.face([down(bl), down(br), br, bl], rng.choice(K.GRANITE))
    geo.face([al, bl, br, ar], top)


def mountains(lib, coll, first, rng):
    natives = {"PeakA": 1.82, "PeakB": 1.53, "PeakC": 2.12, "PeakD": 2.01, "PeakSaddle": 1.71, "PeakRidge": 1.42,
               "PeakHorn": 2.45, "MountainTall": 1.62, "MountainWall": 0.83, "MountainBroad": 1.40}
    cx, cy = first
    nw = (-R2, -R2)
    for (u, back, piece, h) in ((0, 1100, "PeakHorn", 36), (-480, 860, "PeakSaddle", 22), (500, 880, "PeakD", 24),
                                (-680, 480, "MountainTall", 14), (700, 470, "MountainBroad", 13),
                                (-1100, 1150, "PeakRidge", 22), (1150, 1200, "PeakA", 24),
                                (-1600, 1500, "PeakSaddle", 26), (1700, 1600, "PeakRidge", 26)):
        back += 760    # behind tier five (citadel_plan.py)
        if OPTS.get("game"):
            # C5: round four's plan of two peak kinds (bytes), each drawn as high as round five's piece
            piece, h = ("PeakSaddle" if piece in ("PeakSaddle", "PeakRidge", "MountainBroad") else "PeakHorn"), h
        x, y = cx + back * nw[0] + u * U[0], cy + back * nw[1] + u * U[1]
        lib.place(piece, B(x, y), rot=SE + math.pi / 4 + rng.uniform(-.2, .2), scale=h / natives[piece], coll=coll)
    for (x, y, piece, h) in ((1900, 150, "PeakHorn" if OPTS.get("game") else "MountainTall", 15),):
        lib.place(piece, B(x, y), rot=rng.uniform(-.3, .3), scale=h / natives[piece], coll=coll)


# ---------------------------------------------------------------- the board


PARTS = {}


def part(geo, name):
    """Record the triangles tier one's own geometry has gained since the last part."""
    PARTS[name] = geo.tris() - sum(PARTS.values())


def build_board(geo, roads, marks, mist, lib, coll, rng, gmat):
    z1, z2, zp = T1 / CELL, T2 / CELL, PLATEAU / CELL
    ramp_solid(geo, (557, 392, 0), (560, 338, T1), rng, gmat)
    ramp_solid(geo, (879, 294, T1), (873, 234, T2), rng, gmat)
    # terraces: T1 under the middle leg, T2 under the top leg running down to the ravine floor
    def off(a, b):   # edges beyond the board's east end or far off it: plain
        return not (min(a[0], b[0]) >= 1390 or max(a[1], b[1]) <= -590 or min(a[1], b[1]) >= 890)
    rock_open(geo, [(540, 262), (852, 262), (852, 238), (904, 238), (904, 262), (1400, 262), (1400, 386), (584, 386),
                    (584, 340), (540, 340)], 0, z1, rng, off, gmat, rings=2, jitter=.12)
    t2 = [(548, RAVINE[1] - 548), (548, 290), (852, 290), (852, 238), (904, 238), (904, 262), (1400, 262),
          (1400, -600)]
    rock_open(geo, t2, DEEP, z2, rng, off, gmat, rings=3, jitter=.22, colours=GORGE)
    part(geo, 'terraces')
    # the castle's plateau, north-west of the ravine
    far = 1300
    rock_open(geo, [(RAVINE[0] - 1200 + far, -far), (RAVINE[0] + far, -far), (RAVINE[0] - far, far),
                    (RAVINE[0] - 1200 - far, far)][::-1], DEEP, zp, rng,
              lambda a, b: a[0] + a[1] > RAVINE[0] - 5 and b[0] + b[1] > RAVINE[0] - 5, gmat, rings=3, jitter=.3,
              colours=GORGE)
    part(geo, 'plateau and its cliff')
    # the near lip, where the ravine crosses the low ground
    rock_open(geo, [(548, RAVINE[1] - 548), (548, RAVINE[1] + 30 - 548), (RAVINE[1] + 30 - 900, 900),
                    (RAVINE[1] - 900, 900)], DEEP, 0, rng, off, gmat, rings=3, jitter=.25)
    part(geo, 'near lip')
    # the gorge floor: dark scree, the stream running south-west
    geo.face([(*p, DEEP + 0.02) for p in band(RAVINE[0] - 20, RAVINE[1] + 20)], "#4A4F55")
    part(geo, 'gorge floor')
    # round five: no water yet (the waterfall, the stream and the spray are a later step)
    # the bridge, to the front of the gatehouse set back between the wall-foot platforms
    foot = (GATE[0] + FOOT_F * R2, GATE[1] + FOOT_F * R2)
    bridge(geo, HEAD, foot, zp, DEEP)
    K.road(roads, [(*HEAD, PLATEAU), (*foot, PLATEAU)])
    part(geo, 'bridge')
    # B2's snowy crag behind the top road leg, right of the gate
    lib.place("MountainCrag", B(*CRAG, T2), rot=-0.3, scale=4.6 / 1.70, coll=coll)
    # the wall along x + y = WALL_S, run out to drums at each end; between the
    # bastions and the gatehouse no curtain: short walls from each bastion back
    # to the gatehouse's drum, the wall-foot platforms in the angle in front
    west = [(-900, WALL_S + 900), (-200, WALL_S + 200), centre((7, 11)), centre((12, 6))]
    east = [centre((17, 1)), (980, WALL_S - 980), (1500, WALL_S - 1500)]
    wall_line(west, PLATEAU, 2.0, (200, 150), [0.7, 0.7, 0.7, 0.9], 1, coll, braziers=[1, 2, 1])
    wall_line(east, PLATEAU, 2.0, (200, 150), [0.9, 0.7, 0.7], 1, coll, braziers=[1, 1])
    gc = (GATE[0] - GATE_BACK * R2, GATE[1] - GATE_BACK * R2)
    for c, dr in zip(((12, 6), (17, 1)), gate_drums(gc, GATE_S)):
        wall_line([centre(c), dr], PLATEAU, 2.0, (200, 150), [0.85, 0.75], 1, coll)
    for c, du in (((12, 6), -8), ((17, 1), 8)):   # set 8 px off the cell's centre, away from the platform
        put("Bastion", B(*frame(centre(c), du, 0), PLATEAU), SE_ROT, 1.0, 1, coll)
    for c in WALL_FOOT:
        put("WallFoot", B(*centre(c), PLATEAU), SE_ROT, 1.0, 1, coll)
    for p in ((-200, WALL_S + 200), (980, WALL_S - 980)):
        put("Drum", B(*p, PLATEAU), SE_ROT, 0.9, 1, coll)
    for p in ((-900, WALL_S + 900), (1500, WALL_S - 1500)):
        put("Drum", B(*p, PLATEAU), SE_ROT, 1.0, 1, coll)
    put("Drum", B(*centre((7, 11)), PLATEAU), SE_ROT, 0.85, 1, coll)
    put_gatehouse(B(*gc).to_2d(), zp, GATE_S, 1, coll, light=True)
    # the yard and the town behind the wall
    # C5 (game export): no paving and no ribbon in the yard; the game paints the yard road on the plateau's ground
    # as it paints the road outside the wall, so the two read alike. The game draws its own gate (gate.ts).
    if not OPTS.get("game"):
        geo.face([tuple(B(*p, PLATEAU + 0.6)) for p in ((GATE[0] - 20, GATE[1] - 20), (430, 40), (330, 0), (150, 0),
                                                         (120, 80), (300, 110), (400, 150))], PAVING)
        K.road(roads, PATH[R.PATH.index(GATE):])
        gate_leaf(roads)   # the game draws its gate itself (gate.ts): not counted as kit or as a blocker
    # round four: the village thinned to the houses by the yard (the portrait's top third is left open; these
    # houses would be level 32's pillow-window houses, on its road across this plateau)
    # (round five: the first house moved from (360, 150), where it hid a sample of the yard sideways)
    # (look b, the option: no houses inside the wall)
    houses = () if OPTS["look"] == "b" else ((300, 182, "HouseB", 0), (250, 150, "HouseA", .3),
                                              (180, 230, "HouseB", -.2), (300, -30, "HouseB", .15))
    for x, y, piece, r in houses:
        lib.place(piece, B(x, y, PLATEAU), rot=SE + math.pi / 2 + math.pi + r, scale=0.8, coll=coll)

    # a few pines where round three's houses stood on the far plateau
    for i, (x, y) in enumerate(((60, 330), (30, 380), (95, 395), (-30, 250), (10, 215), (150, 455))):
        lib.place("SnowPine" if i % 2 else "AlpinePine", B(x, y, PLATEAU), rot=i * 1.7, scale=(70 + 6 * i) / CELL / 2.49,
                  coll=coll)
    # the camp the collectors march from, at the road's start off the east edge
    for (x, y, col) in ((1010, 352, RED), (1060, 500, "#B9A27A"), (1110, 340, "#B9A27A"), (1130, 520, RED),
                        (1180, 430, RED)):
        put("TentRed" if col == RED else "TentTan", B(x, y), 0.0, 1.0, 1, coll)
    put("Wagon", B(1060, 424), 0.0, 1.0, 1, coll)
    # round five: both banners north of the road (round four's south one stood in front of cell (28,14) upright)
    for (x, y) in ((985, 392), (1045, 392)):
        put("KingsBanner", B(x, y), 0.0, 1.0, 1, coll)
    put("Signpost", B(948, 396), 0.0, 1.0, 1, coll)
    put("Brazier", B(1090, 470), 0.0, 1.0, 1, coll)
    LIGHTS.append((B(1090, 470) + Vector((0, 0, 0.75)), 30))
    cells = list(GROUND) + list(HIGH)
    hts = {**GROUND, **HIGH}
    for c in cells:
        K.mark(marks, c, hts[c])
    # crag and knoll for the two wall spots that are not on the wall
    # round five: their tops take the painted ground (round four's were plain grey, like the grey board's) and
    # their sides are rougher; the tops stay flat at the merged heights (76.8 and 32 px)
    geo.rock(poly((918, 182), (972, 180), (980, 236), (920, 240)), z2, z2 + 0.9, rng, top=gmat, rings=3,
             jitter=.16, skirt=.5)
    geo.rock(poly((436, 374), (494, 372), (498, 428), (438, 430)), 0, 1.0, rng, top=gmat, rings=3, jitter=.16,
             skirt=.5)
    part(geo, 'yard, crag rock, knoll')


def scatter(lib, coll, rng):
    """Pines in groves with clearings between, off the board and where they
    hide nothing; a few low rocks on it, at the foot of the terraces."""
    natives = {"AlpinePine": 2.49, "SnowPine": 2.49, "DeadPine": 2.38, "SnowBoulder": 1.17, "Boulder": 1.17,
               "Cairn": 1.29, "Shrub": 0.5}
    cells = [centre(c) for c in list(GROUND) + list(HIGH)]

    def ok_tall(x, y):
        h = height(x, y)
        if h is None or road_dist((x, y), ROAD_IN) < 44 or min(math.dist((x, y), c) for c in cells) < 60:
            return None
        if WALL_S - 70 < x + y < RAVINE[1] + 30:
            return None
        if 940 < x < 1240 and 300 < y < 580:
            return None   # the camp
        if 470 < y < 640 or 960 < x < 1100 and y > -40:
            return None   # in front of the board's cells, from either camera
        if -40 < x < 1000 and -40 < y < 520:
            return None   # on the board
        if math.dist((x, y), CRAG) < 150:
            return None
        if x + y < WALL_S and y > -80 and x > -60:
            return None   # the town and yard stay open
        return h

    groves = [(640, -250, 8, 60), (880, -330, 7, 55), (1020, -120, 8, 60), (1170, -280, 7, 60), (1330, 40, 8, 70),
              (1400, -200, 6, 60), (470, -340, 5, 45), (760, -150, 4, 35), (1220, 220, 5, 45), (-160, 640, 6, 55), (60, 760, 7, 70), (330, 700, 5, 50),
              (-240, 380, 5, 50), (1360, 520, 6, 60), (1180, 720, 7, 70), (760, 760, 5, 60), (-420, 560, 6, 60),
              (1500, 300, 6, 60), (480, 820, 5, 60), (-130, 330, 5, 40), (-90, 500, 5, 45), (-220, 180, 6, 50), (-500, 700, 9, 90), (-650, 300, 8, 80),
              (-420, 1000, 9, 100), (150, 1050, 8, 90), (900, 980, 8, 90), (1500, 800, 9, 90), (1700, -100, 8, 90),
              (-800, 900, 8, 90), (2000, 500, 9, 100), (1400, -600, 9, 90), (1150, -760, 8, 90), (1650, -420, 8, 90),
              (880, -720, 7, 80), (1900, -700, 9, 100), (1300, -1050, 9, 110)]
    for gx, gy, n, r in groves:
        for k in range(n * 4):
            if n <= 0:
                break
            x, y = gx + rng.gauss(0, r * 0.55), gy + rng.gauss(0, r * 0.55)
            h = ok_tall(x, y)
            if h is None:
                continue
            name = rng.choice(("AlpinePine", "AlpinePine", "SnowPine", "SnowPine", "DeadPine")) if y < 300 else \
                rng.choice(("AlpinePine", "AlpinePine", "SnowPine", "DeadPine"))
            hh = rng.uniform(70, 96)
            lib.place(name, B(x, y, h), rot=rng.uniform(0, math.tau), scale=hh / CELL / natives[name], coll=coll)
            n -= 1
    # low things: boulders and a cairn by the terraces' feet and the knoll, shrubs on the low turf
    low = [((640, 400), "SnowBoulder", 16), ((1010, 290), "Boulder", 14), ((520, 300), "SnowBoulder", 14),
           ((404, 370), "Boulder", 12), ((760, 402), "Shrub", 12), ((940, 404), "Cairn", 26), ((600, 470), "Shrub", 12),
           ((820, 470), "Boulder", 12), ((560, 250), "SnowBoulder", 16), ((990, 150), "SnowBoulder", 18),
           ((700, 150), "Boulder", 14), ((300, 470), "Shrub", 12), ((150, 520), "SnowBoulder", 16),
           ((1020, 250), "Shrub", 12), ((660, 60), "SnowBoulder", 18)]
    for (x, y), name, hh in low:
        h = height(x, y)
        if h is None or road_dist((x, y), ROAD_IN) < 30 or min(math.dist((x, y), c) for c in cells) < 34:
            continue
        lib.place(name, B(x, y, h), rot=rng.uniform(0, math.tau), scale=hh / CELL / natives[name], coll=coll)
    # off-board low ground in front of the board: shrubs and boulders only
    for k in range(40):
        x, y = rng.uniform(-300, 1400), rng.uniform(500, 640)
        h = height(x, y)
        if h is None or road_dist((x, y), ROAD_IN) < 40 or (940 < x < 1240 and y < 580):
            continue
        name = rng.choice(("Shrub", "Shrub", "Boulder", "SnowBoulder"))
        lib.place(name, B(x, y, h), rot=rng.uniform(0, math.tau), scale=rng.uniform(10, 18) / CELL / natives[name],
                  coll=coll)


FRAMES = json.loads((HERE / "frames.json").read_text())
SETUP = FRAMES["upright"]           # the same towers and enemies in both captures
FIGURES = []                        # every placed tower, crew and enemy root (not counted as scenery)
ENEMY_SCALE = 30 * 1.4 / CELL       # tables.ts ENEMY_UNIT: 30 px per model unit, times FIGURE_SIZE
TOWER_SCALE = 1.4                   # tables.ts UNIT * FIGURE_SIZE: 32 px per model unit, times 1.4
MACHINES = {"cannon": ("Cannon", "GunnerRig"), "mortar": ("Mortar", "GunnerRig"), "tarpit": ("TarPit", "StokerRig"),
            "firepot": ("FirePot", "StokerRig")}
RIGS = {"goblin": "GoblinRig", "wolf": "WolfRig", "troll": "TrollRig", "shieldbearer": "ShieldbearerRig"}


def nearest_road(x, y):
    best, bp = 1e9, None
    for a, b in zip(R.PATH, R.PATH[1:]):
        for t in range(21):
            p = (a[0] + (b[0] - a[0]) * t / 20, a[1] + (b[1] - a[1]) * t / 20)
            dd = math.dist(p, (x, y))
            if dd < best:
                best, bp = dd, p
    return bp


def place_towers(lib, coll):
    """The captured set-up's six towers, each the game's own model at the game's size, on its cell's top,
    facing the nearest road point; the machines with their crew at the model's crew spot."""
    hts = {**GROUND, **HIGH}
    for t in SETUP["towers"]:
        cell, kind = (t["col"], t["row"]), t["type"]
        x, y = centre(cell)
        bp = nearest_road(x, y)
        rot = yaw(bp[0] - x, bp[1] - y)
        p = B(x, y, hts[cell])
        if kind in MACHINES:
            root, crew = MACHINES[kind]
            ob = lib.place(root, p, rot=rot, scale=TOWER_SCALE, coll=coll)
            FIGURES.append(ob)
            bpy.context.view_layer.update()
            spot = next((c for c in ob.children_recursive if c.name.startswith(root + "CrewSpot")), None)
            if spot is not None:
                FIGURES.append(lib.place(crew, spot.matrix_world.translation.copy(), rot=rot, scale=TOWER_SCALE,
                                         coll=coll))
        else:
            FIGURES.append(lib.place("Platform" if kind == "longbow" else "PlatformM", p, rot=rot, scale=1.0, coll=coll))
            FIGURES.append(lib.place("ArcherRig" if kind == "longbow" else "MusketeerRig", (p.x, p.y, p.z + 0.25),
                                     rot=rot, scale=TOWER_SCALE, coll=coll))


def place_enemies(lib, coll):
    """The captured enemies, by their distance along the road, on the merged ground's height, facing the way
    they walk. The game spreads each a few px off the centre line (by id); these stand on it."""
    for e in SETUP["enemies"]:
        pt, dv = R.point_at(e["distance"])
        h = R.height_at(*pt)
        FIGURES.append(lib.place(RIGS[e["type"]], B(pt[0], pt[1], h), rot=yaw(dv[0], dv[1]), scale=ENEMY_SCALE,
                                 coll=coll))
    return len(SETUP["enemies"])


def ground_plane(coll, gmat):
    """The low ground at 0 either side of the ravine, as two flat polygons (the grey board's way, mesh.ts).
    Round four laid a 32 px grid here: 48,000 triangles of flat ground."""
    x0, x1, y0, y1 = -2400, 3000, -2800, 2000
    rect = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]

    def clip(poly, keep):
        out = []
        for i in range(len(poly)):
            a, b = poly[i], poly[(i + 1) % len(poly)]
            ka, kb = keep(a), keep(b)
            if ka >= 0:
                out.append(a)
            if (ka >= 0) != (kb >= 0):
                t = ka / (ka - kb)
                out.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
        return out
    east = clip(rect, lambda p: p[0] + p[1] - (RAVINE[1] + 24))
    west = clip(rect, lambda p: (RAVINE[0] - 24) - (p[0] + p[1]))
    me = bpy.data.meshes.new("ground")
    verts, faces = [], []
    for poly in (east, west):
        base = len(verts)
        verts.extend(tuple(B(x, y)) for x, y in poly)
        faces.append(tuple(range(base, base + len(poly))))
    me.from_pydata(verts, [], faces)
    me.materials.append(gmat)
    ob = bpy.data.objects.new("ground", me)
    coll.objects.link(ob)


def glow_material():
    """A warm patch: emissive orange fading to nothing from the middle out, drawn
    over what is under it. SCOPE C4: no real point lights, glowing flames and
    warm patches."""
    m = bpy.data.materials.new("glow patch")
    m.use_nodes = True
    nt = m.node_tree
    nodes, links = nt.nodes, nt.links
    for n in list(nodes):
        nodes.remove(n)
    out = nodes.new("ShaderNodeOutputMaterial")
    coord = nodes.new("ShaderNodeTexCoord")
    length = nodes.new("ShaderNodeVectorMath")
    length.operation = "LENGTH"
    ramp = nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.0
    ramp.color_ramp.elements[0].color = (0.55, 0.55, 0.55, 1)
    ramp.color_ramp.elements[1].position = 1.0
    ramp.color_ramp.elements[1].color = (0, 0, 0, 1)
    ramp.color_ramp.interpolation = "EASE"
    emit = nodes.new("ShaderNodeEmission")
    emit.inputs["Color"].default_value = K.srgb("#FF9A40")
    emit.inputs["Strength"].default_value = 1.6
    clear = nodes.new("ShaderNodeBsdfTransparent")
    mix = nodes.new("ShaderNodeMixShader")
    links.new(coord.outputs["Object"], length.inputs[0])
    links.new(length.outputs["Value"], ramp.inputs["Fac"])
    links.new(ramp.outputs["Color"], mix.inputs["Fac"])
    links.new(clear.outputs[0], mix.inputs[1])
    links.new(emit.outputs[0], mix.inputs[2])
    links.new(mix.outputs[0], out.inputs["Surface"])
    m.surface_render_method = "BLENDED"
    m.use_transparent_shadow = True
    return m


def add_lights(scene):
    """Glow patches where round three had point lights: a disc on the stone under
    each lit brazier, an upright patch on each lit gate's face."""
    mat_ = glow_material()
    coll = bpy.data.collections.new("glow")
    scene.collection.children.link(coll)
    disc = K.Geo("glow disc")       # unit radius at the origin; each patch is a scaled copy
    disc.face([(math.cos(math.tau * k / 20), math.sin(math.tau * k / 20), 0) for k in range(20)], mat_)
    upright = K.Geo("glow upright")
    upright.face([(math.cos(math.tau * k / 20), 0, math.sin(math.tau * k / 20)) for k in range(20)], mat_)
    meshes = {"disc": disc.build(coll), "upright": upright.build(coll)}
    for o in meshes.values():
        o.hide_render = True
    for i, (p, power) in enumerate(LIGHTS):
        r = 1.1 * (power / 25) ** 0.5
        ob = bpy.data.objects.new(f"glow{i}", meshes["disc"].data)
        coll.objects.link(ob)
        ob.location = (p.x, p.y, p.z - 0.73)
        ob.scale = (r, r, 1)
    for i, (c, n, size) in enumerate(GATE_GLOW):
        ob = bpy.data.objects.new(f"gateglow{i}", meshes["upright"].data)
        coll.objects.link(ob)
        ob.location = c + Vector((n.x, n.y, 0)) * 0.08
        ob.rotation_euler = (0, 0, math.atan2(n.y, n.x) - math.pi / 2)
        ob.scale = (size, 1, size)


def build():
    K.reset()
    LIGHTS.clear()
    GATE_GLOW.clear()
    scene = bpy.context.scene
    lib = K.Library()
    for stem in ("pass-kit", "tower-guns", "tower-pots", "crew", "stoker", "longbow-archer", "musketeer", "goblin",
                 "troll", "shieldbearer", "wolf"):
        lib.load(stem)
    for name in list(lib.roots):
        if name.startswith("Platform") and name != "Platform":
            lib.roots["PlatformM"] = lib.roots.pop(name)
    coll = bpy.data.collections.new("scene")
    scene.collection.children.link(coll)
    rng = random.Random(32)
    place = lib.place

    def counted(name, *a, **kw):
        if TIER[0] is not None:
            USES[(TIER[0], "lib:" + name)] += 1
        ob = place(name, *a, **kw)
        ob["tier"] = -1 if TIER[0] is None else TIER[0]
        ob["piece"] = "lib:" + name
        for ch in ob.children_recursive:
            ch["tier"], ch["piece"] = ob["tier"], ob["piece"]
        return ob
    lib.place = counted
    gmat = ground_material(paint_ground())
    kit_coll = bpy.data.collections.new("kit")
    scene.collection.children.link(kit_coll)
    kit_coll.hide_render = True
    build_kit(kit_coll)
    for o in kit_coll.objects:
        o.hide_set(True)
    tier1, roads, marks, grass = K.Geo("tier1"), K.Geo("roads"), K.Geo("marks"), K.Geo("tufts")
    aboves = {n: K.Geo(f"tier{n}") for n in (2, 3, 4, 5)}
    mist = K.Geo("mist")
    SPRAY[:] = [glass("spray", "#F4F8FA", 0.16, emit=0.2)]
    MIST[:] = [glass("gorge", "#E2EAEE", 0.1)]
    TIER[0] = 1
    build_board(tier1, roads, marks, mist, lib, coll, rng, gmat)
    tiers_above(aboves, lib, coll, rng, turf=snow_turf())
    TIER[0] = 1
    ground_plane(coll, gmat)
    tufts(grass, 700, random.Random(63))
    # the gorge's mist: a pale sheet part way down
    mrng = random.Random(9)
    mid = (RAVINE[0] + RAVINE[1]) / 2
    for k in range(0):
        t = mrng.uniform(-700, 700)
        p = B(mid / 2 + t * R2 + mrng.uniform(-30, 30), mid / 2 - t * R2 + mrng.uniform(-30, 30))
        blob(mist, (p.x, p.y, DEEP - 0.2), mrng.uniform(0.9, 1.4), MIST[0], squash=0.4, seg=8, rings=4)
    strata(tier1)
    for n, g in aboves.items():
        strata(g, 8 + n)
    deepen(tier1)
    objs = {g.name: g.build(coll) for g in [tier1, roads, marks, grass, mist] + list(aboves.values())}
    scatter(lib, coll, random.Random(7))
    TIER[0] = 0
    mountains(lib, coll, FIRST, random.Random(11))
    TIER[0] = None
    for n in (1, 2, 3, 4, 5):
        objs[f"tier{n}"]["tier"] = n
    sight = check_sight(scene, [objs["marks"], objs["roads"], objs["mist"], objs["tufts"]])
    n_enemies = 0
    if OPTS["figures"]:
        place_towers(lib, coll)
        n_enemies = place_enemies(lib, coll)
    return scene, objs, sight, n_enemies, lib


def strata(geo, rng_seed=6):
    """Lay the granite in level beds, as the Pass's rock is: faces take a
    light, middling or dark tone by height, a little uneven."""
    rock = {K.mat(c) for c in K.GRANITE + GORGE}
    beds = ("#7D838B", "#6B7179", "#737981", "#5E646D", "#868B92", "#666C75")
    rng = random.Random(rng_seed)
    for i, f in enumerate(geo.faces):
        if geo.mats[geo.fmat[i]] not in rock:
            continue
        z = sum(geo.verts[v].z for v in f) / len(f)
        if z < -0.4:
            continue
        k = int(math.floor((z + 0.15 * math.sin(geo.verts[f[0]].x * 0.7)) / 0.42))
        geo.fmat[i] = geo._m(beds[k % len(beds)] if rng.random() > 0.15 else rng.choice(beds))


def deepen(geo):
    """Darken and cool the ravine's rock as it goes down, so the drop reads as deep."""
    gorge = {K.mat(c) for c in GORGE}
    bands = ((-0.4, ("#4E545D", "#474D56", "#535962")), (-1.4, ("#41474F", "#3B4149", "#454B53")),
             (-2.4, ("#343A42", "#30363E", "#373D45")))
    rng = random.Random(4)
    for i, f in enumerate(geo.faces):
        if geo.mats[geo.fmat[i]] not in gorge:
            continue
        z = sum(geo.verts[v].z for v in f) / len(f)
        for top, cols in bands[::-1]:
            if z < top:
                geo.fmat[i] = geo._m(rng.choice(cols))
                break


# ---------------------------------------------------------------- the game's cameras


def eye_of(view):
    p = view["spec"]["position"]
    return (p["x"], p["y"], p["z"])


def project(view, x, y, h):
    """camera.ts BoardCamera.project(), into page px: the game's own formula, with the view rect the game
    measured on the page (frames.json)."""
    sp = view["spec"]
    o = (sp["position"]["x"], sp["position"]["y"], sp["position"]["z"])
    t = (sp["target"]["x"], sp["target"]["y"], sp["target"]["z"])

    def unit(v):
        n = math.sqrt(sum(c * c for c in v))
        return tuple(c / n for c in v)

    def cross(a, b):
        return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])
    f = unit(tuple(t[i] - o[i] for i in range(3)))
    r = unit(cross(f, (0, 1, 0)))
    u = cross(r, f)
    tan = math.tan(math.radians(sp["fov"]) / 2)
    v = view["view"]
    aspect = v["width"] / v["height"]
    d = (x - o[0], h - o[1], y - o[2])
    depth = sum(d[i] * f[i] for i in range(3))
    nx = sum(d[i] * r[i] for i in range(3)) / (depth * tan * aspect)
    ny = sum(d[i] * u[i] for i in range(3)) / (depth * tan)
    return (v["x"] + (nx + 1) / 2 * v["width"], v["y"] + (1 - ny) / 2 * v["height"])


def game_camera(scene, name, view, k):
    """A Blender camera that draws the whole page (k times its CSS px) exactly as the game's camera draws its
    view rect: the same position, target and lens over the view rect's height, shifted so the view rect falls
    where the game puts it on the page."""
    sp = view["spec"]
    W, H = view["page"]["width"] * k, view["page"]["height"] * k
    v = view["view"]
    vh = v["height"] * k
    cx, cy = (v["x"] + v["width"] / 2) * k, (v["y"] + v["height"] / 2) * k
    cd = bpy.data.cameras.new(name)
    cd.sensor_fit = "VERTICAL"
    cd.sensor_height = 24.0
    cd.sensor_width = 24.0 * W / H
    tan_v = math.tan(math.radians(sp["fov"]) / 2) * H / vh
    cd.lens = cd.sensor_height / (2 * tan_v)
    # with the sensor fitted to the height, Blender's lens shift is in units of the picture's height
    cd.shift_x = (W / 2 - cx) / H
    cd.shift_y = (cy - H / 2) / H
    cd.clip_start, cd.clip_end = 0.5, 400
    ob = bpy.data.objects.new(name, cd)
    scene.collection.objects.link(ob)
    pos, tgt = sp["position"], sp["target"]
    p, t = B(pos["x"], pos["z"], pos["y"]), B(tgt["x"], tgt["z"], tgt["y"])
    ob.location = p
    ob.rotation_euler = (t - p).to_track_quat("-Z", "Y").to_euler()
    return ob, int(round(W)), int(round(H))


def camera_error(scene, cam, view, W, H):
    """Largest distance, in page px, between where Blender's camera and the game's formula put board points."""
    from bpy_extras.object_utils import world_to_camera_view
    scene.render.resolution_x, scene.render.resolution_y = W, H
    scene.render.resolution_percentage = 100
    bpy.context.view_layer.update()
    k = W / view["page"]["width"]
    worst = 0.0
    for x, y, h in ((0, 0, 0), (960, 0, 0), (0, 480, 0), (960, 480, 0), (452, 104, 48), (912, 464, 0), (400, 208, 118)):
        c = world_to_camera_view(scene, cam, B(x, y, h))
        bx, by = c.x * W / k, (1 - c.y) * H / k
        gx, gy = project(view, x, y, h)
        worst = max(worst, math.hypot(bx - gx, by - gy))
    return worst


def covered(view, name, px, py):
    """Is page point (px, py) off the 3D picture or under one of the interface's plates?"""
    c = view["canvas3d"]
    if not (c["x"] <= px <= c["x"] + c["width"] and c["y"] <= py <= c["y"] + c["height"]):
        return "off the 3D picture"
    for key, r in view["ui"].items():
        if key in ("gold",) or key.startswith("bar:") or key in ("startWave", "speed", "special", "mute", "pause"):
            if name == "sideways":
                continue   # inside the plates listed separately
        if name == "upright" and key != "gate":
            continue       # upright, the header and the dock are outside the 3D picture; the gate plate is over it
        if r["x"] <= px <= r["x"] + r["width"] and r["y"] <= py <= r["y"] + r["height"]:
            return key
    return None


def build_grey(coll):
    """The merged grey board itself (mesh.ts citadelMeshes, from relief31.py): the ground's regions, the
    ramps, every block and the bridge's piers, as one hidden mesh. The sight checks cast the same rays at it
    as at the art, so the two are compared the same way."""
    g = K.Geo("grey")
    FAR = (-3000, 4000, -3000, 3000)

    def clip(poly, keep):
        out = []
        for i in range(len(poly)):
            a, b = poly[i], poly[(i + 1) % len(poly)]
            ka, kb = keep(a), keep(b)
            if ka >= 0:
                out.append(a)
            if (ka >= 0) != (kb >= 0):
                t = ka / (ka - kb)
                out.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
        return out

    def rect(x0, y0, x1, y1):
        return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
    ALL = rect(FAR[0], FAR[2], FAR[1], FAR[3])
    at_least = lambda v: (lambda p: p[0] + p[1] - v)
    below = lambda v: (lambda p: v - (p[0] + p[1]))
    east = lambda poly: clip(poly, at_least(RAVINE[1]))
    regions = [
        (clip(ALL, below(R.TIER_TWO["edge"])), R.TIER_TWO["top"]),
        (clip(clip(ALL, at_least(R.TIER_TWO["edge"])), below(RAVINE[0])), PLATEAU),
        (east(ALL), 0),
        (east([(540, 262), (FAR[1], 262), (FAR[1], 386), (584, 386), (584, 340), (540, 340)]), T1),
        (east(rect(852, 238, 904, 290)), T1),
        (east([(548, FAR[2]), (FAR[1], FAR[2]), (FAR[1], 262), (904, 262), (904, 238), (852, 238), (852, 290),
               (548, 290)]), T2),
    ]

    def prism(pts, bottom, top):
        lo = [tuple(B(x, y, bottom)) for x, y in pts]
        hi = [tuple(B(x, y, top)) for x, y in pts]
        n = len(pts)
        for i in range(n):
            j = (i + 1) % n
            g.face([lo[i], lo[j], hi[j], hi[i]], "#888888")
        g.face(hi, "#999999")
    g.face([tuple(B(x, y, R.DEEP)) for x, y in ALL], "#555555")
    for poly, top in regions:
        if len(poly) >= 3:
            prism(poly, R.DEEP, top)
    for r in R.RAMPS:
        (ax, ay), (bx, by) = r["a"], r["b"]
        ln = math.hypot(bx - ax, by - ay)
        nx, ny = -(by - ay) / ln * r["width"] / 2, (bx - ax) / ln * r["width"] / 2
        al, ar = B(ax + nx, ay + ny, r["h0"]), B(ax - nx, ay - ny, r["h0"])
        bl, br = B(bx + nx, by + ny, r["h1"]), B(bx - nx, by - ny, r["h1"])
        g.face([tuple(al), tuple(bl), tuple(br), tuple(ar)], "#999999")
        dn = lambda v: (v.x, v.y, r["h0"] / CELL - 1 / CELL)
        g.face([dn(al), dn(bl), tuple(bl), tuple(al)], "#888888")
        g.face([dn(ar), dn(br), tuple(br), tuple(ar)], "#888888")
        g.face([dn(bl), dn(br), tuple(br), tuple(bl)], "#888888")

    def outline(b):
        if b["kind"] == "poly":
            return list(b["poly"])
        if b["kind"] == "disc":
            return [(b["c"][0] + b["hu"] * math.cos(i / 20 * math.tau), b["c"][1] + b["hu"] * math.sin(i / 20 * math.tau))
                    for i in range(20)]
        u = b["u"]
        f = (-u[1], u[0])
        return [(b["c"][0] + u[0] * b["hu"] * su + f[0] * b["hf"] * sf, b["c"][1] + u[1] * b["hu"] * su + f[1] * b["hf"] * sf)
                for su, sf in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    for b in R.BLOCKS:
        prism(outline(b), b["bottom"], b["top"])
    d = R.dir_of(R.HEAD, R.FOOT)
    for c in R.PIERS:
        prism(outline(dict(kind="box", c=c, hu=7, hf=0.85 * CELL, u=d)), R.DEEP, PLATEAU - 12)
    ob = g.build(coll)
    ob.hide_render = True
    ob.hide_set(True)
    return ob


def check_sight(scene, skip):
    """For each game camera, the same rays cast at the art and at the merged grey board (build_grey): from
    each sample, 1 px over its ground, to the camera; anything in the way hides it. Figures, the road
    ribbons, cell marks and tufts do not count. Also whether the sample is on the 3D picture and clear of the
    interface's plates (the game's own projection, camera.ts)."""
    grey = build_grey(bpy.context.scene.collection)
    scenery = [o for o in scene.objects if o.visible_get() and o not in skip]
    for o in skip:
        o.hide_set(True)

    def show(which):
        for o in scenery:
            o.hide_set(which == "grey")
        grey.hide_set(which != "grey")
        bpy.context.view_layer.update()
        return bpy.context.evaluated_depsgraph_get()
    out = {}
    for name in ("upright", "sideways"):
        view = FRAMES[name]
        cam = eye_of(view)
        eye = B(cam[0], cam[2], cam[1])
        dgs = {}

        def seen(which, x, y, h, why=None):
            p = B(x, y, h + 1)
            d = eye - p
            hit, _loc, _n, _i, ob, _m = scene.ray_cast(dgs[which], p + d.normalized() * 0.01, d.normalized(),
                                                       distance=d.length)
            if hit and why is not None:
                key = ob.name.split(".")[0]
                why[key] = why.get(key, 0) + 1
            return not hit

        def samples():
            cells = []
            for c, h, high, where in R.CELLS:
                pts = [(c[0] * CELL + 2 + i * 4, c[1] * CELL + 2 + j * 4) for i in range(8) for j in range(8)]
                # only the cell's top: where a bastion or the crag is smaller than its cell, the rest is lower ground
                pts = [q for q in pts if abs(R.height_at(*q) - h) < 0.5]
                cells.append((c, h, where, pts))
            road = [(d, p, R.height_at(*p)) for d, p in R.road_samples(4.0, 0.0, R.GATE_DIST)]
            yard = [(d, p, PLATEAU) for d, p in R.yard_samples()]
            return cells, road, yard
        cells, road, yard = samples()
        res = {"cells": {}}
        runs = {}
        for which in ("art", "grey"):
            dgs[which] = show(which)
            rc = {}
            for c, h, where, pts in cells:
                why = {}
                rc[str(c)] = (sum(seen(which, x, y, h, why) for x, y in pts), why)
            rr = {}
            rr["road"] = [round(d) for d, p, h in road if not seen(which, p[0], p[1], h)]
            rr["deck"] = sum(seen(which, p[0], p[1], h) for d, p, h in road if RAVINE[0] <= p[0] + p[1] <= RAVINE[1])
            why = {}
            rr["yard"] = [round(d, 1) for d, p, h in yard if not seen(which, p[0], p[1], h, why)]
            rr["yard_why"] = why
            runs[which] = (rc, rr)
        for c, h, where, pts in cells:
            cov = sorted({covered(view, name, *project(view, x, y, h)) for x, y in pts} - {None})
            res["cells"][str(c)] = dict(where=where, of=len(pts), art=runs["art"][0][str(c)][0],
                                        grey=runs["grey"][0][str(c)][0], art_blockers=runs["art"][0][str(c)][1],
                                        covered_by=cov)
        deck = sum(1 for d, p, h in road if RAVINE[0] <= p[0] + p[1] <= RAVINE[1])
        res["road_to_gate"] = dict(samples=len(road), art_hidden=runs["art"][1]["road"], grey_hidden=runs["grey"][1]["road"],
                                   covered=[round(d) for d, p, h in road if covered(view, name, *project(view, p[0], p[1], h))])
        res["bridge_deck"] = dict(samples=deck, art_seen=runs["art"][1]["deck"], grey_seen=runs["grey"][1]["deck"])
        a_h, g_h = runs["art"][1]["yard"], runs["grey"][1]["yard"]
        res["yard"] = dict(samples=len(yard), art_hidden=len(a_h), grey_hidden=len(g_h),
                           art_seen_from=max(a_h) if a_h else 0, grey_seen_from=max(g_h) if g_h else 0,
                           art_passage_seen_to=min(a_h) if a_h else None, grey_passage_seen_to=min(g_h) if g_h else None,
                           relief_port_seen_from=max([d for d, p in R.yard_samples() if not R.seen_grey(cam, p)] or [0]),
                           art_blockers=runs["art"][1]["yard_why"], art_hidden_d=a_h, grey_hidden_d=g_h,
                           covered=[round(d, 1) for d, p, h in yard if covered(view, name, *project(view, p[0], p[1], h))])
        show("art")
        res["pieces_seen"] = pieces_seen(scene, view, name)
        out[name] = res
    for o in scenery:
        o.hide_set(False)
    for o in skip:
        o.hide_set(False)
    grey.hide_set(True)
    bpy.context.view_layer.update()
    return out


def game_ray(view, px, py):
    """camera.ts BoardCamera.ray(): the direction (x, up, y) from the camera through page point (px, py)."""
    sp = view["spec"]
    o = (sp["position"]["x"], sp["position"]["y"], sp["position"]["z"])
    t = (sp["target"]["x"], sp["target"]["y"], sp["target"]["z"])

    def unit(v):
        n = math.sqrt(sum(c * c for c in v))
        return tuple(c / n for c in v)

    def cross(a, b):
        return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])
    f = unit(tuple(t[i] - o[i] for i in range(3)))
    r = unit(cross(f, (0, 1, 0)))
    u = cross(r, f)
    tan = math.tan(math.radians(sp["fov"]) / 2)
    v = view["view"]
    nx = (px - v["x"]) / v["width"] * 2 - 1
    ny = 1 - (py - v["y"]) / v["height"] * 2
    kx, ky = nx * tan * v["width"] / v["height"], ny * tan
    return tuple(f[i] + r[i] * kx + u[i] * ky for i in range(3))


def pieces_seen(scene, view, name, step=3.0):
    """Which pieces the player actually sees: a ray from the camera through every `step` page px of the 3D
    picture not under a plate; the first piece each meets (figures, cell marks and road ribbons left out)."""
    dg = bpy.context.evaluated_depsgraph_get()
    cam = eye_of(view)
    eye = B(cam[0], cam[2], cam[1])
    c = view["canvas3d"]
    seen = {}
    rays = 0
    y = c["y"] + step / 2
    while y < c["y"] + c["height"]:
        x = c["x"] + step / 2
        while x < c["x"] + c["width"]:
            if covered(view, name, x, y) is None:
                d = game_ray(view, x, y)
                dv = Vector((d[0], -d[2], d[1])).normalized()
                hit, _loc, _n, _i, ob, _m = scene.ray_cast(dg, eye, dv, distance=1000)
                rays += 1
                if hit:
                    o = ob
                    while o is not None and "piece" not in o and "tier" not in o:
                        o = o.parent
                    key = (f'{o.get("tier", 1)}:{o["piece"]}' if o is not None and "piece" in o else
                           f'{(o or ob).get("tier", 1)}:own:{(o or ob).name.split(".")[0]}')
                    seen[key] = seen.get(key, 0) + 1
            x += step
        y += step
    return dict(rays=rays, step_page_px=step, hits=dict(sorted(seen.items(), key=lambda t: -t[1])))


def tris_in_view(scene, cam, view, W, H):
    """Triangles three.js would draw from this camera: every mesh whose bounds reach into the 3D picture
    (frustum culling by object), split into scenery and figures."""
    from bpy_extras.object_utils import world_to_camera_view
    scene.render.resolution_x, scene.render.resolution_y = W, H
    bpy.context.view_layer.update()
    c = view["canvas3d"]
    pw, ph = view["page"]["width"], view["page"]["height"]
    x0, x1 = c["x"] / pw, (c["x"] + c["width"]) / pw
    y0, y1 = 1 - (c["y"] + c["height"]) / ph, 1 - c["y"] / ph
    fig = {}
    for f in FIGURES:
        fig[f.name] = f.name
        for ch in f.children_recursive:
            fig[ch.name] = f.name
    dg = bpy.context.evaluated_depsgraph_get()
    out = dict(scenery=0, figures=0, scenery_total=0, by_tier={}, pieces_in_view={})
    for ob in scene.objects:
        if ob.type != "MESH" or ob.hide_render or not ob.visible_get():
            continue
        if any(col.hide_render for col in ob.users_collection):
            continue
        ev = ob.evaluated_get(dg)
        me = ev.to_mesh()
        n = sum(len(p.vertices) - 2 for p in me.polygons)
        ev.to_mesh_clear()
        is_fig = ob.name in fig
        if not is_fig:
            out["scenery_total"] += n
        pts = [world_to_camera_view(scene, cam, ob.matrix_world @ Vector(b)) for b in ob.bound_box]
        if all(p.z > 0 for p in pts):
            xs, ys = [p.x for p in pts], [p.y for p in pts]
            if max(xs) < x0 or min(xs) > x1 or max(ys) < y0 or min(ys) > y1:
                continue
        elif all(p.z <= 0 for p in pts):
            continue
        if is_fig:
            out["figures"] += n
            root = fig[ob.name]
            out.setdefault("figure_tris", {})[root] = out.get("figure_tris", {}).get(root, 0) + n
        else:
            out["scenery"] += n
            t = ob.get("tier", 1)
            out["by_tier"][str(t)] = out["by_tier"].get(str(t), 0) + n
            key = f'{t}:{ob["piece"]}' if "piece" in ob else f'{t}:own:{ob.name}'
            if "piece" in ob:
                out["pieces_in_view"][key] = out["pieces_in_view"].get(key, 0) + 1
            out.setdefault("tris_by_piece", {})[key] = out.get("tris_by_piece", {}).get(key, 0) + n
    return out


def export_bytes(objs, out):
    """Bytes of a GLB of these objects as the game's kits are exported
    (scripts/art/m60_meadow_kit.py): one material, flat colours as a corner
    colour attribute, normals, no texture coordinates."""
    kit_mat = bpy.data.materials.get("kit paint")
    if kit_mat is None:
        kit_mat = bpy.data.materials.new("kit paint")
        kit_mat.use_nodes = True
        nodes, links = kit_mat.node_tree.nodes, kit_mat.node_tree.links
        paint = nodes.new("ShaderNodeVertexColor")
        paint.layer_name = "Col"
        links.new(paint.outputs["Color"], nodes["Principled BSDF"].inputs["Base Color"])
    temps = []
    for o in objs:
        me = o.data.copy()
        cols = []
        for m in me.materials:
            c = (0.5, 0.5, 0.5, 1.0)
            if m and m.use_nodes and "Principled BSDF" in m.node_tree.nodes:
                inp = m.node_tree.nodes["Principled BSDF"].inputs["Base Color"]
                if not inp.is_linked:
                    c = tuple(inp.default_value)
            cols.append(c)
        cols = np.array(cols or [(0.5, 0.5, 0.5, 1.0)], dtype=np.float32)
        mi = np.zeros(len(me.polygons), dtype=np.int32)
        me.polygons.foreach_get("material_index", mi)
        tot = np.zeros(len(me.polygons), dtype=np.int32)
        me.polygons.foreach_get("loop_total", tot)
        per_loop = np.repeat(cols[np.minimum(mi, len(cols) - 1)], tot, axis=0)
        layer = me.color_attributes.new("Col", "FLOAT_COLOR", "CORNER")
        layer.data.foreach_set("color", per_loop.ravel())
        me.color_attributes.active_color = layer
        me.color_attributes.render_color_index = me.color_attributes.find("Col")
        me.materials.clear()
        me.materials.append(kit_mat)
        t = bpy.data.objects.new(o.name + " export", me)
        bpy.context.scene.collection.objects.link(t)
        t.matrix_world = o.matrix_world
        temps.append(t)
    for o in bpy.context.scene.objects:
        o.select_set(False)
    for t in temps:
        t.hide_set(False)
        t.select_set(True)
    bpy.context.view_layer.objects.active = temps[0]
    bpy.ops.export_scene.gltf(
        filepath=str(out), export_format="GLB", use_selection=True, export_yup=True, export_apply=False,
        export_normals=True, export_texcoords=False, export_tangents=False, export_materials="EXPORT",
        export_vertex_color="MATERIAL", export_all_vertex_colors=False, export_attributes=False,
        export_cameras=False, export_lights=False, export_animations=False, export_skins=False, export_morph=False,
        export_extras=False, export_draco_mesh_compression_enable=False)
    size = out.stat().st_size
    out.unlink()
    for t in temps:
        me = t.data
        bpy.data.objects.remove(t, do_unlink=True)
        bpy.data.meshes.remove(me)
    return size


def library_bytes(lib, name, out):
    """Bytes of one Pass kit piece, exported the same way, to price copying it."""
    root = lib.roots[name]
    meshes = [root] + [c for c in root.children_recursive if c.type == "MESH"]
    meshes = [m for m in meshes if m.type == "MESH"]
    return export_bytes(meshes, out), sum(sum(len(p.vertices) - 2 for p in m.data.polygons) for m in meshes)


def costs(objs, lib, out):
    """Bytes and triangles, measured as round four measured them (export_bytes): each kit piece once; each
    tier's own geometry; each Pass kit piece used, re-exported alone."""
    kb = lambda o, tag: export_bytes(o, out / f"{tag}.glb")
    pieces = {name: dict(tris=ob["tris"], bytes=kb([ob], name)) for name, ob in KIT.items()}
    uses = {}
    for (tier, name), n in sorted(USES.items(), key=lambda t: (t[0][0], t[0][1])):
        uses.setdefault(f"tier{tier}", {})[name] = n
    own = {f"tier{n}": dict(tris=objs[f"tier{n}"]["tris"], bytes=kb([objs[f"tier{n}"]], f"own{n}"))
           for n in (1, 2, 3, 4, 5)}
    lib_used = sorted({name[4:] for (_, name) in USES if name.startswith("lib:") and name[4:] in lib.roots})
    lib_cost = {}
    for name in lib_used:
        b_, t_ = library_bytes(lib, name, out / f"lib-{name}.glb")
        lib_cost[name] = dict(tris=t_, bytes=b_)
    return dict(tier1_parts=PARTS, kit_pieces=pieces, uses=uses, own=own, pass_kit_pieces=lib_cost,
                tufts_tris=objs["tufts"]["tris"])


def render(scene, cam, path, w, h, haze):
    K.render_setup(scene, w, h)
    if scene.world is None:
        K.light_and_world(scene)
    # the game's haze (CameraSpec.haze), px from the camera, in Blender units
    scene.world.mist_settings.start = haze["near"] / CELL
    scene.world.mist_settings.depth = (haze["far"] - haze["near"]) / CELL
    scene.camera = cam
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)


def main():
    argv = sys.argv[sys.argv.index("--") + 1:]
    out = Path(argv[0])
    out.mkdir(parents=True, exist_ok=True)
    only = argv[argv.index("--only") + 1] if "--only" in argv else None
    k = float(argv[argv.index("--scale") + 1]) if "--scale" in argv else 2.0
    OPTS["figures"] = "--no-figures" not in argv
    OPTS["look"] = argv[argv.index("--look") + 1] if "--look" in argv else "a"
    if "--roofs" in argv:
        OPTS["roofs"] = True
    if "--crest" in argv:
        OPTS["crest"] = argv[argv.index("--crest") + 1]
    tag = argv[argv.index("--tag") + 1] if "--tag" in argv else "r5"
    print("RELIEF", R.relief_check())
    scene, objs, sight, n_enemies, lib = build()
    cams = {}
    for name in ("upright", "sideways"):
        cam, W, H = game_camera(scene, name, FRAMES[name], k)
        cams[name] = (cam, W, H)
    result = dict(options=dict(OPTS), sight=sight, enemies_shown=n_enemies,
                  camera_error_page_px={n: round(camera_error(scene, *cams[n][:1], FRAMES[n], *cams[n][1:]), 3)
                                        for n in cams},
                  tris={n: tris_in_view(scene, cams[n][0], FRAMES[n], *cams[n][1:]) for n in cams})
    if "--costs" in argv:
        result["costs"] = costs(objs, lib, out)
    (out / f"{tag}.json").write_text(json.dumps(result, indent=2))
    print("RESULT", json.dumps({kk: v for kk, v in result.items() if kk != "sight"}))
    for name in ("upright", "sideways"):
        if only in (None, name):
            cam, W, H = cams[name]
            render(scene, cam, out / f"{tag}-{name}-{W}x{H}.png", W, H, FRAMES[name]["spec"]["haze"])
    if "--wide" in argv:
        cam = K.camera(scene, "wide", (1700, 1350, 1750), (-180, 170, -330), 42, "HORIZONTAL", 1920, 1080, clip=900)
        render(scene, cam, out / f"{tag}-wide-1920x1080.png", 1920, 1080, dict(near=3200, far=4800))


if __name__ == "__main__":
    main()
