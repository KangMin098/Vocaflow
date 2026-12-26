# art-src/game/prepare-corrections-r23.py
"""List only independently failed assets and extract exact edit targets."""
from pathlib import Path
import hashlib
import json
from PIL import Image

GAME = Path(__file__).resolve().parent
OUT = GAME / 'story/_wip/review-r23'
TARGETS = GAME / 'words-isl3/_wip/r23/targets'
TARGETS.mkdir(parents=True, exist_ok=True)
job = json.loads((GAME / 'story/_wip/review-r22/job.json').read_text(encoding='utf-8'))
fixes = {
    'words-06:travel': 'Restore the missing white airplane fuselage as solid opaque white. Keep its existing tail, wings, blue windows and dark outlines, connected as a complete airplane.',
    'words-06:stop': 'Restore solid opaque white between the existing red diagonal stripes of the barrier arm. Remove tiny loose edge specks. Keep the barrier design and its red stripes.',
    'pic:baseball': 'Restore the entire round baseball as a solid opaque white ball with the existing red curved stitches. The white ball surface must not be transparent.',
    'pic:chicken': 'Restore the white chicken head, neck, body and tail as solid opaque white, connecting the existing eye, red comb, yellow beak and legs into one whole chicken.',
    'pic:long': 'Remove ONLY the two stray cropped blue fragments at the right edge. Keep the complete long green pencil and short green pencil with their tips, shapes and colors.',
    'pic:low': 'Repair the cropped animal at the left edge: show the complete original blue otter including head, whiskers, left arm/body and tail, beside the same two height comparison platforms. Recenter the composition with clear margin. Keep the low right platform near the otter feet and the emphasis marks above that low platform to communicate low.',
    'pic:new': 'Restore the entire white sole of the existing red new sneaker as solid opaque white, keeping the red upper, laces, sparkle shapes and original design.',
    'pic:ready': 'Restore the right sneaker white bow laces as solid opaque white like the left laces. Preserve the original blue otter with yellow backpack, both existing yellow shoes and their white soles, and the original composition.'
}
rows = []
for id, fix in fixes.items():
    item = next(r for r in job['cards'] if r['id'] == id)
    im = Image.open(item['image']).convert('RGBA')
    if item.get('crop'): im = im.crop(item['crop'])
    name = id.replace(':', '-')
    target = TARGETS / (name + '.png')
    im.save(target)
    destination = GAME / f'words-isl3/_wip/r23/{name}.r2.png'
    rows.append({'id': id, 'target': str(target), 'output': str(destination), 'transparent': True, 'refs': [str(target)], 'prompt': 'Use case: precise-object-edit. Edit only this existing flat educational icon; do not invent a replacement design. ' + fix + ' Preserve all other content, flat colors and clean outline style. Only the exterior background is genuinely transparent alpha; all white object surfaces and details remain opaque. Center with 10 percent transparent margin. No ground shadow, no new objects, no text, no letters, no watermark, no brand, no human face. Do not add paper texture or 3D shading.'})
van = GAME / 'W2/_wip/r22/van.png'
rows.append({'id':'large:van','target':str(van),'output':str(GAME/'W2/_wip/r23/van.r2.png'),'transparent':True,'refs':[str(van),str(GAME/'W2/_wip/van.cell.png')],'prompt':'Use case: precise-object-edit. Repair ONLY the missing white upper body of this existing flat blue and white van icon. The roof, white body surrounding all three windows, window pillars and windshield frame must be connected solid opaque white, never holes. Keep the existing blue lower body, dark wheels, all window positions, same side profile, proportions, clean flat outline and colors, matching the small intact reference. Genuine transparent exterior background; no floor shadow, no text, no logo, no humans, no paper texture or 3D shading. Center with 10 percent transparent margin. At least 1024 by 1024 pixels. Preserve the existing design.'})
for row in rows:
    row['target_sha256'] = hashlib.sha256(Path(row['target']).read_bytes()).hexdigest()
    Path(row['output']).parent.mkdir(parents=True, exist_ok=True)
(OUT/'correction-plan.json').write_text(json.dumps({'scope':'Only failed independent review IDs; original bytes preserved','items':rows},ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print(json.dumps({'targeted_corrections':len(rows),'ids':list(fixes)+['large:van']}))
