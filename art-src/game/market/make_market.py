# 가게와 부엌 부품 그림 만들기 — 종이를 오려 겹친 모양을 코드로 그린다(생성 AI·외부 자산 없음). 종이 도구는 ../castle, 색과 기본 도형은 ../machine 의 것을 쓴다.
# 돌리기: STORY_DIR=… python make_market.py <out dir>
import os,sys
_h=os.path.dirname(os.path.abspath(__file__)); _m=next(p for p in (_h+'/../machine/make_machine.py',_h+'/make_machine.py') if os.path.exists(p))
_src=open(_m,encoding='utf8').read(); exec(_src.split('\nART=dict(')[0]); exec(_src[_src.index('class Big(Art)'):_src.index('\nb=Big(')])
CLAY,CLAY2,CLAY3=0xF0D6B4,0xE2BD92,0xD6A878; WARM=0x5A3428; WOODC,WOODD=0xC98A4B,0xA96F38
def dome(x,y,w,h): # 둥근 화덕 윤곽
    def d(c): c.move_to(x,y+h); c.line_to(x,y+h*.52); c.curve_to(x,y+h*.10,x+w*.22,y,x+w/2,y); c.curve_to(x+w*.78,y,x+w,y+h*.10,x+w,y+h*.52); c.line_to(x+w,y+h); c.close_path()
    return d
def oven():
    a=Art(430,390); a.paper(rr(268,-4,64,110,8),CLAY3); a.paper(rr(258,-8,84,24,7),CORAL,sh=.22)
    a.paper(dome(6,40,418,352),CLAY,shade=.16)
    m=a.mask(dome(6,40,418,352))
    for i,(x,y,w,h) in enumerate(((44,214,50,24),(30,270,44,24),(52,320,40,22),(336,206,54,24),(352,262,46,24),(338,318,44,22),(120,88,50,22),(286,112,46,22),(196,66,44,18))): a.paper(rr(x,y,w,h,7),CLAY2 if i%2 else 0xE9CAA2,shade=.05,sh=.1,rim=12,dy=1.2,blur=1.4,clip=m)
    a.paper(arch(96,146,238,226),CORAL,sh=.26); a.paper(arch(114,164,202,208),0x3E2621,shade=.3,sh=0,rim=-12)
    a.paper(rr(-6,364,442,30,9),CORAL2,sh=.3); a.paper(many(*[circ(30+k*61.6,379,6) for k in range(7)]),GOLD,sh=.14,rim=10); return a
def door(): # 아래를 축으로 여닫는다
    a=Art(202,208); a.paper(arch(0,0,202,210),WOODC); m=a.mask(arch(0,0,202,210))
    for k in range(4): a.dark(rr(40*(k+1),0,2,210,0),.24,.6,clip=m)
    a.paper(rr(0,150,202,16,3),WOODD,sh=.2,clip=m); a.paper(rr(66,54,70,20,9),NAVY,sh=.3); return a
def heat(): # 덜 닫힌 문 사이의 불빛
    a=Art(202,208); a.paper(arch(0,0,202,210),0xFFB24A,shade=-.3,rim=0); a.paper(many(poly((24,210),(48,120),(70,210)),poly((66,210),(100,86),(134,210)),poly((130,210),(156,128),(180,210))),0xFFE07A,sh=0,rim=8); return a
def tin(): a=Art(176,58); a.paper(poly((0,8),(176,8),(156,60),(20,60)),TEAL); a.paper(rr(-6,0,188,16,8),TEAL3,sh=.2); return a
def dough(): 
    a=Art(150,84)
    def d(c): c.move_to(0,86); c.curve_to(-4,40,24,30,42,30); c.curve_to(52,4,96,2,108,28); c.curve_to(134,28,154,48,150,86); c.close_path()
    a.paper(d,0xFBEBC8,shade=.12); a.paper(circ(60,34,7),0xFFF8E6,sh=0,rim=4); return a
def scaleb(): # 저울 몸통과 눈금판(숫자 없음)
    a=Art(300,196); a.paper(poly((44,0),(256,0),(300,198),(0,198)),TEAL,shade=.16); a.paper(poly((56,12),(244,12),(280,182),(20,182)),TEAL2,sh=.16)
    a.paper(circ(150,100,82),GOLD,sh=.3); a.paper(circ(150,100,72),CREAM,sh=.14,shade=.05); a.paper(rr(-8,184,316,22,8),CORAL2,sh=.3); return a
