# 섬의 친구 낱장(D1: friend/<이름>/{a|b}-{rest|greet|joy|talk|surprise}.webp, 640² · 발 y 590)을 모습마다 한 장으로 묶는다.
#   python pack-friends.py <friend 폴더> <나올 폴더(…/kids/papercut/anime/friend)> <sheet-buddies.json>
# sheet-buddies.json: {이름: {a: [판 너비, 판 높이, [자세마다 fx, fy, w, h, 그림에서의 x, y]×5], b: …}}  자세 차례는 rest greet joy talk surprise
import json, os, sys
import cv2, numpy as np
from PIL import Image
src, out, js = sys.argv[1:4]; os.makedirs(out, exist_ok=True); ACT = ['rest', 'greet', 'joy', 'talk', 'surprise']; J = {}; total = 0
for n in sorted(os.listdir(src)):
    if n.startswith('isl'): continue
    J[n] = {}
    for m in 'ab':
        cut = []
        for a in ACT:
            im = np.asarray(Image.open(f'{src}/{n}/{m}-{a}.webp').convert('RGBA')).copy(); al = im[..., 3]
            # 오리다 남은 옅은 안개를 걷는다: 투명도가 낮고 밝은 넓은 곳
            c3 = im[..., :3].astype(int); haze = ((al < 165) & (c3.max(2) - c3.min(2) < 70) & (c3.max(2) > 90)).astype(np.uint8); big = cv2.morphologyEx(haze & (al > 0), cv2.MORPH_OPEN, np.ones((5, 5), np.uint8)); al[cv2.dilate(big, np.ones((5, 5), np.uint8)) & haze > 0] = 0; al[al < 8] = 0
            k, lab, st, _ = cv2.connectedComponentsWithStats((al > 0).astype(np.uint8), connectivity=8); al[np.isin(lab, [i for i in range(1, k) if st[i, 4] < 24])] = 0; im[..., 3] = al
            p = Image.fromarray(im, 'RGBA'); b = p.getbbox(); cut.append((p.crop(b), b[0], b[1]))
        W = max(sum(c[0].width + 4 for c in cut[:3]), sum(c[0].width + 4 for c in cut[3:])) ; h0 = max(c[0].height for c in cut[:3]) + 4; H = h0 + max(c[0].height for c in cut[3:]) + 4; W = (W + 3) // 4 * 4; H = (H + 3) // 4 * 4
        S = Image.new('RGBA', (W, H)); x = 2; rows = []
        for i, (c, ox, oy) in enumerate(cut):
            if i == 3: x = 2
            y = 2 if i < 3 else h0 + 2; S.paste(c, (x, y)); rows.append([x, y, c.width, c.height, ox, oy]); x += c.width + 4
        S.save(f'{out}/{n}-{m}.webp', quality=88, method=4); total += os.path.getsize(f'{out}/{n}-{m}.webp'); J[n][m] = [W, H, rows]
json.dump(J, open(js, 'w'), separators=(',', ':')); print(len(J), 'friends', total // 1024, 'KB', 'px MB', round(sum(v[m][0] * v[m][1] * 4 for v in J.values() for m in 'ab') / 1e6))
