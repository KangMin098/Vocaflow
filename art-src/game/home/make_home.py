# 먹을 것과 집·정원 무대의 그림 — 종이를 오려 겹친 모양을 코드로 그린다(생성 AI·외부 자산 없음). 종이 도구는 ../castle, 색과 기본 도형은 ../machine 의 것을 쓴다.
# 달걀 빛깔 · 우유병 · 파란 물병과 그릇 · 파란 바둑무늬 이불 · 둥근 나무는 앱의 낱말 그림(egg · milk · water · rice · bed · tree)에 맞췄다.
# 돌리기: STORY_DIR=… python make_home.py <out dir>
import os,sys
_h=os.path.dirname(os.path.abspath(__file__)); _m=next(p for p in (_h+'/../machine/make_machine.py',_h+'/make_machine.py') if os.path.exists(p))
_src=open(_m,encoding='utf8').read(); exec(_src.split('\nART=dict(')[0])
ell=lambda x,y,w,h,t=0:(lambda c:(c.save(),c.translate(x,y),c.rotate(t),c.scale(w,h),c.new_sub_path(),c.arc(0,0,1,0,2*pi),c.restore()))
SHELL=0xFBEBD0; BLUE,BLUE2,BLUE3=0x2F7FD6,0x2568B8,0x7DC0EA; WOODA,WOODB,WOODC=0xDD9A4A,0xC98238,0xEBB26A; LEAF=(0x4F9A3A,0x67B345,0x86C957)
eggd=lambda c:(c.move_to(75,0),c.curve_to(118,0,150,62,150,112),c.curve_to(150,160,116,190,75,190),c.curve_to(34,190,0,160,0,112),c.curve_to(0,62,32,0,75,0),c.close_path())
zig=[(-6,104),(22,84),(44,110),(68,84),(92,110),(114,84),(134,108),(158,90)]
def egg(): a=Art(150,190); a.paper(eggd,SHELL,shade=.14); a.paper(ell(50,60,13,24),0xFFFAEE,sh=0,shade=0,rim=2); return a
def shelltop(): a=Art(150,190); m=a.mask(poly((-9,-9),(159,-9),*zig[::-1])); a.paper(eggd,SHELL,shade=.14,clip=m); a.paper(ell(50,60,13,24),0xFFFAEE,sh=0,shade=0,rim=2,clip=m); return a
def shellbot(): a=Art(150,190); m=a.mask(poly(*zig,(159,199),(-9,199))); a.paper(eggd,SHELL,shade=.14,clip=m); return a
def yolk(): a=Art(110,70); a.paper(ell(55,38,54,30),0xFFFDF6,shade=.06); a.paper(ell(55,30,27,23),0xFFB92E,sh=.14,shade=.12); a.paper(ell(47,22,7,5),0xFFE39A,sh=0,rim=3); return a
def pan():
    a=Art(420,110); a.paper(rr(290,22,130,20,9),WOODB,sh=.2); a.paper(lambda c:(c.move_to(6,20),c.line_to(306,20),c.curve_to(302,74,282,104,240,106),c.line_to(72,106),c.curve_to(30,104,10,74,6,20),c.close_path()),0x4C5568,shade=.2)
    a.paper(ell(156,20,156,20),0x6C7689,sh=.2,shade=.04); a.paper(ell(156,22,140,14),0x3C4354,sh=0,shade=.04); return a
def fried():
    a=Art(250,120); a.paper(lambda c:(c.move_to(20,66),c.curve_to(-14,30,40,2,82,16),c.curve_to(112,-6,170,-2,184,18),c.curve_to(236,10,266,54,232,80),c.curve_to(214,116,150,104,126,112),c.curve_to(84,128,40,108,20,66),c.close_path()),0xFFFDF6,shade=.08); a.paper(ell(128,56,46,34),0xFFB92E,shade=.16,sh=.22); a.paper(ell(112,42,11,8),0xFFE39A,sh=0,rim=3); return a
