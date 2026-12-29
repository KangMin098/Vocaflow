# art-src/game/words-anime/sheets.py — 옛 그림 | 새 그림 쌍 대조판 → C:/vf-raw/words-anime/sheets/<묶음>-<n>.jpg · 닫힌눈 대조판 → C:/vf-raw/friend-closed/sheets/
import os,glob
from PIL import Image,ImageDraw
R='D:/workspace/projects/vocaflow/worktrees/Vocaflow-play-papercut/apps/web/public/kids'
def flat(p,s):
    im=Image.open(p).convert('RGBA'); c=Image.new('RGBA',im.size,(236,228,212,255)); c.alpha_composite(im); return c.convert('RGB').resize((s,s))
def sheet(pairs,out,per=24,cols=4,s=190):
    os.makedirs(os.path.dirname(out),exist_ok=True); n=0
    for i in range(0,len(pairs),per):
        ch=pairs[i:i+per]; rows=(len(ch)+cols-1)//cols; W=cols*(2*s+8); H=rows*(s+18)
        im=Image.new('RGB',(W,H),(255,255,255)); d=ImageDraw.Draw(im)
        for k,(lab,a,b) in enumerate(ch):
            x=(k%cols)*(2*s+8); y=(k//cols)*(s+18); im.paste(flat(a,s),(x,y+16)); im.paste(flat(b,s),(x+s,y+16)); d.text((x+2,y+2),lab,fill=(0,0,0))
        im.save(f'{out}-{n}.jpg',quality=85); n+=1
    print(out,n)
W=f'{R}/papercut/words-anime'
groups={'papercut':[(os.path.basename(p)[:-5],f'{R}/papercut/words/'+os.path.basename(p),p) for p in sorted(glob.glob(f'{W}/*.webp'))]}
for g in ['word-island','sentence-island','story-island','phonics-island']:
    groups[g]=[(os.path.basename(p)[:-5],f'{R}/media/{g}/pics/'+os.path.basename(p),p) for p in sorted(glob.glob(f'{W}/{g}/*.webp'))]
for g,pr in groups.items():
    pr=[x for x in pr if os.path.exists(x[1])]; print(g,len(pr)); sheet(pr,f'C:/vf-raw/words-anime/sheets/{g}')
P=f'{R}/papercut/friend'; cp=[]
for n in sorted(os.listdir(P)):
    for f in 'ab':
        if os.path.exists(f'{P}/{n}/{f}-closed.webp'): cp.append((f'{n}-{f}',f'{P}/{n}/{f}-rest.webp',f'{P}/{n}/{f}-closed.webp'))
sheet(cp,'C:/vf-raw/friend-closed/sheets/closed',per=24)
