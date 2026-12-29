# art-src/game/keepers/cut.py <이름>... — C:/vf-raw/keeper/sheet/<이름>.png(2x2 투명) → 앱 papercut/keeper/<이름>/<rest|greet|talk|joy>.webp (640², 가운데 · 아래 y=590, 네 장 같은 배율).
import cv2,numpy as np,sys,os
POSES=['rest','greet','talk','joy']; H=os.path.dirname(os.path.abspath(__file__)); APP=os.path.abspath(f'{H}/../../../apps/web/public/kids/papercut/keeper')
THR=90; S=640; FOOT=590
for n in sys.argv[1:]:
    p=f'C:/vf-raw/keeper/sheet/{n}.png'; im=cv2.imread(p,-1)
    if im is None or im.shape[2]!=4: print('알파 없음',n); continue
    h,w=im.shape[:2]; cw,ch=w/2,h/2; al=im[...,3]
    cnt,lab,st,cen=cv2.connectedComponentsWithStats((al>THR).astype(np.uint8),connectivity=8)
    own={j:int(min(1,cen[j][1]//ch))*2+int(min(1,cen[j][0]//cw)) for j in range(1,cnt) if st[j][4]>60}
    cells=[];bad=[]
    for i in range(4):
        ids=[j for j in own if own[j]==i]
        if not ids: bad.append(f'칸{i+1} 빔'); cells.append(None); continue
        for j in ids:
            if st[j][2]>cw*1.1 or st[j][3]>ch*1.1: bad.append(f'칸{i+1} 붙음')
        keep=cv2.dilate(np.isin(lab,ids).astype(np.uint8),np.ones((9,9),np.uint8)); a=al*keep
        ys,xs=np.where(a>8); y0,y1,x0,x1=ys.min(),ys.max()+1,xs.min(),xs.max()+1
        q=im[y0:y1,x0:x1].copy(); q[...,3]=a[y0:y1,x0:x1]; cells.append(q)
    if cells[0] is None: print('rest 없음',n,bad); continue
    k=min(470/cells[0].shape[0],*[(S-40)/max(c.shape[0],c.shape[1]) for c in cells if c is not None])
    D=n.replace('-','/'); os.makedirs(f'{APP}/{D}',exist_ok=True)
    for i,q in enumerate(cells):
        if q is None: continue
        r=q.astype(np.float32); r[...,:3]*=r[...,3:]/255
        r=cv2.resize(r,None,fx=k,fy=k,interpolation=cv2.INTER_AREA if k<1 else cv2.INTER_CUBIC); a=np.clip(r[...,3:],0,255)
        r[...,:3]=np.where(a>0,r[...,:3]/np.maximum(a/255,1e-3),0); r=np.clip(r,0,255).astype(np.uint8)
        o=np.zeros((S,S,4),np.uint8); y=FOOT-r.shape[0]; x=(S-r.shape[1])//2
        y2=max(y,0); r=r[y2-y:]; xx=max(x,0); r=r[:,max(-x,0):max(-x,0)+S-xx]
        o[y2:y2+r.shape[0],xx:xx+r.shape[1]]=r[:S-y2,:]
        cv2.imwrite(f'{APP}/{D}/{POSES[i]}.webp',o,[cv2.IMWRITE_WEBP_QUALITY,92])
    print('오림',n,'배율',round(k,2),'검사',bad or '통과')