def bottle():
    a=Art(120,250); a.paper(lambda c:(c.move_to(38,14),c.line_to(82,14),c.line_to(82,58),c.curve_to(84,86,118,88,118,124),c.line_to(118,236),c.curve_to(118,250,104,252,60,252),c.curve_to(16,252,2,250,2,236),c.line_to(2,124),c.curve_to(2,88,36,86,38,58),c.close_path()),0xFFFBF2,shade=.12)
    q=a.a.copy(); a.paper(rr(-2,116,124,96,3),0xFFFFFF,sh=.12,clip=q); m=q*a.mask(rr(-2,116,124,96,0))
    for d in (ell(20,140,30,20),ell(96,150,30,22),ell(56,192,30,18)): a.paper(d,BLUE,sh=.1,clip=m)
    a.paper(rr(32,4,56,16,6),0xF1E8DA,sh=.18); return a
def jug():
    a=Art(230,210); a.paper(lambda c:(c.new_sub_path(),c.arc(168,92,54,-1.75,1.75),c.arc_negative(168,92,32,1.7,-1.7),c.close_path()),BLUE2,shade=.1)
    a.paper(lambda c:(c.move_to(0,6),c.line_to(158,6),c.curve_to(150,44,186,96,178,146),c.curve_to(172,196,140,208,104,208),c.curve_to(64,208,34,196,30,146),c.curve_to(26,100,46,60,0,6),c.close_path()),BLUE,shade=.18); a.paper(ell(84,8,74,9),0x1D4F92,sh=0,shade=.04); return a
def sack(): # 쌀자루(왼쪽 위 귀로 쏟는다)
    a=Art(170,220); a.paper(lambda c:(c.move_to(8,10),c.line_to(158,10),c.curve_to(150,40,170,90,168,150),c.curve_to(168,206,150,220,86,220),c.curve_to(22,220,2,206,2,150),c.curve_to(2,90,20,40,8,10),c.close_path()),0xD9B27C,shade=.16); a.paper(rr(2,4,164,20,6),0xE8C796,sh=.18)
    a.paper(ell(86,132,46,46),0xF7EBD2,sh=.12); [a.paper(ell(x,y,19,8.5,t),0xFFFFFF,shade=.06,sh=.3) for x,y,t in ((62,122,-.5),(92,112,.3),(112,134,-.7),(78,146,.2),(104,154,.5))]; return a
gls=lambda c:(c.move_to(0,0),c.line_to(170,0),c.line_to(152,218),c.curve_to(150,230,140,232,85,232),c.curve_to(30,232,20,230,18,218),c.close_path())
def glassb(): a=Art(170,232); a.paper(gls,0xE3F1F6,shade=.06); a.a*=.72; return a
def glassf(): # 앞면: 테두리와 빛줄만
    a=Art(170,232); inn=a.mask(lambda c:(c.move_to(7,7),c.line_to(163,7),c.line_to(145,214),c.curve_to(140,222,132,222,85,222),c.curve_to(38,222,30,222,25,214),c.close_path())); a.paper(gls,0xFFFFFF,shade=.04,clip=1-inn); a.paper(poly((26,26),(44,26),(50,190),(40,190)),0xFFFFFF,sh=0,rim=0); a.a*=.86; return a
def fill(): a=Art(170,232); a.paper(gls,0xFFFFFF,shade=.10,sh=0); return a # 담긴 것(색은 화면이 입힌다)
def bowl():
    a=Art(300,150); a.paper(rr(96,128,108,22,8),BLUE2); a.paper(lambda c:(c.move_to(0,4),c.line_to(300,4),c.curve_to(292,92,228,140,150,140),c.curve_to(72,140,8,92,0,4),c.close_path()),BLUE,shade=.2,sh=.2); a.paper(rr(-4,-4,308,18,9),BLUE3,sh=.22); return a
def grains(a,seed,n,w,h): # 낟알을 겹쳐 붙인다
    r=np.random.default_rng(seed); q=a.a.copy()
    for k in range(n): a.paper(ell(r.uniform(5,w-5),r.uniform(6,h-4),16,7,r.uniform(-1.2,1.2)),0xFFFFFF,shade=.04,sh=.2,rim=8,dy=1.2,blur=1.3,clip=q)
    return a
