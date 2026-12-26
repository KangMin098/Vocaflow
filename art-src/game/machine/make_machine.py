# 기계 부품 그림 만들기 — 종이·골판지를 오려 겹친 모양을 코드로 그린다(생성 AI·외부 자산 없음). 종이 도구는 ../castle/make_castle.py 의 것을 쓴다.
# 돌리기: STORY_DIR=… python make_machine.py <out dir>
import os,sys
_h=os.path.dirname(os.path.abspath(__file__)); _c=next(p for p in (_h+'/../castle/make_castle.py',_h+'/make_castle.py') if os.path.exists(p))
exec(open(_c,encoding='utf8').read().split('\nSTONE,')[0]) # 종이 겹 그리기 함수만
pi=math.pi
CARD,CARD2,CARD3=0xD9AE74,0xC4945A,0xE8C592; TEAL,TEAL2,TEAL3=0x3FA7A0,0x2F8A86,0x6CC5BC; CORAL,CORAL2=0xF0806A,0xD9634F; GOLD,GOLD2=0xF6C445,0xDDA22B; CREAM=0xFFF6E2; NAVY=0x34506B
circ=lambda x,y,r:(lambda c:(c.new_sub_path(),c.arc(x,y,r,0,2*pi)))
MOD=10 # 톱니 하나의 크기: 물림 반지름 = 이 수 × MOD/2
def gear(n,col,col2):
    def f():
        R=n*MOD/2; o,i=R+9,R-10; a=Art(2*o,2*o,8); C0=o
        def teeth(c):
            for k in range(n):
                t=2*pi*k/n; w=pi/n # 이의 반 폭(물림원에서 절반보다 조금 좁게)
                for q,(r,d) in enumerate(((i,-w*.62),(R,-w*.46),(o,-w*.26),(o,w*.26),(R,w*.46),(i,w*.62))):
                    x,y=C0+r*math.cos(t+d),C0+r*math.sin(t+d)
                    (c.move_to if k==0 and q==0 else c.line_to)(x,y)
            c.close_path()
        a.paper(teeth,col,shade=.14); a.paper(circ(C0,C0,i-3),col2,sh=.18,shade=.1)
        # 골판지 결
        m=a.mask(circ(C0,C0,i-5)); X=(np.arange(a.W)/S); a.rgb+=((np.sin(X*2*pi/7)*5)[None,:]*m)[...,None]
        k=5 if n>10 else 4; rh=(i-3)*.27; rc=(i-3)*.6
        for j in range(k): t=2*pi*j/k-pi/2; a.paper(circ(C0+rc*math.cos(t),C0+rc*math.sin(t),rh),NAVY,shade=.25,sh=0,rim=-12)
        a.paper(circ(C0,C0,(i-3)*.24),CREAM,sh=.3); a.paper(circ(C0,C0,(i-3)*.11),col,sh=.12); return a
    return f
def body(): # 기계 몸통 — 골판지 상자에 색종이 판
    a=Art(470,320); a.paper(rr(0,0,470,322,22),TEAL,shade=.16)
    a.paper(rr(16,16,438,290,14),TEAL2,sh=.16); a.paper(rr(28,28,414,266,12),NAVY,shade=.2,sh=.0,rim=-14)
    m=a.mask(rr(28,28,414,266,12)); a.dark(rr(28,28,414,26,12),.3,6,clip=m)
    for x,y in ((9,9),(461,9),(9,313),(461,313)): a.paper(circ(x+0,y,5),GOLD,sh=.25,rim=10)
    a.paper(rr(-4,296,478,28,8),CARD2,sh=.3); a.paper(many(*[rr(14+k*46,303,24,13,3) for k in range(10)]),GOLD,sh=.14,rim=10); return a
