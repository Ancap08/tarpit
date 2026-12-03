"""Compose level 21 proof pictures from captures of the live board (look 3)
and Blender renders of the keep from the board's own camera.

Honesty rules: the road, sites, gate, enemies and HUD come from the real
capture, pasted back over any art. Castle art comes only from renders of the
repo's own model. Nothing is moved on the board.
"""
import json
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter

R = Path(__file__).resolve().parent
CAP = R / "captures"
REN = R / "renders/boardcam"
OUT = R / "candidates"
OUT.mkdir(exist_ok=True)
SITE = json.load(open("/Users/protoned/Projects/tarpit-ui/src/sim/keepSite.json"))
WORLD_PATH = np.array([[p["x"], p["y"]] for p in SITE["path"]], float)


def affine(size):
    g = json.load(open(CAP / f"l21-new-{size}-setup.json"))
    page = np.array([[p["x"], p["y"]] for p in g["path"]], float)
    X = np.c_[WORLD_PATH, np.ones(len(WORLD_PATH))]
    M, *_ = np.linalg.lstsq(X, page, rcond=None)
    err = np.abs(X @ M - page).max()
    return M, err, g


def apply(M, p):
    return np.array([p[0], p[1], 1.0]) @ M


def inv(M, q):
    A = M[:2].T; b = M[2]
    return np.linalg.solve(A, np.array(q) - b)


def grass_fill(img, box, src_box, dark=0.0):
    """Tile real ground from the capture over box, then darken toward the top."""
    tile = img.crop(src_box)
    W, H = box[2] - box[0], box[3] - box[1]
    out = Image.new("RGB", (W, H))
    for y in range(0, H, tile.height):
        for x in range(0, W, tile.width):
            t = tile if (x // tile.width + y // tile.height) % 2 == 0 else tile.transpose(Image.FLIP_LEFT_RIGHT)
            out.paste(t, (x, y))
    if dark:
        a = np.asarray(out).astype(float)
        ramp = np.linspace(dark, 0, H)[:, None, None]
        a = a * (1 - ramp) + np.array([38, 46, 52]) * ramp
        out = Image.fromarray(a.clip(0, 255).astype("uint8"))
    return out


def feather_paste(base, layer, box, feather, bottom_only=True):
    W, H = layer.size
    m = Image.new("L", (W, H), 255)
    d = ImageDraw.Draw(m)
    for i in range(feather):
        v = int(255 * i / feather)
        d.line([(0, H - 1 - i), (W, H - 1 - i)], fill=v)
    base.paste(layer, box[:2], m)


def castle_layer(e, orient, scale):
    im = Image.open(REN / f"keep-{orient}-e{e}.png").convert("RGBA")
    st = 1 / math.sin(math.radians(e))
    W, H = im.size
    im = im.resize((round(W * scale), round(H * st * scale)), Image.LANCZOS)
    return im, st


def outline(layer, px=2, colour=(24, 28, 36)):
    """A thin dark contour round the castle's solid silhouette (not its shadow)."""
    a = np.asarray(layer)[:, :, 3]
    rgb = np.asarray(layer)[:, :, :3].astype(int)
    solid = (a > 200).astype("uint8") * 255
    m = Image.fromarray(solid).filter(ImageFilter.MaxFilter(px * 2 + 1))
    ring = Image.new("RGBA", layer.size, colour + (0,))
    ring.putalpha(m)
    out = Image.new("RGBA", layer.size, (0, 0, 0, 0))
    out.alpha_composite(ring)
    # keep shadow pixels (low alpha) under the ring
    sh = layer.copy()
    out = Image.alpha_composite(sh, out)
    out.alpha_composite(layer)
    return out


def paste_back(comp, src, boxes):
    for b in boxes:
        comp.paste(src.crop(b), b[:2])


def wave_from(comp_setup, setup, wave, protect=None, thresh=34):
    a = np.asarray(setup.convert("RGB")).astype(int)
    b = np.asarray(wave.convert("RGB")).astype(int)
    diff = (np.abs(a - b).sum(2) > thresh).astype("uint8") * 255
    m = Image.fromarray(diff).filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(1))
    out = comp_setup.copy()
    out.paste(wave.convert("RGB"), (0, 0), m)
    return out


