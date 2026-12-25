# "A Horse and a Mouse" 2D — Pip 이 늘 같은 크기로 곁에 서서 big·small 을 재는 자가 된다
from v2 import *
S2=os.environ['STORY2_DIR'].rstrip('/')+'/'
PS=.86; C2=cells(PS); FB=foot(C2[15]); FL=[c[:,::-1].copy() for c in C2]
cutimg=lambda n:cv2.imread(n+'.png',-1)
def crop(im):
    x,y,w,h=cv2.boundingRect((im[...,3]>8).astype(np.uint8)); return im[y:y+h,x:x+w]
def zoom(fr,z,cx,cy): # 화면 확대: (cx,cy) 가 제자리에 남는다
    return fr if abs(z-1)<1e-3 else cv2.warpAffine(fr,np.float32([[z,0,cx*(1-z)],[0,z,cy*(1-z)]]),(W,H),flags=cv2.INTER_CUBIC)
def pip(fr,x,gy,t,walk=None,hops=(),flip=False,rot=0):
    c=FL if flip else C2; k=15; y=0
    if walk is not None: k=int((walk%1)*8)%8
    for a,h in hops:
        u=(t-a)/.5
        if -.2<u<0: k=8
        if 0<=u<1: y=h*4*u*(1-u); k=11 if .2<u<.8 else 9
    shadow(fr,x,gy+3,66*(1-min(.5,y/250)),9,.36*(1-min(.7,y/250))); put(fr,c[k],x,gy-y,rot=rot,base=FB)
def outdoor(y1,y2,w=W):
    b=sky(H,w); b=layer(b,lambda X:y1+22*sin(X/190+.4),*G1,tile(GR,H,w)); return u8(layer(b,lambda X:y2+16*sin(X/260+2.4),*G2,tile(GR,H,w)))
def room():
    im=cv2.imread(S2+'p6.png').astype(np.float32); d=(im[380:760,1040:1500]).copy(); m=np.zeros((380,460),np.float32); m[25:-25,25:-25]=1; m=cv2.GaussianBlur(m,(0,0),10)[...,None]
    im[380:760,560:1020]=im[380:760,560:1020]*(1-m)+d*m; return u8(small(u8(im)))
LEG=[('fa',470,lambda Y:330+0*Y,lambda Y:535-np.clip((Y-700)*.15,0,30)),('fb',600,lambda Y:535-np.clip((Y-700)*.15,0,30),lambda Y:661+np.clip((Y-705)*.5,0,20)),
     ('ba',890,lambda Y:835-np.clip((Y-700)*.5,0,60),lambda Y:965+0*Y),('bb',1060,lambda Y:965+0*Y,lambda Y:1145+0*Y)]
def horse():
    p=Pup(1,[('tail',(1035,385),[(1020,250),(1440,250),(1440,790),(1172,790),(1112,640),(1106,470),(1060,400)]),('head',(440,330),[(0,0),(540,0),(570,240),(430,430),(0,460)])],eyes=[(271,235,17),(405,243,18)],png='horse.png')
    full=p.pm.copy(); X,Y=xx/K,yy/K; body=np.ones((H,W),np.float32); p.legs=[]
    tail=((full[...,2]<125)&(full[...,3]>250)&(X>1085)&(Y<860)).astype(np.uint8); q,lb,st,_=cv2.connectedComponentsWithStats(tail); tail=(lb==1+np.argmax(st[1:,4])).astype(np.uint8); tail=cv2.dilate(tail,np.ones((9,9)))>0
    for nm,px,lo,hi in LEG: # 다리는 따로 된 종이: 몸 아래로 조금 들어가 겹친다. 가랑이 끝은 몸에 남긴다
        l,r=lo(Y),hi(Y); i=(X>=l)&(X<r)&~tail; m=i*np.clip((Y-600)/24,0,1); e=np.clip(1-np.minimum(X-l,r-X)/34,0,1); yc=682+30*e
        body=np.where(i,body*np.clip((yc-Y)/14+1,0,1),body); p.legs.append((nm,px,u8(full*m[...,None])))
    p.body=u8(full*body[...,None]); return p
def stride(p,ang):
    o=np.zeros((H,W,4),np.uint8)
    for nm,px,l in p.legs:
        l=cv2.warpAffine(l,cv2.getRotationMatrix2D((px*K,655*K),-ang[nm],1),(W,H)); o=cv2.add(l,cv2.multiply(o,cv2.merge([255-l[...,3]]*4),scale=1/255))
    p.pm=cv2.add(p.body,cv2.multiply(o,cv2.merge([255-p.body[...,3]]*4),scale=1/255))
