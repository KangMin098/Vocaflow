# 글자 친구의 책상 무대 그림 — 종이를 오려 겹친 모양을 코드로 그린다(생성 AI·외부 자산 없음). 글자는 여기 없다: 화면이 진짜 글자로 얹는다.
# 돌리기: STORY_DIR=… python make_letters.py <out dir>
import os,sys
_h=os.path.dirname(os.path.abspath(__file__)); _m=next(p for p in (_h+'/../machine/make_machine.py',_h+'/make_machine.py') if os.path.exists(p))
_src=open(_m,encoding='utf8').read(); exec(_src.split('\nART=dict(')[0]); exec(_src[_src.index('class Big(Art)'):_src.index('\nb=Big(')])
def card(front):
    def f():
        a=Art(340,320); a.paper(rr(0,0,340,320,20),0xFFFFFF if front else CORAL,shade=.05)
        if front: a.paper(rr(16,16,308,288,12),0xFFF4DA,sh=.10,shade=.04)
        else:
            a.paper(rr(16,16,308,288,12),0xF6A594,sh=.12); m=a.mask(rr(16,16,308,288,12))
            for r in range(4):
                for k in range(4): a.paper(circ(62+k*72,56+r*70,13 if (k+r)%2 else 9),0xFFE3DA,sh=.10,dy=1.2,blur=1.4,clip=m)
        return a
    return f
def peg(): a=Art(26,64); a.paper(rr(0,0,26,64,6),0xE3B06E); a.paper(rr(11,2,4,60,1),0xB9773A,sh=0); a.paper(rr(-2,20,30,9,4),0x8FA6B8,sh=.2); return a
puff_=puff
ART=dict(cardFront=card(1),cardBack=card(0),peg=peg,bitA=bit(0xFFD34E),bitB=bit(0x7AD3C8),bitC=bit(0xF08FA6),puff=puff)
src=open(_c,encoding='utf8').read(); exec(src[src.index('def bleed(im)'):src.index('\nitems=[]')]); exec(src[src.index('def glow()'):src.index('\ndef blob')])
items=[]
for k,f in ART.items(): a=f(); items.append((k,bleed(a.img()),a.pad))
items.append(('glow',glow(),0)); items.sort(key=lambda t:-t[1].shape[0]); AW=1400; x=y=rowh=0; pos={}; place=[]
for k,im,pad in items:
    H_,W_=im.shape[:2]
    if x+W_>AW: x=0; y+=rowh+4; rowh=0
    place.append((im,x,y)); pos[k]=dict(x=x,y=y,w=W_,h=H_,pad=pad); x+=W_+4; rowh=max(rowh,H_)
AH=y+rowh; at=np.zeros((AH,AW,4),np.uint8)
for im,x,y in place: at[y:y+im.shape[0],x:x+im.shape[1]]=im
wr=lambda n,im,q:cv2.imwrite(f'{OUT}/{n}.webp',cv2.cvtColor(im,cv2.COLOR_RGBA2BGRA if im.shape[2]==4 else cv2.COLOR_RGB2BGR),[cv2.IMWRITE_WEBP_QUALITY,q])
wr('letters-atlas',at,88); json.dump(dict(scale=S,width=AW,height=AH,frames=pos),open(f'{OUT}/letters-atlas.json','w'),indent=0)
# 책상(1500×900, 책상 윗선 558). 빨랫줄은 장면이 긋는다
b=Big(1500,900); b.paper(rr(-20,-20,1540,960,0),0xDCD3EE,shade=.05)
for k in range(12): b.paper(rr(k*130-10,-20,65,600,0),0xE4DCF3,sh=0,shade=.05,rim=6)
b.paper(rr(-20,470,1540,100,0),0xF3EBDD,sh=.14,shade=.05); b.paper(rr(-20,462,1540,16,5),0xCDBBE2,sh=.18)
def pencil(x,y,h,col,ang): # 연필 꽂이의 연필
    g=lambda f:(lambda c:(c.save(),c.translate(x,y),c.rotate(ang),f(c),c.restore()))
    b.paper(g(rr(-10,-h,20,h,2)),col,sh=.2); b.paper(g(poly((-10,-h),(10,-h),(0,-h-30))),0xF1D3A5,sh=0); b.paper(g(poly((-3.4,-h-20),(3.4,-h-20),(0,-h-30))),0x4A4458,sh=0,rim=4)
for x,h,c_,t in ((1296,150,0x4C84BC,-.10),(1326,176,0xE58E3A,.03),(1356,140,0x5FA046,.13)): pencil(x,470,h,c_,t)
b.paper(poly((1266,440),(1386,440),(1374,562),(1278,562)),TEAL,sh=.26); b.paper(rr(1260,434,132,16,7),TEAL3,sh=.2); b.paper(rr(1270,480,112,14,2),0xFFF6E2,sh=.12)
for i,(y,w,c_) in enumerate(((532,190,0xF0806A),(504,168,0xF6C445),(478,178,0x6FA8DC))): b.paper(rr(96+i*8,y,w,30,5),c_,sh=.24); b.paper(rr(104+i*8,y+7,w-14,14,2),0xFFFAEC,sh=.08)
b.paper(rr(-20,558,1540,400,0),0xF0D3A6,shade=.08,sh=.3,dy=-4); b.paper(rr(250,590,1000,62,12),0x8FC6B0,sh=.12,shade=.05)
for k in range(17): b.dark(rr(262+k*61,592,1.6,58,0),.14,.5)
b.paper(rr(-20,664,1540,300,0),0xD5A772,shade=.22,sh=0); b.paper(rr(-20,650,1540,26,8),0xF7E0BB,sh=.25)
wr('desk-bg',np.clip(b.rgb,0,255).astype(np.uint8),86)
v=np.full((AH,AW,3),(150,120,170),np.uint8); al=at[...,3:]/255
if os.path.isdir('/home/claude/gate'): cv2.imwrite('/home/claude/gate/q.jpg',np.vstack([(at[...,2::-1]*al+v*(1-al)).astype(np.uint8),cv2.resize(cv2.imread(f'{OUT}/desk-bg.webp'),(1400,840))]))
print(AW,AH,{f:os.path.getsize(f'{OUT}/{f}') for f in os.listdir(OUT)})
