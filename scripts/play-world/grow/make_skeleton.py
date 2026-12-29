# make_skeleton.py <motion 폴더> — 둘째 · 셋째 무리의 뼈대 값(grow/stages.json). 비례는 stage_art.SHAPES 한 곳에만 있다. 한 무리의 넷은 이 뼈대를 같이 쓴다.
import sys, json, stage_art as A
J = {}
for n in (2, 3):
    S = A.SHAPES[n]; P, T = A.pieces(n, None); r1 = lambda v: round(float(v), 1)
    J[n] = {'head': S['a'], 'tall': S['tall'], 'top': r1(S['neck'] + 18 - (1024 - 74) * S['a'] - 14), 'neck': S['neck'], 'hip': S['hip'], 'shoulder': S['shoulder'], 'compass': S['neck'] + (188 if n == 2 else 182), 'chin': r1(S['chin']), 'joint': {**{k: [r1(v) for v in p[3]] for k, p in P.items()}, 'head': [966, S['neck'] + 18], 'tail': [1128, S['hip'] + 2]}, 'hand': {k[-1]: [r1(v) for v in t] for k, t in T.items()}}
json.dump(J, open(f'{sys.argv[1]}/grow/stages.json', 'w'), separators=(',', ':'))
