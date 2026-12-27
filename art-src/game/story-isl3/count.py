import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from stories import load
S=load(); H=os.path.dirname(os.path.abspath(__file__))
done=[i for i,s in S.items() if all(os.path.exists(f'{H}/{i}/p{p["n"]}.png') for p in s['pages'] if p['n']>1)]
print(len(sum(([1] for i,s in S.items() for p in s['pages'] if p['n']>1 and os.path.exists(f'{H}/{i}/p{p["n"]}.png')),[])),'pages; complete stories:',done)
