"""Crop the actual supplied 1536x1024 reference and pair it with real app captures.
Never generates a reference or substitutes another design. Requires Pillow.
"""
import argparse
import hashlib
import json
from pathlib import Path
from PIL import Image, ImageDraw, ImageOps

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--reference', type=Path, required=True)
parser.add_argument('--screenshots', type=Path, default=Path('docs/screenshots/approved-concept/390'))
parser.add_argument('--output', type=Path, default=Path('artifacts/approved-concept/comparisons'))
args = parser.parse_args()
reference = Image.open(args.reference).convert('RGB')
# Content bounds in the only approved concept; omit presentation labels/phone frames.
rectangles = {
    'home': (20, 133, 195, 565),
    'ride': (221, 133, 390, 565),
    'progress': (416, 133, 584, 565),
    'details': (609, 133, 779, 565),
    'map': (800, 133, 963, 565),
    'history': (991, 133, 1154, 565),
    'resort': (1180, 133, 1336, 565),
    'profile': (1361, 133, 1520, 565),
}
args.output.mkdir(parents=True, exist_ok=True)
for name, rect in rectangles.items():
    scaled = tuple(round(v * (reference.width / 1536 if i % 2 == 0 else reference.height / 1024)) for i, v in enumerate(rect))
    crop = reference.crop(scaled)
    capture = Image.open(args.screenshots / f'{name}.png').convert('RGB')
    paired = Image.new('RGB', (800, 894), '#0B1520')
    draw = ImageDraw.Draw(paired)
    draw.text((12, 10), 'Approved reference', fill='white')
    draw.text((412, 10), 'Actual app screenshot', fill='white')
    for x, im in [(5, crop), (405, capture)]:
        fitted = ImageOps.contain(im, (390, 844), Image.Resampling.LANCZOS)
        paired.paste(fitted, (x + (390 - fitted.width) // 2, 40))
    crop.save(args.output / f'{name}-reference.png')
    paired.save(args.output / f'{name}-comparison.png')
(args.output / 'provenance.json').write_text(json.dumps({
    'referenceSha256': hashlib.sha256(args.reference.read_bytes()).hexdigest(),
    'referenceSize': list(reference.size), 'rectanglesAt1536x1024': rectangles,
    'captures': str(args.screenshots),
    'method': 'Crop actual reference; preserve aspect ratio; no image generation',
}, indent=2), encoding='utf-8')
