"""Place the baseline, C2 mock-up and production capture at their CSS size."""
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

scratch = Path(sys.argv[1])
review = Path('docs/review/m59')
font = ImageFont.load_default(size=20)
entries = [('phone', '390x656'), ('wide', '1280x800')]
for orientation, size in entries:
    names = [scratch / f'baseline-c2-{size}-wave.png',
             review / f'C2-whole-keep-compact-{size}-wave.png',
             scratch / f'built-c2-{size}-wave.png']
    labels = ['Look 3', 'C2 mock-up', 'Built game']
    width, height = [int(n) for n in size.split('x')]
    margin, gap, top = 12, 12, 46
    sheet = Image.new('RGB', (2 * margin + width * 3 + 2 * gap, height + top + margin), '#11181c')
    draw = ImageDraw.Draw(sheet)
    for index, (name, label) in enumerate(zip(names, labels)):
        image = Image.open(name).convert('RGB')
        if image.size != (width, height):
            assert image.size == (width * 2, height * 2), (name, image.size)
            image = image.resize((width, height), Image.Resampling.LANCZOS)
        x = margin + index * (width + gap)
        draw.text((x, margin), label, font=font, fill='#e6eeea')
        sheet.paste(image, (x, top))
    sheet.save(review / 'build' / f'build-vs-mockup-{orientation}.png', optimize=True)
