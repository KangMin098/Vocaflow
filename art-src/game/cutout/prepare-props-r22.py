# art-src/game/cutout/prepare-props-r22.py
"""Separate existing prop artwork into drafts; never generate or publish new artwork."""
import hashlib
import json
import shutil
from pathlib import Path
from collections import deque
from PIL import Image

GAME = Path(__file__).resolve().parent.parent
OUT = GAME / 'cutout/_wip/r22/props'
OUT.mkdir(parents=True, exist_ok=True)
book = GAME / 'F/prop-openbook.png'
shutil.copyfile(book, OUT / 'book.png')
pencil = GAME / 'story/masters/l12u3-pencil.png'
image = Image.open(pencil).convert('RGBA').crop((1000, 160, 1536, 970))
w, h = image.size
px = image.load()
for y in range(h):
    for x in range(w):
        r, g, b, a = px[x, y]
        if (g > r + 5 and g > b + 12) or (b > r + 25 and b > g - 5):
            px[x, y] = (0, 0, 0, 0)
seed = (450, 95)
if px[seed[0], seed[1]][3] == 0:
    raise ValueError('Pencil seed does not belong to the existing prop')
seen = set([seed])
queue = deque([seed])
while queue:
    x, y = queue.popleft()
    for nx, ny in ((x-1,y),(x+1,y),(x,y-1),(x,y+1)):
        if 0 <= nx < w and 0 <= ny < h and (nx, ny) not in seen and px[nx, ny][3] > 0:
            seen.add((nx, ny))
            queue.append((nx, ny))
for y in range(h):
    for x in range(w):
        if (x, y) not in seen:
            px[x, y] = (0, 0, 0, 0)
bounds = image.getchannel('A').getbbox()
if not bounds or bounds[3] - bounds[1] < 500:
    raise ValueError('Pencil segmentation incomplete')
image = image.crop(bounds)
canvas = Image.new('RGBA', (1254,1254))
canvas.alpha_composite(image, ((1254-image.width)//2, (1254-image.height)//2))
canvas.save(OUT / 'pencil.png')
digest = lambda f: hashlib.sha256(f.read_bytes()).hexdigest()
record = {'status':'DRAFT_REVIEW_PENDING','book':{'source':str(book),'source_sha256':digest(book),'sha256':digest(OUT/'book.png')},'pencil':{'source':str(pencil),'source_sha256':digest(pencil),'crop':[1000,160,1536,970],'seed_in_crop':seed,'retained_pixels':len(seen),'sha256':digest(OUT/'pencil.png')}}
(OUT/'record.json').write_text(json.dumps(record,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print(json.dumps({'props':2,'new_generation':0,'status':record['status']}))
