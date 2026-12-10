"""The citadel's layout in one coordinate frame: level 31 (tier one, layout V2)
and a rough plan for levels 32 to 35 on tiers two to five.

Plain Python (no Blender), read by citadel_b1.py (the renders) and
diagrams.py (the top-down drawings). All positions are sim px in the world
frame of level 31's board: x east, y south, h up; one cell is 32 px.

Every level's board is a 960 x 480 window of this world placed so that its
gate sits at the same board position as level 31's, (452, 104). The walls run
south-west to north-east (along U) and face south-east (along F); each tier
stands 300 px further back along -F and 96 px higher than the one below it.
"""

import math

R2 = math.sqrt(0.5)
U = (R2, -R2)   # along a wall, toward the north-east
F = (R2, R2)    # out from a wall, toward the enemy (south-east)
CELL = 32

T1, T2 = 24, 48            # level 31's two road terraces
PLATEAU = 48               # tier one's top, inside wall one
RAVINE = (612, 800)        # level 31's ravine: x + y between these
WALL_S = 588               # wall one runs along x + y = 588
GATE_LOCAL = (452, 104)    # every level's gate, in its own board's coordinates
BOARD = (960, 480)


def add(p, *terms):
    x, y = p
    for (vx, vy), k in terms:
        x, y = x + vx * k, y + vy * k
    return (x, y)


def uf(p, origin):
    """(u, f) of a point relative to an origin: along the wall, out from it."""
    dx, dy = p[0] - origin[0], p[1] - origin[1]
    return ((dx - dy) * R2, (dx + dy) * R2)


# ------------------------------------------------------------- level 31, layout V2

PATH31 = [(1000, 424, 0), (600, 424, 0), (566, 410, 0), (556, 384, 4), (560, 344, T1), (596, 320, T1),
          (842, 320, T1), (872, 302, T1), (880, 276, T1 + 4), (872, 236, T2), (848, 222, T2), (590, 222, T2),
          (452, 104, T2), (384, 68, T2), (290, 44, T2), (180, 34, T2)]
GATE31 = (452, 104)
HEAD31 = (590, 222)        # the bridgehead
YARD31 = 284
# V2 (spike-citadel-balance): (25,11) and (22,14) move to the wall's foot either side of the bridge
HIGH31 = {(12, 6): PLATEAU + 2.2 * CELL, (17, 1): PLATEAU + 2.2 * CELL, (29, 6): T2 + 0.9 * CELL,
          (14, 12): 1.0 * CELL}
GROUND31 = {(20, 11): T1, (19, 8): T2, (24, 8): T2, (28, 14): 0, (13, 5): PLATEAU, (16, 2): PLATEAU}
# today's level 31 (src/sim/keepSite.json, east road): its own drawing only
OLD31_PATH = [(960, 130), (913, 151), (866, 209), (871, 273), (903, 322), (898, 380), (851, 422), (800, 416),
              (761, 373), (766, 321), (730, 284), (682, 297), (662, 349), (621, 362), (576, 296), (551, 272)]
OLD31_CELLS = [(15, 13), (15, 4), (13, 7), (22, 7), (25, 5), (29, 9), (26, 10), (23, 13), (22, 10), (19, 12)]
OLD31_HIGH = [(15, 13), (15, 4), (13, 7), (22, 7)]
OLD31_YARD = 275

# ------------------------------------------------------------- the tiers

HEIGHT = {1: 48, 2: 144, 3: 240, 4: 336, 5: 432}   # each tier's top, px
DEPTH = 300                                          # wall to wall, along F
SHIFT = {2: 150, 3: -300, 4: 150, 5: -150}           # each gate's step along U from the one below
GATE = {1: GATE31}
for n in (2, 3, 4, 5):
    GATE[n] = add(GATE[n - 1], (F, -DEPTH - (14 if n == 2 else 0)), (U, SHIFT[n]))


def wall_s(n):
    """x + y of tier n's wall line."""
    return WALL_S if n == 1 else GATE[n][0] + GATE[n][1] + 32


def cliff_s(n):
    """x + y of the cliff edge in front of tier n's wall."""
    return RAVINE[0] if n == 1 else wall_s(n) + 24


def board_origin(n):
    """The world point at board position (0, 0) of level 30 + n."""
    g = GATE[n]
    return (g[0] - GATE_LOCAL[0], g[1] - GATE_LOCAL[1])


def to_world(n, p):
    o = board_origin(n)
    return (o[0] + p[0], o[1] + p[1])


