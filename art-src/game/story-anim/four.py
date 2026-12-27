# 섬 1 이야기 네 편(2D) — 말하는 순간에 그 뜻이 일어난다. python3 four.py still <편><쪽> t,t,… | render <편><쪽>
from story2 import *
from anim import Pup
q=1536/699
def poly(*v): return [(x*q,y*q) for x,y in v]
def who(name,neck,tail,aL=None,aR=None,eyes=(),foot=None):
    b=[]
    if aL: b.append(('aL',(aL[0]*q,aL[1]*q),poly(*aL[2])))
    if aR: b.append(('aR',(aR[0]*q,aR[1]*q),poly(*aR[2])))
    if tail: b.append(('tail',(tail[0]*q,tail[1]*q),poly(*tail[2])))
    b.append(('head',(neck[0]*q,neck[1]*q),poly((0,0),(699,0),(699,neck[1]-6),(neck[0]+40,neck[1]-4),(neck[0],neck[1]+4),(neck[0]-40,neck[1]-4),(0,neck[1]-6))))
    p=Pup(1,b,[(x*q,y*q,r*q) for x,y,r in eyes],png=f'cut/{name}.png'); ys,xs=np.where(p.im[...,3]>40); p.fx=(foot or (xs.min()+xs.max())/2/K/q)*q; p.fy=ys.max()/K; p.h=(ys.max()-ys.min()); return p
def stand(p,fr,x,y,s,t,ang=None,hop=0,sq=1,rot=0,blink=0,sh=1,life=1):
    a={'head':2.2*sin(t*2.2)*life,'tail':6*sin(t*3)*life}; a.update(ang or {})
    if sh: shadow(fr,x+6*s,y-2,p.h*.30*s*(1-min(.5,hop/260)),13*s+3,.34*sh*(1-min(.7,hop/260)))
    p.draw(fr,a,dx=x-p.fx*K,dy=y-hop-p.fy*K,rot=rot,sx=s*(1+(1-sq)*.6),sy=s*sq*(1+.006*sin(t*2.8)),piv=(p.fx,p.fy),blink=blink)
MOM=lambda:who('mom',(345,208),(430,330,[(436,205),(560,205),(560,400),(436,400)]),eyes=[(292,128,11),(403,124,11)])
DAD=lambda:who('dad',(348,192),(408,350,[(442,205),(560,205),(560,390),(412,390),(412,340)]),eyes=[(291,103,12),(405,101,12)])
BRO=lambda:who('bro',(350,226),(418,360,[(440,215),(560,215),(560,390),(420,390),(424,350)]),eyes=[(288,141,12),(408,138,12)])
SIS=lambda:who('sis',(343,218),(420,370,[(450,212),(560,212),(560,390),(450,390)]),eyes=[(291,135,12),(409,125,12)])
BABY=lambda:who('baby',(372,365),None,eyes=[(366,342,3.5),(389,341,3.5)])
def hopin(t,a,x0,x1,n=4,step=.34,h=34): # a 초부터 n 걸음에 x0→x1. (x, 뛴 높이, 눌림, 기울기)
    u=(t-a)/(n*step)
    if u<=0: return x0,0,1,0
    if u>=1: k=t-a-n*step; return x1,0,1-.10*np.exp(-k*9)*cos(k*24),0
    f=(u*n)%1; return x0+(x1-x0)*u,h*4*f*(1-f),1+.03*sin(f*pi*2),3.0*(1 if int(u*n)%2 else -1)*np.sign(x1-x0)
def jump(t,a,d=.5,h=70): u=(t-a)/d; return h*4*u*(1-u) if 0<u<1 else 0
def drop(t,a,h=700,d=.42): # 위에서 떨어져 앉음: (높이, 눌림)
    if t<a: return h,1
    if t<a+d: return h*(1-((t-a)/d)**2),1.04
    k=t-a-d; return 0,1-.13*np.exp(-k*7)*cos(k*21)
