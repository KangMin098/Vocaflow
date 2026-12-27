# 탈것(기차)과 전환에 쓰는 종이 결·공 — 코드로 그린다(생성 AI·외부 자산 없음). 돌리기: STORY_DIR=… python make_stage.py <out dir>
import os,sys
_h=os.path.dirname(os.path.abspath(__file__)); _c=next(p for p in (_h+'/../castle/make_castle.py',_h+'/make_castle.py') if os.path.exists(p))
exec(open(_c,encoding='utf8').read().split('\nSTONE,')[0])
pi=math.pi; CORAL,CORAL2,CORAL3=0xE8604C,0xC94A39,0xF38A78; GOLD,GOLD2=0xF6C445,0xDDA22B; NAVY,NAVY2=0x34506B,0x27405A; CREAM,CREAM2=0xFFF6E2,0xEBDDBD; GREEN,GREEN2=0x3E9B6E,0x2F7F59; WOOD,WOOD2=0xC98A4B,0xA76C35
circ=lambda x,y,r:(lambda c:(c.new_sub_path(),c.arc(x,y,r,0,2*pi)))
def engine(): # 오른쪽으로 가는 기관차. 얼굴 없음. 운전칸은 위가 트여 핍이 선다
    a=Art(300,190); a.paper(rr(8,146,280,20,6),NAVY2)
    a.paper(poly((286,146),(318,186),(268,186),(262,146)),GOLD2,sh=.2)
    a.paper(rr(196,8,34,62,4),NAVY); a.paper(poly((186,12),(240,12),(232,-8),(194,-8)),GOLD)
    a.paper(rr(104,54,172,92,30),GREEN); 
    for x in (138,176,214): a.paper(rr(x,54,11,92,2),GOLD,sh=.14)
    a.paper(circ(268,100,36),GREEN2,sh=.25); a.paper(circ(268,100,24),CREAM,sh=.14); a.paper(circ(268,100,10),GOLD,sh=.12)
    a.paper(rr(4,62,112,88,8),CORAL,sh=.32); a.paper(rr(-4,54,128,16,7),CORAL3,sh=.22); a.paper(rr(20,84,78,46,7),CORAL2,sh=.1,rim=-10); a.paper(circ(59,107,15),GOLD,sh=.2)
    a.paper(rr(100,34,8,30,2),GOLD2); return a
def car(): # 옆판이 비어 있다 — 낱말은 앱의 글자로 얹는다(그림에 굽지 않음)
    a=Art(178,122); a.paper(rr(4,92,170,16,5),NAVY2); a.paper(rr(-7,97,14,7,3),NAVY); a.paper(rr(171,97,14,7,3),NAVY)
    a.paper(rr(6,8,166,88,10),0xFFFFFF,shade=.16); a.paper(rr(17,20,144,62,8),CREAM,sh=.18,shade=.05); a.paper(rr(0,0,178,14,6),0xF2F2F2,sh=.22); return a
def wheel(): 
    a=Art(56,56); a.paper(circ(28,28,27),NAVY); a.paper(circ(28,28,19),GOLD,sh=.15)
    a.paper(many(*[(lambda c,t=t:(c.save(),c.translate(28,28),c.rotate(t),rr(-2.6,-18,5.2,36,2)(c),c.restore())) for t in (0,pi/3,2*pi/3)]),NAVY2,sh=.12); a.paper(circ(28,28,6),CREAM,sh=.2); return a
def rail(): # 이어 붙이는 한 칸(160)
    a=Art(160,34,0)
    a.paper(many(rr(14,8,28,24,4),rr(67,8,28,24,4),rr(120,8,28,24,4)),WOOD,sh=0); a.paper(rr(-20,2,200,8,0),0x8FA0AE,sh=.25,shade=.1); return a
def ball(): # 소용돌이 구슬(단추·가로띠 없는 모양)
    a=Art(300,300); m=a.paper(circ(150,150,148),0x57B7B0,shade=.16)
    def swirl(k0):
        def d(c):
            for k in range(k0,6,2):
                t0=k*pi/3; pts=lambda o:[(150+r*math.cos(t0+o+r/150*1.1),150+r*math.sin(t0+o+r/150*1.1)) for r in range(0,156,6)]
                A=pts(0); B=pts(pi/3)[::-1]; c.move_to(*A[0]); [c.line_to(*q) for q in A[1:]]; c.arc(150,150,150,t0+1.1,t0+1.1+pi/3); [c.line_to(*q) for q in B]; c.close_path()
        return d
    a.paper(swirl(0),0xF9D97A,sh=.2,clip=m,shade=.12); return a
def star():
    a=Art(120,120); p=[(60+(58 if k%2==0 else 27)*math.sin(k*pi/5),62-(58 if k%2==0 else 27)*math.cos(k*pi/5)) for k in range(10)]; a.paper(poly(*p),GOLD); return a
def bush(col): return lambda:(lambda a:(a.paper(many(circ(46,62,44),circ(104,44,46),circ(166,58,48),circ(222,72,38),rr(6,62,250,60,8)),col,shade=.2),a)[1])(Art(262,112))
puff=lambda:(lambda a:(a.paper(many(circ(24,34,18),circ(46,24,22),circ(66,36,17)),0xFFFFFF,shade=.1),a)[1])(Art(86,56))
ART=dict(engine=engine,car=car,wheel=wheel,rail=rail,ball=ball,star=star,bushA=bush(0x5FA845),bushB=bush(0x3F8E57),puff=puff)
src=open(_c,encoding='utf8').read(); exec(src[src.index('def bleed(im)'):src.index('\nitems=[]')])
items=[]
for k,f in ART.items(): a=f(); im=a.img(); items.append((k,im if k=='rail' else bleed(im),a.pad))
items.sort(key=lambda t:-t[1].shape[0]); AW=1100; x=y=rowh=0; pos={}; place=[]
for k,im,pad in items:
    H_,W_=im.shape[:2]
    if x+W_>AW: x=0; y+=rowh+4; rowh=0
    place.append((im,x,y)); pos[k]=dict(x=x,y=y,w=W_,h=H_,pad=pad); x+=W_+4; rowh=max(rowh,H_)
AH=y+rowh; at=np.zeros((AH,AW,4),np.uint8)
for im,x,y in place: at[y:y+im.shape[0],x:x+im.shape[1]]=im
cv2.imwrite(f'{OUT}/stage-atlas.webp',cv2.cvtColor(at,cv2.COLOR_RGBA2BGRA),[cv2.IMWRITE_WEBP_QUALITY,88]); json.dump(dict(scale=S,width=AW,height=AH,frames=pos),open(f'{OUT}/stage-atlas.json','w'),indent=0)
# 종이 결 한 장: 흰 바탕, 어디로 이어도 이음매 없음. 색은 앱에서 입힌다
t=np.clip(238+hp[:256,:256]*1.5,0,255); t=np.hstack([t,t[:,::-1]]); t=np.vstack([t,t[::-1]]); cv2.imwrite(f'{OUT}/paper.webp',np.repeat(t[...,None],3,2).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,84])
v=np.full((AH,AW,3),(150,120,170),np.uint8); al=at[...,3:]/255
if os.path.isdir('/home/claude/gate'): cv2.imwrite('/home/claude/gate/q.jpg',(at[...,2::-1]*al+v*(1-al)).astype(np.uint8))
print(AW,AH,t.shape,{f:os.path.getsize(f'{OUT}/{f}') for f in os.listdir(OUT)})
