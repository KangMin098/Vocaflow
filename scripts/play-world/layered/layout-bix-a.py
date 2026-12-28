# Codex 의 Bix A(레서판다) 조각을 판에 놓는 자리. 자리와 크기는 play-codex-out/anime/film.mjs 의 선 자세에서 옮겼다
import json, math, sys
T, P, S, A = {}, {}, {}, .2
def rot(x, y, a): return x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a)
for s, i in (('l', -1), ('r', 1)):
    sx, sy, a, f = 45 * i, -211, -i * A, i > 0
    at = lambda d, o=0: (round(sx + rot(o, d, a)[0], 2), round(sy + rot(o, d, a)[1], 2))
    T[f'arm-{s}'] = [['fore', *at(84), 28, 58, a, f, [.16, .87]], ['upper', *at(26), 46, 72, a, f, [.01, .82]]]
    T[f'hand-{s}'] = [['paw', *at(125), 33, 43, a, not f]]; T[f'hand-open-{s}'] = [['palm', *at(128), 55, 56, a + math.pi, f]]
    P[f'shoulder-{s}'], P[f'elbow-{s}'], P[f'wrist-{s}'] = at(0), at(58), at(111)
    x = 30 * i; T[f'leg-{s}'] = [['shin', x, -53, 31, 58, 0, f, [.158, .864]], ['thigh', x, -99, 45, 66, 0, f, [.01, .817]]]; T[f'foot-{s}'] = [['boot', x + 3 * i, -28, 51, 59, 0, f]]
    P[f'thigh-{s}'], P[f'knee-{s}'], P[f'ankle-{s}'], P[f'sole-{s}'] = (x, -126), (x, -78), (x, -34), (x, 0); P[f'eye-{s}'] = (25 * i, -305)
eye = lambda m: [p for i, k in ((-1, 'L'), (1, 'R')) for p in m(i, k)]
T['head'] = [['head', 0, -307.5, 201, 145]]
T['eyes-open'] = eye(lambda i, k: [[f'eye{k}', 25 * i, -305, 41, 32], [f'iris{k}', 25 * i - 3.35 * i, -303, 21.2, 25]]); T['eyes-happy'] = eye(lambda i, k: [[f'lid{k}', 25 * i, -300, 35, 14]]); T['eyes-closed'] = eye(lambda i, k: [[f'lid{"R" if i < 0 else "L"}', 25 * i, -297, 35, 12, math.pi]]) # 잘 때는 아래로 휜다
T['mouth-smile'] = [['smile', 0, -266, 31, 5.4]]; T['mouth-open'] = [['laugh', 0, -260, 34, 28]]; T['mouth-small'] = [['wonder', 0, -262, 13, 19]]; T['nose'] = [['nose', 0, -280, 12, 8.5]]
T['body'] = [['tunic', 0, -180.5, 129, 153]]
P.update({'eye-edge': (45.5, -305), 'neck': (0, -243), 'hip': (0, -126), 'mouth': (0, -264)})
def strand(n, parts, root, tip, **o): T[n] = parts; P[f'{n}-root'] = root; P[f'{n}-tip'] = tip; S[n] = o
strand('ear-l', [['earL', -56, -348, 65, 67, -.082]], (-40, -322), (-68, -380), on='head', soft=.3, z=-1, **{'with': 'gill-l1'}); strand('ear-r', [['earR', 56, -348, 65, 67, .082]], (40, -322), (68, -380), on='head', soft=.3, z=-1, **{'with': 'gill-r1'})
strand('hair-top', [['curl', 0, -378, 55, 62, .14]], (6, -350), (10, -408), on='head', soft=.5, z=.4, hat=True)
strand('tail', [['tail', 94, -127, 188, 183]], (12, -62), (120, -205), on='body', soft=.55, z=-5, **{'with': 'tail'})
strand('cape-back', [['hem', -50, -171, 199, 121]], (30, -222), (-142, -170), on='body', soft=.85, z=-4.5, cape=True); strand('collar', [['collar', 0, -215, 167, 82]], (0, -250), (0, -174), on='body', soft=.12, z=2, cape=True)
json.dump({'scale': 3, 'size': [470, 460], 'origin': [210, 440], 'layers': T, 'pins': P, 'strands': S, 'cloth': [47, 88, 90], 'depth': {'nose': .1}}, open(sys.argv[1], 'w'))