def pop(t,a,d=.34): u=min(1,max(0,(t-a)/d)); return 0 if u<=0 else 1+2.70158*(u-1)**3+1.70158*(u-1)**2
def tinted(p,lo,hi,pale): # 옷 색만 흰 종이 → 제 색
    h=cv2.cvtColor(p.pm[...,:3],cv2.COLOR_BGR2HSV); m=((h[...,0]>lo)&(h[...,0]<hi)&(h[...,1]>90)).astype(np.float32); m=cv2.GaussianBlur(cv2.morphologyEx(m,cv2.MORPH_OPEN,np.ones((5,5))),(0,0),1.0)[...,None]
    g=p.pm[...,:3].max(2,keepdims=True).astype(np.float32); g=g/np.percentile(g[m>.5],80)*225; w=np.concatenate([np.clip(g*np.array(pale),0,255),p.pm[...,3:].astype(np.float32)],2); full=p.pm.copy(); base=(p.pm*(1-m)+np.minimum(w,p.pm[...,3:])*m).astype(np.uint8)
    yk=yy; lo_,hi_=np.where(m[...,0].max(1)>.5)[0][[0,-1]]
    def at(k): # 위에서 아래로 물든다
        if k<=0: return base
        if k>=1: return full
        c=np.clip((lo_-20+(hi_-lo_+40)*k-yk)/18,0,1)[...,None]; return (base*(1-c)+full*c).astype(np.uint8)
    return at
def spr(name,s): return sprite(crop(cutimg('cut/'+name)),s)
def puta(f,sp,x,y,a=1,rot=0,s=1): # 가운데 기준, 투명도
    if a<=0 or s<=0: return
    h,w=sp.shape[:2]; M=cv2.getRotationMatrix2D((w/2,h/2),-rot,s); M[0,2]+=x-w/2; M[1,2]+=y-h/2; l=cv2.warpAffine(sp,M,(W,H),flags=cv2.INTER_LINEAR); l=(l*a).astype(np.uint8) if a<1 else l; over(f,l[...,:3],l[...,3].astype(np.float32)/255)
def stars(fr,x,y,u,r=150,n=7,c=(120,220,255)):
    if not 0<u<1: return
    for i in range(n):
        an=i*2*pi/n+.4; R=r*(.45+.6*u); px,py=x+R*cos(an),y+R*.8*sin(an); z=11*(1-u)
        cv2.fillPoly(fr,[np.int32([(px+z*(1 if j%2==0 else .42)*cos(j*pi/5-pi/2),py+z*(1 if j%2==0 else .42)*sin(j*pi/5-pi/2)) for j in range(10)])],c,cv2.LINE_AA)
OUT=lambda:outdoor(470,560)
# ───────── C. We Are a Family (세는 이야기라 말하는 이를 화면에 넣지 않는다)
def c1():
    b=OUT(); p=MOM()
    def f(t):
        fr=b.copy(); x,h,q_,r=hopin(t,.05,1330,576,4,.36); h+=jump(t,2.75,.5,40); stand(p,fr,x,722,.93,t,{'head':8*sin((t-1.55)*5)*np.exp(-max(0,t-1.55)*1.4)*(t>1.55)},hop=h,sq=q_,rot=r,blink=blinkat(t,[2.5,3.9])); return fr
    return f,4.3
def c2():
    b=OUT(); p=DAD()
    def f(t):
        fr=b.copy(); x,h,q_,r=hopin(t,.05,-190,576,3,.46,44); j=jump(t,2.35,.55,64); stand(p,fr,x,728,.97,t,hop=h+j,sq=q_ if t<2.9 else 1-.10*np.exp(-(t-2.9)*8)*cos((t-2.9)*22),rot=r,blink=blinkat(t,[2.0,3.8])); puffs(fr,576,726,(t-2.9)/.4,8,1.4); return fr
    return f,4.3
