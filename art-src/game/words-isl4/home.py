"""투명한 땅 층(1536x1024): python3 home.py <이름> <출력>"""
import sys,cv2,numpy as np,subprocess
n,out=sys.argv[1:3]; subprocess.run(['python3','wide.py',n,'/tmp/h.webp']); t=cv2.imread('/tmp/h.webp').astype(np.float32); m=cv2.imread(f'rawf/{n}-m.jpg',0); h=m.shape[0]; a=cv2.resize(m[:,:round(h*1.5)-1],(1536,1024),interpolation=cv2.INTER_CUBIC).astype(np.float32); a=np.clip((a-60)/180,0,1); a[:, -3:]=a[:,-4:-3]
nb,lab,st,_=cv2.connectedComponentsWithStats((a>.3).astype(np.uint8)); keep=np.zeros_like(a,np.uint8)
for j in range(1,nb):
    if st[j][4]>150: keep[lab==j]=1
a*=cv2.dilate(keep,np.ones((5,5),np.uint8)); inner=cv2.erode((a>.97).astype(np.uint8),np.ones((3,3),np.uint8),borderValue=1)
_,lb=cv2.distanceTransformWithLabels(1-inner,cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL); yy,xx=np.where(inner>0); lut=np.zeros((lb.max()+1,2),int); lut[lb[yy,xx]]=np.stack([yy,xx],1); near=t[lut[lb][...,0],lut[lb][...,1]]; g=np.where(inner[...,None]>0,t,near); g[a==0]=0
cv2.imwrite(out,np.dstack([g,a*255]).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,92]); print(out,a.mean())
i=np.dstack([g]); bg=np.full_like(t,(230,190,130)); cv2.imwrite('/tmp/m.jpg',(g*a[...,None]+bg*(1-a[...,None]))[250:560].astype('uint8'))
