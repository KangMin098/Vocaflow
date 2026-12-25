import cv2,numpy as np,sys,os,subprocess
from anim import *
G=os.environ['GAME_DIR'].rstrip('/')+'/'   # art-src/game
B1=lambda n:cv2.imread(G+'B/'+n,-1)
_sh=B1('pip-sheet-walk-jump.r3.png'); cw,ch=_sh.shape[1]//4,_sh.shape[0]//4
def pre(im):
    a=im[...,3:].astype(np.float32)/255; return np.dstack([(im[...,:3]*a+.5).astype(np.uint8),im[...,3]])
def sprite(im,s):
    im=pre(im); r=cv2.resize(im,None,fx=s,fy=s,interpolation=cv2.INTER_LANCZOS4 if s>1 else cv2.INTER_AREA)
    if s>1: r[...,:3]=np.minimum(cv2.addWeighted(r,1.45,cv2.GaussianBlur(r,(0,0),1.6),-.45,0)[...,:3],r[...,3:])
    return r
def cells(s):
    out=[]
    for i in range(16):
        c=_sh[(i//4)*ch:(i//4+1)*ch,(i%4)*cw:(i%4+1)*cw]; out.append(sprite(c,s))
    return out
def foot(sp): return np.where(sp[...,3].max(1)>40)[0].max()
def put(f,sp,x,y,rot=0,sx=1,sy=1,base=None):
    h,w=sp.shape[:2]; b=foot(sp) if base is None else base
    A=cv2.getRotationMatrix2D((0,0),-rot,1)[:,:2]@np.diag([sx,sy]); t=np.array([x,y])-A@np.array([w/2,b]); M=np.hstack([A,t[:,None]])
    lay=cv2.warpAffine(sp,M,(W,H),flags=cv2.INTER_LINEAR); over(f,lay[...,:3],lay[...,3].astype(np.float32)/255)
def puffs(f,x,y,u,n=6,sc=1):
    if not 0<u<1: return
    o=f.copy()
    for i in range(n):
        d=(-1 if i%2 else 1)*(26+13*i)*sc; cv2.circle(o,(int(x+d*(.6+u)),int(y-(8+5*(i%3))*sc*u)),int((13-2*(i%3))*sc*(1-.45*u)),(226,240,246),-1,cv2.LINE_AA)
    cv2.addWeighted(o,.85*(1-u),f,1-.85*(1-u),0,f)
def mkA():   # Up, up, up!
    C=cells(1.55); b=bg1(); p=mk1.__globals__['Pup'](1,[('aL',(690,430),[(500,330),(620,340),(720,410),(690,490),(560,440)]),('aR',(865,420),[(850,390),(940,310),(1030,320),(1010,400),(880,480)]),('lL',(655,590),[(480,540),(650,540),(650,680),(490,700)]),('lR',(800,690),[(760,690),(930,660),(950,830),(780,830)]),('tail',(890,620),[(885,500),(930,390),(1120,400),(1110,680),(885,690)]),('head',(775,410),[(370,0),(1110,0),(1110,410),(860,390),(700,405),(370,440)])],eyes=[(697,279,18),(857,226,16)])
    top0=b.shape[0]-H; gy=700; S0=.6; hops=[(S0,.34,70),(S0+.40,.34,130),(S0+.74,.9,900)]; cut=S0+1.12
    def f(t):
        if t<cut:
            y=0;k=15
            for a,d,h in hops:
                if a-.12<t<a: k=8
                u=(t-a)/d
                if 0<=u<1:
                    y=h*4*u*(1-u) if h<500 else h*u; k=9 if u<.3 else (11 if h>500 or u<.7 else 12)
                if d<.5 and 0<=t-a-d<.05: k=13
            cam=max(0,y-260); fr=b[int(top0-cam):int(top0-cam)+H].copy()
            shadow(fr,576,gy+6+cam,92*(1-min(.6,y/300)),12,.36*(1-min(.8,y/260))); put(fr,C[k],576,gy-y+cam,base=foot(C[15])); 
            for a,d,h in hops[1:]: puffs(fr,576,gy+cam,(t-a)/.3,4,.8)
            return fr
        u=t-cut; e=1-(1-min(1,u/1.1))**3; top=int(560*(1-e)*.75); fr=b[top:top+H].copy(); w=sin(t*9)
        strokes(fr,[((250,700-160*k),(250,790-160*k),8) for k in range(1)]+[((330,640),(330,740),8),((860,620),(860,730),8)],.8*(1-min(1,u/.7)))
        p.draw(fr,{'aL':9*w,'aR':-9*w,'lL':12*sin(t*8),'lR':-10*sin(t*8),'tail':8*sin(t*6),'head':2.5*sin(t*4)},dx=0,dy=680*(1-e)+20+10*sin(t*2.4),piv=(800,800),blink=blinkat(t,[3.1]))
        return fr
    return f,4.4
def mkB():   # I run and run!
    C=cells(1.32); hero,_=mk2(); w=2400; far=u8(hills(w,H,[430])); nc,na=band(560,16,G2,w,.2); c1,c2=.6+1.12,4.1
    def wide(t,x,sp):
        off=560*t; fr=roll(far,off*.35).copy(); over(fr,roll(nc,off),roll(na,off))
        ph=(t*2.75)%1; k=int(ph*8)%8; up=abs(sin(ph*2*pi)); gy=668
        shadow(fr,x+8,gy+4,80-14*up,10,.36-.1*up)
        strokes(fr,[((x-250,gy-190),(x-165,gy-184),7),((x-235,gy-120),(x-150,gy-116),7),((x-255,gy-52),(x-190,gy-50),6)],.85*sp)
        put(fr,C[k],x,gy-20*up,rot=9,base=foot(C[15])); puffs(fr,x-70,gy,(ph*2)%1,3,.8); return fr
    def f(t):
        if t<c1: return wide(t,-160+760*ease(t/1.3),ease(seg(t,.5,.9)))
        if t<c2: return hero(t-c1+1.2 if t-c1+1.2<4.6 else 4.6)
        return wide(t,420+1050*seg(t,c2,c2+1.35)**1.5,1)
    return f,5.4
def mkC():   # Down, down, down! 화면은 멈춰 있고 Pip 만 세 번에 나눠 내려간다
    p=Pup(3,[('aL',(645,665),[(420,470),(560,470),(660,600),(650,690),(430,630)]),('aR',(835,610),[(820,560),(890,420),(1020,430),(1010,560),(860,650)]),
      ('tail',(600,800),[(250,530),(450,530),(560,680),(610,800),(560,860),(260,700)]),('head',(740,570),[(220,0),(1080,0),(1080,440),(880,430),(800,565),(620,570),(540,480),(220,570)])],eyes=[(622,424,24),(827,350,21)])
    oy=70; b=bg3()[oy:oy+H,:W].copy(); ST=(.5,1.42,2.24); S=.52; cx0,cx1=215,845
    def f(t):
        fr=b.copy(); s=sum(ease((t-a)/.62) for a in ST)/3; sp=min(1,sum(max(0,1-abs((t-a-.31)/.31)) for a in ST))
        cx=cx0+(cx1-cx0)*s; cy=150+.6*cx-oy+118*1.0; shadow(fr,cx,cy,105,10,.32,31)
        for k in range(3):
            q=(cx-150-26*k+30,cy-150+66*k); strokes(fr,[((q[0]-80*sp,q[1]-48*sp),q,7)],sp*.9)
        p.draw(fr,{'aL':-10*sin(t*8)*sp-4,'aR':10*sin(t*8)*sp,'tail':7*sin(t*7),'head':-3*sp+2*sin(t*3)},dx=cx-540,dy=cy-690+3*sin(t*22)*sp,sx=S,sy=S,piv=(720,920),blink=blinkat(t,[1.25,3.9])); return fr
    return f,4.6
def mkD():   # I sit down.
    I=sprite(B1('pip-pose-idle.png'),.535); b=bg4(); Z=.8; T=.6+.72
    p=g4()
    def f(t):
        fr=b.copy(); x,gy=570,741
        if t<T+.20:
            u=(t-T); hop=0; sy=1
            if u>-.22: hop=34*sin(pi*min(1,max(0,(u+.22)/.30))) if u<.08 else 0
            if u>.06: sy=1-.13*ease((u-.06)/.14)
            shadow(fr,x,gy-4,118-hop,13,.38-.004*hop); br=1+.008*sin(t*3); put(fr,I,x+4,gy-hop,sx=1+(1-sy)*.6,sy=sy*br,rot=1.2*sin(t*2.6)*(u<-.3))
        else:
            u=t-T-.20; q=np.exp(-u*5)*cos(u*17); st=1-.09*q; idle=ease(seg(u,.8,1.3))
            shadow(fr,x,gy-2,205,17,.36); 
            p.draw(fr,{'tail':9*sin(t*4.5),'head':3.5*sin(t*2.3)*idle,'fL':-5*sin(t*4.6)*idle,'fR':5*sin(t*4.6)*idle},dy=0,sx=Z*(1+(1-st)*.5),sy=Z*st,piv=(755,985),blink=blinkat(t,[T+.24,3.4]))
            puffs(fr,x,gy,u/.45,8,1.25)
        return fr
    return f,4.2
def g4(): return Pup(4,[('tail',(965,840),[(960,560),(1190,560),(1190,890),(985,850),(955,800)]),('head',(755,590),[(300,0),(1230,0),(1230,560),(960,575),(560,575),(300,560)]),('fL',(660,900),[(480,830),(690,830),(690,1010),(480,1010)]),('fR',(860,900),[(830,830),(1010,850),(1010,1010),(830,1010)])],eyes=[(664,437,24),(900,416,24)])
def shift(mk,a,d):
    f0,_=mk(); return (lambda t:f0(float(np.interp(t,a[0],a[1])))),d
def mkE(): return shift(mk5,([0,1.35,9],[0,.95,8.6]),6.0)
def mkF(): return shift(mk6,([0,2.1,4.05,12],[0,1.75,3.75,11.7]),7.4)
V2=[(mkA,.6),(mkB,.6),(mkC,.55),(mkD,.6),(mkE,.45),(mkF,.75)]
def render(mk,name):
    f,d=mk(); e=enc(name+'.tmp.mp4')
    for i in range(int(round(d*F))): e.stdin.write(cv2.cvtColor(f(i/F),cv2.COLOR_BGR2RGB).tobytes())
    e.stdin.close(); assert e.wait()==0; os.rename(name+'.tmp.mp4',name+'.mp4')
def still(mk,name,ts):
    f,_=mk(); fs=[cv2.resize(f(t),(480,320)) for t in ts]; cv2.imwrite(name,np.vstack([np.hstack(fs[i:i+5]) for i in range(0,len(fs),5)]))
if __name__=='__main__':
    n=int(sys.argv[2])-1
    if sys.argv[1]=='still': still(V2[n][0],f'v{n+1}.jpg',[float(x) for x in sys.argv[3].split(',')])
    else: render(V2[n][0],f'v2s{n+1}')