def ramp(n):
    """Tier n's stair, in the world: foot (on tier n-1's top), landing, gate, with heights."""
    foot, landing, gate = (to_world(n, p) for p in STAIR)
    return [(*foot, HEIGHT[n - 1]), (*landing, HEIGHT[n]), (*gate, HEIGHT[n])]


# ------------------------------------------------------------- levels 32 to 35 (rough)
# One tier template, in board coordinates (as level 31's board), converted to the
# world with to_world. The gate is where level 31's is, so the wall spots repeat:
# bastions (12,6) and (17,1) and wall-foot platforms (13,5) and (16,2). Below the
# gate a straight stone stair climbs the cliff along -F, like level 31's bridge;
# its foot is on the lower tier's top, in the band between the cliff and the
# lower tier's wall (board x + y from about 640 to 1010). The west road enters on
# the board's bottom edge, the east road on its right edge; they meet at the stair.
# The yard runs west behind the wall, along level 31's yard line.

STAIR_FOOT = (586, 238)      # board px; the stair rises 96 px over 190 px to the gate
WEST = [(200, 480), (250, 410), (340, 380), (400, 440), (480, 440), (560, 380), (606, 318), STAIR_FOOT]
EAST = [(960, 30), (860, 120), (780, 140), (720, 220), (650, 262), STAIR_FOOT]
STAIR = [STAIR_FOOT, (480, 132), GATE_LOCAL]
YARD_LINE = [GATE_LOCAL, (384, 68), (290, 44), (180, 34), (40, 26)]
WALL_CELLS = [(12, 6), (17, 1), (13, 5), (16, 2)]
TERRACE_CELLS = [(9, 14), (12, 10), (15, 7), (16, 10), (19, 5), (24, 2)]
TERRACE_HIGH = [(12, 10), (24, 2)]


def cut(pts, length):
    """The polyline's first `length` px."""
    out = [pts[0]]
    for a, b in zip(pts, pts[1:]):
        L = math.dist(a, b)
        if length <= L:
            f = length / L
            out.append((a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f))
            return out
        out.append(b)
        length -= L
    return out


def tier_level(title, roads, sky, gate_hp, yard, notes, **extra):
    full = {name: (WEST if name == "west" else EAST) + STAIR[1:] + cut(YARD_LINE, yard)[1:] for name in roads}
    return dict(title=title, roads={name: (WEST if name == "west" else EAST) for name in roads}, full=full,
                sky=sky, gate_hp=gate_hp, yard=yard, cells=WALL_CELLS + TERRACE_CELLS,
                high=WALL_CELLS[:2] + TERRACE_HIGH, notes=notes, **extra)


LEVELS = {
    32: tier_level("32 Feather Beds", ["west"], "dusk", 4800, 160,
                   ["west road only", "two pillow-window houses on the west road", "no repairs"],
                   windows=[(300, 455), (440, 405)]),
    33: tier_level("33 Two Roads", ["west", "east"], "night storm", 16900, 330,
                   ["night: lit braziers by the cells", "Royal Survey closes two cells (X)"],
                   survey=[(13, 5), (16, 10)], windows=[(300, 455), (440, 405)]),
    34: tier_level("34 Quartering", ["west", "east"], "night storm", 21000, 290,
                   ["night, no repairs", "Quartering closes one cell (X) until paid"],
                   quartering=[(15, 7)], windows=[(300, 455), (440, 405)]),
    35: tier_level("35 Final Notice", ["west", "east"], "dawn", 16900, 295,
                   ["dawn", "the Ram by the west road: stair and gate front 3 cells wide",
                    "Grumblemaw; the keep stands behind the gate"],
                   windows=[(300, 455), (440, 405)], ram="west"),
}


def dist_to_path(p, pts):
    best = 1e9
    for a, b in zip(pts, pts[1:]):
        ax, ay, bx, by = a[0], a[1], b[0], b[1]
        L2 = (bx - ax) ** 2 + (by - ay) ** 2
        t = 0 if L2 == 0 else max(0, min(1, ((p[0] - ax) * (bx - ax) + (p[1] - ay) * (by - ay)) / L2))
        best = min(best, math.dist(p, (ax + t * (bx - ax), ay + t * (by - ay))))
    return best


def path_length(pts):
    return sum(math.dist(a[:2], b[:2]) for a, b in zip(pts, pts[1:]))


def height31(x, y):
    """Level 31's ground height in px at a sim point; None inside the ravine."""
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


def gate_point(path, yard):
    """The point `yard` px before the road's end, as src/sim/gate.ts places the gate."""
    d = path_length(path) - yard
    for a, b in zip(path, path[1:]):
        L = math.dist(a[:2], b[:2])
        if d <= L:
            f = d / L
            return (a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f)
        d -= L
    return path[-1][:2]
