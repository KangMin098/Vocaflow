# 섬지기 여섯과 Hum — 자세 다섯(rest · talk · greet · joy · closed)을 한 장에 묶는다. 다섯이 같은 네모를 써서 넘겨도 발이 움직이지 않는다.
# 쓰는 법: pack-keepers.py <papercut/keeper> <anime/keeper> <rig/keepers.json>
import json,os,sys
import numpy as np
from PIL import Image
src,out,js=sys.argv[1:4]; P=['rest','talk','greet','joy','closed']; D={}
for name,sub in [(n,n) for n in ['tam','lok','pem','gus','wen','zin']]+[('hum-asleep','hum/asleep'),('hum','hum/awake')]:
    ims=[Image.open(f'{src}/{sub}/{p}.webp').convert('RGBA') for p in P if os.path.exists(f'{src}/{sub}/{p}.webp')]; A=np.max([np.asarray(i)[...,3] for i in ims],0)>8; ys,xs=np.where(A)
    x0,x1,y0,y1=max(0,xs.min()-2),min(640,xs.max()+3),max(0,ys.min()-2),min(640,ys.max()+3); w,h=int(x1-x0),int(y1-y0); r=np.asarray(ims[0])[...,3]>128; ry,rx=np.where(r); foot=int(ry.max()); mid=int((rx.min()+rx.max())/2)
    S=Image.new('RGBA',((w*3+3)//4*4,(h*2+3)//4*4)); [S.paste(i.crop((x0,y0,x1,y1)),(k%3*w,k//3*h)) for k,i in enumerate(ims)]
    S.save(f'{out}/{name}.webp',quality=90,method=6); D[name]={'cell':[w,h],'foot':[int(mid-x0),int(foot-y0)],'tall':int(foot-ry.min())}; print(name,S.size,D[name],len(ims))
open(js,'w').write('{\n'+',\n'.join(f'  "{k}": {json.dumps(v)}' for k,v in D.items())+'\n}\n')
