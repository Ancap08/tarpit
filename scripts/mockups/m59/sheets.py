"""One comparison sheet per size: look 1, look 3 (today) and the candidates."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
R = Path(__file__).resolve().parent; C = R / "candidates"; CAP = R / "captures"
REV = Path("/Users/protoned/Projects/tarpit-ui/docs/review")
BIG = ImageFont.truetype("/System/Library/Fonts/Supplemental/Arial Bold.ttf", 40)
MID = ImageFont.truetype("/System/Library/Fonts/Supplemental/Arial Bold.ttf", 32)
SM = ImageFont.truetype("/System/Library/Fonts/Supplemental/Arial.ttf", 24)
def sheet(out, cols, rows, cw, title):
    # cols: [(label, sublabel)], rows: [[path or None per col]], cw: cell width
    cells = [[Image.open(p).convert("RGB") if p else None for p in r] for r in rows]
    ch = max(int(i.height * cw / i.width) for r in cells for i in r if i)
    head, rowlab = 190, 44
    W = len(cols) * (cw + 20) + 20; H = 80 + head + len(rows) * (ch + rowlab + 20)
    S = Image.new("RGB", (W, H), (245, 243, 238)); d = ImageDraw.Draw(S)
    d.text((20, 18), title, font=BIG, fill=(20, 20, 20))
    for j, (lab, sub) in enumerate(cols):
        x = 20 + j * (cw + 20)
        top, _, rest = lab.partition(": ")
        d.text((x, 86), top, font=BIG, fill=(20, 20, 20)); d.text((x, 136), rest, font=MID, fill=(20, 20, 20))
        d.text((x, 180), sub, font=SM, fill=(70, 70, 70))
    for i, r in enumerate(cells):
        y0 = 80 + head + i * (ch + rowlab + 20)
        for j, im in enumerate(r):
            x = 20 + j * (cw + 20)
            if im is None: continue
            lab = rows_labels[i][j]
            d.text((x, y0), lab, font=SM, fill=(40, 40, 40))
            im = im.resize((cw, int(im.height * cw / im.width)), Image.LANCZOS)
            S.paste(im, (x, y0 + rowlab))
    S.save(out); print(out, S.size)
cands = [("C1-keep-front-full-size", "C1: CASTLE FRONT, FULL SIZE", "board's camera and light; spires off the top"),
         ("C2-whole-keep-compact", "C2: WHOLE KEEP, COMPACT", "board's camera and light; whole keep in view"),
         ("C3-castle-behind-larger", "C3: CASTLE BEHIND, LARGER", "today's plates, bigger, less haze")]
cols = [("LOOK 1: ORIGINAL", "rejected (m57 picture)"), ("LOOK 3: TODAY", "rejected, live now (m58)")] + [(a, b) for _, a, b in cands]
rows_labels = [["before the first wave, 390x844"] + ["before the first wave"] * 4,
               ["look 2 (seated), wave held at the gate"] + ["wave 1 held at the gate"] * 4]
sheet(C / "SHEET-level21-phone-390x656.png", cols,
      [[REV / "m57/before-level21-390x844.png", CAP / "l21-look3-new-390x656-setup.png"] + [C / f"{n}-390x656-setup.png" for n, _, _ in cands],
       [REV / "m57/after-level21-390x656-wave.png", CAP / "l21-look3-new-390x656-wave.png"] + [C / f"{n}-390x656-wave.png" for n, _, _ in cands]],
      520, "Level 21, Rent Overdue: phone 390x656 (new interface)")
rows_labels = [["before the first wave"] * 5,
               ["look 2 (seated), wave at the gate"] + ["wave 1 held at the gate"] * 4]
sheet(C / "SHEET-level21-wide-1280x800.png", cols,
      [[REV / "m57/before-level21-1280x800.png", CAP / "l21-look3-new-1280x800-setup.png"] + [C / f"{n}-1280x800-setup.png" for n, _, _ in cands],
       [REV / "m58/today-wide-gate.png", CAP / "l21-look3-new-1280x800-wave.png"] + [C / f"{n}-1280x800-wave.png" for n, _, _ in cands]],
      760, "Level 21, Rent Overdue: wide 1280x800 (new interface)")
