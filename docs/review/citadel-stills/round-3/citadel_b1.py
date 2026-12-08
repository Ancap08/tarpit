"""Round three of the citadel stills: B1, a quality pass on one design.

The switchbacks, then a long stone bridge on tall arches over a deep ravine to
the gate in the castle wall; B2's snowy crag behind the top road leg; one
stepped waterfall from a culvert under the wall into a rock basin and on down
into the gorge; a painted ground (worn road edges, patches, stones, snow
drifts) and grass tufts in the manner of the shipped boards.

Run from the repo root (OUT is a scratch folder for the PNGs and costs.json):

  B=/Applications/Blender.app/Contents/MacOS/Blender
  $B -b --factory-startup -P docs/review/citadel-stills/round-3/citadel_b1.py -- OUT [--wide] [--only land|port|none] [--widecam x,up,y,tx,tup,ty,fov]

Builds on round one's kit (../stills_kit.py), unchanged. Layouts are in sim px
(x east, y south, h up; the board is 960 x 480). Figures face the way the game
turns them (yawTo in src/game/look3d/figures.ts).
"""

import json
import math
import random
import sys
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Vector

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
import stills_kit as K  # noqa: E402
from stills_kit import B, CELL  # noqa: E402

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

# The road: two switchbacks up the terraces, the top leg west, the bridge to the
# gate, then the yard to the foot of tier two's ramp. Heights in px.
PATH = [(1000, 424, 0), (600, 424, 0), (566, 410, 0), (556, 384, 4), (560, 344, T1), (596, 320, T1),
        (842, 320, T1), (872, 302, T1), (880, 276, T1 + 4), (872, 236, T2), (848, 222, T2), (590, 222, T2),
        (452, 104, T2), (384, 68, T2), (290, 44, T2), (180, 34, T2)]
ROAD_IN = [(1160, 424, 0)] + PATH          # with the camp's end carried off the board
GATE = (452, 104)
HEAD = (590, 222)                           # the bridgehead on the top terrace
HIGH = {(12, 6): PLATEAU + 1.6 * CELL, (17, 1): PLATEAU + 1.6 * CELL, (29, 6): T2 + 0.9 * CELL, (14, 12): 1.0 * CELL}
GROUND = {(20, 11): T1, (25, 11): T1, (19, 8): T2, (24, 8): T2, (22, 14): 0, (28, 14): 0}
FALL = (330, 282)                           # the waterfall's lip, on the plateau edge
CRAG = (838, 28)                            # B2's snowy crag, behind the top leg
FIRST = (200, -70)                          # centre of tier two's front edge
LIGHTS = []                                 # warm brazier lights: (Blender point, power)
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
    return path_len(PATH[:PATH.index((*GATE, T2)) + 1])


def centre(c):
    return ((c[0] + .5) * CELL, (c[1] + .5) * CELL)


def height(x, y):
    """Ground height in px at a sim point; None inside the ravine."""
    s = x + y
    if RAVINE[0] <= s <= RAVINE[1]:
        return None
    if s < RAVINE[0]:
        return PLATEAU
    if 852 <= x <= 904 and 238 <= y < 290:
        return T1     # the notch the upper ramp climbs in
    if (x >= 548 and y < 262) or (548 <= x <= 900 and y < 290):
        return T2
    if x >= 540 and 262 <= y < 386 and not (x < 584 and y > 340):
        return T1
    return 0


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
    geo.disc((c[0], c[1], z + 0.37), 0.29, K.mat("#FF7A30", emit=3.0), sides=8)
    for (dx, dy, r, h, col) in ((0, 0, 0.19, 0.36, FIRE[0]), (0.07, 0.03, 0.1, 0.26, FIRE[1]),
                                (-0.08, 0.04, 0.09, 0.22, FIRE[1])):
        geo.cone((c[0] + dx, c[1] + dy), r, h, 5, K.mat(col, emit=4.0), z0=z + 0.33)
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
          light=True):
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
    # the battered foot
    wedge(geo, a - dn * thick * 0.3 + n * thick / 2, b + dn * thick * 0.3 + n * thick / 2, n, 0.28, z0 - 0.1, 0.75,
          0.1, K.MASONRY_DARK)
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
    geo.prism((c[0], c[1]), r * 1.12, 0.7, 14, K.MASONRY_DARK, z0=z0 - 0.15, r_top=r, top=False)
    geo.prism((c[0], c[1]), r, h, 14, col, top="#8E8A80", z0=z0, r_top=r * 0.96)
    geo.prism((c[0], c[1]), r * 1.0, 0.1, 14, K.MASONRY_DARK, z0=z0 + h - 0.3, top=False, r_top=r * 1.02)
    ring = [(c[0] + (r * 0.96 - 0.07) * math.cos(math.tau * (i + .5) / 14),
             c[1] + (r * 0.96 - 0.07) * math.sin(math.tau * (i + .5) / 14)) for i in range(14)]
    geo.merlons(ring, z0 + h, every=0.5, size=(0.18, 0.12, 0.16), colour=col, closed=True)
    f = Vector(toward).normalized()
    for ang in (-0.7, 0.0, 0.7):
        ca, sa = math.cos(ang), math.sin(ang)
        dv = Vector((f.x * ca - f.y * sa, f.x * sa + f.y * ca))
        o = Vector((c[0] + dv.x * r, c[1] + dv.y * r, z0))
        quad_on(geo, o, Vector((-dv.y, dv.x, 0)), Vector((0, 0, 1)), Vector((dv.x, dv.y, 0)), -0.045, 0.045,
                h * 0.35, h * 0.35 + 0.4, K.VOID, off=0.02)


