"""Citadel step C6: the review sheets (docs/review/citadel-c6/), from c6Capture.spec.ts's output.

    python3 scripts/art/citadel/c6_sheets.py <after capture dir> <before capture dir> <out dir> [<first cut capture dir>]
    python3 scripts/art/citadel/c6_sheets.py pair <dir A> <dir B> <out dir> <name> <label A> <label B>

- contact-<view>.jpg: eight frames of the recording, 1.5 s apart, with their time
- light-<view>.jpg: the same moment on full, on light, and with everything shed (the automatic step down's end)
- before-after-<view>.jpg: main (before step C6) and this branch, the same moment, full setting
- pair: <name>-<view>.jpg, A and B side by side, full setting (upright and sideways)
- tone-<view>.jpg (with a first cut dir): step C6's first cut and the toned-down fall and stream, full setting
"""
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

PAIR = sys.argv[1] == 'pair'
if PAIR:
    sys.argv.pop(1)
after, before, out = (Path(p) for p in sys.argv[1:4])
first = Path(sys.argv[4]) if len(sys.argv) > 4 else None
out.mkdir(parents=True, exist_ok=True)
try:
    FONT = ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial Bold.ttf', 30)
except OSError:
    FONT = ImageFont.load_default()


def label(im, text):
    d = ImageDraw.Draw(im)
    w = d.textlength(text, font=FONT)
    d.rectangle((0, 0, w + 24, 46), fill=(20, 22, 26))
    d.text((12, 6), text, fill=(255, 255, 255), font=FONT)
    return im


def row(images, gap=12):
    h = max(i.height for i in images)
    sheet = Image.new('RGB', (sum(i.width for i in images) + gap * (len(images) - 1), h), (255, 255, 255))
    x = 0
    for i in images:
        sheet.paste(i, (x, 0))
        x += i.width + gap
    return sheet


def grid(images, cols, gap=12):
    rows = [row(images[k:k + cols], gap) for k in range(0, len(images), cols)]
    sheet = Image.new('RGB', (max(r.width for r in rows), sum(r.height for r in rows) + gap * (len(rows) - 1)), (255, 255, 255))
    y = 0
    for r in rows:
        sheet.paste(r, (0, y))
        y += r.height + gap
    return sheet


def save(im, name, width):
    if im.width > width:
        im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    im.save(out / name, quality=86)


if PAIR:
    name, la, lb = sys.argv[4:7]
    out.mkdir(parents=True, exist_ok=True)
    for view in ('upright', 'sideways'):
        pics = [label(Image.open(d / f'still-{view}-full.png').convert('RGB'), t) for d, t in ((after, la), (before, lb))]
        row(pics).save(out / f'{name}-{view}.png')
    sys.exit(0)

for view in ('upright', 'sideways'):
    frames = sorted((after / f'rec-{view}').glob('*.png'))
    if frames:
        picks = [frames[min(len(frames) - 1, k * 45)] for k in range(8)]
        shots = [label(Image.open(p).convert('RGB'), f'{int(p.stem) / 30:.1f} s') for p in picks]
        save(grid(shots, 4 if view == 'upright' else 2), f'contact-{view}.jpg', 3000)
for view in ('upright', 'sideways', 'desktop'):
    shots = [label(Image.open(after / f'still-{view}-{k}.png').convert('RGB'), t)
             for k, t in (('full', 'Full'), ('light', 'Light: no spray'), ('shed-all', 'Stepped down: foam and flames still'))]
    save(row(shots), f'light-{view}.jpg', 3000)
    b = before / f'still-{view}-full.png'
    if b.exists():
        save(row([label(Image.open(b).convert('RGB'), 'Before (main)'), label(Image.open(after / f'still-{view}-full.png').convert('RGB'), 'After')]),
             f'before-after-{view}.jpg', 3000)
    if first and (first / f'still-{view}-full.png').exists():
        save(row([label(Image.open(first / f'still-{view}-full.png').convert('RGB'), 'C6 first cut'), label(Image.open(after / f'still-{view}-full.png').convert('RGB'), 'Toned down')]),
             f'tone-{view}.jpg', 3000)
