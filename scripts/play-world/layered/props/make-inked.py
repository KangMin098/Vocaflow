# 낱말 장면의 옛 종이 조각을 새 그림의 결로 옮긴다: 종이 결을 문질러 없애고, 위에서 빛을 주고, 짙은 갈색 선으로 두른다. 칸의 자리와 크기는 그대로라 장면은 주소만 바꿔 든다.
# D3 가 새로 그린 것(나무 · 우산 · 비구름)은 그 칸에 새 그림을 앉힌다.
# 쓰는 법: make-inked.py <papercut 폴더> <motion 폴더> <D3 그림 폴더> <anime/atlas>
import sys,json,os
import numpy as np
from PIL import Image,ImageFilter,ImageEnhance
from scipy import ndimage as nd
import cv2
PC,MO,D3,OUT=sys.argv[1:5]; os.makedirs(OUT,exist_ok=True); INK=np.array([74,40,44.]); 
def ink(im,s,line=True):
    a=np.asarray(im.convert('RGBA')).astype(np.float32); al=a[...,3]
    if al.max()<30: return im
    rgb=a[...,:3].astype(np.uint8); f=rgb.copy()
    # 투명한 곳에 가장 가까운 색을 채워 가장자리가 물들지 않게
    ix=nd.distance_transform_edt(al<128,return_distances=False,return_indices=True); f=rgb[ix[0],ix[1]]
    for _ in range(3): f=cv2.bilateralFilter(f,9,34,7)
    h,w=al.shape; hsv=cv2.cvtColor(f,cv2.COLOR_RGB2HSV).astype(np.float32); hsv[...,1]=np.clip(hsv[...,1]*1.14,0,255); f=cv2.cvtColor(hsv.astype(np.uint8),cv2.COLOR_HSV2RGB).astype(np.float32)
    solid=al>200; d=nd.distance_transform_edt(solid)
    yy=np.linspace(1.06,.93,h)[:,None,None]; f=np.clip(f*yy,0,255)
    r=max(3.,min(14.,s*7)); gy=np.gradient(nd.gaussian_filter(np.pad(solid,4).astype(float),r*.9))[0][4:-4,4:-4]; gy=np.clip(gy*r*2.4,-1,1)
    rim=np.clip(1-d/(r*1.6),0,1)*np.clip(gy,0,1); f=f+(255-f)*(rim[...,None]*.42)
    low=np.clip(1-d/(r*2),0,1)*np.clip(-gy,0,1); f=f*(1-low[...,None]*np.array([.16,.22,.12]))
    if line:
        g=cv2.cvtColor(np.clip(f,0,255).astype(np.uint8),cv2.COLOR_RGB2LAB).astype(np.float32); g=cv2.GaussianBlur(g,(0,0),1.6); e=np.sqrt(sum(cv2.Sobel(g[...,c],cv2.CV_32F,1,0,ksize=3)**2+cv2.Sobel(g[...,c],cv2.CV_32F,0,1,ksize=3)**2 for c in range(3))); inner=np.clip((e-46)/70,0,1)*(d>s*3.4)*.5
        t=s*2.6; edge=np.clip(t+1-d,0,1)*solid; m=np.maximum(edge,inner)[...,None]; f=f*(1-m)+INK*m
    o=np.dstack([np.clip(f,0,255),np.where(al>200,255,al*(al>90))]).astype(np.uint8); return Image.fromarray(o)
def fit(im,w,h,ax=.5,ay=1.,stretch=None):
    b=im.split()[3].point(lambda v:255 if v>40 else 0).getbbox(); im=im.crop(b); z=min(w/im.width,h/im.height) if not stretch else None; im=im.resize((w,h) if stretch else (max(1,round(im.width*z)),max(1,round(im.height*z))),Image.LANCZOS); c=Image.new('RGBA',(w,h)); c.paste(im,(round((w-im.width)*ax),round((h-im.height)*ay))); return c
d3=lambda n: Image.open(f'{D3}/{n}.webp').convert('RGBA')
def hue(im,shift,sat=1.,val=1.,only=None):
    a=np.asarray(im).copy(); q=cv2.cvtColor(a[...,:3],cv2.COLOR_RGB2HSV).astype(np.float32); m=np.ones(q.shape[:2],bool) if only is None else only(q); q[m,0]=(q[m,0]+shift)%180; q[m,1]=np.clip(q[m,1]*sat,0,255); q[m,2]=np.clip(q[m,2]*val,0,255); a[...,:3]=cv2.cvtColor(q.astype(np.uint8),cv2.COLOR_HSV2RGB); return Image.fromarray(a)
