# art-src/game/thing/make_things.py
# 섬 2 낱말의 배우 그림 — 앱이 이미 쓰는 낱말 그림 시트(/kids/media/letter-island/words-*.webp)에서 한 칸씩 오려, 흰 종이 테두리와 그림자를 둘러 종이 딱지로 만든다.
# 새로 그리거나 받은 그림이 아니다. 아이가 카드에서 본 그 그림이다. 문은 종이 모양을 코드로 그린다(앱의 door 그림과 같은 초록 아치문).
# 돌리기: STORY_DIR=… python make_things.py <out dir> [apps/web/public 자리]   things-src.json = 낱말 → 시트 · 칸
import os,sys
# 새 낱말 시트만 만들 때는 Pillow로 충분하다. 기존 몸통·활·문은 아래 원래 방법을 유지한다.
from pathlib import Path
CARD_GROUPS = {'meal': 'juice jam soup salad glass bottle'}
if '--cards' in sys.argv:
    from card_sheet import make_sheet
    name = sys.argv[sys.argv.index('--cards') + 1]
    make_sheet(name, CARD_GROUPS[name], Path(sys.argv[1]), Path(__file__).resolve().parents[3] / 'apps/web/public')
    sys.exit(0)
_h=os.path.dirname(os.path.abspath(__file__)); _m=next(p for p in (_h+'/../machine/make_machine.py',_h+'/make_machine.py') if os.path.exists(p))
_src=open(_m,encoding='utf8').read(); exec(_src.split('\nART=dict(')[0])
PUB=sys.argv[2] if len(sys.argv)>2 else _h+'/../../../apps/web/public'; SRC=json.load(open(_h+'/things-src.json'))
FLOOR=dict(taxi=.74,train=.74,apple=.86,pizza=.74,potato=.76,elephant=.74,piano=.8) # 바닥 타원 그림자를 뺄 칸(그 높이 아래의 옅은 회청색)
def sticker(w,cut=None):
    p=SRC[w]; im=cv2.imread(PUB+p['src'],-1); H,W=im.shape[0]//p['rows'],im.shape[1]//p['columns']; t=im[p['y']*H:(p['y']+1)*H,p['x']*W:(p['x']+1)*W].copy()
    if w in FLOOR:
        rgb=t[...,:3].astype(int); pale=((rgb.max(2)-rgb.min(2)<30)&(rgb.min(2)>196)&(t[...,3]>0)); pale[:int(H*FLOOR[w])]=False
        n,lab,st,_=cv2.connectedComponentsWithStats(pale.astype(np.uint8),connectivity=4)
        for i in range(1,n):
            if st[i,4]>90: t[lab==i]=0
        m=(t[...,3]>40).astype(np.uint8); n,lab,st,_=cv2.connectedComponentsWithStats(m,connectivity=8) # 남은 부스러기
        for i in range(1,n):
            if st[i,4]<60: t[lab==i]=0
    if cut: t=cut(t)
    pad=16; t=cv2.copyMakeBorder(t,pad,pad,pad,pad,cv2.BORDER_CONSTANT); K=2; a=t[...,3:].astype(np.float32)/255; pm=np.dstack([t[...,:3]*a,a*255]).astype(np.float32); pm=cv2.resize(pm,None,fx=K,fy=K,interpolation=cv2.INTER_CUBIC).clip(0,255)
    al=pm[...,3]/255; al=np.clip((al-.25)/.5,0,1); col=pm[...,:3]/np.maximum(pm[...,3:]/255,1e-3); col=col.clip(0,255)
    solid=(al>.5).astype(np.uint8); cs,_=cv2.findContours(cv2.morphologyEx(solid,cv2.MORPH_CLOSE,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(61,61) if w in ('van','sock') else (15,15))),cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE); full=np.zeros_like(solid); cv2.drawContours(full,cs,-1,1,-1) # 안쪽 구멍은 흰 종이로 메운다
    edge=cv2.dilate(full,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(17,17))).astype(np.float32); edge=np.clip((cv2.GaussianBlur(edge,(0,0),1.6)-.3)/.4,0,1)
    rng=np.random.default_rng(len(w)*7+ord(w[0])); g=cv2.GaussianBlur(rng.normal(0,1,al.shape).astype(np.float32),(0,0),1.1); g=g/g.std()*3.2
    paper=np.full(col.shape,(246,252,255),np.float32); rgb=col*al[...,None]+paper*(1-al[...,None])+g[...,None]
    lift=cv2.GaussianBlur(al,(0,0),3); rgb*=(1-.10*np.clip(lift-al,0,1)[...,None]) # 테두리 위에 얇은 그늘
    sh=cv2.GaussianBlur(np.roll(edge,5,0),(0,0),4)*.3; A=edge+sh*(1-edge); out=(rgb.clip(0,255)*edge[...,None]+np.array((60,46,50),np.float32)*(sh*(1-edge))[...,None])/np.maximum(A,1e-3)[...,None]
    o=np.dstack([out[...,::-1],A*255]).clip(0,255).astype(np.uint8); ys,xs=np.where(o[...,3]>6); o=o[ys.min():ys.max()+1,xs.min():xs.max()+1]; return o
