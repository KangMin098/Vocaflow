# make_home.py <public/kids> <motion> — 단계 2 · 3 의 홈을 있는 조각(home1-*, 섬 상징물)과 펠트 틀로 짓는다(그림 생성기 없음).
# 땅 · 길 · 바다의 자리는 단계 1 과 같다. 단계 2 는 겹과 또렷한 그림자, 움직이는 소품. 단계 3 은 재질(돌길 · 수놓은 언덕)과 빛 두 겹의 얼굴.
import sys, json, numpy as np, cv2
from PIL import Image
import stage_art as S
from stage_art import Part, smooth
PUB, MO = sys.argv[1:3]; P = f'{PUB}/papercut'; W, H = 1536, 1024; rng = np.random.default_rng(5)
load = lambda n: np.array(Image.open(f'{P}/{n}.webp').convert('RGBA')).astype(np.float32)
def save(n, a, q=88): Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).save(f'{P}/world/{n}.webp', quality=q, method=6)
def over(b, t): a = t[..., 3:] / 255; b[..., :3] = b[..., :3] * (1 - a) + t[..., :3] * a; b[..., 3] = np.maximum(b[..., 3], t[..., 3]); return b
def at_level(n):
    S.LEVEL = n
def part(w=W, h=H): return Part(0, 0, w, h)
class Near:
    """큰 그림의 한 구석에만 조각을 얹는다(온 판을 다시 셈하지 않게)"""
    def __init__(s, p): s.p = p
    def put(s, P, c, th, cast, off, blur, line=None):
        P = np.array(P, float); m = 24 + (line or 0); x0, y0 = np.maximum(0, np.floor(P.min(0) - m)).astype(int); x1, y1 = np.minimum((W, H), np.ceil(P.max(0) + m)).astype(int)
        if x1 - x0 < 8 or y1 - y0 < 8: return
        q = Part(x0, y0, x1, y1); q.o[:] = s.p.o[y0:y1, x0:x1]; q.lay(q.line(P, line) if line else q.poly(P), c, float(th), cast, tuple(map(float, off)), float(blur)); s.p.o[y0:y1, x0:x1] = q.o

# ── 섬 상징물 여섯: 다 지은 모습을 한 장씩. 풍차의 날개는 따로(돈다) ──
plans = json.load(open(f'{MO}/symbol/symbols.json')); NAMES = ['conch', 'tower', 'xylo', 'mill', 'station', 'castle']; box = {}
for i, n in enumerate(NAMES):
    pl = plans[str(i + 1)]; at = np.array(Image.open(f'{P}/symbol/{n}-atlas.webp').convert('RGBA')).astype(np.float32); k = 330 / max(pl['w'] * .8, pl['h']); ps = pl['pieces']
    sail = [p for p in ps if n == 'mill' and p['y'] == 0 and p['x'] < 1100 and p['w'] > 150][:4] if n == 'mill' else []
    x0, x1 = min(p['cx'] - p['w'] / 2 for p in ps if p not in sail), max(p['cx'] + p['w'] / 2 for p in ps if p not in sail); y0 = min(p['cy'] - p['h'] / 2 for p in ps if p not in sail); y1 = max(p['cy'] + p['h'] / 2 for p in ps)
    def paint(sel, bx):
        o = np.zeros((int(bx[3] - bx[1]) + 24, int(bx[2] - bx[0]) + 24, 4), np.float32)
        for p in sel:
            c = at[int(p['y']):int(p['y'] + p['h']), int(p['x']):int(p['x'] + p['w'])]; X, Y = int(p['cx'] - p['w'] / 2 - bx[0]) + 12, int(p['cy'] - p['h'] / 2 - bx[1]) + 12; L = np.zeros_like(o); L[Y:Y + c.shape[0], X:X + c.shape[1]] = c[:o.shape[0] - Y, :o.shape[1] - X]
            sh = cv2.GaussianBlur(cv2.warpAffine(L[..., 3], np.float32([[1, 0, 5], [0, 1, 7]]), (o.shape[1], o.shape[0])), (0, 0), 4) / 255 * .34 * (1 - L[..., 3] / 255); o[..., :3] *= (1 - sh * (o[..., 3] > 0))[..., None]; o = over(o, L)
        return cv2.resize(o, None, fx=k, fy=k, interpolation=cv2.INTER_AREA)
    m = paint([p for p in ps if p not in sail], (x0, y0, x1, y1)); save(f'mark-{i + 1}', m, 90); box[n] = dict(w=m.shape[1], h=m.shape[0], ax=round((0 - x0 + 12) * k / m.shape[1], 4))
    if sail:
        cx, cy = np.mean([p['cx'] for p in sail]), np.mean([p['cy'] for p in sail]); r = max(abs(p['cx'] - cx) + p['w'] / 2 for p in sail); r = max(r, max(abs(p['cy'] - cy) + p['h'] / 2 for p in sail)); s = paint(sail, (cx - r, cy - r, cx + r, cy + r)); save('mark-sails', s, 90); box['sails'] = dict(w=s.shape[1], h=s.shape[0], x=round((cx - x0 + 12) * k / m.shape[1], 4), y=round((cy - y0 + 12) * k / m.shape[0], 4))
