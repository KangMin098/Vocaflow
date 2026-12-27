# cut.py <쪽 그림 폴더> <나갈 폴더> — 통과한 쪽 그림에서 물건·인물을 오리고(투명 webp), 배경은 물건을 지운 판으로 만든다.
# 새 그림을 만들지 않는다. 지운 자리는 같은 가로줄의 왼쪽과 오른쪽 색을 잇고 종이 결을 덧입힌다.
import cv2, json, sys, os, numpy as np
SRC, OUT = sys.argv[1], sys.argv[2]; os.makedirs(OUT, exist_ok=True); only = set(sys.argv[3:])
# 이름: (책, 쪽, 상자 x0 y0 x1 y1 — 0..1). 상자는 물건보다 조금 크게 잡는다
CUTS = {
 'sun': ('sky-things', 1, .24, 0, .76, .80), 'moon': ('sky-things', 2, .23, .03, .74, .75), 'drop1': ('sky-things', 4, .325, .16, .475, .50), 'drop2': ('sky-things', 4, .525, .34, .675, .66), 'drop3': ('sky-things', 4, .82, .10, .95, .38), 'star': ('sky-things', 3, .21, .03, .78, .83), 'cup': ('sky-things', 5, .16, .06, .91, .94), 'book': ('sky-things', 6, .12, .10, .88, .86), 'egg': ('sky-things', 8, .32, .22, .67, .85),
 'red': ('colors', 1, .03, .25, .347, .75), 'blue': ('colors', 1, .347, .25, .652, .75), 'yellow': ('colors', 1, .652, .25, .97, .75), 'green': ('colors', 2, .03, .25, .347, .75), 'orange': ('colors', 2, .347, .25, .652, .75), 'pink': ('colors', 2, .652, .25, .97, .75), 'brown': ('colors', 3, .03, .25, .347, .75), 'black': ('colors', 3, .347, .25, .652, .75), 'white': ('colors', 3, .652, .25, .97, .75),
 'hat': ('colors', 5, .08, .07, .92, .90), 'cat': ('animals', 1, .23, .01, .78, .96), 'dog': ('animals', 2, .16, .02, .80, .97), 'bird': ('animals', 3, .24, .01, .72, .95), 'cow': ('animals', 4, .04, .02, .97, .96), 'fishbird': ('animals', 5, .01, .06, .995, .93), 'fish': ('animals', 6, .01, .05, .99, .85), 'bear': ('animals', 7, .20, 0, .80, .995),
 'door': ('my-room', 1, .24, .02, .731, .915), 'bed': ('my-room', 2, .08, .02, .93, .97), 'bag': ('my-room', 3, .20, .01, .79, .97), 'box': ('my-room', 4, .04, .02, .90, .98),
 'monkey-head': ('body-friends', 1, .02, 0, .98, .999), 'monkey-sit': ('body-friends', 7, .13, 0, .80, .995), 'foot': ('body-friends', 6, .06, 0, .88, .93),
 'bread': ('breakfast', 1, .12, .05, .83, .94), 'rice': ('breakfast', 2, .15, .09, .84, .93), 'milk': ('breakfast', 3, .25, .03, .75, .95), 'water': ('breakfast', 5, .24, .03, .75, .95), 'cake': ('hands-help', 5, .585, .29, .998, .90), 'mom': ('breakfast', 7, .45, .02, .995, .72), 'shoe': ('feet-go', 3, .06, .04, .93, .88), 'horse': ('feet-go', 5, .08, .02, .93, .97),
}
# 물건에 없는 배경 색(하늘 · 풀)과, 물건과 색이 닮은 그림자 자리(다각형)
SKY, GRASS = {'sun', 'cow', 'horse', 'bird', 'dog', 'cat', 'cup', 'book', 'egg'}, {'sun', 'cow', 'horse', 'bird', 'cup', 'book', 'egg', 'cat', 'dog'}
BACK = {'box': [[(.79, .565), (1, .55), (1, 1), (.52, 1), (.50, .957), (.79, .785), (.79, .565)]], 'bread': [[(.82, .30), (.9, .30), (.9, 1), (.12, 1), (.16, .90), (.70, .912), (.768, .86), (.778, .6), (.768, .5), (.815, .42)]], 'bag': [[(.69, .78), (1, .7), (1, 1), (.2, 1), (.28, .935), (.5, .948), (.64, .925), (.685, .85)]],
 'bed': [[(.0, .75), (.11, .75), (.175, .735), (.42, .835), (.503, .865), (.503, 1), (0, 1)], [(.583, .955), (.583, .848), (.82, .785), (.82, .825), (.892, .815), (.892, .5), (1, .5), (1, 1), (.5, 1), (.5, .962)]], 'cake': [[(.585, .82), (.605, .822), (.70, .868), (.79, .882), (.9, .868), (.985, .825), (1, .82), (1, 1), (.585, 1)]], 'mom': [[(.40, .54), (.60, .54), (.662, .58), (.657, .73), (.40, .73)]]}
