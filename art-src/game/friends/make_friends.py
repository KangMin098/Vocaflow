# 섬 친구의 관절 그림 — 그래픽 세션이 준 조각(../cutout/friends/<이름>, 두 판정 통과)을 화면 크기로 줄여 친구마다 한 장으로 모은다. 새로 그리는 것은 없다.
# 돌리기: python make_friends.py <out dir>   → <out>/<이름>-atlas.webp + friends.json
import cv2,json,numpy as np,os,sys
OUT=sys.argv[1]; _h=os.path.dirname(os.path.abspath(__file__)); CUT=next(p for p in (_h+'/../cutout/friends',_h+'/cutout/friends') if os.path.isdir(p)); K=.42; k3=np.ones((3,3),np.uint8)
# 원화가 관절을 조각 가운데로 적은 것은 붙는 자리로 고친다(꼬리 뿌리 · 모자 챙)
JOINT={('squirrel','tail'):[1000,1230],('squirrel','cap'):[843,470],('penguin','cap'):[1003,520],('hedgehog','scarf'):[1003,770]}
def bleed(im):
    rgb=im[...,:3].copy(); a=im[...,3]
    for _ in range(3): d=cv2.dilate(rgb,k3); m=(a<8)&(rgb.max(2)==0); rgb[m]=d[m]
    return np.dstack([rgb,a])
out={}
for name in ('hedgehog','squirrel','penguin'):
    rig=json.load(open(f'{CUT}/{name}/rig.json')); parts={}; items=[]; bottom=0; top=9999
    for n,p in rig['parts'].items():
        im=cv2.imread(f'{CUT}/{name}/{p["file"]}',-1); h,w=im.shape[:2]; a=cv2.erode(im[...,3],k3); im[...,3]=cv2.GaussianBlur(a,(0,0),.7); ys,xs=np.where(im[...,3]>4)
        if len(ys)==0: continue # 빈 겹(펭귄의 다문 부리는 머리 그림에 이미 있다)
        x0,x1,y0,y1=max(0,xs.min()-4),min(w,xs.max()+5),max(0,ys.min()-4),min(h,ys.max()+5); q=im[y0:y1,x0:x1].astype(np.float32); q[...,:3]*=q[...,3:]/255; q=cv2.resize(q,(max(2,round((x1-x0)*K)),max(2,round((y1-y0)*K))),interpolation=cv2.INTER_AREA); q[...,:3]=np.where(q[...,3:]>.5,q[...,:3]*255/np.maximum(q[...,3:],.5),0)
        items.append((n,bleed(np.clip(q,0,255).round().astype(np.uint8)))); parts[n]=dict(parent=p['parent'],joint=JOINT.get((name,n),p['joint']),center=p['center'],off=[float((x0+x1)/2-w/2),float((y0+y1)/2-h/2)],rot=p['rotation_deg'],z=p['z'])
        if not n.startswith(('eyes','mouth')): bottom=max(bottom,p['center'][1]+(y1-h/2)); top=min(top,p['center'][1]+(y0-h/2))
    AW=1000; x=y=row=0; pos={}; place=[]
    for n,q in sorted(items,key=lambda t:-t[1].shape[0]):
        h,w=q.shape[:2]
        if x+w>AW: x=0; y+=row+2; row=0
        place.append((q,x,y)); pos[n]=dict(x=x,y=y,w=w,h=h); x+=w+2; row=max(row,h)
    at=np.zeros((y+row,AW,4),np.uint8)
    for q,x,y in place: at[y:y+q.shape[0],x:x+q.shape[1]]=q
    cv2.imwrite(f'{OUT}/{name}-atlas.webp',at,[cv2.IMWRITE_WEBP_QUALITY,88]); out[name]=dict(scale=K,ground=round(float(bottom)),height=round(float(bottom-top)),parts=parts,frames=pos); print(name,at.shape,os.path.getsize(f'{OUT}/{name}-atlas.webp'),bottom-top)
json.dump(out,open(f'{OUT}/friends.json','w'),separators=(',',':'))
