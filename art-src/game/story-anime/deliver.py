# art-src/game/story-anime/deliver.py <source_id>... — C:/vf-raw/story-anime/<id>/pN.png → apps/web/public/kids/papercut/story-anime/<id>/pN.webp (1536x1024 q82). 옛 쪽은 그대로 둔다.
import cv2,sys,os,glob,re
H=os.path.dirname(os.path.abspath(__file__)); O=os.path.abspath(f'{H}/../../../apps/web/public/kids/papercut/story-anime')
for sid in sys.argv[1:]:
    for f in sorted(g for g in glob.glob(f'C:/vf-raw/story-anime/{sid}/p[0-9]*.png') if re.fullmatch(r'p\d+\.png',os.path.basename(g))):
        if os.path.getsize(f)==0: continue
        n=os.path.basename(f)[:-4]; im=cv2.imread(f)
        if im.shape[:2]!=(1024,1536): im=cv2.resize(im,(1536,1024),interpolation=cv2.INTER_AREA)
        os.makedirs(f'{O}/{sid}',exist_ok=True); cv2.imwrite(f'{O}/{sid}/{n}.webp',im,[cv2.IMWRITE_WEBP_QUALITY,82]); print('deliver',sid,n)