def needle(): a=Art(18,66); a.paper(poly((9,0),(17,62),(1,62)),CORAL,sh=.3); return a
def cap(): a=Art(26,26); a.paper(circ(13,13,12),NAVY); a.paper(circ(10,10,4),0x7F98AD,sh=0,rim=4); return a
def dot(on): return lambda:(lambda a:(a.paper(circ(12,12,11),CORAL if on else 0xD9CDB8,shade=.08),a.paper(circ(9,9,3.4),0xFBC0B2 if on else 0xEAE1D0,sh=0,rim=3),a)[2])(Art(24,24,5))
def pan(): a=Art(560,40); a.paper(poly((0,0),(560,0),(526,42),(34,42)),CARD); a.paper(rr(-8,-2,576,15,7),CARD3,sh=.22); return a
def post(): a=Art(46,74); a.paper(rr(6,0,34,78,4),CARD2); return a
def basketb(): a=Art(210,40); a.paper(lambda c:(c.save(),c.translate(105,20),c.scale(105,18),c.arc(0,0,1,0,2*pi),c.restore()),WOODD,shade=.3); return a
def basketf():
    a=Art(210,112); f=poly((0,6),(210,6),(186,114),(24,114)); a.paper(f,WOODC); m=a.mask(f)
    for r in range(4):
        for k in range(8): a.paper(rr(-6+k*29+(14 if r%2 else 0),14+r*25,26,20,5),0xDDA45F if (k+r)%2 else 0xD0934E,sh=.16,shade=.06,rim=14,dy=1.4,blur=1.6,clip=m)
    a.paper(rr(-6,-2,222,18,9),0xE3B06E,sh=.28); return a
ART=dict(oven=oven,door=door,heat=heat,tin=tin,dough=dough,scaleBody=scaleb,needle=needle,cap=cap,dotOff=dot(0),dotOn=dot(1),pan=pan,post=post,basketBack=basketb,basketFront=basketf,bitA=bit(0xFFD34E),bitB=bit(0x7AD3C8),bitC=bit(0xF08FA6),puff=puff)
src=open(_c,encoding='utf8').read(); exec(src[src.index('def bleed(im)'):src.index('\nitems=[]')]); exec(src[src.index('def glow()'):src.index('\ndef blob')])
items=[]
for k,f in ART.items(): a=f(); items.append((k,bleed(a.img()),a.pad))
items.append(('glow',glow(),0)); items.sort(key=lambda t:-t[1].shape[0]); AW=1536; x=y=rowh=0; pos={}; place=[]
for k,im,pad in items:
    H_,W_=im.shape[:2]
    if x+W_>AW: x=0; y+=rowh+4; rowh=0
    place.append((im,x,y)); pos[k]=dict(x=x,y=y,w=W_,h=H_,pad=pad); x+=W_+4; rowh=max(rowh,H_)
AH=y+rowh; at=np.zeros((AH,AW,4),np.uint8)
for im,x,y in place: at[y:y+im.shape[0],x:x+im.shape[1]]=im
wr=lambda n,im,q:cv2.imwrite(f'{OUT}/{n}.webp',cv2.cvtColor(im,cv2.COLOR_RGBA2BGRA if im.shape[2]==4 else cv2.COLOR_RGB2BGR),[cv2.IMWRITE_WEBP_QUALITY,q])
wr('market-atlas',at,88); json.dump(dict(scale=S,width=AW,height=AH,frames=pos),open(f'{OUT}/market-atlas.json','w'),indent=0)
fin=lambda n,b:wr(n,np.clip(b.rgb,0,255).astype(np.uint8),86)
def counter(b,top,face,edge): b.paper(rr(-20,558,1540,400,0),top,shade=.10,sh=.3,dy=-4); b.paper(rr(-20,664,1540,300,0),face,shade=.25,sh=0); b.paper(rr(-20,650,1540,26,8),edge,sh=.25)
# 부엌(1500×900, 탁자 윗선 558)
b=Big(1500,900); b.paper(rr(-20,-20,1540,960,0),0xCFE3DC,shade=.08)
b.paper(rr(-20,360,1540,210,0),0xE9F0E4,sh=.14,shade=.04)
for r in range(3):
    for k in range(20): b.paper(rr(-8+k*78-(39 if r%2 else 0),368+r*64,72,58,6),(0xF4F3E6,0xDCEBE2,0xF7E3CF)[(k*2+r)%3 if (k+r)%4==0 else 0],shade=.03,sh=.07,rim=8,dy=1,blur=1.4)