def color(mk,lo,hi,pale,T,spc,x0):
    def g():
        b=OUT(); p=mk(); at=tinted(p,lo,hi,pale)
        def f(t):
            fr=b.copy(); x,h,q_,r=hopin(t,0,x0,576,3,.34); k=ease((t-T)/.55); p.pm=at(k); stand(p,fr,x,726,.95,t,hop=h+jump(t,T+.75,.5,46),sq=q_,rot=r,blink=blinkat(t,[1.3,4.2])); stars(fr,576,520,(t-T-.35)/.8,240,10,spc); return fr
        return f,4.8
    return g
c3=color(BRO,95,128,(1,1,1),2.15,(230,150,40),1330); c4=color(SIS,18,32,(1,1,1),2.6,(60,205,255),-190)
LINE=[(165,.50),(420,.54),(690,.41),(930,.41)]
def c5():
    b=outdoor(430,520); P_=[MOM(),DAD(),BRO(),SIS()]; T=[.55,1.70,2.82,3.98]
    def f(t):
        fr=b.copy()
        for p,(x,s),a in zip(P_,LINE,T):
            if t<a-.05: continue
            h=drop(t,a-.05,560,.3); hp=jump(t,5.25,.5,42); stand(p,fr,x+30,676,s,t+x*.01,hop=h[0]+hp,sq=h[1],blink=blinkat(t,[a+1.6])); puffs(fr,x+30,674,(t-a-.25)/.35,6,1.0)
        return fr
    return f,6.9
def c6():
    b=outdoor(430,520); P_=[MOM(),DAD(),BRO(),SIS()]; y=BABY()
    def f(t):
        fr=b.copy(); n=[jump(t,.62+i*.0,.45,38)+jump(t,3.55,.5,46) for i in range(4)]
        for i,(p,(x,s)) in enumerate(zip(P_,LINE)): stand(p,fr,x+30,660,s,t+i,{'head':-4*ease(seg(t,2.1,2.5))*(1 if x>560 else -1)+1.5*sin(t*2+i)},hop=n[i],blink=blinkat(t,[2.9]))
        if t>1.95: h=drop(t,1.95,620,.34); stand(y,fr,578,744,1.18,t,hop=h[0]+jump(t,3.55,.5,46),sq=h[1],blink=blinkat(t,[3.2])); puffs(fr,578,742,(t-2.3)/.4,8,1.2)
        return fr
    return f,4.7
# ───────── D. My Hat and My Shoe (원숭이가 주인)
def MONK(s=1):
    p=Pup(1,[('arm',(150*q,232*q),poly((105,96),(272,96),(272,206),(214,212),(204,250),(112,250))),('curl',(330*q,215*q),poly((272,0),(560,0),(560,200),(420,206),(270,206))),],[(347*q,357*q,20*q),(504*q,335*q,18*q)],png='cut/monkey.png'); return p
def monk(p,fr,t,x,s,arm=0,curl=0,up=0,rot=0,blink=0): p.draw(fr,{'arm':arm,'curl':curl+1.5*sin(t*2.4)},dx=x-320*q*K,dy=H+14+22*s-466*q*K+max(0,up),sx=s,sy=s*(1+max(0,-up)/(466*q*K*s)),rot=rot,piv=(320*q,466*q),blink=blink)
def d1():
    b=room(); p=MONK()
    def f(t):
        fr=b.copy(); e=1-pop(t,.05,.6); w=ease(seg(t,1.0,1.3))*(1-ease(seg(t,3.6,4.0))); monk(p,fr,t,590,1.0,arm=9*sin(t*9)*w,curl=5*sin(t*9+1)*w,up=620*e,rot=2*sin(t*1.8)*(1-seg(t,1.9,2.3)),blink=blinkat(t,[4.4])); z=1+.42*ease(seg(t,2.0,2.7)); fr=zoom(fr,z,640,0); stars(fr,655,250,(t-2.6)/1.0,330,11); return fr
    return f,4.7
