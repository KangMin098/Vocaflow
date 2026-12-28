# art-src/game/friend-sheets/crops.py <이름>... — roster-art.json 의 시트·자리에서 친구·모습별 참조를 오려 C:/vf-raw/friend-ref/<이름>-<a|b>.png 로(위=a 처음 · 아래=b 자란 뒤).
import cv2,sys,json,numpy as np,os
R=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'roster-art.json'),encoding='utf8'))
for n in sys.argv[1:]:
    r=R[n]; im=cv2.imread('D:/workspace/projects/vocaflow/play-codex-out/cast-anime/'+r['file']); h,w=im.shape[:2]; k=r['pos']-1
    for f,(y0,y1) in (('a',(0,h*0.43)),('b',(h*0.43,h))):
        c=im[int(y0):int(y1),int(k*w/5):int((k+1)*w/5)]
        m=(c.min(axis=2)<235); ys,xs=np.where(m); c=c[max(ys.min()-8,0):ys.max()+8,max(xs.min()-8,0):xs.max()+8]
        cv2.imwrite(f'C:/vf-raw/friend-ref/{n}-{f}.png',c)
    print(n,r['file'],r['pos'])
