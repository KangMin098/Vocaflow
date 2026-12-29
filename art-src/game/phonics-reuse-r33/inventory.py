# art-src/game/phonics-reuse-r33/inventory.py
"""Inventory exact empty bindings and existing sources; never edit learning images."""
import hashlib
import json
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[3]
HERE = Path(__file__).resolve().parent
OUT = ROOT / 'output/phonics-reuse/r33'
PUBLIC = ROOT / 'apps/web/public'

def digest(p): return hashlib.sha256(p.read_bytes()).hexdigest()
def read(p): return json.loads(p.read_text(encoding='utf-8-sig'))
def key(word, p): return (word, p['src'], p['x'], p['y'], p['columns'], p['rows'])

cache = {}
def raster(pic):
    file = PUBLIC / pic['src'].lstrip('/')
    if not file.exists(): return None
    if file.suffix.lower() not in ('.webp', '.png', '.jpg', '.jpeg'): return None
    if file not in cache: cache[file] = (Image.open(file).convert('RGBA'), digest(file))
    im, sha = cache[file]
    w, h = im.width // pic['columns'], im.height // pic['rows']
    box = (w * pic['x'], h * pic['y'], w * (pic['x'] + 1), h * (pic['y'] + 1))
    crop = im.crop(box)
    return crop, dict(file=file.relative_to(ROOT).as_posix(), sha256=sha, crop=list(box), size=list(im.size), alpha_bounds=crop.getchannel('A').getbbox())

data = read(OUT / 'current-factory.json')
manifest = data['manifest']
refs = {}
def walk(value, use, field='$', activity=None):
    if isinstance(value, dict):
        if value.get('word') and isinstance(value.get('picture'), dict):
            pic = value['picture']; k = key(value['word'], pic)
            row = refs.setdefault(k, dict(word=value['word'], meanings=[], picture=pic, uses=[]))
            if value.get('ko') not in row['meanings']: row['meanings'].append(value.get('ko'))
            visual = True
            kind = use.get('kind')
            if kind == 'sound-compare': visual = False
            if kind in ('listen', 'initial', 'final', 'read-pick', 'sentence-blank') and field.startswith('$.target'): visual = False
            if kind == 'word-change' and field.startswith('$.from'): visual = False
            if kind == 'listen-order' and field.startswith('$.sequence'): visual = False
            if kind == 'book' and field.startswith('$.pages['):
                page = int(field.split('[')[1].split(']')[0])
                visual = bool(activity['pages'][page].get('wordArt'))
            row['uses'].append(dict(**use, field=field, visual=visual))
        for name, child in value.items(): walk(child, use, field + '.' + name, activity)
    elif isinstance(value, list):
        for i, child in enumerate(value): walk(child, use, f'{field}[{i}]', activity)

for course in manifest['courses']:
    for a in course['activities']:
        walk(a, dict(course_id=course['id'], unit_id=course['unitId'], activity_id=a['id'], kind=a['kind'], role='learning'), activity=a)
for quiz in manifest['quizzes']:
    walk(quiz, dict(quiz_id=quiz['id'], kind='unit-quiz', role='assessment'))

library = {}
def collect(value):
    if isinstance(value, dict):
        if value.get('word') and isinstance(value.get('picture'), dict):
            pic = value['picture']; result = raster(pic)
            if result and result[1]['alpha_bounds']:
                library.setdefault(value['word'], {})[key(value['word'], pic)] = dict(word=value['word'], meaning=value.get('ko'), picture=pic, **result[1])
        for child in value.values(): collect(child)
    elif isinstance(value, list):
        for child in value: collect(child)

