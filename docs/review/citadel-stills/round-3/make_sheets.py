"""Turn the PNGs from citadel_b1.py into the JPEGs and before/after sheets here.

    python3 docs/review/citadel-stills/round-3/make_sheets.py SCRATCH_DIR

Each render first gets the shipped game's colour grade (src/game/look3d/grade.ts,
the full-quality setting): bloom on what is nearly white, saturation 1.14, warm
lights and cool shadows, contrast 1.08 and a 0.22 vignette, in linear light as
the game does it. Needs Pillow and numpy. Each JPEG is saved at the highest
quality that keeps it under 600 KB.
"""
import io
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = Path(__file__).resolve().parent
SRC = Path(sys.argv[1])
ROUND2 = HERE.parent / "round-2"
BG, FG = (22, 24, 30), (238, 232, 218)
CAP = 600_000
GRADE = dict(bloom=0.32, threshold=0.82, contrast=1.08, saturation=1.14, vignette=0.22)


def font(size):
    for name in ("/System/Library/Fonts/Supplemental/Arial Bold.ttf", "/System/Library/Fonts/Helvetica.ttc"):
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            continue
    return ImageFont.load_default(size=size)


def save(img, path):
    for q in range(90, 50, -3):
        buf = io.BytesIO()
        img.save(buf, "JPEG", quality=q, optimize=True, progressive=True)
        if buf.tell() <= CAP:
            break
    path.write_bytes(buf.getvalue())
    return path.stat().st_size


def to_lin(c):
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def to_srgb(c):
    c = np.clip(c, 0, 1)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)


def smooth(e0, e1, v):
    t = np.clip((v - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


def grade(img):
    a = to_lin(np.asarray(img.convert("RGB"), np.float32) / 255)
    h, w, _ = a.shape
    luma = a[..., 0] * 0.2126 + a[..., 1] * 0.7152 + a[..., 2] * 0.0722
    # bloom: only what is nearly white, spread at three sizes as the bloom pass's mips do
    bright = np.clip(a - GRADE["threshold"], 0, None) / (1 - GRADE["threshold"])
    src = Image.fromarray((np.clip(bright, 0, 1) * 255).astype(np.uint8))
    glow = np.zeros_like(a)
    for r, wt in ((w / 400, 0.5), (w / 120, 0.3), (w / 40, 0.2)):
        glow += wt * np.asarray(src.filter(ImageFilter.GaussianBlur(r)), np.float32) / 255
    a = a + GRADE["bloom"] * glow
    luma = a[..., 0] * 0.2126 + a[..., 1] * 0.7152 + a[..., 2] * 0.0722
    a = luma[..., None] + (a - luma[..., None]) * GRADE["saturation"]
    t = smooth(0.05, 0.6, luma)[..., None]
    a = a * ((1 - t) * np.array([0.96, 0.99, 1.06], np.float32) + t * np.array([1.05, 1.01, 0.94], np.float32))
    a = (a - 0.18) * GRADE["contrast"] + 0.18
    yy, xx = np.mgrid[0:h, 0:w]
    d2 = ((xx / w - 0.5) ** 2 + (yy / h - 0.5) ** 2) * 2
    a = a * (1 - GRADE["vignette"] * smooth(0.25, 0.75, d2))[..., None]
    return Image.fromarray((to_srgb(np.clip(a, 0, None)) * 255 + 0.5).astype(np.uint8))


def labelled(img, text, w, h, size):
    tile = Image.new("RGB", (w, h + size + 14), BG)
    tile.paste(img.resize((w, h), Image.LANCZOS), (0, size + 14))
    ImageDraw.Draw(tile).text((8, 5), text, fill=FG, font=font(size))
    return tile


def pair(a, b, labels, w, h, size, out, title):
    pad = 16
    ta, tb = labelled(a, labels[0], w, h, size), labelled(b, labels[1], w, h, size)
    head = size + 22
    sheet = Image.new("RGB", (ta.width * 2 + pad * 3, ta.height + pad * 2 + head), BG)
    ImageDraw.Draw(sheet).text((pad, pad - 4), title, fill=FG, font=font(size + 2))
    sheet.paste(ta, (pad, pad + head))
    sheet.paste(tb, (ta.width + pad * 2, pad + head))
    return save(sheet, out)


def main():
    sizes = {}
    graded = {}
    for kind, name in (("landscape", "B1-landscape-1688x780.jpg"), ("portrait", "B1-portrait-780x1688.jpg"),
                       ("wide", "citadel-wide-B1-1920x1080.jpg")):
        src = SRC / f"B1-{kind}.png"
        if not src.exists():
            continue
        g = grade(Image.open(src))
        graded[kind] = g
        sizes[name] = save(g, HERE / name)
    before_l = Image.open(ROUND2 / "B1-landscape-1688x780.jpg")
    before_p = Image.open(ROUND2 / "B1-portrait-780x1688.jpg")
    if "landscape" in graded:
        sizes["before-after-landscape.jpg"] = pair(
            before_l, graded["landscape"], ("Round two B1", "Round three B1"), 844, 390, 18,
            HERE / "before-after-landscape.jpg", "Sideways, the game's landscape camera, at phone size (844 x 390)")
    if "portrait" in graded:
        sizes["before-after-portrait.jpg"] = pair(
            before_p, graded["portrait"], ("Round two B1", "Round three B1"), 390, 844, 16,
            HERE / "before-after-portrait.jpg", "Upright, the portrait camera (390 x 844)")
    print(json.dumps(sizes, indent=2))


main()