print(box)

far, mid, front = load('home1-far'), load('home1-mid'), load('home1-front')
ma = mid[..., 3] / 255; r, g, b = (mid[..., i] for i in range(3)); hsv = cv2.cvtColor(mid[..., :3].astype(np.uint8), cv2.COLOR_RGB2HSV)
lab_ = cv2.cvtColor(mid[..., :3].astype(np.uint8), cv2.COLOR_RGB2LAB).astype(int); q = ((lab_[..., 0] > 188) & (np.abs(lab_[..., 1] - 132) < 9) & (lab_[..., 2] > 138) & (lab_[..., 2] < 172) & (ma > .9)).astype(np.uint8); n, lab, st, _ = cv2.connectedComponentsWithStats(cv2.morphologyEx(q, cv2.MORPH_CLOSE, np.ones((7, 7)))); path = (lab == 1 + st[1:, 4].argmax()).astype(np.uint8)
path = cv2.GaussianBlur(cv2.morphologyEx(path, cv2.MORPH_OPEN, np.ones((5, 5))).astype(np.float32), (0, 0), 1.4); grass = ((hsv[..., 0] > 28) & (hsv[..., 0] < 75) & (hsv[..., 1] > 90) & (ma > .9)).astype(np.float32)
D = cv2.distanceTransform((path > .5).astype(np.uint8), cv2.DIST_L2, 5)

def wide(): return Part(-90, 0, W + 90, H)
def hills(rows, level):
    """먼 언덕 겹: (마디, 색)"""
    at_level(level); p = wide()
    for pts, c in rows: p.lay(p.poly(np.vstack([[(-90, H), (-90, pts[0][1])], smooth(pts, 16, False), [(W + 90, pts[-1][1]), (W + 90, H)]])), c, 12, .5, (0, -5), 7)
    o = p.out().astype(np.float32)[:, 90:-90]; o[620:, :, 3] = 0; return o
def scale_at(y): return .34 + .66 * np.clip((y - 400) / 560, 0, 1)

# ── 단계 2 ──
at_level(2)
sky = far.copy()[..., :3]; p = wide()
for y, c, amp, ph in ((92, (255, 186, 150), 26, .4), (196, (255, 200, 160), 20, 2.1), (292, (255, 214, 170), 16, 4)): # 하늘에 종이 띠 셋
    X = np.linspace(-90, W + 90, 66); top = y + amp * np.sin(X / 190 + ph) + amp * .5 * np.sin(X / 83 + ph * 2); p.lay(p.poly(np.vstack([np.c_[X, top], [(W + 90, 429), (-90, 429)]])), c, 5, .3, (0, -4), 7)