def item(name,s,x,T,y=716,rx=250,then=None,mx=195,D=4.6,shw=1.0):
    def g():
        b=room(); p=MONK(); it=spr(name,s)
        def f(t):
            fr=b.copy(); h,sq=drop(t,T,760,.42); j=jump(t,T+1.75,.45,40); 
            if t>T-.2: shadow(fr,x+10,y-6-(28 if name=='shoe' else 0),rx*(1-min(.6,h/760)),16,.32*(1-min(.9,h/760)),-9 if name=='shoe' else 0)
            if t>=T: put(fr,it,x,y-h-j,sx=2-sq,sy=sq,rot=(then(t-T-.42) if then and t>T+.42 else 0))
            puffs(fr,x,y-4,(t-T-.42)/.45,10,2.0); hop=jump(t,T+.45,.4,46)+jump(t,T+1.75,.45,30); monk(p,fr,t,mx,.52,arm=6*sin(t*8)*(t>T+.5),up=-hop,rot=5*ease(seg(t,T-.3,T+.1)),blink=blinkat(t,[T+1.2])); return fr
        return f,D
    return g
d2=item('hat',.60,760,1.15,then=lambda k:3*sin(k*16)*np.exp(-k*5),D=5.0)
d3=item('shoe',.62,770,1.05,D=4.2)
d5=item('bag',.62,770,1.05,then=lambda k:4*sin(k*13)*np.exp(-k*3.4),D=4.8,rx=210)
def d4():
    b=room(); p=MONK(); a=spr('shoe',.37); m=a[:,::-1].copy()
    def f(t):
        fr=b.copy(); T=1.0; h,sq=drop(t,T,700,.34); w=ease(seg(t,2.0,2.2)); ja=abs(sin(t*7))*22*w; jb=abs(cos(t*7))*22*w
        shadow(fr,530,690,150,13,.32,-9); put(fr,a,520,712-ja)
        if t>T-.1: shadow(fr,890,690,150*(1-min(.6,h/700)),13,.32*(1-min(.9,h/700)),9)
        if t>=T: put(fr,m,900,712-h-jb,sx=2-sq,sy=sq); puffs(fr,900,708,(t-T-.34)/.4,8,1.5)
        monk(p,fr,t,185,.50,arm=6*sin(t*8)*w,up=-jump(t,T+.4,.4,46),rot=4,blink=blinkat(t,[2.6])); return fr
    return f,5.0
def d6():
    b=room(); p=MONK(); h_=spr('hat',.40); s_=spr('shoe',.37)
    def f(t):
        fr=b.copy(); a=jump(t,1.72,.5,90)+jump(t,4.85,.5,50); c=jump(t,3.78,.5,90)+jump(t,4.85,.5,50); qh=pop(t,.15); qs=pop(t,.3)
        shadow(fr,540,706,165*min(1,qh),14,.32*(1-a/200)); put(fr,h_,530,712-a,sx=max(.01,qh),sy=max(.01,qh)); shadow(fr,930,690,150*min(1,qs),13,.32*(1-c/200),-9); put(fr,s_,920,712-c,sx=max(.01,qs),sy=max(.01,qs))
        monk(p,fr,t,185,.50,arm=7*sin(t*8)*(t>1.6),up=-jump(t,4.85,.5,50),rot=4+2*sin(t*2),blink=blinkat(t,[2.9])); return fr
    return f,5.9
# ───────── E. A Hot Cup
_CUP=(228*q,140*q)
def cup(s): return sprite(crop(cutimg('cut/cup')),s)
def steam(fr,x,y,s,t,a): # 컵 입구 (x,y) 위로 김 세 가닥이 피어오른다
    if a<=0: return
    im=steam.im; h0,w0=im.shape[:2]; w,h=int(w0*s),int(h0*s); r=cv2.resize(im,(w,h),interpolation=cv2.INTER_AREA); Y,X=np.mgrid[0:h,0:w].astype(np.float32); u=1-Y/h
    r=cv2.remap(r,X+np.float32(11*s*1.6*sin(u*5.2-t*3.6)*u),Y,cv2.INTER_LINEAR); al=np.clip(u*5,0,1)*np.clip((1-u)*2.2+.25,0,1)*a; r=(r*al[...,None]).astype(np.uint8)
    lay=np.zeros((H,W,4),np.uint8); x0,y0=int(x-w/2),int(y-h); xa,ya=max(0,x0),max(0,y0); xb,yb=min(W,x0+w),min(H,y0+h)
    if xb>xa and yb>ya: lay[ya:yb,xa:xb]=r[ya-y0:yb-y0,xa-x0:xb-x0]
    sh=np.roll(lay[...,3],(3,4),(0,1)); fr[:]=cv2.multiply(fr,cv2.merge([1-sh.astype(np.float32)/255*.22]*3),dtype=cv2.CV_8U); over(fr,lay[...,:3],lay[...,3].astype(np.float32)/255)
