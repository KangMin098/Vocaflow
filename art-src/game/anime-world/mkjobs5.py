# art-src/game/anime-world/mkjobs5.py — 17:50 묶음: 모음 책의 쪽 바탕 서른(친구마다 그 섬의 결) + 가게 진열대 여섯 칸. 출력 jobs-v5.json
import json
from mkjobs import COVE, STUDY, LOOK, DET
from mkjobs2 import flat, REF, INSIDE, GLOW
D = 'D:/workspace/projects/vocaflow/worktrees/Vocaflow-play-method-admin/docs/vocaflow-2.0/'
J = []
for n in range(1, 7):
    for b in json.load(open(f'{D}PLAY_FRIEND_BOOKS_ISL{n}.json', encoding='utf8'))['books']:
        sc = b['pages'][0]['scene']
        theme = INSIDE[n].split(':')[0] if n in INSIDE else ''
        j = flat(f'flat-fpage-{b["friend"].lower()}', n, GLOW[n] or 'soft warm light',
                 f'A COLLECTION-BOOK PAGE backdrop for the friend "{b["friend"]}" of island {n} ({INSIDE[n]}). Take only the mood, colours and place-feeling from this description of the friend (the friend itself is NOT drawn): "{sc}". '
                 'Compose it as a gentle scrapbook page: soft pastel paper-like ground in the island palette, decorative border of that island motifs around the edges, a big calm EMPTY area in the middle for goods and stickers.',
                 (18, 82, 22, 82), 88)
        J.append(j)
J.append(flat('flat-shop-shelf', 4, 'warm cozy shop light', 'A wooden harbor-shop DISPLAY SHELF seen straight from the front: exactly SIX equal empty compartments in a 3-by-2 grid (two rows of three), each a clean open wooden cubby with a soft back wall, small brass lamp, striped awning on top, shells and ropes only on the frame. Nothing sits inside the compartments (clearly empty), no price tags, no text. The six compartments occupy x 16-84%, y 24-84%.', (16, 84, 24, 84), 90))
json.dump(J, open('jobs-v5.json', 'w', encoding='utf8'), ensure_ascii=False, indent=1); print('v5', len(J))
