"""Citadel step C5: the review sheets in docs/review/citadel-c5/ from the captures.

    python3 scripts/art/citadel/c5_sheets.py CAPTURE_DIR ROUND5_DIR OUT_DIR

CAPTURE_DIR is c5Capture.spec.ts's output (MODE=stills); ROUND5_DIR is round
five's folder (docs/review/citadel-stills/round-5 in the citadel-stills
worktree), read only.
"""
import sys
from pathlib import Path

from PIL import Image, ImageDraw

cap, r5, out = (Path(a) for a in sys.argv[1:4])
out.mkdir(parents=True, exist_ok=True)
LABEL_H = 22


def labelled(im, text):
    sheet = Image.new("RGB", (im.width, im.height + LABEL_H), "white")
    sheet.paste(im.convert("RGB"), (0, LABEL_H))
    ImageDraw.Draw(sheet).text((6, 5), text, fill="black")
    return sheet


def row(images, gap=8):
    w = sum(i.width for i in images) + gap * (len(images) - 1)
    h = max(i.height for i in images)
    sheet = Image.new("RGB", (w, h), "white")
    x = 0
    for i in images:
        sheet.paste(i, (x, 0))
        x += i.width + gap
    return sheet


def column(images, gap=8):
    w = max(i.width for i in images)
    h = sum(i.height for i in images) + gap * (len(images) - 1)
    sheet = Image.new("RGB", (w, h), "white")
    y = 0
    for i in images:
        sheet.paste(i, (0, y))
        y += i.height + gap
    return sheet


def save(im, name):
    im.save(out / name, quality=88)


# Round five beside the game, at phone size (CSS px) and at twice that.
for view, (w, h), lay in (("upright", (390, 844), row), ("sideways", (844, 390), column)):
    big = f"{w * 2}x{h * 2}"
    r5_still = Image.open(r5 / f"art-{view}-{big}.jpg")
    full = Image.open(cap / f"art-{view}-{big}-full.png")
    light = Image.open(cap / f"art-{view}-{big}-light.png")
    small = [labelled(i.resize((w, h), Image.LANCZOS), t) for i, t in
             ((r5_still, "Round five (Blender)"), (full, "In game, full"), (light, "In game, light"))]
    save(lay(small), f"compare-{view}-{w}x{h}.jpg")
    for i, t in ((full, "full"), (light, "light")):
        save(i.convert("RGB"), f"game-{view}-{big}-{t}.jpg")
    save(Image.open(cap / f"bare-{view}-{big}.png").convert("RGB"), f"game-bare-{view}-{big}.jpg")

save(Image.open(cap / "art-desktop-1280x800-full.png").convert("RGB"), "game-desktop-1280x800-full.jpg")
save(Image.open(cap / "art-desktop-1280x800-light.png").convert("RGB"), "game-desktop-1280x800-light.jpg")

# The yard's road, close: round five's still and the game's, the same set-up, at twice phone size.
YARD = {"upright": (300, 300, 780, 860), "sideways": (500, 0, 1100, 420)}
for view, box in YARD.items():
    big = "780x1688" if view == "upright" else "1688x780"
    before = Image.open(r5 / f"art-{view}-{big}.jpg").crop(box)
    after = Image.open(cap / f"art-{view}-{big}-full.png").crop(box)
    bare = Image.open(cap / f"bare-{view}-{big}.png").crop(box)
    save(row([labelled(before, "Before: round five"), labelled(after, "After: in game, same set-up"),
              labelled(bare, "After: before the first wave")]), f"yard-road-{view}.jpg")

# The gate whole, broken and fallen.
GATE = {"upright": (470, 520, 790, 800), "sideways": (620, 140, 1000, 420)}
for view, box in GATE.items():
    save(row([labelled(Image.open(cap / f"gate-{n}-{view}.png").crop(box), t) for n, t in
              (("1-whole", "Whole"), ("2-broken", "Broken (30%)"), ("3-fallen", "Fallen"))]), f"gate-{view}.jpg")
