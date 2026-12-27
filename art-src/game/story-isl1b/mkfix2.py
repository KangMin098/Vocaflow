# art-src/game/story-isl1b/mkfix2.py — 첫 판정(t1)에서 떨어졌고 아직 고치지 않은 쪽의 고침 문장을 fixes.json 에 더한다(기존 24쪽은 그대로).
import json,glob,os
F=json.load(open('fixes.json',encoding='utf8')); add={}
for f in sorted(glob.glob('judge/*.t1.json')):
    sid=os.path.basename(f).split('.')[0]; c=json.load(open(f,encoding='utf8'))['cells'] or []
    for x in c:
        if x['pass'] or str(x['n']) in F.get(sid,{}): continue
        fx=(x.get('fix') or '').strip()
        add.setdefault(sid,{})[str(x['n'])]=(fx+' ' if fx else '')+'Keep exactly the same stage and palette as page 1; Pip wears the green striped beanie, yellow vest and navy shorts.'
for k,v in add.items(): F.setdefault(k,{}).update(v)
json.dump(F,open('fixes.json','w',encoding='utf8'),ensure_ascii=False,indent=1)
json.dump(add,open('fixes2.json','w',encoding='utf8'),ensure_ascii=False,indent=1)
print(sum(len(v) for v in add.values()),'pages in',len(add),'stories:',','.join(add))
