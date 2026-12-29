# Codex 의 굿즈 그림(goods-isl1) → 틀이 읽는 이름과 크기. 선반용 작은 그림 · 앞으로 나올 때의 큰 그림(-big) · 돌리는 여덟 칸(-spin).
# python3 pack-goods.py <goods-isl1> <anime 폴더> <rig/goods-list.json>
import sys,os,glob,json
import numpy as np
from PIL import Image,ImageFilter
src,anime,out=sys.argv[1:4];D=anime+'/goods';os.makedirs(D,exist_ok=True)
KIND={'badge':'badge','keychain':'keyring','plush':'doll','stand':'stand','sticker':'sticker','figure':'figure','large-figure':'scene','poster':'poster','leaf-charm':'keyring','shell-charm':'keyring'};HERO={'kit':'pip','jun':'tug','mo':'fen','ari':'zig'}
def trim(a): b=a.getchannel('A').point(lambda v:255 if v>10 else 0).getbbox();return a.crop(b)
def clean(a):
    # 배경을 지울 때 남은 옅은 막을 걷는다: 바깥 테두리의 흐린 값보다 낮은 것은 비운다. 몸에서 떨어진 옅은 얼룩도 지운다
    v=np.asarray(a).astype(float).copy();A=v[...,3];e=np.concatenate([A[:60].ravel(),A[:,:60].ravel(),A[:,-60:].ravel()]);t=min(150,np.percentile(e,99)*1.25+4) if e.max()>6 else 0
    near=np.asarray(Image.fromarray(((A>235)*255).astype('uint8')).filter(ImageFilter.MaxFilter(25)))>0;v[...,3]=np.where(near,np.clip((A-t)/(255-t),0,1)*255,0) if t else A;return Image.fromarray(v.astype('uint8'))
def fit(a,m): a=a.copy();a.thumbnail((m,m),Image.LANCZOS);return a
ids=[];spins=[]
for f in sorted(glob.glob(src+'/*/*.webp')):
    n=os.path.basename(f)[:-5];w=os.path.basename(os.path.dirname(f))
    if n.endswith('-s'): continue
    i=f'hat-{w}' if n=='hat' else f'scarf-{w}' if n=='scarf' else f'{w}-{KIND[n]}';a=trim(Image.open(f).convert('RGBA'));fit(a,300).save(f'{D}/{i}.webp',quality=88);fit(a,820).save(f'{D}/{i}-big.webp',quality=86);ids.append(i)
    if n=='scarf': # 목에 두른 때: 고리의 빈 곳을 안쪽 그늘로 메운다(옷이 비치지 않게)
        import cv2;v=np.asarray(fit(a,300)).copy();m=(v[...,3]>60).astype('uint8');h=np.pad(m,1);cv2.floodFill(h,None,(0,0),1);hole=cv2.GaussianBlur(cv2.dilate((h[1:-1,1:-1]==0).astype('uint8'),np.ones((5,5),'uint8')).astype(float),(5,5),0);c=v[...,:3][m>0].mean(0)*.5;o=v[...,3:]/255.;rgb=v[...,:3]*o+c*(1-o);al=np.maximum(v[...,3],hole*255);v[...,:3]=np.where(hole[...,None]>0,rgb,v[...,:3]);v[...,3]=al;Image.fromarray(v.astype('uint8')).save(f'{D}/{i}.webp',quality=88)
    T=sorted(glob.glob(f'{src}/{w}/turn/{n}/[0-9][0-9][0-9].webp'))
    if len(T)==8:
        P=[clean(Image.open(t).convert('RGBA')) for t in T]
        if w=='tav': P[2]=P[6].transpose(Image.FLIP_LEFT_RIGHT) # 90도 그림이 거꾸로 돌아 있다(Codex 에 적었다)
        B=[p.getchannel('A').point(lambda v:255 if v>10 else 0).getbbox() for p in P];x=min(b[0] for b in B);y=min(b[1] for b in B);X=max(b[2] for b in B);Y=max(b[3] for b in B);cw=round((X-x)*480/(Y-y));S=Image.new('RGBA',(cw*8,480))
        for k,p in enumerate(P): S.paste(p.crop((x,y,X,Y)).resize((cw,480),Image.LANCZOS),(k*cw,0))
        S.save(f'{D}/{i}-spin.webp',quality=84);spins.append(i)
json.dump({'have':ids,'spins':spins},open(out,'w'),separators=(',',':'));print(len(ids),len(spins),sum(os.path.getsize(f) for f in glob.glob(D+'/*'))//1024,'KB',Image.open(D+'/pip-figure-spin.webp').size,Image.open(D+'/dov-figure-spin.webp').size)