sk = p.out().astype(np.float32)[:, 90:-90]; sk[..., 3] *= .8; sk[428:, :, 3] = 0; sky = over(np.dstack([sky, np.full((H, W), 255., np.float32)]), sk)
p = part() # 바다의 종이 물결 겹
for i, y in enumerate((470, 520, 584, 660, 750)): X = np.linspace(700, W + 30, 70); p.lay(p.poly(np.vstack([np.c_[X, y + (4 + i * 2) * np.sin(X / (24 + i * 9) + i)], [(W + 30, H), (700, H)]])), [(26, 176, 184), (20, 164, 178), (14, 150, 170), (10, 136, 160), (8, 124, 150)][i], 5, .4, (0, -4), 5)
sky = over(sky, p.out().astype(np.float32)); save('home2-sky', sky[..., :3])
save('home2-back', hills([([(-30, 420), (160, 352), (360, 392), (560, 344), (800, 398), (1000, 356), (1200, 392), (1400, 372), (1566, 440)], (120, 184, 150)), ([(-30, 440), (120, 396), (330, 420), (520, 388), (760, 424), (980, 392), (1160, 424), (1400, 404), (1566, 470)], (122, 190, 104))], 2))
p = part(); p.o[:] = mid; near = Near(p)
E_ = cv2.findContours((path > .5).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0]; E_ = max(E_, key=len)[:, 0].astype(float); last = np.array([-99., -99.])
for v in E_: # 길 가장자리의 돌
    s = scale_at(v[1])
    if v[1] > 1010 or v[0] < 4 or np.hypot(*(v - last)) < 58 * s: continue
    last = v; R = 21 * s * rng.uniform(.8, 1.15); t = np.linspace(0, 2 * np.pi, 9)[:-1]; near.put(smooth(np.c_[v[0] + R * 1.25 * np.cos(t) * rng.uniform(.88, 1.08, 8), v[1] + R * .72 * np.sin(t) * rng.uniform(.88, 1.08, 8)], 6), [(236, 222, 200), (214, 196, 176), (200, 204, 206)][rng.integers(3)], max(4, 8 * s), .5, (5 * s, 7 * s), 3 * s + 1)
def fence(pts, h, gap):
    pts = smooth(pts, 30, False); d = np.r_[0, np.cumsum(np.hypot(*np.diff(pts, axis=0).T))]; X = [np.array([np.interp(v, d, pts[:, 0]), np.interp(v, d, pts[:, 1])]) for v in np.arange(0, d[-1], gap)]
    for u in (.42, .74): near.put([(x, y - h * u) for x, y in X], (240, 214, 170), 5, .5, (4, 6), 3, h * .13)
    for x, y in X: w = h * .13; near.put([(x - w, y), (x - w, y - h * .86), (x, y - h), (x + w, y - h * .86), (x + w, y)], (255, 244, 222), 6, .55, (5, 7), 3)
fence([(900, 868), (1010, 826), (1130, 790)], 72, 44); fence([(-10, 668), (70, 656), (150, 664)], 62, 38)
save('home2-mid', p.out()); save('home2-front', front)

# ── 움직이는 소품(따로 한 장씩) ──
def prop(name, w, h, f, level=2): at_level(level); q = Part(0, 0, w, h); f(q); save(name, q.out(), 90)
def boat(q):
    q.lay(q.line([(150, 20), (150, 210)], 10), (150, 98, 54), 5); q.lay(q.poly(smooth([(160, 28), (236, 120), (256, 188), (160, 190)], 8)), (255, 246, 226), 9, .4); q.lay(q.poly(smooth([(140, 52), (84, 130), (66, 186), (140, 188)], 8)), (244, 112, 78), 9, .4)
    q.lay(q.poly(smooth([(34, 206), (150, 214), (276, 202), (246, 262), (70, 262)], 8)), (52, 110, 168), 12, .4, (2, 6), 5, .04); q.stitch([(58, 226), (150, 232), (254, 222)], w=4)
prop('prop-boat', 310, 280, boat)
def pin(q):
    for i in range(4):
        a = i * np.pi / 2; R = lambda x, y: (110 + x * np.cos(a) - y * np.sin(a), 110 + x * np.sin(a) + y * np.cos(a)); q.lay(q.poly([R(0, 0), R(94, 0), R(70, 62), R(38, 40)]), [(238, 74, 96), (255, 190, 48), (40, 150, 170), (120, 180, 60)][i], 8, .4, (3, 5), 4)
    q.lay(q.poly([(110 + 13 * np.cos(t), 110 + 13 * np.sin(t)) for t in np.linspace(0, 6.28, 20)]), (255, 246, 226), 6, .4)
prop('prop-pinwheel', 220, 220, pin)
def flag(c):
    def f(q): q.lay(q.poly(smooth([(8, 8), (72, 8), (68, 56), (40, 92), (12, 56)], 6)), c, 8, 0); q.stitch([(16, 18), (64, 18)], w=3.4, dash=9, gap=7)
    return f
