"""Stretch, trim and encode the level 21 board-camera exposures."""

import json
import sys
from pathlib import Path

from PIL import Image, ImageChops, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "public/assets/keep"
PROJECTION = ROOT / "src/game/keep/rentKeepProjection.json"


def read_plate(path, size):
    with Image.open(path) as plate:
        # This undoes the camera's foreshortening of horizontal ground.
        # After the stretch a ground point and a map point use the same scale.
        return plate.convert("RGBA").resize(size, Image.Resampling.LANCZOS)


def pack(plate, name, left, top, alpha_floor=0):
    min_x, min_y, max_x, max_y = plate.getchannel("A").getbbox()
    # Crop on whole board pixels, keeping room for the edge sample when scaled.
    x = max(0, min_x//2-1)
    y = max(0, min_y//2-1)
    right = min(plate.width//2, (max_x+1)//2+1)
    bottom = min(plate.height//2, (max_y+1)//2+1)
    width, height = right-x, bottom-y
    crop = plate.crop((x*2, y*2, right*2, bottom*2))
    half = crop.resize((width, height), Image.Resampling.LANCZOS)
    if alpha_floor:
        # Drop the resampler's nearly transparent ringing outside masonry.
        for density in (crop, half):
            density.putalpha(density.getchannel("A").point(lambda a: a if a >= alpha_floor else 0))
    crop.save(OUT/f"{name}.webp", quality=88, method=6)
    half.save(OUT/f"{name}-half.webp", quality=88, method=6)
    return {"x": left+x, "y": top+y, "width": width, "height": height}


def top_spire(castle, left, top):
    opaque = castle.getchannel("A").point(lambda value: 255 if value > 192 else 0)
    x, y, right, _ = opaque.getbbox()
    xs = [column for column in range(x, right) if opaque.getpixel((column, y))]
    return {"x": left+sum(xs)/len(xs)/2, "y": top+y/2}


def centroid(alpha, left, top):
    weight, moment_x, moment_y = 0, 0, 0
    for index, value in enumerate(alpha.getdata()):
        y, x = divmod(index, alpha.width)
        weight += value
        moment_x += value*(x+.5)
        moment_y += value*(y+.5)
    return {"x": round(left+moment_x/(weight*2), 3),
            "y": round(top+moment_y/(weight*2), 3)}


def main(scratch, frames):
    projection = json.loads((scratch/"board-projection.json").read_text())
    for orientation, (left, top, width, height) in frames.items():
        size = (width*2, height*2)
        castle = read_plate(scratch/f"{orientation}-castle.png", size)
        exposure = read_plate(scratch/f"{orientation}-shadow.png", size)
        # The matte shows only direct light lost to the model. Dusk's ambient
        # light still reaches the grass, including the lee behind the towers.
        alpha = exposure.getchannel("A").filter(ImageFilter.GaussianBlur(3.5))
        alpha = alpha.point(lambda value: round(max(0, value-18)*.35))
        # The portrait shadow runs out of the render below the gate tower.
        # Taper its penumbra before that edge, where it reaches open grass.
        if orientation == "portrait":
            fade = Image.new("L", (1, size[1]), 255)
            edge = 36
            for row in range(edge):
                t = (edge-1-row)/(edge-1)
                fade.putpixel((0, size[1]-edge+row), round(255*t*t*(3-2*t)))
            alpha = ImageChops.multiply(alpha, fade.resize(size))
        shadow = Image.new("RGBA", size, (46, 46, 39, 0))
        shadow.putalpha(alpha)
        projection[orientation]["spire"] = top_spire(castle, left, top)
        footprint = read_plate(scratch/f"{orientation}-footprint.png", size)
        projection[orientation]["shadowOrigin"] = centroid(footprint.getchannel("A"), left, top)
        projection[orientation]["castle"] = pack(castle, f"rent-keep-{orientation}", left, top, alpha_floor=5)
        projection[orientation]["shadow"] = pack(shadow, f"rent-shadow-{orientation}", left, top)
    PROJECTION.write_text(json.dumps(projection, indent=2)+"\n")


if __name__ == "__main__":
    main(Path(sys.argv[1]), json.loads(sys.argv[2]))
