# art-src/game/story-isl6/mkfix.py — 판정 t<k> 에서 떨어진 쪽의 고침 문장을 fixes.json 에 모은다. 사용: python mkfix.py 1
import json,glob,os,sys
k=sys.argv[1]; F={}
for f in sorted(glob.glob(f'judge/i6-*.t{k}.json')):
    u=os.path.basename(f).split('.')[0]; sid='unit-fit6-'+u
    for x in (json.load(open(f,encoding='utf8'))['cells'] or []):
        if x['pass']: continue
        F.setdefault(sid,{})[str(x['n'])]=((x.get('fix') or '').strip()+' ')+'Keep exactly the same stage as page 1; Ren keeps the exact design of the reference sheet.'
json.dump(F,open('fixes.json','w',encoding='utf8'),ensure_ascii=False,indent=1)
print(sum(len(v) for v in F.values()),'pages',len(F),'stories'); print(','.join(s[len('unit-fit6-'):] for s in F))
