# art-src/game/words-anime/deliver3.py — play-raw/d3/words-anime3/<낱말>.png(투명) → apps/web/public/kids/papercut/words-anime/phonics-island/<낱말>.webp 384² (deliver.py 와 같은 꼴: 여백 6% · 가운데)
import os,glob
from PIL import Image
H=os.path.dirname(os.path.abspath(__file__)); OUT=os.path.abspath(f'{H}/../../../apps/web/public/kids/papercut/words-anime/phonics-island'); os.makedirs(OUT,exist_ok=True); n=0
for f in sorted(glob.glob('D:/workspace/projects/vocaflow/play-raw/d3/words-anime3/*.png')):
    w=os.path.basename(f)[:-4]
    if w.startswith('_'): continue
    im=Image.open(f).convert('RGBA'); bb=im.split()[3].point(lambda v:255 if v>24 else 0).getbbox()
    if not bb: print('빔',w); continue
    im=im.crop(bb); S=384; m=int(S*.06); im.thumbnail((S-2*m,S-2*m),Image.LANCZOS); c=Image.new('RGBA',(S,S),(0,0,0,0)); c.paste(im,((S-im.width)//2,(S-im.height)//2),im); c.save(f'{OUT}/{w}.webp',quality=90); n+=1
print('done',n)