def gatehouse3(geo, c, facing, z0, s, rng, light=False):
    """Twin drum towers, a block with an oversailing parapet on corbels, a
    stone arch with a lowered portcullis, and two long banners."""
    fx, fy = math.cos(facing), math.sin(facing)
    sx, sy = -fy, fx
    f2, s2 = Vector((fx, fy)), Vector((sx, sy))
    rot = facing + math.pi / 2
    Wd, D, Hh = 1.7 * s, 1.5 * s, 2.5 * s
    geo.box((c[0], c[1], z0 - 0.1), (Wd + 0.3, D + 0.3, 0.5), rot, K.MASONRY_DARK)
    geo.box((c[0], c[1], z0), (Wd, D, Hh), rot, K.MASONRY[1], top=K.CAP)
    # the parapet oversailing the front on a row of corbels
    pc = Vector(c) + f2 * (D / 2 + 0.1)
    geo.box((pc.x, pc.y, z0 + Hh - 0.15), (Wd + 0.1, 0.42, 0.5), rot, K.MASONRY[2], top=K.CAP)
    for k in range(7):
        u = (k - 3) * (Wd / 7)
        q = Vector(c) + f2 * (D / 2 + 0.06) + s2 * u
        geo.box((q.x, q.y, z0 + Hh - 0.42), (0.14, 0.26, 0.28), rot, K.MASONRY_DARK)
    geo.merlons([tuple(pc + f2 * 0.12 - s2 * (Wd / 2)), tuple(pc + f2 * 0.12 + s2 * (Wd / 2))], z0 + Hh + 0.35,
                every=0.42, size=(0.24, 0.18, 0.26), colour=K.MASONRY[2])
    front = Vector(c) + f2 * (D / 2)
    up = Vector((0, 0, 1))
    S3, F3 = Vector((sx, sy, 0)), Vector((fx, fy, 0))
    o = Vector((front.x, front.y, z0))
    w, hh = 0.95 * s, 1.35 * s
    r = w / 2

    def face_pts(pts, off):
        return [tuple(o + S3 * u + up * v + F3 * off) for (u, v) in pts]

    spring = hh - r
    # the stone ring round the arch, then the dark passage, then the portcullis
    ring_o = [(-r - 0.2, 0)] + [((r + 0.2) * math.cos(math.pi - math.pi * i / 10),
                                 spring + (r + 0.2) * math.sin(math.pi - math.pi * i / 10)) for i in range(11)] + [(r + 0.2, 0)]
    geo.face(face_pts(ring_o, 0.02), K.CAP)
    inner = [(-r, 0)] + [(r * math.cos(math.pi - math.pi * i / 10), spring + r * math.sin(math.pi - math.pi * i / 10))
                         for i in range(11)] + [(r, 0)]
    geo.face(face_pts(inner, 0.03), K.VOID)
    for k in range(7):
        u = -r + (k + 0.5) * (2 * r / 7)
        top = spring + math.sqrt(max(0, r * r - u * u))
        geo.face(face_pts([(u - 0.035, 0.12), (u + 0.035, 0.12), (u + 0.035, top), (u - 0.035, top)], 0.05), K.IRON)
        geo.face(face_pts([(u - 0.035, 0.12), (u + 0.035, 0.12), (u, 0.0)], 0.05), K.IRON)
    for v in (0.35, 0.75, 1.15, 1.55):
        v = v * s
        if v > spring + r - 0.05:
            continue
        half = r if v <= spring else math.sqrt(max(0, r * r - (v - spring) ** 2))
        geo.face(face_pts([(-half, v), (half, v), (half, v + 0.06), (-half, v + 0.06)], 0.055), K.IRON)
    # arrow slits over the arch and banners either side
    for u in (-0.35 * s, 0.35 * s):
        geo.face(face_pts([(u - 0.045, hh + 0.35), (u + 0.045, hh + 0.35), (u + 0.045, hh + 0.85), (u - 0.045, hh + 0.85)],
                          0.02), K.VOID)
    geo.face(face_pts([(-0.32, hh + 0.42), (0.32, hh + 0.42), (0.32, hh + 1.05), (-0.32, hh + 1.05)], 0.025), K.BLUE)
    geo.face(face_pts([(-0.1, hh + 0.62), (0.1, hh + 0.62), (0.1, hh + 0.84), (-0.1, hh + 0.84)], 0.03), K.GOLD)
    # cressets either side of the arch: fire on iron brackets, a warm light on the gate
    for side in (-1, 1):
        q = front + f2 * 0.3 + s2 * side * (r + 0.42)
        geo.box((q.x - f2.x * 0.12, q.y - f2.y * 0.12, z0 + 1.05 * s), (0.2, 0.4, 0.14), rot, K.IRON)
        brazier(geo, (q.x, q.y), z0 + 1.05 * s - 0.2, light=light, power=20)
    for side in (-1, 1):
        tc = (c[0] + sx * side * 1.05 * s + fx * .09 * s, c[1] + sy * side * 1.05 * s + fy * .09 * s)
        drum3(geo, tc, 0.62 * s, 3.1 * s, z0, rng, roof=True, flag=K.BLUE if side < 0 else K.GOLD,
              slits_toward=(fx, fy))
        top = Vector((tc[0], tc[1], z0 + 2.95 * s)) + F3 * 0.62 * s * 0.98
        banner(geo, top, s2, f2, 0.62, 2.4)


