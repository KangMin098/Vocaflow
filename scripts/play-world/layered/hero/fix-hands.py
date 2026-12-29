# pack-kit.py 가 잘못 재는 손: 화면 왼쪽 손을 든 「인사」 그림. {벌: [내린 손 x, y, 든 손 x, y]}
import json, sys
FIX = {'jun-2': [366, 283, 170, 163], 'mo-1': [363, 355, 160, 189], 'mo-2': [417, 388, 149, 91], 'mo-3': [421, 348, 174, 80]}
p = sys.argv[1]; J = json.load(open(p))
for k, v in FIX.items():
    if k in J: J[k]['poses']['wave'][8:12] = v
json.dump(J, open(p, 'w'), separators=(',', ':'))