collect(data)
collect(read(ROOT / 'scripts/kids/phonics-island/phonics-island-release.bundle.json'))
prior = read(ROOT / 'art-src/game/inventory-r22-current.json')
prior_by_file = {r['final_file']: r for r in prior['island3_requests']}
# Existing non-card assets are candidates, never automatically accepted as cards.
extra = {'chair': '/kids/home-heart-chair.webp', 'cloud': '/kids/papercut/map-cloud-a.webp', 'library': '/kids/scene/place-moon-library.webp', 'point': '/kids/papercut/pip-pose-point.webp', 'walk': '/kids/papercut/pip-pose-walk-a.webp'}
rows = []
for k, row in sorted(refs.items()):
    result = raster(row['picture'])
    row['raster'] = result[1] if result else None
    row['state'] = 'MISSING_FILE' if not result else 'EMPTY_CELL' if not result[1]['alpha_bounds'] else 'NONEMPTY_NOT_REJUDGED'
    row['visual_uses'] = sum(u['visual'] for u in row['uses'])
    row['candidates'] = []
    if row['state'] in ('EMPTY_CELL', 'MISSING_FILE'):
        file = PUBLIC / f"kids/media/phonics-island/pics/{row['word']}.webp"
        if file.exists():
            pic = dict(src='/' + file.relative_to(PUBLIC).as_posix(), x=0, y=0, columns=1, rows=1)
            existing = raster(pic)
            if existing and existing[1]['alpha_bounds']:
                row['candidates'].append(dict(picture=pic, **existing[1], provenance='existing phonics individual picture', prior_receipt=prior_by_file.get(file.relative_to(ROOT).as_posix())))
        for candidate in library.get(row['word'], {}).values():
            if not any(c['picture'] == candidate['picture'] for c in row['candidates']): row['candidates'].append(candidate)
        if row['word'] in extra:
            pic = dict(src=extra[row['word']], x=0, y=0, columns=1, rows=1)
            existing = raster(pic)
            if existing and existing[1]['alpha_bounds']:
                row['candidates'].append(dict(picture=pic, **existing[1], provenance='Existing scene/prop/pose, requires independent suitability and style review as a word picture'))
    row['reuse_state'] = 'NOT_NEEDED_NONVISUAL' if not row['visual_uses'] else 'REUSE_REVIEW_PENDING' if row['candidates'] else 'NO_EXACT_EXISTING_SOURCE' if row['state'] in ('EMPTY_CELL', 'MISSING_FILE') else 'EXISTING_NONEMPTY'
    rows.append(row)

candidates = [r for r in rows if r['reuse_state'] == 'REUSE_REVIEW_PENDING']
preview_files = []
for offset in range(0, len(candidates), 16):
    page = Image.new('RGB', (1200, 1100), '#edf0ee'); draw = ImageDraw.Draw(page)
    for n, row in enumerate(candidates[offset:offset+16]):
        candidate = row['candidates'][0]; im = raster(candidate['picture'])[0]
        im.thumbnail((264, 216), Image.Resampling.LANCZOS)
        x, y = n % 4 * 300, n // 4 * 275
        page.paste(im, (x + (300-im.width)//2, y + 28), im)
        draw.text((x+12, y+6), f"{offset+n+1:02d} {row['word']}", fill='#112b25')
        draw.text((x+12, y+250), f"{candidate['picture']['src'].split('/')[-1]}", fill='#112b25')
    file = OUT / f'reuse-candidates-{offset//16+1:02d}.png'; page.save(file)
    preview_files.append(dict(path=file.relative_to(ROOT).as_posix(), sha256=digest(file)))

old = read(ROOT / 'art-src/game/stage/phonics-cell-audit-r31.json')
result = dict(round=33,scope='Current local factory and real client rendering contracts, not a DB publication audit',factory_sha256=digest(OUT/'current-factory.json'),units=len(manifest['units']),courses=len(manifest['courses']),quizzes=len(manifest['quizzes']),previous_empty_count=old['empty'],counts=dict(bindings=len(rows),empty=sum(r['state']=='EMPTY_CELL' for r in rows),missing=sum(r['state']=='MISSING_FILE' for r in rows),visual_empty=sum(r['state']=='EMPTY_CELL' and r['visual_uses']>0 for r in rows),reuse_candidates=len(candidates),no_exact_source=sum(r['reuse_state']=='NO_EXACT_EXISTING_SOURCE' for r in rows),nonvisual=sum(r['reuse_state']=='NOT_NEEDED_NONVISUAL' for r in rows)),sources=[dict(path=p.relative_to(ROOT).as_posix(),sha256=digest(p)) for p in [ROOT/'apps/web/src/lib/play-content/phonics-island.ts',ROOT/'apps/web/src/lib/play-content/curriculum-plan.ts']],previews=preview_files,rows=rows)
HERE.mkdir(parents=True, exist_ok=True)
(HERE/'inventory.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print(json.dumps(result['counts']))
print('Reuse:', ', '.join(r['word'] for r in candidates))
print('Visual with no exact existing source:', ', '.join(r['word'] for r in rows if r['reuse_state']=='NO_EXACT_EXISTING_SOURCE'))
