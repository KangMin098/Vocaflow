# scripts/kids/encode-character-assets.py
"""Retain generated originals and encode alpha-preserving lossless WebP only."""
from pathlib import Path
import hashlib
import json
import shutil
from PIL import Image

root = Path(__file__).resolve().parents[2]
manifest_path = Path(__file__).with_name('character-assets.json')
manifest = json.loads(manifest_path.read_text(encoding='utf-8'))
for entry in manifest['images']:
    retained = root / entry['retainedSource']
    asset = root / entry['asset']
    retained.parent.mkdir(parents=True, exist_ok=True)
    asset.parent.mkdir(parents=True, exist_ok=True)
    if not retained.exists():
        shutil.copyfile(entry['source'], retained)
    with Image.open(retained) as image:
        source = image.convert('RGBA')
        source.save(asset, 'WEBP', lossless=True, method=6)
        with Image.open(asset) as encoded:
            if encoded.convert('RGBA').getchannel('A').tobytes() != source.getchannel('A').tobytes():
                raise ValueError('Character alpha changed during encoding')
        entry.update(width=source.width, height=source.height, alpha=True,
                     bytes=asset.stat().st_size, sha256=hashlib.sha256(asset.read_bytes()).hexdigest())
manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
print('Encoded', len(manifest['images']), 'transparent character poses; alpha unchanged')
