"""Citadel C5 recheck: what of level 31 (and of the Meadow, for comparison) is on screen and clear of the interface.

    python3 scripts/art/citadel/framing.py FRAMING.json

Reads framing.json from c5Capture.spec.ts (MODE=framing). For each board and size: each point's page position
(the game's camera, road_contrast.project), whether it is on the page, and which interface rect covers it.
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import relief31 as R  # noqa: E402
from road_contrast import project  # noqa: E402

EDGE = 4  # px: a point nearer the page's edge than this counts as off it


def citadel_points():
    pts = []
    for (c, r), h, _, where in R.CELLS:
        x, y = R.centre_of((c, r))
        # The cell's centre square, half a cell each way: all four corners and the middle.
        for dx, dy, tag in ((0, 0, ''), (-16, -16, ' corner'), (16, -16, ' corner'), (-16, 16, ' corner'), (16, 16, ' corner')):
            pts.append((f'cell {c},{r} ({where}){tag}', x + dx, y + dy, h))
    pts.append(('road start (east edge, 24 px in)', 936, 424, 0))
    pts.append(('road, 120 px in', 840, 424, 0))
    hx, hy = R.HEAD
    gx, gy = R.GATE
    for f, tag in ((0, 'bridgehead'), (0.5, 'bridge middle'), (1, 'bridge gate end')):
        pts.append((tag, hx + (gx - hx) * f, hy + (gy - hy) * f, R.PLATEAU))
    pts.append(('gate (its middle, 30 px up)', gx, gy, R.PLATEAU + 30))
    for x, y in ((384, 68), (337, 56), (290, 44), (235, 39), (180, 34)):
        pts.append((f'yard road ({x}, {y})', x, y, R.PLATEAU))
    return pts


def meadow_points(path):
    pts = [(f'road point {i} ({x:.0f}, {y:.0f})', x, y, 0) for i, (x, y) in enumerate(path)]
    for x, y in ((0, 0), (960, 0), (0, 480), (960, 480)):
        pts.append((f'board corner ({x}, {y})', x, y, 0))
    return pts


def check(frame, pts):
    w, h = frame['page']['width'], frame['page']['height']
    c3 = frame['canvas3d']
    out = []
    for name, x, y, ht in pts:
        px, py = project(frame, x, y, ht)
        on = EDGE <= px <= w - EDGE and EDGE <= py <= h - EDGE and c3['x'] <= px <= c3['x'] + c3['width'] and c3['y'] <= py <= c3['y'] + c3['height']
        under = [k for k, r in frame['ui'].items() if r['x'] <= px <= r['x'] + r['width'] and r['y'] <= py <= r['y'] + r['height']]
        out.append(dict(name=name, page=[round(px), round(py)], on=on, under=under))
    return out


if __name__ == '__main__':
    frames = json.loads(Path(sys.argv[1]).read_text())
    for key, frame in frames.items():
        pts = citadel_points() if key.startswith('citadel') else meadow_points(frame['path'])
        rows = check(frame, pts)
        bad = [r for r in rows if not r['on'] or r['under']]
        print(f'== {key}: {len(rows) - len(bad)} of {len(rows)} points on screen and clear')
        for r in bad:
            print(f"   {r['name']}: page {r['page']}, {'on' if r['on'] else 'OFF'} screen{', under ' + ', '.join(r['under']) if r['under'] else ''}")
