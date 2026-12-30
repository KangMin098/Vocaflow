# art-src/game/friend-books-b/deliver2.py <섬> <친구>... — PNG → apps/web/public/kids/papercut/friend-book/i<섬>/<이름>/pN.webp q82 + 대조판.
import sys,os,glob,re
from PIL import Image,ImageDraw
HERE=os.path.dirname(os.path.abspath(__file__)); APP=os.path.abspath(f'{HERE}/../../../apps/web/public/kids/papercut/friend-book2'); isl=sys.argv[1]
for nm in sys.argv[2:]:
    src=sorted([p for p in glob.glob(f'D:/workspace/projects/vocaflow/play-raw/d3/friend-books2/i{isl}/{nm}/p*.png') if re.fullmatch(r'p\d+\.png',os.path.basename(p))],key=lambda p:int(re.findall(r'\d+',os.path.basename(p))[0]))
    od=f'{APP}/i{isl}/{nm}'; os.makedirs(od,exist_ok=True); os.makedirs('D:/workspace/projects/vocaflow/play-raw/d3/friend-books2/sheets',exist_ok=True)
    W,H=480,320; sh=Image.new('RGB',(W*4,H*2+0),(255,255,255)); d=ImageDraw.Draw(sh)
    for p in src:
        n=int(re.findall(r'\d+',os.path.basename(p))[0]); im=Image.open(p).convert('RGB').resize((1536,1024),Image.LANCZOS); im.save(f'{od}/p{n}.webp',quality=82)
        t=im.resize((W,H)); sh.paste(t,(((n-1)%4)*W,((n-1)//4)*H)); d.text((((n-1)%4)*W+4,((n-1)//4)*H+4),f'{nm} p{n}',fill=(255,255,255))
    sh.save(f'D:/workspace/projects/vocaflow/play-raw/d3/friend-books2/sheets/i{isl}-{nm}.jpg',quality=86); print('ok',nm,len(src))
