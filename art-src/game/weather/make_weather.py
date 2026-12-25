# 날씨 무대 그림 만들기 — 종이를 오려 겹친 모양을 코드로 그린다(생성 AI·외부 자산 없음). 종이 도구는 ../castle, 기본 도형은 ../machine 의 것을 쓴다.
# 돌리기: STORY_DIR=… python make_weather.py <out dir>
import os,sys
_h=os.path.dirname(os.path.abspath(__file__)); _m=next(p for p in (_h+'/../machine/make_machine.py',_h+'/make_machine.py') if os.path.exists(p))
_src=open(_m,encoding='utf8').read(); exec(_src.split('\nART=dict(')[0]); exec(_src[_src.index('class Big(Art)'):_src.index('\nb=Big(')])
ell=lambda x,y,w,h:(lambda c:(c.save(),c.translate(x,y),c.scale(w,h),c.new_sub_path(),c.arc(0,0,1,0,2*pi),c.restore()))
def cloud(c1,c2,c3):
    def f():
        a=Art(420,200); P=((70,118,62),(150,84,76),(246,72,72),(334,110,66)); base=rr(20,104,384,80,40)
        a.paper(many(*[circ(x,y+18,r) for x,y,r in P],rr(12,118,398,78,39)),c3); a.paper(many(*[circ(x,y,r) for x,y,r in P],base),c2,sh=.2); a.paper(many(circ(118,104,46),circ(200,84,54),circ(290,104,44),rr(84,104,250,46,23)),c1,sh=.16); return a
    return f
def drop(): a=Art(26,38,5); a.paper(lambda c:(c.move_to(13,0),c.curve_to(16,10,26,18,25,26),c.curve_to(24,34,18,38,13,38),c.curve_to(8,38,2,34,1,26),c.curve_to(0,18,10,10,13,0),c.close_path()),0x3F8FD0,rim=26); a.paper(ell(9,26,3,6),0x9CCBEF,sh=0,rim=4); return a
def flake():
    a=Art(60,60,5)
    def d(c):
        for k in range(6):
            c.save(); c.translate(30,30); c.rotate(k*pi/3); rr(-3,-28,6,29,2.5)(c)
            for y,l in ((-20,9),(-12,7)):
                for s in (1,-1): c.save(); c.translate(0,y); c.rotate(s*pi/3.2); rr(-2.2,-l-1,4.4,l+2,2)(c); c.restore()
            c.restore()
    a.paper(d,0xFFFFFF,shade=.06,rim=8); return a
def umbrella():
    a=Art(300,250); a.paper(rr(145,40,10,176,4),WOODH); a.paper(lambda c:(c.set_fill_rule(C.FILL_RULE_EVEN_ODD) if 0 else None,c.move_to(145,206),c.line_to(155,206),c.line_to(155,222),c.curve_to(155,236,177,236,177,222),c.line_to(187,222),c.curve_to(187,250,145,250,145,222),c.close_path()),WOODH,sh=.1)
    def seg(i):
        x0,x1=[(0,76),(76,150),(150,224),(224,300)][i]
        return lambda c:(c.move_to(150,6),c.curve_to(150+(x0-150)*.62,8,150+(x0-150)*.98,60,x0,128),c.curve_to(x0+(x1-x0)*.3,108,x0+(x1-x0)*.7,108,x1,128),c.curve_to(150+(x1-150)*.98,60,150+(x1-150)*.62,8,150,6),c.close_path())
    for i,col in enumerate((0xF0806A,0xFFF3DC,0xF0806A,0xFFF3DC)): a.paper(seg(i),col,sh=.14)
    a.paper(rr(145,-6,10,16,4),GOLD,sh=.2); return a
WOODH=0xB9773A
def stem(): a=Art(60,96); a.paper(rr(27,0,7,98,3),0x5FA046); a.paper(lambda c:(c.move_to(31,78),c.curve_to(8,76,2,58,0,48),c.curve_to(20,48,30,60,31,78),c.close_path()),0x7DB94F,sh=.15); a.paper(lambda c:(c.move_to(31,62),c.curve_to(50,60,58,44,60,34),c.curve_to(42,34,32,46,31,62),c.close_path()),0x7DB94F,sh=.15); return a
def bloom(col,col2):
    def f():
        a=Art(92,92)
        for k in range(8): t=k*pi/4; a.paper(lambda c,t=t:(c.save(),c.translate(46,46),c.rotate(t),c.scale(1,1),ell(0,-28,13,19)(c),c.restore()),col if k%2 else col2,sh=.14,dy=1.6,blur=2)
        a.paper(circ(46,46,14),GOLD,sh=.24); return a
    return f
def wheel(): # 바람개비: 접은 날개 넷
    a=Art(210,210)
    for k,(c1,c2) in enumerate(((0xF0806A,0xD9634F),(0xF6C445,0xDDA22B),(0x3FA7A0,0x2F8A86),(0x6FA8DC,0x4C84BC))):
        r=lambda g,k=k:(lambda c:(c.save(),c.translate(105,105),c.rotate(k*pi/2),g(c),c.restore()))
        a.paper(r(poly((0,0),(0,-100),(72,-72))),c1,sh=.22); a.paper(r(poly((0,0),(0,-100),(28,-66))),c2,sh=.18)
    a.paper(circ(105,105,12),CREAM,sh=.3); return a
def stick(): a=Art(16,300); a.paper(rr(2,0,12,302,5),WOODH); return a
def leaf(col): 
    def f(): a=Art(54,30,5); a.paper(lambda c:(c.move_to(0,17),c.curve_to(12,-4,38,-4,54,12),c.curve_to(40,34,14,34,0,17),c.close_path()),col); a.dark(rr(4,15,44,1.8,0),.25,.5); return a
    return f
