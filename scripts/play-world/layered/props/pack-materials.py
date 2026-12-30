# D3 의 새 재료를 앱 크기로 줄여 넣고 목록 하나를 만든다. 장면 코드는 목록의 이름으로 집어 쓴다.
# 이미 줄여 넣은 그림은 다시 만들지 않고 크기만 읽는다. 굿즈 목록(pack-goods.py 가 낸 json)을 주면 함께 적는다.
# 쓰는 법: pack-materials.py <받은 그림 폴더> <anime 폴더> <materials.json> <friend-book 폴더> [굿즈 목록 json]
import glob,json,os,re,sys
from PIL import Image
src,out,listing,books=sys.argv[1:5]; goods=sys.argv[5] if len(sys.argv)>5 else None
RULES=[(r'carry-\d+-(.+)','carry',lambda m:f'carry/{m[1]}',256),(r'shopdeco-(i\d)-(\d)','shopdeco',lambda m:f'shopdeco/{m[1]}-{m[2]}',360),
 (r'prop-(.+)','prop',lambda m:f'item/prop-{m[1]}',560),(r'flat-window-(isl\d)','window',lambda m:f'window/{m[1]}',1280),(r'flat-(.+)','back',lambda m:f'bg/flat-{m[1]}',1536)]
items={}
for f in sorted(glob.glob(f'{src}/*.webp')):
    n=os.path.basename(f)[:-5]
    for pat,kind,to,most in RULES:
        m=re.fullmatch(pat,n)
        if m: break
    else: raise SystemExit(f'모르는 이름 {n}')
    p=to(m); flat=kind in('window','back'); had=os.path.exists(f'{out}/{p}.webp'); a=Image.open(f'{out}/{p}.webp' if had else f).convert('RGB' if flat else 'RGBA')
    if not flat and not had: a=a.crop(a.getchannel('A').point(lambda v:255 if v>8 else 0).getbbox())
    k=min(1,most/max(a.size)); a=a if had else a.resize((round(a.width*k),round(a.height*k)),Image.LANCZOS)
    os.makedirs(os.path.dirname(f'{out}/{p}'),exist_ok=True)
    if not had: a.save(f'{out}/{p}.webp',quality=84 if flat else 88,method=6)
    items[p.split('/')[-1] if kind!='shopdeco' and kind!='window' else p.replace('/','-')]=dict(kind=kind,file=f'{p}.webp',w=a.width,h=a.height)
for f in sorted(glob.glob(f'{books}/i*/*')):
    n=os.path.basename(f); a=Image.open(f'{out}/book/pages-{n}.webp'); items[f'pages-{n}']=dict(kind='book',file=f'book/pages-{n}.webp',w=a.width,h=a.height)
if goods:
    G=json.load(open(goods))
    for i in G['have']: a=Image.open(f'{out}/goods/{i}.webp'); items[f'goods-{i}']=dict(kind='goods',file=f'goods/{i}.webp',w=a.width,h=a.height,big=f'goods/{i}-big.webp',**({'spin':f'goods/{i}-spin.webp'} if i in G['spins'] else {}))
# 둘째 책(자란 친구): 같은 자리에 friend-book2 가 있으면 네 쪽을 한 장으로
for d in sorted(glob.glob(os.path.join(books.rstrip('/')+'2','i*','*'))):
    n=os.path.basename(d); q=f'{out}/book/pages2-{n}.webp'
    if not os.path.exists(q):
        ps=[Image.open(f'{d}/p{i}.webp').convert('RGB') for i in range(1,5)]; w,h=540,360; sheet=Image.new('RGB',(w*2,h*2)); [sheet.paste(x.resize((w,h),Image.LANCZOS),(i%2*w,i//2*h)) for i,x in enumerate(ps)]; sheet.save(q,quality=86,method=5)
    a=Image.open(q); items[f'pages2-{n}']=dict(kind='book',file=f'book/pages2-{n}.webp',w=a.width,h=a.height)
# 항해 일기: 섬 여섯 × 네 아이. 파일은 anime/ 밖에 있다
for f in sorted(glob.glob(f'{out}/../hero-diary/i*/*.webp')): i,k=f.split('/')[-2:]; k=k[:-5]; a=Image.open(f); items[f'diary-{i}-{k}']=dict(kind='diary',file=f'../hero-diary/{i}/{k}.webp',w=a.width,h=a.height)
# 등대지기 엽서와 앱의 얼굴: 이것도 anime/ 밖에 있다
for d,kind in(('keeper-card','card'),('app-face','face')):
    for f in sorted(glob.glob(f'{out}/../{d}/*.webp')): n=os.path.basename(f)[:-5]; a=Image.open(f); items[f'{kind}-{n}']=dict(kind=kind,file=f'../{d}/{n}.webp',w=a.width,h=a.height)
# 친구의 추가 자세(친구 책 정본의 우스운 버릇): 640² · 발 590. 이름은 <친구>-<모습>-<자세>
for f in sorted(glob.glob(f'{out}/extra/*.webp')): n=os.path.basename(f)[:-5]; a=Image.open(f); items[f'extra-{n}']=dict(kind='pose',file=f'extra/{n}.webp',w=a.width,h=a.height)
os.makedirs(os.path.dirname(listing),exist_ok=True)
open(listing,'w').write('{\n'+',\n'.join(f'  {json.dumps(k)}: {json.dumps(v)}' for k,v in items.items())+'\n}\n'); print(len(items))