def funnel(): a=Art(150,92); a.paper(rr(52,40,46,54,4),CORAL2); a.paper(poly((0,8),(150,8),(104,60),(46,60)),CORAL); a.paper(rr(-4,0,158,16,8),0xF6A594,sh=.2); return a
def pipe(): a=Art(52,96); a.paper(rr(9,12,34,86,3),CARD); a.dark(many(*[rr(9,30+k*18,34,2,0) for k in range(4)]),.2,.6); a.paper(rr(0,0,52,20,7),CARD3); return a
def lamp(lit): a=Art(40,46); a.paper(rr(8,30,24,18,4),CARD2); a.paper(lambda c:(c.arc(20,20,18,0,2*pi)),0xFFE07A if lit else 0x8FA3AF,shade=.06 if lit else .2); a.paper(circ(14,14,5),0xFFFFFF if lit else 0xB9C7CF,sh=0,rim=4); return a
def leverb(): a=Art(110,60); a.paper(rr(0,18,110,44,10),CARD2); a.paper(lambda c:(c.arc(55,34,34,pi,0),c.close_path()),CARD,sh=.2); a.paper(rr(50,2,10,30,3),NAVY,sh=0); return a
def levera(): a=Art(46,170); a.paper(rr(17,30,12,142,5),NAVY,shade=.1); a.paper(circ(23,23,22),CORAL,sh=.3); a.paper(circ(16,15,6),0xF9B5A6,sh=0,rim=4); return a
def roller(): a=Art(48,48); a.paper(circ(24,24,23),GOLD2); a.paper(circ(24,24,15),GOLD,sh=.15); a.paper(many(rr(21,8,6,32,2),rr(8,21,32,6,2)),CARD2,sh=.12); return a
def slat(): a=Art(30,12,4); a.paper(rr(0,0,30,12,3),NAVY,shade=.1,rim=26); return a
def legs(): a=Art(34,96); a.paper(poly((10,0),(24,0),(34,98),(0,98)),CARD2); a.paper(rr(-2,0,38,12,4),CARD,sh=.2); return a
def mast(): 
    a=Art(60,430); a.paper(rr(8,0,12,432,3),GOLD2); a.paper(rr(40,0,12,432,3),GOLD2)
    for k in range(8): y=k*54; a.paper(poly((12,y+4),(20,y),(48,y+50),(40,y+54)),GOLD,sh=.14)
    a.paper(rr(-4,0,68,16,5),CORAL); return a
def boom():
    a=Art(300,46); a.paper(rr(0,0,300,12,4),GOLD2); a.paper(rr(0,34,300,12,4),GOLD2)
    for k in range(6): x=k*50; a.paper(poly((x+2,38),(x+8,44),(x+48,8),(x+42,2)),GOLD,sh=.14)
    return a
def hook():
    a=Art(48,62); a.paper(rr(12,0,24,20,5),CORAL)
    def d(c): c.set_line_width(9); c.move_to(24,18); c.line_to(24,28); c.arc(24,42,13,-pi/2,pi*.85); q=c.stroke_to_path() if hasattr(c,'stroke_to_path') else None
    def hk(c): # 갈고리 = 두꺼운 고리에서 왼쪽 위를 튼 것
        c.new_sub_path(); c.arc(24,40,18,-pi/2,pi*.92); c.line_to(24+9*math.cos(pi*.92),40+9*math.sin(pi*.92)); c.arc_negative(24,40,9,pi*.92,-pi/2); c.close_path()
    a.paper(hk,NAVY); return a
def crate():
    a=Art(150,116); a.paper(rr(0,0,150,118,8),CARD)
    for y in (0,40,80): a.paper(rr(0,y,150,34,5),CARD3 if y!=40 else CARD,sh=.18)
    a.paper(rr(-3,-2,20,122,5),CARD2,sh=.25); a.paper(rr(133,-2,20,122,5),CARD2,sh=.25); a.paper(circ(75,59,24),GOLD,sh=.2); a.paper(circ(75,59,16),CREAM,sh=.1); return a
def shelf(): a=Art(250,54); a.paper(rr(0,0,250,24,7),CORAL); a.paper(poly((30,22),(62,22),(30,56)),CORAL2,sh=.2); a.paper(poly((220,22),(188,22),(220,56)),CORAL2,sh=.2); return a
P_=pi*MOD # 이 하나의 간격
def rack(col,col2):
    def f(): # 세로 톱니 띠: 이 여섯 개 = 한 칸
        h=P_*6; a=Art(60,h,0); a.H=int(round(h*S)); a.rgb=np.zeros((a.H,a.W,3),np.float32); a.a=np.zeros((a.H,a.W),np.float32)
        def d(c):
            c.move_to(-4,-4); c.line_to(40,-4)
            for k in range(6): y=k*P_; c.line_to(40,y+P_*.19); c.line_to(58,y+P_*.36); c.line_to(58,y+P_*.64); c.line_to(40,y+P_*.81)
            c.line_to(40,h+4); c.line_to(-4,h+4); c.close_path()
        a.paper(d,col,shade=0); a.paper(rr(-4,-10,26,h+20,0),col2,sh=.14,shade=0); return a
    return f
bit=lambda c0:(lambda:(lambda a:(a.paper(poly((1,2),(15,0),(14,11),(0,12)),c0,rim=14),a)[1])(Art(16,12,2)))
puff=lambda:(lambda a:(a.paper(circ(13,13,12),0xF7F1E4,rim=10),a)[1])(Art(26,26,3))
ART=dict(gearL=gear(20,GOLD,CARD3),gearM=gear(13,CORAL,CARD3),gearS=gear(8,TEAL3,CARD3),body=body,funnel=funnel,pipe=pipe,lampOff=lambda:lamp(0),lampOn=lambda:lamp(1),leverBase=leverb,leverArm=levera,roller=roller,slat=slat,leg=legs,mast=mast,boom=boom,hook=hook,crate=crate,shelf=shelf,rackA=rack(TEAL,TEAL2),rackB=rack(CORAL,CORAL2),bitA=bit(0xFFD34E),bitB=bit(0x7AD3C8),bitC=bit(0xF08FA6),puff=puff)
src=open(_c,encoding='utf8').read(); exec(src[src.index('def bleed(im)'):src.index('\nitems=[]')]); exec(src[src.index('def glow()'):src.index('\ndef blob')])
items=[]
for k,f in ART.items():
    a=f(); im=a.img(); items.append((k,bleed(im) if not k.startswith('rack') else im,a.pad))
