# 동물 무대의 소품 — 종이를 오려 겹친 모양을 코드로 그린다(생성 AI·외부 자산 없음). 하늘과 들판은 날씨 무대의 것을 같이 쓴다. 동물은 앱의 낱말 그림이다.
# 돌리기: STORY_DIR=… python make_animals.py <out dir>
import os,sys
_h=os.path.dirname(os.path.abspath(__file__)); _m=next(p for p in (_h+'/../machine/make_machine.py',_h+'/make_machine.py') if os.path.exists(p))
_src=open(_m,encoding='utf8').read(); exec(_src.split('\nART=dict(')[0])
ell=lambda x,y,w,h:(lambda c:(c.save(),c.translate(x,y),c.scale(w,h),c.new_sub_path(),c.arc(0,0,1,0,2*pi),c.restore()))
WD,WD2=0xC98A4B,0xA96F38; RED,RED2=0xD9634F,0xB94A3A; ROCK,ROCK2,ROCK3=0xB9B4C4,0x9D97AC,0xCFCBD7
def fence():
    a=Art(300,130); a.paper(many(rr(0,36,300,18,5),rr(0,80,300,18,5)),0xF3E3C6,sh=.1)
    for x in (22,94,166,238): a.paper(poly((x,14),(x+20,-4),(x+40,14),(x+40,132),(x,132)),0xFFF6E2,sh=.22)
    return a
def barn():
    a=Art(320,330); a.paper(poly((20,130),(160,16),(300,130),(300,332),(20,332)),RED,shade=.14); m=a.mask(poly((20,130),(160,16),(300,130),(300,332),(20,332)))
    for k in range(8): a.dark(rr(50+k*36,20,2,320,0),.16,.6,clip=m)
    a.paper(many(poly((160,-6),(330,132),(310,152),(160,28)),poly((160,-6),(-10,132),(10,152),(160,28))),0xF3E3C6,sh=.28)
    a.paper(rr(88,176,144,160,5),0xFFF6E2,sh=.2); a.paper(rr(98,186,124,150,3),0x5A2B22,shade=.25,sh=0,rim=-10); a.paper(circ(160,104,24),0xFFF6E2,sh=.2); a.paper(circ(160,104,16),0x5A2B22,sh=0,rim=-8); return a
def hay():
    a=Art(190,118); a.paper(lambda c:(c.move_to(0,120),c.curve_to(6,40,60,0,98,4),c.curve_to(142,2,186,50,190,120),c.close_path()),0xF0C24E,shade=.2)
    m=a.mask(lambda c:(c.move_to(0,120),c.curve_to(6,40,60,0,98,4),c.curve_to(142,2,186,50,190,120),c.close_path()))
    for k in range(26): x=(k*47)%180; y=20+(k*31)%92; t=-.7+((k*13)%15)/10; a.paper((lambda x,y,t:(lambda c:(c.save(),c.translate(x,y),c.rotate(t),rr(0,0,34,4,2)(c),c.restore())))(x,y,t),0xFFDD7A if k%2 else 0xD9A233,sh=.1,dy=1,blur=1,rim=8,clip=m)
    return a
def tree():
    a=Art(420,520); a.paper(poly((176,230),(244,230),(262,522),(158,522)),WD,shade=.2); a.dark(many(rr(192,300,3,220,1),rr(222,270,3,250,1)),.18,.7)
    for x,y,r,c in ((210,120,128,0x5FA046),(92,190,92,0x5FA046),(326,186,94,0x5FA046),(150,96,84,0x7DB94F),(270,110,86,0x7DB94F),(208,196,88,0x7DB94F),(196,72,52,0x9ACF66)): a.paper(circ(x,y,r),c,sh=.2,shade=.12)
    return a
