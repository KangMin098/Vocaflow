# scripts/kids/curriculum/encode-images.py
"""Retain original generated art and encode production WebP, without changing composition."""
from pathlib import Path
import hashlib
import json
import shutil
from PIL import Image

root = Path(__file__).resolve().parents[3]
manifest = json.loads((Path(__file__).parent / 'illustrations.json').read_text(encoding='utf-8'))
for entry in manifest['images']:
    retained = root / entry['retainedSource']
    destination = root / entry['asset']
    retained.parent.mkdir(parents=True, exist_ok=True)
    destination.parent.mkdir(parents=True, exist_ok=True)
    if not retained.exists():
        shutil.copyfile(entry['source'], retained)
    with Image.open(retained) as image:
        image.save(destination, 'WEBP', quality=88)
    entry['sha256'] = hashlib.sha256(destination.read_bytes()).hexdigest()
(Path(__file__).parent / 'illustrations.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
print('Encoded', len(manifest['images']), 'original illustrations')
