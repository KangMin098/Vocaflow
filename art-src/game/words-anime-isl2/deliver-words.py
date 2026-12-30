# art-src/game/words-anime-isl2/deliver-words.py [낱말...] — play-raw/d1/words-isl2n/<낱말>.png(투명) → apps/web/public/kids/papercut/words-anime/<낱말>.webp 384²(그림이 상자 340 안에 들어가게 가운데 · 투명 유지) + 대조판 play-raw/d1/words-isl2n/sheet-N.jpg(13장씩)
import sys,os,glob
from PIL import Image,ImageDraw
HERE=os.path.dirname(os.path.abspath(__file__)); RAW=os.environ.get('RAW','D:/workspace/projects/vocaflow/play-raw/d1')
APP=os.path.abspath(f'{HERE}/../../../apps/web/public/kids/papercut/words-anime'); S=384; BOX=340
names=[x.lower() for x in sys.argv[1:]] or sorted(os.path.basename(p)[:-4] for p in glob.glob(f'{RAW}/words-isl2n/*.png') if not os.path.basename(p).startswith('_'))
done=[]
for n in names:
    im=Image.open(f'{RAW}/words-isl2n/{n}.png').convert('RGBA'); b=im.split()[3].point(lambda v:255 if v>24 else 0).getbbox()
    if not b: print('빔',n); continue
    im=im.crop(b); k=min(BOX/im.width,BOX/im.height); im=im.resize((max(1,round(im.width*k)),max(1,round(im.height*k))),Image.LANCZOS)
    c=Image.new('RGBA',(S,S),(0,0,0,0)); c.paste(im,((S-im.width)//2,(S-im.height)//2),im); c.save(f'{APP}/{n}.webp',quality=92); done.append((n,c))
W=256
for s in range(0,len(done),20):
    ch=done[s:s+20]; sh=Image.new('RGB',(W*5,W*4),(236,232,222)); d=ImageDraw.Draw(sh)
    for i,(n,c) in enumerate(ch):
        t=c.resize((W,W),Image.LANCZOS); sh.paste(t,((i%5)*W,(i//5)*W),t); d.text(((i%5)*W+4,(i//5)*W+4),n,fill=(255,0,0))
    sh.save(f'{RAW}/words-isl2n/sheet-{s//20+1}.jpg',quality=85)
print('ok',len(done))