def mound(): a=Art(270,120); a.paper(lambda c:(c.move_to(0,122),c.curve_to(14,50,70,2,135,2),c.curve_to(200,2,256,50,270,122),c.close_path()),0xF4EEE2,shade=.1); return grains(a,7,130,270,122)
def grain_(): a=Art(26,13,5); a.paper(ell(13,6.5,12.5,6),0xFFFFFF,shade=.08); return a
def ball(): a=Art(76,58,6); a.paper(ell(38,29,37,28),0xFBF7EE,shade=.12); return grains(a,3,26,76,58)
def tray(): # 달걀판: 다섯 칸 두 줄
    a=Art(760,250); a.paper(rr(0,0,760,250,26),0xB9C3CC,shade=.12); a.paper(rr(12,12,736,226,20),0xA6B2BD,sh=.12,shade=.06)
    for r in range(2):
        for k in range(5): a.paper(ell(100+k*140,78+r*112,54,30),0x76838F,sh=0,shade=.16,rim=-12)
    return a
def lip(): # 칸 앞턱: 달걀 아래를 가린다
    a=Art(700,46); d=lambda c:(c.move_to(0,46),c.line_to(0,4),*[(c.curve_to(k*140+16,4,k*140+22,34,k*140+70,34),c.curve_to(k*140+118,34,k*140+124,4,k*140+140,4)) for k in range(5)],c.line_to(700,46),c.close_path()); a.paper(d,0xC9D2DA,shade=.12); return a
def steam():
    a=Art(40,120); a.paper(lambda c:(c.move_to(14,120),c.curve_to(-14,84,34,66,12,34),c.curve_to(4,20,10,8,20,0),c.curve_to(18,14,22,20,28,32),c.curve_to(46,68,6,84,26,120),c.close_path()),0xFFFFFF,shade=0,sh=0,rim=0); a.a*=.7; return a
# 침대: 옆에서 본 모양. 머리판 왼쪽, 발판 오른쪽
def bedhead(): a=Art(64,330); a.paper(rr(8,20,48,312,8),WOODA,shade=.14); a.paper(rr(16,60,32,150,6),WOODC,sh=.16); a.paper(circ(32,18,18),WOODB,sh=.24); return a
def bedfoot(): a=Art(60,220); a.paper(rr(8,20,44,202,8),WOODA,shade=.14); a.paper(circ(30,18,17),WOODB,sh=.24); return a
def rail(): a=Art(600,56); a.paper(rr(0,0,600,56,8),WOODB,shade=.14); a.paper(rr(14,10,572,14,5),WOODC,sh=.12); return a
def mattress(): a=Art(590,64); a.paper(rr(0,0,590,66,20),0xFFF8EA,shade=.12); a.dark(rr(10,34,570,2,0),.14,.8); return a
def pillow(): a=Art(180,86); a.paper(lambda c:(c.move_to(10,10),c.curve_to(60,-6,120,-6,170,10),c.curve_to(188,34,188,56,170,78),c.curve_to(120,92,60,92,10,78),c.curve_to(-8,56,-8,34,10,10),c.close_path()),0xFFFFFF,shade=.14); return a
def blanket(): # 바둑무늬 이불
    a=Art(420,190); a.paper(lambda c:(c.move_to(0,190),c.line_to(0,52),c.curve_to(10,14,40,6,90,8),c.curve_to(180,-6,300,0,380,14),c.curve_to(410,20,420,36,420,60),c.line_to(420,190),c.close_path()),BLUE,shade=.12); m=a.a.copy()
    for r in range(4):
        for k in range(8):
            if (r+k)%2: a.paper(rr(k*53,r*49-2,53,49,2),BLUE3 if r%2 else 0x9AD0F0,sh=.08,shade=.04,rim=10,clip=m)
    a.paper(rr(-4,30,30,164,10),0xFFFFFF,sh=.2); return a
