# 강의 조각의 옛 함정 이름(atlas) → 원장 오답 갈래의 「부르는 말」로 바꾸기 위한 작업 꾸러미를 만든다(2026-12-23 검수 세션).
# 읽기만 한다: apps/web/src/lib/csat/items/*.json · method/ledger/lure-names.json · method/lure-say.json
import json,glob,os,re,sys
W='apps/web/src/lib/csat'
ln=json.load(open(W+'/method/ledger/lure-names.json',encoding='utf-8'))
SAY=json.load(open(W+'/method/lure-say.json',encoding='utf-8'))['say']
ATLAS={k:v for k,v in ln['systems']['atlas'].items() if k not in('그 밖',)}
NAMES=sorted([k for k in ATLAS if k!='무관'],key=len,reverse=True)
MU=re.compile(r'무관(?:한\s*(?:말|선지|내용|문구|화제)|이[죠에]|,|\.|\s*함정)')
TERM=[('화면',r'화면'),('버튼',r'버튼|단추'),('누르기',r'눌러|누르'),('극장',r'극장'),('해부',r'해부'),('설계도',r'설계도'),('공식',r'공식'),('예측',r'예측'),('카드',r'카드'),('도장',r'도장'),
 ('성분',r'성분'),('역접',r'역접'),('층위',r'층위'),('표지',r'표지'),('대응',r'대응'),('축',r'(?<![가-힣])축(?:이|을|은|의|에|으로|과|도|만)?(?![가-힣])|(?<![가-힣])축\s*문장')]
def frags(L):
    yield 'open',L['open'],None
    yield 'transform',L['transform'],None
    for n,v in L['lures'].items():
        for s in('long','short'):
            if v.get(s): yield f'lure {n} {s}',v[s],n
tot=0
for f in sorted(glob.glob(W+'/items/*.json')):
    ex=os.path.basename(f)[:-5]; j=json.load(open(f,encoding='utf-8')); pk=[]
    for iid,x in j['items'].items():
        nostamp=x.get('noStamp') is True; ty=x['type_id']
        for label,fr,n in frags(x['lecture']):
            strings=[]; pos=[]
            for ci,c in enumerate(fr['cues']):
                for si,s in enumerate(c['s']):
                    if isinstance(s,str): strings.append(s); pos.append([ci,si])
                    elif 'en' in s: strings.append('[EN] '+s['en']); pos.append(None)
            flagged=[]; says=[]
            for i,s in enumerate(strings):
                if pos[i] is None: continue
                why=[]
                if n is not None:
                    olds=[a for a in NAMES if a in s]
                    if not olds and MU.search(s): olds=['무관']
                    if olds:
                        why.append({'old':olds}); says+= [SAY[ATLAS[a]] for a in olds]
                    elif '함정' in s: why.append({'word':'함정'})
                terms=[nm for nm,rx in TERM if re.search(rx,s)] + (['모양'] if label=='open' and '모양' in s else [])
                if terms: why.append({'terms':terms})
                if why: flagged.append({'i':i,'why':why})
            if not flagged: continue
            says=list(dict.fromkeys(says))
            rule='none' if (nostamp or ty=='R-GRAMMAR') else ('say' if says else 'keep')
            pk.append({'fkey':f'{iid}|{label}','type':ty,'frag':label,'rule':rule,'say':says[:1] if rule=='say' else [], 'how':(x.get('note',{}).get('lureHow',{}) or {}).get(n) if n else None,'strings':strings,'pos':pos,'flagged':flagged})
    json.dump(pk,open(f'scripts/csat/bundle-drain/lure-say/packets/{ex}.json','w',encoding='utf-8'),ensure_ascii=False,indent=0); tot+=len(pk)
    print(ex,len(pk),sum(len(p['flagged']) for p in pk),os.path.getsize(f'scripts/csat/bundle-drain/lure-say/packets/{ex}.json'))
print('fragments',tot)