items.append(('glow',glow(),0)); items.sort(key=lambda t:-t[1].shape[0]); AW=1536; x=y=rowh=0; pos={}; place=[]
for k,im,pad in items:
    H_,W_=im.shape[:2]
    if x+W_>AW: x=0; y+=rowh+4; rowh=0
    place.append((im,x,y)); pos[k]=dict(x=x,y=y,w=W_,h=H_,pad=pad); x+=W_+4; rowh=max(rowh,H_)
AH=y+rowh; at=np.zeros((AH,AW,4),np.uint8)
for im,x,y in place: at[y:y+im.shape[0],x:x+im.shape[1]]=im
wr=lambda n,im,q:cv2.imwrite(f'{OUT}/{n}.webp',cv2.cvtColor(im,cv2.COLOR_RGBA2BGRA if im.shape[2]==4 else cv2.COLOR_RGB2BGR),[cv2.IMWRITE_WEBP_QUALITY,q])
wr('machine-atlas',at,88); json.dump(dict(scale=S,module=MOD,width=AW,height=AH,frames=pos),open(f'{OUT}/machine-atlas.json','w'),indent=0)
# 작업실 바탕(1500×900, 작업대 윗선 = 558)
class Big(Art):
    def __init__(s,w,h): s.w,s.h,s.pad=w,h,0; s.W,s.H=w,h; s.rgb=np.zeros((h,w,3),np.float32); s.a=np.zeros((h,w),np.float32); s.n=0
    def mask(s,draw):
        su=C.ImageSurface(C.FORMAT_A8,s.W,s.H); c=C.Context(su); draw(c); c.fill(); return np.frombuffer(bytes(su.get_data()),np.uint8).reshape(s.H,su.get_stride())[:,:s.W].astype(np.float32)/255
b=Big(1500,900); b.paper(rr(-20,-20,1540,960,0),0xF3D9A8,shade=.10); 
b.paper(rr(170,40,1160,330,18),0xEBC78E,sh=.16,shade=.06); m=b.mask(rr(180,50,1140,310,14))
b.dark(many(*[circ(x,y,3.2) for x in range(205,1310,38) for y in range(72,360,38)]),.22,.4,clip=m)
def tool(draw,col): b.paper(draw,col,sh=.22,shade=.08)
tool(many(rr(236,96,16,120,5),rr(212,84,64,30,8)),0xE7A06B); tool(many(rr(322,92,14,130,4),circ(329,92,24)),0xA9C7C0); b.paper(circ(329,86,10),0xEBC78E,sh=0)
tool(poly((1130,90),(1270,90),(1270,112),(1152,230),(1130,230)),0xE8A79B); b.paper(poly((1154,112),(1236,112),(1154,196)),0xEBC78E,sh=0)
b.paper(rr(60,420,1380,20,6),0xCF9A5C,sh=.25)
for x,w,h,c in ((110,90,70,0x9CCBC3),(214,60,96,0xF0B9A8),(1180,110,64,0xF3CF7C),(1304,74,92,0x9CCBC3)): b.paper(rr(x,420-h,w,h+2,6),c,sh=.2); b.paper(rr(x-3,420-h,w+6,16,4),CREAM,sh=.12)
b.paper(rr(-20,558,1540,400,0),0xD79C5C,shade=.10,sh=.3,dy=-4); b.paper(rr(-20,664,1540,300,0),0xB9793F,shade=.25,sh=.0)
for k in range(9): b.dark(rr(k*190+(60 if k%2 else 0),664,2.4,260,0),.25,.8)
b.paper(rr(-20,650,1540,26,8),0xE4AE6E,sh=.25)
wr('machine-bg',np.clip(b.rgb,0,255).astype(np.uint8),86)
v=np.full((AH,AW,3),(150,120,170),np.uint8); al=at[...,3:]/255; cv2.imwrite('/home/claude/gate/atlasm.jpg',(at[...,2::-1]*al+v*(1-al)).astype(np.uint8)) if os.path.isdir('/home/claude/gate') else None
print(AW,AH,{f:os.path.getsize(f'{OUT}/{f}') for f in os.listdir(OUT)})