def hdraw(p,fr,x,gy,s,t,w,nod=0,bl=0,lift=0): # w: 걸음 세기
    ph=t*2*pi*1.25; q=lambda o:9*w*sin(ph+o); up=abs(sin(ph))*5*w+lift
    stride(p,{'fa':q(0),'fb':q(pi),'ba':q(pi),'bb':q(0)}); shadow(fr,x+20,gy-4,330*s,17,.34); X0=(745,975)
    p.draw(fr,{'tail':7*(1-w)*sin(t*3.2),'head':nod+2*sin(t*2.1)},dx=x-X0[0]*K,dy=gy-X0[1]*K-up,sx=s,sy=s*(1+.006*sin(t*2.8)),piv=X0,blink=bl)
def n1():    # I see a big horse.
    b=outdoor(470,560); p=horse()
    def f(t):
        fr=b.copy(); e=ease(t/1.95); x=1500-868*e; w=1-ease(seg(t,1.7,2.05)); hdraw(p,fr,x+4,730,.95,t,w,nod=-9*np.exp(-((t-2.75)/.28)**2),bl=blinkat(t,[3.4]))
        pip(fr,104,738,t,hops=[(2.5,46),(3.75,46)],rot=-6*ease(seg(t,.9,1.6))); return fr
    return f,4.8
def n2():    # I see a big tree.
    b=outdoor(520,600); p=Pup(2,[('crown',(768,640),[(0,0),(1536,0),(1536,700),(900,690),(860,560),(700,560),(560,690),(0,700)])],png='tree.png'); rng=np.random.RandomState(4); lv=[(rng.uniform(230,1000),rng.uniform(1.6,3.4),rng.uniform(0,6),rng.uniform(.8,1.2)) for _ in range(9)]
    def f(t):
        fr=b.copy(); shadow(fr,600,730,300,16,.34); p.draw(fr,{'crown':1.7*sin(t*2.0)},dx=20,dy=-8)
        for x,s,ph,v in lv:
            u=(t-s)/(2.4*v)
            if 0<u<1:
                q=(x+38*sin(u*7+ph),430+300*u); cv2.ellipse(fr,(int(q[0]),int(q[1])),(13,6),40*sin(u*9+ph),0,360,(60,176,120),-1,cv2.LINE_AA)
        w=t/.55 if t<1.25 else None; pip(fr,-60+230*min(1,t/1.25),742,t,walk=w,hops=[(3.35,46)],rot=-7*ease(seg(t,1.4,1.9))); z=1.75-.75*ease(seg(t,1.1,2.3)); return zoom(fr,z,0,768)
    return f,4.6
MS=None
def mouse(s): return sprite(crop(cutimg('mouse')),s)
def tuft(fr,x,y,s):
    for d,h,c in((-16,30,(48,160,104)),(-4,46,(62,190,140)),(9,38,(52,172,118)),(20,26,(44,154,100))): cv2.fillPoly(fr,[np.int32([(x+(d-6)*s,y),(x+(d*1.5)*s,y-h*s),(x+(d+6)*s,y)])],c,cv2.LINE_AA)
def n3():    # I see a small mouse.
    b=outdoor(400,480); m=mouse(.24)
    def f(t):
        fr=b.copy(); pip(fr,430,640,t,hops=[],rot=5*ease(seg(t,1.0,1.6)))
        path=[(.15,980,890),(.62,890,800),(1.09,800,712),(1.56,712,640)]; x,y=980,0; st=1
        for a,x0,x1 in path:
            u=(t-a)/.36
            if u>=1: x=x1; st=1-.16*np.exp(-(t-a-.36)*14)
            elif u>=0: x=x0+(x1-x0)*u; y=46*4*u*(1-u); st=1.06
        if t>2.5:
            for a in(2.55,3.3):
                u=(t-a)/.34
                if 0<=u<1: y=30*4*u*(1-u)
        shadow(fr,x,642,34,5,.34*(1-y/90)); put(fr,m,x,640-y,rot=3*sin(t*6),sx=2-st,sy=st); tuft(fr,985,648,1.15); return zoom(fr,1+.55*ease(seg(t,1.7,2.7)),560,700)
    return f,4.7
def n4():    # I see a red car.
    b=outdoor(430,520); p=Pup(4,[('body',(768,600),[(60,60),(1470,60),(1470,760),(1260,760),(1130,640),(940,650),(860,770),(700,770),(580,640),(400,600),(260,660),(120,760),(60,760)])],png='car.png')
    def f(t):
        fr=b.copy(); e=1-(1-min(1,t/1.75))**2; x=-420+980*e; v=1-min(1,t/1.75); s=.64; g=np.exp(-max(0,t-1.7)*5)*(t>1.7); br=5*sin((t-1.7)*18)*g; q=2.2*sin(t*24)*(v>0)+(1.6*sin(t*22) if t>2.6 and t<3.3 else 0)
        off=0; shadow(fr,x,722,320,17,.38); strokes(fr,[((x-430,590),(x-340,590),8),((x-450,640),(x-345,640),8)],.8*min(1,v*2.5))
        p.draw(fr,{'body':br*.5},lift={'body':(0,-q-3)},dx=x-775*K,dy=728-945*K,sx=s,sy=s,piv=(775,945))
        pip(fr,990,738,t,flip=True,hops=[(2.55,46)]); return fr
    return f,4.6
