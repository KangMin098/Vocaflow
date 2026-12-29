# make_ground.py <public/kids> — 섬 4 · 5 · 6 에 선 장면들의 뒤(하늘 한 장 + 땅 한 장). 그림 생성기 없음: 바다 지도의 섬 그림에서 오린 집 · 나무와 펠트 틀.
# 크기와 물끝은 지금의 weather/sky-bg(1500×900) · weather/field(1500×520)와 같다 → 장면은 주소만 바꿔 든다.
# 배우가 서는 가운데(땅의 y 220~340)는 비워 둔다. 뜻 장면에서 뒤는 움직이지 않는다.
import sys, numpy as np, cv2
from PIL import Image
import stage_art as S
from stage_art import Part, smooth
P = f'{sys.argv[1]}/papercut'; W = 1500; rng = np.random.default_rng(11); PAD = 80
load = lambda n: np.array(Image.open(f'{P}/{n}.webp').convert('RGBA')).astype(np.float32)
def save(n, a, q=88): Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).save(f'{P}/world/{n}.webp', quality=q, method=6)
def cut(im, poly, tidy=False):
    m = np.zeros(im.shape[:2], np.uint8); cv2.fillPoly(m, [np.int32(poly)], 255, cv2.LINE_AA)
    if tidy: # 테두리에 묻은 풀 · 흙을 색으로 갈라 떼어 낸다
        g = np.where(m > 127, cv2.GC_PR_FGD, cv2.GC_BGD).astype(np.uint8); g[cv2.erode(m, np.ones((25, 25))) > 127] = cv2.GC_FGD; g[(im[..., 3] < 60)] = cv2.GC_BGD; cv2.grabCut(im[..., :3].astype(np.uint8)[..., ::-1].copy(), g, None, np.zeros((1, 65)), np.zeros((1, 65)), 6, cv2.GC_INIT_WITH_MASK); k = np.isin(g, (cv2.GC_FGD, cv2.GC_PR_FGD)).astype(np.uint8); k = cv2.morphologyEx(k, cv2.MORPH_OPEN, np.ones((3, 3))); n, lab, st, _ = cv2.connectedComponentsWithStats(k); k = np.isin(lab, [i for i in range(1, n) if st[i, 4] > 260]).astype(np.uint8); m = cv2.GaussianBlur(k * 255, (0, 0), .9)
    o = im.copy(); o[..., 3] *= cv2.GaussianBlur(m, (0, 0), .8) / 255; ys, xs = np.where(o[..., 3] > 20); return o[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
i4, i5, i6 = (load(f'map-island-{n}') for n in (4, 5, 6))
MILL = cut(i4, [(195, 0), (545, 0), (538, 262), (492, 296), (452, 262), (462, 350), (283, 350), (297, 262), (246, 302), (195, 240)])
STALL = cut(i4, [(183, 375), (318, 372), (318, 425), (305, 430), (303, 486), (195, 486), (195, 432), (183, 430)], True); STALL2 = cut(i4, [(433, 375), (568, 372), (568, 426), (556, 430), (556, 486), (446, 486), (446, 432), (433, 428)], True)
STATION = cut(i5, [(290, 60), (340, 8), (420, 8), (478, 60), (472, 130), (512, 178), (546, 240), (530, 250), (530, 322), (230, 322), (230, 250), (215, 238), (255, 162), (315, 162), (315, 118), (288, 112)])
TREE = cut(i5, [(485, 76), (655, 76), (655, 236), (600, 236), (578, 258), (546, 250), (545, 188), (485, 188)], True); TREE2 = cut(i5, [(76, 112), (240, 112), (236, 208), (206, 232), (206, 266), (164, 266), (158, 250), (76, 250)], True)
CASTLE = cut(i6, [(196, 112), (290, 70), (336, 5), (452, 5), (470, 110), (600, 122), (592, 306), (480, 336), (300, 312), (190, 300)]); TREE6 = cut(i6, [(56, 214), (180, 210), (184, 270), (150, 300), (158, 392), (118, 392), (118, 330), (56, 330)])

def wide(h): return Part(-PAD, 0, W + PAD, h)
def far(): return Part(-PAD, -380, W + PAD, 520) # 먼 것은 하늘 그림에 함께 담는다(땅 그림보다 높이 솟는다)
def crop(p): return p.o[:, PAD:-PAD].copy()
def hill(p, pts, c, h_, th=12, cast=.5): p.lay(p.poly(np.vstack([[(-PAD, h_ + 60), (-PAD, pts[0][1])], smooth(pts, 16, False), [(W + PAD, pts[-1][1]), (W + PAD, h_ + 60)]])), c, th, cast, (0, -5), 7)
def haze(p, c, k, below=None):
    a = p.o[..., 3:] / 255; p.o[..., :3] = p.o[..., :3] * (1 - k * a) + np.array(c, np.float32) * k * a
def put(p, im, x, base, h, cast=.4, flip=False):
    im = im[:, ::-1] if flip else im; k = h / im.shape[0]; p.paste(im, x, base - h / 2, k, cast)
def rows(p, pts, c, n, gap, w=3.4, lo=0, hi=W):
    """언덕의 등을 따라 내려가는 땀 줄"""
    q = smooth(pts, 16, False)
    for i in range(1, n + 1): z = q[(q[:, 0] > lo) & (q[:, 0] < hi)] + (0, i * gap); p.stitch(z, c, w * (1 + i * .06), 16, 13)
def tuft(p, x, y, k, c=(120, 176, 44)):
    for a, l in ((-.55, 40), (-.2, 56), (.18, 52), (.55, 38)): p.lay(p.poly(smooth([(x - 5 * k, y), (x + l * k * np.sin(a) * .6 - 4 * k, y - l * k * .6), (x + l * k * np.sin(a) * 1.2, y - l * k), (x + l * k * np.sin(a) * .6 + 5 * k, y - l * k * .5), (x + 6 * k, y)], 6)), c, 5, .35, (2, 3), 3)
def wheat(p, x, y, k):
    for a, l in ((-.42, 96), (-.05, 118), (.34, 100)):
        d = np.array([np.sin(a), -np.cos(a)]); n = np.array([d[1], -d[0]]); o = np.array([x, y], float); p.lay(p.line([o, o + d * l * k], 5 * k), (196, 150, 40), 3, .3, (2, 3), 2)
        for i in range(4):
            for s in (-1, 1): c = o + d * (l - 10 - i * 15) * k + n * s * 8 * k; u = d * .9 + n * s * .45; p.lay(p.tube(c - u * 8 * k, c + u * 10 * k, 13 * k, 8 * k), (246, 190, 48), 5, .3, (1, 2), 2)
        p.lay(p.tube(o + d * (l - 4) * k, o + d * (l + 14) * k, 13 * k, 7 * k), (250, 200, 62), 5, .3, (1, 2), 2)
def flower(p, x, y, k, c, eye=(255, 206, 70)):
    for t in np.arange(5) * 2 * np.pi / 5 - .3: p.lay(p.poly([(x + 13 * k * np.cos(t) + 11 * k * np.cos(q), y + 13 * k * np.sin(t) + 11 * k * np.sin(q)) for q in np.linspace(0, 6.28, 14)[:-1]]), c, 5, .3, (1, 2), 2)
    p.lay(p.poly([(x + 7 * k * np.cos(q), y + 7 * k * np.sin(q)) for q in np.linspace(0, 6.28, 14)[:-1]]), eye, 4, .3, (1, 1), 2)
def rail(p, pts, w):
    q = smooth(pts, 40, False); d = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]
    for v in np.arange(0, d[-1], w * 1.5): x, y = np.interp(v, d, q[:, 0]), np.interp(v, d, q[:, 1]); p.lay(p.poly([(x - w * .3, y - w * .4), (x + w * .3, y - w * .4), (x + w * .42, y + w * .5), (x - w * .42, y + w * .5)]), (178, 116, 66), 4, .35, (2, 3), 2)
    for o in (-.14, .28): p.lay(p.line(q + (0, w * o), w * .13), (82, 74, 92), 3, .4, (0, 3), 2)

