# art-src/game/words-isl3b/cut.py — 3x3 투명 시트를 칸마다 오려 pics/<낱말>.webp 480² 로 만들고 자동 검사한다.
# 사용: python cut.py <시트 번호> [시도 번호]  → pics/ · check.json(시트별 검사 결과)
# 검사: 빈 칸 · 옆 칸으로 넘어감(덩어리가 칸을 12% 넘게 벗어남) · 너무 작음(칸 면적 8% 미만) · 가장자리 닿음(480² 가장자리 알파) · 크기 · 투명 바탕(알파 0 비율)
import sys,json,os
import numpy as np,cv2
from PIL import Image
n=int(sys.argv[1]); k=int(sys.argv[2]) if len(sys.argv)>2 else 1
cells=[l.rstrip('\n').split('|')[0] for l in open('cells.txt',encoding='utf-8') if '|' in l][(n-1)*9:n*9]
im=np.array(Image.open(f'raw/f{n:02d}.t{k}.png').convert('RGBA')); H,W=im.shape[:2]; s=min(H,W); c=s/3
al=im[...,3]; solid=(al>90).astype(np.uint8)
N,lab,st,cen=cv2.connectedComponentsWithStats(solid,connectivity=8)
own={j:int(min(2,cen[j][1]//c))*3+int(min(2,cen[j][0]//c)) for j in range(1,N) if st[j][4]>120}
res={}; os.makedirs('pics',exist_ok=True)
for i,w in enumerate(cells[:9]):
    ids=[j for j in own if own[j]==i]; prob=[]
    if not ids or sum(st[j][4] for j in ids)<c*c*.04: res[w]={'ok':False,'problems':['빈 칸 또는 너무 작음']}; continue
    keep=np.isin(lab,ids)
    keep=cv2.dilate(keep.astype(np.uint8),np.ones((9,9),np.uint8))>0
    a=np.where(keep,al,0); ys,xs=np.where(a>8); y0,y1,x0,x1=ys.min(),ys.max()+1,xs.min(),xs.max()+1
    if (x1-x0)>c*1.12 or (y1-y0)>c*1.12: prob.append('칸을 넘어감(두 칸이 붙었거나 큼)')
    crop=im[y0:y1,x0:x1].copy(); crop[...,3]=a[y0:y1,x0:x1]
    h,wd=crop.shape[:2]; f=422/max(h,wd)
    r=cv2.resize(crop.astype(np.float32)*np.array([1,1,1,1],np.float32),None,fx=f,fy=f,interpolation=cv2.INTER_AREA)
    # 알파가 곱해진 채 줄이기: 색 번짐 방지
    pm=crop.astype(np.float32); pm[...,:3]*=pm[...,3:]/255; pm=cv2.resize(pm,None,fx=f,fy=f,interpolation=cv2.INTER_AREA)
    aa=np.clip(pm[...,3:],1,255); col=np.where(pm[...,3:]>0,pm[...,:3]/aa*255,0); out=np.zeros((480,480,4),np.float32)
    oy=(480-pm.shape[0])//2; ox=(480-pm.shape[1])//2; out[oy:oy+pm.shape[0],ox:ox+pm.shape[1],:3]=col; out[oy:oy+pm.shape[0],ox:ox+pm.shape[1],3]=pm[...,3]
    o=np.clip(out,0,255).astype(np.uint8)
    edge=max(o[0,:,3].max(),o[-1,:,3].max(),o[:,0,3].max(),o[:,-1,3].max())
    if edge>8: prob.append('가장자리에 닿음')
    cover=max(pm.shape[:2])/480
    if cover<.7: prob.append('그림이 작음')
    Image.fromarray(o,'RGBA').save(f'pics/{w}.webp',quality=92,method=6)
    res[w]={'ok':not prob,'problems':prob,'fill':round(cover,2),'transparent':round(float((o[...,3]==0).mean()),2)}
p='check.json'; d=json.load(open(p,encoding='utf-8')) if os.path.exists(p) else {}
d[f'f{n:02d}.t{k}']=res; json.dump(d,open(p,'w',encoding='utf-8'),ensure_ascii=False,indent=1)
for w,v in res.items(): print(w,'OK' if v['ok'] else v['problems'])
