# art-src/game/friend-pairs/make.py — 친구 서른의 a-rest · b-rest 를 같은 배율로 나란히(발 맞춤) 놓은 견줌 그림 → apps/web/public/kids/papercut/friend/_pairs/<이름>.jpg + pairs.json(키 px = 투명 아닌 부분 높이/너비, 640² 낱장 기준).
import os,json
from PIL import Image,ImageDraw
H=os.path.dirname(os.path.abspath(__file__)); P=os.path.abspath(f'{H}/../../../apps/web/public/kids/papercut/friend'); O=f'{P}/_pairs'; os.makedirs(O,exist_ok=True)
def bb(im): return im.split()[3].point(lambda v:255 if v>24 else 0).getbbox()
out={}
for n in sorted(os.listdir(P)):
    if n.startswith('_') or n.startswith('isl') or not os.path.exists(f'{P}/{n}/a-rest.webp') or not os.path.exists(f'{P}/{n}/b-rest.webp'): continue
    a=Image.open(f'{P}/{n}/a-rest.webp').convert('RGBA'); b=Image.open(f'{P}/{n}/b-rest.webp').convert('RGBA'); ba,bb_=bb(a),bb(b)
    ha,hb=ba[3]-ba[1],bb_[3]-bb_[1]; out[n]={'a_h':ha,'a_w':ba[2]-ba[0],'b_h':hb,'b_w':bb_[2]-bb_[0],'ratio_b_over_a':round(hb/ha,2),'canvas':list(a.size),'foot_y':[ba[3],bb_[3]]}
    cv=Image.new('RGBA',(1280+40,640+60),(236,228,212,255)); d=ImageDraw.Draw(cv); d.line([(0,640-0+20),(1320,640+20)],fill=(190,180,160,255),width=2)
    cv.alpha_composite(a,(20,20)); cv.alpha_composite(b,(680,20))
    d.text((24,670),f'{n}  a(first) h={ha}px  |  b(grown) h={hb}px  x{round(hb/ha,2)}  same scale 640 canvas',fill=(60,50,40,255))
    cv.convert('RGB').resize((990,540)).save(f'{O}/{n}.jpg',quality=88)
json.dump(out,open(f'{O}/pairs.json','w',encoding='utf8'),indent=1)
r=[v['ratio_b_over_a'] for v in out.values()]; print(len(out),min(r),max(r),sorted(out,key=lambda k:out[k]['ratio_b_over_a'])[:6])
