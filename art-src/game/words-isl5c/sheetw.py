# art-src/game/words-isl5c/sheetw.py — out/pics 의 낱말 그림을 흰 바탕 접촉 시트(6열, 이름 표시)로 → out/contact.png
import cv2,numpy as np,glob,os
fs=sorted(glob.glob('out/pics/*.webp')); T=[]
for f in fs:
    im=cv2.imread(f,-1); a=im[...,3:4]/255.0; t=(im[...,:3]*a+255*(1-a)).astype(np.uint8); t=cv2.resize(t,(260,260))
    cv2.putText(t,os.path.basename(f)[:-5],(4,16),cv2.FONT_HERSHEY_SIMPLEX,.5,(0,0,200),1); T.append(t)
while len(T)%6: T.append(np.full((260,260,3),255,np.uint8))
cv2.imwrite('out/contact.png',np.vstack([np.hstack(T[i:i+6]) for i in range(0,len(T),6)]))