# 나무 셋: 둥근 나무 · 뾰족한 나무 · 꽃나무
def trunk(): a=Art(150,300); a.paper(lambda c:(c.move_to(50,0),c.line_to(100,0),c.curve_to(98,150,104,250,150,302),c.line_to(0,302),c.curve_to(46,250,52,150,50,0),c.close_path()),0xB9763A,shade=.16); a.dark(many(rr(66,40,3,210,1),rr(84,80,3,170,1)),.24,.7); a.paper(poly((60,110),(8,56),(18,48),(72,86)),0xA8682F,sh=.12); a.paper(poly((90,90),(140,36),(148,46),(94,114)),0xA8682F,sh=.12); return a
def leafat(x,y,t,w=20): return lambda c:(c.save(),c.translate(x,y),c.rotate(t),c.move_to(-w,0),c.curve_to(-w*.4,-w*.65,w*.5,-w*.65,w,0),c.curve_to(w*.5,w*.65,-w*.4,w*.65,-w,0),c.close_path(),c.restore())
def crown(cols,dots=None):
    def f():
        a=Art(380,300); [a.paper(circ(*q),cols[i%3],sh=.16,shade=.12) for i,q in enumerate(((86,196,82),(294,196,82),(190,214,84),(120,104,82),(262,106,80),(190,76,74),(190,142,88)))]; q=a.a.copy(); r=np.random.default_rng(5)
        for k in range(34):
            x,y,t=r.uniform(20,360),r.uniform(14,280),r.uniform(0,6.28)
            if dots: a.paper(circ(x,y,9),dots[k%2],sh=.14,rim=8,clip=q)
            else: a.paper(leafat(x,y,t),cols[k%3] if k%4 else 0xA6DB6C,sh=.18,shade=.06,rim=12,dy=1.6,blur=1.8,clip=q)
        return a
    return f
def pine():
    a=Art(260,360)
    for y,w,h,k in ((190,260,170,0x2F7D4B),(100,212,160,0x3A9159),(8,160,150,0x4BA76A)): a.paper((lambda y,w,h:lambda c:(c.move_to(130,y),c.curve_to(150,y+h*.5,130+w*.36,y+h*.8,130+w/2,y+h),c.curve_to(150,y+h*.9,110,y+h*.9,130-w/2,y+h),c.curve_to(130-w*.36,y+h*.8,110,y+h*.5,130,y),c.close_path()))(y,w,h),k,shade=.16,sh=.24)
    return a
def leaf(): a=Art(42,26,5); a.paper(leafat(21,13,0,21),0x86C957); return a
FOOD=dict(egg=egg,shellTop=shelltop,shellBot=shellbot,yolk=yolk,pan=pan,fried=fried,bottle=bottle,jug=jug,sack=sack,glassBack=glassb,glassFront=glassf,fill=fill,bowl=bowl,mound=mound,grain=grain_,ball=ball,steam=steam,tray=tray,lip=lip)
HOME=dict(bedHead=bedhead,bedFoot=bedfoot,rail=rail,mattress=mattress,pillow=pillow,blanket=blanket,trunk=trunk,crownA=crown(LEAF),crownB=crown((0xF5A3BD,0xF9BCD0,0xEE8FAE),(0xFFFFFF,0xFFE3EC)),pine=pine,leaf=leaf)
src=open(_c,encoding='utf8').read(); exec(src[src.index('def bleed(im)'):src.index('\nitems=[]')])
def sheet(name,parts,AW):
    items=[]; x=y=rowh=0; pos={}; place=[]
    for k,f in parts.items(): a=f(); items.append((k,bleed(a.img()),a.pad))
    items.sort(key=lambda t:-t[1].shape[0])
    for k,im,pad in items:
        H_,W_=im.shape[:2]
        if x+W_>AW: x=0; y+=rowh+4; rowh=0
        place.append((im,x,y)); pos[k]=dict(x=x,y=y,w=W_,h=H_,pad=pad); x+=W_+4; rowh=max(rowh,H_)
    AH=y+rowh; at=np.zeros((AH,AW,4),np.uint8)
    for im,x,y in place: at[y:y+im.shape[0],x:x+im.shape[1]]=im
    cv2.imwrite(f'{OUT}/{name}-atlas.webp',cv2.cvtColor(at,cv2.COLOR_RGBA2BGRA),[cv2.IMWRITE_WEBP_QUALITY,88]); json.dump(dict(scale=S,width=AW,height=AH,frames=pos),open(f'{OUT}/{name}-atlas.json','w'),indent=0)
    print(name,AW,AH,os.path.getsize(f'{OUT}/{name}-atlas.webp'))
sheet('food',FOOD,1600); sheet('home',HOME,1700)
