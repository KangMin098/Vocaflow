# 강의 조각의 고친 문자열을 문항 · 묶음 파일에 적용한다(2026-12-23 검수 세션).
#   python3 scripts/csat/bundle-drain/lure-say/apply.py items   — out/items-out.json → apps/web/src/lib/csat/items/<EX>.json
#   python3 scripts/csat/bundle-drain/lure-say/apply.py bundles — out/bundles-out.json → apps/web/src/lib/csat/bundles/<id>.lecture.json
# 꾸러미(packets*)의 pos(큐 번호 · 조각 번호)로 자리를 찾고, 그 자리의 옛 문자열이 꾸러미와 같을 때만 바꾼다(다르면 건너뛰고 센다).
import json,sys,os,glob
W='apps/web/src/lib/csat'; D='scripts/csat/bundle-drain/lure-say'
mode=sys.argv[1]
def frag_of(L,label):
    if label in('open','transform','contrast'): return L.get(label)
    _,n,size=label.split(' '); return L['lures'][n][size]
done=skip=0
if mode=='items':
    out=json.load(open(f'{D}/out/items-out.json',encoding='utf-8'))
    for ex,o in sorted(out.items()):
        pk={p['fkey']:p for p in json.load(open(f'{D}/packets/{ex}.json',encoding='utf-8'))}
        path=f'{W}/items/{ex}.json'; j=json.load(open(path,encoding='utf-8'))
        for fkey,ch in o.items():
            iid,label=fkey.split('|'); p=pk[fkey]; fr=frag_of(j['items'][iid]['lecture'],label)
            for i,new in ch.items():
                ci,si=p['pos'][int(i)]
                if fr['cues'][ci]['s'][si]!=p['strings'][int(i)]: skip+=1; continue
                fr['cues'][ci]['s'][si]=new; done+=1
        open(path,'w',encoding='utf-8',newline='\n').write(json.dumps(j,ensure_ascii=False,indent=2)+'\n')
else:
    out=json.load(open(f'{D}/out/bundles-out.json',encoding='utf-8'))
    pk={p['fkey']:p for f in glob.glob(f'{D}/packets-bundle/*.json') for p in json.load(open(f,encoding='utf-8'))}
    files={}
    for fkey,ch in out.items():
        bid,iid,label=fkey.split('|'); path=f'{W}/bundles/{bid}.lecture.json'
        j=files.setdefault(path,json.load(open(path,encoding='utf-8')))
        fr=j['contrast'] if label=='contrast' else frag_of(j['items'][iid],label); p=pk[fkey]; strs=p['strings']
        for i,new in ch.items():
            ci,si=p['pos'][int(i)]
            if fr['cues'][ci]['s'][si]!=strs[i]: skip+=1; continue
            fr['cues'][ci]['s'][si]=new; done+=1
    for path,j in files.items(): open(path,'w',encoding='utf-8',newline='\n').write(json.dumps(j,ensure_ascii=False,indent=2)+'\n')
print(mode,'바꾼 문자열',done,'건너뜀',skip)