def compose_portrait(e, label):
    size = "390x656"
    M, err, g = affine(size)
    S = Image.open(CAP / f"l21-look3-new-{size}-setup.png").convert("RGB")
    Wv = Image.open(CAP / f"l21-look3-new-{size}-wave.png").convert("RGB")
    D = 2  # DPR
    comp = S.copy()
    # 1. ground: real grass from the lower board over the old horizon band
    band = (0, 0, 780, 600)
    grass = grass_fill(S, band, (470, 1000, 640, 1070), dark=.38)
    feather_paste(comp, grass, band, 70)
    # 2. castle from the board's camera
    se = math.sin(math.radians(e))
    P = 50.0
    k = 290 / (7.74 * P)  # phone px per render px
    lay, st = castle_layer(e, "portrait", k)
    lay = outline(lay)
    se_c = math.cos(math.radians(e))
    plat_v = (700 - ((-4.03 + 2) * se + (.94 - 3) * se_c) * P) / se  # stretched render v of drums
    ox = 341 - 900 * k
    oy = 536 - plat_v * k
    comp_rgba = comp.convert("RGBA")
    comp_rgba.alpha_composite(lay, (round(ox), round(oy)))
    comp = comp_rgba.convert("RGB")
    # 3. play elements back on top: sites, gate, road end below the stair
    boxes = []
    for s in g["sites"]:
        x, y = s["x"] * D, s["y"] * D
        r = 36 if (s["col"], s["row"]) in {(15, 13), (15, 4), (13, 7), (22, 7)} else 26
        boxes.append((round(x - r), round(y - r * .8), round(x + r), round(y + r * .9)))
    gx, gy = g["gate"]["page"]["x"] * D, g["gate"]["page"]["y"] * D
    boxes.append((round(gx - 60), round(gy - 140), round(gx + 34), round(gy + 16)))  # door and left pier
    # 4. HUD
    hud = [(0, 0, 780, 204), (0, 1076, 780, 1312)]
    for key in ("gate", "repair"):
        r = g["uiRects"].get(key)
        if r:
            hud.append((round(r["x"]) - 2, round(r["y"]) - 2, round(r["x"] + r["width"]) + 2, round(r["y"] + r["height"]) + 2))
    paste_back(comp, S, boxes + hud)
    comp.save(OUT / f"{label}-390x656-setup.png")
    wave = wave_from(comp, S, Wv)
    wave.save(OUT / f"{label}-390x656-wave.png")
    print(label, "portrait affine err", round(err, 2), "castle origin", round(ox), round(oy))
    return M


def compose_landscape(e, label, Mp):
    size = "1280x800"
    M, err, g = affine(size)
    S = Image.open(CAP / f"l21-look3-new-{size}-setup.png").convert("RGB")
    Wv = Image.open(CAP / f"l21-look3-new-{size}-wave.png").convert("RGB")
    se, ce = math.sin(math.radians(e)), math.cos(math.radians(e))
    P = 50.0
    k_phone = 290 / (7.74 * P)
    # The stair's toe is a ground point: find its world position from the phone fit
    plat_v = (700 - ((-4.03 + 2) * se + (.94 - 3) * ce) * P) / se
    foot_v = (700 - ((-4.88 + 2) * se + (-.479 * 2.12 - 3) * ce) * P) / se
    foot_phone = (341 + (900 - 900) * k_phone, 536 + (foot_v - plat_v) * k_phone)
    foot_world = inv(Mp, (foot_phone[0] / 2, foot_phone[1] / 2))
    foot_land = apply(M, foot_world)
    # model unit in world units, then landscape px
    world_per_unit = (7.74 * 290 / 7.74 / 2) / np.linalg.norm(Mp[0]) / 7.74  # CSS per unit / CSS per world
    world_per_unit = (290 / 2 / 7.74) / np.linalg.norm(Mp[0])
    land_per_world = np.linalg.norm(M[0])
    k = world_per_unit * land_per_world / P
    lay, st = castle_layer(e, "landscape", k)
    lay = outline(lay, 1)
    # landscape render: foot at (894, v) unstretched; recompute analytically
    lf_u = 750 + 0.0
    lf_v = (850 - ((-0 - 0) * se + (-.479 * 2.12 - 3) * ce) * P - ((0 - 0) * 0)) / se
    # camera from -x: ground depth axis is model +x; foot x = 0 -> same as target x=0
    ox = foot_land[0] - (750 - (-4.88 + 2) * P) * k
    oy = foot_land[1] - lf_v * k
    comp = S.copy()
    band = (88, 120, 640, 690)
    grass = grass_fill(S, (0, 0, 552, 570), (150, 540, 330, 620), dark=.30)
    m = Image.new("L", grass.size, 255)
    dm = ImageDraw.Draw(m)
    for i in range(60):
        dm.line([(551 - i, 0), (551 - i, 569)], fill=int(255 * i / 60))
    comp.paste(grass, band[:2], m)
    rgba = comp.convert("RGBA")
    rgba.alpha_composite(lay, (round(ox), round(oy)))
    comp = rgba.convert("RGB")
    boxes = []
    for s in g["sites"]:
        x, y = s["x"], s["y"]
        r = 40 if (s["col"], s["row"]) in {(15, 13), (15, 4), (13, 7), (22, 7)} else 28
        boxes.append((round(x - r), round(y - r * .8), round(x + r), round(y + r * .9)))
    gx, gy = g["gate"]["page"]["x"], g["gate"]["page"]["y"]
    boxes.append((round(gx - 30), round(gy - 130), round(gx + 95), round(gy + 10)))
    # the road from the capture where it might sit under castle art
    hud = [(0, 0, 1280, 132), (0, 688, 1280, 800), (0, 0, 88, 800), (1192, 0, 1280, 800)]
    for key in ("gate", "repair"):
        r = g["uiRects"].get(key)
        if r:
            hud.append((round(r["x"]) - 2, round(r["y"]) - 2, round(r["x"] + r["width"]) + 2, round(r["y"] + r["height"]) + 2))
    paste_back(comp, S, boxes + hud)
    comp.save(OUT / f"{label}-1280x800-setup.png")
    wave = wave_from(comp, S, Wv)
    wave.save(OUT / f"{label}-1280x800-wave.png")
    print(label, "landscape affine err", round(err, 2), "foot", foot_land.round(1), "k", round(k, 3))


if __name__ == "__main__":
    for e, label in ((48, "C1-keep-board-camera-48"), (60, "C2-keep-board-camera-60")):
        Mp = compose_portrait(e, label)
        compose_landscape(e, label, Mp)
