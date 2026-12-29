# art-src/game/story-anime-b/deliver.py [source_id ...] — D:/workspace/projects/vocaflow/play-raw/d3/story-anime/<id>/pN.png → apps/web/public/kids/papercut/story-anime/<id>/pN.webp (1536x1024 q82 method 4).
# 인자가 없으면 섬 4·5·6 의 own-unitfit* 전부. 이미 webp 가 있고 PNG 보다 새로우면 건너뜀(재실행 안전). 옛 쪽은 건드리지 않는다.
import sys,os,glob
from PIL import Image
H=os.path.dirname(os.path.abspath(__file__)); O=os.path.abspath(f'{H}/../../../apps/web/public/kids/papercut/story-anime'); n=0
ids=sys.argv[1:] or sorted(os.path.basename(d) for d in glob.glob('D:/workspace/projects/vocaflow/play-raw/d3/story-anime/own-unitfit[456]-*'))
for sid in ids:
    for f in sorted(glob.glob(f'D:/workspace/projects/vocaflow/play-raw/d3/story-anime/{sid}/p[0-9]*.png')):
        if os.path.getsize(f)==0: continue
        dst=f'{O}/{sid}/{os.path.basename(f)[:-4]}.webp'
        if os.path.exists(dst) and os.path.getmtime(dst)>=os.path.getmtime(f): continue
        os.makedirs(f'{O}/{sid}',exist_ok=True)
        im=Image.open(f).convert('RGB')
        if im.size!=(1536,1024): im=im.resize((1536,1024),Image.LANCZOS)
        im.save(dst,'WEBP',quality=82,method=4); n+=1
print('delivered',n)
