# measure_poses.py <public/kids> <motion 폴더> — 이미 있는 핍 자세 그림(걷기 16칸 · 앉기 · 자세 11)에서 모자와 나침반을 찾아 지닌 것을 얹을 자리를 잰다 → grow/pose-anchors.json
#   head = 모자 가운데(조립 판 970,440)가 놓인 자리 · 배율 · 기울기   body = 나침반 가운데(963,1240)가 놓인 자리 · 배율 · 기울기   side = 옆모습
import cv2, json, sys, glob, os, numpy as np
PUB, MOT = sys.argv[1], sys.argv[2]; P = f'{PUB}/papercut/'
def comps(m):
    n, l, s, c = cv2.connectedComponentsWithStats(m.astype(np.uint8)); return [(s[i], c[i], l == i) for i in range(1, n)]
def one(im, side):
    h = cv2.cvtColor(im[..., :3], cv2.COLOR_BGR2HSV); H, S, V = [x.astype(int) for x in cv2.split(h)]; a = im[..., 3] > 150; hh, ww = a.shape; yy, xx = np.mgrid[0:hh, 0:ww]
    green = a & (H > 55) & (H < 95) & (S > 80); green = cv2.morphologyEx(green.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((max(3, ww // 22),) * 2)); st, c, m = max(comps(green), key=lambda q: q[0][4]); ys, xs = np.where(m)
    cream = a & (S < 95) & (V > 175) & (cv2.dilate(m.astype(np.uint8), np.ones((3, 3))) > 0); cy, cx = np.where(cream); f = np.polyfit(cx, cy, 1)[0] if len(cx) > 30 else 0; r = float(np.arctan(f))
    # 기울기를 되돌린 너비로 배율을 잰다(그림의 모자 830)
    X = xs * np.cos(r) + ys * np.sin(r); Y = -xs * np.sin(r) + ys * np.cos(r); w = np.percentile(X, 99.7) - np.percentile(X, .3); t, b = np.percentile(Y, .3), np.percentile(Y, 99.7); mx, my = (np.percentile(X, 99.7) + np.percentile(X, .3)) / 2, (t + b) / 2; k = w / 830; head = [float(mx * np.cos(r) - my * np.sin(r)), float(mx * np.sin(r) + my * np.cos(r)), float(k), r]
    face = a & (S < 105) & (V > 165) & (yy > ys.max() + (hh * .06)); cand = [q for q in comps(face) if .0012 * hh * ww < q[0][4] < .02 * hh * ww and q[0][3] < 2.2 * q[0][2] + 4]
    return head, cand, (ys.max(), hh, ww)
names = {os.path.basename(f)[:-5]: cv2.imread(f, -1) for f in sorted(glob.glob(P + 'pip-pose-*.webp'))}; names['pip-sit'] = cv2.imread(P + 'castle/pip-sit.webp', -1); s = cv2.imread(P + 'pip-sheet-walk.webp', -1); h, w = s.shape[0] // 4, s.shape[1] // 4
for i in range(16): names[f'cell-{i}'] = s[i // 4 * h:(i // 4 + 1) * h, i % 4 * w:(i % 4 + 1) * w].copy()
# 나침반의 어림 자리(눈으로 본 것). 여기서 시작해 판의 흰 면과 바늘의 무게 중심으로 옮긴다
GUESS = {'pip-pose-cheer': (292, 432), 'pip-pose-idle': (288, 490), 'pip-pose-listen': (366, 490), 'pip-pose-nope': (303, 482), 'pip-pose-point': (346, 505), 'pip-pose-read': (339, 482), 'pip-pose-sleepy': (339, 498), 'pip-pose-think': (319, 478), 'pip-pose-walk-a': (370, 459), 'pip-pose-walk-b': (358, 453), 'pip-pose-wave': (290, 480), 'pip-sit': (178, 303)}
for i, (x, y) in enumerate([(142, 148), (143, 149), (139, 144), (138, 132), (139, 146), (142, 146), (141, 145), (145, 142), (133, 158), (136, 131), (139, 131), (133, 127), (133, 142), (137, 151), (136, 155), (138, 151)]): GUESS[f'cell-{i}'] = (x * 1.565, y * 1.565)
out = {}
for n, im in names.items():
    side = n.startswith('cell'); head, _, (_, hh, ww) = one(im, side); h = cv2.cvtColor(im[..., :3], cv2.COLOR_BGR2HSV); H, S, V = [x.astype(int) for x in cv2.split(h)]; a = im[..., 3] > 150; yy, xx = np.mgrid[0:hh, 0:ww]; x, y = GUESS[n]; k = head[2] * (.9 if side else 1); on = a & (((S < 110) & (V > 150)) | (((H < 6) | (H > 172)) & (S > 165) & (V < 235)))
    for _ in range(12):
        m = on & (np.hypot(xx - x, yy - y) < 84 * k)
        if m.sum() < 12: break
        x, y = (x + xx[m].mean()) / 2, (y + yy[m].mean()) / 2
    out[n] = {'size': [ww, hh], 'head': [round(float(v), 3) for v in head], 'body': [round(float(x), 1), round(float(y), 1), round(float(k), 4), 0], **({'side': 1} if side else {})}; print(n, [round(v) for v in GUESS[n]], out[n]['body'])
json.dump(out, open(f'{MOT}/grow/pose-anchors.json', 'w'), separators=(',', ':'))
