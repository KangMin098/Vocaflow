# art-src/game/prepare-supplement-r23.py
"""Freeze existing fish/mouse assets for two independent reviewers; no image changes."""
from pathlib import Path
import hashlib
import json
from PIL import Image, ImageDraw

GAME = Path(__file__).resolve().parent
OUT = GAME / 'story/_wip/review-r23'
OUT.mkdir(parents=True, exist_ok=True)

def asset(id, file):
    file = Path(file)
    return {'id': id, 'image': str(file), 'image_sha256': hashlib.sha256(file.read_bytes()).hexdigest()}

cards = [asset('word:' + w, GAME / f'W/_wip/{w}/{w}.word.png') for w in ('fish', 'mouse')]
cutouts = []
for word in ('fish', 'mouse'):
    folder = GAME / f'cutout/animals/{word}'
    rig = folder / 'rig.json'
    data = json.loads(rig.read_text(encoding='utf-8'))
    cutouts.append({**asset(word, folder / '_assembled.png'), 'rig': str(rig), 'rig_sha256': hashlib.sha256(rig.read_bytes()).hexdigest(), 'parts': [asset(word + ':' + k, folder / v['file']) for k, v in data['parts'].items()], 'reference': cards[0 if word == 'fish' else 1]['image']})

contact = Image.new('RGB', (1200, 1200), (225, 225, 225))
draw = ImageDraw.Draw(contact)
for n, row in enumerate(cards + cutouts):
    im = Image.open(row['image']).convert('RGBA')
    im = im.crop(im.getchannel('A').getbbox())
    im.thumbnail((560, 550))
    x = (n % 2) * 600 + (600 - im.width) // 2
    y = (n // 2) * 600 + (570 - im.height) // 2
    contact.paste(im, (x, y), im)
    draw.text(((n % 2) * 600 + 12, (n // 2) * 600 + 575), row['id'], fill=(20, 20, 20))
contact.save(OUT / 'existing-fish-mouse.png')
job = {'schema': 1, 'status': 'FROZEN_FOR_INDEPENDENT_REVIEW', 'cards': cards, 'cutouts': cutouts, 'contact': str(OUT / 'existing-fish-mouse.png'), 'refs': [str(GAME / 'ref/ref-props.png'), str(GAME / 'W/words/dog.png'), str(GAME / 'W/words/bird.png')], 'scope': 'Existing material only. Fish is lilac without stripes; mouse side profile, pointed muzzle and small swept-back ears. Paper craft word images, not flat island3 cards. No generation or revision.'}
(OUT / 'supplement-job.json').write_text(json.dumps(job, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
print(json.dumps({'cards': len(cards), 'cutouts': len(cutouts)}))
