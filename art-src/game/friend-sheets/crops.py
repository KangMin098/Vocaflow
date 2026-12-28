# art-src/game/friend-sheets/crops.py <시트.jpg> <섬번호> — 시트(위=첫 모습·아래=자란 뒤, 다섯 칸)에서 친구·모습별 참조를 오려 C:/vf-raw/friend-ref/isl<N>-<k>-<a|b>.png 로.
import cv2,sys,numpy as np
src,isl=sys.argv[1],sys.argv[2]; im=cv2.imread(src); h,w=im.shape[:2]
for k in range(5):
    for f,(y0,y1) in (('a',(0,h*0.43)),('b',(h*0.43,h))):
        c=im[int(y0):int(y1),int(k*w/5):int((k+1)*w/5)]
        m=(c.min(axis=2)<235); ys,xs=np.where(m); y0_,y1_,x0_,x1_=ys.min(),ys.max(),xs.min(),xs.max()
        c=c[max(y0_-8,0):y1_+8,max(x0_-8,0):x1_+8]
        cv2.imwrite(f'C:/vf-raw/friend-ref/isl{isl}-{k+1}-{f}.png',c); print(isl,k+1,f,c.shape[:2])