for i, c in enumerate(((238, 84, 84), (255, 196, 62), (48, 156, 172), (128, 184, 70))): prop(f'prop-flag-{i + 1}', 80, 100, flag(c))
def lamp(q):
    q.lay(q.poly([(62, 92), (78, 92), (82, 330), (58, 330)]), (74, 56, 92), 7, .4); q.lay(q.poly(smooth([(40, 322), (100, 322), (108, 344), (32, 344)], 6)), (92, 70, 110), 8, .4); q.lay(q.poly([(40, 36), (100, 36), (92, 98), (48, 98)]), (255, 224, 138), 9, .3); q.lay(q.poly(smooth([(28, 40), (70, 4), (112, 40), (70, 46)], 8)), (74, 56, 92), 9, .4)
    for x in (56, 84): q.lay(q.line([(x, 40), (x + (3 if x < 70 else -3), 96)], 5), (74, 56, 92), 4, .3)
    q.lay(q.line([(46, 98), (94, 98)], 9), (226, 178, 84), 4, .3)
prop('prop-lamp', 140, 350, lamp, 3)

# ── 단계 3 ──
# 하늘과 바다의 결만 담은 흰 종이. 색은 장면이 시간에 맞춰 깐 뒤 여기에 곱한다
at_level(3); p = wide(); p.o[..., :] = 250; X = np.linspace(-90, W + 90, 66)
for y, c, amp, ph in ((92, 246, 26, .4), (196, 250, 20, 2.1), (292, 253, 16, 4)): p.lay(p.poly(np.vstack([np.c_[X, y + amp * np.sin(X / 190 + ph) + amp * .5 * np.sin(X / 83 + ph * 2)], [(W + 90, 429), (-90, 429)]])), (c, c, c), 5, .34, (0, -4), 7)
p.lay(p.poly([(-90, 428), (W + 90, 428), (W + 90, H), (-90, H)]), (246, 246, 246), 4, .2, (0, -2), 4)
for i, y in enumerate((470, 520, 584, 660, 750)): p.lay(p.poly(np.vstack([np.c_[X, y + (4 + i * 2) * np.sin(X / (24 + i * 9) + i)], [(W + 90, H), (-90, H)]])), (246 - i * 8,) * 3, 5, .4, (0, -4), 5)
save('home3-paper', p.out()[:, 90:-90, :3])
save('home3-back', hills([([(-30, 330), (120, 236), (250, 318), (420, 212), (600, 330), (760, 262), (930, 344), (1120, 250), (1300, 340), (1420, 292), (1566, 360)], (150, 170, 196)), ([(-30, 412), (160, 344), (360, 386), (560, 336), (800, 392), (1000, 348), (1200, 386), (1400, 366), (1566, 440)], (112, 168, 158)), ([(-30, 440), (120, 396), (330, 420), (520, 388), (760, 424), (980, 392), (1160, 424), (1400, 404), (1566, 470)], (104, 166, 106))], 3))
at_level(3); m3 = mid.copy()
# 돌길: 길 안을 돌 조각으로 나눈다. 멀수록 작다
pts = []; y = 400.
while y < 1050: s = scale_at(y); pts += [(x + rng.uniform(-9, 9) * s + (int(y) % 2) * 20 * s, y + rng.uniform(-5, 5) * s) for x in np.arange(0, W, 52 * s)]; y += 30 * s
pts = np.array([(x, y) for x, y in pts if 0 <= x < W and 0 <= y < H and D[int(y), int(x)] > 0], np.float32); seed = np.ones((H, W), np.uint8); Y, X = np.mgrid[0:H, 0:W].astype(np.float32); d1 = np.full((H, W), 1e9, np.float32); d2 = d1.copy(); who = np.zeros((H, W), int); ys, xs = np.where(path > .4)
Q = np.stack([xs, ys], 1).astype(np.float32); sc = scale_at(ys)
from scipy.spatial import cKDTree
dd, ii = cKDTree(pts * [1, 1.7]).query(Q * [1, 1.7], k=2); gap = (dd[:, 1] - dd[:, 0]) / sc; tone = np.array([(244, 226, 196), (226, 202, 170), (236, 212, 190), (214, 206, 198)], np.float32)[rng.integers(0, 4, len(pts))] * rng.uniform(.95, 1.04, (len(pts), 1)); f = part().fib
st_ = np.zeros((H, W), np.float32); st_[ys, xs] = np.clip((gap - 3) / 6, 0, 1); inside = np.clip(D / 5, 0, 1); st_ *= inside; stone = np.zeros((H, W, 3), np.float32); stone[ys, xs] = tone[ii[:, 0]]; h_ = cv2.GaussianBlur(st_, (0, 0), 2); gx, gy = cv2.Sobel(h_, cv2.CV_32F, 1, 0), cv2.Sobel(h_, cv2.CV_32F, 0, 1)
stone = stone * (1 + np.clip((gx + gy) * .16, -.22, .16))[..., None] + f[..., None] * .7; grout = np.array([176, 142, 104], np.float32) + f[..., None] * .6; col = grout * (1 - st_[..., None]) + stone * st_[..., None]; m3[..., :3] = m3[..., :3] * (1 - path[..., None]) + col * path[..., None]
# 수놓은 언덕: 언덕 결을 따라 가로 땀과 작은 꽃점. 풀밭 색 안에만
p = part(); p.o[:] = m3; free = cv2.erode(grass, np.ones((9, 9))) * (cv2.GaussianBlur(path, (0, 0), 9) < .04)
smth = cv2.GaussianBlur(mid[..., 1], (0, 0), 14); vx, vy = cv2.Sobel(smth, cv2.CV_32F, 1, 0), cv2.Sobel(smth, cv2.CV_32F, 0, 1); busy = cv2.GaussianBlur(np.abs(mid[..., 1] - cv2.GaussianBlur(mid[..., 1], (0, 0), 3)), (0, 0), 9)
L = np.zeros((H, W), np.uint8); L2 = L.copy()
for yy in np.arange(400, 1020, 1.0):
    s = scale_at(yy)
    if int(yy) % max(7, int(40 * s)): continue
    for xx in np.arange(rng.uniform(0, 20), W, 40 * s):
        x_, y_ = int(xx), int(yy + 7 * s * np.sin(xx / (70 * s)))
        if not (0 <= y_ < H) or free[y_, x_] < .9 or busy[y_, x_] > 7.5: continue
        a = np.arctan2(vx[y_, x_], -vy[y_, x_] + 1e-3) * .0 + .16 * np.sin(xx / 130); l = 9 * s; q_ = np.int32([[(xx - l * np.cos(a)) * 16, (y_ - l * np.sin(a)) * 16], [(xx + l * np.cos(a)) * 16, (y_ + l * np.sin(a)) * 16]])
        cv2.polylines(L if (int(xx / (40 * s)) + int(yy)) % 5 else L2, [q_], False, 255, max(1, round(3.2 * s)), cv2.LINE_AA, 4)
