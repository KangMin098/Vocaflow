# art-src/game/words-anime/deliver.py [태그...] — C:/vf-raw/words-anime/<태그>.png(투명) → apps/web/public/kids/papercut/words-anime/<낱말>.webp 또는 <묶음>/<낱말>.webp 384² (여백 6% · 가운데). 태그 없으면 전부. 태그: 낱말 | 묶음__낱말
import sys,os,glob
from PIL import Image
HERE=os.path.dirname(os.path.abspath(__file__)); BASE=os.path.abspath(f'{HERE}/../../../apps/web/public/kids/papercut/words-anime')
tags=sys.argv[1:] or [os.path.basename(p)[:-4] for p in glob.glob('C:/vf-raw/words-anime/*.png') if not os.path.basename(p).startswith('_') and '.r' not in os.path.basename(p)[:-4][-3:]]
for t in sorted(tags):
    g,_,w=t.partition('__')
    if not w: g,w='',t
    out=f'{BASE}/{g}' if g else BASE; os.makedirs(out,exist_ok=True)
    im=Image.open(f'C:/vf-raw/words-anime/{t}.png').convert('RGBA'); bb=im.split()[3].point(lambda v:255 if v>24 else 0).getbbox()
    if not bb: print('빔',t); continue
    im=im.crop(bb); S=384; m=int(S*.06); im.thumbnail((S-2*m,S-2*m),Image.LANCZOS)
    c=Image.new('RGBA',(S,S),(0,0,0,0)); c.paste(im,((S-im.width)//2,(S-im.height)//2),im); c.save(f'{out}/{w}.webp',quality=90)
print('done',len(tags))
