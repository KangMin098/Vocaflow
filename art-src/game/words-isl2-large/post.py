# art-src/game/words-isl2-large/post.py — raw/<낱말>.t<k>.png → pics/<낱말>.webp (1024² 투명, 그림이 88%) 와 자동 검사.
# 사용: python post.py <낱말>[,...] [시도]   검사: 원본 한 변 >= 1024 · 알파 있음 · 떨어진 덩어리 · 가장자리 닿음
import sys,json,os
import numpy as np,cv2
from PIL import Image
k=int(sys.argv[2]) if len(sys.argv)>2 else 1; res={}
for w in sys.argv[1].split(','):
    p=f'raw/{w}.t{k}.png'; pr=[]
    if not os.path.exists(p): res[w]={'ok':False,'problems':['없음']}; continue
    im=Image.open(p).convert('RGBA'); a=np.array(im); W,H=im.size
    if min(W,H)<1024: pr.append(f'원본이 작음 {W}x{H}')
    al=a[...,3]
    if al.min()>200: pr.append('투명 바탕 아님')
    ys,xs=np.where(al>20)
    if len(ys)==0: res[w]={'ok':False,'problems':['빈 그림']}; continue
    y0,y1,x0,x1=ys.min(),ys.max()+1,xs.min(),xs.max()+1; c=a[y0:y1,x0:x1].astype(np.float32); c[...,:3]*=c[...,3:]/255
    f=900/max(c.shape[:2]); c=cv2.resize(c,None,fx=f,fy=f,interpolation=cv2.INTER_AREA if f<1 else cv2.INTER_CUBIC)
    A=np.clip(c[...,3:],1,255); col=np.where(c[...,3:]>0,c[...,:3]/A*255,0)
    out=np.zeros((1024,1024,4),np.float32); oy=(1024-c.shape[0])//2; ox=(1024-c.shape[1])//2
    out[oy:oy+c.shape[0],ox:ox+c.shape[1],:3]=col; out[oy:oy+c.shape[0],ox:ox+c.shape[1],3]=c[...,3]
    o=np.clip(out,0,255).astype(np.uint8)
    if max(o[0,:,3].max(),o[-1,:,3].max(),o[:,0,3].max(),o[:,-1,3].max())>8: pr.append('가장자리에 닿음')
    n,_,st,_=cv2.connectedComponentsWithStats((o[...,3]>90).astype(np.uint8),connectivity=8)
    big=[s for s in st[1:] if s[4]>2500]
    if len(big)>3: pr.append(f'떨어진 덩어리 {len(big)}')
    Image.fromarray(o,'RGBA').save(f'pics/{w}.webp',quality=92,method=6)
    res[w]={'ok':not pr,'problems':pr,'src':f'{W}x{H}','out':'1024x1024'}
d=json.load(open('check.json',encoding='utf-8')) if os.path.exists('check.json') else {}
d.update({f'{w}.t{k}':v for w,v in res.items()}); json.dump(d,open('check.json','w',encoding='utf-8'),ensure_ascii=False,indent=1)
for w,v in res.items(): print(w,'OK' if v['ok'] else v['problems'])
