# make_owl_frog.py <art-src/game/cutout/friends> <public/kids> <motion 폴더> — 이야기 부엉이(섬 6)와 메아리 개구리(섬 3)를 섬 친구에 더한다. 새로 그리지 않는다.
#   부엉이 = 통과한 조각 한 벌(owl/rig.json) · 개구리 = 통과한 정본(canon/frog.png — 풀어 놓은 그림)의 조각을 그대로 맞춘다. 팔은 팔꿈치 없이 한 조각이라 날개처럼 어깨에서 돈다.
import cv2, json, sys, numpy as np
CUT, PUB, MOT = sys.argv[1:4]; K = .42; k3 = np.ones((3, 3), np.uint8); path = f'{MOT}/rig/friends.json'; out = json.load(open(path))
def bleed(im):
    rgb = im[..., :3].copy(); a = im[..., 3]
    for _ in range(3): d = cv2.dilate(rgb, k3); m = (a < 8) & (rgb.max(2) == 0); rgb[m] = d[m]
    return np.dstack([rgb, a])
def shrink(q, k):
    q = q.astype(np.float32); q[..., :3] *= q[..., 3:] / 255; q = cv2.resize(q, (max(2, round(q.shape[1] * k)), max(2, round(q.shape[0] * k))), interpolation=cv2.INTER_AREA); q[..., :3] = np.where(q[..., 3:] > .5, q[..., :3] * 255 / np.maximum(q[..., 3:], .5), 0); return bleed(np.clip(q, 0, 255).round().astype(np.uint8))
def pack(name, items, parts, bottom, top):
    AW = 1000; x = y = row = 0; pos = {}; place = []
    for n, q in sorted(items, key=lambda t: -t[1].shape[0]):
        h, w = q.shape[:2]
        if x + w > AW: x = 0; y += row + 2; row = 0
        place.append((q, x, y)); pos[n] = dict(x=x, y=y, w=w, h=h); x += w + 2; row = max(row, h)
    at = np.zeros((y + row, AW, 4), np.uint8)
    for q, x, y in place: at[y:y + q.shape[0], x:x + q.shape[1]] = q
    cv2.imwrite(f'{PUB}/papercut/friends/{name}-atlas.webp', at, [cv2.IMWRITE_WEBP_QUALITY, 88]); out[name] = dict(scale=K, ground=round(float(bottom)), height=round(float(bottom - top)), parts=parts, frames=pos); print(name, at.shape, round(bottom - top), list(parts))
# 부엉이
rig = json.load(open(f'{CUT}/owl/rig.json')); parts = {}; items = []; bottom, top = 0, 9999
for n, p in rig['parts'].items():
    im = cv2.imread(f'{CUT}/owl/{p["file"]}', -1); h, w = im.shape[:2]; im[..., 3] = cv2.GaussianBlur(cv2.erode(im[..., 3], k3), (0, 0), .7); ys, xs = np.where(im[..., 3] > 4)
    if not len(ys): continue
    x0, x1, y0, y1 = max(0, xs.min() - 4), min(w, xs.max() + 5), max(0, ys.min() - 4), min(h, ys.max() + 5); items.append((n, shrink(im[y0:y1, x0:x1], K))); parts[n] = dict(parent=p['parent'], joint=p['joint'], center=p['center'], off=[float((x0 + x1) / 2 - w / 2), float((y0 + y1) / 2 - h / 2)], rot=p['rotation_deg'], z=p['z'])
    if not n.startswith(('eyes', 'mouth')): bottom = max(bottom, p['center'][1] + (y1 - h / 2)); top = min(top, p['center'][1] + (y0 - h / 2))
print({n: (p['joint'], p['parent']) for n, p in parts.items()}); pack('owl', items, parts, bottom, top)
# 개구리: 정본의 덩어리 일곱. 좌표는 1254 판 × 1.6
im = cv2.imread(f'{CUT}/canon/frog.png', -1); im[..., 3] = cv2.GaussianBlur(cv2.erode(im[..., 3], k3), (0, 0), .7); n, l, st, c = cv2.connectedComponentsWithStats((im[..., 3] > 40).astype(np.uint8)); big = sorted([i for i in range(1, n) if st[i, 4] > 3000], key=lambda i: st[i, 1]); U = 1.6; box = {}
rows = [(i, c[i]) for i in big]; print([(i, st[i, :4].tolist()) for i in big]); head = rows[0][0]; sac = rows[1][0]; low = sorted(rows[2:], key=lambda q: -st[q[0], 4]); body = low[0][0]; rest = [q for q in low[1:]]; arms = sorted([q for q in rest if q[1][1] < c[body][1] + 60], key=lambda q: q[1][0]); legs = sorted([q for q in rest if q[1][1] >= c[body][1] + 60], key=lambda q: q[1][0])
who = {'head': head, 'body': body, 'wing-l': arms[0][0], 'wing-r': arms[1][0], 'leg-l': legs[0][0], 'leg-r': legs[1][0]}; mid = lambda i: (st[i, 0] + st[i, 2] / 2, st[i, 1] + st[i, 3] / 2)
B = st[body]; bx, by = mid(body); hy = B[1] + 62 - (st[head][1] + st[head][3]); move = {'body': (0, 0), 'head': (bx - mid(head)[0], hy), 'wing-l': (B[0] + 74 - (st[arms[0][0]][0] + st[arms[0][0]][2]), 26), 'wing-r': (B[0] + B[2] - 74 - st[arms[1][0]][0], 26), 'leg-l': (34, B[1] + B[3] - 74 - st[legs[0][0]][1]), 'leg-r': (-34, B[1] + B[3] - 74 - st[legs[1][0]][1])}; parts = {}; items = []; bottom, top = 0, 9999
joint = {'body': (bx, B[1] + B[3] - 40), 'head': (bx, B[1] + 40), 'wing-l': (B[0] + 58, B[1] + 74), 'wing-r': (B[0] + B[2] - 58, B[1] + 74), 'leg-l': None, 'leg-r': None}; Z = {'leg-l': 1, 'leg-r': 1, 'body': 5, 'wing-l': 6, 'wing-r': 6, 'head': 7}
for name in ('leg-l', 'leg-r', 'body', 'wing-l', 'wing-r', 'head'):
    i = who[name]; x, y, w, h = st[i, :4]; m = cv2.dilate((l == i).astype(np.uint8), np.ones((9, 9))); q = im.copy(); q[..., 3] = np.where(m > 0, q[..., 3], 0); q = q[max(0, y - 3):y + h + 3, max(0, x - 3):x + w + 3]; cx, cy = mid(i); cx += move[name][0]; cy += move[name][1]; J = joint[name] or (cx, cy - h / 2 + 24)
    items.append((name, shrink(q, K * U))); parts[name] = dict(parent=None if name == 'body' else 'body', joint=[round(J[0] * U), round(J[1] * U)], center=[round(cx * U), round(cy * U)], off=[0.0, 0.0], rot=0, z=Z[name]); bottom = max(bottom, (cy + h / 2) * U); top = min(top, (cy - h / 2) * U)
pack('frog', items, parts, bottom, top); json.dump(out, open(path, 'w'), separators=(',', ':'))