steam.im=pre(crop(cutimg('cut/steam')))
def cupat(fr,C,x,y,s,t,a,hop=0,sq=1,sc=1,rot=0): # s=컵 배율(쪽 그림 픽셀 기준)
    if sc<=0: return
    w,h=C.shape[1],C.shape[0]; shadow(fr,x-20*s,y-6,w*.36*sc,13,.34*(1-min(.8,hop/300))); put(fr,C,x,y-hop,sx=sc*(2-sq),sy=sc*sq,rot=rot); steam(fr,x-w*.135,y-hop-h*.80*sq,s*1.0*sc,t,a)
def flakes(seed,n=26):
    R=np.random.RandomState(seed); L=[(R.uniform(0,W),R.uniform(0,900),R.uniform(60,120),R.uniform(6,13),R.uniform(0,6)) for _ in range(n)]
    def d(fr,t,a=1):
        if a<=0: return
        o=fr.copy() if a<1 else fr
        for x,y,v,r,p in L:
            X,Y=x+22*sin(t*1.3+p),(y+v*t)%900-60
            for i in range(3): an=i*pi/3+t*.5+p; cv2.line(o,(int(X-r*cos(an)),int(Y-r*sin(an))),(int(X+r*cos(an)),int(Y+r*sin(an))),(255,255,255),max(2,int(r/3)),cv2.LINE_AA)
        if a<1: cv2.addWeighted(o,a,fr,1-a,0,fr)
    return d
def cool(b,k,c): return u8(b.astype(np.float32)*(1-k)+b.astype(np.float32)*np.array(c,np.float32)*k)
CP=lambda:who('coldpip',(337,252),(400,360,[(424,250),(520,250),(520,400),(416,400)]),eyes=[(298,196,11),(400,180,11)])
CP2=lambda:who('coldpip2',(440,232),(505,370,[(512,270),(610,270),(610,400),(505,400)]),eyes=[(411,161,9),(483,183,9)])
def e1():
    b=room(); C=cup(.62)
    def f(t):
        fr=b.copy(); k=ease(seg(t,2.55,2.8)); g=.55+.45*k; cupat(fr,C,600,712,.62*(1+.25*k),t*(1+.0*k),g*ease(seg(t,.1,.5)),rot=1.6*sin(t*30)*k*np.exp(-max(0,t-2.7)*1.2)); 
        return fr
    return f,4.8
def e2():
    b=cool(outdoor(480,570),.55,(1.12,.98,.80)); p=CP(); S=flakes(5)
    def f(t):
        fr=b.copy(); w=.5+.5*ease(seg(t,.9,1.2)); stand(p,fr,576+3.2*sin(t*47)*w,728,.97,t,{'head':1.6*sin(t*41)*w,'tail':3*sin(t*37)*w},life=.3,blink=blinkat(t,[2.2,4.0]),sq=1-.012*abs(sin(t*23))*w); S(fr,t); return fr
    return f,5.0
