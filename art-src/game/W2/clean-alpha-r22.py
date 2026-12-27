# art-src/game/W2/clean-alpha-r22.py
"""Prepare final draft alpha from preserved renders; no generation or visual grading."""
from pathlib import Path
import hashlib
import json
from PIL import Image, ImageFilter
HERE=Path(__file__).resolve().parent
rows=[]
for job in json.loads((HERE/'_wip/jobs.json').read_text(encoding='utf-8')):
    word=job['name'][3:]
    raw=HERE/'_wip'/f'{word}.r1.png'
    image=Image.open(raw).convert('RGBA')
    alpha=image.getchannel('A').point(lambda a:255 if a>=128 else 0)
    alpha=alpha.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(3))
    image.putalpha(alpha)
    out=HERE/'_wip/r22'/f'{word}.png'
    image.save(out)
    rows.append({'word':word,'file':str(out),'sha256':hashlib.sha256(out.read_bytes()).hexdigest(),'raw':str(raw),'raw_sha256':hashlib.sha256(raw.read_bytes()).hexdigest(),'size':image.size,'transform':'alpha threshold 128, opening radius 1; original RGB preserved','status':'DRAFT_REVIEW_PENDING'})
(HERE/'_wip/r22/final-record.json').write_text(json.dumps(rows,indent=2)+'\n',encoding='utf-8')
print(json.dumps({'drafts':len(rows),'review':'PENDING'}))
