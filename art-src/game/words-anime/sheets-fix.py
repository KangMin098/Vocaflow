# art-src/game/words-anime/sheets-fix.py — 고친 22낱말 + 닫힌눈 5장 재점검판(옛 | 새) → C:/vf-raw/words-anime/sheets/fix-0.jpg · C:/vf-raw/friend-closed/sheets/fix-0.jpg
import json,os,importlib.util
src=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'sheets.py'),encoding='utf8').read().split("W=f'{R}")[0]
exec(src)
R2=R; F=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'fixes.json'),encoding='utf8')); W=f'{R}/papercut/words-anime'; pr=[]
for t in F:
    g,_,w=t.partition('__')
    if not w: pr.append((t,f'{R}/papercut/words/{t}.webp',f'{W}/{t}.webp'))
    else: pr.append((t,f'{R}/media/{g}/pics/{w}.webp',f'{W}/{g}/{w}.webp'))
sheet(pr,'C:/vf-raw/words-anime/sheets/fix',per=24)
P=f'{R}/papercut/friend'; sheet([(a,f'{P}/{a[:3]}/{a[4]}-rest.webp',f'{P}/{a[:3]}/{a[4]}-closed.webp') for a in ['lod-a','lod-b','vun-b','wem-b','fen-a']],'C:/vf-raw/friend-closed/sheets/fix',per=24)
