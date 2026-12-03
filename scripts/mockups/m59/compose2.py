"""Compose level 21 candidate pictures (research only).

Board, road, sites, gate, enemies and HUD are the live capture of look 3,
pasted back over any new art. Castle art is Blender renders of the repo's own
model (renders/boardcam). Ground under the castle is code-drawn from the
capture's own grass colour.
"""
import json
import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

R = Path(__file__).resolve().parent
CAP, REN, OUT = R / "captures", R / "renders/boardcam", R / "candidates"
OUT.mkdir(exist_ok=True)
HIGH = {(15, 13), (15, 4), (13, 7), (22, 7)}


def geo(size):
    return json.load(open(CAP / f"l21-new-{size}-setup.json"))


def code_ground(size, base, dark_top, seed=7):
    """Flat painted ground in the capture's grass colour with soft blotches."""
    W, H = size
    rng = np.random.default_rng(seed)
    small = rng.normal(0, 1, (H // 40 + 2, W // 40 + 2))
    noise = np.asarray(Image.fromarray(((small + 3) * 40).clip(0, 255).astype("uint8")).resize((W, H), Image.BICUBIC)).astype(float) / 255 - .5
    img = np.ones((H, W, 3)) * np.array(base, float)
    img *= (1 + noise[:, :, None] * .10)
    ramp = np.clip(1 - np.arange(H) / (H * .55), 0, 1)[:, None, None] * dark_top
    img = img * (1 - ramp) + np.array([44, 52, 50]) * ramp
    return Image.fromarray(img.clip(0, 255).astype("uint8"))


def grass_colour(S, box):
    a = np.asarray(S.crop(box)).reshape(-1, 3).astype(int)
    g = a[(a[:, 1] > a[:, 0] + 6) & (a[:, 1] > a[:, 2] + 8)]
    return tuple(np.median(g, 0))


def not_grass(img):
    a = np.asarray(img).astype(int)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    grass = (g > r + 4) & (g > b + 6) & (np.maximum(np.maximum(r, g), b) < 168)
    return ~grass


def mask_from_shapes(size, ellipses=(), polylines=(), rects=()):
    m = Image.new("L", size, 0)
    d = ImageDraw.Draw(m)
    for e in ellipses:
        d.ellipse(e, fill=255)
    for pts, w in polylines:
        d.line(pts, fill=255, width=w, joint="curve")
        for x, y in (pts[0], pts[-1]):
            d.ellipse((x - w / 2, y - w / 2, x + w / 2, y + w / 2), fill=255)
    for r in rects:
        d.rectangle(r, fill=255)
    return m


def paste_play(comp, S, g, D, road_w, keep_end=40, hud_rects=()):
    """Road, sites and gate from the capture back over everything."""
    W, H = S.size
    path = [(p["x"] * D, p["y"] * D) for p in g["path"]]
    # stop the road short of its last point so the keep's stair can take it
    end = path[-1]; cut = []
    for p in path:
        if math.dist(p, end) > keep_end:
            cut.append(p)
    road = mask_from_shapes((W, H), polylines=[(cut, road_w)])
    comp.paste(S, (0, 0), road.filter(ImageFilter.GaussianBlur(1.5)))
    ell = []
    for s in g["sites"]:
        x, y = s["x"] * D, s["y"] * D
        r = (34 if (s["col"], s["row"]) in HIGH else 24) * D / 2
        ell.append((x - r, y - r * .85, x + r, y + r * .95))
    m = np.asarray(mask_from_shapes((W, H), ellipses=ell)) > 0
    m &= not_grass(S)
    gx, gy = g["gate"]["page"]["x"] * D, g["gate"]["page"]["y"] * D
    gm = np.asarray(mask_from_shapes((W, H), rects=[(gx - 30 * D, gy - 70 * D, gx + 30 * D, gy + 8 * D)])) > 0
    m |= gm & not_grass(S)
    mm = Image.fromarray((m * 255).astype("uint8")).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(.8))
    comp.paste(S, (0, 0), mm)
    for r in hud_rects:
        comp.paste(S.crop(r), r[:2])
    return comp


def hud_rects(g, size, D):
    W, H = size
    rects = []
    k, ox = (1103.4375 / 960, 88) if W == 1280 else (1, 0)
    for key, r in g["uiRects"].items():
        x, y, w, h = ox + r["x"] * k, r["y"] * k, r["width"] * k, r["height"] * k
        rects.append((int(x) - 3, int(y) - 3, int(x + w) + 3, int(y + h) + 3))
    return rects


def wave_from(comp, S, Wv, thresh=34):
    a = np.asarray(S).astype(int); b = np.asarray(Wv).astype(int)
    diff = (np.abs(a - b).sum(2) > thresh).astype("uint8") * 255
    m = Image.fromarray(diff).filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(1))
    out = comp.copy(); out.paste(Wv, (0, 0), m)
    return out


