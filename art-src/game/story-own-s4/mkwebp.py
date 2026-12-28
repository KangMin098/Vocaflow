# art-src/game/story-own-s4/mkwebp.py — C: 의 PNG(.r1 제외)를 webp q92 로 바꿔 <책>/p<n>.webp 로 저장하고 manifest.json 에 sha 를 적는다. 사용: python mkwebp.py [책,...]
import glob,json,hashlib,os,sys
from PIL import Image
R='C:/Users/kille/art-archive-world-b/live/story-own-s4'; H=os.path.dirname(os.path.abspath(__file__))
sh=lambda p:hashlib.sha256(open(p,'rb').read()).hexdigest()
M=json.load(open(f'{H}/manifest.json',encoding='utf8')) if os.path.exists(f'{H}/manifest.json') else {}
books=sys.argv[1].split(',') if len(sys.argv)>1 else [os.path.basename(d) for d in glob.glob(f'{R}/own4-*')]
for b in books:
    os.makedirs(f'{H}/{b}',exist_ok=True)
    for f in sorted(glob.glob(f'{R}/{b}/p[0-9].png')+glob.glob(f'{R}/{b}/p[0-9][0-9].png')):
        n=os.path.basename(f)[:-4]; w=f'{H}/{b}/{n}.webp'
        Image.open(f).convert('RGB').save(w,quality=92,method=6); M[f'{b}/{n}']={'png_sha256':sh(f),'webp_sha256':sh(w)}
json.dump(M,open(f'{H}/manifest.json','w',encoding='utf8'),ensure_ascii=False,indent=1); print(len(M),'pages')
