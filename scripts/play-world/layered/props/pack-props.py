# D3 가 그린 소품 · 선실 세 단계 · 항구 가게 · 활동 사이의 천과 풀밭 · 빈 방을 앱의 크기로 옮긴다.
# 쓰는 법: pack-props.py <D3 그림 폴더> <papercut/anime> [props|rooms]
import sys,glob,os
import numpy as np
from PIL import Image,ImageFilter
D,O=sys.argv[1]+'/',sys.argv[2]+'/'; what=sys.argv[3] if len(sys.argv)>3 else 'all'
if what in('all','props'):
    for f in sorted(glob.glob(D+'prop-*')+glob.glob(D+'item-*')+glob.glob(D+'deco-*')):
        n=os.path.basename(f); a=Image.open(f).convert('RGBA'); a=a.crop(a.getbbox()); m=640 if ('mapisl' in n or 'sailboat' in n or n=='prop-tree.webp') else 512; a.thumbnail((m,m),Image.LANCZOS); a.save(O+('room/' if n.startswith('deco') else 'item/')+n,quality=90,method=4)
if what in('all','rooms'):
    for t,(x,y,w,h) in {1:(60,86,1250,750),2:(190,74,1120,672),3:(173,204,1154,692)}.items(): # 1500×938 자의 x y w h. 선반이 크게 보이게 당긴다(room.ts 의 ROOMS 와 짝)
        k=2048/1500; Image.open(D+f'flat-cabin{t}.webp').convert('RGB').crop((round(x*k),round(y*k),round((x+w)*k),round((y+h)*k))).resize((1700,1020),Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.2,50,2)).save(O+f'room/cabin{t}.webp',quality=87,method=4)
    Image.open(D+'flat-harbor-shop.webp').convert('RGB').resize((1700,1062),Image.LANCZOS).save(O+'room/shop.webp',quality=87,method=4)
    for n in ('cloth','meadow'): Image.open(D+f'flat-between-{n}.webp').convert('RGB').resize((1440,900),Image.LANCZOS).save(O+f'bg/turn-{n}.webp',quality=86,method=4)
    a=np.asarray(Image.open(D+'flat-room-door.webp').convert('RGB')).astype(float) # 빈 방: 침대와 문을 벽으로 덮는다
    def patch(x0,y0,x1,y1,sx,g=30,top=30):
        w=x1-x0; p=a[y0:y1,sx:sx+w].copy(); m=np.ones((y1-y0,w)); r=lambda n:np.clip(np.arange(n)/g,0,1); m*=np.clip(np.arange(y1-y0)/top,0,1)[:,None]
        if x0>0: m*=r(w)[None]
        if x1<2048: m*=r(w)[::-1][None]
        if y1<1280: m*=r(y1-y0)[::-1][:,None]
        a[y0:y1,x0:x1]=a[y0:y1,x0:x1]*(1-m[...,None])+p*m[...,None]
    patch(1440,170,2010,1090,850); patch(0,667,660,1210,760,top=6); patch(0,640,182,720,760,g=6,top=6); patch(182,661,300,720,760,g=4,top=3)
    room=Image.fromarray(a.clip(0,255).astype('uint8')).resize((1500,938),Image.LANCZOS)
    # 낱말 장면의 바닥 줄(그림 높이의 0.63)에 맞춘다: 벽은 위로 145 올리고, 바닥은 앞으로 올수록 넓어지게 늘인다
    CUT,LINE,UP=708,572,900; wall=room.crop((0,CUT-LINE,1500,CUT)); fl=room.crop((0,CUT,1500,938)); out=Image.new('RGB',(1500,UP)); out.paste(wall,(0,0)); H=UP-LINE
    g=np.asarray(fl).astype(np.float32); yy=np.linspace(0,1,H)**1.0*(fl.height-1); xx=np.arange(1500.); mx,my=np.meshgrid(xx,yy); w=1+0.16*(my/fl.height); mx=(mx-750)/w+750
    import cv2; out.paste(Image.fromarray(cv2.remap(g,mx.astype(np.float32),my.astype(np.float32),cv2.INTER_CUBIC).clip(0,255).astype('uint8')),(0,LINE)); out.save(O+'bg/room-in.webp',quality=86,method=4)
