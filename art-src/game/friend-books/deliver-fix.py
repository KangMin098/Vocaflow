# art-src/game/friend-books/deliver-fix.py <fixes.json> — 고친 쪽만 webp 로 내고(옛 쪽 덮어씀) 책별 대조판(옛|새 나란히)을 play-raw/d1/friend-books/sheets/fix-<섬>-<이름>.jpg 로.
import sys,os,json
from PIL import Image,ImageDraw
HERE=os.path.dirname(os.path.abspath(__file__)); RAW='D:/workspace/projects/vocaflow/play-raw/d1/friend-books'; APP=os.path.abspath(f'{HERE}/../../../apps/web/public/kids/papercut/friend-book')
fx=json.load(open(f'{HERE}/{sys.argv[1]}',encoding='utf8')); ISL={'pip':1,'tug':1,'mip':1,'tav':1,'dov':1,'fen':2,'gub':2,'mub':2,'rup':2,'nok':2,'zig':3,'bim':3,'teb':3,'fub':3,'hev':4,'mox':4,'lod':4,'bix':4,'vun':3,'rok':4}
by={}
for k in fx: nm,n=k.split('/'); by.setdefault(nm,[]).append(int(n))
os.makedirs(f'{RAW}/sheets',exist_ok=True); os.makedirs(f'{RAW}/old',exist_ok=True)
for nm,ns in by.items():
    isl=ISL[nm]; W,H=480,320; sh=Image.new('RGB',(W*4,H*((len(ns)*2+3)//4)),(255,255,255)); d=ImageDraw.Draw(sh); i=0
    for n in sorted(ns):
        src=f'{RAW}/i{isl}/{nm}/p{n}.png'; dst=f'{APP}/i{isl}/{nm}/p{n}.webp'
        if not os.path.exists(src) or os.path.getsize(src)==0: print('missing',nm,n); continue
        oldp=f'{RAW}/old/i{isl}-{nm}-p{n}.webp'
        if not os.path.exists(oldp) and os.path.exists(dst): os.replace(dst,oldp)
        new=Image.open(src).convert('RGB').resize((1536,1024),Image.LANCZOS); new.save(dst,quality=82)
        for im,lab in ((Image.open(oldp).convert('RGB'),'old'),(new,'NEW')):
            sh.paste(im.resize((W,H)),((i%4)*W,(i//4)*H)); d.text(((i%4)*W+4,(i//4)*H+4),f'{nm} p{n} {lab}',fill=(255,0,0)); i+=1
    sh.save(f'{RAW}/sheets/fix-i{isl}-{nm}.jpg',quality=86); print('ok',nm,sorted(ns))