def castle_line(geo, pts_sim, z_px, h, inside_sim, rng, trims, braziers=None, light=True, **kw):
    P = [B(*p).to_2d() for p in pts_sim]
    inside = B(*inside_sim).to_2d()
    z = z_px / CELL
    for i in range(len(P) - 1):
        a, b = P[i], P[i + 1]
        d = (b - a).normalized()
        a2, b2 = a + d * trims[i], b - d * trims[i + 1]
        wall3(geo, a2, b2, z, h, inside, rng, braziers=(braziers[i] if braziers else 0), light=light, **kw)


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
    pw = 0.44
    span = (ub - ua - 2 * pw) / 3
    zb = z_floor - 0.4
    crown = z_deck - 0.38
    outline = [(0, z_deck), (L, z_deck), (L, zb)]
    edges = [ub]
    piers = []
    for k in range(3, 0, -1):
        u1 = ua + k * span + (k - 1) * pw
        u0 = u1 - span
        r = span / 2
        spring = crown - r
        outline.append((u1, zb))
        outline.append((u1, spring))
        for i in range(1, 10):
            th = math.pi * i / 10
            outline.append((u0 + r + r * math.cos(th), spring + r * math.sin(th)))
        outline.append((u0, spring))
        outline.append((u0, zb))
        if k > 1:
            piers.append(u0 - pw / 2)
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
    # the deck's road
    K.road(geo, [(*head, z_deck * CELL), (*foot, z_deck * CELL)])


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
    for k in range(9):
        a = math.tau * k / 9 + rng.uniform(-.2, .2)
        p = pool + Vector((math.cos(a), math.sin(a))) * rng.uniform(1.25, 1.5)
        blob(geo, (p.x, p.y, zs - 0.05), rng.uniform(0.16, 0.3), rng.choice(K.GRANITE), squash=0.6, seg=5, rings=3)
    land = c + out * 1.7
    for k in range(10):
        p = land + side * rng.uniform(-0.75, 0.75) + out * rng.uniform(-0.25, 0.35)
        blob(geo, (p.x, p.y, zs - 0.02), rng.uniform(0.18, 0.36), K.mat(rng.choice((WATER_WHITE, "#FFFFFF")), emit=0.3),
             squash=0.65, seg=6, rings=3, turn=rng.random())
    # spray rising off the basin
    for k in range(3):
        p = land + side * rng.uniform(-0.6, 0.6) + out * rng.uniform(0.3, 0.9)
        blob(mist, (p.x, p.y, zs + 0.05 + k * 0.16), 0.4 + 0.08 * k, SPRAY[0], squash=0.6, seg=7, rings=4)
    # the lower fall: over the basin's front edge, wider and whiter, into the gorge
    lip2 = basin + out * 1.25 - side * 0.2
    fall_sheet(geo, lip2, out, side, zs + 0.02, DEEP + 0.2, 1.5, 2.2, 0.12, 0.95, rng, rows=7, cols=7, bulge=0.45,
               clear_top=0.1)
    low = lip2 + out * 0.9
    for k in range(7):
        p = low + side * rng.uniform(-0.9, 0.9) + out * rng.uniform(-0.2, 0.6)
        blob(geo, (p.x, p.y, DEEP + 0.15), rng.uniform(0.25, 0.45), K.mat(WATER_WHITE, emit=0.3), squash=0.6, seg=6, rings=3)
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


