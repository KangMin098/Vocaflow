# art-src/game/story-isl45/sheet.py <id> — 한 편의 쪽들(p1~)을 접촉 시트로(검수용)
import cv2,numpy as np,glob,os,sys
H=os.path.dirname(os.path.abspath(__file__)); sid=sys.argv[1]
fs=sorted(glob.glob(f'{H}/{sid}/p[0-9].png')+glob.glob(f'{H}/{sid}/p[0-9][0-9].png'),key=lambda f:int(os.path.basename(f)[1:-4]))
ims=[cv2.resize(cv2.imread(f),(480,320)) for f in fs]
while len(ims)%3: ims.append(np.full((320,480,3),200,np.uint8))
cv2.imwrite(f'{H}/sheet-{sid}.png',np.vstack([np.hstack(ims[i:i+3]) for i in range(0,len(ims),3)]))