def side(right): # 바이올린 그림에서 몸통 / 활 하나만
    def f(t):
        n,lab,st,_=cv2.connectedComponentsWithStats((t[...,3]>60).astype(np.uint8),connectivity=8); big=1+int(np.argmax(st[1:,4])); bow=[i for i in range(1,n) if i!=big and st[i,4]>200]; t=t.copy(); t[(~np.isin(lab,bow)) if right else np.isin(lab,bow)]=0; return t
    return f
def shell(t): # 헬멧에서 끈을 뺀 껍데기(머리에 썼을 때 얼굴을 가리지 않게)
    m=(t[...,0]>190)&(t[...,1]>120)&(t[...,2]<170)&(t[...,3]>60); H=len(m); m=cv2.morphologyEx(m.astype(np.uint8),cv2.MORPH_OPEN,np.ones((9,9),np.uint8))>0; low=np.where(m.any(0),H-1-m[::-1].argmax(0),0).astype(np.uint8); xs=np.where(low>0)[0]; low=np.pad(cv2.GaussianBlur(cv2.medianBlur(low[None,xs[0]:xs[-1]+1],31),(9,1),0)[0].astype(int),(xs[0],len(low)-1-xs[-1]),constant_values=-1); t=t.copy(); t[np.arange(H)[:,None]>low[None]]=0; return t
ell=lambda x,y,w,h:(lambda c:(c.save(),c.translate(x,y),c.scale(w,h),c.new_sub_path(),c.arc(0,0,1,0,2*pi),c.restore()))
arch=lambda x,y,w,h:(lambda c:(c.move_to(x,y+h),c.line_to(x,y+w/2),c.arc(x+w/2,y+w/2,w/2,pi,2*pi),c.line_to(x+w,y+h),c.close_path()))
def doorframe(): a=Art(300,400); hole=a.mask(arch(38,38,224,364)); a.paper(arch(0,0,300,400),0xD9923F,shade=.12,clip=1-hole); a.paper(arch(14,14,272,390),0xE8AA5C,sh=.14,shade=.08,clip=1-hole); return a
def doorpanel():
    a=Art(224,362); d=arch(0,0,224,362); a.paper(d,0x2E8B45,shade=.14); [a.dark(rr(x,8,3,356,1),.34,.8) for x in (56,112,168)]; a.paper(circ(192,206,18),0xF5B21C,sh=.34); a.paper(circ(187,200,6),0xFFE08A,sh=0,rim=2); return a
def doorin(): # 문 너머: 환한 하늘과 언덕
    a=Art(224,362); m=a.mask(arch(0,0,224,362)); a.paper(arch(0,0,224,362),0xBFE6FA,shade=.05); a.paper(ell(112,96,40,40),0xFFE27A,sh=.1,clip=m); a.paper(ell(40,372,150,120),0x9ED36A,sh=.16,clip=m); a.paper(ell(190,392,150,120),0x7DBE4E,sh=.18,clip=m); return a
src=open(_c,encoding='utf8').read(); exec(src[src.index('def bleed(im)'):src.index('\nitems=[]')])
def sheet(name,items,AW):
    items.sort(key=lambda t:-t[1].shape[0]); x=y=rowh=0; pos={}; place=[]
    for k,im,pad in items:
        H_,W_=im.shape[:2]
        if x+W_>AW: x=0; y+=rowh+4; rowh=0
        place.append((im,x,y)); pos[k]=dict(x=x,y=y,w=W_,h=H_,pad=pad); x+=W_+4; rowh=max(rowh,H_)
    AH=y+rowh; at=np.zeros((AH,AW,4),np.uint8)
    for im,x,y in place: at[y:y+im.shape[0],x:x+im.shape[1]]=im
    cv2.imwrite(f'{OUT}/{name}-atlas.webp',cv2.cvtColor(at,cv2.COLOR_RGBA2BGRA),[cv2.IMWRITE_WEBP_QUALITY,86]); json.dump(dict(scale=S,width=AW,height=AH,frames=pos),open(f'{OUT}/{name}-atlas.json','w'),indent=0); print(name,AW,AH,os.path.getsize(f'{OUT}/{name}-atlas.webp'))
GROUPS=dict(ride='bus taxi van truck train bike boat',snack='banana carrot apple pizza cookie candy meat hamburger grape potato doughnut',beast='elephant bee duck lion fox pig puppy tiger rabbit monkey bat',tune='drum bell radio piano guitar',wear='jacket dress cap coat belt helmet medal sock')
MORE=dict(tune=[('violin','violin',side(0)),('bow','violin',side(1))],wear=[('helmetOn','helmet',shell)]) # 이름, 그림 칸, 오리기
for g,ws in GROUPS.items(): sheet(g,[(w,bleed(sticker(w)),0) for w in ws.split()]+[(k,bleed(sticker(w,f)),0) for k,w,f in MORE.get(g,[])],1640)
sheet('door',[(k,bleed(a.img()),a.pad) for k,a in ((n,f()) for n,f in dict(doorFrame=doorframe,doorPanel=doorpanel,doorIn=doorin).items())],1500)