def sky(top, low, bands, level):
    S.LEVEL = level; p = wide(900); y = np.linspace(0, 1, 900)[:, None, None] / .62; g = np.clip(y, 0, 1); p.o[..., :3] = np.array(top, np.float32) * (1 - g) + np.array(low, np.float32) * g + p.fib[..., None] * .4; p.o[..., 3] = 255; X = np.linspace(-PAD, W + PAD, 70)
    for yy, amp, ph, c, k in bands:
        s = wide(900); s.fib = p.fib; Y = yy + amp * np.sin(X / 210 + ph) + amp * .45 * np.sin(X / 88 + ph * 2); s.lay(s.poly(np.vstack([np.c_[X, Y], [(W + PAD, 910), (-PAD, 910)]])), c, 6, 0); m = s.o[..., 3:] / 255 * k; q = cv2.GaussianBlur(np.clip(cv2.warpAffine(m[..., 0], np.float32([[1, 0, 0], [0, 1, -6]]), (m.shape[1], 900)) - m[..., 0], 0, 1), (0, 0), 5) * .16; p.o[..., :3] *= (1 - q)[..., None]; p.o[..., :3] = p.o[..., :3] * (1 - m) + s.o[..., :3] * m
    return crop(p)[..., :3]
def behind(name, back, p): f = crop(p); a = f[..., 3:] / 255; save(name, back * (1 - a) + f[..., :3] * a)
def marks(name, items, tint, k):
    """섬을 알아보게 하는 큰 것(풍차 · 역 · 성)은 따로 한 장. 뜻 장면에는 놓지 않는다: castle 을 배우는데 뒤에도 성이 있으면 무엇이 castle 인지 흐려진다"""
    p = far()
    for im, x, base, h in items: put(p, im, x, base, h, .3)
    haze(p, tint, k); save(name, crop(p), 86)

