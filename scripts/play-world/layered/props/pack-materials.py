# D3 의 새 재료를 앱 크기로 줄여 넣고 목록 하나를 만든다. 장면 코드는 목록의 이름으로 집어 쓴다.
# 쓰는 법: pack-materials.py <받은 그림 폴더> <anime 폴더> <materials.json> <friend-book 폴더>
import glob,json,os,re,sys
from PIL import Image
src,out,listing,books=sys.argv[1:]
RULES=[(r'carry-\d+-(.+)','carry',lambda m:f'carry/{m[1]}',256),(r'shopdeco-(i\d)-(\d)','shopdeco',lambda m:f'shopdeco/{m[1]}-{m[2]}',360),
 (r'prop-(.+)','prop',lambda m:f'item/prop-{m[1]}',560),(r'flat-window-(isl\d)','window',lambda m:f'window/{m[1]}',1280),(r'flat-(.+)','back',lambda m:f'bg/flat-{m[1]}',1536)]
items={}
for f in sorted(glob.glob(f'{src}/*.webp')):
    n=os.path.basename(f)[:-5]
    for pat,kind,to,most in RULES:
        m=re.fullmatch(pat,n)
        if m: break
    else: raise SystemExit(f'모르는 이름 {n}')
    a=Image.open(f); flat=kind in('window','back'); a=a.convert('RGB' if flat else 'RGBA')
    if not flat: a=a.crop(a.getchannel('A').point(lambda v:255 if v>8 else 0).getbbox())
    k=min(1,most/max(a.size)); a=a.resize((round(a.width*k),round(a.height*k)),Image.LANCZOS)
    p=to(m); os.makedirs(os.path.dirname(f'{out}/{p}'),exist_ok=True); a.save(f'{out}/{p}.webp',quality=84 if flat else 88,method=6)
    items[p.split('/')[-1] if kind!='shopdeco' and kind!='window' else p.replace('/','-')]=dict(kind=kind,file=f'{p}.webp',w=a.width,h=a.height)
for f in sorted(glob.glob(f'{books}/i*/*')):
    n=os.path.basename(f); a=Image.open(f'{out}/book/pages-{n}.webp'); items[f'pages-{n}']=dict(kind='book',file=f'book/pages-{n}.webp',w=a.width,h=a.height)
os.makedirs(os.path.dirname(listing),exist_ok=True)
open(listing,'w').write('{\n'+',\n'.join(f'  {json.dumps(k)}: {json.dumps(v)}' for k,v in items.items())+'\n}\n'); print(len(items))
