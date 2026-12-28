# art-src/game/story-isl6/mkwebp.py — p*.png(.r1 제외)를 webp q92 로 바꾸고 manifest.json 에 sha 를 적는다(PNG 는 용량 때문에 커밋하지 않는다).
import glob,json,hashlib,os
from PIL import Image
sh=lambda p:hashlib.sha256(open(p,'rb').read()).hexdigest(); M={}
for f in sorted(glob.glob('unit-fit6-*/p[0-9].png')+glob.glob('unit-fit6-*/p[0-9][0-9].png')):
    w=f[:-3]+'webp'
    if not os.path.exists(w) or os.path.getmtime(w)<os.path.getmtime(f): Image.open(f).convert('RGB').save(w,quality=92,method=6)
    M[f[:-4]]={'png_sha256':sh(f),'webp_sha256':sh(w)}
json.dump(M,open('manifest.json','w',encoding='utf8'),ensure_ascii=False,indent=1); print(len(M),'pages')
