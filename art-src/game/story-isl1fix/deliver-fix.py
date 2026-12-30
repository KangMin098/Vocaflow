# art-src/game/story-isl1fix/deliver-fix.py [키...] — play-raw/d1/story-isl1fix/<키>.png → papercut/story-anime/<source_id>/p<n>.webp (dest 쪽마다 같은 그림 복사 · 긴 변 1536) + 대조판 play-raw/d1/story-isl1fix/sheet-N.jpg(참조 | 새). 끝나면 story-anime/index.py 를 돌려 index.json 에 더한다.
import json,os,sys
from PIL import Image,ImageDraw
HERE=os.path.dirname(os.path.abspath(__file__)); RAW=os.environ.get('RAW','D:/workspace/projects/vocaflow/play-raw/d1'); R=f'{RAW}/story-isl1fix'
APP=os.path.abspath(f'{HERE}/../../../apps/web/public/kids/papercut/story-anime')
IT=json.load(open(f'{HERE}/items.json',encoding='utf8')); names=sys.argv[1:] or [x['key'] for x in IT]
done=[]
for it in IT:
    k=it['key']
    if k not in names or not os.path.exists(f'{R}/{k}.png') or os.path.getsize(f'{R}/{k}.png')==0: continue
    im=Image.open(f'{R}/{k}.png').convert('RGB')
    if max(im.size)>1536: im.thumbnail((1536,1536),Image.LANCZOS)
    for sid,p in it['dest']:
        od=f'{APP}/{sid}'; os.makedirs(od,exist_ok=True); im.save(f'{od}/p{p}.webp',quality=82)
    done.append(k)
W,H=300,200
for s in range(0,len(done),6):
    ch=done[s:s+6]; sh=Image.new('RGB',(W*4,H*3),'white'); d=ImageDraw.Draw(sh)
    for i,k in enumerate(ch):
        for j,p in enumerate((f'{R}/_ref-{k}.png',f'{R}/{k}.png')):
            t=Image.open(p).convert('RGB'); t.thumbnail((W,H)); x=((i%2)*2+j)*W; y=(i//2)*H; sh.paste(t,(x,y)); d.text((x+3,y+3),f'{k} {"ref" if j==0 else "NEW"}',fill=(255,0,0))
    sh.save(f'{R}/sheet-{s//6+1}.jpg',quality=84)
print('ok',len(done))
