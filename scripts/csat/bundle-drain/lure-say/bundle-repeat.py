# 저장소 뿌리에서: python3 scripts/csat/bundle-drain/lure-say/bundle-repeat.py
# 묶음 강의: 도장 말이 든 문장이 한 묶음의 여러 문항에 글자 그대로 되풀이되는지 본다. 0 이어야 한다.
import json,glob,re,os,collections,sys
B='apps/web/src/lib/csat'
SAY=[v for b,v in json.load(open(B+'/method/lure-say.json',encoding='utf-8'))['say'].items() if b!='기타']
tot=0
for f in sorted(glob.glob(B+'/bundles/*.lecture.json')):
    j=json.load(open(f,encoding='utf-8')); where=collections.defaultdict(list)
    for iid,L in j['items'].items():
        for n,l in L.get('lures',{}).items():
            for k in('long','short'):
                if not l.get(k): continue
                txt=re.sub(r'\s+','',' '.join(x for c in l[k]['cues'] for x in c['s'] if isinstance(x,str)))
                cnt=sum(txt.count(re.sub(r'\s+','',v)) for v in SAY)
                if cnt>1: print('도장 말이 한 조각에 여러 번:',os.path.basename(f),iid,n,k); tot+=1
                for ci,c in enumerate(l[k]['cues']):
                    for si,x in enumerate(c['s']):
                        if isinstance(x,str):
                            for sent in re.findall(r'[^.?!]+[.?!]*',x):
                                key=re.sub(r'\s+','',sent)
                                if len(key)>=6 and any(re.sub(r'\s+','',v) in key for v in SAY): where[key].append((iid,f'lure {n} {k}',f'cue {ci} s[{si}]',x))
    for key,w in where.items():
        if len({a for a,_,_,_ in w})>=2:
            tot+=1; print(os.path.basename(f)); [print('   ',a,b,c,'|',x) for a,b,c,x in w]
print('되풀이',tot); sys.exit(1 if tot else 0)
