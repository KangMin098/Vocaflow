# art-src/game/anime-world/prev7.py — 12-30 묶음의 이야기 넓은 배경 · 바다 · 등대 안을 겹쳐 눈으로 보는 미리보기 (play-raw/d3/judge-sheets/prev7-*.jpg)
import os
from PIL import Image
H=os.path.dirname(os.path.abspath(__file__)); B=f'{H}/bg'; R='D:/workspace/projects/vocaflow/play-raw/d3/judge-sheets'; os.makedirs(R,exist_ok=True)
def comp(k):
    L=[Image.open(f'{B}/{k}-{x}.webp').convert('RGBA') for x in('back','mid','front')]; c=L[0].copy()
    for l in L[1:]: c.alpha_composite(l)
    return c.convert('RGB')
for g,ks in enumerate([['story-isl1','story-isl2','story-isl3'],['story-isl4','story-isl5','story-isl6']]):
    ims=[comp(k).resize((1536,768)) for k in ks]; s=Image.new('RGB',(1536,768*3))
    for i,im in enumerate(ims): s.paste(im,(0,768*i))
    s.save(f'{R}/prev7-{g}.jpg',quality=85)
sea=comp('story-sea-all').resize((1280,800)); lh=[Image.open(f'{H}/flat/flat-lh{n}-inside.webp').convert('RGB').resize((640,400)) for n in range(1,7)]
s=Image.new('RGB',(1920,800+800)); s.paste(sea,(0,0))
for i,im in enumerate(lh): s.paste(im,((i%3)*640,800+(i//3)*400))
s.save(f'{R}/prev7-2.jpg',quality=85); print('ok')
