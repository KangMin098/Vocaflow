# art-src/game/story-isl1b/mkwebp.py — 다시 그린 쪽(p*.png, .r1 제외)을 webp q92 로 바꾸고 manifest.json 의 sha 를 갱신한다.
import glob,json,hashlib,os
from PIL import Image
M=json.load(open('manifest.json',encoding='utf8')); n=0
sh=lambda p:hashlib.sha256(open(p,'rb').read()).hexdigest()
for f in sorted(glob.glob('*/p[0-9].png')+glob.glob('*/p[0-9][0-9].png')):
    w=f[:-3]+'webp'; k=f[:-4].replace('/',chr(92))
    if os.path.exists(w) and os.path.getmtime(w)>=os.path.getmtime(f) and k in M and M[k]['png_sha256']==sh(f): continue
    Image.open(f).convert('RGB').save(w,quality=92,method=6); M[k]={'png_sha256':sh(f),'webp_sha256':sh(w)}; n+=1
json.dump(M,open('manifest.json','w',encoding='utf8'),ensure_ascii=False,indent=1); print('converted',n)
