# 쪽 그림에서 주인공만 떼어 낸다: 하늘·풀·벽·바닥 색을 배경으로 알려 주고 GrabCut
import cv2,numpy as np,os
S=os.environ['STORY2_DIR'].rstrip('/')+'/'
FILL={4:[[(820,195),(900,195),(900,225),(820,225)]]}
CLR={1:[[(1099,535),(1107,535),(1107,598),(1096,598)]],5:[[(1228,640),(1228,752),(1206,800),(745,978),(860,1010),(1330,840),(1330,640)]]}
def cut(n,rect,kind,name,close=7,mn=1500):
    im=cv2.imread(S+f'p{n}.png'); lab=cv2.cvtColor(im,cv2.COLOR_BGR2LAB).astype(np.float32); hsv=cv2.cvtColor(im,cv2.COLOR_BGR2HSV); H,Sa,V=cv2.split(hsv)
    x0,y0,x1,y1=rect; m=np.full(H.shape,cv2.GC_PR_FGD,np.uint8)
    if kind=='tree': bg=((H>92)&(H<115)&(V>140))|((np.arange(1024)[:,None]>790)&(H>30)&(H<50))
    elif kind=='out': bg=((H>92)&(H<115)&(V>140)&(Sa>45))|((H>30)&(H<50)&(Sa>90))
    else: # 방: 벽·바닥색은 채도가 낮고 밝다
        bg=(Sa<100)&(V>190)
    if kind=='car':pass
    m[bg]=cv2.GC_BGD if kind!='room' else cv2.GC_PR_BGD
    m[cv2.erode(bg.astype(np.uint8),np.ones((9,9)))>0]=cv2.GC_BGD
    fg=cv2.erode((~bg).astype(np.uint8),np.ones((15,15)) if n not in(3,6) else np.ones((5,5)))>0
    if kind=='room': fg&=(Sa>125)
    m[fg]=cv2.GC_FGD
    o=np.ones(H.shape,bool);o[y0:y1,x0:x1]=False;m[o]=cv2.GC_BGD
    if n==4: # 유리창은 하늘색이라 배경에서 뺀다
        for p in ([(380,1250-1024+60),(420,240),(620,240),(720,290),(705,450),(370,450)],[(750,220),(930,210),(1050,380),(790,420)]): 
            z=np.zeros(H.shape,np.uint8); cv2.fillPoly(z,[np.array(p)],1); m[z>0]=cv2.GC_FGD
    b=np.zeros((1,65));f=np.zeros((1,65)); cv2.grabCut(im,m,None,b,f,5,cv2.GC_INIT_WITH_MASK)
    a=((m==1)|(m==3)).astype(np.uint8); a=cv2.morphologyEx(a,cv2.MORPH_CLOSE,cv2.getStructuringElement(2,(close,close)))
    if kind!='tree' and kind!='room': a[bg&(cv2.erode(bg.astype(np.uint8),np.ones((5,5)))>0)&(n!=4)]=0
    q,l,st,_=cv2.connectedComponentsWithStats(a); a=np.isin(l,[i for i in range(1,q) if st[i,4]>mn]).astype(np.uint8)
    a=cv2.morphologyEx(a,cv2.MORPH_OPEN,cv2.getStructuringElement(2,(3,3))); a=cv2.erode(a,np.ones((3,3)))
    q,l,st,_=cv2.connectedComponentsWithStats(a); 
    if n!=3: a=(l==1+np.argmax(st[1:,4])).astype(np.uint8)
    for p in FILL.get(n,[]): cv2.fillPoly(a,[np.array(p)],1)
    for p in CLR.get(n,[]): cv2.fillPoly(a,[np.array(p)],0)
    hole=(cv2.erode(a,np.ones((3,3)))==0).astype(np.uint8); fill=cv2.inpaint(im,(hole&cv2.dilate(a,np.ones((15,15))))*255,3,cv2.INPAINT_TELEA)
    al=cv2.GaussianBlur(a.astype(np.float32),(0,0),1.1); cv2.imwrite(name+'.png',np.dstack([fill,(al*255).astype(np.uint8)]))
    A=al[...,None]; return cv2.resize((fill*A+np.array([200,60,200])*(1-A)).astype(np.uint8),(768,512))
if __name__=='__main__':
    o=[cut(1,(160,10,1440,990),'out','horse'),cut(2,(100,5,1420,995),'tree','tree'),cut(3,(540,340,1010,770),'out','mouse',5,400),cut(4,(110,90,1410,960),'out','car',15),cut(5,(80,30,1420,990),'room','bigbox',9),cut(6,(580,430,1000,710),'room','smallbox',5,400)]
    cv2.imwrite('seg2.jpg',np.vstack([np.hstack(o[i:i+2]) for i in (0,2,4)]))