# ── 섬 4 · 단계 2: 밀밭과 풍차 ──
back = sky((120, 196, 232), (226, 242, 236), ((150, 26, .3, (150, 210, 238), .8), (290, 22, 2., (180, 224, 240), .8), (420, 16, 4., (212, 238, 240), .85)), 2)
S.LEVEL = 2; H = 520; p = far()
hill(p, [(-80, 60), (150, 20), (420, 92), (700, 128), (980, 84), (1260, 14), (1580, 70)], (176, 216, 190), H); haze(p, (222, 240, 236), .35)

a = [(-80, 158), (190, 118), (470, 142), (760, 172), (1060, 146), (1330, 92), (1580, 130)]; hill(p, a, (240, 196, 92), H); rows(p, a, (255, 226, 140), 4, 17); marks('ground4-mark', [(MILL, 452, 168, 206), (MILL, 1318, 124, 110), (STALL2, 1120, 178, 60)], (214, 236, 230), .2)
behind('ground4-sky', back, p); p = wide(H + 40)
hill(p, [(-80, 196), (150, 158), (420, 186), (750, 200), (1080, 184), (1360, 156), (1580, 190)], (168, 206, 86), H)
b = [(-80, 250), (300, 212), (750, 196), (1200, 212), (1580, 250)]; hill(p, b, (140, 198, 62), H, 14)
hill(p, [(-80, 400), (300, 366), (750, 352), (1200, 368), (1580, 404)], (122, 184, 52), H, 14)
for x, y, k in ((52, 296, .8), (112, 276, .66), (1392, 280, .7), (1452, 300, .86)): wheat(p, x, y, k)
for x, y, k in ((250, 470, .9), (610, 486, .8), (905, 470, .8), (1260, 478, .9), (190, 330, .6), (1330, 338, .6)): tuft(p, x, y, k)
for x, y, k, c in ((90, 452, 1.1, (236, 92, 84)), (128, 474, .8, (255, 244, 226)), (1396, 456, 1.1, (236, 92, 84)), (1436, 478, .8, (255, 244, 226))): flower(p, x, y, k, c)
save('ground4-field', crop(p)[:H])

