# 바다를 지나는 장면의 옛 종이 그림을 같은 이름 · 같은 크기의 새 그림으로: 하늘과 바다 · 물결 둘 · 섬 여섯 · 종이배 · 깃발 셋 · 구름 · 나루 · 바람개비.
# 쓰는 법: make-sea.py <papercut 폴더> <motion 폴더> <D3 그림 폴더> <anime 폴더>
import sys,os,math
import numpy as np
from PIL import Image,ImageDraw,ImageFilter
PC,MO,D3,A=sys.argv[1:5]; O=A+'/sea/'; os.makedirs(O,exist_ok=True)
src=open(os.path.dirname(os.path.abspath(__file__))+'/make-inked.py').read().split('NEW=new_cells()')[0].replace('PC,MO,D3,OUT=sys.argv[1:5]; os.makedirs(OUT,exist_ok=True); ',''); exec(src)
d=lambda n:Image.open(f'{D3}/{n}.webp').convert('RGBA')
def seat(art,name,box=None,**k): # 옛 그림이 차지하던 네모에 앉힌다
    old=Image.open(f'{PC}/{name}.webp').convert('RGBA'); b=box or old.getbbox(); n=fit(art,b[2]-b[0],b[3]-b[1],**k); c=Image.new('RGBA',old.size); c.paste(n,b[:2]); c.save(O+os.path.basename(name)+'.webp',quality=90,method=4)
# 하늘과 바다: 항구의 뒤 그림에서 물끝이 400 에 오게
h=Image.open(A+'/bg/open-sea.webp').convert('RGB'); h=h.resize((1500,round(h.height*1500/h.width)),Image.LANCZOS); top=round(806*1500/2048)-400; c=Image.new('RGB',(1500,900)); c.paste(h.crop((0,top,1500,h.height)),(0,0)); y0=h.height-top
if y0<900: s=h.crop((0,h.height-60,1500,h.height)).resize((1500,900-y0+40)); m=Image.linear_gradient('L').resize((1500,40)); M=Image.new('L',s.size,255); M.paste(m,(0,0)); c.paste(s,(0,y0-40),M)
c.save(O+'sea-bg.webp',quality=87,method=5)
# 물결: 흰 거품 띠 아래 맑은 물이 깊어진다. 가로로 이어 붙는다
def wave(name,W,H,ph,crest,tops):
    S=3; w,hh=W*S,H*S; x=np.arange(w)/w*2*math.pi; line=(14+crest*(.5-.5*np.abs(np.sin(x*tops/2+ph))**.8*1)+3*np.sin(x*3+ph))*S; Y=np.arange(hh)[:,None]; D=Y-line[None]; u=np.clip(D/(H*S*.9),0,1)[...,None]; col=np.array([92,214,222])*(1-u)+np.array([20,112,158])*u
    l2=line+(30+7*np.sin(x*tops+1.1+ph))*S; D2=Y-l2[None]; col=np.where((D2>0)[...,None],col*np.array([.86,.9,.97]),col); thin=np.clip(1.6*S-np.abs(D2)*.7,0,S)/S; col=col*(1-thin[...,None]*.75)+np.array([214,250,250])*thin[...,None]*.75
    foam=((D>=0)&(D<(9+4*np.sin(x*tops*2+ph))*S)); col=np.where(foam[...,None],np.array([250,255,255]),col); ink_=(D>=-1*S)&(D<2.2*S); col=np.where(ink_[...,None],np.array([24,78,118]),col); al=np.where(D>=-1*S,255,0)
    Image.fromarray(np.dstack([col,al]).clip(0,255).astype(np.uint8)).resize((W,H),Image.LANCZOS).save(O+name+'.webp',quality=92,method=5)
wave('wave2-1',1024,148,0,26,8); wave('wave2-2',1024,148,1.3,30,7); wave('sea-wave-1',512,150,0,26,4); wave('sea-wave-2',512,150,1.3,30,4)
for i in range(1,7): seat(d(f'prop-mapisl{i}'),f'map-island-{i}')
seat(d('prop-paperboat'),'map-boat',(5,14,395,270))
f=d('prop-flag'); f=f.crop(f.getbbox()); 
for n,sh in (('flag-a',0),('flag-b',95),('flag-c',24)):
    al=np.asarray(f)[...,3]; px=np.where(al[int(f.height*.62)]>128)[0]; X,Y=np.meshgrid(np.arange(f.width),np.arange(f.height)); cloth=(X>px.max()-6)&(Y<f.height*.6); q=hue(f,sh,1.0,1.25 if n=='flag-c' else 1.0,lambda q:cloth&((q[...,0]<20)|(q[...,0]>160))&(q[...,1]>60)&(sh>0)); old=Image.open(f'{PC}/{n}.webp'); W,H=old.size; z=(H-12)/q.height; zx=min(z,(W*.79)/(q.width-px.mean())); q=q.resize((round(q.width*zx),round(q.height*z)),Image.LANCZOS); c=Image.new('RGBA',(W,H)); c.paste(q,(round(W*.2-px.mean()*zx),6)); c.save(O+n+'.webp',quality=90,method=5)
cl=d('prop-raincloud'); a=np.asarray(cl).copy(); lab,n=nd.label(a[...,3]>40); big=np.argmax(nd.sum(a[...,3]>40,lab,range(1,n+1)))+1; a[...,3]=np.where(lab==big,a[...,3],0); cl=hue(Image.fromarray(a),0,.28,1.34)
for n,fl in (('map-cloud-a',0),('map-cloud-b',1),('map-cloud-c',1)): seat(cl.transpose(Image.FLIP_LEFT_RIGHT) if fl else cl,n)
ink(Image.open(f'{PC}/world/prop-pinwheel.webp').convert('RGBA'),1.4).save(O+'prop-pinwheel.webp',quality=90)
p=ink(Image.open(f'{PC}/world/harbor-pier.webp').convert('RGBA'),1.7); wood=Image.open(f'{D3}/flat-cabin1.webp').convert('RGB'); b=wood.crop((420,1000,1628,1120)).resize((750,72),Image.LANCZOS); B=Image.new('RGB',(1500,72)); B.paste(b,(0,0)); B.paste(b.transpose(Image.FLIP_LEFT_RIGHT),(750,0)); p.paste(B,(0,66)); e=wood.crop((250,700,620,740)).resize((750,34)); E=Image.new('RGB',(1500,34)); E.paste(e,(0,0)); E.paste(e.transpose(Image.FLIP_LEFT_RIGHT),(750,0)); p.paste(E,(0,138)); g=ImageDraw.Draw(p)
for y,cc,w in ((66,(255,226,164),3),(138,(110,58,36),4),(142,(255,216,150),2),(172,(98,50,36),4)): g.line((0,y,1500,y),fill=cc+(255,),width=w)
p.save(O+'harbor-pier.webp',quality=90,method=5)