def tiers_above(geo, lib, coll, first, rng, start_h, base_h, turf):
    """Tiers two to five stepping up to the north-west: rock, detailed walls,
    gatehouses, houses and a ramp up each cliff; the keep on top."""
    widths = (26, 21, 16, 11)
    heights = (start_h, start_h + 3.4, start_h + 6.4, start_h + 9.0)
    depth, step = 9.0, 5.6
    prev = (None, base_h)
    for k in range(4):
        W, H = widths[k] * CELL, heights[k] * CELL
        c = frame(first, k * 1.0 * CELL, -k * step * CELL)
        pl = [frame(c, -W / 2, 0), frame(c, W / 2, 0), frame(c, W / 2 * 0.9, -depth * CELL * 2.2),
              frame(c, -W / 2 * 0.9, -depth * CELL * 2.2)]
        geo.rock([tuple(B(*p))[:2] for p in pl], 0, H / CELL, rng, top=turf, rings=5, jitter=0.45,
                 skirt=1.4 + 0.25 * H / CELL)
        z = H / CELL
        inset = -0.55 * CELL
        g = (0.22 if k % 2 == 0 else -0.22) * W
        inside = frame(c, 0, -4 * CELL)
        ends = [frame(c, -W / 2 + 18, inset), frame(c, g, inset), frame(c, W / 2 - 18, inset)]
        castle_line(geo, ends, H, 1.8 + 0.15 * k, inside, rng, trims=[0.6, 1.6 + 0.15 * k, 0.6], braziers=[2, 2],
                    light=False, slits=k < 2)
        for p in (ends[0], ends[2]):
            drum3(geo, B(*p).to_2d(), 0.8, 3.3 + 0.15 * k, z, rng, roof=True, flag=K.BLUE, slits_toward=(R2, -R2))
        for u in (-W / 4, W / 4):
            if abs(u - g) > 3 * CELL:
                drum3(geo, B(*frame(c, u, inset)).to_2d(), 0.62, 2.6, z, rng, roof=False)
        gatehouse3(geo, B(*ends[1]).to_2d(), SE, z, 1.15 + 0.1 * k, rng)
        if k < 3:
            for i in range(7):
                u = rng.uniform(-W / 2 + 60, W / 2 - 60)
                if abs(u - g) < 70:
                    continue
                p = B(*frame(c, u, -rng.uniform(70, 170)))
                piece = rng.choice(("HouseA", "HouseB", "Cottage"))
                lib.place(piece, (p.x, p.y, z), rot=SE + math.pi / 2 + rng.uniform(-.3, .3) + math.pi, scale=0.75,
                          coll=coll)
            for i in range(3):
                cc = frame(c, rng.uniform(-W / 2.5, W / 2.5), -rng.uniform(190, 260))
                for j in range(rng.randint(3, 5)):
                    p = B(cc[0] + rng.gauss(0, 18), cc[1] + rng.gauss(0, 18))
                    lib.place("SnowPine", (p.x, p.y, z), rot=rng.uniform(0, 6), scale=rng.uniform(0.9, 1.2), coll=coll)
        else:
            K.keep_tower(geo, B(*frame(c, 0, -5.0 * CELL)).to_2d(), z, w=3.6, h=5.6)
            for dx in (-1, 1):
                p = B(*frame(c, dx * 2.4 * CELL, -5.0 * CELL))
                brazier(geo, (p.x, p.y), z + 0.05, light=False)
        pH = prev[1]
        fr = 0.75 * CELL
        start_u = -g * 0.9
        a = (*frame(c, start_u, fr), pH)
        m = (*frame(c, g + (1 if start_u < g else -1) * 2.2 * CELL, fr), H - 4)
        b = (*frame(c, g, fr * 0.4), H)
        ramp_solid(geo, a, m, rng, K.TERRACE)
        K.road(geo, [a, m, b])
        prev = (c, H)


def mountains(lib, coll, first, rng):
    natives = {"PeakA": 1.82, "PeakB": 1.53, "PeakC": 2.12, "PeakD": 2.01, "PeakSaddle": 1.71, "PeakRidge": 1.42,
               "PeakHorn": 2.45, "MountainTall": 1.62, "MountainWall": 0.83, "MountainBroad": 1.40}
    cx, cy = first
    nw = (-R2, -R2)
    for (u, back, piece, h) in ((0, 1100, "PeakHorn", 36), (-480, 860, "PeakSaddle", 22), (500, 880, "PeakD", 24),
                                (-680, 480, "MountainTall", 14), (700, 470, "MountainBroad", 13),
                                (-1100, 1150, "PeakRidge", 22), (1150, 1200, "PeakA", 24),
                                (-1600, 1500, "PeakSaddle", 26), (1700, 1600, "PeakRidge", 26)):
        x, y = cx + back * nw[0] + u * U[0], cy + back * nw[1] + u * U[1]
        lib.place(piece, B(x, y), rot=SE + math.pi / 4 + rng.uniform(-.2, .2), scale=h / natives[piece], coll=coll)
    for (x, y, piece, h) in ((1900, 150, "MountainTall", 15),):
        lib.place(piece, B(x, y), rot=rng.uniform(-.3, .3), scale=h / natives[piece], coll=coll)


# ---------------------------------------------------------------- the board