def e3():
    b=OUT(); C=cup(.56); s_=spr('sun',.72)
    def f(t):
        fr=b.copy(); k=1-(1-min(1,t/1.6))**3; puta(fr,s_,250,620-430*k,rot=t*14); T=2.7; h,sq=drop(t,T,760,.36)
        if t>=T: cupat(fr,C,770,722,.56,t,ease(seg(t,T+.35,T+.7)),hop=h,sq=sq); puffs(fr,745,720,(t-T-.36)/.4,8,1.8)
        return fr
    # 해가 언덕 뒤에서 뜨게: 언덕을 다시 덮는다
    g=outdoor(470,560); X=np.arange(W); Y=470+22*sin(X/190+.4); m=np.clip(np.arange(H)[:,None]-Y[None]+.5,0,1).astype(np.float32); gm=u8(g*m[...,None])
    def f2(t):
        fr=b.copy(); k=1-(1-min(1,max(0,t-.2)/1.5))**3; puta(fr,s_,250,640-450*k,rot=t*14); over(fr,gm,m); T=2.7; h,sq=drop(t,T,760,.36)
        if t>=T: cupat(fr,C,770,722,.56,t,ease(seg(t,T+.35,T+.7)),hop=h,sq=sq); puffs(fr,745,720,(t-T-.36)/.4,8,1.8)
        return fr
    return f2,5.6
def e4():
    n=u8(outdoor(480,570).astype(np.float32)*np.array([.62,.36,.22],np.float32)); g=outdoor(480,570); X=np.arange(W); Y=480+22*sin(X/190+.4); m=np.clip(np.arange(H)[:,None]-Y[None]+.5,0,1).astype(np.float32); gm=u8(n*m[...,None]); mo=spr('moon',.78); p=CP2(); S=flakes(9,22)
    def f(t):
        fr=n.copy(); k=1-(1-min(1,max(0,t-.2)/1.5))**3; puta(fr,mo,250,640-450*k,rot=-6+3*sin(t)); over(fr,gm,m); x,h,q_,r=hopin(t,2.15,1460,760,3,.24,26); w=ease(seg(t,2.85,3.0))
        stand(p,fr,x+3.4*sin(t*47)*w,728,.95,t,{'head':1.8*sin(t*41)*w,'tail':3*sin(t*37)*w},life=.2,hop=h,sq=q_,rot=r); S(fr,t); return fr
    return f,5.4
def e5():
    b=room(); C=cup(.46)
    def f(t):
        fr=b.copy(); T=1.35; cupat(fr,C,330,700,.46,t,.9*ease(seg(t,0,.3)),hop=jump(t,3.5,.45,36)); h,sq=drop(t,T,700,.32)
        if t>=T: cupat(fr,C,830,700,.46,t+1.3,.9*ease(seg(t,T+.3,T+.6)),hop=h+jump(t,3.65,.45,36),sq=sq); puffs(fr,810,698,(t-T-.32)/.4,8,1.6)
        return fr
    return f,4.6
def stool(): # 컵에 가린 윗면은 앞쪽 나뭇결을 뒤집어 메운다
    a=sprite(crop(cutimg('cut/stool')),.70); a[178:198,68:102]=0; a[218:236,64:84]=0
    a=np.vstack([np.zeros((8,a.shape[1],4),np.uint8),a]); c,rx,ry,cx=39,a.shape[1]/2-1,33,a.shape[1]/2
    y,x=np.mgrid[0:c,0:a.shape[1]].astype(np.float32); e=np.clip((1-np.sqrt(((x-cx)/rx)**2+((y-c)/ry)**2))*ry+.5,0,1)[...,None]
    m=a[c+1:2*c+1][::-1,::-1].copy(); med=np.median(a[c+4:c+20,60:-60].reshape(-1,4),0); m=np.where(m[...,3:]<250,med,m).astype(np.float32); m[...,3]=255; a[:c]=(m*e).astype(np.uint8); z=np.zeros(a.shape[:2],np.uint8); cv2.ellipse(z,(int(cx),c),(74,14),0,0,360,1,-1); a[...,:3]=cv2.inpaint(a[...,:3].copy(),z*255,5,cv2.INPAINT_TELEA); return a