def pond(front):
    def f():
        a=Art(520,110)
        if not front: a.paper(ell(260,55,258,52),0x7DB636,shade=.05); a.paper(ell(260,55,240,42),0x3F8FD0,shade=.25,sh=0,rim=-12); a.paper(ell(260,50,190,24),0x5FA9DA,sh=0,rim=4)
        else:
            low=lambda dy:(lambda c:(c.save(),c.rectangle(-20,55,560,80),c.clip(),ell(260,55,240,42+dy)(c),c.restore()) if 0 else None)
            def half(w,h): return lambda c:(c.save(),c.translate(260,55),c.scale(w,h),c.new_sub_path(),c.arc(0,0,1,0,pi),c.restore(),c.close_path())
            a.paper(half(258,52),0x7DB636,shade=.05); a.paper(half(240,42),0x4F9DD6,shade=.05,sh=0,rim=0)
            for k in range(3): a.paper(ell(150+k*110,68+(k%2)*8,40,4),0xA6D5F1,sh=0,rim=4)
        return a
    return f
def cheese(bit_):
    def f():
        a=Art(150,104); a.paper(poly((0,52),(108,4),(150,40),(150,102),(0,102)),0xF6C445,shade=.12); a.paper(poly((0,52),(108,4),(150,40)),0xFFDD7A,sh=0,shade=.04)
        m=a.mask(poly((0,52),(150,40),(150,102),(0,102)))
        for x,y,r in ((42,78,11),(86,66,8),(120,84,12),(70,96,7)): a.paper(circ(x,y,r),0xDDA22B,sh=0,rim=-12,clip=m)
        if bit_:
            keep=np.ones((a.H,a.W),np.float32)
            for x,y,r in ((2,60,26),(8,92,26),(30,48,18)): keep*=1-a.mask(circ(x,y,r))
            a.a*=keep
        return a
    return f
def stump2(): # 구멍 난 그루터기: 생쥐 집
    a=Art(230,170); a.paper(poly((20,20),(210,20),(228,172),(2,172)),WD2,shade=.22); a.dark(many(*[rr(34+k*32,40,3,130,1) for k in range(6)]),.18,.8); a.paper(ell(115,22,98,18),0xE6BE86,sh=.2); a.paper(ell(115,22,58,10),0xD3A468,sh=0,rim=4); a.paper(arch(66,72,98,106),0x4A2C1C,shade=.2,sh=0,rim=-12); return a
def yarn():
    a=Art(110,110); a.paper(circ(55,55,53),0xF08FA6,shade=.16); m=a.mask(circ(55,55,53))
    for t in (-.6,.5): 
        for k in range(5): a.paper((lambda t,k:(lambda c:(c.save(),c.translate(55,55),c.rotate(t),c.scale(1,1),ell(0,-44+k*22,58,4)(c),c.restore())))(t,k),0xF7B1C0 if t<0 else 0xDB6E88,sh=.1,dy=1,blur=1,rim=8,clip=m)
    return a
def dogh():
    a=Art(300,280); a.paper(poly((36,112),(150,20),(264,112),(264,282),(36,282)),WD,shade=.14); m=a.mask(poly((36,112),(150,20),(264,112),(264,282),(36,282)))
    for k in range(5): a.dark(rr(36,120+k*34,230,2,0),.2,.6,clip=m)
    a.paper(many(poly((150,-6),(312,118),(292,142),(150,34)),poly((150,-6),(-12,118),(8,142),(150,34))),TEAL,sh=.28); a.paper(arch(86,124,128,162),0x4A2C1C,shade=.2,sh=.0,rim=-12); return a
def ball(): # 물방울무늬 공
    a=Art(74,74); a.paper(circ(37,37,36),0xF0913E,shade=.14); m=a.mask(circ(37,37,36)); a.paper(many(circ(20,24,8),circ(48,18,7),circ(58,44,8),circ(34,50,9),circ(10,48,6)),0xFFF0D2,sh=.10,dy=1,blur=1.4,clip=m); return a
