# 강의 조각 ↔ 화면 도장 말 맞춤 감사(문항 강의 + 묶음 강의). 저장소 뿌리에서: python3 scripts/csat/bundle-drain/lure-say/audit.py
# item-check.mts 의 trapIssues 와 같은 규칙을 원천(bundle-drain/<회차>/input.json)이 있는 문항에 한꺼번에 돌린다.
import json,glob,os,re,collections
W='apps/web/src/lib/csat'
A=json.load(open(W+'/method/ledger/lure-names.json',encoding='utf-8'))['systems']['atlas']
SAY=json.load(open(W+'/method/lure-say.json',encoding='utf-8'))['say']
OLD=[k for k,b in A.items() if b!='기타' and k not in('그 밖','무관')]
FORMS=[v for b,v in SAY.items() if b!='기타']
flat=lambda s:re.sub(r'\s+','',s)
srcs={}
# 회차 폴더 바로 아래를 먼저, 없는 문항만 하위 폴더(2024/src · 2026/crew-* · gold …)에서 채운다
for f in sorted(glob.glob('scripts/csat/bundle-drain/**/input*.json',recursive=True),key=lambda f:(f.count('/'),f)):
    d=json.load(open(f,encoding='utf-8'))
    for s in (d.get('items') if isinstance(d,dict) else d) or []:
        if isinstance(s,dict) and s.get('id') and s.get('choice_analysis'): srcs.setdefault(s['id'],s)
c=collections.Counter(); bad=[]; nosrc=set()
def scan(tag,iid,ty,nostamp,L):
    s=srcs.get(iid)
    for n,l in L.get('lures',{}).items():
        for k in('long','short'):
            if not l.get(k): continue
            c['조각']+=1
            t=flat(' '.join(x for q in l[k]['cues'] for x in q['s'] if isinstance(x,str)))
            old=[o for o in OLD if flat(o) in t]
            if old: c['옛 이름']+=1; bad.append((tag,iid,n,k,'옛 이름',old))
            if nostamp or ty=='R-GRAMMAR':
                if any(flat(v) in t for v in FORMS): c['도장 없는 조각이 도장 말']+=1; bad.append((tag,iid,n,k,'도장 없는 조각',''))
                continue
            if not s: c['원천 없음']+=1; nosrc.add(iid); continue
            lab=next((x.get('trap') for x in s.get('choice_analysis',[]) if str(x['n'])==n),None)
            if not lab: c['분석 이름 없음']+=1; continue
            lab=re.sub(r'\s*[(（].*[)）]\s*',' ',lab).strip(); br=A.get(lab,'기타')
            if br=='기타': c['기타 갈래(요구 없음)']+=1
            elif flat(SAY[br]) not in t: c['도장 말 빠짐']+=1; bad.append((tag,iid,n,k,'도장 말 빠짐',SAY[br]))
            else: c['도장 말 맞음']+=1
            if br!='기타' and any(flat(v) in t for v in FORMS if v!=SAY.get(br)): c['다른 갈래 말']+=1; bad.append((tag,iid,n,k,'다른 갈래 말',lab))
types={}
for f in sorted(glob.glob(W+'/items/*.json')):
    for iid,it in json.load(open(f,encoding='utf-8'))['items'].items():
        types[iid]=it['type_id']
        if it.get('lecture'): c['문항 강의']+=1; scan('문항',iid,it['type_id'],it.get('noStamp') is True,it['lecture'])
for f in sorted(glob.glob(W+'/bundles/*.lecture.json')):
    bid=os.path.basename(f)[:-13]; d=json.load(open(f'{W}/bundles/{bid}.json',encoding='utf-8')); c['묶음 강의']+=1
    for iid,L in json.load(open(f,encoding='utf-8'))['items'].items(): scan(bid,iid,types.get(iid,d.get('typeId')),d.get('noStamp') is True,L)
for k,v in c.items(): print(k,v)
for b in bad[:40]: print(' -',*b)
if nosrc: print('원천 없는 문항',len(nosrc),sorted(nosrc))