def gust(): # 말린 바람 띠
    a=Art(260,80)
    def d(c):
        c.set_line_width(9); c.set_line_cap(C.LINE_CAP_ROUND); c.move_to(6,58); c.line_to(190,58); c.curve_to(250,58,252,8,212,8); c.curve_to(186,8,184,36,208,36)
    su=C.ImageSurface(C.FORMAT_A8,a.W,a.H); q=C.Context(su); q.scale(S,S); q.translate(a.pad,a.pad); d(q); q.stroke(); m0=np.frombuffer(bytes(su.get_data()),np.uint8).reshape(a.H,su.get_stride())[:,:a.W].astype(np.float32)/255
    keep=a.mask; a.mask=lambda draw:m0; a.paper(None,0xFFFFFF,shade=.05,rim=8); a.mask=keep; return a
def puddle(): a=Art(330,42); a.paper(ell(165,22,162,18),0x5FA9DA,shade=.2); a.paper(ell(150,17,96,7),0xA6D5F1,sh=0,rim=4); return a
def stump(): a=Art(250,96); a.paper(poly((14,16),(236,16),(250,98),(0,98)),0xA96F38,shade=.25); a.dark(many(*[rr(30+k*34,30,3,66,1) for k in range(7)]),.2,.8); a.paper(ell(125,18,115,17),0xE6BE86,sh=.2,shade=.05); a.dark(lambda c:(ell(125,18,70,9)(c)),.05,1); return a
puffw=lambda:(lambda a:(a.paper(circ(13,13,12),0xFFFFFF,shade=.04,rim=8),a)[1])(Art(26,26,3))
ART=dict(cloudWhite=cloud(0xFFFFFF,0xF3F6F8,0xDCE7EE),cloudGrey=cloud(0xA9BCCB,0x8FA6B8,0x7790A5),drop=drop,flake=flake,umbrella=umbrella,stem=stem,bloomA=bloom(0xF08FA6,0xF7B1C0),bloomB=bloom(0xFFFFFF,0xF4E9DA),wheel=wheel,stick=stick,leafA=leaf(0xE58E3A),leafB=leaf(0xF0B53C),leafC=leaf(0x7DB94F),gust=gust,puddle=puddle,stump=stump,puff=puffw)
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
wr('weather-atlas',at,88); json.dump(dict(scale=S,width=AW,height=AH,frames=pos),open(f'{OUT}/weather-atlas.json','w'),indent=0)
# 하늘(1500×900)과 앞 들판(같은 자리에 겹치는 투명 그림, 땅 윗선 558). 해·달은 둘 사이에서 뜬다
b=Big(1500,900); b.paper(rr(-20,-20,1540,960,0),0xA9DBF3,shade=-.16); b.paper(many(ell(260,640,520,190),ell(1230,650,560,220)),0xCFE8DF,sh=.08,shade=.04)
wr('sky-bg',np.clip(b.rgb,0,255).astype(np.uint8),86)
def field(name,hill,top,low,tuft1,tuft2,crown,crown2):
    b=Big(1500,900); b.paper(many(ell(330,640,520,150),ell(1180,650,560,170)),hill,sh=.0,shade=.06)
    for x,y,k in ((206,520,1),(1322,512,1.15),(1240,528,.8)): b.paper(rr(x-7*k,y-10,14*k,60*k,4),0xB07A45,sh=.16); b.paper(many(circ(x,y-50*k,40*k),circ(x-28*k,y-24*k,30*k),circ(x+28*k,y-24*k,30*k)),crown,sh=.2); b.paper(circ(x-8*k,y-52*k,22*k),crown2,sh=.1)
    b.paper(ell(750,1010,1300,456),top,sh=.16,shade=.10); b.paper(ell(750,1060,1300,400),low,sh=.14,shade=.18 if name=='field' else .10)
    for i in range(34): gx=20+i*45; gy=640+((i*73)%220); b.paper(poly((gx,gy),(gx+5,gy-17),(gx+9,gy),(gx+15,gy-13),(gx+17,gy)),tuft1 if i%2 else tuft2,sh=.06,rim=8,dy=1,blur=1)
    g=np.dstack([np.clip(np.where(b.a[...,None]>.003,b.rgb,0),0,255),b.a*255]).round().astype(np.uint8); wr(name,bleed(g)[380:],86)
field('field',0xB3D79B,0x8CC63F,0x7DB636,0x6BA32C,0x97CE4C,0x7DB96B,0x95CB7E)
field('field-snow',0xEAF2F6,0xFFFFFF,0xF4F8FB,0x9DBBA0,0xD9E6EC,0xF1F6F8,0xFFFFFF)
v=np.full((AH,AW,3),(150,120,170),np.uint8); al=at[...,3:]/255
if os.path.isdir('/home/claude/gate'): sk=cv2.imread(f'{OUT}/sky-bg.webp').astype(float); f=cv2.imread(f'{OUT}/field.webp',-1); q=f[...,3:]/255; sk[380:]=sk[380:]*(1-q)+f[...,:3]*q; cv2.imwrite('/home/claude/gate/q.jpg',np.vstack([(at[...,2::-1]*al+v*(1-al)).astype(np.uint8),cv2.resize(sk.astype(np.uint8),(1536,922))]))
print(AW,AH,{f:os.path.getsize(f'{OUT}/{f}') for f in os.listdir(OUT)})
