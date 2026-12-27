# art-src/game/story-isl2/sheet.py <id> — 한 편의 쪽들을 접촉 시트로(검수용). p1 은 story/unit-fit-<id>/p1.png
import cv2,numpy as np,sys,glob,os
H=os.path.dirname(os.path.abspath(__file__)); sid=sys.argv[1]
fs=[f'{H}/../story/unit-fit-{sid}/p1.png']+sorted(glob.glob(f'{H}/{sid}/p[0-9].png')+glob.glob(f'{H}/{sid}/p[0-9][0-9].png'),key=lambda f:int(os.path.basename(f)[1:-4]))
ims=[cv2.resize(cv2.imread(f),(480,320)) for f in fs]
while len(ims)%3: ims.append(np.full((320,480,3),200,np.uint8))
cv2.imwrite(f'{H}/sheet-{sid}.png',np.vstack([np.hstack(ims[i:i+3]) for i in range(0,len(ims),3)]))
