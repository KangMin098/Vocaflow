import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from stories import load
S=load(); H=os.path.dirname(os.path.abspath(__file__))
done=[i for i,s in S.items() if all(os.path.exists(f'{H}/{i}/p{p["page"]}.png') for p in s['page_list'])]
print(len(done),'stories complete;', sum(1 for i,s in S.items() for p in s['page_list'] if os.path.exists(f'{H}/{i}/p{p["page"]}.png')),'pages')
print(' '.join(i for i in done))