b.paper(rr(120,96,250,190,12),0xB98652,sh=.24); b.paper(rr(134,110,222,162,6),0xBFE3F2,sh=0,shade=-.1); b.paper(lambda c:(c.save(),c.translate(300,290),c.scale(120,62),c.arc(0,0,1,0,2*pi),c.restore()),0xA9CF8E,sh=0,clip=b.mask(rr(134,110,222,162,6))); b.paper(many(rr(240,110,10,162,0),rr(134,186,222,10,0)),0xB98652,sh=.16)
b.paper(poly((112,92),(190,92),(150,200),(112,214)),0xF3B7A2,sh=.24); b.paper(poly((378,92),(300,92),(340,200),(378,214)),0xF3B7A2,sh=.24); b.paper(rr(100,82,290,16,7),0xB98652,sh=.24)
b.paper(rr(1010,110,400,12,6),0xB98652,sh=.24)
for x,r,c in ((1070,42,0xE7A06B),(1180,34,0x8FBDB4),(1275,48,0xE8A79B)): b.paper(rr(x-6,116,12,84,5),0x7E99A4,sh=.2); b.paper(circ(x,200+r-8,r),c,sh=.24); b.paper(circ(x,200+r-8,r*.72),c,sh=.10,shade=.2,rim=-10)
b.paper(rr(1348,116,10,120,5),0xC98A4B,sh=.2); b.paper(circ(1353,244,20),0xC98A4B,sh=.2)
counter(b,0xE2B27A,0xC08A52,0xF0C794)
for k in range(8): b.paper(rr(30+k*190,694,160,230,12),0xCC9860,sh=.16,shade=.12); b.paper(circ(30+k*190+80,724,9),0xF6C445,sh=.24)
fin('kitchen-bg',b)
# 시장(1500×900, 판매대 윗선 558)
b=Big(1500,900); b.paper(rr(-20,-20,1540,960,0),0xBFE3F0,shade=-.12)
hill=lambda x,y,w,h:(lambda c:(c.save(),c.translate(x,y),c.scale(w,h),c.arc(0,0,1,0,2*pi),c.restore()))
b.paper(many(hill(200,600,420,170),hill(1240,610,460,190)),0xC4DDB4,sh=.10,shade=.05); b.paper(hill(760,640,620,180),0xA9CE95,sh=.14,shade=.06)
for x,w,h,c,rf in ((250,120,110,0xF5E2C4,0xE58E77),(1150,140,126,0xF7EBD3,0x8FBDB4)): b.paper(rr(x,558-h-26,w,h+40,4),c,sh=.18); b.paper(poly((x-16,558-h-20),(x+w/2,558-h-86),(x+w+16,558-h-20)),rf,sh=.24); b.paper(arch(x+w/2-15,558-66,30,60),0xB98652,sh=.12); b.paper(rr(x+16,558-h-2,22,22,3),0xFFE9A8,sh=.1)
b.paper(many(rr(86,120,26,460,4),rr(1388,120,26,460,4)),0xC98A4B,sh=.22)
def scal(k,y1): # 차양 한 줄: 아래가 둥글다
    x=30+k*96; return lambda c:(c.move_to(x,-10),c.line_to(x+96,-10),c.line_to(x+96,y1),c.arc(x+48,y1,48,0,pi),c.close_path())
b.paper(many(*[scal(k,112) for k in range(0,15,2)]),0xF0806A,sh=.26,shade=.10); b.paper(many(*[scal(k,112) for k in range(1,15,2)]),0xFFF6E2,sh=.26,shade=.08)
b.paper(rr(14,-20,1472,40,8),0xD9634F,sh=.25)
counter(b,0xE2B27A,0xC98A4B,0xF0C794)
for k in range(9): b.dark(rr(k*180+40,676,2.4,240,0),.25,.8)
fin('market-bg',b)
v=np.full((AH,AW,3),(150,120,170),np.uint8); al=at[...,3:]/255
if os.path.isdir('/home/claude/gate'): cv2.imwrite('/home/claude/gate/q.jpg',np.vstack([(at[...,2::-1]*al+v*(1-al)).astype(np.uint8)]+[cv2.resize(cv2.imread(f'{OUT}/{n}.webp'),(1536,922)) for n in ('kitchen-bg','market-bg')]))
print(AW,AH,{f:os.path.getsize(f'{OUT}/{f}') for f in os.listdir(OUT)})
