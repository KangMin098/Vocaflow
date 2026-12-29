# art-src/game/story-anime/deliver-own4-fix.py <fixes.json>... — 고친 쪽만 webp 로 다시 내고 대조판(새 쪽만, 12쪽씩) play-raw/d1/story-anime/sheets/fixcheck-<k>.jpg 를 만든다.
import sys,os,json,re
from PIL import Image,ImageDraw
HERE=os.path.dirname(os.path.abspath(__file__)); RAW='D:/workspace/projects/vocaflow/play-raw/d1/story-anime'; APP=os.path.abspath(f'{HERE}/../../../apps/web/public/kids/papercut/story-anime')
keys=[]
for fn in sys.argv[1:]: keys+=list(json.load(open(f'{HERE}/{fn}',encoding='utf8')))
keys=sorted(set(keys),key=lambda k:(k.rsplit('/',1)[0],int(k.rsplit('/',1)[1])))
W,H=480,320; os.makedirs(f'{RAW}/sheets',exist_ok=True)
for s in range(0,len(keys),12):
    ch=keys[s:s+12]; sh=Image.new('RGB',(W*4,H*((len(ch)+3)//4)),(255,255,255)); d=ImageDraw.Draw(sh)
    for i,k in enumerate(ch):
        b,n=k.rsplit('/',1); im=Image.open(f'{RAW}/{b}/p{n}.png').convert('RGB').resize((1536,1024),Image.LANCZOS); im.save(f'{APP}/{b}/p{n}.webp',quality=82)
        sh.paste(im.resize((W,H)),((i%4)*W,(i//4)*H)); d.text(((i%4)*W+4,(i//4)*H+4),f'{b} p{n}',fill=(255,0,0))
    sh.save(f'{RAW}/sheets/fixcheck-{s//12+1}.jpg',quality=86)
print(len(keys))
