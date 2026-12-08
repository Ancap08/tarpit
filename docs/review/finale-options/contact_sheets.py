"""Make one contact sheet per option: portrait, landscape and the wow shot side by side.

    python3 docs/review/finale-options/contact_sheets.py
"""
import os

from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
TITLES = {
    "a": "Option A: the Keep as a backdrop (a normal road level, the castle huge behind it)",
    "b": "Option B: the true siege (two roads, one gate, build on the wall, three phases)",
    "c": "Option C: the Spiral Keep (one road twice round a hill, fall back ring by ring, night to dawn)",
}
GAP, BAR = 16, 56
BG, FG = (24, 28, 36), (240, 236, 224)


def font(size):
    try:
        return ImageFont.load_default(size=size)
    except TypeError:
        return ImageFont.load_default()


def sheet(opt):
    p = Image.open(os.path.join(HERE, f"option-{opt}-portrait.png")).convert("RGB")
    l = Image.open(os.path.join(HERE, f"option-{opt}-landscape.png")).convert("RGB")
    w = Image.open(os.path.join(HERE, f"option-{opt}-wow.png")).convert("RGB")
    right_h = l.height + w.height + BAR + GAP
    height = BAR + max(p.height + BAR, right_h + BAR) + GAP
    width = GAP + p.width + GAP + l.width + GAP
    img = Image.new("RGB", (width, height), BG)
    d = ImageDraw.Draw(img)
    d.text((GAP, 12), TITLES[opt], fill=FG, font=font(30))
    y0 = BAR
    d.text((GAP, y0 + 12), "Portrait, 390x844 framing", fill=FG, font=font(24))
    img.paste(p, (GAP, y0 + BAR))
    x1 = GAP + p.width + GAP
    d.text((x1, y0 + 12), "Landscape, 844x390 framing", fill=FG, font=font(24))
    img.paste(l, (x1, y0 + BAR))
    yw = y0 + BAR + l.height + GAP
    d.text((x1, yw + 12), "Wow moment", fill=FG, font=font(24))
    img.paste(w, (x1, yw + BAR))
    img = img.resize((img.width // 2, img.height // 2), Image.LANCZOS)
    out = os.path.join(HERE, f"option-{opt}-contact-sheet.png")
    img.save(out, optimize=True)
    print("wrote", out, img.size)


for o in "abc":
    sheet(o)
