# scripts/kids/island-media.py
"""Encode the reviewed original illustration; preserve its full-resolution source."""
from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parents[2]
source = root / 'output/kids/island-map-v2.png'
destination = root / 'apps/web/public/kids/media/island/map-v2.webp'
destination.parent.mkdir(parents=True, exist_ok=True)
with Image.open(source) as image:
    image.save(destination, 'WEBP', quality=84)
    print({'width': image.width, 'height': image.height, 'bytes': destination.stat().st_size})