def new_cells():
    t=d3('prop-tree'); W,H=t.size; cut=int(H*.62); crown=t.copy(); a=np.asarray(crown).copy()
    q=cv2.cvtColor(a[...,:3],cv2.COLOR_RGB2HSV); wood=(q[...,0]<22)&(q[...,2]<215)&(np.arange(H)[:,None]>H*.52); yy=np.arange(H)[:,None]; a[...,3]=np.where(yy>H*(.655+.16*np.abs((np.arange(W)[None]-W*.5)/(W*.5))**1.6+.012*np.sin(np.arange(W)[None]/W*70)+.008*np.sin(np.arange(W)[None]/W*31)),0,a[...,3]); lab,n=nd.label(a[...,3]>60); big=np.argmax(nd.sum(a[...,3]>60,lab,range(1,n+1)))+1; a[...,3]=np.where(lab==big,a[...,3],0); crown=Image.fromarray(a)
    trunk=t.crop((int(W*.2),int(H*.6),int(W*.86),H)); b=np.asarray(trunk).copy(); q=cv2.cvtColor(b[...,:3],cv2.COLOR_RGB2HSV); green=(q[...,0]>28)&(q[...,0]<95)&(q[...,1]>70)&(np.arange(b.shape[0])[:,None]<b.shape[0]*.62); b[...,3]=np.where(nd.binary_dilation(green,iterations=2),0,b[...,3]); lab,n=nd.label(b[...,3]>60); big=np.argmax(nd.sum(b[...,3]>60,lab,range(1,n+1)))+1; b[...,3]=np.where(lab==big,b[...,3],0); trunk=Image.fromarray(b)
    pink=hue(crown,-52,.62,1.18,lambda q:(q[...,0]>26)&(q[...,0]<95)); u=d3('prop-umbrella').rotate(-32,resample=Image.BICUBIC,expand=True)
    c=d3('prop-raincloud'); a=np.asarray(c).copy(); lab,n=nd.label(a[...,3]>40); big=np.argmax(nd.sum(a[...,3]>40,lab,range(1,n+1)))+1; a[...,3]=np.where(lab==big,a[...,3],0); c=Image.fromarray(a); white=hue(c,0,.28,1.34)
    return {'home':{'crownA':(crown,1),'crownB':(pink,1),'trunk':(trunk,1)},'weather':{'umbrella':(u,0),'cloudGrey':(c,1),'cloudWhite':(white,1)}}
NEW=new_cells(); plain={'glow','gust','flake','puff'}
for name,src,js in [('home','home/home-atlas','home/home-atlas'),('food','home/food-atlas','home/food-atlas'),('life','life/life-atlas','life/life-atlas'),('weather','weather/weather-atlas','weather/weather-atlas')]+[(k,f'thing/{k}-atlas',f'thing/{k}-atlas') for k in ['beast','door','meal','ride','snack','tune','wear']]+[('color','color/color-atlas','color/color-atlas'),('machine','machine/machine-atlas','machine/machine-atlas')]:
    if not os.path.exists(f'{PC}/{src}.webp') or not os.path.exists(f'{MO}/{js}.json'): print('없음',name); continue
    J=json.load(open(f'{MO}/{js}.json')); im=Image.open(f'{PC}/{src}.webp').convert('RGBA'); S=J.get('scale',1.7); out=Image.new('RGBA',im.size)
    for k,f in J['frames'].items():
        x,y,w,h=f['x'],f['y'],f['w'],f['h']; c=im.crop((x,y,x+w,y+h)); p=round(f.get('pad',0)*S)
        if k in NEW.get(name,{}): art,st=NEW[name][k]; b=c.getbbox(); n=fit(art,b[2]-b[0],b[3]-b[1],stretch=st); c=Image.new('RGBA',(w,h)); c.paste(n,b[:2])
        elif k not in plain: c=ink(c,S)
        out.paste(c,(x,y))
    out.save(f'{OUT}/{name}.webp',quality=90,method=5); print(name,out.size,os.path.getsize(f'{OUT}/{name}.webp')//1024)
