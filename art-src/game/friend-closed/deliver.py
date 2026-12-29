# art-src/game/friend-closed/deliver.py <이름:a|b>... — 눈 감은 원본을 rest 낱장과 같은 상자(키 · 가운데 · 발 y)에 맞춰 apps/web/public/kids/papercut/friend/<이름>/<a|b>-closed.webp 640² 로.
import sys,os
from PIL import Image
HERE=os.path.dirname(os.path.abspath(__file__)); P=os.path.abspath(f'{HERE}/../../../apps/web/public/kids/papercut/friend')
def bbox(im): return im.split()[3].point(lambda v:255 if v>24 else 0).getbbox()
for a in sys.argv[1:]:
    n,f=a.split(':'); rest=Image.open(f'{P}/{n}/{f}-rest.webp').convert('RGBA'); rb=bbox(rest)
    im=Image.open(f'C:/vf-raw/friend-closed/{n}-{f}.png').convert('RGBA'); b=bbox(im)
    if not b: print('빔',a); continue
    im=im.crop(b); rh=rb[3]-rb[1]; s=rh/im.height; im=im.resize((max(1,round(im.width*s)),rh),Image.LANCZOS)
    c=Image.new('RGBA',rest.size,(0,0,0,0)); cx=(rb[0]+rb[2])//2; c.paste(im,(cx-im.width//2,rb[3]-im.height),im)
    c.save(f'{P}/{n}/{f}-closed.webp',quality=92); print('ok',a)
