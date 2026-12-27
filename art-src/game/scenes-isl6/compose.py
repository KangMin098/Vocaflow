# art-src/game/scenes-isl5/compose.py — 차례 놓기 장면 102장을 만든다: 섬 6 책상 무대(stage.webp) 한가운데 판 위에 그 낱말 그림 한 장.
# 같은 (낱말) 장면은 한 번만 합성하고 장면 이름마다 복사한다. 사용: python compose.py  → out/<장면 이름>.webp (960x640)
import json,os,shutil,sys
import numpy as np,cv2
from PIL import Image,ImageFilter
sc=json.load(open('scenes.json',encoding='utf-8')); os.makedirs('out',exist_ok=True); WORDS='../../../../Vocaflow-play-papercut/apps/web/public/kids/media/story-island/pics'
bg=Image.open('stage.webp').convert('RGBA').resize((960,640),Image.LANCZOS)
made={}; log=[]; skipped=set(); DIRS=[WORDS,'../words-isl6b/pics']
for a in sc:
    for s in a['scenes']:
        key=s['word']
        if key not in made:
            src=next((d+'/'+key+'.webp' for d in DIRS if os.path.exists(d+'/'+key+'.webp')),None)
            if not src: skipped.add(key); continue
            p=Image.open(src).convert('RGBA'); S=400; p=p.resize((S,S),Image.LANCZOS)
            cx,cy=455,330; x,y=cx-S//2,cy-S//2-10
            f=bg.copy()
            al=np.array(p.getchannel('A')).astype(np.float32)/255
            ys,xs=np.where(al>.2); foot=ys.max(); l,r=xs.min(),xs.max()
            sh=Image.new('L',f.size,0); ell=np.zeros((640,960),np.uint8)
            cv2.ellipse(ell,(x+(l+r)//2,y+foot-4),(int((r-l)*.42),16),0,0,360,255,-1); sh=Image.fromarray(ell).filter(ImageFilter.GaussianBlur(9))
            dark=Image.new('RGBA',f.size,(90,55,20,0)); dark.putalpha(sh.point(lambda v:int(v*.38))); f=Image.alpha_composite(f,dark)
            f.alpha_composite(p,(x,y)); made[key]=f.convert('RGB')
            made[key].save(f'out/_{key}.webp',quality=90,method=6)
        if key in skipped: continue
        shutil.copyfile(f'out/_{key}.webp',f"out/{s['name']}.webp"); log.append(s['name'])
for k in made: os.remove(f'out/_{k}.webp')
print(len(made),'장면 그림',len(log),'파일','그림 없어 건너뜀:',sorted(skipped))
