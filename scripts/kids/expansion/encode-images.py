# scripts/kids/expansion/encode-images.py
from pathlib import Path
import hashlib, json, io
from PIL import Image
root = Path(__file__).resolve().parents[3]
source = Path('D:/cx/generated_images/01a24ea2-5d58-7ba2-b080-b583849252f8')
names = ['exec-bea19670-d266-494b-86cf-9ec6bbad7513.png', 'exec-c87a0a4e-0b97-4e77-85b9-8f5fe7e1d1e3.png', 'exec-061257fd-59ef-4e84-a910-6e981bf6b5e4.png', 'exec-fb952325-46a1-4dd7-a665-40b944c8e612.png', 'exec-b5b5c66b-e4d2-4895-a600-7bc16dd07b31.png', 'exec-a94867e5-fdea-4ab4-81d0-8b3f04c3dd84.png', 'exec-3e08570b-5c3d-4e95-8b80-76b3e33da154.png', 'exec-4aaf470f-df93-4cff-9fb2-04947e3a9393.png', 'exec-184d1837-c6f7-4026-92f2-4305e1044bb4.png']
images = []
for i, name in enumerate(names, 1):
    name_out = f'words-{i}' if i <= 3 else f'quiz-words-{i-3}' if i <= 6 else 'book-stage' if i == 7 else 'story-picnic' if i == 8 else 'destinations'
    asset = f'apps/web/public/kids/media/expansion/{name_out}.webp'
    destination = root / asset
    destination.parent.mkdir(parents=True, exist_ok=True)
    with Image.open(source / name) as image:
        encoded = io.BytesIO()
        image.save(encoded, 'WEBP', lossless=True)
        width, height = image.size
    data = encoded.getvalue()
    if destination.exists() and destination.read_bytes() != data:
        raise RuntimeError(f'Immutable media differs: {asset}. Use a new revision asset path; existing courses retain this file.')
    if not destination.exists():
        destination.write_bytes(data)
    images.append(dict(source=str(source / name), asset=asset, width=width, height=height, sha256=hashlib.sha256(data).hexdigest(), bytes=len(data)))
(root / 'scripts/kids/expansion/illustrations.json').write_text(json.dumps(dict(process='Built-in image_gen; original tactile style reference; lossless WebP encoding.', images=images), ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
print([(entry['asset'], entry['bytes']) for entry in images])
