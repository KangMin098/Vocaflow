# art-src/game/letters-anime/deliver-atlas.py — 새 세 조각을 옛 아틀라스(play-raw/d1/letters-anime/letters-atlas.old.webp)의 같은 칸에 얹어 papercut/letters/letters-atlas.webp 로 낸다(glow · puff · bit 는 그대로). 대조판 play-raw/d1/letters-anime/sheet.jpg
import os
from PIL import Image
HERE=os.path.dirname(os.path.abspath(__file__)); RAW=os.environ.get('RAW','D:/workspace/projects/vocaflow/play-raw/d1'); OUT=f'{RAW}/letters-anime'
A=os.path.abspath(f'{HERE}/../../../apps/web/public/kids/papercut/letters/letters-atlas.webp')
FR={'cardFront':(0,0,612,578,10),'cardBack':(616,0,612,578,10),'peg':(1232,0,78,142,10)}
old=Image.open(f'{OUT}/letters-atlas.old.webp').convert('RGBA'); new=old.copy()
for k,(x,y,w,h,pad) in FR.items():
    p=f'{OUT}/{k}.png'
    if not os.path.exists(p): print('없음',k); continue
    new.paste(Image.new('RGBA',(w,h),(0,0,0,0)),(x,y))
    im=Image.open(p).convert('RGBA'); b=im.split()[3].point(lambda v:255 if v>24 else 0).getbbox(); im=im.crop(b)
    bw,bh=w-2*pad,h-2*pad; s=min(bw/im.width,bh/im.height) if k=='peg' else None
    im=im.resize((bw,bh),Image.LANCZOS) if k!='peg' else im.resize((max(1,round(im.width*s)),max(1,round(im.height*s))),Image.LANCZOS)
    new.alpha_composite(im,(x+(w-im.width)//2,y+(h-im.height)//2))
new.save(A,quality=92)
sh=Image.new('RGB',(old.width*2,old.height),(236,232,222))
sh.paste(old,(0,0),old); sh.paste(new,(old.width,0),new); sh.thumbnail((2000,800)); sh.save(f'{OUT}/sheet.jpg',quality=85); print('ok')