def build_board(geo, roads, marks, mist, lib, coll, rng, gmat):
    z1, z2, zp = T1 / CELL, T2 / CELL, PLATEAU / CELL
    ramp_solid(geo, (557, 392, 0), (560, 338, T1), rng, gmat)
    ramp_solid(geo, (879, 294, T1), (873, 234, T2), rng, gmat)
    # terraces: T1 under the middle leg, T2 under the top leg running down to the ravine floor
    geo.rock(poly((540, 262), (852, 262), (852, 238), (904, 238), (904, 262), (1700, 262), (1700, 386), (584, 386),
                  (584, 340), (540, 340)), 0, z1, rng, top=gmat, rings=2, jitter=.12)
    t2 = [(548, RAVINE[1] - 548), (548, 290), (852, 290), (852, 238), (904, 238), (904, 262), (1700, 262),
          (1700, -900), (RAVINE[1] + 900, -900)]
    geo.rock(poly(*t2), DEEP, z2, rng, top=gmat, rings=4, jitter=.22, colours=GORGE)
    # the castle's plateau, north-west of the ravine
    geo.rock(band(-3000, RAVINE[0]), DEEP, zp, rng, top=gmat, rings=5, jitter=.3, colours=GORGE)
    # the near lip, where the ravine crosses the low ground
    geo.rock(poly((548, RAVINE[1] - 548), (548, RAVINE[1] + 30 - 548), (RAVINE[1] + 30 - 900, 900),
                  (RAVINE[1] - 900, 900)), DEEP, 0, rng, top=gmat, rings=4, jitter=.25)
    # the gorge floor: dark scree, the stream running south-west
    geo.face([(*p, DEEP + 0.02) for p in band(RAVINE[0] - 20, RAVINE[1] + 20)], "#4A4F55")
    low = waterfall(geo, mist, FALL, rng)
    mid = (RAVINE[0] + RAVINE[1]) / 2
    pts = []
    for k in range(-14, 15):
        t = k * 70
        x, y = (mid / 2 + t * R2, mid / 2 - t * R2)
        w = 6 * math.sin(k * 1.3)
        pts.append(B(x + w * R2, y + w * R2, DEEP * CELL + 1.5))
    geo.ribbon(pts, 0.9, K.mat("#2F5566", rough=0.25), lift=0, caps=True)
    for k in range(18):
        t = rng.uniform(-900, 900)
        p = B(mid / 2 + t * R2, mid / 2 - t * R2, DEEP * CELL + 1.7)
        geo.box((p.x, p.y, p.z), (rng.uniform(.3, .7), .12, .01), -math.pi / 4, K.mat("#9FC3D0", emit=0.15))
    # the bridge
    gf = 0.76 * 1.45 * CELL
    foot = (GATE[0] + gf * R2, GATE[1] + gf * R2)
    bridge(geo, HEAD, foot, zp, DEEP)
    # B2's snowy crag behind the top road leg, right of the gate
    lib.place("MountainCrag", B(*CRAG, T2), rot=-0.3, scale=4.6 / 1.70, coll=coll)
    # the wall along x + y = WALL_S, run out to drums at each end
    wl = [(-900, WALL_S + 900), (-200, WALL_S + 200), centre((7, 11)), centre((12, 6)), (GATE[0] - 4, GATE[1] - 4),
          centre((17, 1)), (980, WALL_S - 980), (1500, WALL_S - 1500)]
    castle_line(geo, wl, PLATEAU, 2.0, (200, 150), rng, trims=[0.7, 0.7, 0.7, 0.9, 2.3, 0.9, 0.7, 0.7],
                braziers=[1, 2, 1, 0, 0, 1, 1], light=True)
    for c in ((12, 6), (17, 1)):
        bastion3(geo, B(*centre(c)).to_2d(), 1.0, 1.6, zp, rng, toward=(R2, -R2))
    for p in ((-200, WALL_S + 200), (980, WALL_S - 980)):
        drum3(geo, B(*p).to_2d(), 0.9, 3.0, zp, rng, roof=True, flag=K.BLUE, slits_toward=(R2, -R2))
    for p in ((-900, WALL_S + 900), (1500, WALL_S - 1500)):
        drum3(geo, B(*p).to_2d(), 1.0, 3.4, zp, rng, roof=True, flag=K.GOLD, slits_toward=(R2, -R2))
    drum3(geo, B(*centre((7, 11))).to_2d(), 0.85, 3.2, zp, rng, roof=True, flag=K.BLUE, slits_toward=(R2, -R2))
    gatehouse3(geo, B(*GATE).to_2d(), SE, zp, 1.45, rng, light=True)
    # the yard and the town behind the wall
    geo.face([tuple(B(*p, PLATEAU + 0.6)) for p in ((GATE[0] - 20, GATE[1] - 20), (430, 40), (330, 0), (150, 0),
                                                     (120, 80), (300, 110), (400, 150))], PAVING)
    K.road(roads, PATH[PATH.index((*GATE, T2)):])
    for x, y, piece, r in ((360, 150, "HouseB", 0), (250, 150, "HouseA", .3), (180, 230, "HouseB", -.2),
                           (520, -20, "HouseB", .1), (90, 300, "HouseB", .2), (40, 200, "HouseA", -.1),
                           (150, 400, "HouseB", .25), (10, 420, "HouseB", -.15), (-30, 290, "HouseB", .1),
                           (430, -60, "HouseA", -.2), (300, -30, "HouseB", .15)):
        lib.place(piece, B(x, y, PLATEAU), rot=SE + math.pi / 2 + math.pi + r, scale=0.8, coll=coll)
    # the camp the collectors march from, at the road's start off the east edge
    camp = K.Geo("camp")
    for (x, y, col) in ((1010, 352, RED), (1060, 500, "#B9A27A"), (1110, 340, "#B9A27A"), (1130, 520, RED),
                        (1180, 430, RED)):
        q = B(x, y)
        tent(camp, (q.x, q.y), 0.3, col)
    q = B(1060, 424)
    wagon(camp, (q.x, q.y), 0.0)
    for (x, y) in ((972, 396), (972, 452)):
        q = B(x, y)
        kings_banner(camp, (q.x, q.y))
    q = B(948, 396)
    signpost(camp, (q.x, q.y), math.pi)
    q = B(1090, 470)
    brazier(camp, (q.x, q.y), 0.0, post=0.0, power=30)
    camp_obj = camp.build(coll)
    cells = list(GROUND) + list(HIGH)
    hts = {**GROUND, **HIGH}
    for c in cells:
        K.mark(marks, c, hts[c])
    # crag and knoll for the two wall spots that are not on the wall
    geo.rock(poly((918, 182), (972, 180), (980, 236), (920, 240)), z2, z2 + 0.9, rng, top=K.TERRACE, rings=2,
             jitter=.08, skirt=.5)
    geo.rock(poly((436, 374), (494, 372), (498, 428), (438, 430)), 0, 1.0, rng, top=K.TERRACE, rings=2, jitter=.08,
             skirt=.5)
    return camp_obj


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


