# art-src/game/covers-56/mkwebp.py — C: 보관소의 새 표지 PNG → covers-56/new/<키>.webp(q92) + sha256 → covers.json 의 해당 항목을 새 표지로 바꾼다
import json,hashlib,glob,os
from PIL import Image
os.makedirs('new',exist_ok=True); d=json.load(open('covers.json',encoding='utf8')); man={}
for f in sorted(glob.glob('C:/Users/kille/art-archive-world-b/live/covers-56/*.png')):
    k=os.path.basename(f)[:-4]; o=f'new/{k}.webp'
    im=Image.open(f).convert('RGB'); im.save(o,'WEBP',quality=92,method=6)
    man[k]={'webp':o,'sha256':hashlib.sha256(open(o,'rb').read()).hexdigest(),'w':im.size[0],'h':im.size[1]}
for x in d['items']:
    k=x['story'].replace('unit-fit6-','').replace('unit-fit5-','')
    if k in man: x['cover']='art-src/game/covers-56/'+man[k]['webp']; x['new_cover']=True; x['sha256']=man[k]['sha256']; x['exists']=True
d['rule']='표지 = 그 책의 첫 장면 그림 쪽(글자 없음)을 가리킨다. 열린 바다 12권·주인공 없는 첫 쪽 7권은 새 표지(new/*.webp)를 따로 그렸다(new_cover:true)'
json.dump(d,open('covers.json','w',encoding='utf8'),ensure_ascii=False,indent=1); json.dump(man,open('new/manifest.json','w',encoding='utf8'),indent=1)
print(len(man),'new covers;',sum(1 for x in d['items'] if x.get('new_cover')),'items switched')