def e6():
    b=room(); p=MOM(); s_=stool(); C=cup(.31); 
    ch=int(s_.shape[0])
    def f(t):
        fr=b.copy(); x,h,q_,r=hopin(t,-.25,-220,370,3,.36); stand(p,fr,x,726,.90,t,{'head':5*ease(seg(t,2.1,2.5))},hop=h,sq=q_,rot=r,blink=blinkat(t,[1.6,3.6])); k=pop(t,1.0,.3)
        shadow(fr,880,718,150*min(1,k),13,.32); put(fr,s_,880,722,sx=max(.01,k),sy=max(.01,k)); T=1.95; h2,sq=drop(t,T,560,.3); top=722-ch+42
        if t>=T: put(fr,C,884,top-h2,sx=2-sq,sy=sq); steam(fr,884-C.shape[1]*.135,top-h2-C.shape[0]*.8,.31,t,ease(seg(t,T+.3,T+.6)))
        return fr
    return f,4.6
# ───────── F. Rain or Sun, I Am Happy
H1=lambda:who('happy1',(350,252),(425,370,[(446,250),(540,250),(540,410),(432,410)]),eyes=[(306,186,12),(411,166,12)])
H2=lambda:who('happy2',(440,248),(515,350,[(512,250),(600,250),(600,390),(515,390)]),eyes=[(382,159,10),(459,176,10)])
S3=lambda:who('sad3',(351,284),(405,370,[(424,285),(480,285),(480,400),(414,400)]),eyes=[(316,217,8),(382,210,8)])
S4=lambda:who('sad4',(236,268),(196,345,[(60,270),(170,270),(188,400),(60,400)]),eyes=[(210,213,10),(284,187,10)])
H6=lambda:who('happy6',(470,246),(530,370,[(548,235),(640,235),(640,400),(536,400)]),eyes=[(424,181,12),(527,167,12)])
def joy(t,a,n=3,d=.55,h=80):
    u=(t-a)/d
    if u<0 or u>=n: k=max(0,t-a-n*d) if u>0 else 0; return 0,1-(.10*np.exp(-k*8)*cos(k*22) if u>0 else 0)
    f=u%1; return h*4*f*(1-f),1+.03*sin(2*pi*f)
def f1():
    b=OUT(); p=H1()
    def f(t):
        fr=b.copy(); h,sq=joy(t,1.15,4,.52,72); w=t>1.1; stand(p,fr,576,734,.90,t,{'head':4*sin(t*6)*w,'tail':12*sin(t*8)*w},hop=h,sq=sq,blink=blinkat(t,[.8])); stars(fr,576,430,(t-1.2)/1.0,330,10); stars(fr,576,430,(t-2.3)/1.0,330,10); return fr
    return f,4.0
def f2():
    b=OUT(); s_=spr('sun',.80); X=np.arange(W); Y=470+22*sin(X/190+.4); m=np.clip(np.arange(H)[:,None]-Y[None]+.5,0,1).astype(np.float32); gm=u8(b*m[...,None]); p=H2()
    def f(t):
        fr=b.copy(); k=1-(1-min(1,max(0,t-.8)/1.5))**3; puta(fr,s_,270,680-480*k,rot=t*14); over(fr,gm,m); h,sq=joy(t,3.95,3,.48,70); stand(p,fr,800,732,.98,t,{'head':-5*ease(seg(t,1.2,1.8))*(1-ease(seg(t,3.7,3.9))),'tail':11*sin(t*8)*(t>3.9)},hop=h,sq=sq,blink=blinkat(t,[2.9])); stars(fr,800,440,(t-4.0)/1.0,260,9); return fr
    return f,6.3
def rain(seed=3,n=34):
    R=np.random.RandomState(seed); L=[(R.uniform(150,1010),R.uniform(0,1),R.uniform(.9,1.35),R.uniform(9,19),[(216,150,40),(232,186,70),(200,110,30)][R.randint(3)]) for _ in range(n)]
    def d(fr,t,y0,y1,a,dx=0):
        for x,p,v,r,c in L:
            u=(p+t*v*.8)%1
            if u*1.0>a*1.3: continue
            y=y0+(y1-y0)*u; X=x+dx; pts=[(X,y-r*1.7)]+[(X+r*cos(g),y+r*sin(g)) for g in np.linspace(-.35,pi+.35,14)]; cv2.fillPoly(fr,[np.int32(np.array(pts)*16)],c,cv2.LINE_AA,4); cv2.fillPoly(fr,[np.int32(np.array([(X,y-r*1.7),(X+r*.94,y-r*.34),(X+r*.7,y+r*.7),(X,y+r)])*16)],tuple(int(min(255,v_*1.18)) for v_ in c),cv2.LINE_AA,4)
    return d
