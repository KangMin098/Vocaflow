# 옛 조각을 새 그림의 결로 옮기는 손(make-inked · make-games 가 함께 쓴다): ink 결 지우고 빛과 선 · fit 칸에 앉히기 · hue 색 돌리기
import numpy as np, cv2
from PIL import Image
from scipy import ndimage as nd
INK=np.array([74,40,44.])
def ink(im,s,line=True):
    a=np.asarray(im.convert('RGBA')).astype(np.float32); al=a[...,3]
    if al.max()<30: return im
    rgb=a[...,:3].astype(np.uint8); f=rgb.copy()
    # 투명한 곳에 가장 가까운 색을 채워 가장자리가 물들지 않게
    ix=nd.distance_transform_edt(al<128,return_distances=False,return_indices=True); f=rgb[ix[0],ix[1]]
    for _ in range(3): f=cv2.bilateralFilter(f,9,34,7)
    h,w=al.shape; hsv=cv2.cvtColor(f,cv2.COLOR_RGB2HSV).astype(np.float32); hsv[...,1]=np.clip(hsv[...,1]*1.14,0,255); f=cv2.cvtColor(hsv.astype(np.uint8),cv2.COLOR_HSV2RGB).astype(np.float32)
    solid=al>200; d=nd.distance_transform_edt(solid)
    yy=np.linspace(1.06,.93,h)[:,None,None]; f=np.clip(f*yy,0,255)
    r=max(3.,min(14.,s*7)); gy=np.gradient(nd.gaussian_filter(np.pad(solid,4).astype(float),r*.9))[0][4:-4,4:-4]; gy=np.clip(gy*r*2.4,-1,1)
    rim=np.clip(1-d/(r*1.6),0,1)*np.clip(gy,0,1); f=f+(255-f)*(rim[...,None]*.42)
    low=np.clip(1-d/(r*2),0,1)*np.clip(-gy,0,1); f=f*(1-low[...,None]*np.array([.16,.22,.12]))
    if line:
        g=cv2.cvtColor(np.clip(f,0,255).astype(np.uint8),cv2.COLOR_RGB2LAB).astype(np.float32); g=cv2.GaussianBlur(g,(0,0),1.6); e=np.sqrt(sum(cv2.Sobel(g[...,c],cv2.CV_32F,1,0,ksize=3)**2+cv2.Sobel(g[...,c],cv2.CV_32F,0,1,ksize=3)**2 for c in range(3))); inner=np.clip((e-46)/70,0,1)*(d>s*3.4)*.5
        t=s*2.6; edge=np.clip(t+1-d,0,1)*solid; m=np.maximum(edge,inner)[...,None]; f=f*(1-m)+INK*m
    o=np.dstack([np.clip(f,0,255),np.where(al>200,255,al*(al>90))]).astype(np.uint8); return Image.fromarray(o)
def fit(im,w,h,ax=.5,ay=1.,stretch=None):
    b=im.split()[3].point(lambda v:255 if v>40 else 0).getbbox(); im=im.crop(b); z=min(w/im.width,h/im.height) if not stretch else None; im=im.resize((w,h) if stretch else (max(1,round(im.width*z)),max(1,round(im.height*z))),Image.LANCZOS); c=Image.new('RGBA',(w,h)); c.paste(im,(round((w-im.width)*ax),round((h-im.height)*ay))); return c
def hue(im,shift,sat=1.,val=1.,only=None):
    a=np.asarray(im).copy(); q=cv2.cvtColor(a[...,:3],cv2.COLOR_RGB2HSV).astype(np.float32); m=np.ones(q.shape[:2],bool) if only is None else only(q); q[m,0]=(q[m,0]+shift)%180; q[m,1]=np.clip(q[m,1]*sat,0,255); q[m,2]=np.clip(q[m,2]*val,0,255); a[...,:3]=cv2.cvtColor(q.astype(np.uint8),cv2.COLOR_HSV2RGB); return Image.fromarray(a)
