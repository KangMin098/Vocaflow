# art-src/game/story-isl6/mkwebp.py — PNG(저장소 폴더 또는 C: 보관소 — 디스크 부족으로 옮겨 둠)를 webp q92 로 바꿔 저장소 폴더에 두고 manifest.json 에 sha 를 적는다. 사용: python mkwebp.py [단위,...]
import glob,json,hashlib,os,sys
from PIL import Image
H=os.path.dirname(os.path.abspath(__file__)); A='C:/Users/kille/art-archive-world-b/story-isl6'
sh=lambda p:hashlib.sha256(open(p,'rb').read()).hexdigest()
M=json.load(open(f'{H}/manifest.json',encoding='utf8')) if os.path.exists(f'{H}/manifest.json') else {}
only=set('unit-fit6-'+u for u in sys.argv[1].split(',')) if len(sys.argv)>1 else None
for d in sorted(glob.glob(f'{H}/unit-fit6-*')):
    b=os.path.basename(d)
    if only and b not in only: continue
    for f in sorted(set(glob.glob(f'{d}/p[0-9].png')+glob.glob(f'{d}/p[0-9][0-9].png')+glob.glob(f'{A}/{b}/p[0-9].png')+glob.glob(f'{A}/{b}/p[0-9][0-9].png'))):
        n=os.path.basename(f)[:-4]; w=f'{d}/{n}.webp'
        if not os.path.exists(w) or os.path.getmtime(w)<os.path.getmtime(f): Image.open(f).convert('RGB').save(w,quality=92,method=6)
        M[f'{b}/{n}']={'png_sha256':sh(f),'webp_sha256':sh(w)}
json.dump(M,open(f'{H}/manifest.json','w',encoding='utf8'),ensure_ascii=False,indent=1); print(len(M),'pages')
