# art-src/game/cover-home/deliver-cover.py <id>... — 표지 png → apps/web/public/kids/papercut/cover/<id>.webp (1536x1024 q82). webp 만 남긴다.
import cv2,sys,os
H=os.path.dirname(os.path.abspath(__file__)); O=os.path.abspath(f'{H}/../../../apps/web/public/kids/papercut/cover'); os.makedirs(O,exist_ok=True)
for i in sys.argv[1:]:
    f=f'{H}/{i}.png'
    if not os.path.exists(f) or os.path.getsize(f)==0: print('skip',i); continue
    im=cv2.imread(f); im=cv2.resize(im,(1536,1024),interpolation=cv2.INTER_AREA) if im.shape[1]!=1536 else im
    cv2.imwrite(f'{O}/{i}.webp',im,[cv2.IMWRITE_WEBP_QUALITY,82]); print('ok',i,os.path.getsize(f'{O}/{i}.webp')//1024,'KB')
