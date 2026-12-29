# 유형 관문 강의 검사 — 저장소 뿌리에서: python3 scripts/csat/gate-lecture/check.py [유형 …] (비우면 26유형 전부)
#!/usr/bin/env python3
import json,re,sys,glob,os
W='apps/web/src/lib/csat/method'
C=json.load(open(W+'/ledger/criteria.json',encoding='utf-8'))['types']
G=json.load(open(W+'/gate-lectures.json',encoding='utf-8'))['gates']
ROOT={'R1':'뜻을 옮긴다','R2':'방향부터 정한다','R3':'이음을 맞춘다','R4':'하나씩 맞댄다'}
HOME={"R-BLANK":"R1","R-BLANK2":"R2","R-CHART":"R4","R-CLAIM":"R1","R-FACT":"R4","R-GIST":"R1","R-GRAMMAR":"R4","R-IMPLY":"R1","R-INSERT":"R3","R-IRRELEVANT":"R1","R-MOOD":"R1","R-NOTICE":"R4","R-ORDER":"R3","R-PURPOSE":"R1","R-REFER":"R4","R-SUMMARY":"R1","R-TITLE":"R1","R-TOPIC":"R1","R-VOCAB":"R2","X-BLANK":"R1","X-BLANK2":"R2","X-FACT":"R4","X-ORDER":"R3","X-REFER":"R4","X-TITLE":"R1","X-VOCAB":"R2"}
BAN=[r'성분',r'(?<![가-힣])축(?:이|을|은|의|에|으로)?(?![가-힣])',r'역접',r'층위',r'표지',r'대응',r'극성',r'모양',r'함정',r'무조건',r'\d',r'퍼센트',r'김지영',r'등급']
bad=0
for ty in (sys.argv[1:] or list(C)):
    errs=[]
    if ty not in G: print(ty,'ERROR 관문 강의 없음'); bad+=1; continue
    g=G[ty]
    T=C[ty]; cues=g.get('cues',[])
    if g.get('type')!=ty or g.get('spec')!='gate-v1' or g.get('root')!=HOME[ty]: errs.append('type/spec/root 칸')
    if [c.get('t') for c in cues]!=['myth','made','walk','judge']: errs.append('cues 의 t 는 myth · made · walk · judge 차례')
    S={c.get('t'):[s for s in c.get('s',[]) if isinstance(s,str)] for c in cues}
    alltxt=' '.join(sum(S.values(),[]))
    n=len(re.findall(r'[가-힣]',alltxt))
    if not 150<=n<=260: errs.append(f'길이 한글 {n}자(150~260)')
    JG=re.compile(r'성분|(?<![가-힣])축(?:이|을|은|의|에|으로)?(?![가-힣])|역접|층위|표지|대응|극성|모양')
    if not JG.search(T['essence']['text']) and T['essence']['text'] not in ' '.join(S.get('made',[])): errs.append('made 에 essence 문장이 글자 그대로 없다')
    idx=(T['entry'].get('otherwise') or {}).get('then_method_index') or list(range(len(T['method']))); says=[T['method'][i]['say'] for i in idx]
    w=' '.join(S.get('walk',[])); pos=[w.find(s) for s in says]
    need=says[:2]
    if any(w.find(s)<0 for s in need): errs.append(f'walk 에 걸음 이름 {need} 이 글자 그대로 있어야 한다')
    got=[p_ for p_ in pos if p_>=0]
    if got!=sorted(got): errs.append('걸음 이름 차례가 원장과 다르다')
    if ROOT[HOME[ty]] not in w: errs.append(f'walk 에 뿌리 이름 「{ROOT[HOME[ty]]}」')
    if '출제자' not in ' '.join(S.get('made',[])): errs.append('made 주어 「출제자」')
    if alltxt.count('「')!=alltxt.count('」') or '「' not in ' '.join(S.get('myth',[])): errs.append('myth 에 속말 「 」')
    for b in BAN:
        m=re.search(b,alltxt.replace(T['essence']['text'],'') if not JG.search(T['essence']['text']) else alltxt)
        if m: errs.append(f'금지: {m.group(0)}')
    tk=T.get('takeaway',{})
    for part in [tk.get('core',''),tk.get('method','')]:
        if part and part.rstrip('.') in alltxt: errs.append('가져갈 한 줄을 옮겨 썼다')
    if alltxt.count('여러분')>1: errs.append('여러분 두 번 이상')
    for t,ss in S.items():
        for s in ss:
            if s.rstrip().endswith('?') : errs.append(f'답 없는 물음으로 끝난 문자열: {s[:20]}')
    pz=g.get('pause') or {}
    if pz.get('after')!='c2' or pz.get('ask')!='pick-option' or len(pz.get('options',[]))!=2 or pz.get('accept') not in(0,1) or not pz.get('prompt'): errs.append('pause 꼴')
    print(ty,'오류',len(errs)); [print('  -',e) for e in errs]; bad+=len(errs)
sys.exit(1 if bad else 0)
