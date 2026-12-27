# art-src/game/story-isl1b/summary.py — 판정 결과 요약. 사용: python summary.py [시도 t1|t2|...]
import json,glob,os,collections,sys
t=sys.argv[1] if len(sys.argv)>1 else 't1'
tot=0; bad=collections.OrderedDict()
for f in sorted(glob.glob(f'judge/*.{t}.json')):
    sid=os.path.basename(f).split('.')[0]; c=json.load(open(f,encoding='utf8'))['cells']
    if not c: print('NOJUDGE',sid); continue
    for x in c:
        tot+=1
        if not x['pass']: bad.setdefault(sid,[]).append((x['n'],[k for k,v in x.items() if v is False and k!='pass'],x.get('fix','')[:80]))
n=sum(len(v) for v in bad.values()); print(tot,'pages',n,'fail in',len(bad),'stories')
for k,v in bad.items(): print(k,[(a,b) for a,b,_ in v])
