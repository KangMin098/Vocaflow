# art-src/game/friend-bookhold/deliver-hold.py [이름...] — play-raw/d1/friend-bookhold/<이름>.png → apps/web/public/kids/papercut/friend/<이름>/b-book.webp (640² 투명 · 발 y 와 가운데를 b-rest 와 같게, 같은 배율) + 대조판 play-raw/d1/friend-bookhold/sheet-N.jpg(rest | book)
import sys,os,glob
from PIL import Image,ImageDraw
HERE=os.path.dirname(os.path.abspath(__file__)); RAW=os.environ.get('RAW','D:/workspace/projects/vocaflow/play-raw/d1'); P=os.path.abspath(f'{HERE}/../../../apps/web/public/kids/papercut/friend')
def bbox(im): return im.split()[3].point(lambda v:255 if v>24 else 0).getbbox()
names=[x.lower() for x in sys.argv[1:]] or sorted(os.path.basename(p)[:-4] for p in glob.glob(f'{RAW}/friend-bookhold/*.png') if not os.path.basename(p).startswith('_'))
cells=[]
for n in names:
    rest=Image.open(f'{P}/{n}/b-rest.webp').convert('RGBA'); rb=bbox(rest)
    g=Image.open(f'{RAW}/friend-bookhold/{n}.png').convert('RGBA'); g=g.resize(rest.size,Image.LANCZOS); b=bbox(g)
    if not b: print('빔',n); continue
    c=Image.new('RGBA',rest.size,(0,0,0,0)); dx=(rb[0]+rb[2])//2-(b[0]+b[2])//2; dy=rb[3]-b[3]; c.alpha_composite(g,(0,0)) if False else c.paste(g,(dx,dy),g)
    c.save(f'{P}/{n}/b-book.webp',quality=92); cells.append((n,rest,c))
W=320
for s in range(0,len(cells),15):
    ch=cells[s:s+15]; sh=Image.new('RGB',(W*6,W*5),(236,232,222)); d=ImageDraw.Draw(sh)
    for i,(n,r,c) in enumerate(ch):
        for j,im in enumerate((r,c)):
            x=((i%3)*2+j)*W; y=(i//3)*W; t=im.resize((W,W),Image.LANCZOS); sh.paste(t,(x,y),t); d.text((x+3,y+3),f'{n} {"rest" if j==0 else "BOOK"}',fill=(255,0,0))
    sh.save(f'{RAW}/friend-bookhold/sheet-{s//15+1}.jpg',quality=85)
print('ok',len(cells))