def place_towers(lib, coll):
    picks = [("cannon", (12, 6)), ("archer", (17, 1)), ("musketeer", (29, 6)),
             ("archer", (20, 11)), ("cannon", (24, 8)), ("archer", (22, 14))]
    hts = {**GROUND, **HIGH}
    for kind, cell in picks:
        x, y = centre(cell)
        best, bp = 1e9, None
        for a, b in zip(PATH, PATH[1:]):
            for t in range(11):
                p = (a[0] + (b[0] - a[0]) * t / 10, a[1] + (b[1] - a[1]) * t / 10)
                dd = math.dist(p, (x, y))
                if dd < best:
                    best, bp = dd, p
        rot = yaw(bp[0] - x, bp[1] - y)
        p = B(x, y, hts[cell])
        if kind == "cannon":
            lib.place("Cannon", p, rot=rot, scale=1.4, coll=coll)
        else:
            lib.place("Platform" if kind == "archer" else "PlatformM", p, rot=rot, scale=1.0, coll=coll)
            lib.place("ArcherRig" if kind == "archer" else "MusketeerRig", (p.x, p.y, p.z + 0.25), rot=rot, scale=1.4,
                      coll=coll)


def place_enemies(lib, coll, rng):
    """The front at the gate, the bridge clear behind it, then a thinner column
    back down the road to the camp, every one facing the way it walks."""
    g = gate_dist() + math.dist(ROAD_IN[0][:2], ROAD_IN[1][:2])
    out = [(g - 38, -9, "ShieldbearerRig"), (g - 38, 9, "ShieldbearerRig"), (g - 60, 0, "GoblinRig")]
    d = g - math.dist(HEAD, GATE) - 70
    order = ["GoblinRig", "WolfRig", "GoblinRig", "TrollRig", "GoblinRig", "ShieldbearerRig", "WolfRig", "GoblinRig",
             "ShieldbearerRig", "GoblinRig", "GoblinRig", "GoblinRig", "WolfRig", "GoblinRig"]
    for kind in order:
        if d < 40:
            break
        out.append((d, rng.uniform(-6, 6), kind))
        d -= rng.uniform(118, 150)
    for d, side, kind in out:
        pt, dv = point_at(ROAD_IN, d)
        n = (-dv[1], dv[0])
        L = math.hypot(*n) or 1
        x, y = pt[0] + n[0] / L * side, pt[1] + n[1] / L * side
        lib.place(kind, B(x, y, pt[2] + 1), rot=yaw(dv[0], dv[1]), scale=1.4, coll=coll)
    return len(out)


