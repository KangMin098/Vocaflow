# 동작과 가족 무대의 그림 — 종이를 오려 겹친 모양을 코드로 그린다(생성 AI·외부 자산 없음). 종이 도구는 ../castle, 색과 기본 도형은 ../machine 의 것을 쓴다.
# 걸상과 빨간 사과는 앱의 낱말 그림(sit · eat)에 맞췄다. 가족은 앱의 낱말 그림을 그대로 쓰므로 여기서 그리지 않는다.
# 돌리기: STORY_DIR=… python make_life.py <out dir>
import os,sys
_h=os.path.dirname(os.path.abspath(__file__)); _m=next(p for p in (_h+'/../machine/make_machine.py',_h+'/make_machine.py') if os.path.exists(p))
_src=open(_m,encoding='utf8').read(); exec(_src.split('\nART=dict(')[0])
ell=lambda x,y,w,h,t=0:(lambda c:(c.save(),c.translate(x,y),c.rotate(t),c.scale(w,h),c.new_sub_path(),c.arc(0,0,1,0,2*pi),c.restore()))
WA,WB,WC=0xDD9A4A,0xB9762F,0xEBB26A
def stool(): # 등받이 없는 걸상
    a=Art(230,150); a.paper(poly((52,20),(84,20),(66,150),(30,150)),WB,shade=.14); a.paper(poly((146,20),(178,20),(200,150),(164,150)),WB,shade=.14); a.paper(rr(48,84,134,16,6),0xA5672A,sh=.2); a.paper(rr(0,0,230,34,14),WA,shade=.12,sh=.28); a.paper(rr(12,6,206,9,4),WC,sh=.1); return a
appled=lambda c:(c.move_to(80,34),c.curve_to(104,10,158,22,156,80),c.curve_to(154,132,116,164,80,150),c.curve_to(44,164,6,132,4,80),c.curve_to(2,22,56,10,80,34),c.close_path())
def apple(n):
    def f():
        a=Art(160,170); a.paper(lambda c:(c.move_to(76,40),c.curve_to(74,20,78,10,88,0),c.line_to(97,5),c.curve_to(88,16,86,26,86,40),c.close_path()),0x7A4A24,shade=.1)
        a.paper(lambda c:(c.move_to(92,18),c.curve_to(104,-4,130,-4,144,6),c.curve_to(132,24,108,28,92,18),c.close_path()),0x67B345,sh=.2)
        # 베어 문 자리: 흰 속살이 테처럼 보인다
        bites=[(),((150,66,40),),((150,66,40),(148,116,34)),((150,64,56),(150,118,50),(8,58,56),(8,116,50))][n]
        skin=a.mask(appled); flesh=skin.copy()
        for x,y,r in bites: flesh=flesh*(1-a.mask(circ(x,y,r-9))); skin=skin*(1-a.mask(circ(x,y,r+2)))
        if n: a.paper(appled,0xFFF3D2,shade=.08,clip=flesh)
        a.paper(appled,0xE23B33,shade=.2,sh=.12 if n else .2,clip=skin)
        if n<3: a.paper(ell(42,62,11,20,.4),0xF58E80,sh=0,rim=2,clip=skin)
        if n==3: [a.paper(ell(80+d,92,5,9),0x5A3420,sh=.1) for d in (-9,9)]
        return a
    return f
def framh(): a=Art(900,44); a.paper(rr(0,0,900,44,8),WA,shade=.14); a.paper(rr(14,12,872,12,5),WC,sh=.14); return a
def framv(): a=Art(44,470); a.paper(rr(0,0,44,470,8),WA,shade=.14); a.paper(rr(14,14,12,442,5),WC,sh=.14); return a
def bush(): a=Art(170,86); [a.paper(circ(*q),c,sh=.14) for q,c in (((40,56,38),0x5BA543),((128,58,36),0x5BA543),((84,40,42),0x74BE52))]; a.paper(rr(4,60,160,28,10),0x5BA543,sh=0,rim=0); return a
ART=dict(stool=stool,apple0=apple(0),apple1=apple(1),apple2=apple(2),apple3=apple(3),frameH=framh,frameV=framv,bush=bush)
src=open(_c,encoding='utf8').read(); exec(src[src.index('def bleed(im)'):src.index('\nitems=[]')])
items=[]; x=y=rowh=0; pos={}; place=[]; AW=1600
for k,f in ART.items(): a=f(); items.append((k,bleed(a.img()),a.pad))
items.sort(key=lambda t:-t[1].shape[0])
for k,im,pad in items:
    H_,W_=im.shape[:2]
    if x+W_>AW: x=0; y+=rowh+4; rowh=0
    place.append((im,x,y)); pos[k]=dict(x=x,y=y,w=W_,h=H_,pad=pad); x+=W_+4; rowh=max(rowh,H_)
AH=y+rowh; at=np.zeros((AH,AW,4),np.uint8)
for im,x,y in place: at[y:y+im.shape[0],x:x+im.shape[1]]=im
cv2.imwrite(f'{OUT}/life-atlas.webp',cv2.cvtColor(at,cv2.COLOR_RGBA2BGRA),[cv2.IMWRITE_WEBP_QUALITY,88]); json.dump(dict(scale=S,width=AW,height=AH,frames=pos),open(f'{OUT}/life-atlas.json','w'),indent=0)
print(AW,AH,os.path.getsize(f'{OUT}/life-atlas.webp'))
