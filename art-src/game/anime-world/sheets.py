# art-src/game/anime-world/sheets.py — 섬 5·6 낱말 판 words-01..07: play-raw/d3/anime-world/word-NN-CC-<낱말>.png(투명 1:1) 칸마다 512 에 앉혀 2048x2048 4x4 판 → apps/web/public/kids/media/sentence-island/words-NN.webp
import glob,os,re
from PIL import Image
RAW='D:/workspace/projects/vocaflow/play-raw/d3/anime-world'; OUT=os.path.abspath(os.path.dirname(os.path.abspath(__file__))+'/../../../apps/web/public/kids/media/sentence-island'); os.makedirs(OUT,exist_ok=True)
for sn in range(1,8):
    sh=Image.new('RGBA',(2048,2048),(0,0,0,0)); n=0
    for f in sorted(glob.glob(f'{RAW}/word-{sn:02d}-*.png')):
        c=int(re.match(r'word-\d\d-(\d\d)-',os.path.basename(f)).group(1)); x,y=c%4,c//4
        im=Image.open(f).convert('RGBA'); b=im.getchannel('A').point(lambda v:255 if v>20 else 0).getbbox()
        if not b: continue
        im=im.crop(b); s=min(448/im.width,448/im.height); im=im.resize((max(1,round(im.width*s)),max(1,round(im.height*s))),Image.LANCZOS)
        sh.paste(im,(x*512+(512-im.width)//2,y*512+(512-im.height)//2),im); n+=1
    sh.save(f'{OUT}/words-{sn:02d}.webp',quality=90,method=4); print(sn,n,os.path.getsize(f'{OUT}/words-{sn:02d}.webp')//1024,'KB')
