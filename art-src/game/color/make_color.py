# 색 무대의 그림 — 종이를 오려 겹친 모양을 코드로 그린다(생성 AI·외부 자산 없음). 칠할 것은 모두 흰 종이로 그리고, 색은 화면이 곱해 입힌다(tint). 그래서 물건 셋이 똑같은 색이 된다.
# 돌리기: STORY_DIR=… python make_color.py <out dir>
import os,sys
_h=os.path.dirname(os.path.abspath(__file__)); _m=next(p for p in (_h+'/../machine/make_machine.py',_h+'/make_machine.py') if os.path.exists(p))
_src=open(_m,encoding='utf8').read(); exec(_src.split('\nART=dict(')[0]); exec(_src[_src.index('class Big(Art)'):_src.index('\nb=Big(')])
ell=lambda x,y,w,h:(lambda c:(c.save(),c.translate(x,y),c.scale(w,h),c.new_sub_path(),c.arc(0,0,1,0,2*pi),c.restore()))
W0,W1,W2=0xFBFBFB,0xF1F1F1,0xE2E2E2; DARK=0x3B3A44
def carb(): # 자동차 몸
    a=Art(300,170); a.paper(lambda c:(c.move_to(62,74),c.curve_to(76,14,96,4,130,4),c.line_to(178,4),c.curve_to(210,4,226,22,244,74),c.close_path()),W1,shade=.1)
    a.paper(lambda c:(c.move_to(4,146),c.curve_to(-4,92,14,74,60,70),c.line_to(244,70),c.curve_to(286,72,304,92,298,146),c.close_path()),W0,shade=.14,sh=.16); a.paper(rr(10,116,280,12,6),W2,sh=.1); return a
def cart(): # 자동차의 색 없는 것
    a=Art(300,170); a.paper(many(poly((98,64),(110,22),(144,20),(144,64)),poly((156,64),(156,20),(186,22),(214,64))),0xBFD8E6,sh=0)
    for x in (72,226): a.paper(circ(x,144,34),DARK,sh=.2); a.paper(circ(x,144,16),0xD9D6DE,sh=.12)
    return a
def ballb(): a=Art(190,240); a.paper(lambda c:(c.move_to(95,226),c.curve_to(30,190,0,140,0,92),c.curve_to(0,36,42,0,95,0),c.curve_to(148,0,190,36,190,92),c.curve_to(190,140,160,190,95,226),c.close_path()),W0,shade=.16); a.paper(poly((84,220),(106,220),(116,242),(74,242)),W1,sh=.16); return a
def ballt(): a=Art(190,240); a.paper(ell(56,64,15,26),0xFFFFFF,sh=0,shade=0,rim=2); return a
def cupb():
    a=Art(220,190); a.paper(lambda c:(c.new_sub_path(),c.arc(160,94,50,-1.5,1.5),c.arc_negative(160,94,29,1.45,-1.45),c.close_path()),W1,shade=.1)
    a.paper(lambda c:(c.move_to(4,12),c.line_to(164,12),c.curve_to(162,100,154,150,136,186),c.line_to(32,186),c.curve_to(14,150,6,100,4,12),c.close_path()),W0,shade=.16,sh=.2); a.paper(ell(84,14,81,15),W2,sh=0,shade=.02); return a
def cupt(): a=Art(220,190); a.paper(ell(84,15,68,9),0x8C8791,sh=0,shade=.05,rim=4); return a
def handle(): a=Art(40,230); a.paper(rr(9,0,22,190,10),0xC98A4B,shade=.12); a.paper(rr(3,166,34,58,6),0xE9DFC8,sh=.2); a.paper(rr(3,186,34,8,2),0xC9BEA4,sh=.08); return a
def tip(): a=Art(64,104); a.paper(lambda c:(c.move_to(16,0),c.curve_to(-6,34,0,62,32,104),c.curve_to(64,62,70,34,48,0),c.close_path()),W0,shade=.2); a.dark(many(rr(22,16,2,62,1),rr(38,16,2,62,1)),.14,.8); return a
ART=dict(car=carb,carTrim=cart,balloon=ballb,balloonTrim=ballt,cup=cupb,cupTrim=cupt,brush=handle,tip=tip)
src=open(_c,encoding='utf8').read(); exec(src[src.index('def bleed(im)'):src.index('\nitems=[]')])
items=[]
for k,f in ART.items(): a=f(); items.append((k,bleed(a.img()),a.pad))
items.sort(key=lambda t:-t[1].shape[0]); AW=1024; x=y=rowh=0; pos={}; place=[]
for k,im,pad in items:
    H_,W_=im.shape[:2]
    if x+W_>AW: x=0; y+=rowh+4; rowh=0
    place.append((im,x,y)); pos[k]=dict(x=x,y=y,w=W_,h=H_,pad=pad); x+=W_+4; rowh=max(rowh,H_)
AH=y+rowh; at=np.zeros((AH,AW,4),np.uint8)
for im,x,y in place: at[y:y+im.shape[0],x:x+im.shape[1]]=im
cv2.imwrite(f'{OUT}/color-atlas.webp',cv2.cvtColor(at,cv2.COLOR_RGBA2BGRA),[cv2.IMWRITE_WEBP_QUALITY,90]); json.dump(dict(scale=S,width=AW,height=AH,frames=pos),open(f'{OUT}/color-atlas.json','w'),indent=0)
# 바탕: 색이 도드라지게 잿빛 라일락 벽과 마루뿐
b=Art(1500,900,0); b.paper(rr(0,0,1500,900,0),0xE6E2EA,shade=.06,sh=0,rim=0)
for k in range(9): b.dark(rr(k*180,0,3,640,0),.05,1.2)
b.paper(rr(0,560,1500,340,0),0xCFC6CF,shade=.12,sh=.12,rim=10); b.paper(rr(0,548,1500,22,3),0xF3F0F4,sh=.16)
im=b.img()[...,:3]; im=cv2.resize(im,(1500,900),interpolation=cv2.INTER_AREA); cv2.imwrite(f'{OUT}/color-bg.webp',im[...,::-1],[cv2.IMWRITE_WEBP_QUALITY,84])
v=np.full((AH,AW,3),(150,120,170),np.uint8); al=at[...,3:]/255
if os.path.isdir('/home/claude/gate'): cv2.imwrite('/home/claude/gate/q.jpg',(at[...,2::-1]*al+v*(1-al)).astype(np.uint8))
print(AW,AH,{f:os.path.getsize(f'{OUT}/{f}') for f in os.listdir(OUT)})
