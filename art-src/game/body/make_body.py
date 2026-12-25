# 관절 핍과 몸 낱말 소품의 그림 한 장 — 핍 조각은 그래픽 세션이 준 원화(../cutout/pip, 두 판정 통과)를 절반 크기로 줄여 모은 것이고, 돋보기·손바닥·입·소품은 코드로 그린다(외부 자산 없음).
# 돌리기: STORY_DIR=… python make_body.py <out dir>
import os,sys
_h=os.path.dirname(os.path.abspath(__file__)); _m=next(p for p in (_h+'/../machine/make_machine.py',_h+'/make_machine.py') if os.path.exists(p)); CUT=next(p for p in (_h+'/../cutout/pip',_h+'/cutout/pip') if os.path.exists(p))
_src=open(_m,encoding='utf8').read(); exec(_src.split('\nART=dict(')[0])
ell=lambda x,y,w,h:(lambda c:(c.save(),c.translate(x,y),c.scale(w,h),c.new_sub_path(),c.arc(0,0,1,0,2*pi),c.restore()))
PINK,INK=0xF98E9C,0x3E2A26
def finger(x,y,w,h,t): return lambda c:(c.save(),c.translate(x,y),c.rotate(t),rr(-w/2,-h,w,h+14,w/2)(c),c.restore())
def palm(): # 활짝 편 손. 위가 손가락, 아래가 손목
    a=Art(96,112)
    for f in (finger(26,58,19,44,-.34),finger(42,50,20,48,-.09),finger(60,51,20,46,.16),finger(20,84,20,36,-1.12)): a.paper(f,PINK,sh=.16,shade=.06,rim=14)
    a.paper(many(ell(48,74,30,30),rr(30,80,34,34,14)),PINK,sh=0,shade=.08,rim=8); return a
def lens(): # 돋보기 테. 가운데는 빈 구멍
    a=Art(400,400,12); ring=lambda r,q:(lambda c:(c.new_sub_path(),c.arc(200,200,r,0,2*pi),c.new_sub_path(),c.arc_negative(200,200,q,2*pi,0)))
    a.paper(ring(196,160),GOLD,sh=.3,shade=.14); a.paper(ring(186,172),0xFFE08A,sh=.12,shade=.04,rim=12); a.paper(many(*[circ(200+179*math.cos(k*pi/4+.39),200+179*math.sin(k*pi/4+.39),6) for k in range(8)]),CORAL,sh=.2,rim=14); return a
def grip(): a=Art(60,190); a.paper(rr(16,0,28,60,6),GOLD2); a.paper(rr(4,44,52,146,24),CORAL,shade=.16); m=a.mask(rr(4,44,52,146,24)); a.paper(many(rr(0,78,60,9,2),rr(0,146,60,9,2)),CORAL2,sh=.14,clip=m); return a
def mouth(k): # 0 웃음 · 1 크게 엶 · 2 오물오물
    def f():
        a=Art(90,74)
        if k==0: a.paper(lambda c:(c.move_to(12,22),c.curve_to(26,46,64,46,78,22),c.curve_to(80,18,86,20,84,26),c.curve_to(68,58,22,58,6,26),c.curve_to(4,20,10,18,12,22),c.close_path()),INK,rim=6,shade=.02)
        if k==1:
            d=lambda c:(c.move_to(5,10),c.curve_to(26,18,64,18,85,10),c.curve_to(92,8,90,20,88,28),c.curve_to(80,84,10,84,2,28),c.curve_to(0,20,-2,8,5,10),c.close_path())
            a.paper(d,0x6B2430,rim=6,shade=.08); a.paper(ell(45,68,29,19),0xF26F7C,sh=0,rim=6,clip=a.mask(d))
        if k==2: a.paper(ell(45,34,17,13),0x6B2430,rim=6,shade=.05); a.paper(ell(45,40,10,6),0xF26F7C,sh=0,rim=4,clip=a.mask(ell(45,34,17,13)))
        return a
    return f
def cookie(b):
    def f():
        a=Art(96,96); m=a.mask(circ(48,48,46))
        if b: m=m*(1-np.clip(a.mask(many(circ(6,30,20),circ(2,58,20),circ(18,84,16))),0,1))
        a.paper(circ(48,48,46),0xE0A95C,shade=.16,clip=m); a.paper(many(circ(36,26,8),circ(66,34,9),circ(50,56,8),circ(74,66,7),circ(34,74,8)),0x7A4527,sh=.14,dy=1,blur=1.4,clip=m); return a
    return f
