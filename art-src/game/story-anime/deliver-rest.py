# art-src/game/story-anime/deliver-rest.py — play-raw/d1/story-rest/new/<sha>.png(다시 그린 그림) → 그 그림을 쓰는 쪽마다 papercut/story-anime/<source_id>/p<n>.webp 로 낸다(같은 그림을 쓴 쪽은 같은 파일 복사). 끝나면 index.py 로 index.json 갱신.
# 쪽 목록 = play-raw/d1/story-rest/rows.json (book_id · slug · page · sha) + PLAY_WORD_FRIENDS_PAGE_REDRAW.json 의 book_id → source_id. 대조판(옛|새) play-raw/d1/story-rest/rsheet-N.jpg (한 판 12장).
import json,os
from PIL import Image,ImageDraw
HERE=os.path.dirname(os.path.abspath(__file__)); RAW=os.environ.get('RAW','D:/workspace/projects/vocaflow/play-raw/d1'); R=f'{RAW}/story-rest'
APP=os.path.abspath(f'{HERE}/../../../apps/web/public/kids/papercut/story-anime')
RED=json.load(open('D:/workspace/projects/vocaflow/worktrees/Vocaflow-play-method-admin/docs/vocaflow-2.0/PLAY_WORD_FRIENDS_PAGE_REDRAW.json',encoding='utf8'))['rows']
SID={r['book_id']:r['source_id'] for r in RED}
rows=json.load(open(f'{R}/rows.json')); U=json.load(open(f'{R}/uniq.json'))
done={s for s in U if os.path.exists(f'{R}/new/{s}.png') and os.path.getsize(f'{R}/new/{s}.png')>0}
cache={}; n=0
for bid,slug,page,sha in rows:
    if sha not in done: continue
    if sha not in cache:
        im=Image.open(f'{R}/new/{sha}.png').convert('RGB')
        if max(im.size)>1536: im.thumbnail((1536,1536),Image.LANCZOS)
        cache[sha]=im
    od=f'{APP}/{SID[bid]}'; os.makedirs(od,exist_ok=True); cache[sha].save(f'{od}/p{page}.webp',quality=82); n+=1
W,H=300,200; ds=[s for s in U if s in done]
for s in range(0,len(ds),12):
    ch=ds[s:s+12]; sh=Image.new('RGB',(W*6,H*4),'white'); d=ImageDraw.Draw(sh)
    for i,sha in enumerate(ch):
        for j,(p,lab) in enumerate(((f'{R}/{sha}.webp','old'),(f'{R}/new/{sha}.png','NEW'))):
            im=Image.open(p).convert('RGB'); im.thumbnail((W,H)); x=((i%3)*2+j)*W; y=(i//3)*H; sh.paste(im,(x,y)); d.text((x+3,y+3),f'#{U.index(sha)} {lab}',fill=(255,0,0))
    sh.save(f'{R}/rsheet-{s//12+1}.jpg',quality=84)
print('pages',n,'images',len(done))
