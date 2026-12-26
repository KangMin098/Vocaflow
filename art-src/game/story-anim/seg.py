import cv2,numpy as np
import os
S=os.environ['STORY_DIR'].rstrip('/')+'/'  # art-src/game/story/unit-fit-move-together
EX={2:[(0,500,340,720)],1:[(0,0,390,300)],3:[(0,250,240,560)]}
FP={1:[[(278,130),(274,105),(284,86),(305,60),(332,45),(365,38),(400,45),(428,62),(448,88)]],
2:[[(425,268),(470,266),(482,326),(446,332),(438,292)],[(335,45),(337,26),(357,11),(382,8),(407,12),(419,33),(412,45),(397,60),(378,62)]],
3:[[(440,347),(480,376),(503,392),(490,402),(450,400),(430,370)],[(281,9),(300,12),(317,28),(311,38),(298,57),(276,63),(246,50),(233,49),(241,25),(258,12)],[(330,290),(395,280),(400,300),(340,310)]],
4:[[(420,306),(432,312),(438,330),(432,345),(410,345),(402,310)],[(341,44),(345,29),(360,13),(375,7),(400,11),(417,28),(417,40),(396,62),(364,62)]]}
def grab(n,bgf,rect,it=6):
    im=cv2.imread(S+f'p{n}.png'); hsv=cv2.cvtColor(im,cv2.COLOR_BGR2HSV)
    H,Sa,V=cv2.split(hsv)
    sky=(H>95)&(H<112)&(V>150)&(Sa>60)
    grass=(H>33)&(H<48)&(V>105)&(Sa>120)
    pink=((H>165)|(H<4))&(Sa>70)&(V>120)
    yellow=(H>20)&(H<29)&(Sa>170)&(V>150)
    navy=(H>105)&(H<120)&(V<125)&(Sa>90)
    hat=(H>60)&(H<85)&(V<150)&(Sa>90)
    m=np.full(H.shape,cv2.GC_PR_BGD,np.uint8)
    cream=((H>8)&(H<35)&(Sa<110)&(V>140))
    dark=(V<90)&(Sa<200)
    fg=pink|yellow|navy|hat|cream|dark
    for (a0,b0,a1,b1) in EX.get(n,[]): fg[b0:b1,a0:a1]=False
    m[fg]=cv2.GC_PR_FGD
    m[cv2.erode(fg.astype(np.uint8),np.ones((7,7)))>0]=cv2.GC_FGD
    m[bgf(sky,grass)]=cv2.GC_BGD
    x0,y0,x1,y1=rect; o=np.ones(H.shape,bool);o[y0:y1,x0:x1]=False;m[o]=cv2.GC_BGD
    b=np.zeros((1,65));f=np.zeros((1,65))
    cv2.grabCut(im,m,None,b,f,it,cv2.GC_INIT_WITH_MASK)
    a=((m==1)|(m==3)).astype(np.uint8)
    a=cv2.morphologyEx(a,cv2.MORPH_CLOSE,cv2.getStructuringElement(2,(9,9)))
    n_,l,st,_=cv2.connectedComponentsWithStats(a); a=np.isin(l,[q for q in range(1,n_) if st[q,4]>3000]).astype(np.uint8)
    inv=1-a; n_,l,st,_=cv2.connectedComponentsWithStats(inv)
    for i in range(1,n_):
        c=l==i
        if st[i,4]<40000 and (sky|grass)[c].mean()<.35: a[c]=1
    a[sky|grass]=0
    for p in FP[n]: cv2.fillPoly(a,[np.array(p)*2],1)
    if n==4: cv2.fillPoly(a,[np.array([(326,38),(342,48),(344,68),(326,68)])*2],0)
    a=cv2.morphologyEx(a,cv2.MORPH_CLOSE,np.ones((3,3)))
    a=cv2.morphologyEx(a,cv2.MORPH_OPEN,cv2.getStructuringElement(2,(5,5)))
    return im,a
R={1:(370,0,1110,830),2:(190,0,1420,960),3:(220,0,1160,1024),4:(290,0,1240,1010)}
out=[]
for n,r in R.items():
    im,a=grab(n,lambda s,g:s|g,r)
    a=cv2.erode(a,np.ones((3,3)))
    # 가장자리 색 번짐 막기
    hole=(cv2.erode(a,np.ones((3,3)))==0).astype(np.uint8)
    near=cv2.dilate(a,np.ones((15,15)))
    fill=cv2.inpaint(im,(hole&near)*255,3,cv2.INPAINT_TELEA)
    al=cv2.GaussianBlur(a.astype(np.float32),(0,0),1.1)
    rgba=np.dstack([fill,(al*255).astype(np.uint8)])
    cv2.imwrite(f'c{n}.png',rgba)
    bg=np.full(im.shape,(200,60,200),np.uint8); A=al[...,None]
    out.append(cv2.resize((fill*A+bg*(1-A)).astype(np.uint8),(768,512)))
cv2.imwrite('seg.jpg',np.vstack([np.hstack(out[:2]),np.hstack(out[2:])]))
