# 낱말 장면의 옛 종이 조각을 새 그림의 결로 옮긴다: 종이 결을 문질러 없애고, 위에서 빛을 주고, 짙은 갈색 선으로 두른다. 칸의 자리와 크기는 그대로라 장면은 주소만 바꿔 든다.
# D3 가 새로 그린 것(나무 · 우산 · 비구름)은 그 칸에 새 그림을 앉힌다.
# D3 의 낱장 56(thing-<묶음>-<칸>.webp)은 그 칸의 바닥 가운데에 제 비례로 앉힌다. 원본 묶음과 표(json)의 크기가 다르면 멈춘다.
# 쓰는 법: make-inked.py <papercut 폴더> <motion 폴더> <D3 그림 폴더> <anime/atlas> [낱장 폴더]
import sys,json,os,glob
import numpy as np
from PIL import Image,ImageFilter,ImageEnhance
from scipy import ndimage as nd
import cv2
from inkkit import ink,fit,hue
PC,MO,D3,OUT=sys.argv[1:5]; THINGS=sys.argv[5] if len(sys.argv)>5 else None; os.makedirs(OUT,exist_ok=True); 
d3=lambda n: Image.open(f'{D3}/{n}.webp').convert('RGBA')
def new_cells():
    t=d3('prop-tree'); W,H=t.size; cut=int(H*.62); crown=t.copy(); a=np.asarray(crown).copy()
    q=cv2.cvtColor(a[...,:3],cv2.COLOR_RGB2HSV); wood=(q[...,0]<22)&(q[...,2]<215)&(np.arange(H)[:,None]>H*.52); yy=np.arange(H)[:,None]; a[...,3]=np.where(yy>H*(.655+.16*np.abs((np.arange(W)[None]-W*.5)/(W*.5))**1.6+.012*np.sin(np.arange(W)[None]/W*70)+.008*np.sin(np.arange(W)[None]/W*31)),0,a[...,3]); lab,n=nd.label(a[...,3]>60); big=np.argmax(nd.sum(a[...,3]>60,lab,range(1,n+1)))+1; a[...,3]=np.where(lab==big,a[...,3],0); crown=Image.fromarray(a)
    trunk=t.crop((int(W*.2),int(H*.6),int(W*.86),H)); b=np.asarray(trunk).copy(); q=cv2.cvtColor(b[...,:3],cv2.COLOR_RGB2HSV); green=(q[...,0]>28)&(q[...,0]<95)&(q[...,1]>70)&(np.arange(b.shape[0])[:,None]<b.shape[0]*.62); b[...,3]=np.where(nd.binary_dilation(green,iterations=2),0,b[...,3]); lab,n=nd.label(b[...,3]>60); big=np.argmax(nd.sum(b[...,3]>60,lab,range(1,n+1)))+1; b[...,3]=np.where(lab==big,b[...,3],0); trunk=Image.fromarray(b)
    # 뾰족나무: 같은 나무의 잎 결로 층층이 뾰족한 나무를 짠다
    leaf=hue(crown,14,1.05,.82,lambda q:(q[...,0]>26)&(q[...,0]<95)); lb=leaf.getchannel('A').point(lambda v:255 if v>200 else 0).getbbox(); cx,cy=(lb[0]+lb[2])//2,(lb[1]+lb[3])//2; tile=leaf.crop((cx-150,cy-110,cx+150,cy+90)).convert('RGB').resize((210,140)); pw,ph=560,820; from PIL import ImageDraw; tex=Image.new('RGB',(pw,ph))
    for ty in range(0,ph,140):
        for tx in range(-(ty//140%2)*105,pw,210): tex.paste(tile,(tx,ty))
    ta=np.asarray(tex).astype(np.float32); pine=np.zeros((ph,pw,4),np.uint8)
    for k_ in range(4,-1,-1):
        y0_,y1_=k_*138,k_*138+268; w_=(118+k_*98)/2*1.12; m_=Image.new('L',(pw,ph)); dd=ImageDraw.Draw(m_); n_=7+k_*2; base=[(pw/2+w_*(2*i/n_-1),y1_-(26 if i%2 else 0)-34*abs(2*i/n_-1)**2+14) for i in range(n_+1)]; dd.polygon([(pw/2,y0_)]+[(pw/2+w_*.42,y0_+128)]+base[::-1]+[(pw/2-w_*.42,y0_+128)],fill=255); mm=np.asarray(m_.filter(ImageFilter.GaussianBlur(3)).point(lambda v:255 if v>127 else 0))>0
        sh_=np.clip((np.arange(ph)[:,None]-y0_)/268,0,1); lit=1.18-.5*sh_**1.5-.12*np.abs(np.arange(pw)[None]-pw*.42)/pw; d_=nd.distance_transform_edt(np.pad(mm,1))[1:-1,1:-1]; f_=ta*lit[...,None]; e_=np.clip(5.5-d_,0,1)[...,None]; f_=f_*(1-e_)+np.array([74,40,44.])*e_; pine[mm,:3]=f_[mm].clip(0,255); pine[mm,3]=255
    pine=Image.fromarray(pine)
    pink=hue(crown,-52,.62,1.18,lambda q:(q[...,0]>26)&(q[...,0]<95)); u=d3('prop-umbrella').rotate(-32,resample=Image.BICUBIC,expand=True)
    c=d3('prop-raincloud'); a=np.asarray(c).copy(); lab,n=nd.label(a[...,3]>40); big=np.argmax(nd.sum(a[...,3]>40,lab,range(1,n+1)))+1; a[...,3]=np.where(lab==big,a[...,3],0); c=Image.fromarray(a); white=hue(c,0,.28,1.34)
    return {'home':{'crownA':(crown,1),'crownB':(pink,1),'pine':(pine,1),'trunk':(trunk,1)},'weather':{'umbrella':(u,0),'cloudGrey':(c,1),'cloudWhite':(white,1)}}
NEW=new_cells(); NEW['animals']={'tree':(d3('prop-tree'),1)}; plain={'glow','gust','flake','puff'}
def hole(im): # 그루터기의 쥐구멍
    W,H=im.size; m=Image.new('L',(W,H)); from PIL import ImageDraw; d=ImageDraw.Draw(m); w,h=W*.3,H*.42; x=W*.47; y=H*.93; d.ellipse([x-w/2,y-h,x+w/2,y-h+w],fill=255); d.rectangle([x-w/2,y-h+w/2,x+w/2,y],fill=255); a=np.asarray(im).copy(); M=np.asarray(m)>0; D=nd.distance_transform_edt(M); yy=np.linspace(.5,1.25,H)[:,None,None]; dark=np.clip(np.array([58,30,28])*yy,0,255); a[M,:3]=np.broadcast_to(dark,a[...,:3].shape)[M]; rim=M&(D<W*.012); a[rim,:3]=[30,14,16]; return Image.fromarray(a)
LOOK={'beast-bee':1,'beast-elephant':0} # 1 = 거울(장면이 오른쪽을 본다고 아는 그림)
if THINGS:
    for f in sorted(glob.glob(f'{THINGS}/thing-*.webp')):
        _,g,k=os.path.basename(f)[:-5].split('-'); im=Image.open(f).convert('RGBA'); im=im.crop(im.getchannel('A').point(lambda v:255 if v>40 else 0).getbbox())
        if LOOK.get(f'{g}-{k}'): im=im.transpose(Image.FLIP_LEFT_RIGHT)
        if g=='home':
            if k=='stump': im=hole(im)
            NEW['animals'][{'doghouse':'dogHouse','burrow':'cave'}.get(k,k)]=(im,0)
        else: NEW.setdefault(g,{})[k]=(im,0)
for name,src,js in [('home','home/home-atlas','home/home-atlas'),('food','home/food-atlas','home/food-atlas'),('life','life/life-atlas','life/life-atlas'),('weather','weather/weather-atlas','weather/weather-atlas')]+[(k,f'thing/{k}-atlas',f'thing/{k}-atlas') for k in ['beast','door','meal','ride','snack','tune','wear']]+[('color','color/color-atlas','color/color-atlas'),('machine','machine/machine-atlas','machine/machine-atlas'),('animals','animals/animals-atlas','animals/animals-atlas')]:
    if not os.path.exists(f'{PC}/{src}.webp') or not os.path.exists(f'{MO}/{js}.json'): print('없음',name); continue
    J=json.load(open(f'{MO}/{js}.json')); im=Image.open(f'{PC}/{src}.webp').convert('RGBA'); S=J.get('scale',1.7); out=Image.new('RGBA',im.size); far=max(f['x']+f['w'] for f in J['frames'].values()),max(f['y']+f['h'] for f in J['frames'].values())
    if far[0]>im.width+2 or far[1]>im.height+2: raise SystemExit(f'{name}: 원본 {im.size} 이 표보다 작다 {far} — 옛 원본이다')
    for k,f in J['frames'].items():
        x,y,w,h=f['x'],f['y'],f['w'],f['h']; c=im.crop((x,y,x+w,y+h)); p=round(f.get('pad',0)*S)
        if k in NEW.get(name,{}): art,st=NEW[name][k]; b=c.getbbox(); n=fit(art,b[2]-b[0],b[3]-b[1],stretch=st); c=Image.new('RGBA',(w,h)); c.paste(n,b[:2])
        elif k not in plain: c=ink(c,S)
        out.paste(c,(x,y))
    out.save(f'{OUT}/{name}.webp',quality=90,method=5); print(name,out.size,os.path.getsize(f'{OUT}/{name}.webp')//1024)
# 섬의 상징물 여섯: 조각의 자리는 symbols.json
for i,q in json.load(open(f'{MO}/symbol/symbols.json')).items():
    im=Image.open(f"{PC}/symbol/{q['name']}-atlas.webp").convert('RGBA'); out=im.copy(); seen=set()
    for v in q['pieces']:
        k=(v['x'],v['y'],v['w'],v['h'])
        if k in seen: continue
        seen.add(k); out.paste(ink(im.crop((k[0],k[1],k[0]+k[2],k[1]+k[3])),1.1),(k[0],k[1]))
    out.save(f"{OUT}/symbol-{q['name']}.webp",quality=90,method=5); print('symbol',q['name'],len(seen))
