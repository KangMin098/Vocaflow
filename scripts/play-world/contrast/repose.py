# D1 의 대조 그림을 오려, 한 묶음 안에서 재는 말 하나만 다르게 다시 놓는다(N1). 새로 그리지 않는다.
# 돌리기: python3 repose.py <D1 의 contrast 폴더> <내보낼 폴더>   → 새·나무, 고양이·등, 물고기·배, 강아지 가고 오기(묶음마다 두 장)
# 한 묶음의 두 장은 무대 조각의 자리와 크기가 같고, 움직이는 것의 자리(강아지는 방향)만 다르다.
import cv2, numpy as np, os, sys
S, D = sys.argv[1], sys.argv[2]
def load(n):
    a = cv2.imread(os.path.join(S, n + '.webp'), cv2.IMREAD_UNCHANGED).astype(np.float32) / 255; a[..., :3] *= a[..., 3:]; return a
def crop(a, x0, y0, x1, y1):
    c = a[y0:y1, x0:x1].copy(); ys, xs = np.where(c[..., 3] > .03); return c[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
def big(a, seed=None):
    """이어진 덩어리만(다른 조각의 끝이 딸려 오지 않게)"""
    n, lab, st, _ = cv2.connectedComponentsWithStats((a[..., 3] > .1).astype(np.uint8)); k = 1 + int(np.argmax(st[1:, 4])); m = cv2.dilate((lab == k).astype(np.uint8), np.ones((5, 5), np.uint8)); return crop(a * m[..., None], 0, 0, a.shape[1], a.shape[0])
def scale(a, k): return cv2.resize(a, None, fx=k, fy=k, interpolation=cv2.INTER_AREA)
def put(o, a, cx, bottom):
    h, w = a.shape[:2]; x, y = int(round(cx - w / 2)), int(round(bottom - h)); assert 0 <= x and 0 <= y and x + w <= 640 and y + h <= 640, (x, y, w, h); r = o[y:y + h, x:x + w]; r[:] = a + r * (1 - a[..., 3:])
def save(n, layers):
    o = np.zeros((640, 640, 4), np.float32)
    for a, cx, b in layers: put(o, a, cx, b)
    al = o[..., 3:]; o[..., :3] = np.where(al > .004, o[..., :3] / np.maximum(al, .004), 0); cv2.imwrite(os.path.join(D, n + '.webp'), (o.clip(0, 1) * 255).round().astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 92])
# 새 · 나무
a = load('bird-above-tree'); bird, tree = scale(crop(a, 0, 0, 640, 212), .56), crop(a, 0, 222, 640, 640)
save('bird-above-tree', [(tree, 290, 622), (bird, 290, 190)]); save('bird-below-tree', [(tree, 290, 622), (bird, 462, 618)])
# 고양이 · 등: 등은 하나. 고양이만 옮긴다
k = .82; cat = scale(big(load('cat-sits-near-lamp')[:, :330]), 250 * k / 270); a = load('cat-sits-under-lamp'); lamp = np.zeros_like(a); lamp[:242] = a[:242]
# 빛은 전등 아래로 넓어지며 옅어진다. 색은 원래 그림의 빛에서 잰다
glow = np.zeros((640, 640), np.float32); cv2.fillConvexPoly(glow, np.array([[222, 214], [420, 214], [486, 560], [156, 560]], np.int32), 1, cv2.LINE_AA); fade = np.interp(np.arange(640), [214, 330, 560], [.85, .6, 0]).astype(np.float32); glow = cv2.GaussianBlur(glow * fade[:, None], (9, 9), 0); tone = np.median((a[256:270, 280:360, :3] / np.maximum(a[256:270, 280:360, 3:], .01)).reshape(-1, 3), 0)
cone = np.dstack([np.repeat(glow[..., None], 3, 2) * tone, glow]); lit = lamp + cone * (1 - lamp[..., 3:]); lit = lit[20:600, 150:492]
for n, x in (('cat-sits-under-lamp', 470), ('cat-sits-near-lamp', 150)): save(n, [(scale(lit, k), 470, 20 + 580 * k), (cat, x, 600)])
# 물고기 · 배
a = load('fish-below-boat'); box = a[415:592, 195:450].copy(); rgb = box[..., :3]; m = (rgb[..., 2] > rgb[..., 0] * .9).astype(np.uint8); m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8)); m2 = cv2.erode(m, np.ones((5, 5), np.uint8)); soft = cv2.GaussianBlur(m2.astype(np.float32), (3, 3), 0)[..., None]; fish = crop(box * soft, 0, 0, 255, 177)
hole = np.zeros((640, 640), np.uint8); hole[415:592, 195:450] = cv2.dilate(m, np.ones((45, 45), np.uint8))[:177, :255]; src = a.copy(); patch = a[418:615, 102:190]; fill = np.concatenate([patch, patch[:, ::-1], patch], 1)[:, :255]; whole = a.copy(); whole[418:615, 195:450] = fill; hs = cv2.GaussianBlur(hole.astype(np.float32), (13, 13), 0)[..., None]; hs[:418] = 0; hs[615:] = 0
sea = scale(crop(src * (1 - hs) + whole * hs, 0, 0, 640, 640), .78); f = scale(fish, .72)
save('fish-below-boat', [(sea, 320, 630), (f, 320, 600)]); save('fish-above-boat', [(sea, 320, 630), (f, 320, 145)])
# 강아지: 곁의 친구는 그대로, 강아지와 화살표의 방향만 바뀐다
a = load('dog-runs-back'); arrow, dog = crop(a, 248, 368, 361, 428), big(crop(a, 362, 230, 640, 540)); b = a.copy(); b[372:436, 246:] = 0; b[:, 330:] = 0; pal = big(b); k = .86; w1, w2 = arrow.shape[1] * k, dog.shape[1] * k
save('dog-runs-back', [(pal, 160, 520), (scale(arrow, k), 316 + w1 / 2, 420), (scale(dog, k), 320 + w1 + w2 / 2, 510)]); save('dog-runs-away', [(pal, 160, 520), (scale(dog, k)[:, ::-1], 316 + w2 / 2, 510), (scale(arrow, k)[:, ::-1], 320 + w2 + w1 / 2, 420)])
