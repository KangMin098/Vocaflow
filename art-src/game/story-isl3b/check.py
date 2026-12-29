# art-src/game/story-isl3b/check.py — 쪽 그림 자동 검사. 사용: python check.py <id>[,..]  → check.json
# 검사: 크기(가로형 3:2, 가로 1200↑) · 투명 없음 · 가장자리 흰 띠/액자 없음 · 무대 색이 첫 쪽과 크게 다르지 않음(위쪽 띠 평균색 거리)
import sys,json,os,glob,re
import numpy as np
from PIL import Image
H=os.path.dirname(os.path.abspath(__file__)); res=json.load(open(f'{H}/check.json',encoding='utf8')) if os.path.exists(f'{H}/check.json') else {}
for short in sys.argv[1].split(','):
    sid='unit-fit3-i3-'+short; p1=np.array(Image.open(f'{H}/ref/{short}.p1.png').convert('RGB')).astype(float)
    base=p1[:p1.shape[0]//5].reshape(-1,3).mean(0)
    for f in sorted(glob.glob(f'{H}/{sid}/p[0-9].png')+glob.glob(f'{H}/{sid}/p[0-9][0-9].png')):
        n=re.search(r'p(\d+)\.png',f).group(1); im=Image.open(f); pr=[]
        W,Hh=im.size
        if abs(W/Hh-1.5)>0.03 or W<1200: pr.append(f'크기 {W}x{Hh}')
        if im.mode=='RGBA' and np.array(im)[...,3].min()<250: pr.append('투명 있음')
        a=np.array(im.convert('RGB')).astype(float)
        for nm,b in (('위',a[:6]),('아래',a[-6:]),('왼',a[:,:6]),('오른',a[:,-6:])):
            if b.mean()>248 and b.std()<4: pr.append(f'{nm}쪽 흰 띠')
        d=float(np.abs(a[:Hh//5].reshape(-1,3).mean(0)-base).max())
        if d>70: pr.append(f'위쪽 색이 첫 쪽과 다름({d:.0f})')
        res[f'{sid}/p{n}']={'ok':not pr,'problems':pr,'topdiff':round(d)}
json.dump(res,open(f'{H}/check.json','w',encoding='utf8'),ensure_ascii=False,indent=1)
bad={k:v['problems'] for k,v in res.items() if not v['ok']}
print(len(res),'checked',len(bad),'problems'); [print(k,v) for k,v in bad.items()]