p.lay(L.astype(np.float32) / 255 * .72, (190, 222, 92), 3, .5, (1, 2), 1.5); p.lay(L2.astype(np.float32) / 255 * .9, (255, 226, 130), 3, .5, (1, 2), 1.5)
m3 = p.out().astype(np.float32)
save('home3-mid', m3)
# 빛 두 겹의 얼굴: 왼쪽 위를 보는 면(따뜻한 빛)과 오른쪽 아래를 보는 면(찬 그늘). 시간에 따라 색과 세기만 바뀐다
def faces(img, name):
    a = img[..., 3] / 255; lum = cv2.GaussianBlur(img[..., :3].mean(-1) * a + 120 * (1 - a), (0, 0), 2.6); gx, gy = cv2.Sobel(lum, cv2.CV_32F, 1, 0) / 8, cv2.Sobel(lum, cv2.CV_32F, 0, 1) / 8; s = -(gx * .6 + gy); key = np.clip(cv2.GaussianBlur(np.clip(s, 0, None), (0, 0), 3) * .16, 0, 1); cool = np.clip(cv2.GaussianBlur(np.clip(-s, 0, None), (0, 0), 3) * .16, 0, 1)
    grad = np.clip(1.15 - (X / W * .55 + (Y - 380) / 640 * .5), .25, 1); key = np.clip(key * 1.1 + .20 * grad, 0, 1) * a; cool = np.clip(cool + .16 * (1 - grad), 0, 1) * a
    for k, v in (('key', key), ('cool', cool)): v = cv2.resize(v, (1152, 768), interpolation=cv2.INTER_AREA) * 255; save(f'{name}-{k}', np.dstack([np.full_like(v, 255)] * 3 + [v]), 80)
faces(m3, 'home3')
# 번지는 빛 한 점, 안개 띠
yy, xx = np.mgrid[-1:1:256j, -1:1:256j]; r_ = np.clip(1 - np.hypot(xx, yy), 0, 1) ** 2.2 * 255; save('light', np.dstack([np.full_like(r_, 255)] * 3 + [r_]), 90)
