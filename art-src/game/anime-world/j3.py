# art-src/game/anime-world/j3.py — 결 맞추기 3차 판정: 기준(bgcove · bgstudy · island-open-2 isl1-4~6-4) 대 우리 섬/등대 배경 접촉표
import os,subprocess
from PIL import Image,ImageDraw
P='D:/workspace/projects/vocaflow/play-codex-out/island-open-2'; V='preview'; T=(480,300)
def sheet(items,f):
    im=Image.new('RGB',(T[0]*3,T[1]*((len(items)+2)//3)),'white'); d=ImageDraw.Draw(im)
    for i,(lab,p) in enumerate(items):
        t=Image.open(p).convert('RGB').resize(T); x=(i%3)*T[0]; y=(i//3)*T[1]; im.paste(t,(x,y)); d.rectangle([x,y,x+90,y+26],fill='black'); d.text((x+6,y+6),lab,fill='white')
    im.save(f,quality=88)
sheet([(f'REF isl{n}',f'{P}/isl{n}-4.jpg') for n in range(1,7)]+[('REF cove','D:/workspace/projects/vocaflow/play-codex-out/hero1-motion/bgcove.jpg'),('REF study','D:/workspace/projects/vocaflow/play-codex-out/hero1-motion/bgstudy.jpg')],'D:/workspace/projects/vocaflow/play-raw/d3/j3-ref.jpg')
sheet([(f'isl{n}',f'{V}/isl{n}.jpg') for n in range(1,7)],'D:/workspace/projects/vocaflow/play-raw/d3/j3-isl.jpg')
sheet([(f'lh{n}',f'{V}/lh{n}.jpg') for n in range(1,7)],'D:/workspace/projects/vocaflow/play-raw/d3/j3-lh.jpg')
pr=('Sheet 1 = reference paintings (the target look: line weight, number of shading steps, saturation, god-ray and cloud shapes). Sheet 2 = six island backgrounds isl1..isl6, sheet 3 = six lighthouse backgrounds lh1..lh6. '
 'Islands intentionally differ in subject and time of day; judge ONLY the painting handwriting. Questions: 1) does each sheet-2/3 picture share the handwriting of sheet 1 (line, shading steps, saturation, rays, clouds)? 2) does detail clearly rise from 1 to 6? '
 'Reply ONLY JSON: {"one_world":bool,"escalating_detail":bool,"outliers":["isl2",...],"fix":{"isl2":"one sentence"}}')
open('j3.prompt.txt','w',encoding='utf8').write(pr)
with open('j3.prompt.txt','rb') as f: subprocess.run(['codex','exec','--skip-git-repo-check','-s','read-only','-m','gpt-6-luna','-i','D:/workspace/projects/vocaflow/play-raw/d3/j3-ref.jpg','-i','D:/workspace/projects/vocaflow/play-raw/d3/j3-isl.jpg','-i','D:/workspace/projects/vocaflow/play-raw/d3/j3-lh.jpg','-o','judge-out3.txt','-'],stdin=f,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,shell=True)
print(open('judge-out3.txt',encoding='utf8').read())
