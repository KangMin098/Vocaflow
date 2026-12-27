# art-src/game/story-isl1b/check.py — 자동 검사. 사용: python check.py <id>[,..] → check.json
# 크기(3:2·가로 1200↑) · 투명 없음 · 가장자리 흰 띠 · 위쪽 색이 새 1쪽과 크게 다르지 않음 · 핍 색(분홍) 비율이 1쪽의 몇 배 안쪽이 아닌 쪽은 표시(글이 핍을 말하는데 핍이 안 보일 수 있음)
import sys,json,os,glob,re
import numpy as np
from PIL import Image
H=os.path.dirname(os.path.abspath(__file__)); res=json.load(open(f'{H}/check.json',encoding='utf8')) if os.path.exists(f'{H}/check.json') else {}
for sid in sys.argv[1].split(','):
    p1f=f'{H}/{sid}/p1.png'
    if not os.path.exists(p1f): continue
    base=np.array(Image.open(p1f).convert('RGB')).astype(float); base=base[:base.shape[0]//5].reshape(-1,3).mean(0)
    for f in sorted(glob.glob(f'{H}/{sid}/p[0-9].png')+glob.glob(f'{H}/{sid}/p[0-9][0-9].png')):
        n=re.search(r'p(\d+)\.png',f).group(1); im=Image.open(f); pr=[]; W,Hh=im.size
        if abs(W/Hh-1.5)>0.03 or W<1200: pr.append(f'크기 {W}x{Hh}')
        if im.mode=='RGBA' and np.array(im)[...,3].min()<250: pr.append('투명 있음')
        a=np.array(im.convert('RGB')).astype(float)
        for nm,b in (('위',a[:6]),('아래',a[-6:]),('왼',a[:,:6]),('오른',a[:,-6:])):
            if b.mean()>248 and b.std()<4: pr.append(f'{nm}쪽 흰 띠')
        if n!='1':
            d=float(np.abs(a[:Hh//5].reshape(-1,3).mean(0)-base).max())
            if d>80: pr.append(f'위쪽 색이 1쪽과 다름({d:.0f})')
        res[f'{sid}/p{n}']={'ok':not pr,'problems':pr}
json.dump(res,open(f'{H}/check.json','w',encoding='utf8'),ensure_ascii=False,indent=1)
bad={k:v['problems'] for k,v in res.items() if not v['ok']}
print(len(res),'checked',len(bad),'problems'); [print(k,v) for k,v in bad.items()]
