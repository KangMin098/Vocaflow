# art-src/game/friend-books/deliver-diary.py — play-raw/d1/hero-diary/i<섬>/<주인공>.png → apps/web/public/kids/papercut/hero-diary/i<섬>/<주인공>.webp(q82) + 섬마다 대조판 play-raw/d1/hero-diary/sheets/i<섬>.jpg(주인공 넷 2x2) + index.json(island · hero · file · sha256 · bytes).
import os,glob,hashlib,json
from PIL import Image,ImageDraw
HERE=os.path.dirname(os.path.abspath(__file__)); RAW='D:/workspace/projects/vocaflow/play-raw/d1/hero-diary'; APP=os.path.abspath(f'{HERE}/../../../apps/web/public/kids/papercut/hero-diary')
H=['kit','jun','ari','mo']; rows=[]; W,Hh=640,427; os.makedirs(f'{RAW}/sheets',exist_ok=True)
for isl in range(1,7):
    od=f'{APP}/i{isl}'; os.makedirs(od,exist_ok=True); sh=Image.new('RGB',(W*2,Hh*2),(255,255,255)); d=ImageDraw.Draw(sh)
    for i,h in enumerate(H):
        src=f'{RAW}/i{isl}/{h}.png'
        if not os.path.exists(src): print('missing',isl,h); continue
        im=Image.open(src).convert('RGB').resize((1536,1024),Image.LANCZOS); dst=f'{od}/{h}.webp'; im.save(dst,quality=82)
        b=open(dst,'rb').read(); rows.append({'island':isl,'hero':h,'file':f'kids/papercut/hero-diary/i{isl}/{h}.webp','sha256':hashlib.sha256(b).hexdigest(),'bytes':len(b)})
        sh.paste(im.resize((W,Hh)),((i%2)*W,(i//2)*Hh)); d.text(((i%2)*W+4,(i//2)*Hh+4),f'i{isl} {h}',fill=(255,0,0))
    sh.save(f'{RAW}/sheets/i{isl}.jpg',quality=86)
json.dump({'schema':'vocaflow/hero-diary-index@1','count':len(rows),'note':'file 은 apps/web/public 기준. 섬마다 주인공 넷(kit·jun·ari·mo)의 일기 쪽 그림 한 장. 모습: 섬 1~3 첫 · 4~5 둘째 · 6 셋째. 글은 PLAY_HERO_VOYAGE_DIARY.json.','rows':rows},open(f'{APP}/index.json','w',encoding='utf8'),ensure_ascii=False,indent=1)
print(len(rows))
