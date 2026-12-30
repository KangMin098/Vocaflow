# art-src/game/face-set/deliver-faceset.py <friend|keeper> [이름...] — faceset 원본 → friend/<이름>/a-face-<변형>.webp | keeper/<이름>/face-<변형>.webp (640² 투명 · rest 와 같은 가운데·발) + 대조판 play-raw/d1/faceset/sheet-<kind>-N.jpg (이름마다 rest + 변형 줄)
import sys,os,glob
from PIL import Image,ImageDraw
HERE=os.path.dirname(os.path.abspath(__file__)); RAW=os.environ.get('RAW','D:/workspace/projects/vocaflow/play-raw/d1'); P=os.path.abspath(f'{HERE}/../../../apps/web/public/kids/papercut')
def bbox(im): return im.split()[3].point(lambda v:255 if v>24 else 0).getbbox()
kind=sys.argv[1]; names=[x.lower() for x in sys.argv[2:]] or sorted(os.path.basename(d) for d in glob.glob(f'{RAW}/faceset/{kind}/*'))
rows=[]
for n in names:
    rp=f'{P}/friend/{n}/a-rest.webp' if kind=='friend' else (f'{P}/keeper/hum/awake/rest.webp' if n=='hum' else f'{P}/keeper/{n}/rest.webp')
    rest=Image.open(rp).convert('RGBA'); rb=bbox(rest); cells=[('rest',rest)]
    for f in sorted(glob.glob(f'{RAW}/faceset/{kind}/{n}/*.png')):
        v=os.path.basename(f)[:-4]
        if v.startswith('_'): continue
        g=Image.open(f).convert('RGBA').resize(rest.size,Image.LANCZOS); b=bbox(g)
        if not b: print('빔',n,v); continue
        c=Image.new('RGBA',rest.size,(0,0,0,0)); c.paste(g,((rb[0]+rb[2])//2-(b[0]+b[2])//2,rb[3]-b[3]),g)
        out=f'{P}/friend/{n}/a-face-{v}.webp' if kind=='friend' else (f'{P}/keeper/hum/awake/face-{v}.webp' if n=='hum' else f'{P}/keeper/{n}/face-{v}.webp'); c.save(out,quality=92); cells.append((v,c))
    rows.append((n,cells))
W=200
for s in range(0,len(rows),5):
    ch=rows[s:s+5]; sh=Image.new('RGB',(W*8,W*len(ch)),(236,232,222)); d=ImageDraw.Draw(sh)
    for r,(n,cells) in enumerate(ch):
        for i,(v,c) in enumerate(cells[:8]):
            t=c.resize((W,W),Image.LANCZOS); sh.paste(t,(i*W,r*W),t); d.text((i*W+3,r*W+3),f'{n} {v}',fill=(255,0,0))
    sh.save(f'{RAW}/faceset/sheet-{kind}-{s//5+1}.jpg',quality=85)
print('ok',len(rows))
