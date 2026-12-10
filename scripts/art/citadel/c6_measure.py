"""Citadel step C6: how bright the waterfall, its spray and the foam are, from c6Capture.spec.ts's MODE=stills output.

    python3 scripts/art/citadel/c6_measure.py <capture dir> [<capture dir> ...]

For each view (upright, sideways, desktop), on the full setting:
- the fall (with its spray): its pixels are where still-<view>-full.png and still-<view>-nofall.png differ;
  mean, 95th and 99th percentile and peak CIE L* (a stray pixel the two pictures draw differently, such as an
  effect's sparkle, can set the peak: the 99th is the steadier figure)
- the foam: likewise against still-<view>-nofoam.png
- the fall's body: the pixels that differ by more than 40 (its bloom halo and the stone it hides left out)
- the stream: likewise against still-<view>-nostream.png; its mean L* and chroma C*, and the same pixels'
  in the picture without it (the ravine's shaded stone under it)
- the near-white share of the picture: pixels with all three channels 245 or more
- the road's cream and the snow, for comparison, picked by colour (by_colour below): mean L* and the mean of
  their brightest tenth
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image


def lab_l(rgb):
    c = rgb / 255.0
    lin = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    y = np.einsum('...c,c->...', lin, np.array([0.2126, 0.7152, 0.0722]))
    f = np.where(y > (6 / 29) ** 3, np.cbrt(y), y / (3 * (6 / 29) ** 2) + 4 / 29)
    return 116 * f - 16


def lab(rgb):
    c = rgb / 255.0
    lin = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    m = np.array([[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]])
    xyz = np.einsum('...c,rc->...r', lin, m) / np.array([0.9505, 1.0, 1.089])
    f = np.where(xyz > (6 / 29) ** 3, np.cbrt(xyz), xyz / (3 * (6 / 29) ** 2) + 4 / 29)
    return 116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])


def load(p):
    return np.asarray(Image.open(p).convert('RGB')).astype(np.float64)


def region(full, other, threshold=14):
    diff = np.abs(full - other).max(axis=2)
    return diff > threshold


def stats(l):
    if l.size == 0:
        return None
    return {'pixels': int(l.size), 'mean': round(float(l.mean()), 1), 'p95': round(float(np.percentile(l, 95)), 1),
            'p99': round(float(np.percentile(l, 99)), 1), 'peak': round(float(l.max()), 1)}


# Cream road and snow: by colour. Road cream: warm and light (R >= G >= B, R - B 20..70, L* 75 up). Snow: cool and
# light (B >= R - 6, max - min under 25, L* 80 up). Both outside the fall's and the foam's pixels.
def by_colour(img, l, skip):
    r, g, b = img[..., 0], img[..., 1], img[..., 2]
    cream = (r >= g) & (g >= b) & (r - b >= 20) & (r - b <= 70) & (l >= 75) & ~skip
    snow = (b >= r - 6) & (img.max(axis=2) - img.min(axis=2) < 25) & (l >= 80) & ~skip
    out = {}
    for name, m in (('road cream', cream), ('snow', snow)):
        v = l[m]
        out[name] = None if v.size < 50 else {'pixels': int(v.size), 'mean': round(float(v.mean()), 1), 'top tenth mean': round(float(np.sort(v)[-max(1, v.size // 10):].mean()), 1)}
    return out


report = {}
for d in (Path(p) for p in sys.argv[1:]):
    for view in ('upright', 'sideways', 'desktop'):
        f = d / f'still-{view}-full.png'
        if not f.exists():
            continue
        full = load(f)
        l = lab_l(full)
        fall = region(full, load(d / f'still-{view}-nofall.png'))
        foam = region(full, load(d / f'still-{view}-nofoam.png'))
        white = (full >= 245).all(axis=2)
        body = region(full, load(d / f'still-{view}-nofall.png'), 40)
        extra = {'fall body': stats(l[body])}
        bare = d / f'still-{view}-nostream.png'
        if bare.exists():
            under = load(bare)
            stream = region(full, under)
            for name, img in (('stream', full), ('stone under it', under)):
                L, A, B = lab(img[stream])
                extra[name] = {'pixels': int(stream.sum()), 'L*': round(float(L.mean()), 1), 'C*': round(float(np.hypot(A, B).mean()), 1),
                               'hue': round(float(np.degrees(np.arctan2(B.mean(), A.mean()))), 0)}
        report[f'{d.name} {view}'] = {
            'fall': stats(l[fall]),
            **extra,
            'foam': stats(l[foam]),
            'near-white share %': round(100 * float(white.mean()), 3),
            'near-white px in fall': int((white & fall).sum()),
            **by_colour(full, l, fall | foam),
        }
print(json.dumps(report, indent=1))
