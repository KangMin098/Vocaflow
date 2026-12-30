# art-src/game/story-anime-b/oldlook-sum.py — oldlook/<n>.json 을 모아 옛 종이 결로 판정된 쪽을 oldlook/flag.json 으로 낸다
import json,glob,os
H=os.path.dirname(os.path.abspath(__file__))
rows=json.load(open(f'{H}/oldlook/rows.json')); fl=[]
for f in glob.glob(f'{H}/oldlook/[0-9]*.json'):
    k=int(os.path.basename(f)[:-5])
    for t in json.load(open(f,encoding='utf8'))['tiles']:
        if t['old_look']=='yes': fl.append((rows[k*6+t['t']-1],t['note']))
print(len(rows),len(fl))
for r,n in sorted(fl): print(r,n)
json.dump([r for r,_ in sorted(fl)],open(f'{H}/oldlook/flag.json','w'))
