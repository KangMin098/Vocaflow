# art-src/game/prepare-book-corrections-r23.py
"""Freeze targeted page corrections justified by independent book/page failures."""
from pathlib import Path
import hashlib
import json

GAME = Path(__file__).resolve().parent
OUT = GAME / 'story/_wip/review-r23'
base = GAME / 'story/_wip'
specs = [
    ('unit-fit-look-listen',1,'r1',[], 'Reframe this existing close-up to show the same monkey eye and cheek, with NO ear visible anywhere. Crop or shift the view toward the eye; do not remove the ear from the character anatomy. The entire visible picture must contain zero ear or inner-ear fragments, so only the ear page answers the question. Keep the round dark eye, peach paper face, pink cheek, warm cream background and paper-craft texture. No new body parts or objects.'),
    ('unit-fit-snack-party',2,'r2',[], 'Keep the same red felt mug, handle and cream milk on the same tabletop. Add a small plain unmarked cream paper milk jug entering diagonally from the upper right and an unmistakable white milk stream pouring from its spout INTO this mug. The mug still visibly contains milk. No hands or characters. Exactly one mug and one jug, no carton, no markings, no spilled milk. The action must answer which picture shows milk being poured into a cup.'),
    ('unit-fit-snack-party',6,'r1',[base/'unit-fit-snack-party/p2.r2.png'], 'Change ONLY the mint-rimmed handleless milk glass into the exact red felt mug with one curved red handle shown in the second reference, filled with cream-white milk. Keep Pip, outfit, happy expression, gaze toward the milk, composition and cream room background unchanged. No pouring jug or stream on this page; only page 2 is pouring. No extra objects.'),
    ('unit-fit-family-trip',2,'r4',[base/'unit-fit-family-trip/p1.r1.png',base/'unit-fit-family-trip/p3.r1.png'], 'Fix only the two reviewed continuity/question defects. In the edit target, replace the mustached father with the MOTHER from reference 2: pink axolotl, small cream flower at head, plain lavender dress, no moustache. Keep the blue-shirt brother beside her, so TWO family owners still support the sentence Here is our car. Keep the red family car and the blue sky/green grass. Match mother size relative to this full-size family car to the adult-to-car scale in reference 3; she is a full-height adult, not a tiny toy. Do not include father anywhere in this page, no moustache, no extra people. Preserve paper felt texture, car design and page layout. This replaces only a failed picture while retaining the two-owner requirement; do not depict an empty car alone.'),
    ('unit-fit-island-review',5,'r2',[GAME/'ref/ref-pip.png'], 'Correct ONLY the oversized hand at the end of the extended pink arm. Make the hand a small rounded soft mitten matching Pip reference, about the arm width and at most one third of Pip head width. Keep a clear full arm and distinct hand at its end, no human fingers, no fingernails. Preserve the partial visible Pip head, hat, yellow vest, compass, cream background, pink paper/felt texture and gentle pose. Do not enlarge the arm or change the framing.'),
    ('unit-fit-colors-race-01',1,'r1',[base/'unit-fit-colors-race-01/p2.r1.png'], 'Change ONLY the peach-pink outdoor sky into the same clean light blue paper sky as the second reference, matching the majority daytime pages of this book. Keep running Pip, both legs and feet, hat, clothes, compass, green hills, motion strips, framing and every object unchanged. No sun, no clouds, no added objects, no glow, no light rays. Use even soft light and preserve tactile paper/felt material.')
]
rows=[]
for sid,page,version,refs,fix in specs:
    target=base/sid/f'p{page}.{version}.png'
    output=base/'r23-corrections'/sid/f'p{page}.r23.png'
    output.parent.mkdir(parents=True,exist_ok=True)
    rows.append({'id':f'{sid}/p{page}','target':str(target),'target_sha256':hashlib.sha256(target.read_bytes()).hexdigest(),'output':str(output),'refs':[str(target),*[str(x) for x in refs]],'transparent':False,'prompt':'Use case: precise-object-edit. Image 1 is the existing page to edit; any other images are exact continuity/character references, not additional scene objects. '+fix+' Preserve the existing original character design and all unrelated material. No human face, no human hands, no letters, no captions, no watermark, no trademark. Original children book paper-craft diorama, 1536 by 1024 landscape. Make only this listed repair.'})
(OUT/'book-correction-plan.json').write_text(json.dumps({'scope':'Six independently failed pages only; originals and prior verdicts preserved','items':rows},ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print(json.dumps({'page_corrections':len(rows)}))
