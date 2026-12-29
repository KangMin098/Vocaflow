"""1536x1024 배경: 위·아래 화면 두 장을 이어 붙여 webp 로. python3 wide.py <이름> <출력>"""
import sys,cv2,numpy as np,os
n,out=sys.argv[1:3]; a,b=[cv2.imread(f'rawf/{n}-{x}.jpg') for x in '01']; W=a.shape[1]; hh=a.shape[0]; H=round(W/1.5)
best=min(range(-4,5),key=lambda d:np.abs(a[H-hh+d+4:hh-4].astype(int)-b[4:2*hh-H-d-4].astype(int)).mean()); y=H-hh+best
w=np.linspace(0,1,hh-y)[:,None,None]; m=np.vstack([a[:y],(a[y:]*(1-w)+b[:hh-y]*w).astype('uint8'),b[hh-y:]])
cv2.imwrite(out,cv2.resize(m,(1536,1024),interpolation=cv2.INTER_AREA),[cv2.IMWRITE_WEBP_QUALITY,92]); print(n,best,round(np.abs(a[y:].astype(int)-b[:hh-y]).mean(),2),os.path.getsize(out))
