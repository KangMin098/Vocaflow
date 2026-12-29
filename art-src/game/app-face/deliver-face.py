# art-src/game/app-face/deliver-face.py — play-raw/d1/app-face/<id>.png → apps/web/public/kids/papercut/app-face/<id>.webp. 가로 그림 1536x1024 · 아이콘 1024² · 섬(map-island-N)은 흰 바탕을 가장자리에서부터 지워 투명 webp(720² 안). 대조판 play-raw/d1/app-face/sheet-N.jpg
import os,sys,glob
from PIL import Image,ImageDraw,ImageFilter
from collections import deque
HERE=os.path.dirname(os.path.abspath(__file__)); RAW=os.environ.get('RAW','D:/workspace/projects/vocaflow/play-raw/d1')
APP=os.path.abspath(f'{HERE}/../../../apps/web/public/kids/papercut/app-face'); os.makedirs(APP,exist_ok=True)
def cutout(im):
    im=im.convert('RGB'); w,h=im.size; px=im.load(); seen=bytearray(w*h); q=deque()
    def white(x,y): r,g,b=px[x,y]; return r>=240 and g>=240 and b>=240
    for x in range(w):
        for y in (0,h-1):
            if white(x,y): q.append((x,y)); seen[y*w+x]=1
    for y in range(h):
        for x in (0,w-1):
            if white(x,y) and not seen[y*w+x]: q.append((x,y)); seen[y*w+x]=1
    while q:
        x,y=q.popleft()
        for dx,dy in ((1,0),(-1,0),(0,1),(0,-1)):
            a,b=x+dx,y+dy
            if 0<=a<w and 0<=b<h and not seen[b*w+a] and white(a,b): seen[b*w+a]=1; q.append((a,b))
    mask=Image.new('L',(w,h),255); mp=mask.load()
    for y in range(h):
        for x in range(w):
            if seen[y*w+x]: mp[x,y]=0
    mask=mask.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1.2))
    out=im.convert('RGBA'); out.putalpha(mask); bb=out.getbbox(); return out.crop(bb) if bb else out
ids=sys.argv[1:] or sorted(os.path.basename(p)[:-4] for p in glob.glob(f'{RAW}/app-face/*.png') if not os.path.basename(p).startswith('_'))
done=[]
for k in ids:
    im=Image.open(f'{RAW}/app-face/{k}.png')
    if k.startswith('map-island'):
        o=cutout(im); o.thumbnail((720,720),Image.LANCZOS); o.save(f'{APP}/{k}.webp',quality=86,method=6)
    elif k.startswith('icon-'):
        s=min(im.size); l=(im.width-s)//2; t=(im.height-s)//2; im.convert('RGB').crop((l,t,l+s,t+s)).resize((1024,1024),Image.LANCZOS).save(f'{APP}/{k}.webp',quality=86)
    else: im.convert('RGB').resize((1536,1024),Image.LANCZOS).save(f'{APP}/{k}.webp',quality=82)
    done.append(k)
W,H=480,320; names=sorted(done)
for s in range(0,len(names),12):
    ch=names[s:s+12]; sh=Image.new('RGB',(W*4,H*3),(120,120,120)); d=ImageDraw.Draw(sh)
    for i,k in enumerate(ch):
        im=Image.open(f'{APP}/{k}.webp').convert('RGBA'); im.thumbnail((W,H)); bg=Image.new('RGBA',(W,H),(190,190,190,255)); bg.alpha_composite(im,((W-im.width)//2,(H-im.height)//2))
        sh.paste(bg.convert('RGB'),((i%4)*W,(i//4)*H)); d.text(((i%4)*W+4,(i//4)*H+4),k,fill=(255,0,0))
    sh.save(f'{RAW}/app-face/sheet-{s//12+1}.jpg',quality=85)
print('ok',len(done))