FRONT = {'cake': [[(.62, .55), (.97, .55), (.97, .815), (.8, .868), (.625, .81)]], 'mom': [[(.70, .55), (.80, .5), (.84, .70), (.69, .70)], [(.822, .165), (.845, .14), (.868, .155), (.875, .19), (.855, .222), (.83, .21)]]}
HOLE = {'mom': 2500, 'bed': 9000}
def page(b, p): return cv2.imread(f'{SRC}/unit-fit-{b}/p{p}.png')
meta = {}
for name, (b, p, x0, y0, x1, y1) in CUTS.items():
    if only and name not in only: continue
    im = page(b, p); H, W = im.shape[:2]; r = [int(x0 * W), int(y0 * H), int(x1 * W), int(y1 * H)]; s = 2; small = cv2.resize(im, (W // s, H // s), interpolation=cv2.INTER_AREA)
    m = np.full(small.shape[:2], cv2.GC_BGD, np.uint8); q = [v // s for v in r]; m[q[1]:q[3], q[0]:q[2]] = cv2.GC_PR_BGD; cx, cy = (q[0] + q[2]) // 2, (q[1] + q[3]) // 2
    cv2.ellipse(m, (cx, cy), (int((q[2] - q[0]) * .44), int((q[3] - q[1]) * .46)), 0, 0, 360, cv2.GC_PR_FGD, -1)
    # 상자 테두리 안쪽의 배경색과 먼 곳을 물건으로 먼저 짚어 준다
    lab = cv2.cvtColor(small, cv2.COLOR_BGR2LAB).astype(np.float32); outside = m == cv2.GC_BGD
    if outside.sum() > 2000:
        rows = np.array([np.median(lab[y][outside[y]], axis=0) if outside[y].sum() > 12 else [np.nan] * 3 for y in range(lab.shape[0])]); good = ~np.isnan(rows[:, 0])
        for c in range(3): rows[:, c] = np.interp(np.arange(len(rows)), np.where(good)[0], rows[good, c])
        d = np.linalg.norm(lab - rows[:, None, :], axis=2); inside = ~outside; m[inside & (d > 34)] = cv2.GC_PR_FGD; m[inside & (d < 9)] = cv2.GC_PR_BGD
    for table, v in ((BACK, cv2.GC_BGD), (FRONT, cv2.GC_FGD)):
        for poly in table.get(name, []): cv2.fillPoly(m, [np.int32([(x * W / s, y * H / s) for x, y in poly])], v)
    hs = cv2.cvtColor(small, cv2.COLOR_BGR2HSV); hu, sa, va = cv2.split(hs); gone = np.zeros(m.shape, bool)
    if name in SKY: gone |= (hu > 85) & (hu < 120) & (sa > 45)
    if name in GRASS: gone |= (hu > 30) & (hu < 80) & (sa > 90)
    m[gone] = cv2.GC_BGD
    bg, fg = np.zeros((1, 65)), np.zeros((1, 65)); cv2.grabCut(small, m, None, bg, fg, 7, cv2.GC_INIT_WITH_MASK)
    a = ((m == 1) | (m == 3)).astype(np.uint8); a[gone] = 0; a = cv2.morphologyEx(a, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))); n, lb, st, _ = cv2.connectedComponentsWithStats(a); keep = np.zeros_like(a)
    big = st[1:, 4].max() if n > 1 else 0
    for i in range(1, n):
        if st[i, 4] > .03 * big: keep[lb == i] = 1
    inv = 1 - keep; n, lb, st, _ = cv2.connectedComponentsWithStats(inv)
    for i in range(1, n):
        if st[i, 4] < HOLE.get(name, 90): keep[lb == i] = 1
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)); keep = cv2.morphologyEx(cv2.morphologyEx(keep, cv2.MORPH_OPEN, k), cv2.MORPH_CLOSE, k)
    al = cv2.GaussianBlur(cv2.resize(keep.astype(np.float32), (W, H), interpolation=cv2.INTER_CUBIC), (0, 0), 2.2); al = np.clip((al - .55) / .32, 0, 1)
    # 가장자리의 배경색 물듦을 없앤다: 안쪽 색을 밖으로 번지게
    core = (al > .97).astype(np.uint8); core = cv2.erode(core, k); _, idx = cv2.distanceTransformWithLabels(1 - core, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); lut = np.zeros((idx.max() + 1, 3), np.uint8); lut[idx[core == 1]] = im[core == 1]; col = np.where(core[..., None] == 1, im, lut[idx])
    ys, xs = np.where(al > .05); bx = [xs.min(), ys.min(), xs.max() + 1, ys.max() + 1]; out = np.dstack([col, (al * 255).astype(np.uint8)])[bx[1]:bx[3], bx[0]:bx[2]]
    cv2.imwrite(f'{OUT}/{name}.webp', out, [cv2.IMWRITE_WEBP_QUALITY, 93]); meta[name] = [int(bx[2] - bx[0]), int(bx[3] - bx[1])]; print(name, meta[name])