def stretched(path, e, size):
    im = Image.open(path).convert("RGBA")
    return im.resize(size, Image.LANCZOS)


def build(label, size, D, castle, ground_mask_fn, top_hud, extra_hud=()):
    S = Image.open(CAP / f"l21-look3-new-{size}-setup.png").convert("RGB")
    Wv = Image.open(CAP / f"l21-look3-new-{size}-wave.png").convert("RGB")
    g = geo(size)
    gw = json.load(open(CAP / f"l21-new-{size}-wave.json"))
    gc = grass_colour(S, (0, S.height // 2, S.width, S.height * 3 // 4))
    ground = code_ground(S.size, gc, .45)
    base = S.copy()
    base.paste(ground, (0, 0), ground_mask_fn(S.size).filter(ImageFilter.GaussianBlur(25)))
    rgba = base.convert("RGBA")
    if castle is not None:
        rgba.alpha_composite(castle)
    base = paste_play(rgba.convert("RGB"), S, g, D, road_w=30 * D)
    fixed = [top_hud] + list(extra_hud)
    hs = fixed + hud_rects(g, S.size, D)
    if S.width == 1280:
        hs.append((943, 190, 1072, 264))  # the road banner, shown before a wave only
    hw = fixed + hud_rects(gw, S.size, D)
    setup = base.copy()
    for r in hs:
        setup.paste(S.crop(r), r[:2])
    setup.save(OUT / f"{label}-{size}-setup.png")
    # wave: enemies and gate damage from the wave capture, outside any HUD
    a = np.asarray(S).astype(int); b = np.asarray(Wv).astype(int)
    diff = (np.abs(a - b).sum(2) > 34)
    hm = np.asarray(mask_from_shapes(S.size, rects=hs + hw)) > 0
    diff &= ~hm
    m = Image.fromarray((diff * 255).astype("uint8")).filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(1))
    wave = base.copy(); wave.paste(Wv, (0, 0), m)
    for r in hw + ([(943, 190, 1072, 264)] if S.width == 1280 else []):
        wave.paste(Wv.crop(r), r[:2])
    wave.save(OUT / f"{label}-{size}-wave.png")
    print("wrote", label, size)


def outline(layer, px=2, colour=(26, 30, 38)):
    a = np.asarray(layer)[:, :, 3]
    solid = Image.fromarray(((a > 215) * 255).astype("uint8")).filter(ImageFilter.MaxFilter(px * 2 + 1))
    ring = Image.new("RGBA", layer.size, colour + (0,)); ring.putalpha(solid)
    out = layer.copy(); out.alpha_composite(ring); out.alpha_composite(layer)
    return out


def layout_castle(name, page, e):
    im = Image.open(REN / f"{name}.png").convert("RGBA").resize(page, Image.LANCZOS)
    return outline(im, 2 if page[0] < 1000 else 1)


def c1_portrait_castle():
    e = 48; P = 50.0; k = 290 / (7.74 * P)
    se, ce = math.sin(math.radians(e)), math.cos(math.radians(e))
    im = Image.open(REN / "keep-portrait-e48.png").convert("RGBA")
    im = im.resize((round(im.width * k), round(im.height / se * k)), Image.LANCZOS)
    plat_v = (700 - ((-4.03 + 2) * se + (.94 - 3) * ce) * P) / se
    ox, oy = round(341 - 900 * k), round(536 - plat_v * k)
    canvas = Image.new("RGBA", (780, 1312), (0, 0, 0, 0))
    canvas.alpha_composite(im.crop((max(0, -ox), max(0, -oy), im.width, im.height)), (max(0, ox), max(0, oy)))
    return outline(canvas)


def c3_castle(page, wide, scale, anchor, cut_y, haze=.28):
    """Look 3's own plates (eye-level camera), larger and less hazed."""
    names = ["far-wide", "crown-wide", "gate-wide"] if wide else ["far", "crown", "gate"]
    plate = None
    for n in names:
        im = Image.open(f"/Users/protoned/Projects/tarpit-ui/public/assets/keep/{n}.webp").convert("RGBA")
        plate = im if plate is None else Image.alpha_composite(plate, im)
    plate = plate.crop((0, 0, plate.width, cut_y))
    a = np.asarray(plate).astype(float)
    fade = np.clip((cut_y - np.arange(cut_y)) / (cut_y * .12), 0, 1)[:, None]
    a[..., 3] *= fade
    air = np.array([119, 125, 131], float)
    a[..., :3] = a[..., :3] * (1 - haze) + air * haze
    plate = Image.fromarray(a.clip(0, 255).astype("uint8"))
    plate = plate.resize((round(plate.width * scale), round(plate.height * scale)), Image.LANCZOS)
    canvas = Image.new("RGBA", page, (0, 0, 0, 0))
    canvas.alpha_composite(plate, (round(anchor[0] - plate.width / 2), round(anchor[1] - plate.height)))
    return canvas


def portrait_ground_mask(size):
    W, H = size
    return mask_from_shapes(size, rects=[(0, 0, W, 610)])


def landscape_ground_mask(size):
    W, H = size
    return mask_from_shapes(size, rects=[(0, 0, W, 250), (0, 0, 640, H)])


def c3_ground_portrait(size):
    return mask_from_shapes(size, rects=[(0, 0, size[0], 300)])


def c3_ground_landscape(size):
    return mask_from_shapes(size, rects=[(0, 0, size[0], 200)])


if __name__ == "__main__":
    build("C3-castle-behind-larger", "390x656", 2, c3_castle((780, 1312), False, .27, (380, 520), 1480), c3_ground_portrait, (0, 0, 780, 204))
    build("C3-castle-behind-larger", "1280x800", 1, c3_castle((1280, 800), True, .27, (520, 300), 1020), c3_ground_landscape, (0, 0, 1280, 132),
          extra_hud=[(0, 0, 88, 800), (1192, 0, 1280, 800), (0, 688, 1280, 800)])
    build("C1-keep-front-full-size", "390x656", 2, c1_portrait_castle(), portrait_ground_mask, (0, 0, 780, 204))
    build("C1-keep-front-full-size", "1280x800", 1, layout_castle("C1-landscape", (1280, 800), 48), landscape_ground_mask, (0, 0, 1280, 132),
          extra_hud=[(0, 0, 88, 800), (1192, 0, 1280, 800), (0, 688, 1280, 800)])
    build("C2-whole-keep-compact", "390x656", 2, layout_castle("C2-portrait", (780, 1312), 55), portrait_ground_mask, (0, 0, 780, 204))
    build("C2-whole-keep-compact", "1280x800", 1, layout_castle("C2-landscape", (1280, 800), 55), landscape_ground_mask, (0, 0, 1280, 132),
          extra_hud=[(0, 0, 88, 800), (1192, 0, 1280, 800), (0, 688, 1280, 800)])
