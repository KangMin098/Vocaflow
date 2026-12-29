# 섬 상징물 여섯의 조각 그림 — 그래픽 세션이 준 원화(섬 6 은 make_castle.py 가 있는 성 부품으로 조립한 것)(../cutout/<상징물>, 두 판정 통과)를 화면 크기로 줄여 섬마다 한 장으로 모은다. 새로 그리는 것은 없다.
# 돌리기: python make_symbols.py <out dir>   → <out>/<상징물>-atlas.webp 여섯 + symbols.json 하나
import cv2,json,numpy as np,os,sys
OUT=sys.argv[1]; _h=os.path.dirname(os.path.abspath(__file__)); CUT=next(p for p in (_h+'/../cutout',_h+'/cutout') if os.path.isdir(p+'/conch'))
ISLAND={'conch':1,'tower':2,'xylo':3,'mill':4,'station':5,'castle':6}; BOX=(900,900) # 다 지은 모습이 이 안에 드는 배율(화면의 두 배쯤)
def bleed(im): # 투명한 가장자리에 안쪽 색을 번지게 해 테가 지지 않게
    k=np.ones((3,3),np.uint8); rgb=im[...,:3].copy(); a=im[...,3]
    for _ in range(3): d=cv2.dilate(rgb,k); m=a<8; rgb[m&(rgb.max(2)==0)]=d[m&(rgb.max(2)==0)]
    return np.dstack([rgb,a])
all_={}
for name,isl in ISLAND.items():
    rig=json.load(open(f'{CUT}/{name}/rig.json')); raw=[]
    for f in rig['order']:
        im=cv2.imread(f'{CUT}/{name}/{f}',-1); a=im[...,3]; ys,xs=np.where(a>6); raw.append((im[ys.min():ys.max()+1,xs.min():xs.max()+1],int(xs.min()),int(ys.min())))
    x0=min(x for _,x,_ in raw); y0=min(y for *_,y in raw); x1=max(x+i.shape[1] for i,x,_ in raw); y1=max(y+i.shape[0] for i,_,y in raw)
    K=min(BOX[0]/(x1-x0),BOX[1]/(y1-y0),1); items=[]
    for n,(im,x,y) in enumerate(raw):
        p=im.astype(np.float32); p[...,:3]*=p[...,3:]/255; w,h=max(2,round(im.shape[1]*K)),max(2,round(im.shape[0]*K)); q=cv2.resize(p,(w,h),interpolation=cv2.INTER_AREA); q[...,:3]=np.where(q[...,3:]>.5,q[...,:3]*255/np.maximum(q[...,3:],.5),0)
        q=np.clip(q,0,255).round().astype(np.uint8); q=bleed(cv2.copyMakeBorder(q,3,3,3,3,cv2.BORDER_CONSTANT)); items.append((n,q,(x+im.shape[1]/2-(x0+x1)/2),(y+im.shape[0]/2-y1)))
    AW=1000; x=y=row=0; pos=[None]*30; place=[]
    for n,q,cx,cy in sorted(items,key=lambda t:-t[1].shape[0]):
        h,w=q.shape[:2]
        if x+w>AW: x=0; y+=row+2; row=0
        place.append((q,x,y)); pos[n]=dict(x=x,y=y,w=w,h=h,cx=round(cx*K,1),cy=round(cy*K,1)); x+=w+2; row=max(row,h)
    at=np.zeros((y+row,AW,4),np.uint8)
    for q,x,y in place: at[y:y+q.shape[0],x:x+q.shape[1]]=q
    cv2.imwrite(f'{OUT}/{name}-atlas.webp',at,[cv2.IMWRITE_WEBP_QUALITY,88]); all_[str(isl)]=dict(name=name,w=round((x1-x0)*K),h=round((y1-y0)*K),pieces=pos); print(name,at.shape,os.path.getsize(f'{OUT}/{name}-atlas.webp'),round(K,3))
json.dump(all_,open(f'{OUT}/symbols.json','w'),separators=(',',':'))
