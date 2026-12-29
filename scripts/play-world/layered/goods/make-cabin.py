# 선실의 자리 그림(1500×900)과 선반 널. 이미 있는 배의 널과 바다로 짓는다. 진짜 그림이 오면 같은 이름으로 바꾼다.
import sys,os
from PIL import Image,ImageDraw,ImageFilter,ImageEnhance,ImageChops
A=sys.argv[1];O=A+'/room';os.makedirs(O,exist_ok=True)
deck=Image.open(A+'/bg/ship1-mid.webp').convert('RGB');sea=Image.open(A+'/bg/harbor-back.webp').convert('RGB');room=Image.open(A+'/bg/stage-room.webp').convert('RGB')
W,H=1500,900;FLOOR=690
pl=deck.crop((330,880,1750,1120))
wall=Image.new('RGB',(W,H))
y=0;i=0
while y<H:
    p=pl.resize((1700,190));p=p.transpose(Image.FLIP_LEFT_RIGHT) if i%2 else p;wall.paste(p,(-((i*137)%200),y));y+=186;i+=1
wall=ImageEnhance.Color(ImageEnhance.Brightness(wall).enhance(.74)).enhance(.85)
wall=ImageChops.multiply(wall,Image.new('RGB',(W,H),(236,190,164)))
def light(im,cx,cy,r,c,a):
    m=Image.new('L',(W//4,H//4),0);ImageDraw.Draw(m).ellipse(((cx-r)/4,(cy-r)/4,(cx+r)/4,(cy+r)/4),fill=int(255*a));m=m.filter(ImageFilter.GaussianBlur(r/9)).resize((W,H));lay=Image.new('RGB',(W,H),c);return Image.composite(ImageChops.screen(im,lay),im,m)
wall=light(wall,270,250,430,(150,92,48),.8);wall=light(wall,980,330,560,(96,56,30),.75)
floor=room.crop((90,592,1410,900)).resize((W,H-FLOOR));wall.paste(floor,(0,FLOOR))
d=ImageDraw.Draw(wall)
# 걸레받이와 들보
beam=pl.resize((W,46));wall.paste(ImageEnhance.Brightness(beam).enhance(.62),(0,FLOOR-34));wall.paste(ImageEnhance.Brightness(beam).enhance(.55),(0,-12))
sh=Image.new('L',(W,H),0);ImageDraw.Draw(sh).rectangle((0,FLOOR,W,FLOOR+26),fill=120);ImageDraw.Draw(sh).rectangle((0,30,W,58),fill=110);sh=sh.filter(ImageFilter.GaussianBlur(12));wall=Image.composite(Image.new('RGB',(W,H),(58,28,24)),wall,sh)
# 둥근 창
S=3;cx,cy,r=270,240,142
w=sea.crop((0,120,1000,1120)).resize((r*2*S,r*2*S));m=Image.new('L',w.size,0);ImageDraw.Draw(m).ellipse((0,0,r*2*S,r*2*S),fill=255)
R=r+30;f=Image.new('RGBA',(R*2*S,R*2*S),(0,0,0,0));fd=ImageDraw.Draw(f)
for k,c in ((0,(84,44,30)),(3,(214,146,58)),(9,(250,204,110)),(15,(206,134,50)),(24,(120,66,34)),(27,(84,44,30))): fd.ellipse((k*S,k*S,(2*R-k)*S,(2*R-k)*S),fill=c+(255,))
f.paste(w,(30*S,30*S),m)
import math
for q in range(8):
    a=q*math.pi/4+.39;x=(R+(R-14)*math.cos(a))*S;yy=(R+(R-14)*math.sin(a))*S;fd.ellipse((x-6*S,yy-6*S,x+6*S,yy+6*S),fill=(120,66,34,255));fd.ellipse((x-4*S,yy-5*S,x+4*S,yy+3*S),fill=(255,226,150,255))
f=f.resize((R*2,R*2),Image.LANCZOS)
s=Image.new('L',(W,H),0);ImageDraw.Draw(s).ellipse((cx-R+4,cy-R+14,cx+R+6,cy+R+20),fill=130);wall=Image.composite(Image.new('RGB',(W,H),(58,28,24)),wall,s.filter(ImageFilter.GaussianBlur(10)));wall.paste(f,(cx-R,cy-R),f)
# 창빛이 바닥에
g=Image.new('L',(W,H),0);ImageDraw.Draw(g).polygon([(330,FLOOR+4),(620,FLOOR+4),(880,H),(480,H)],fill=90);wall=Image.composite(ImageChops.screen(wall,Image.new('RGB',(W,H),(150,100,50))),wall,g.filter(ImageFilter.GaussianBlur(16)))
wall.save(O+'/cabin.webp',quality=88)
# 선반 널 하나(가로로 늘려 쓴다): 윗면 · 앞면 · 받침 둘
w,h=960,74;b=Image.new('RGBA',(w*2,h*2),(0,0,0,0));top=ImageEnhance.Brightness(pl.resize((w*2,150))).enhance(1.08).convert('RGBA')
bd=ImageDraw.Draw(b)
for x in (150,w*2-150): bd.polygon([(x-22,50),(x+22,50),(x+14,140),(x-14,140)],fill=(150,86,46,255),outline=(74,40,34,255),width=5)
b.paste(top.crop((0,0,w*2-20,22)),(10,4));b.paste(ImageEnhance.Brightness(top).enhance(.8).crop((0,40,w*2-20,78)),(10,26));bd.rounded_rectangle((8,2,w*2-8,66),10,outline=(74,40,34,255),width=5);bd.line((12,27,w*2-12,27),fill=(255,222,160,150),width=3)
b.resize((w,h),Image.LANCZOS).save(O+'/shelf.webp',quality=92)
# 바구니(아직 놓지 않은 것이 담긴 곳)
w,h=900,130;b=Image.new('RGBA',(w*2,h*2),(0,0,0,0));bd=ImageDraw.Draw(b);bd.rounded_rectangle((14,96,w*2-14,h*2-12),46,fill=(190,120,62,255),outline=(74,40,34,255),width=7)
for r_ in range(3):
    for x in range(40,w*2-60,72): xx=x+(36 if r_%2 else 0);bd.rounded_rectangle((xx,112+r_*42,min(xx+62,w*2-40),144+r_*42),14,fill=(226,160,88,255),outline=(150,86,46,255),width=4)
bd.rounded_rectangle((4,72,w*2-4,116),22,fill=(240,184,108,255),outline=(74,40,34,255),width=7)
b.resize((w,h),Image.LANCZOS).save(O+'/basket.webp',quality=90)