def ground_plane(coll, gmat):
    me = bpy.data.meshes.new("ground")
    bm = bmesh.new()
    step = 32
    xs = range(-2400, 3000, step)
    ys = range(-2800, 2000, step)
    verts = {}
    for i, x in enumerate(xs):
        for j, y in enumerate(ys):
            verts[i, j] = bm.verts.new(B(x, y))
    for i in range(len(xs) - 1):
        for j in range(len(ys) - 1):
            cx, cy = xs[i] + step / 2, ys[j] + step / 2
            if RAVINE[0] - 24 < cx + cy < RAVINE[1] + 24:
                continue
            bm.faces.new((verts[i, j], verts[i + 1, j], verts[i + 1, j + 1], verts[i, j + 1]))
    bm.to_mesh(me)
    bm.free()
    me.materials.append(gmat)
    ob = bpy.data.objects.new("ground", me)
    coll.objects.link(ob)


def add_lights(scene):
    for i, (p, power) in enumerate(LIGHTS):
        ld = bpy.data.lights.new(f"fire{i}", "POINT")
        ld.energy = power
        ld.color = K.srgb("#FF9A40")[:3]
        ld.shadow_soft_size = 0.25
        ld.use_shadow = False
        ob = bpy.data.objects.new(f"fire{i}", ld)
        ob.location = p
        scene.collection.objects.link(ob)


def build():
    K.reset()
    LIGHTS.clear()
    scene = bpy.context.scene
    lib = K.Library()
    for stem in ("pass-kit", "tower-guns", "longbow-archer", "musketeer", "goblin", "troll", "shieldbearer", "wolf"):
        lib.load(stem)
    for name in list(lib.roots):
        if name.startswith("Platform") and name != "Platform":
            lib.roots["PlatformM"] = lib.roots.pop(name)
    coll = bpy.data.collections.new("scene")
    scene.collection.children.link(coll)
    rng = random.Random(32)
    gmat = ground_material(paint_ground())
    tier1, roads, marks, above, grass = K.Geo("tier1"), K.Geo("roads"), K.Geo("marks"), K.Geo("above"), K.Geo("tufts")
    mist = K.Geo("mist")
    SPRAY[:] = [glass("spray", "#F4F8FA", 0.16, emit=0.2)]
    MIST[:] = [glass("gorge", "#E2EAEE", 0.1)]
    camp = build_board(tier1, roads, marks, mist, lib, coll, rng, gmat)
    tiers_above(above, lib, coll, FIRST, rng, start_h=4.4, base_h=PLATEAU, turf=snow_turf())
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
    strata(above, 8)
    deepen(tier1)
    objs = {g.name: g.build(coll) for g in (tier1, above, roads, marks, grass, mist)}
    objs["camp"] = camp
    scatter(lib, coll, random.Random(7))
    mountains(lib, coll, FIRST, random.Random(11))
    sight = check_sight(scene, [objs["marks"], objs["roads"], objs["mist"], objs["tufts"]])
    place_towers(lib, coll)
    n_enemies = place_enemies(lib, coll, random.Random(5))
    add_lights(scene)
    return scene, objs, sight, n_enemies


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


def check_sight(scene, skip):
    """From every build cell, the road and the gate to each game camera: any
    scenery in the way (not figures, marks, road, mist or tufts) hides it."""
    for o in skip:
        o.hide_set(True)
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    hts = {**GROUND, **HIGH}
    out = {}
    for name, spec in (("landscape", K.LANDSCAPE), ("portrait", K.PORTRAIT)):
        pos = spec["pos"]
        eye = B(pos[0], pos[2], pos[1])

        def seen(p):
            d = eye - p
            hit, *_ = scene.ray_cast(dg, p + d.normalized() * 0.05, d.normalized(), distance=d.length)
            return not hit
        hidden = []
        for c in hts:
            lift = 8 if c in HIGH else 3
            pts = [B((c[0] + fx) * CELL, (c[1] + fy) * CELL, hts[c] + lift)
                   for fx, fy in ((.5, .5), (.2, .2), (.8, .2), (.2, .8), (.8, .8))]
            share = sum(seen(p) for p in pts) / len(pts)
            if share < 1:
                hidden.append([list(c), share])
        L = gate_dist()
        samples = [point_at(PATH, L * (i + .5) / 80)[0] for i in range(80)]
        vis = sum(seen(B(p[0], p[1], p[2] + 6)) for p in samples) / 80
        # the bridge deck on its own: the part of the road over the ravine
        on_bridge = [p for p in samples if RAVINE[0] <= p[0] + p[1] <= RAVINE[1]]
        deck = sum(seen(B(p[0], p[1], PLATEAU + 6)) for p in on_bridge) / max(1, len(on_bridge))
        Y = path_len(PATH) - L
        yard = sum(seen(B(*point_at(PATH, L + Y * (i + .5) / 20)[0][:2], PLATEAU + 6)) for i in range(20)) / 20
        gf = 0.76 * 1.45 * CELL + 8
        gate = sum(seen(B(GATE[0] + gf * R2 + u * R2, GATE[1] + gf * R2 - u * R2, PLATEAU + v))
                   for u in (-10, 0, 10) for v in (10, 25, 40)) / 9
        # the bridge's side: points down its south-west face, deck to 2.5 cells below the low ground
        foot = (GATE[0] + 0.76 * 1.45 * CELL * R2, GATE[1] + 0.76 * 1.45 * CELL * R2)
        bside = {}
        for face, sg in (("south_west", 1), ("north_east", -1)):
            side_pts = []
            for f in (0.15, 0.3, 0.45, 0.6, 0.75, 0.9):
                x, y = HEAD[0] + (foot[0] - HEAD[0]) * f, HEAD[1] + (foot[1] - HEAD[1]) * f
                for h in (40, 16, -16, -48, -80):
                    side_pts.append(B(x - sg * 0.95 * CELL * R2, y + sg * 0.95 * CELL * R2, h))
            bside[face] = round(sum(seen(p) for p in side_pts) / len(side_pts), 2)
        out[name] = dict(cells_not_wholly_seen=hidden, road_to_gate_seen=round(vis, 2), bridge_deck_seen=round(deck, 2),
                         bridge_side_seen=bside, yard_seen=round(yard, 2), gate_seen=round(gate, 2))
    for o in skip:
        o.hide_set(False)
    return out