def box(s): return sprite(crop(cutimg('bigbox')),s)
def n5():    # Here is a big box.
    b=room(); B_=box(.5); T=1.35
    def f(t):
        fr=b.copy(); gy=726; u=min(1,t/T); y=0
        if t<T: y=900*(1-((t-.75)/(T-.75))**2) if t>.75 else 900
        sq=1-.10*np.exp(-(t-T)*7)*cos((t-T)*20) if t>=T else 1
        shadow(fr,690,gy-38,300*(1-min(.6,y/900)),34,.34*(1-min(.9,y/900))); put(fr,B_,690,gy-y,sx=2-sq,sy=sq); 
        if t>=T: puffs(fr,690,gy-10,(t-T)/.45,8,2.0)
        sh=7*np.exp(-(t-T)*9)*sin((t-T)*60) if t>=T else 0
        pip(fr,190,732,t,hops=[(T+.03,40),(3.3,46)],rot=-6*ease(seg(t,.5,.9))*(t<T)); return cv2.warpAffine(fr,np.float32([[1,0,0],[0,1,sh]]),(W,H),borderMode=cv2.BORDER_REPLICATE)
    return f,4.7
def n6():    # Here is a small box. 큰 상자에서 작은 상자가 톡 튀어나온다
    b=room(); B_=box(.5); s=box(.105); a,T=.85,1.55
    front=B_.copy(); h,w=B_.shape[:2]
    def f(t):
        fr=b.copy(); gy=700; bx=835; wob=(1-ease(seg(t,a,a+.3)))*ease(seg(t,.15,.4))*2.2*sin(t*26); shadow(fr,bx,gy-38,300,34,.34); put(fr,B_,bx,gy,rot=wob)
        u=(t-a)/(T-a); X0,Y0,X1,Y1=bx-30,gy-220,400,738
        if u>0:
            if u<1: x=X0+(X1-X0)*u; y=Y0+(Y1-Y0)*u-330*4*u*(1-u); r=-28*sin(pi*u); st=1
            else: x,y=X1,Y1-26*abs(sin((t-T)*9))*np.exp(-(t-T)*4.5); r=0; st=1; shadow(fr,X1+6,Y1-6,52,7,.34)
            put(fr,s,x,y,rot=r)
        pip(fr,215,738,t,hops=[(3.0,40)],rot=6*ease(seg(t,T,T+.4))); return zoom(fr,1+.28*ease(seg(t,1.75,2.7)),200,768)
    return f,4.5
def n7():    # I see a horse and a mouse! 말할 때 말이, 이어서 쥐가 뛰고 끝에 셋이 함께 뛴다
    b=outdoor(470,560); p=horse(); m=mouse(.27); T0=.6
    def f(t):
        fr=b.copy(); up=lambda a,h,d:h*4*(t-a)/d*(1-(t-a)/d) if 0<=(t-a)/d<1 else 0
        hy=up(T0+1.05,34,.5)+up(4.35,26,.5)+up(5.05,26,.5); my=up(T0+2.55,64,.42)+up(T0+3.0,34,.36)+up(4.35,50,.46)+up(5.05,50,.46); x=1068
        near=ease(seg(t,3.75,4.2)); hdraw(p,fr,600,730,.98,t,0,nod=0,bl=blinkat(t,[3.9]),lift=hy)
        shadow(fr,x,740,38*(1-min(.5,my/160)),6,.34); put(fr,m,x,738-my,rot=3*sin(t*4)); pip(fr,90,738,t,hops=[(4.35,46),(5.05,46)])
        a1=ease(seg(t,T0+.45,T0+.95)); a2=ease(seg(t,T0+1.85,T0+2.4)); a3=ease(seg(t,3.85,4.3)) # 넓게 → 말 → 쥐 → 넓게
        z=1+.45*a1+.75*a2-1.2*a3; cx=576-150*a1+(1040-426)*a2+(576-1040)*a3; cy=384-124*a1+(660-260)*a2+(384-660)*a3
        cx=np.clip(cx,W/2/z,W-W/2/z); cy=np.clip(cy,H/2/z,H-H/2/z)
        return fr if z<1.001 else cv2.warpAffine(fr,np.float32([[z,0,W/2-z*cx],[0,z,H/2-z*cy]]),(W,H),flags=cv2.INTER_CUBIC)
    return f,6.2
V3=[(n1,.6),(n2,.6),(n3,.55),(n4,.6),(n5,.55),(n6,.55),(n7,.6)]
if __name__=='__main__':
    n=int(sys.argv[2])-1
    if sys.argv[1]=='still': still(V3[n][0],f'w{n+1}.jpg',[float(x) for x in sys.argv[3].split(',')])
    else: render(V3[n][0],f's2n{n+1}')
