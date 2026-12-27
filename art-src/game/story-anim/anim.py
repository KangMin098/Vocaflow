import cv2,numpy as np,sys,subprocess,os
import os
S=os.environ['STORY_DIR'].rstrip('/')+'/'  # art-src/game/story/unit-fit-move-together
W,H,F=1152,768,30; K=.75
P={n:cv2.imread(S+f'p{n}.png') for n in range(1,7)}
yy,xx=np.mgrid[0:H,0:W].astype(np.float32)
def small(im): return cv2.resize(im,None,fx=K,fy=K,interpolation=cv2.INTER_AREA)
def ease(t): t=min(1,max(0,t)); return t*t*(3-2*t)
def seg(t,a,b): return min(1,max(0,(t-a)/(b-a)))
sin,cos,pi=np.sin,np.cos,np.pi
# ---- 배경: 쪽 그림에서 떠낸 결 + 겹친 종이 언덕
def tile(patch,h,w):
    p=patch.astype(np.float32); hp=(p-cv2.GaussianBlur(p,(0,0),14)).mean(2)
    hp=np.vstack([hp,hp[::-1]]); hp=np.hstack([hp,hp[:,::-1]])
    return np.tile(hp,(h//hp.shape[0]+1,w//hp.shape[1]+1))[:h,:w]
SK=small(P[2][90:380,20:340]); GR=small(P[3][720:1000,20:190])
def layer(bg,yf,top,bot,tex,sh=.22,depth=260):
    h,w=bg.shape[:2]; X=np.arange(w,dtype=np.float32); Y=yf(X)[None,:]; R=np.arange(h,dtype=np.float32)[:,None]
    m=np.clip(R-Y+.5,0,1); s=np.clip(1-(Y-R)/16,0,1)*(R<Y)*sh
    bg*= (1-s)[...,None]
    g=np.clip((R-Y)/depth,0,1)[...,None]; col=np.array(top,np.float32)*(1-g)+np.array(bot,np.float32)*g
    rim=np.clip(1-np.abs(R-Y-2)/2.5,0,1)[...,None]*16
    col=col+rim+tex[...,None]
    return bg*(1-m[...,None])+col*m[...,None]
def sky(h,w,waves=()):
    g=np.linspace(0,1,h,dtype=np.float32)[:,None,None]
    bg=np.array([236,172,70],np.float32)*(1-g)+np.array([244,205,128],np.float32)*g
    bg=np.repeat(bg,w,1)+tile(SK,h,w)[...,None]*1.0
    for y,a,l,p,c in waves: bg=layer(bg,lambda X:y+a*sin(X/l+p)+a*.4*sin(X/l*2.1+p),c,c,tile(SK,h,w),.10)
    return bg
G1,G2,G3=((70,196,150),(52,168,120)),((56,186,140),(40,150,100)),((48,190,150),(30,150,108))
def u8(a): return np.clip(a,0,255).astype(np.uint8)
def per(X,w,a,k,p): return a*sin(X*2*pi*k/w+p)
B={}
def bg1():
    h=1500; b=sky(h,W,[(240,22,230,0,(232,166,52)),(520,26,260,2,(236,176,66)),(800,24,240,4,(240,186,84)),(1050,20,220,1,(243,196,104))])
    b=layer(b,lambda X:1290+34*sin(X/210+1),*G1,tile(GR,h,W)); b=layer(b,lambda X:1340+26*sin(X/170+3.4),*G2,tile(GR,h,W)); return u8(b)
def hills(w,h,ys): # 이어 붙는 띠
    b=sky(h,w); b=layer(b,lambda X:ys[0]+per(X,w,26,2,0)+per(X,w,12,5,1),*G1,tile(GR,h,w)); return b
def bg4():
    b=sky(H,W); b=layer(b,lambda X:420+22*sin(X/190+.4),*G1,tile(GR,H,W)); b=layer(b,lambda X:480+18*sin(X/260+2.4),*G2,tile(GR,H,W)); return u8(b)
def bg3():
    b=sky(1100,1600,[(170,20,190,0,(232,166,52)),(420,22,220,2,(236,176,66)),(700,20,200,4,(240,186,84))])
    b=layer(b,lambda X:150+.60*X,*G3,tile(GR,1100,1600)); return u8(b)
def band(y,a,cols,w,sh): # 투명 띠(앞 언덕)
    t=tile(GR,H,w); base=np.zeros((H,w,3),np.float32); X=np.arange(w,dtype=np.float32); Y=y+per(X,w,a,3,.7)
    R=np.arange(H,dtype=np.float32)[:,None]; m=np.clip(R-Y[None]+.5,0,1); s=np.clip(1-(Y[None]-R)/16,0,1)*(R<Y[None])*sh
    g=np.clip((R-Y[None])/260,0,1)[...,None]; rim=np.clip(1-np.abs(R-Y[None]-2)/2.5,0,1)[...,None]*16
    c=(np.array(cols[0],np.float32)*(1-g)+np.array(cols[1],np.float32)*g+rim+t[...,None])*m[...,None]
    return u8(c),np.maximum(m,s).astype(np.float32)
def roll(a,s): s=int(round(s))%a.shape[1]; return np.concatenate([a[:,s:s+W],a[:,:max(0,s+W-a.shape[1])]],1)
# ---- 인형
class Pup:
    def __init__(s,n,bones,eyes=(),mouth=None,png=None):
        c=cv2.imread(png or f'c{n}.png',-1); s.im=small(c); s.im[...,3]=np.where(s.im[...,3]<6,0,s.im[...,3])
        # 색을 바깥으로 번지게(미리곱함)
        s.a=s.im[...,3].astype(np.float32)/255; s.rgb=s.im[...,:3]; s.eyes=eyes
        s.pm=cv2.merge([u8(s.rgb*s.a[...,None])[...,i] for i in range(3)]+[s.im[...,3]])
        lab=np.zeros((H,W),np.uint8); s.b=[]
        for i,(nm,pv,poly) in enumerate(bones):
            m=np.zeros((H,W),np.uint8); cv2.fillPoly(m,[(np.array(poly)*K).astype(np.int32)],1); m[lab>0]=0; lab[m>0]=i+1
        for i,(nm,pv,poly) in enumerate(bones):
            w=cv2.GaussianBlur((lab==i+1).astype(np.float32),(0,0),9 if nm!='head' else 14); s.b.append((nm,np.array(pv)*K,w))
    def draw(s,frame,ang={},dx=0,dy=0,rot=0,sx=1,sy=1,piv=(768,900),blink=0,lift={}):
        mx,my=xx.copy(),yy.copy()
        for nm,pv,w in s.b:
            a=ang.get(nm,0); l=lift.get(nm,(0,0))
            if a==0 and l==(0,0): continue
            a=np.radians(a); X=xx-pv[0]; Y=yy-pv[1]; c,q=cos(-a),sin(-a)
            mx+=w*(c*X-q*Y-X-l[0]); my+=w*(q*X+c*Y-Y-l[1])
        if blink>0:
            for ex,ey,r in s.eyes:
                ex,ey,r=ex*K,ey*K,r*K; d=np.hypot((xx-ex),(yy-ey)); w=np.clip((2.1*r-d)/(1.0*r),0,1); w=w*w*(3-2*w)
                my+=w*np.clip((yy-ey)*4.5,-1.15*r,1.15*r)*blink
        A=cv2.getRotationMatrix2D((piv[0]*K,piv[1]*K),-rot,1); T=np.array([[sx,0,piv[0]*K*(1-sx)],[0,sy,piv[1]*K*(1-sy)],[0,0,1]])
        M=np.vstack([A,[0,0,1]])@T; M[0,2]+=dx; M[1,2]+=dy
        lay=cv2.remap(s.pm,mx,my,cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT)
        lay=cv2.warpAffine(lay,M[:2],(W,H),flags=cv2.INTER_LINEAR)
        over(frame,lay[...,:3],lay[...,3].astype(np.float32)/255)
def over(f,pm,a):
    x,y,w,h=cv2.boundingRect((a>0).astype(np.uint8))
    if w==0: return
    s=np.s_[y:y+h,x:x+w]; ia=cv2.merge([1-a[s]]*3)
    f[s]=cv2.add(cv2.multiply(f[s],ia,dtype=cv2.CV_8U),pm[s])
def shadow(f,cx,cy,rx,ry,st,ang=0):
    if st<=0: return
    m=np.zeros((H//4,W//4),np.float32); cv2.ellipse(m,(int(cx/4),int(cy/4)),(max(1,int(rx/4)),max(1,int(ry/4))),ang,0,360,1,-1)
    m=cv2.resize(cv2.GaussianBlur(m,(0,0),3.2),(W,H)); f[:]=cv2.multiply(f,cv2.merge([1-m*st]*3),dtype=cv2.CV_8U)
def strokes(f,pts,al):
    if al<=0: return
    o=f.copy()
    for a,b,w in pts: cv2.line(o,tuple(map(int,a)),tuple(map(int,b)),(214,238,250),w,cv2.LINE_AA)
    cv2.addWeighted(o,al,f,1-al,0,f)
gill=lambda t:3*sin(t*7)
def blinkat(t,ts): return max([max(0,1-abs(t-q)/.09) for q in ts]+[0])
def mk1():
    p=Pup(1,[('aL',(690,430),[(500,330),(620,340),(720,410),(690,490),(560,440)]),('aR',(865,420),[(850,390),(940,310),(1030,320),(1010,400),(880,480)]),
      ('lL',(655,590),[(480,540),(650,540),(650,680),(490,700)]),('lR',(800,690),[(760,690),(930,660),(950,830),(780,830)]),
      ('tail',(890,620),[(885,500),(930,390),(1120,400),(1110,680),(885,690)]),('head',(775,410),[(370,0),(1110,0),(1110,410),(860,390),(700,405),(370,440)])],
      eyes=[(697,279,18),(857,226,16)])
    b=bg1()
    def f(t):
        hop=[(.55,1.0,150),(1.65,1.1,260),(2.95,2.6,560)]; y=0;sq=0;air=0
        for s0,d,h in hop:
            u=(t-s0)/d
            if 0<=u<=1 and h<500: y=h*4*u*(1-u);air=1
            elif h>500 and u>0: y=h*(1-(1-min(1,u/.62))**2);air=1
            if -.16<=u*d<0: sq=max(sq,1-abs(u*d+.08)/.08)
        cam=ease(y/560)*0+max(0,y-55)*1.0
        top=int(np.clip(b.shape[0]-H-cam,0,b.shape[0]-H)); fr=b[top:top+H].copy()
        base=95; hy=y-(b.shape[0]-H-top)
        g=700-0+(b.shape[0]-H-top); 
        if g<H+40: shadow(fr,600,g,120*(1-min(.6,y/500)),14,.35*(1-min(.75,y/420)))
        w=sin(t*9)
        p.draw(fr,{'aL':9*w*air,'aR':-9*w*air,'lL':12*sin(t*8)*air,'lR':-10*sin(t*8)*air,'tail':8*sin(t*6),'head':2.5*sin(t*4)},dy=base-hy,sy=1-.13*sq,sx=1+.08*sq,piv=(800,800),blink=blinkat(t,[.3,2.8]))
        return fr
    return f,5.4
def mk2():
    p=Pup(2,[('lF',(850,775),[(800,765),(960,740),(1110,770),(1080,960),(880,960),(830,860)]),('lB',(585,775),[(330,745),(470,735),(570,730),(610,850),(350,900)]),
      ('aF',(885,590),[(900,585),(970,575),(1070,520),(1150,520),(1140,670),(900,670)]),('tail',(560,670),[(180,395),(400,395),(440,520),(560,560),(600,640),(560,725),(480,732),(400,722),(200,690)]),
      ('head',(880,540),[(380,0),(1300,0),(1300,520),(1000,500),(880,545),(640,500),(380,520)])],eyes=[(866,396,24),(1062,360,18)])
    w=2400; far=u8(hills(w,H,[470])); nc,na=band(585,16,G2,w,.2)
    def f(t):
        v=430; off=v*t; fr=roll(far,off*.35).copy(); c,a=roll(nc,off),roll(na,off)
        over(fr,c,a)
        ph=t*2*pi*1.9; up=abs(sin(ph)); s=sin(ph)
        x=-900*(1-ease(t/.9))+1150*ease(seg(t,4.7,5.6))
        shadow(fr,555+x,722,150-40*up,13,.38-.16*up)
        al=.85*ease(seg(t,.8,1.1))
        strokes(fr,[((20+x,410+18*sin(ph*1.1)),(150+x,425+18*sin(ph*1.1)),8),((60+x,480),(195+x,492),8),((10+x,545-12*s),(120+x,552-12*s),7)],al)
        p.draw(fr,{'lF':24*s+4,'lB':-17*s-2,'aF':-9*s,'tail':-6*s,'head':1.4*sin(ph*2)},dx=x,dy=30-34*up,rot=2*s,piv=(860,800),blink=blinkat(t,[2.2,4.1]))
        return fr
    return f,5.6
def mk3():
    p=Pup(3,[('aL',(645,665),[(420,470),(560,470),(660,600),(650,690),(430,630)]),('aR',(835,610),[(820,560),(890,420),(1020,430),(1010,560),(860,650)]),
      ('tail',(600,800),[(250,530),(450,530),(560,680),(610,800),(560,860),(260,700)]),('head',(740,570),[(220,0),(1080,0),(1080,440),(880,430),(800,565),(620,570),(540,480),(220,570)])],
      eyes=[(622,424,24),(827,350,21)])
    b=bg3()
    def f(t):
        # 세 번 미끄러진다: 멈칫–쭉
        s=0
        for a in (.35,1.5,2.65): s+=ease((t-a)/.95)/3
        u=s; ox=int(400*u); oy=int(np.clip(240*u+20,0,1100-H)); fr=b[oy:oy+H,ox:ox+W].copy()
        X=-330+560*u+400*u; # 세계 가로
        sx_=X-ox; wy=.60*(X)   # 비탈을 따라
        dy=wy-oy+45
        sp=sum(max(0,1-abs((t-a-.47)/.47)) for a in (.35,1.5,2.65)); sp=min(1,sp)
        shadow(fr,540+sx_,690+dy,190,16,.30,31)
        strokes(fr,[((40+sx_-60*sp,130+dy-36*sp),(105+sx_,170+dy),8),((20+sx_-60*sp,205+dy-36*sp),(95+sx_,250+dy),8),((40+sx_-60*sp,290+dy-36*sp),(110+sx_,332+dy),8)],sp*.9)
        p.draw(fr,{'aL':-10*sin(t*8)*sp-4,'aR':10*sin(t*8)*sp,'tail':7*sin(t*7),'head':-3*sp+2*sin(t*3)},dx=sx_,dy=dy+3*sin(t*22)*sp,blink=blinkat(t,[1.4,3.8]))
        return fr
    return f,4.6
def mk4():
    p=Pup(4,[('tail',(965,840),[(960,560),(1190,560),(1190,890),(985,850),(955,800)]),('head',(755,590),[(300,0),(1230,0),(1230,560),(960,575),(560,575),(300,560)]),
      ('fL',(660,900),[(480,830),(690,830),(690,1010),(480,1010)]),('fR',(860,900),[(830,830),(1010,850),(1010,1010),(830,1010)])],eyes=[(664,437,24),(900,416,24)])
    b=bg4()
    def f(t):
        fr=b.copy(); T=.62
        if t<T: y=-900*(1-(t/T)**1.7) if t>.02 else -900; q=0;st=1.04
        else:
            u=t-T; q=np.exp(-u*4.2)*cos(u*15); y=0; st=1-.15*q
        near=max(0,1+y/900)
        shadow(fr,570,738,240*(.5+.5*near),20,.36*near)
        rot=0
        idle=ease(seg(t,1.9,2.4))
        p.draw(fr,{'tail':9*sin(t*4.5),'head':3.5*sin(t*2.3)*idle,'fL':-5*sin(t*4.6)*idle-14*(t<T),'fR':5*sin(t*4.6)*idle+14*(t<T)},dy=y-8,sy=st,sx=1+(1-st)*.55,piv=(755,985),blink=blinkat(t,[1.5,3.0]))
        return fr
    return f,4.4
def rowfill(im,mask,x0f,x1,noise):
    out=im.astype(np.float32); h,w=im.shape[:2]; n=tile(noise,h,w)
    for y in range(h):
        xs=np.where(mask[y])[0]
        if len(xs)==0: continue
        a,b=x0f(y),x1; L=out[y,a-14:a].mean(0); R=out[y,b:b+14].mean(0); k=np.linspace(0,1,b-a)[:,None]
        fill=L*(1-k)+R*k+n[y,a:b,None]; m=mask[y,a:b]; out[y,a:b][m]=fill[m]
    return u8(out)
def mk5():
    im=P[5]; h2,w2=im.shape[:2]; hs=cv2.cvtColor(im,cv2.COLOR_BGR2HSV)
    fr0=small(im); skin=im[430:530,690:850]; tex=tile(skin,h2,w2)
    Y,X=np.mgrid[0:h2,0:w2]; base=np.array(im[470:500,700:850].reshape(-1,3).mean(0),np.float32)
    g=np.clip((Y-540)/170,0,1)[...,None]; pink=u8(base*(1-g*np.array([.22,.15,.03],np.float32))+tex[...,None])
    dark=cv2.dilate(((hs[...,2]<110)&(Y<590)).astype(np.uint8),np.ones((5,5)))
    bites=[[(778,585,46),(735,592,34),(822,592,34)],[(868,606,40),(900,640,34),(836,628,30)],[(690,606,40),(658,640,34),(724,628,30),(756,636,34),(780,650,44)]]
    # 빵이 있는 곳만 베인다
    bread=(((hs[...,0]>8)&(hs[...,0]<30)&(hs[...,1]>150)&(hs[...,2]>120))&(X>585)&(X<940)&(Y>550)&(Y<900)).astype(np.uint8)
    bread=cv2.morphologyEx(bread,cv2.MORPH_CLOSE,np.ones((25,25)))
    st=[im.copy()]; cum=np.zeros((h2,w2),np.uint8)
    for bt in bites:
        for (x,y,r) in bt: cv2.circle(cum,(x,y),r,1,-1,cv2.LINE_8)
        up=np.flipud(np.maximum.accumulate(np.flipud(cum),0)); m=(up&cv2.dilate(bread,np.ones((9,9)))&(1-dark)).astype(np.float32); ms=cv2.GaussianBlur(m,(0,0),1.0)
        rim=np.clip(cv2.GaussianBlur(m,(0,0),7)*(1-m)*1.1,0,1)*bread
        o=im.astype(np.float32); cut=np.clip(cv2.GaussianBlur(m,(0,0),5)*(1-m)*2.2,0,1)[...,None]*bread[...,None]; o=o*(1-cut)+np.array([150,222,250],np.float32)*cut
        edge=np.clip(cv2.GaussianBlur(1-m,(0,0),7),0,1)*m
        pk=pink*(1-edge[...,None]*np.array([.05,.07,.03],np.float32)); o=o*(1-ms[...,None])+pk*ms[...,None]; st.append(u8(o))
    cv2.imwrite('st3.png',st[3][520:760,560:960]); st=[small(s) for s in st]
    def wt(cx,cy,rx,ry): d=np.sqrt(((xx-cx*K)/(rx*K))**2+((yy-cy*K)/(ry*K))**2); w=np.clip((1.45-d)/.45,0,1); return w*w*(3-2*w)
    wh=wt(750,330,500,330); wb=wt(778,700,250,190)
    times=[1.3,2.7,4.1]; rng=np.random.default_rng(3); cr=[(q,rng.uniform(-150,150),rng.uniform(-260,-90),rng.uniform(5,10),rng.uniform(-40,40)) for q in times for _ in range(9)]
    def f(t):
        k=sum(t>=q for q in times); im_=st[k]
        near=max([1-abs(t-q)/.28 for q in times]+[0]); near=ease(near)
        chew=0
        for q in times:
            if q+.2<t<q+1.0: chew=.5+.5*sin((t-q)*22)
        mx,my=xx.copy(),yy.copy()
        my+=wb*(10*near); my-=wh*(9*near)+wh*2.5*sin(t*2.2)+wh*2.5*chew
        mx-=wh*4*sin(t*1.7)
        d=np.hypot((xx-778*K)/62,(yy-556*K)/26); w=np.clip(1.6-d,0,1); my+=w*(yy-552*K)*.55*chew
        bl=blinkat(t,[.7,3.5,5.3])
        if bl:
            for ex,ey in ((633,508),(920,480)):
                r=28*K; dd=np.hypot(xx-ex*K,yy-ey*K); w=np.clip((2.1*r-dd)/r,0,1); my+=w*w*(3-2*w)*np.clip((yy-ey*K)*4.5,-1.15*r,1.15*r)*bl
        fr=cv2.remap(im_,mx,my,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
        for q,vx,vy,r,ox in cr:
            u=t-q
            if 0<u<.95: cv2.circle(fr,(int(583+ox+vx*u),int(440+vy*u+620*u*u)),int(r*.6),(70,170,225),-1,cv2.LINE_AA)
        return fr
    return f,6.0
def mk6():
    im=P[6].copy(); h2,w2=im.shape[:2]; hs=cv2.cvtColor(im,cv2.COLOR_BGR2HSV)
    # 엄마 오려내기
    m=np.full((h2,w2),cv2.GC_BGD,np.uint8); r=np.zeros((h2,w2),np.uint8); cv2.fillPoly(r,[np.array([(870,40),(1525,40),(1525,870),(1034,870),(1034,560),(870,480)])],1)
    H_,S_,V_=cv2.split(hs); pk=((H_>165)|(H_<4))&(S_>70); pur=(H_>125)&(H_<160)&(S_>40); wh=(V_>225)&(S_<45); dk=V_<100
    m[r>0]=cv2.GC_PR_BGD; m[(r>0)&(pk|pur|dk|wh)]=cv2.GC_PR_FGD; m[(r>0)&(cv2.erode((pk|pur).astype(np.uint8),np.ones((7,7)))>0)]=cv2.GC_FGD
    cv2.grabCut(im,m,None,np.zeros((1,65)),np.zeros((1,65)),5,cv2.GC_INIT_WITH_MASK); a=((m==1)|(m==3)).astype(np.uint8)
    n_,l,s_,_=cv2.connectedComponentsWithStats(a); a=(l==1+np.argmax(s_[1:,4])).astype(np.uint8); cn,_=cv2.findContours(a,cv2.RETR_CCOMP,cv2.CHAIN_APPROX_NONE)
    cv2.drawContours(a,cv2.findContours(a,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE)[0],-1,1,-1)
    q=np.zeros_like(a); cv2.circle(q,(1300,174),52,1,-1); a[(q>0)&((V_>205)&(S_<34)|((H_>18)&(H_<32)&(S_>150)))]=1; cv2.circle(a,(1300,174),22,1,-1)
    a=cv2.morphologyEx(a,cv2.MORPH_CLOSE,np.ones((9,9)))
    core=cv2.erode(a,np.ones((4,4))); fill=cv2.inpaint(im,(cv2.dilate(a,np.ones((13,13)))&(1-cv2.erode(core,np.ones((3,3)))))*255,3,cv2.INPAINT_TELEA)
    cv2.imwrite('mom.png',np.dstack([fill,u8(cv2.GaussianBlur(core.astype(np.float32),(0,0),1.1)*255)]))
    hole=(cv2.dilate(a,np.ones((25,25)))>0).astype(np.float32); hole[:,:870]=0; hole[560:,:1036]=0
    fl=np.zeros((h2,w2),np.float32); fl[715:890,1036:1536]=1; fl=cv2.GaussianBlur(fl,(0,0),9); fl[:,:1036]=0
    hole=np.maximum(cv2.GaussianBlur(hole,(0,0),2),fl); hole[:,:868]=0; hole[545:,:1035]=0
    rr=np.zeros((h2,w2),np.uint8); rr[535:700,995:1045]=((pk|pur)&(V_>90))[535:700,995:1045]; hole=np.maximum(hole,cv2.GaussianBlur(cv2.dilate(rr,np.ones((7,7))).astype(np.float32),(0,0),1.2))
    n=tile(P[5][600:900,20:180],h2,w2); src=im[:,1506:1530].astype(np.float32).mean(1); src=cv2.GaussianBlur(src[:,None],(1,3),0).reshape(h2,1,3)
    lef=cv2.GaussianBlur(im[:,846:860].astype(np.float32).mean(1)[:,None],(1,5),0).reshape(h2,1,3); k=np.clip((np.arange(w2)-860)/650,0,1)[None,:,None]; top=(np.arange(h2)<400)[:,None,None]
    fillr=np.where(top,lef*(1-k)+src*k,src)+n[...,None]
    q=np.clip((np.arange(h2)-400)/60,0,1)[:,None,None]
    room=u8(im*(1-hole[...,None])+fillr*hole[...,None])
    cv2.imwrite('room.png',room[400:,900:1536])
    # 뜬 눈
    op=room.copy()
    msk=np.zeros((h2,w2),np.uint8)
    for (cx,cy) in ((429,361),(541,317)):
        e=np.zeros_like(msk); cv2.ellipse(e,(cx,cy),(30,24),0,0,360,1,-1); msk|=(e>0)&(V_<165)
    op=cv2.inpaint(op,cv2.dilate(msk.astype(np.uint8),np.ones((7,7)))*255,5,cv2.INPAINT_TELEA); lid=op.copy()
    e=P[6][225:270,1024:1069]; em=np.zeros((45,45),np.float32); cv2.circle(em,(22,22),17,1,-1); em=cv2.GaussianBlur(em,(0,0),1)[...,None]
    for (cx,cy) in ((427,352),(539,309)): op[cy-22:cy+23,cx-22:cx+23]=u8(e*em+op[cy-22:cy+23,cx-22:cx+23]*(1-em))
    shut,opn=small(room),small(op)
    mom=Pup(6,[('head',(1100,380),[(860,30),(1500,30),(1500,370),(1190,385),(1050,385),(860,370)]),('tail',(1290,600),[(1290,390),(1460,390),(1460,680),(1290,680)])],eyes=[(1046,247,17),(1211,266,17)],png='mom.png')
    def wt(cx,cy,rx,ry): d=np.sqrt(((xx-cx*K)/(rx*K))**2+((yy-cy*K)/(ry*K))**2); w=np.clip((1.5-d)/.5,0,1); return w*w*(3-2*w)
    wbl=wt(520,560,210,70); whd=wt(450,320,120,110)
    def f(t):
        c=ease(seg(t,3.9,4.15)); br=sin((t-4.2)*2.2)*ease(seg(t,4.2,5)); bl=blinkat(t,[1.6]); 
        src=shut if c>=.98 else opn
        mx,my=xx.copy(),yy.copy(); my+=wbl*5*br; my+=whd*1.6*br
        if c<.98:
            for ex,ey in ((427,352),(539,309)):
                r=19*K; dd=np.hypot(xx-ex*K,yy-ey*K); w=np.clip((2*r-dd)/r,0,1); my+=w*w*(3-2*w)*np.clip((yy-ey*K)*4.5,-1.15*r,1.15*r)*max(bl,c)
        fr=cv2.remap(src,mx,my,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
        go=ease(t/1.7); x=520*(1-go); st=abs(sin(t*9))*(1-go**6)
        shadow(fr,850+x,574+0,105,12,.3)
        look=ease(seg(t,2.0,2.6))
        mom.draw(fr,{'head':-5*look+1.5*sin(t*1.8),'tail':6*sin(t*3)},dx=x,dy=-11*st,rot=2.5*sin(t*9)*(1-go**6),piv=(1130,780),blink=blinkat(t,[2.9,5.4]))
        d=ease(seg(t,4.6,6.6))
        if d>0: fr=cv2.multiply(fr,(1-.16*d,1-.36*d,1-.46*d,1),dtype=cv2.CV_8U)
        return fr
    return f,7.6
MK=[mk1,mk2,mk3,mk4,mk5,mk6]
def enc(name): return subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r',str(F),'-i','-','-c:v','libx264','-crf','18','-preset','veryfast','-pix_fmt','yuv420p',name],stdin=subprocess.PIPE)
if __name__=='__main__':
    if sys.argv[1]=='still':
        for n in map(int,sys.argv[2].split(',')):
            f,d=MK[n-1](); ts=[d*q for q in (.06,.25,.42,.6,.78,.95)]; fs=[cv2.resize(f(t),(640,427)) for t in ts]
            cv2.imwrite(f's{n}.jpg',np.vstack([np.hstack(fs[:3]),np.hstack(fs[3:])]))
    else:
        n=int(sys.argv[2]); f,d=MK[n-1](); e=enc(f't{n}.tmp.mp4')
        for i in range(int(round(d*F))): e.stdin.write(cv2.cvtColor(f(i/F),cv2.COLOR_BGR2RGB).tobytes())
        e.stdin.close(); assert e.wait()==0; os.rename(f't{n}.tmp.mp4',f'scene{n}.mp4'); print(n,d)