def cave():
    d=lambda c:(c.move_to(-4,262),c.curve_to(0,150,40,60,120,30),c.curve_to(180,0,270,10,320,70),c.curve_to(372,120,384,200,386,262),c.close_path())
    a=Art(382,260); a.paper(d,ROCK,shade=.2); m=a.mask(d)
    for x,y,w,h,c in ((40,120,90,60,ROCK2),(150,30,110,50,ROCK3),(290,110,80,70,ROCK2),(20,200,60,60,ROCK3),(320,200,70,60,ROCK3)): a.paper(poly((x,y+h*.4),(x+w*.4,y),(x+w,y+h*.3),(x+w*.8,y+h),(x+w*.2,y+h*.9)),c,sh=.12,shade=.06,clip=m)
    a.paper(arch(100,72,184,196),0x3F3A4C,shade=.2,sh=0,rim=-14); a.paper(many(circ(70,34,16),circ(94,28,20),circ(118,34,15),rr(56,34,78,14,7)),0x7DB636,sh=.2); return a
def bush(): a=Art(230,140); a.paper(many(circ(60,84,56),circ(116,58,58),circ(174,84,54),rr(10,84,212,58,26)),0x5FA046,shade=.16); a.paper(many(circ(86,74,34),circ(142,66,36)),0x7DB94F,sh=.14); return a
def berry(): a=Art(30,30,4); a.paper(circ(15,16,13),0xC94A6A,rim=26); a.paper(circ(11,11,4),0xF2A6B8,sh=0,rim=4); return a
drop=lambda:(lambda a:(a.paper(lambda c:(c.move_to(13,0),c.curve_to(16,10,26,18,25,26),c.curve_to(24,34,18,38,13,38),c.curve_to(8,38,2,34,1,26),c.curve_to(0,18,10,10,13,0),c.close_path()),0x5FA9DA,rim=26),a)[1])(Art(26,38,5))
dust=lambda:(lambda a:(a.paper(circ(13,13,12),0xE9DCC0,rim=10),a)[1])(Art(26,26,3))
ART=dict(fence=fence,barn=barn,hay=hay,tree=tree,pondBack=pond(0),pondFront=pond(1),cheese=cheese(0),cheeseBit=cheese(1),stump=stump2,yarn=yarn,dogHouse=dogh,ball=ball,cave=cave,bush=bush,berry=berry,drop=drop,dust=dust,bitA=bit(0xFFD34E),bitB=bit(0x7AD3C8),bitC=bit(0xF08FA6))
src=open(_c,encoding='utf8').read(); exec(src[src.index('def bleed(im)'):src.index('\nitems=[]')])
items=[]
for k,f in ART.items(): a=f(); items.append((k,bleed(a.img()),a.pad))
items.sort(key=lambda t:-t[1].shape[0]); AW=2040; x=y=rowh=0; pos={}; place=[]
for k,im,pad in items:
    H_,W_=im.shape[:2]
    if x+W_>AW: x=0; y+=rowh+4; rowh=0
    place.append((im,x,y)); pos[k]=dict(x=x,y=y,w=W_,h=H_,pad=pad); x+=W_+4; rowh=max(rowh,H_)
AH=y+rowh; at=np.zeros((AH,AW,4),np.uint8)
for im,x,y in place: at[y:y+im.shape[0],x:x+im.shape[1]]=im
cv2.imwrite(f'{OUT}/animals-atlas.webp',cv2.cvtColor(at,cv2.COLOR_RGBA2BGRA),[cv2.IMWRITE_WEBP_QUALITY,88]); json.dump(dict(scale=S,width=AW,height=AH,frames=pos),open(f'{OUT}/animals-atlas.json','w'),indent=0)
v=np.full((AH,AW,3),(150,120,170),np.uint8); al=at[...,3:]/255
if os.path.isdir('/home/claude/gate'): cv2.imwrite('/home/claude/gate/q.jpg',(at[...,2::-1]*al+v*(1-al)).astype(np.uint8))
print(AW,AH,{f:os.path.getsize(f'{OUT}/{f}') for f in os.listdir(OUT)})
