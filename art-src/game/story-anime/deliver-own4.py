# art-src/game/story-anime/deliver-own4.py <책>... — play-raw/d1/story-anime/<책>/pN.png → apps/web/public/kids/papercut/story-anime/<책>/pN.webp(q82) + 대조판 play-raw/d1/story-anime/sheets/<책>-<k>.jpg (한 판 12쪽 4x3). 끝나면 index.py 를 다시 돌려 index.json 에 더한다.
import sys,os,glob,re
from PIL import Image,ImageDraw
HERE=os.path.dirname(os.path.abspath(__file__)); RAW=os.environ.get('RAW','D:/workspace/projects/vocaflow/play-raw/d1')
APP=os.path.abspath(f'{HERE}/../../../apps/web/public/kids/papercut/story-anime')
for bid in sys.argv[1:]:
    src=sorted([p for p in glob.glob(f'{RAW}/story-anime/{bid}/p*.png') if re.fullmatch(r'p\d+\.png',os.path.basename(p))],key=lambda p:int(re.findall(r'\d+',os.path.basename(p))[0]))
    od=f'{APP}/{bid}'; os.makedirs(od,exist_ok=True); os.makedirs(f'{RAW}/story-anime/sheets',exist_ok=True)
    W,H=480,320
    for k in range(0,len(src),12):
        chunk=src[k:k+12]; rows=(len(chunk)+3)//4; sh=Image.new('RGB',(W*4,H*rows),(255,255,255)); d=ImageDraw.Draw(sh)
        for i,p in enumerate(chunk):
            n=int(re.findall(r'\d+',os.path.basename(p))[0]); im=Image.open(p).convert('RGB').resize((1536,1024),Image.LANCZOS); im.save(f'{od}/p{n}.webp',quality=82)
            sh.paste(im.resize((W,H)),((i%4)*W,(i//4)*H)); d.text(((i%4)*W+4,(i//4)*H+4),f'{bid} p{n}',fill=(255,255,255))
        sh.save(f'{RAW}/story-anime/sheets/{bid}-{k//12+1}.jpg',quality=86)
    print('ok',bid,len(src))
