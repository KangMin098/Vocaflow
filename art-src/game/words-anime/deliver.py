# art-src/game/words-anime/deliver.py <낱말>... — C:/vf-raw/words-anime/<낱말>.png(투명) → apps/web/public/kids/papercut/words-anime/<낱말>.webp 384² (여백 6% · 가운데).
import sys,os
from PIL import Image
HERE=os.path.dirname(os.path.abspath(__file__)); OUT=os.path.abspath(f'{HERE}/../../../apps/web/public/kids/papercut/words-anime'); os.makedirs(OUT,exist_ok=True)
for w in sys.argv[1:]:
    im=Image.open(f'C:/vf-raw/words-anime/{w}.png').convert('RGBA'); bb=im.split()[3].point(lambda v:255 if v>24 else 0).getbbox()
    if not bb: print('빔',w); continue
    im=im.crop(bb); S=384; m=int(S*.06); im.thumbnail((S-2*m,S-2*m),Image.LANCZOS)
    c=Image.new('RGBA',(S,S),(0,0,0,0)); c.paste(im,((S-im.width)//2,(S-im.height)//2),im); c.save(f'{OUT}/{w}.webp',quality=90); print('ok',w)
