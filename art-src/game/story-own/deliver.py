# art-src/game/story-own/deliver.py <book_id> — 통과한 쪽(p1~)을 앱 public webp(quality 82, 1536x1024)로만 넣는다(raw png 는 커밋하지 않는다)
import cv2,sys,os,glob
H=os.path.dirname(os.path.abspath(__file__)); G=H+'/..'; sid=sys.argv[1]
pub=f'{G}/../../apps/web/public/kids/papercut/story/{sid}'; os.makedirs(pub,exist_ok=True)
for f in sorted(glob.glob(f'{H}/{sid}/p[0-9].png')+glob.glob(f'{H}/{sid}/p[0-9][0-9].png')):
    n=os.path.basename(f)[:-4]; im=cv2.imread(f)
    if im is None or im.size==0: print('SKIP 빈 파일',sid,n); continue
    if im.shape[:2]!=(1024,1536): im=cv2.resize(im,(1536,1024),interpolation=cv2.INTER_AREA)
    cv2.imwrite(f'{pub}/{n}.webp',im,[cv2.IMWRITE_WEBP_QUALITY,82]); print('deliver',sid,n)
