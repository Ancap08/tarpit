"""Citadel C5 follow-up: the sideways-camera review sheets (&lcam=).

    python3 scripts/art/citadel/lcam_sheets.py CAPTURE_DIR OUT_DIR

CAPTURE_DIR is c5Capture.spec.ts's output with MODE=lcam. Writes
lcam-sideways-844x390.jpg and lcam-sideways-870x300.jpg: today's camera (a)
and the candidates b, c and d side by side, two by two, each at the page's
CSS size, with round five's mid-game set-up.
"""
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

cap, out = Path(sys.argv[1]), Path(sys.argv[2])
out.mkdir(parents=True, exist_ok=True)
LABELS = {
    "a": "a: today (the shared camera, 35 deg up, 36 deg lens)",
    "b": "b: 39 deg up, 36 deg lens, turned 6 deg",
    "c": "c: 36 deg up, 18 deg lens (largest cells)",
    "d": "d: 51 deg up, 18 deg lens, turned 3 deg",
}
try:
    FONT = ImageFont.truetype("/System/Library/Fonts/Helvetica.ttc", 20)
except OSError:
    FONT = ImageFont.load_default()
LABEL_H, GAP = 30, 10

for size in ["844x390", "870x300"]:
    w, h = (int(v) for v in size.split("x"))
    tiles = []
    for cam in "abcd":
        im = Image.open(cap / f"lcam-{cam}-{size}.png").convert("RGB").resize((w, h), Image.LANCZOS)
        tile = Image.new("RGB", (w, h + LABEL_H), "white")
        tile.paste(im, (0, LABEL_H))
        ImageDraw.Draw(tile).text((6, 4), LABELS[cam], fill="black", font=FONT)
        tiles.append(tile)
    tw, th = tiles[0].size
    sheet = Image.new("RGB", (2 * tw + GAP, 2 * th + GAP), "white")
    for i, t in enumerate(tiles):
        sheet.paste(t, ((i % 2) * (tw + GAP), (i // 2) * (th + GAP)))
    sheet.save(out / f"lcam-sideways-{size}.jpg", quality=88)
    print(out / f"lcam-sideways-{size}.jpg", sheet.size)
