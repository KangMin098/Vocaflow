import json,sys,collections,random
def ans(a):
    k=a['kind']
    if k in('listen','listen-find','listen-move'): c=[w['word'] for w in a['choices']]; return c,[c.index(a['target']['word'])]
    if k=='listen-order': c=[w['word'] for w in a['choices']]; return c,[c.index(w['word']) for w in a['sequence']]
    if k=='sound-compare': return ['same','different'],[0 if a['pair'][0]['word']==a['pair'][1]['word'] else 1]
    if k=='listen-color': c=[p['id'] for p in a['palette']]; return c,[c.index(a['answer'])]
    if k in('initial','final','missing-letter','case-match'): c=[x['letter'].lower() for x in a['choices']]; return c,[c.index(a['answer'].lower())]
    if k in('rhyme-match','sentence-picture'): c=[x.get('word') or x.get('image') for x in a['choices']]; return c,[c.index(a['answer'])]
for f in sys.argv[1:]:
    d=json.load(open(f)); it=collections.defaultdict(list); uord={u['id']:i for i,u in enumerate(d['units'])}
    for c in sorted(d['courses'],key=lambda c:(uord[c['unitId']],c['dayInUnit'])):
        for a in c['activities']:
            r=ans(a)
            if r: it[a['kind']].append((c['unitId'],c['dayInUnit'],*r))
    for q in d['quizzes']:
        for x in q['questions']: c=[w['word'] for w in x['choices']]; it['유닛 확인'].append((q['unitId'],0,c,[c.index(x['answer'])]))
    print('\n#',f); print('%-18s %4s %6s | %s'%('kind','n','chance','slot share  | fixed-slot child 0/1/2 | rotate | last-right-slot | random'))
    for k,L in it.items():
        n=len(L); ch=sum(1/(len(c)*(len(c)-1) if len(g)==2 else len(c)) for _,_,c,g in L)/n; sh=collections.Counter(tuple(g) for *_,g in L)
        fx=[sum(g[0]==s and len(g)==1 for *_,g in L)/n for s in range(3)]
        rot=max(sum(len(g)==1 and g[0]==(i+o)%len(c) for i,(_,_,c,g) in enumerate(L))/n for o in range(3)); last=0; prev=None
        for *_,c,g in L:
            last+= prev==g; prev=g
        R=random.Random(1); rnd=sum(R.sample(range(len(c)),len(g))==g for _ in range(400) for _,_,c,g in L)/400/n
        print('%-18s %4d %6.3f | %s | %s | %.2f | %.2f | %.3f'%(k,n,ch,{str(a):round(b/n,2) for a,b in sh.most_common(6)},' '.join('%.2f'%x for x in fx),rot,last/n,rnd))
    byd=collections.defaultdict(collections.Counter)
    for k in('listen','listen-find','listen-move'):
        for u,dy,c,g in it.get(k,[]): byd[(k,dy)][g[0]]+=1
    print({f'{k} day{dy}':dict(v) for (k,dy),v in sorted(byd.items())})
    gen=[x for x in it['listen'] ]; hand=[u['id'] for u in d['units'][:4]]; print('first units',hand,[ (u,g[0]) for u,dy,c,g in gen if u in hand])
