# art-src/game/story-own4-b/deliver.py <own4-id>... — play-raw/d3/story-own4/<id>/pN.png → apps/web/public/kids/papercut/story-anime/<id>/pN.webp (1536x1024 q82 method 4).
import sys,os,glob,re
from PIL import Image
H=os.path.dirname(os.path.abspath(__file__)); O=os.path.abspath(f'{H}/../../../apps/web/public/kids/papercut/story-anime'); n=0
for sid in sys.argv[1:]:
    for f in sorted(glob.glob(f'D:/workspace/projects/vocaflow/play-raw/d3/story-own4/{sid}/p[0-9]*.png')):
        if not re.fullmatch(r'p\d+\.png',os.path.basename(f)) or os.path.getsize(f)==0: continue
        dst=f'{O}/{sid}/{os.path.basename(f)[:-4]}.webp'; os.makedirs(f'{O}/{sid}',exist_ok=True)
        if os.path.exists(dst) and os.path.getmtime(dst)>=os.path.getmtime(f): continue
        im=Image.open(f).convert('RGB')
        if im.size!=(1536,1024): im=im.resize((1536,1024),Image.LANCZOS)
        im.save(dst,'WEBP',quality=82,method=4); n+=1
print('delivered',n)