def bell(): a=Art(92,120); a.paper(circ(46,104,13),GOLD2); a.paper(lambda c:(c.move_to(0,100),c.curve_to(14,86,8,34,46,30),c.curve_to(84,34,78,86,92,100),c.close_path()),GOLD,shade=.16); a.paper(rr(-3,92,98,13,6),GOLD2,sh=.2); a.paper(rr(36,-6,20,40,8),CORAL,sh=.2); return a
def ring1(): a=Art(40,90); a.paper(lambda c:(c.new_sub_path(),c.arc(-10,45,44,-.9,.9),c.arc_negative(-10,45,35,.9,-.9),c.close_path()),0xFFE07A,rim=10,sh=0); return a
dust=lambda:(lambda a:(a.paper(circ(13,13,12),0xE9DCC0,rim=10),a)[1])(Art(26,26,3))
crumb=lambda:(lambda a:(a.paper(circ(10,10,9),0xE0A95C,rim=14),a)[1])(Art(20,20,3))
ART=dict(palm=palm,lens=lens,grip=grip,mouthSmile=mouth(0),mouthOpen=mouth(1),mouthChew=mouth(2),cookie=cookie(0),cookieBit=cookie(1),bell=bell,ringing=ring1,dust=dust,crumb=crumb)
src=open(_c,encoding='utf8').read(); exec(src[src.index('def bleed(im)'):src.index('\nitems=[]')])
items=[]
for k,f in ART.items(): a=f(); items.append((k,bleed(a.img()),a.pad))
frames={k:p for k,_,p in items}
# 핍 조각: 절반 크기, 가장자리 한 점 깎기(바탕색 테), 겹 그림은 내용만 남기고 자리를 적는다
rig=json.load(open(CUT+'/rig.json')); K=.5; R={}
for n,p in rig['parts'].items():
    if n.startswith('mouth'): continue
    im=cv2.cvtColor(cv2.imread(f'{CUT}/{p["file"]}',-1),cv2.COLOR_BGRA2RGBA); h,w=im.shape[:2]
    al=cv2.erode(im[...,3],np.ones((3,3),np.uint8)); im[...,3]=cv2.GaussianBlur(al,(0,0),.7); pre=im.astype(np.float32); pre[...,:3]*=pre[...,3:]/255
    ys,xs=np.where(im[...,3]>4); x0,x1,y0,y1=max(0,xs.min()-4),min(w,xs.max()+5),max(0,ys.min()-4),min(h,ys.max()+5); pre=pre[y0:y1,x0:x1]
    q=cv2.resize(pre,(round((x1-x0)*K),round((y1-y0)*K)),interpolation=cv2.INTER_AREA); q[...,:3]=np.where(q[...,3:]>.5,q[...,:3]*255/np.maximum(q[...,3:],.5),0)
    items.append((n,bleed(np.clip(q,0,255).round().astype(np.uint8)),0))
    # at = 관절점에서 조각 가운데까지(돌리기 전 조각의 가운데는 center, 내용 상자의 치우침은 off)
    R[n]=dict(parent=p['parent'],joint=p['joint'],center=p['center'],off=[float((x0+x1)/2-w/2),float((y0+y1)/2-h/2)],rot=p['rotation_deg'],z=p['z'])
items.sort(key=lambda t:-t[1].shape[0]); AW=2000; x=y=rowh=0; pos={}; place=[]
for k,im,pad in items:
    H_,W_=im.shape[:2]
    if x+W_>AW: x=0; y+=rowh+4; rowh=0
    place.append((im,x,y)); pos[k]=dict(x=x,y=y,w=W_,h=H_,pad=pad); x+=W_+4; rowh=max(rowh,H_)
AH=y+rowh; at=np.zeros((AH,AW,4),np.uint8)
for im,x,y in place: at[y:y+im.shape[0],x:x+im.shape[1]]=im
cv2.imwrite(f'{OUT}/body-atlas.webp',cv2.cvtColor(at,cv2.COLOR_RGBA2BGRA),[cv2.IMWRITE_WEBP_QUALITY,88])
json.dump(dict(scale=S,width=AW,height=AH,rig=dict(scale=K,ground=1808,height=1770,parts=R),frames=pos),open(f'{OUT}/body-atlas.json','w'),indent=0)
v=np.full((AH,AW,3),(150,120,170),np.uint8); al=at[...,3:]/255
if os.path.isdir('/home/claude/gate'): cv2.imwrite('/home/claude/gate/q.jpg',(at[...,2::-1]*al+v*(1-al)).astype(np.uint8))
print(AW,AH,{f:os.path.getsize(f'{OUT}/{f}') for f in os.listdir(OUT)})