# 눈 자리(오린 그림 안의 비율 어림값) → 가장 가까운 짙은 점을 찾아 고친다. 깜박임에 쓴다
EYES = {'cat': [(.31, .30), (.70, .30)], 'dog': [(.37, .275), (.68, .25)], 'bird': [(.665, .45), (.91, .43)], 'cow': [(.165, .30), (.34, .275)], 'fish': [(.755, .43), (.94, .37)], 'fishbird': [(.528, .39), (.69, .34)], 'bear': [(.35, .29), (.65, .29)], 'monkey-head': [(.35, .60), (.645, .60)], 'monkey-sit': [(.455, .365), (.725, .37)], 'mom': [(.316, .34), (.60, .375)], 'horse': [(.175, .235)]}
if os.path.exists(f'{OUT}/meta.json'): meta = {**json.load(open(f'{OUT}/meta.json')), **{k: {'size': v} for k, v in meta.items()}}
else: meta = {k: {'size': v} for k, v in meta.items()}
for n, pts in EYES.items():
    im = cv2.imread(f'{OUT}/{n}.webp', -1); H, W = im.shape[:2]; g = im[..., :3].max(2); found = []
    for u, v in pts:
        R = int(.075 * W); x, y = int(u * W), int(v * H); X0, Y0 = max(0, x - R), max(0, y - R); win = ((g[Y0:y + R, X0:x + R] < 112) & (im[Y0:y + R, X0:x + R, 3] > 200)).astype(np.uint8); c, lb, st, cen = cv2.connectedComponentsWithStats(win)
        if not any(st[j, 4] > 40 for j in range(1, c)): print('눈 없음', n, u, v); continue
        i = min((j for j in range(1, c) if st[j, 4] > 40), key=lambda j: np.hypot(cen[j][0] + X0 - x, cen[j][1] + Y0 - y)); r = (st[i, 2] + st[i, 3]) / 4; ex, ey = cen[i][0] + X0, cen[i][1] + Y0
        ring = [im[int(ey + s_ * r * 1.7 * np.sin(t)), min(W - 1, int(ex + r * 1.7 * np.cos(t)))][:3] for t in np.linspace(0, 6.2, 24) for s_ in (1,) if ey + r * 1.7 < H]; b_, g_, r_ = np.median(ring, 0); found.append([round(ex / W, 4), round(ey / H, 4), round(r / W, 4), int(r_) << 16 | int(g_) << 8 | int(b_)])
    meta[n]['eyes'] = found; print(n, found)
json.dump(meta, open(f'{OUT}/meta.json', 'w'))