def f3():
    b=cool(OUT(),.6,(.92,.86,.80)); p=S3(); c_=spr('cloud',1.02); R=rain()
    def f(t):
        fr=b.copy(); k=1-(1-min(1,t/1.0))**3; cx=-560+1136*k; R(fr,t,150,724,seg(t,.75,1.5)); d=ease(seg(t,2.45,3.0)); stand(p,fr,576,738,1.02,t,{'head':7*d+1.5*sin(t*1.6),'tail':-9*d},life=.25,sq=1-.045*d); puta(fr,c_,cx+6*sin(t*1.2),118); return fr
    return f,5.4
TEAR=(236,196,120)
def f4():
    b=room(); p=S4(); m_=MOM()
    def f(t):
        fr=b.copy(); x,h,q_,r=hopin(t,-.3,1470,790,3,.32,30); e=ease(seg(t,2.6,3.1)); stand(m_,fr,x-46*e,728,.92,t,{'head':-9*e},hop=h,sq=q_,rot=r-3*e,blink=blinkat(t,[2.2,3.7])); d=ease(seg(t,1.6,2.1)); stand(p,fr,330,732,.98,t,{'head':6*d+1.2*sin(t*1.6),'tail':8*d},life=.2,sq=1-.04*d,blink=blinkat(t,[1.3,3.3]))
        u=((t-1.9)%1.1)/1.1
        if t>1.9: X,Y=330+(214*q-p.fx)*K*.98,732+(244*q-p.fy)*K*.98+130*u; cv2.ellipse(fr,(int(X),int(Y)),(7,10),0,0,360,TEAR,-1,cv2.LINE_AA)
        return fr
    return f,4.6
def f5():
    b=room(); p=MOM(); c_=spr('cake',.92)
    def f(t):
        fr=b.copy(); x,h,q_,r=hopin(t,-.1,-220,340,3,.34); T=2.35; u=1-(1-min(1,max(0,t-T)/.55))**3; X=1500-660*u; ov=0; stand(p,fr,x,726,.90,t,{'head':6*ease(seg(t,2.5,2.9))},hop=h+jump(t,3.75,.45,30),sq=q_,rot=r,blink=blinkat(t,[1.7,3.6]))
        if t>T: k=t-T-.5; shadow(fr,X,718,230,14,.32); put(fr,c_,X,724,rot=(3.2*sin(k*15)*np.exp(-k*4.5) if k>0 else -2.5)); stars(fr,840,430,(t-T-.6)/.9,300,10)
        return fr
    return f,5.2
def f6():
    b=room(); p=H6(); c_=spr('cake',.88)
    def f(t):
        fr=b.copy(); k=pop(t,.35,.4); shadow(fr,310,718,220*min(1,k),14,.32); put(fr,c_,310,724,sx=max(.01,k),sy=max(.01,k)); x,h,q_,r=hopin(t,1.2,1470,830,3,.33); j,sq=joy(t,3.35,4,.5,66); stand(p,fr,x,734,.89,t,{'head':5*sin(t*7)*(t>3.3),'tail':12*sin(t*8)*(t>3.3)},hop=h+j,sq=q_ if t<3.3 else sq,rot=r,blink=blinkat(t,[2.8])); stars(fr,830,430,(t-3.4)/1.0,300,10); stars(fr,830,430,(t-4.5)/1.0,300,10); return fr
    return f,5.9
ALL={k:globals()[k] for k in [a+str(i) for a in 'cdef' for i in range(1,7)]}
if __name__=='__main__':
    n=sys.argv[2]
    if sys.argv[1]=='still': still(ALL[n],f'four_{n}.jpg',[float(x) for x in sys.argv[3].split(',')])
    else: render(ALL[n],f'four_{n}')
