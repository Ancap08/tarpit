"""Turn the PNGs from citadel_b.py into the JPEGs and contact sheets in this folder.

    python3 docs/review/citadel-stills/round-2/make_sheets.py SCRATCH_DIR

Needs Pillow. Each JPEG is saved at the highest quality that keeps it under 600 KB.
"""
import io
import json
import shutil
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent
SRC = Path(sys.argv[1])
BG, FG = (22, 24, 30), (238, 232, 218)
CAP = 600_000
TAKES = {
    "B1": "Switchbacks, then the bridge",
    "B2": "Switchbacks to the cleft gate",
}


def font(size):
    for name in ("/System/Library/Fonts/Supplemental/Arial Bold.ttf", "/System/Library/Fonts/Helvetica.ttc"):
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            continue
    return ImageFont.load_default(size=size)


def save(img, path):
    for q in range(88, 50, -4):
        buf = io.BytesIO()
        img.save(buf, "JPEG", quality=q, optimize=True, progressive=True)
        if buf.tell() <= CAP:
            break
    path.write_bytes(buf.getvalue())
    print(f"{path.name}: {img.size[0]}x{img.size[1]}, q{q}, {buf.tell() // 1024} KB")


def sheet(kind, size, cols):
    tiles = [(t, Image.open(SRC / f"{t}-{kind}.png").convert("RGB")) for t in TAKES]
    w, h = size
    pad, head = 24, 70
    rows = (len(tiles) + cols - 1) // cols
    out = Image.new("RGB", (cols * w + (cols + 1) * pad, rows * (h + head) + (rows + 1) * pad), BG)
    d = ImageDraw.Draw(out)
    for i, (t, im) in enumerate(tiles):
        x = pad + (i % cols) * (w + pad)
        y = pad + (i // cols) * (h + head + pad)
        d.text((x, y + 4), t, font=font(54), fill=(255, 214, 120))
        d.text((x + 82, y + 20 if w > 600 else y + 26), TAKES[t], font=font(30 if w > 600 else 17), fill=FG)
        out.paste(im.resize((w, h), Image.LANCZOS), (x, y + head))
    save(out, HERE / f"contact-{kind}.jpg")


def main():
    for t in TAKES:
        for kind, size in (("landscape", (1688, 780)), ("portrait", (780, 1688))):
            im = Image.open(SRC / f"{t}-{kind}.png").convert("RGB")
            save(im, HERE / f"{t}-{kind}-{size[0]}x{size[1]}.jpg")
    for wide in sorted(SRC.glob("*-wide.png")):
        t = wide.stem.split("-")[0]
        save(Image.open(wide).convert("RGB"), HERE / f"citadel-wide-{t}-1920x1080.jpg")
    sheet("landscape", (844, 390), 2)
    sheet("portrait", (390, 844), 2)
    costs = json.loads((SRC / "costs.json").read_text())
    (HERE / "costs.json").write_text(json.dumps(costs, indent=2) + "\n")


main()
