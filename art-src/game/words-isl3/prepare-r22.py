# art-src/game/words-isl3/prepare-r22.py
"""Prepare drafts only. Reuse the established publisher's alpha/cell helpers without calling its main()."""
import ast
import hashlib
import json
from pathlib import Path
from PIL import Image

HERE = Path(__file__).resolve().parent
WORK = HERE / '_wip' / 'r22'
plan = json.loads((WORK / 'plan.json').read_text(encoding='utf-8'))
publisher = HERE / 'publish.py'
module = ast.parse(publisher.read_text(encoding='utf-8'))
module.body = [n for n in module.body if not (isinstance(n, ast.Expr) and isinstance(n.value, ast.Call) and isinstance(n.value.func, ast.Name) and n.value.func.id == 'main')]
helpers = {'__file__': str(publisher), '__name__': 'publisher_helpers_only'}
exec(compile(module, str(publisher), 'exec'), helpers)
to_alpha, cell_crop = helpers['to_alpha'], helpers['cell_crop']
OUT = WORK / 'out'
(OUT / 'pics').mkdir(parents=True, exist_ok=True)
sha = lambda p: hashlib.sha256(Path(p).read_bytes()).hexdigest()

def packed(image, side, box):
    bounds = image.getbbox()
    if not bounds:
        raise ValueError('Empty source cell')
    image = image.crop(bounds)
    image.thumbnail((box, box), Image.Resampling.LANCZOS)
    result = Image.new('RGBA', (side, side))
    result.alpha_composite(image, ((side - image.width) // 2, (side - image.height) // 2))
    return result

generated = {}
generated_origins = {}
record = {'status': 'DRAFT_REVIEW_PENDING', 'sheets': {}, 'pics': {}}
for sheet in plan['sheets']:
    src = WORK / (sheet['name'] + '.r1.png')
    if not src.exists():
        continue
    raw = to_alpha(Image.open(src))
    composed = Image.new('RGBA', (800, 800))
    for index, word in enumerate(sheet['words']):
        override = next((o for o in plan.get('overrides', []) if o['word'] == word), None)
        cell = to_alpha(Image.open(WORK / override['source'])) if override else cell_crop(raw, index)
        generated[word] = cell
        actual_source = WORK / override['source'] if override else src
        generated_origins[word] = {'kind': 'new-sheet-cell', 'file': str(actual_source), 'sha256': sha(actual_source), 'cell': index}
        composed.alpha_composite(packed(cell, 200, 180), ((index % 4) * 200, (index // 4) * 200))
    if sheet.get('kind') == 'individual-pics-source':
        continue
    dst = OUT / (sheet['name'] + '.webp')
    composed.save(dst, 'WEBP', lossless=True)
    record['sheets'][sheet['name']] = {'file': str(dst), 'sha256': sha(dst), 'source_sha256': sha(src)}

for item in plan['pics']:
    if item['source']:
        src = Path(item['source'])
        cell = cell_crop(Image.open(src).convert('RGBA'), item['y'] * 4 + item['x'])
        origin = {'kind': 'existing-sheet-reused', 'file': str(src), 'sha256': sha(src), 'x': item['x'], 'y': item['y']}
    else:
        cell = generated[item['word']]
        origin = generated_origins[item['word']]
    dst = OUT / 'pics' / (item['word'] + '.webp')
    packed(cell, 400, 360).save(dst, 'WEBP', lossless=True)
    record['pics'][item['word']] = {'file': str(dst), 'sha256': sha(dst), 'origin': origin}

if len(record['sheets']) != 3 or len(record['pics']) != 67:
    raise ValueError('Incomplete production outputs')
(WORK / 'record.json').write_text(json.dumps(record, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
print(json.dumps({'draft_sheets': 3, 'draft_pics': 67, 'reused_cells': sum(v['origin']['kind'] == 'existing-sheet-reused' for v in record['pics'].values()), 'review': 'PENDING'}))