# 배경판: 물건에 가리지 않은 기둥만 떠서 옆으로 늘이고(결은 따로 거울로 이어 붙임) 하늘 · 방 · 바다를 만든다. 언덕은 풀색만 오려 따로 둔다 — 카메라가 움직일 때 깊이가 생긴다
rng = np.random.default_rng(7)
def spread(im, x0, x1, y0, y1, w=2048):
    H, W = im.shape[:2]; c = im[int(y0 * H):int(y1 * H), int(x0 * W):int(x1 * W)].astype(np.float32); low = cv2.GaussianBlur(c, (0, 0), 3); g = c - low; half = cv2.resize(low, (w // 2, c.shape[0]), interpolation=cv2.INTER_CUBIC); g = np.concatenate([g, g[:, ::-1]] * (w // c.shape[1] + 1), 1)[:, :w]
    return np.clip(np.concatenate([half, half[:, ::-1]], 1) + g, 0, 255).astype(np.uint8)
def save(n, a): cv2.imwrite(f'{OUT}/{n}.webp', a, [cv2.IMWRITE_WEBP_QUALITY, 92]); print(n, a.shape[1::-1])
if not only or 'plates' in only:
    save('sky-day', spread(page('sky-things', 1), .775, 1, 0, .74)); save('sky-night', spread(page('sky-things', 2), .76, 1, 0, .76)); save('room', spread(page('breakfast', 4), .01, .30, 0, 1))
    for n, p in (('day', 1), ('night', 2)):
        im = page('sky-things', p); H, W = im.shape[:2]; hu, sa, va = cv2.split(cv2.cvtColor(im, cv2.COLOR_BGR2HSV)); g = ((hu > 28) & (hu < (92 if n == 'night' else 78)) & (sa > 80)).astype(np.uint8); g[:int(.70 * H)] = 0; g = cv2.morphologyEx(cv2.morphologyEx(g, cv2.MORPH_OPEN, np.ones((9, 9))), cv2.MORPH_CLOSE, np.ones((25, 25)))
        for x in range(W):
            ys = np.where(g[:, x])[0]
            if len(ys): g[ys[0]:, x] = 1
        al = np.clip((cv2.GaussianBlur(g.astype(np.float32), (0, 0), 2) - .5) / .4, 0, 1); 
        # 거울로 이을 때 꺾이지 않게: 두 언덕 선이 양 끝에서 눕도록 기둥마다 위아래로 조금 민다
        full = np.dstack([im, (al * 255).astype(np.uint8)]); top = np.array([np.argmax(al[:, x] > .5) for x in range(W)], float); lime = ((hu < 44) & (sa > 120) & (g > 0)).astype(np.uint8); lime = cv2.morphologyEx(lime, cv2.MORPH_OPEN, np.ones((9, 9))); inner = np.array([np.argmax(lime[:, x]) if lime[:, x].any() else H - 4 for x in range(W)], float) if n == 'day' else top + .35 * (H - 1 - top)
        smooth = lambda c: cv2.GaussianBlur(np.pad(c, 120, mode='edge')[None].astype(np.float32), (0, 0), 9)[0][120:-120]; top, inner = smooth(top), np.maximum(smooth(inner), smooth(top) + 7); xs_ = np.arange(W); N = 330
        def flat(c):
            c2 = c.copy()
            for side in (0, 1):
                q = c2 if side == 0 else c2[::-1]; k = np.arange(N) / N; kept = q[N] ; slope = (q[N + 6] - q[N]) / 6 * N; q[:N] = kept - slope * ((1 - k) - (1 - k) ** 2 / 2)  # 끝으로 갈수록 기울기가 0
            return c2
        t2, i2 = flat(top), flat(inner) if n == 'day' else flat(top) + 60; i2 = i2.mean() + (i2 - i2.mean()) * .42; t2 = i2 - np.maximum(flat(inner - top) * .85, 6); pad = 90; big = np.zeros((H + pad, W, 4), np.uint8)
        for x in range(W):
            yy = np.interp(np.arange(H + pad) - pad, [t2[x] - 200, t2[x], i2[x], H + 60], [top[x] - 200, top[x], inner[x], H - 1]); big[:, x] = full[np.clip(np.round(yy).astype(int), 0, H - 1), x]
        al = big[..., 3] / 255; y0 = np.where(al.max(1) > .1)[0][0]; o = big[y0:]; save('hills-' + n, np.concatenate([o, o[:, ::-1]], 1))
    im = page('animals', 5); H, W = im.shape[:2]; band = im[int(.875 * H):, int(.42 * W):int(.98 * W)]; band = np.concatenate([band, band[:, ::-1]], 1); h = band.shape[0]; rows = []
    for k in range(9): rows.append(np.roll(band, 230 * k, 1))
    sea = np.concatenate(rows, 0)[:1024].astype(np.float32); sea *= np.linspace(1.08, .82, sea.shape[0])[:, None, None]; save('sea', np.clip(np.concatenate([sea, sea[:, ::-1]], 1), 0, 255).astype(np.uint8))
