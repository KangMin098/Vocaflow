# 성·블록 부품 그림 만들기 — 종이를 오려 겹친 모양을 코드로 그린다(생성 AI·외부 자산 없음).
# 결은 섬 1 이야기 쪽 그림(STORY_DIR)의 하늘 종이에서 뜬다. 돌리기: STORY_DIR=… python make_castle.py <out dir>
import cairocffi as C, cv2, numpy as np, os, sys, json, math
S=1.7; OUT=sys.argv[1]; os.makedirs(OUT,exist_ok=True)
_p=cv2.imread(os.environ['STORY_DIR'].rstrip('/')+'/p2.png')[90:380,20:340].astype(np.float32)
hp=(_p-cv2.GaussianBlur(_p,(0,0),10)).mean(2); hp=np.vstack([hp,hp[::-1]]); hp=np.hstack([hp,hp[:,::-1]])
def grain(h,w,ox=0): t=np.tile(hp,(h//hp.shape[0]+2,w//hp.shape[1]+2)); return t[ox%200:ox%200+h,ox*3%200:ox*3%200+w]
def rgb(x): return np.array([x>>16&255,x>>8&255,x&255],np.float32)
class Art:
    def __init__(s,w,h,pad=10): s.w,s.h,s.pad=w,h,pad; s.W,s.H=int((w+2*pad)*S),int((h+2*pad)*S); s.rgb=np.zeros((s.H,s.W,3),np.float32); s.a=np.zeros((s.H,s.W),np.float32); s.n=0
    def mask(s,draw):
        su=C.ImageSurface(C.FORMAT_A8,s.W,s.H); c=C.Context(su); c.scale(S,S); c.translate(s.pad,s.pad); draw(c); c.fill()
        return np.frombuffer(bytes(su.get_data()),np.uint8).reshape(s.H,su.get_stride())[:,:s.W].astype(np.float32)/255
    def paper(s,draw,col,shade=.10,sh=.30,rim=20,g=1.15,clip=None,dy=3,blur=3.2):
        m=s.mask(draw); s.n+=1
        if clip is not None: m=m*clip
        if sh and s.a.max()>0: # 아래 겹에 드리운 그림자
            q=cv2.GaussianBlur(np.roll(m,(int(dy*S),int(1.2*S)),(0,1)),(0,0),blur*S/1.7)*sh; s.rgb*=(1-q)[...,None]
        ys=np.where(m.max(1)>0)[0]; y0,y1=(ys[0],ys[-1]+1) if len(ys) else (0,1); G=np.clip((np.arange(s.H)-y0)/max(1,y1-y0),0,1)[:,None,None]
        c=rgb(col)*(1+shade*.5-shade*1.3*G)+grain(s.H,s.W,37*s.n)[...,None]*g
        e=np.clip(m-np.roll(m,(int(1.3*S),int(.8*S)),(0,1)),0,1); d=np.clip(m-np.roll(m,(-int(1.3*S),-int(.6*S)),(0,1)),0,1)
        c=c+(e*rim)[...,None]-(d*rim*.8)[...,None]; s.rgb=s.rgb*(1-m[...,None])+c*m[...,None]; s.a=s.a*(1-m)+m; return m
    def dark(s,draw,k,blur=0,clip=None):
        m=s.mask(draw); m=cv2.GaussianBlur(m,(0,0),blur*S) if blur else m; m=m*(s.a if clip is None else clip); s.rgb*=(1-k*m)[...,None]
    def img(s): return np.dstack([np.clip(np.where(s.a[...,None]>.003,s.rgb,0),0,255),s.a*255]).round().astype(np.uint8)
def rr(x,y,w,h,r): 
    def d(c):
        q=min(r,w/2,h/2); c.new_sub_path(); c.arc(x+w-q,y+q,q,-math.pi/2,0); c.arc(x+w-q,y+h-q,q,0,math.pi/2); c.arc(x+q,y+h-q,q,math.pi/2,math.pi); c.arc(x+q,y+q,q,math.pi,1.5*math.pi); c.close_path()
    return d
def poly(*p):
    def d(c): c.move_to(*p[0]); [c.line_to(*q) for q in p[1:]]; c.close_path()
    return d
def arch(x,y,w,h):
    def d(c): c.move_to(x,y+h); c.line_to(x,y+w/2); c.arc(x+w/2,y+w/2,w/2,math.pi,0); c.line_to(x+w,y+h); c.close_path()
    return d
def many(*f): return lambda c:[k(c) for k in f]
def cren(x,y,w,h,n,ch): # 성가퀴
    def d(c):
        u=w/(2*n-1); c.move_to(x,y+h); c.line_to(x,y)
        for i in range(n):
            c.line_to(x+2*i*u,y); c.line_to(x+2*i*u+u,y)
            if i<n-1: c.line_to(x+2*i*u+u,y+ch); c.line_to(x+2*i*u+2*u,y+ch)
        c.line_to(x+w,y+h); c.close_path()
    return d
STONE,STONE2,STONE3=0xF3E3C6,0xE7D1AD,0xDDC298; LAV,LAV2,LAV3=0xA78BD0,0x9376C2,0xBBA3DE; WOOD,WOOD2=0xC98A4B,0xB67638; GOLD=0xF6C445; INK=0x5A4636
P={}
def bricks(a,rs,clip=None): 
    for i,(x,y,w,h) in enumerate(rs): a.paper(rr(x,y,w,h,5),STONE2 if i%2 else STONE3,shade=.05,sh=.10,rim=12,dy=1.2,blur=1.4,clip=clip)
def wall():
    a=Art(320,272); a.paper(cren(0,0,320,272,7,24),STONE); a.paper(rr(-6,48,332,15,6),STONE2); bricks(a,[(18,196,40,17),(20,222,30,17),(262,204,42,17),(270,230,34,17),(24,72,40,14),(256,72,42,14)])
    a.paper(arch(82,72,156,206),STONE3,sh=.22); m=a.paper(arch(94,84,132,190),0x6B4A3A,shade=.3,sh=0,rim=0); a.dark(arch(94,84,132,46),.35,8,clip=m); return a
def gate(left):
    a=Art(66,188); M=a.mask(arch(0 if left else -66,0,132,188)); a.paper(rr(0,0,66,188,0),WOOD,clip=M)
    for i in range(4): a.dark(rr((i+1)*13.5-1,0,1.8,188,0),.22,.6)
    for y in (58,142): a.paper(rr(0,y,66,12,3),WOOD2,sh=.2,clip=M)
    a.paper(lambda c:c.arc(53 if left else 13,106,6,0,7),GOLD,sh=.3); return a
def tower():
    a=Art(104,132); a.paper(rr(8,10,88,124,4),STONE); a.paper(rr(0,0,104,20,6),STONE2); bricks(a,[(16,34,26,13),(66,42,24,13),(18,104,30,13),(62,110,28,13)]); return a
def roof():
    a=Art(140,128)
    tri=lambda y:poly((70,-2),(70+68*y/118,y),(70-68*y/118,y))
    m=a.mask(tri(118))
    for i,(y,c) in enumerate(((118,LAV2),(92,LAV),(66,LAV3),(38,LAV))):
        w=68*y/118; n=max(3,int(w*2/20)); u=2*w/n
        def d(c,y=y,w=w,n=n,u=u):
            tri(y)(c); 
            for k in range(n): c.new_sub_path(); c.arc(70-w+u*(k+.5),y-1,u/2,0,math.pi); c.close_path()
        a.paper(d,c,shade=.12,sh=.28)
    return a
def window(lit):
    a=Art(44,62); a.paper(arch(0,0,44,62),STONE2); m=a.paper(arch(6,6,32,50),0xFFD65C if lit else 0x5E6B86,shade=.05 if lit else .3,sh=.0,rim=0); 
    if not lit: a.dark(arch(6,6,32,16),.3,4,clip=m)
    a.paper(many(rr(20,5,4,52,0),rr(5,30,34,4,0)),STONE,sh=.25,rim=8); return a
def flag():
    a=Art(74,46); a.paper(poly((0,2),(72,12),(52,23),(72,36),(0,44)),GOLD); a.paper(lambda c:c.arc(22,23,8,0,7),0xFFF1C2,sh=.18); return a
def pole(): a=Art(8,78,4); a.paper(rr(1,4,6,76,3),WOOD); a.paper(lambda c:c.arc(4,4,4,0,7),GOLD,sh=.2); return a
def tab(x,y,w,h,t,col,a,groove=True): # 이음 블록: 왼쪽 홈 · 오른쪽 혀(넓은 사다리꼴 하나)
    def d(c):
        c.move_to(x+5,y); c.line_to(x+w-5,y); c.curve_to(x+w,y,x+w,y,x+w,y+5); c.line_to(x+w,y+h*.30); c.line_to(x+w+t,y+h*.22); c.line_to(x+w+t,y+h*.78); c.line_to(x+w,y+h*.70)
        c.line_to(x+w,y+h-5); c.curve_to(x+w,y+h,x+w,y+h,x+w-5,y+h); c.line_to(x+5,y+h); c.curve_to(x,y+h,x,y+h,x,y+h-5)
        if groove: c.line_to(x,y+h*.72); c.line_to(x+t,y+h*.80); c.line_to(x+t,y+h*.20); c.line_to(x,y+h*.28)
        c.line_to(x,y+5); c.curve_to(x,y,x,y,x+5,y); c.close_path()
    return a.paper(d,col)
def plank():
    a=Art(88,38); m=tab(0,0,76,38,11,0xE9A85B,a); a.dark(rr(0,18,90,1.6,0),.18,.5); a.paper(rr(18,6,38,5,2),0xF3BE78,sh=.08,rim=8,dy=1,blur=1); a.paper(rr(24,26,38,5,2),0xF3BE78,sh=.08,rim=8,dy=1,blur=1); return a
def pier(): a=Art(40,190); a.paper(rr(8,8,24,190,3),STONE3,shade=.3); bricks(a,[(12,40,14,10),(15,78,14,10),(12,116,14,10)]); a.paper(rr(0,0,40,14,5),STONE2); return a
def block(): 
    a=Art(142,62); m=tab(0,0,128,62,13,0x8FC6B0,a); a.paper(rr(16,9,98,12,6),0xA9D8C5,sh=.10,rim=10); a.dark(rr(0,50,142,12,0),.10,3); return a
def ledge():
    a=Art(190,214)
    for x in (24,160): a.paper(rr(x,34,6,134,3),0xE58FA3,sh=.2)
    a.paper(many(*[(lambda c,q=q:(c.new_sub_path(),c.arc(*q,0,7))) for q in ((34,34,20),(62,24,24),(95,20,20),(126,26,24),(156,34,20))],rr(16,32,158,22,11)),0xFFFFFF,shade=.10)
    a.paper(rr(0,164,190,34,10),0x8FC6B0); a.paper(rr(0,160,190,16,8),0xA9D8C5); a.paper(many(*[(lambda c,k=k:(c.new_sub_path(),c.arc(16+k*22.6,198,11,0,math.pi),c.close_path())) for k in range(8)]),0x7BB49D,sh=.2); return a
def boxb(): # 흰 종이 상자 — 색은 앱에서 입힌다
    a=Art(116,84); a.paper(rr(4,4,108,82,6),0xF4F2EE,shade=.16); a.dark(rr(0,4,116,10,0),.18,3); a.paper(rr(50,4,16,82,0),0xFFFFFF,sh=.16,shade=.05); return a
def boxl(): a=Art(128,30); a.paper(rr(0,4,128,24,7),0xFBFAF7,shade=.08); a.paper(rr(56,3,16,26,2),0xFFFFFF,sh=.16,shade=.03); return a
def lantern(lit):
    a=Art(40,120); a.paper(rr(17,30,6,92,2),WOOD2); a.paper(rr(4,8,32,42,10),0xFFDB6B if lit else 0xB9C2CC,shade=.05 if lit else .15); a.paper(rr(0,0,40,11,5),LAV2); a.paper(rr(5,46,30,8,4),LAV2); return a
def disc(): a=Art(168,168); a.paper(lambda c:c.arc(84,84,82,0,7),0xF7E3B8); a.paper(lambda c:c.arc(84,84,70,0,7),0xBFE4F7,shade=.05,sh=.22); a.paper(lambda c:(c.arc(84,84,69,.42,math.pi-.42),c.close_path()),0x9ACF66,sh=.12); return a
def glow():
    n=128; y,x=np.mgrid[0:n,0:n]; r=np.hypot(x-63.5,y-63.5)/64; al=np.clip(1-r,0,1)**2*255; return np.dstack([np.full((n,n),255),np.full((n,n),226),np.full((n,n),140),al]).astype(np.uint8)
def blob(c0): 
    def f(): a=Art(26,26,3); a.paper(lambda c:c.arc(13,13,12,0,7),c0,rim=10); return a
    return f
def bit(c0): 
    def f(): a=Art(16,12,2); a.paper(poly((1,2),(15,0),(14,11),(0,12)),c0,rim=14); return a
    return f
def bank(right):
    W_,H_=900,340; a=Art(W_,H_,2); fl=(lambda x:W_-x) if right else (lambda x:x)
    def top(o): # 물가 쪽(왼 둑이면 오른쪽 끝)이 둥글게 떨어진다
        def d(c):
            c.move_to(fl(-10),o); c.line_to(fl(W_-70),o); c.curve_to(fl(W_-20-o*.1),o,fl(W_-6-o*.2),o+14,fl(W_-10-o*.25),o+60); c.curve_to(fl(W_-20-o*.2),o+150,fl(W_-50),H_-60,fl(W_-40),H_+10); c.line_to(fl(-10),H_+10); c.close_path()
        return d
    a.paper(top(0),0x8CC63F,shade=.12); a.paper(top(26),0xD9A766,shade=.30,sh=.25); a.paper(top(92),0xC79254,shade=.35,sh=.22); a.paper(top(190),0xB67F45,shade=.4,sh=.22)
    def fr(c): # 풀 가장자리
        for i in range(26): x=20+i*33; c.move_to(fl(x),10); c.curve_to(fl(x+4),34,fl(x+10),44,fl(x+16),46+7*math.sin(i*2.3)); c.curve_to(fl(x+22),40,fl(x+28),30,fl(x+32),10); c.close_path()
    a.paper(fr,0x7DB636,sh=.18,rim=8); a.paper(rr(fl(W_-66) if right else -10,-2,W_-56,20,8),0x97CE4C,sh=.0,shade=.05); return a
def wave(col,seed):
    def f():
        W_=512; a=Art(W_/S,90/S,0); a.H,a.W=int(90),512; a.rgb=np.zeros((a.H,a.W,3),np.float32); a.a=np.zeros((a.H,a.W),np.float32); x=np.arange(512); y=16+8*np.sin(x/512*2*np.pi*2+seed)+3*np.sin(x/512*2*np.pi*5+seed*2)
        R=np.arange(a.H)[:,None]; m=np.clip(R-y[None]+.5,0,1).astype(np.float32); g=np.tile(hp,(1,2))[:a.H,:512]; g=np.hstack([g[:,:256],g[:,:256][:,::-1]])
        c=rgb(col)*(1-.10*np.clip((R-y[None])/74,0,1))[...,None]+g[...,None]*1.1+(np.clip(1-np.abs(R-y[None]-2)/2.4,0,1)*22)[...,None]; a.rgb=c; a.a=m; return a
    return f
ART=dict(wall=wall,gateL=lambda:gate(1),gateR=lambda:gate(0),tower=tower,roof=roof,windowOff=lambda:window(0),windowOn=lambda:window(1),flag=flag,pole=pole,plank=plank,pier=pier,block=block,ledge=ledge,boxBody=boxb,boxLid=boxl,lanternOff=lambda:lantern(0),lanternOn=lambda:lantern(1),disc=disc,puff=blob(0xF5EAD6),bitA=bit(0xFFD34E),bitB=bit(0x7AD3C8),bitC=bit(0xF08FA6),bankL=lambda:bank(0),bankR=lambda:bank(1))
def bleed(im): # 투명 가장자리 색을 안쪽 색으로 채워 검은 테가 없게
    a=im[...,3]; hole=((a<250)).astype(np.uint8); near=cv2.dilate((a>0).astype(np.uint8),np.ones((5,5))); x=im[...,:3].copy(); core=(a>=250).astype(np.float32); num=cv2.GaussianBlur(x.astype(np.float32)*core[...,None],(0,0),2.5); den=cv2.GaussianBlur(core,(0,0),2.5); f=num/np.maximum(den,1e-3)[...,None]; w=(hole&near)[...,None]*(den>.01)[...,None]; return np.dstack([np.where(w,np.clip(f,0,255),x).astype(np.uint8),a])
items=[]
for k,f in ART.items():
    a=f(); im=bleed(a.img()); items.append((k,im,a.w,a.h,a.pad))
items.append(('glow',glow(),75,75,0))
items.sort(key=lambda t:-t[1].shape[0]); AW=2048; x=y=rowh=0; pos={}
big=[t for t in items if t[0].startswith('bank')]; rest=[t for t in items if not t[0].startswith('bank')]
place=[]
for k,im,w,h,pad in big+rest:
    H_,W_=im.shape[:2]
    if x+W_>AW: x=0; y+=rowh+4; rowh=0
    place.append((k,im,x,y)); pos[k]=dict(x=x,y=y,w=W_,h=H_,pad=pad); x+=W_+4; rowh=max(rowh,H_)
AH=y+rowh; at=np.zeros((AH,AW,4),np.uint8)
for k,im,x,y in place: at[y:y+im.shape[0],x:x+im.shape[1]]=im
wr=lambda n,im,q:cv2.imwrite(f'{OUT}/{n}.webp',cv2.cvtColor(im,cv2.COLOR_RGBA2BGRA if im.shape[2]==4 else cv2.COLOR_RGB2BGR),[cv2.IMWRITE_WEBP_QUALITY,q])
wr('castle-atlas',at,88)
for i,c in enumerate((0x6CC4E4,0x4FB1DB,0x3B9DCF)): wr(f'wave-{i+1}',wave(c,i*1.9)().img(),88)
# 바탕: 하늘 겹 + 먼 언덕
W_,H_=1500,900; b=np.zeros((H_,W_,3),np.float32); g=np.linspace(0,1,H_)[:,None,None]; b[:]=rgb(0x9AD4F5)*(1-g)+rgb(0xFDF0D2)*g; b+=grain(H_,W_,5)[...,None]
X=np.arange(W_)[None,:]; R=np.arange(H_)[:,None]
for y0,am,l,p,c in ((250,22,210,.4,0xBFE4F7),(380,26,260,2.1,0xD6EDF6),(560,30,190,.9,0xA9D3A2),(620,24,240,3.0,0x93C688)):
    Y=y0+am*np.sin(X/l+p)+am*.4*np.sin(X/l*2.3+p); m=np.clip(R-Y+.5,0,1); s=np.clip(1-(Y-R)/14,0,1)*(R<Y)*.10; b*=(1-s)[...,None]; b=b*(1-m[...,None])+(rgb(c)*(1-.12*np.clip((R-Y)/260,0,1))[...,None]+grain(H_,W_,int(y0))[...,None]+(np.clip(1-np.abs(R-Y-2)/2.4,0,1)*12)[...,None])*m[...,None]
wr('castle-bg',np.clip(b,0,255).astype(np.uint8),86)
json.dump(dict(scale=S,width=AW,height=AH,frames=pos),open(f'{OUT}/castle-atlas.json','w'),indent=0)
print(AW,AH,{f:os.path.getsize(f'{OUT}/{f}') for f in os.listdir(OUT)})
