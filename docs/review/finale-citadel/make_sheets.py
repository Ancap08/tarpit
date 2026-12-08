"""Turn the rendered PNGs into the JPEGs, the contact sheet and the detail-versus-game sheet,
and measure what the wow shots would cost to ship as stills or short clips.

    python3 docs/review/finale-citadel/make_sheets.py SCRATCH_DIR

SCRATCH_DIR holds citadel-*.png from citadel_scene.py and citadel_game.py. Needs Pillow;
the clip measurement also needs ffmpeg (skipped if it is missing).
"""
import json
import os
import shutil
import subprocess
import sys

from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = sys.argv[1]
BG, FG = (22, 24, 30), (238, 232, 218)
NAMES = {
    "citadel-portrait": "citadel-portrait.jpg",
    "citadel-landscape": "citadel-landscape.jpg",
    "citadel-wow-gate": "citadel-wow-gate-dusk.jpg",
    "citadel-wow-dawn": "citadel-wow-dawn.jpg",
    "citadel-game-weight-portrait": "citadel-game-weight-portrait.jpg",
    "citadel-game-weight-landscape": "citadel-game-weight-landscape.jpg",
}


def font(size):
    try:
        return ImageFont.load_default(size=size)
    except TypeError:
        return ImageFont.load_default()


def load(stem):
    return Image.open(os.path.join(SRC, stem + ".png")).convert("RGB")


def save_jpeg(img, name, q=87):
    path = os.path.join(HERE, name)
    img.save(path, quality=q, optimize=True, progressive=True)
    return path


def labelled(canvas, img, xy, text, size=22):
    d = ImageDraw.Draw(canvas)
    d.text((xy[0], xy[1]), text, fill=FG, font=font(size))
    canvas.paste(img, (xy[0], xy[1] + size + 10))


def contact_sheet():
    p = load("citadel-portrait")
    rights = [("Game view, landscape (844x390 framing): tier one in play, dusk", load("citadel-landscape")),
              ("Wow one: dusk, the ram breaks the great gate", load("citadel-wow-gate")),
              ("Wow two: dawn over the top tier, Grumblemaw at the last gate", load("citadel-wow-dawn"))]
    gap, lab = 18, 32
    rw, rh = 844, 390
    col_h = 3 * (rh + lab) + 2 * gap
    ph = col_h - lab
    pw = round(p.width * ph / p.height)
    W = gap + pw + gap + rw + gap
    H = 56 + col_h + gap
    c = Image.new("RGB", (W, H), BG)
    ImageDraw.Draw(c).text((gap, 14), "Concept D, the tiered citadel (detailed concept renders, Cycles)", fill=FG,
                           font=font(28))
    labelled(c, p.resize((pw, ph), Image.LANCZOS), (gap, 56), "Game view, portrait (390x844)")
    y = 56
    for text, img in rights:
        labelled(c, img.resize((rw, rh), Image.LANCZOS), (gap + pw + gap, y), text)
        y += rh + lab + gap
    return save_jpeg(c, "citadel-contact-sheet.jpg", 85)


def detail_vs_game():
    gap, lab = 18, 32
    dl, gl = load("citadel-landscape"), load("citadel-game-weight-landscape")
    dp, gp = load("citadel-portrait"), load("citadel-game-weight-portrait")
    rw, rh = 844, 390
    pw, ph = 390, 844
    W = gap + rw + gap + pw + gap + pw + gap
    H = 56 + max(2 * (rh + lab) + gap, ph + lab) + gap
    c = Image.new("RGB", (W, H), BG)
    ImageDraw.Draw(c).text((gap, 14), "Same layout, same camera: concept render (Cycles) against the game-weight .glb (EEVEE)",
                           fill=FG, font=font(26))
    labelled(c, dl.resize((rw, rh), Image.LANCZOS), (gap, 56), "Concept render")
    labelled(c, gl.resize((rw, rh), Image.LANCZOS), (gap, 56 + rh + lab + gap), "Game weight: 1.5 MB, 20k triangles")
    x = gap + rw + gap
    labelled(c, dp.resize((pw, ph), Image.LANCZOS), (x, 56), "Concept, portrait")
    labelled(c, gp.resize((pw, ph), Image.LANCZOS), (x + pw + gap, 56), "Game weight, portrait")
    return save_jpeg(c, "citadel-detail-vs-game.jpg", 85)


def ship_costs():
    """What a wow shot would cost on the site: a still, or a 5 second clip (a slow push-in made
    from the still, so it is a size test only, not the motion a real clip would have)."""
    out = {}
    for stem in ("citadel-wow-gate", "citadel-wow-dawn"):
        img = load(stem)
        for w, h in ((844, 390), (1688, 780)):
            tmp = os.path.join(SRC, f"{stem}-{w}.jpg")
            img.resize((w, h), Image.LANCZOS).save(tmp, quality=82, optimize=True, progressive=True)
            out[f"{stem} still {w}x{h} JPEG q82"] = os.path.getsize(tmp)
            webp = os.path.join(SRC, f"{stem}-{w}.webp")
            img.resize((w, h), Image.LANCZOS).save(webp, quality=80)
            out[f"{stem} still {w}x{h} WebP q80"] = os.path.getsize(webp)
    if shutil.which("ffmpeg"):
        src = os.path.join(SRC, "citadel-wow-gate.png")
        for w, h in ((844, 390), (1688, 780)):
            mp4 = os.path.join(SRC, f"clip-{w}.mp4")
            vf = (f"scale={w * 2}:{h * 2},zoompan=z='min(zoom+0.0012,1.18)':d=150:s={w}x{h}:fps=30,"
                  f"format=yuv420p")
            subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-loop", "1", "-i", src, "-vf", vf, "-t", "5",
                            "-c:v", "libx264", "-crf", "23", "-preset", "slow", "-movflags", "+faststart", mp4],
                           check=True)
            out[f"5 s clip {w}x{h} H.264 CRF 23 (push-in on a still)"] = os.path.getsize(mp4)
    with open(os.path.join(HERE, "citadel-ship-costs.json"), "w") as f:
        json.dump(out, f, indent=2)
    return out


def closeup():
    """The gate area of the landscape game view at full render size, so the spots and figures can
    be read (the full view shows the whole citadel and they are small)."""
    img = load("citadel-landscape")
    box = (430, 380, 1290, 780)
    return save_jpeg(img.crop(box), "citadel-landscape-closeup.jpg", 88)


if __name__ == "__main__":
    for stem, name in NAMES.items():
        save_jpeg(load(stem), name)
    print(closeup())
    print(contact_sheet())
    print(detail_vs_game())
    print(json.dumps(ship_costs(), indent=2))
