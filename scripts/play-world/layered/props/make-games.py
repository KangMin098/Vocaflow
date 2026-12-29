# 놀이의 옛 그림을 D3 의 새 그림으로 다시 짠다. 판의 크기와 칸의 자리는 옛 것과 같아 장면은 주소만 바꿔 든다(기관차만 바퀴 자리가 다르다: rail/engine.ts).
# 쓰는 법: make-games.py <papercut 폴더> <motion 폴더> <D3 새 그림 폴더> <quality-r56/masonry.webp> <나가는 anime 폴더>
import sys,json,os,colorsys
import numpy as np, cv2
from PIL import Image,ImageDraw,ImageFilter
from scipy import ndimage as nd
from inkkit import ink,fit,hue,INK
PC,MO,D3,STONE,OUT=sys.argv[1:6]; G=OUT+'/game'; os.makedirs(G,exist_ok=True)
d3=lambda n: Image.open(f'{D3}/{n}.webp').convert('RGBA'); L=Image.LANCZOS
def box(im): return im.getchannel('A').point(lambda v:255 if v>40 else 0).getbbox()
def save(im,n,q=90): im.save(f'{G}/{n}.webp',quality=q,method=5); print(n,im.size,os.path.getsize(f'{G}/{n}.webp')//1024,'KB')
def smooth(im,k=1.): # 펠트 결을 지우고 색을 조금 맑게(선은 더하지 않는다)
    a=np.asarray(im.convert('RGBA')); f=a[...,:3].copy()
    for _ in range(3): f=cv2.bilateralFilter(f,9,30,6)
    q=cv2.cvtColor(f,cv2.COLOR_RGB2HSV).astype(np.float32); q[...,1]=np.clip(q[...,1]*1.12*k,0,255); q[...,2]=np.clip(q[...,2]*1.05,0,255); return Image.fromarray(np.dstack([cv2.cvtColor(q.astype(np.uint8),cv2.COLOR_HSV2RGB),a[...,3]]))

# ── 성문 다리 ──
C=d3('prop-castle'); J=json.load(open(f'{MO}/castle/castle-atlas.json')); S=J['scale']; src=Image.open(STONE).convert('RGBA'); out=Image.new('RGBA',src.size)
rng=np.random.default_rng(5); PINK=[(246,214,205),(238,200,192),(250,224,214),(232,190,186)]
def stones(w,h,row,round_=False):
    im=Image.new('RGB',(w,h),(196,146,150)); d=ImageDraw.Draw(im); y=h; r=0
    while y>-row:
        x=-int(row*(.5 if r%2 else 1.1)); 
        while x<w:
            bw=int(row*rng.uniform(1.5,2.2)); c=PINK[rng.integers(4)]; d.rounded_rectangle([x+2,y-row+2,x+bw-2,y-2],5,fill=c); d.line([x+6,y-row+4,x+bw-7,y-row+4],fill=tuple(min(255,v+9) for v in c),width=3); d.line([x+6,y-4,x+bw-7,y-4],fill=tuple(int(v*.9) for v in c),width=3); x+=bw
        y-=row; r+=1
    a=np.asarray(im.filter(ImageFilter.GaussianBlur(.7))).astype(np.float32); a*=np.linspace(1.03,.93,h)[:,None,None]
    if round_: u=np.linspace(-1,1,w); a*=(1-.26*np.abs(u-.0)**2.2)[None,:,None]; a[...,0]+=10*np.clip(-u,0,1)[None]; 
    return Image.fromarray(a.clip(0,255).astype(np.uint8)).convert('RGBA')
def lined(im,t=4): a=np.asarray(im).copy(); al=a[...,3]>128; d=nd.distance_transform_edt(np.pad(al,1))[1:-1,1:-1]; m=np.clip(t+1-d,0,1)[...,None]*al[...,None]; a[...,:3]=(a[...,:3]*(1-m)+INK*m).astype(np.uint8); return Image.fromarray(a)
def crop(x0,y0,x1,y1): return C.crop((x0,y0,x1,y1))
def wall(w,h):
    top=62; o=Image.new('RGBA',(w,h)); body=stones(w,h-top+8,54); o.paste(body,(0,top-8))
    # 위의 이빨과 받침은 D3 성벽에서
    cren=crop(196,497,372,560).resize((int(176*top*1.55/63),int(top*1.55)),L); x=(w%cren.width)//2-cren.width
    while x<w: o.paste(cren,(x,0),cren); x+=cren.width
    # 문 둘레: D3 의 문 아치를 문 크기(양쪽 66칸)에 맞춘다
    k=(132*S-26)/110; arch=crop(424,508,592,678); arch=arch.resize((round(168*k),round(170*k)),L); am=Image.new('L',(arch.width*2,arch.height*2)); ad=ImageDraw.Draw(am); ad.ellipse([int(arch.width*.17),2,int(arch.width*1.83),int(arch.width*1.66)],fill=255); ad.rectangle([0,int(arch.height*.86),arch.width*2,arch.height*2],fill=255); arch.putalpha(am.resize(arch.size,L)); ax=(w-arch.width)//2; ay=h-arch.height; o.paste(arch,(ax,ay),arch)
    gem=crop(476,446,540,508).resize((96,93),L); m=Image.new('L',gem.size); ImageDraw.Draw(m).ellipse([3,3,92,89],fill=255); o.paste(gem,((w-96)//2,ay-52),m)
    # 문 안쪽: 어둡고 따뜻하게
    dw,dh=round(112*k),round(137*k); dark=Image.new('RGBA',(dw,dh)); dd=ImageDraw.Draw(dark); r=dw//2; dd.rectangle([0,int(r*.86),dw,dh],fill=(70,34,44,255)); dd.ellipse([0,0,dw,int(r*1.72)],fill=(70,34,44,255)); sh=np.asarray(dark).astype(np.float32); sh[...,:3]*=np.linspace(.7,1.35,dh)[:,None,None]; dark=Image.fromarray(sh.clip(0,255).astype(np.uint8)); o.paste(dark,((w-dw)//2,h-dh),dark)
    return lined(o),k
def roof(w,h): r=crop(22,296,208,468); b=np.asarray(r).copy(); q=cv2.cvtColor(b[...,:3],cv2.COLOR_RGB2HSV); yy,xx=np.mgrid[0:b.shape[0],0:b.shape[1]]; flag=(xx>103)&(yy<52); stone=(yy>150)&~((q[...,0]>12)&(q[...,0]<34)&(q[...,1]>110)); b[...,3]=np.where(flag|stone,0,b[...,3]); lab,n=nd.label(b[...,3]>60); b[...,3]=np.where(lab==np.argmax(nd.sum(b[...,3]>60,lab,range(1,n+1)))+1,b[...,3],0); return fit(Image.fromarray(b),w,h,stretch=True)
def flag(w,h): f=crop(518,20,668,86); b=np.asarray(f).copy(); q=cv2.cvtColor(b[...,:3],cv2.COLOR_RGB2HSV); red=((q[...,0]<10)|(q[...,0]>168))|(b[...,:3].max(2)<110); b[...,3]=np.where(red,b[...,3],0); lab,n=nd.label(b[...,3]>60); b[...,3]=np.where(lab==np.argmax(nd.sum(b[...,3]>60,lab,range(1,n+1)))+1,b[...,3],0); return fit(Image.fromarray(b),w,h,ax=0,ay=.5)
def window(w,h,lit):
    f=crop(84,535,133,614); b=f.resize((w,h),L)
    if not lit: a=np.asarray(b).copy(); q=cv2.cvtColor(a[...,:3],cv2.COLOR_RGB2HSV); y=(q[...,0]>14)&(q[...,0]<36)&(q[...,1]>105)&(q[...,2]>150); y=nd.binary_opening(y,iterations=1); m=nd.gaussian_filter(y.astype(float),1.)[...,None]; g=np.array([96,108,160.])*(a[...,:3].mean(2,keepdims=True)/200); a[...,:3]=(a[...,:3]*(1-m)+g*m).clip(0,255).astype(np.uint8); b=Image.fromarray(a)
    m=Image.new('L',(w*2,h*2)); d=ImageDraw.Draw(m); d.rectangle([4,int(h*.62),w*2-5,h*2-3],fill=255); d.ellipse([4,2,w*2-5,int(h*1.36)],fill=255); b.putalpha(m.resize((w,h),L)); return lined(b,3)
def lantern(w,h,lit):
    o=Image.new('RGBA',(w,h)); d=ImageDraw.Draw(o); d.rounded_rectangle([w//2-7,int(h*.4),w//2+7,h-2],6,fill=(171,104,52,255)); d.line([w//2-3,int(h*.42),w//2-3,h-8],fill=(222,154,84,255),width=4); o=lined(o,3); l=d3('carry-06-lantern'); l=fit(l,w,int(h*.52),ay=0)
    if not lit: l=hue(l,0,.45,.72)
    o.paste(l,(0,0),l); return o
_,K=wall(64,64) if False else (None,(132*S-26)/110)
def gate(side,w,h):
    x0,x1=(453,508) if side<0 else (508,563); g=crop(x0,537,x1,673); g=g.resize((round(55*K),round(136*K)),L); a=np.asarray(g).copy(); H,Wd=a.shape[:2]; r=Wd; yy,xx=np.mgrid[0:H,0:Wd]; ux=(Wd-xx) if side<0 else xx+1; a[...,3]=np.where((ux/r)**2+((r*.93-yy)/(r*.93))**2>1,np.where(yy<r*.93,0,255),255).astype(np.uint8); g=lined(Image.fromarray(a),3)
    o=Image.new('RGBA',(w,h)); o.paste(g,(w-g.width if side<0 else 0,h-g.height)); return o
plain={'glow','puff','bitA','bitB','bitC'}
for n,f in J['frames'].items():
    x,y,w,h=f['x'],f['y'],f['w'],f['h']; p=round(f.get('pad',0)*S); c=src.crop((x,y,x+w,y+h)); b=box(c) if n not in plain else None; iw,ih=(b[2]-b[0],b[3]-b[1]) if b else (0,0)
    new={'wall':lambda:wall(iw,ih)[0],'tower':lambda:lined(stones(iw,ih,46,True)),'roof':lambda:roof(iw,ih),'flag':lambda:flag(iw,ih),'windowOff':lambda:window(iw,ih,False),'windowOn':lambda:window(iw,ih,True),'lanternOff':lambda:lantern(iw,ih,False),'lanternOn':lambda:lantern(iw,ih,True),'gateL':lambda:gate(-1,iw,ih),'gateR':lambda:gate(1,iw,ih)}.get(n)
    if new: k=Image.new('RGBA',(w,h)); k.paste(new(),b[:2]); c=k
    elif n=='pole': k=Image.new('RGBA',(iw,ih)); ImageDraw.Draw(k).rounded_rectangle([1,0,iw-2,ih-1],6,fill=(236,178,66,255)); c=Image.new('RGBA',(w,h)); c.paste(lined(k,2),b[:2])
    elif n in('bankL','bankR'): c=smooth(c,1.05)
    elif n not in plain: c=ink(smooth(c),S)
    out.paste(c,(x,y))
save(out,'castle')

# ── 기차: 기관차(연기와 바퀴는 따로) · 바퀴 · 칸 여섯 ──
T=d3('prop-steamtrain').transpose(Image.FLIP_LEFT_RIGHT); a=np.asarray(T).copy(); H,W=a.shape[:2]; k=W/740; yy,xx=np.mgrid[0:H,0:W]
q=cv2.cvtColor(a[...,:3],cv2.COLOR_RGB2HSV); a[...,3]=np.where(yy<108*k,0,a[...,3]); lab,n=nd.label(a[...,3]>40); a[...,3]=np.where(lab==np.argmax(nd.sum(a[...,3]>40,lab,range(1,n+1)))+1,a[...,3],0) # 연기를 걷는다
whole=Image.fromarray(a); CX=[(200,408),(343,408),(480,408)]; R=73
wc=T.crop([round(v*k) for v in (200-R-2,408-R-2,200+R+2,408+R+2)]).resize((440,440),L); st=[]; w0=np.asarray(wc).astype(np.float32)
def turned(n): return np.stack([cv2.warpAffine(w0,cv2.getRotationMatrix2D((219.5,219.5),360/n*i,1),(440,440),flags=cv2.INTER_CUBIC) for i in range(n)])
yy2,xx2=np.mgrid[0:440,0:440]; ring=(np.hypot(xx2-219.5,yy2-219.5)>75)&(np.hypot(xx2-219.5,yy2-219.5)<135)
N=min(range(7,17),key=lambda n:float(np.median(np.abs(turned(n)-np.median(turned(n),0))[...,:3],0)[ring].mean())); print('바퀴살',N); st=turned(N) # 살의 수를 찾아 돌려 겹치면 앞을 지나는 막대가 지워진다
wm=np.median(st,0); y2,x2=np.mgrid[0:440,0:440]; rr=np.hypot(x2-219.5,y2-219.5); wm[...,3]=np.clip(217-rr,0,1)*255
e=Image.open(f'{PC}/rail/engine.webp').convert('RGBA'); sheet=Image.new('RGBA',e.size)
body=whole.crop(box(whole)); z=500/body.width; sheet.paste(body.resize((500,round(body.height*z)),L),(6,506-round(body.height*z)))
wheel=Image.fromarray(wm.clip(0,255).astype(np.uint8)); sheet.paste(wheel,(512+35,38),wheel)
for i in range(2,6): cx,cy=i%3*512,i//3*512; sheet.paste(ink(smooth(e.crop((cx,cy,cx+512,cy+512))),1.6),(cx,cy))
save(sheet,'engine'); bx=box(whole); print('바퀴(칸 안의 자리):',[(round(6+(x*k-bx[0])*z),round(506-(bx[3]-y*k)*z)) for x,y in CX],'반지름',round(R*k*z),'운전 창',[round(6+(v*k-bx[0])*z) for v in (144,221)],[round(506-(bx[3]-v*k)*z) for v in (199,273)])
V=d3('prop-traincar'); a=np.asarray(V).copy(); H,W=a.shape[:2]; k=W/750; q=cv2.cvtColor(a[...,:3],cv2.COLOR_RGB2HSV).astype(int); h0,s0,v0=q[...,0],q[...,1],q[...,2]; gold=(h0>12)&(h0<34); teal=(h0>70)&(h0<105)&(s0>70); red=((h0<8)|(h0>172))&(s0>120)
cars=Image.new('RGBA',(1260,660))
for i,(c,r) in enumerate([(178,178),(21,16),(66,66),(108,108),(140,140),(11,8)]):
    b=q.copy(); b[teal,0]=c; b[red,0]=r
    if i in(1,5): b[teal,1]=np.clip(b[teal,1]*.95,0,255); b[teal,2]=np.clip(b[teal,2]*1.6,0,255); b[red,2]=np.clip(b[red,2]*1.12,0,255)
    o=Image.fromarray(np.dstack([cv2.cvtColor(b.astype(np.uint8),cv2.COLOR_HSV2RGB),a[...,3]])); d=ImageDraw.Draw(o); X0,Y0,X1,Y1=[round(v*k) for v in (72,136,668,334)]
    for inset,col in ((0,(74,40,44)),(5,(214,142,44)),(9,(255,214,110)),(17,(150,88,36)),(20,(255,250,232))): d.rounded_rectangle([X0+inset,Y0+inset,X1-inset,Y1-inset],max(8,30-inset),fill=col+(255,))
    d.rounded_rectangle([X0+24,Y0+24,X1-24,Y0+50],14,fill=(255,255,246,255)); o=fit(o,412,322); cars.paste(o,(i%3*420+4,i//3*330+4))
save(cars,'cars')

# ── 우편: 새 편지 · 상자와 단추 ──
m=Image.open(f'{PC}/post/mailparts.webp').convert('RGBA'); o=Image.new('RGBA',m.size); let=d3('prop-letter').rotate(-9,resample=Image.BICUBIC,expand=True); let=let.crop(box(let))
for i in range(6):
    cx,cy=i%3*512,i//3*512; c=smooth(m.crop((cx,cy,cx+512,cy+512)))
    if i in(1,2):
        d=ImageDraw.Draw(c); r=(655-512,86,874-512,232) if i==1 else (1134-1024,254,1390-1024,418); cream=c.getpixel((int(512*.5)-(120 if i==1 else 0),(300 if i==1 else 246))); d.rounded_rectangle(r,16,fill=cream); w=r[2]-r[0]-4; l=let.resize((w,round(let.height*w/let.width)),L); c=ink(c,1.6); c.paste(l,(r[0]+2,(r[1]+r[3]-l.height)//2),l)
    if i==0: c=Image.new('RGBA',(512,512)); l=let.resize((410,round(let.height*410/let.width)),L); c.paste(l,(65,264-l.height//2),l)
    elif i not in(1,2): c=ink(c,1.6)
    o.paste(c,(cx,cy))
save(o,'mail')

# ── 책상(글자 짓기)의 뒤 · 눈 덮인 들 ──
K_=d3('flat-meaning-kitchen').convert('RGB').resize((1536,960),L); K_.crop((18,30,1518,930)).save(f'{G}/desk.webp',quality=86,method=5)
F=d3('flat-meaning-field').convert('RGB').resize((1500,938),L).crop((0,38,1500,938)); f=np.asarray(F); q=cv2.cvtColor(f,cv2.COLOR_RGB2HSV).astype(np.float32); green=nd.gaussian_filter((((q[...,0]>24)&(q[...,0]<92)&(q[...,1]>60))|(np.arange(900)[:,None]>400)).astype(float),1.6)[...,None]; lum=q[...,2:3]/255; det=lum-nd.gaussian_filter(lum[...,0],14)[...,None]; snow=np.array([240,246,255.])*(.93+.1*nd.gaussian_filter(lum[...,0],20)[...,None])+det*150*np.array([.8,.95,1.1]); sky=f*np.array([.86,.95,1.])*.55+np.array([196,214,246.])*.45; w=(sky*(1-green)+snow*green).clip(0,255).astype(np.uint8); Y0=322; g=Image.fromarray(w).crop((0,Y0,1500,900)).resize((1500,520),L); u_=np.arange(1500)/1500; hill=46+26*np.sin(u_*5.1+.6)+12*np.sin(u_*12.7+2); ga=np.asarray(g).astype(np.float32); near=np.clip((np.arange(520)[:,None]-hill[None])/70,0,1)[...,None]; ga=ga*(.86+.14*near)+np.array([0,2,10.])*(1-near); g=Image.fromarray(ga.clip(0,255).astype(np.uint8)); al=np.clip((np.arange(520)[:,None]-hill[None])/3,0,1); g.putalpha(Image.fromarray((al*255).astype(np.uint8))); g.save(f'{G}/snow-field.webp',quality=88,method=5) # 땅만. 하늘은 그 섬의 하늘을 장면이 옅게 물들인다
print('뒤 둘')

# ── 앉은 새의 가지만: 새(words-anime/bird)의 몸 아래 가지에서 발을 가지 색으로 메운다. 폭은 앉은 새 그림의 바깥 상자와 같다 ──
B=Image.open(f'{PC}/words-anime/bird.webp').convert('RGBA'); a=np.asarray(B.crop(box(B))).copy(); H,W=a.shape[:2]; o=np.zeros_like(a)
q=cv2.cvtColor(a[...,:3],cv2.COLOR_RGB2HSV).astype(int); wood=(q[...,0]<13)&(q[...,1]>120)&(q[...,2]>90)&(a[...,3]>200); wood[:int(H*.87)]=False
al=a[...,3]>120; low=np.array([np.flatnonzero(al[:,x]).max() if al[int(H*.84):,x].any() else 0 for x in range(W)])
REF=179; col=a[:,REF].copy(); t0=H-52                       # 두 발 사이의 맨 가지 한 줄(윗선까지)
bar=[y for y in range(int(H*.75),low[REF]) if a[y,REF,:3].astype(int).sum()<230]; t0=min(y for y in bar if y>int(H*.8)) if any(y>int(H*.8) for y in bar) else t0
big=cv2.resize(col[t0:low[REF]+2][:,None],(1,400),interpolation=cv2.INTER_CUBIC)[:,0].astype(np.float32); xs=np.arange(100,262); lo=np.polyval(np.polyfit(xs,low[xs],3),np.arange(W))+1.4; hi=np.interp(np.arange(W),[118,140,179,215,240],[252.2,250.2,249.8,251,254.2])
for x in range(W):
    if 118<=x<=240:                                          # 발이 있는 곳은 맨 가지로 갈아 끼운다
        c=np.zeros((H,4),np.float32)
        for y in range(H):
            u=(y+np.linspace(.1,.9,5)-hi[x])/(lo[x]-hi[x]); ok=(u>=0)&(u<1)
            if ok.any(): v=big[(u[ok]*400).astype(int)]; c[y,:3]=v[:,:3].mean(0); c[y,3]=255*ok.mean()
        o[:,x]=c.clip(0,255)
    elif x<118: o[int(H*.82):,x]=a[int(H*.82):,x]
    else: y=int(np.interp(x,[236,300],[H-52,H-39])); o[y:,x]=a[y:,x]
g_=(q[...,0]>32)&(q[...,0]<75)&(o[...,3]>0); g_=nd.binary_dilation(g_,iterations=4)&(o[...,3]>0)&(np.arange(W)[None]>240); o[...,:3]=cv2.inpaint(o[...,:3].copy(),g_.astype(np.uint8)*255,4,cv2.INPAINT_TELEA)
save(Image.fromarray(o),'branch'); print('branch',W,H,t0,low[REF])