def export_bytes(objs, out):
    for o in bpy.context.scene.objects:
        o.select_set(False)
    for o in objs:
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(out), export_format="GLB", use_selection=True, export_apply=True,
                              export_materials="EXPORT", export_animations=False, export_image_format="NONE")
    size = out.stat().st_size
    out.unlink()
    return size


def light_and_world(scene, far):
    K.light_and_world(scene, far)


def render(scene, cam, path, w, h):
    K.render_setup(scene, w, h)
    scene.camera = cam
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)


# The establishing still: from the south-west, so the bridge and the ravine are seen side on.
WIDE = dict(pos=(-500, 900, 1700), target=(420, 60, 0), fov=40)


def main():
    argv = sys.argv[sys.argv.index("--") + 1:]
    out = Path(argv[0])
    out.mkdir(parents=True, exist_ok=True)
    only = argv[argv.index("--only") + 1] if "--only" in argv else None
    scene, objs, sight, n_enemies = build()
    reach = {str(c): round(road_dist(centre(c)), 1) for c in HIGH}
    cells_clear = min(round(road_dist(centre(c)), 1) for c in list(GROUND) + list(HIGH))
    costs = dict(
        tier1_tris=objs["tier1"]["tris"] + objs["camp"]["tris"],
        tier1_glb_bytes=export_bytes([objs["tier1"], objs["camp"]], out / "t1.glb"),
        above_tris=objs["above"]["tris"], above_glb_bytes=export_bytes([objs["above"]], out / "ab.glb"),
        tufts_tris=objs["tufts"]["tris"], spray_and_mist_tris=objs["mist"]["tris"],
        ground_picture_px=[int(TEX["w"] * TEX["res"]), int(TEX["h"] * TEX["res"])],
        brazier_lights=len(LIGHTS), enemies_shown=n_enemies,
        road_to_gate_px=round(gate_dist()), bridge_px=round(math.dist(HEAD, GATE)),
        yard_px=round(path_len(PATH) - gate_dist()),
        wall_spot_to_road_px=reach, cell_to_road_min_px=cells_clear, sight=sight)
    print("COSTS", json.dumps(costs))
    (out / "costs.json").write_text(json.dumps(costs, indent=2))
    if only in (None, "land"):
        light_and_world(scene, (30.0, 52.0))
        cam = K.camera(scene, "land", K.LANDSCAPE["pos"], K.LANDSCAPE["target"], K.LANDSCAPE["fov"],
                       K.LANDSCAPE["fit"], 1688, 780)
        render(scene, cam, out / "B1-landscape.png", 1688, 780)
    if only in (None, "port"):
        if scene.world is None:
            light_and_world(scene, (30.0, 52.0))
        scene.world.mist_settings.start, scene.world.mist_settings.depth = 82.0, 30.0
        cam = K.camera(scene, "port", K.PORTRAIT["pos"], K.PORTRAIT["target"], K.PORTRAIT["fov"], K.PORTRAIT["fit"],
                       780, 1688)
        render(scene, cam, out / "B1-portrait.png", 780, 1688)
    if "--wide" in argv:
        if scene.world is None:
            light_and_world(scene, (30.0, 52.0))
        scene.world.mist_settings.start, scene.world.mist_settings.depth = 100, 150
        spec = WIDE
        if "--widecam" in argv:
            v = [float(t) for t in argv[argv.index("--widecam") + 1].split(",")]
            spec = dict(pos=tuple(v[:3]), target=tuple(v[3:6]), fov=v[6])
        cam = K.camera(scene, "wide", spec["pos"], spec["target"], spec["fov"], "HORIZONTAL", 1920, 1080, clip=900)
        render(scene, cam, out / "B1-wide.png", 1920, 1080)


main()
