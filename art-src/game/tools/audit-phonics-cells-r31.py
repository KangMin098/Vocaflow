# art-src/game/tools/audit-phonics-cells-r31.py
"""Read-only raster/content inventory. --write saves one inventory, never edits art."""
import hashlib
import json
from pathlib import Path
import sys
from PIL import Image

ROOT = Path(__file__).resolve().parents[3]
BUNDLE = ROOT / 'scripts/kids/phonics-island/phonics-island-release.bundle.json'
data = json.loads(BUNDLE.read_text(encoding='utf-8'))
island = next(i for i in data['islands'] if i['id'] == 'phonics-island')
units = {u for level in island['levels'] for u in level['unitIds']}
words = {}
def visit(value, course_id, activity_id, kind):
    if isinstance(value, dict):
        if value.get('word') and isinstance(value.get('picture'), dict):
            pic = value['picture']
            key = (value['word'], pic['src'], pic['x'], pic['y'], pic['columns'], pic['rows'])
            words.setdefault(key, {'picture': pic, 'uses': set()})['uses'].add((course_id, activity_id, kind))
        for child in value.values():
            visit(child, course_id, activity_id, kind)
    elif isinstance(value, list):
        for child in value:
            visit(child, course_id, activity_id, kind)
for course in data['courses']:
    if course.get('unitId') in units:
        for activity in course['activities']:
            visit(activity, course['id'], activity['id'], activity['kind'])
images = {}
rows = []
for key, info in sorted(words.items()):
    pic = info['picture']
    file = ROOT / 'apps/web/public' / pic['src'].lstrip('/')
    row = dict(word=key[0], picture=pic, file=file.relative_to(ROOT).as_posix(), uses=[dict(course_id=c, activity_id=a, kind=k) for c,a,k in sorted(info['uses'])])
    if not file.exists():
        row['state'] = 'MISSING_FILE'
    else:
        if file not in images:
            images[file] = (Image.open(file).convert('RGBA'), hashlib.sha256(file.read_bytes()).hexdigest())
        image, digest = images[file]
        w, h = image.width // pic['columns'], image.height // pic['rows']
        box = (w * pic['x'], h * pic['y'], w * (pic['x'] + 1), h * (pic['y'] + 1))
        alpha = image.crop(box).getchannel('A')
        row.update(sha256=digest, crop=list(box), alpha_bounds=alpha.getbbox(), state='EMPTY_CELL' if alpha.getbbox() is None else 'NONEMPTY_SEMANTICS_UNREVIEWED')
    rows.append(row)
result = dict(type='local_draft_phonics_picture_inventory', scope='Existing local authored bundle; publication not verified. Nonempty is not semantic PASS.', bundle_sha256=hashlib.sha256(BUNDLE.read_bytes()).hexdigest(), words=len(rows), empty=sum(r['state']=='EMPTY_CELL' for r in rows), missing=sum(r['state']=='MISSING_FILE' for r in rows), nonempty=sum(r['state']=='NONEMPTY_SEMANTICS_UNREVIEWED' for r in rows), rows=rows)
if '--write' in sys.argv:
    (ROOT / 'art-src/game/stage/phonics-cell-audit-r31.json').write_text(json.dumps(result, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')
print(json.dumps({k:v for k,v in result.items() if k!='rows'}, ensure_ascii=False))