# ── 섬 5 · 단계 2: 기차역 마을 ──
back = sky((116, 188, 226), (250, 238, 214), ((140, 24, 1.3, (156, 208, 230), .8), (280, 22, 3., (200, 226, 228), .8), (410, 16, 5., (236, 236, 218), .85)), 2)
S.LEVEL = 2; p = far()
hill(p, [(-80, 90), (180, 40), (430, 100), (700, 134), (960, 96), (1240, 36), (1580, 84)], (182, 216, 176), H); haze(p, (232, 240, 224), .35)
marks('ground5-mark', [(STATION, 1268, 184, 230)], (236, 238, 222), .16); put(p, TREE2, 128, 158, 136); haze(p, (236, 238, 222), .16)
behind('ground5-sky', back, p); p = wide(H + 40)
a = [(-80, 168), (200, 138), (470, 160), (750, 174), (1040, 160), (1320, 140), (1580, 168)]; hill(p, a, (174, 204, 84), H); rows(p, a, (210, 228, 130), 1, 40)
rail(p, [(-90, 196), (220, 172), (750, 186), (1280, 172), (1590, 196)], 20)
b = [(-80, 256), (300, 220), (750, 204), (1200, 220), (1580, 256)]; hill(p, b, (146, 194, 66), H, 14)
hill(p, [(-80, 404), (300, 370), (750, 356), (1200, 372), (1580, 408)], (126, 178, 56), H, 14)
put(p, TREE, 1424, 330, 190, .45)
for x, y, k in ((250, 472, .9), (620, 488, .8), (915, 470, .8), (1230, 478, .9), (60, 330, .7)): tuft(p, x, y, k)
for x, y, k, c in ((86, 456, 1.1, (238, 96, 78)), (124, 478, .8, (255, 244, 226)), (1396, 458, 1.1, (238, 96, 78)), (1436, 478, .8, (255, 244, 226))): flower(p, x, y, k, c)
save('ground5-field', crop(p)[:H])

# ── 섬 6 · 단계 3: 책으로 쌓은 성. 재질(수놓은 언덕), 빛 두 겹 ──
back = sky((120, 134, 206), (255, 220, 196), ((130, 28, .8, (146, 150, 212), .85), (262, 24, 2.6, (192, 172, 214), .85), (384, 18, 4.4, (236, 196, 206), .85), (470, 12, 6., (255, 214, 190), .85)), 3)
S.LEVEL = 3; p = far()
hill(p, [(-80, 40), (130, -6), (330, 74), (560, 20), (760, 116), (960, 34), (1190, 86), (1400, 4), (1580, 60)], (164, 160, 212), H); haze(p, (240, 208, 214), .3)
hill(p, [(-80, 118), (200, 70), (480, 132), (750, 152), (1020, 126), (1280, 74), (1580, 116)], (128, 164, 176), H)
marks('ground6-mark', [(CASTLE, 452, 196, 214)], (226, 200, 214), .2)
behind('ground6-sky', back, p); p = wide(H + 40)
a = [(-80, 176), (190, 142), (470, 172), (750, 186), (1040, 170), (1320, 142), (1580, 176)]; hill(p, a, (112, 164, 110), H); rows(p, a, (170, 206, 142), 2, 20)
b = [(-80, 256), (300, 220), (750, 204), (1200, 220), (1580, 256)]; hill(p, b, (102, 160, 88), H, 14)
for i in range(1, 9): z = smooth(b, 16, False) + (0, i * 19); m = np.abs(z[:, 0] - 750) > 300 + i * 26 * (1 if i % 2 else 1.6); [p.stitch(z[(z[:, 0] < 750) & m], (156, 200, 122), 3.2, 15, 17), p.stitch(z[(z[:, 0] > 750) & m], (156, 200, 122), 3.2, 15, 17)]
c = [(-80, 404), (300, 370), (750, 356), (1200, 372), (1580, 408)]; hill(p, c, (84, 142, 84), H, 14); rows(p, c, (138, 184, 116), 4, 30, 3.8)
put(p, TREE6, 1410, 332, 200, .45)
for x, y, k in ((250, 472, .9), (915, 474, .8), (1230, 480, .9)): tuft(p, x, y, k, (116, 166, 70))
for x, y, k, c_ in ((92, 456, 1.1, (166, 104, 190)), (130, 478, .8, (255, 240, 220)), (1396, 458, 1.1, (166, 104, 190)), (1436, 480, .8, (255, 214, 110))): flower(p, x, y, k, c_)
o = crop(p)[:H]; X, Y = np.meshgrid(np.linspace(0, 1, W), np.linspace(0, 1, H)); warm = np.clip(1 - X * .8 - Y * .5, 0, 1)[..., None]; cool = np.clip(X * .7 + Y * .5 - .55, 0, 1)[..., None]; o[..., :3] = o[..., :3] * (1 + warm * (.13, .07, -.04) - cool * (.12, .07, -.02)); save('ground6-field', o)
