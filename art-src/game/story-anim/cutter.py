# 쪽 그림에서 주인공 떼기(공용). 배경색을 줄마다 상자 밖에서 재어 seed 로 주고 GrabCut 으로 가른다.
# 쓰기: from cutter import cut — cut(그림, 이름, (x0,y0,x1,y1), hole=[배경인 구멍 점], fg=[꼭 주인공인 다각형], bg=[꼭 배경인 다각형])
import cv2,numpy as np,os
def rowbg(lab,x0,x1,side): # 줄마다 배경색 후보 둘(왼쪽·오른쪽)
    c=[]
    if x0>12 and 'l' in side: c.append(np.median(lab[:,max(0,x0-60):x0-4],1))
    if x1<1524 and 'r' in side: c.append(np.median(lab[:,x1+4:min(1536,x1+60)],1))
    return [cv2.GaussianBlur(q.astype(np.float32)[:,None],(1,9),0) for q in c]
def cut(path,name,rect,hole=(),fg=(),bg=(),tol=9,side='lr',it=6,dark=52,keep=1,erode=1,extra=(),out='',wipe=None,close=5):
    # out: 's' 하늘색 'g' 풀색을 끝에 다시 뺀다. wipe: 먼저 지울 흰 김이 있는 상자
    im=cv2.imread(path)
    if wipe:
        h=cv2.cvtColor(im,cv2.COLOR_BGR2HSV); w=((h[...,1]<75)&(h[...,2]>120)).astype(np.uint8); z=np.zeros_like(w); X0,Y0,X1,Y1=wipe; z[Y0:Y1,X0:X1]=w[Y0:Y1,X0:X1]; im=cv2.inpaint(im,cv2.dilate(z,np.ones((13,13)))*255,9,cv2.INPAINT_TELEA)
    hs=cv2.cvtColor(im,cv2.COLOR_BGR2HSV); Hh,Ss,Vv=cv2.split(hs); cls=np.zeros(Hh.shape,bool)
    if 's' in out: cls|=(Hh>88)&(Hh<118)&(Ss>18)&(Vv>(150 if 'n' not in out else 0))&((Ss<150)|('S' in out))
    if 'g' in out: cls|=(Hh>30)&(Hh<62)&(Ss>70)&(Vv>88)
    if 'w' in out: cls|=(Ss>70)
    keepm=np.zeros(Hh.shape,np.uint8)
    for p in fg: cv2.fillPoly(keepm,[np.int32(p)],1)
    cls&=keepm==0; 
    lab=cv2.cvtColor(im,cv2.COLOR_BGR2LAB).astype(np.float32); x0,y0,x1,y1=rect
    cand=rowbg(lab,x0,x1,side)+[np.full((1024,1,3),cv2.cvtColor(np.uint8([[e]]),cv2.COLOR_BGR2LAB)[0,0].astype(np.float32)) for e in extra]
    near=np.full(lab.shape[:2],1e9,np.float32)
    for c in cand:
        d=lab-c; ab=np.hypot(d[...,1],d[...,2]); L=d[...,0]; near=np.minimum(near,np.where((L>-dark)&(L<18),ab,ab+20))
    m=np.full(near.shape,cv2.GC_PR_BGD,np.uint8); m[near>tol*1.5]=cv2.GC_PR_FGD
    m[cv2.erode((near>tol*2.2).astype(np.uint8),np.ones((9,9)))>0]=cv2.GC_FGD
    m[cv2.erode((near<tol).astype(np.uint8),np.ones((5,5)))>0]=cv2.GC_BGD
    o=np.ones(m.shape,bool); o[y0:y1,x0:x1]=False; m[o]=cv2.GC_BGD
    for p in fg: z=np.zeros(m.shape,np.uint8); cv2.fillPoly(z,[np.int32(p)],1); m[z>0]=cv2.GC_FGD
    for p in bg: z=np.zeros(m.shape,np.uint8); cv2.fillPoly(z,[np.int32(p)],1); m[z>0]=cv2.GC_BGD
    cv2.grabCut(im,m,None,np.zeros((1,65)),np.zeros((1,65)),it,cv2.GC_INIT_WITH_MASK)
    a=((m==1)|(m==3)).astype(np.uint8); a=cv2.morphologyEx(a,cv2.MORPH_CLOSE,cv2.getStructuringElement(2,(close,close))); a[cls]=0; a=cv2.morphologyEx(a,cv2.MORPH_OPEN,cv2.getStructuringElement(2,(7,7)))
    q,l,st,_=cv2.connectedComponentsWithStats(a); idx=1+np.argsort(-st[1:,4])[:keep]; a=np.isin(l,idx).astype(np.uint8)
    q,l,st,_=cv2.connectedComponentsWithStats(1-a,connectivity=4); H=[l[int(y),int(x)] for x,y in hole]
    for i in range(1,q):
        if i not in H and not (l[0]==i).any() and not(l[-1]==i).any() and not(l[:,0]==i).any(): 
            if cls[l==i].mean()<.35: a[l==i]=1
    a=cv2.morphologyEx(a,cv2.MORPH_OPEN,cv2.getStructuringElement(2,(5,5)))
    if erode: a=cv2.erode(a,np.ones((3,3)))
    e=(cv2.erode(a,np.ones((3,3)))==0).astype(np.uint8); fill=cv2.inpaint(im,(e&cv2.dilate(a,np.ones((13,13))))*255,3,cv2.INPAINT_TELEA)
    al=cv2.GaussianBlur(a.astype(np.float32),(0,0),1.1); out=np.dstack([fill,(al*255).astype(np.uint8)]); cv2.imwrite(f'cut/{name}.png',out); return out
def show(names,path,cols=6):
    t=[]
    for n in names:
        c=cv2.imread(f'cut/{n}.png',-1); A=c[...,3:]/255; t.append(cv2.resize((c[...,:3]*A+np.array([200,60,200])*(1-A)).astype(np.uint8),(420,280)))
    while len(t)%cols: t.append(np.zeros((280,420,3),np.uint8))
    cv2.imwrite(path,np.vstack([np.hstack(t[i:i+cols]) for i in range(0,len(t),cols)]))
