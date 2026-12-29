# 친구의 감은 눈을 낱장 묶음에 더한다. 쉬는 그림과 다른 곳(눈 둘레)만 오려 여섯째 조각으로 넣는다: 눈을 깜박일 때 그 위에 얹는다.
# 쓰는 법: pack-closed.py <감은 눈 폴더(<이름>/<a|b>-closed.webp)> <anime/friend> <rig/sheet-buddies.json> [이름 …]   두 번 돌려도 같다(다섯 장만 다시 읽는다)
import json,sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd
from rectpack import newPacker, PackingMode
src,out,js=sys.argv[1:4]; only=set(sys.argv[4:]); D=json.load(open(js)); wide=[]
for name in D:
    if only and name not in only: continue
    for form in 'ab':
        W,H,fr=D[name][form]; sheet=Image.open(f'{out}/{name}-{form}.webp').convert('RGBA'); cells=[(sheet.crop((x,y,x+w,y+h)),ox,oy) for x,y,w,h,ox,oy in fr[:5]]
        c=Image.open(f'{src}/{name}/{form}-closed.webp').convert('RGBA'); assert c.size==(640,640)
        rest=Image.new('RGBA',(640,640)); rest.paste(cells[0][0],cells[0][1:]); a=np.asarray(rest).astype(float); b=np.asarray(c).astype(float)
        pa=a[...,:3]*a[...,3:]/255; pb=b[...,:3]*b[...,3:]/255; d=np.abs(pa-pb).max(2); m=nd.gaussian_filter(d,1.2)>22
        m=nd.binary_dilation(nd.binary_opening(m,iterations=2),iterations=7); lab,n=nd.label(m)
        if not n: print('같은 그림',name,form); continue
        size=nd.sum(np.maximum(d-10,0),lab,range(1,n+1)); keep=np.isin(lab,[i+1 for i in range(n) if size[i]>0.18*max(size)]); keep=nd.binary_dilation(keep,iterations=2)
        al=np.clip(nd.gaussian_filter(keep.astype(float),2.2)*1.15,0,1); ys,xs=np.where(al>0.02); x0,x1,y0,y1=xs.min(),xs.max()+1,ys.min(),ys.max()+1
        p=np.asarray(c).copy(); p[...,3]=(p[...,3]*al).astype(np.uint8); patch=Image.fromarray(p[y0:y1,x0:x1]); wide.append((name,form,int(x1-x0),int(y1-y0),int(x0),int(y0),round(float(size.max()/size.sum()),2)))
        cells.append((patch,int(x0),int(y0))); best=None
        for w in range(640,1500,60):
            pk=newPacker(mode=PackingMode.Offline,rotation=False)
            for i,(im,_,_) in enumerate(cells): pk.add_rect(im.width+4,im.height+4,i)
            pk.add_bin(w,1600); pk.pack(); R=pk.rect_list()
            if len(R)<len(cells): continue
            ww=max(r[1]+r[3] for r in R); hh=max(r[2]+r[4] for r in R); ww=(ww+3)//4*4; hh=(hh+3)//4*4
            if best is None or ww*hh<best[0]: best=(ww*hh,ww,hh,R)
        _,ww,hh,R=best; S=Image.new('RGBA',(ww,hh)); F=[None]*6
        for _,x,y,w,h,i in R: im,ox,oy=cells[i]; S.paste(im,(x+2,y+2)); F[i]=[x+2,y+2,im.width,im.height,ox,oy]
        S.save(f'{out}/{name}-{form}.webp',quality=90,method=6); D[name][form]=[ww,hh,F]
json.dump(D,open(js,'w'),separators=(',',':')); open(js,'a').write('\n')
for w in wide: print(*w)
