# art-src/game/words-isl4/cut_felt.py
"""섬 4 낱말 그림 · 대조 장면(펠트 입체): 3x3 생성 시트(투명 바탕)를 칸마다 오려 앱 규격으로 만든다.
입력: rawf/<시트>-0.jpg · -1.jpg(흰 바탕에 올린 위/아래 반쪽, 시트 한 변 = 높이×2) · -m.jpg(투명도를 밝기로, 한 변 = 높이) · cells-felt.json
출력: <out>/words-NN.webp 800² 투명(칸 200) · pics/<낱말>.webp 480² · contrast/<장면>.webp 640²
검사: 빈 칸 · 옆 칸으로 넘어간 그림 · 너무 작은 그림. 글자·사람 얼굴·뜻은 다른 모델이 본다.
돌리기: python3 cut_felt.py <rawf> <cells-felt.json> <낱말차례.txt> <out>"""
import json,os,sys
import cv2,numpy as np
RAW,CELLS,ORDER,OUT=sys.argv[1:5]; cells=json.load(open(CELLS)); order=[l.split('|')[0] for l in open(ORDER) if '|' in l]
for d in ('pics','contrast'): os.makedirs(f'{OUT}/{d}',exist_ok=True)
bad=[]; done={}
def sheet(k):
    a,b,m=[cv2.imread(f'{RAW}/{k}-{x}.jpg') for x in ('0','1','m')]; h=a.shape[0]; s=2*h
    im=np.vstack([a[:,:s],b[:,:s]]); al=cv2.resize(m[:h,:h,0],(s,s),interpolation=cv2.INTER_CUBIC).astype(np.float32); al=np.clip((al-75)/(235-75),0,1)
    return im,al,s
def finish(t,q):
    inner=cv2.erode((q>.97).astype(np.uint8),np.ones((3,3),np.uint8)); g=t.astype(np.uint8)
    if inner.sum()>400: # 가장자리는 가장 가까운 안쪽 색으로 — 흰빛도 어두운 선도 남지 않는다
        _,lb=cv2.distanceTransformWithLabels(1-inner,cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL); yy,xx=np.where(inner>0); lut=np.zeros((lb.max()+1,2),int); lut[lb[yy,xx]]=np.stack([yy,xx],1); near=t[lut[lb][...,0],lut[lb][...,1]]; g=np.where(inner[...,None]>0,t,cv2.GaussianBlur(near,(3,3),0)).astype(np.uint8)
    return np.dstack([g,(q*255).astype(np.uint8)])
def split(k):
    """붙은 덩어리를 중심이 든 칸에 준다 — 칸 선을 조금 넘은 그림도 잘리지 않는다."""
    im,al,s=sheet(k); solid=(al>.35).astype(np.uint8); n,lab,st,cen=cv2.connectedComponentsWithStats(solid,connectivity=8); c=s/3; out=[]
    own={j:int(min(2,cen[j][1]//c))*3+int(min(2,cen[j][0]//c)) for j in range(1,n) if st[j][4]>90}
    for j in own:
        if st[j][2]>c*1.12 or st[j][3]>c*1.12: bad.append(f'{k}: 두 칸이 붙었다 {own[j]}')
    for i in range(9):
        ids=[j for j in own if own[j]==i]
        if not ids or sum(st[j][4] for j in ids)<c*c*.08: out.append(None); continue
        keep=cv2.dilate(np.isin(lab,ids).astype(np.uint8),np.ones((7,7),np.uint8)); a=al*keep
        ys,xs=np.where(a>.05); y0,y1,x0,x1=max(ys.min()-2,0),min(ys.max()+3,s),max(xs.min()-2,0),min(xs.max()+3,s)
        t=im[y0:y1,x0:x1].astype(np.float32); q=a[y0:y1,x0:x1]
        # 흰 바탕에 섞인 가장자리 색을 되돌린다: C = (보인 색 - 흰색(1-a)) / a
        out.append(finish(t,q))
    return out
def single(k):
    """한 장에 한 그림만 있는 보정본(s-<낱말>)"""
    im,al,s=sheet(k); ys,xs=np.where(al>.3); y0,y1,x0,x1=ys.min(),ys.max()+1,xs.min(),xs.max()+1; t=im[y0:y1,x0:x1].astype(np.float32); q=al[y0:y1,x0:x1]; return finish(t,q)
def fit(p,box,size):
    k=min(box/p.shape[0],box/p.shape[1]); q=p.astype(np.float32); q[...,:3]*=q[...,3:]/255; q=cv2.resize(q,None,fx=k,fy=k,interpolation=cv2.INTER_AREA if k<1 else cv2.INTER_CUBIC); al=np.clip(q[...,3:],0,255); q[...,:3]=np.where(al>0,q[...,:3]*255/np.maximum(al,1),0); q[...,3:]=al
    o=np.zeros((size,size,4),np.uint8); y,x=(size-q.shape[0])//2,(size-q.shape[1])//2; o[y:y+q.shape[0],x:x+q.shape[1]]=np.clip(q,0,255); return o
for k in cells:
    if not os.path.exists(f'{RAW}/{k}-m.jpg'): continue
    for w,p in zip(cells[k],split(k)):
        if p is None: bad.append(f'{k} {w}: 비었거나 작다'); continue
        done[w]=p; c=w not in order; cv2.imwrite(f'{OUT}/{"contrast" if c else "pics"}/{w}.webp',fit(p,608,640) if c else fit(p,452,480),[cv2.IMWRITE_WEBP_QUALITY,90])
for f in sorted(os.listdir(RAW)):
    if f.startswith('s-') and f.endswith('-m.jpg'):
        w=f[2:-6]; done[w]=single(f[:-6]); cv2.imwrite(f'{OUT}/pics/{w}.webp',fit(done[w],452,480),[cv2.IMWRITE_WEBP_QUALITY,90])
for n in range(0,len(order),16):
    o=np.zeros((800,800,4),np.uint8)
    for i,w in enumerate(order[n:n+16]):
        if w in done: y,x=i//4*200,i%4*200; o[y:y+200,x:x+200]=fit(done[w],186,200)
    if o.any(): cv2.imwrite(f'{OUT}/words-{n//16+1:02d}.webp',o,[cv2.IMWRITE_WEBP_QUALITY,92])
print('낱말',sum(w in done for w in order),'/',len(order),'장면',sum(w not in order for w in done)); print('검사',bad or '통과')
