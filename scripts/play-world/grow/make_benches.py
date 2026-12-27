# make_benches.py <public/kids> — 부엌 · 시장 · 기계방의 뒤를 단계 2(섬 4 · 5) · 3(섬 6)으로. 크기(1500×900)와 작업대의 선(뒤 558 · 앞 650)은 지금 그림과 같다 → 장면은 주소만 바꿔 든다.
# 뒤에 새 낱말거리를 늘리지 않는다: 지금 그림에 있던 것(창 · 냄비 · 차양 · 집 둘 · 연장 · 통)만 겹과 재질을 올린다. 가운데는 비워 둔다.
import sys, numpy as np, cv2
from PIL import Image
import stage_art as S
from stage_art import Part, smooth
P = f'{sys.argv[1]}/papercut'; W, H, PAD = 1500, 900, 60; X = np.linspace(-PAD, W + PAD, 60)
def ell(x, y, rx, ry, n=40): t = np.linspace(0, 2 * np.pi, n, endpoint=False); return np.c_[x + rx * np.cos(t), y + ry * np.sin(t)]
def box(x0, y0, x1, y1, r=8): t = np.linspace(0, np.pi / 2, 5); return np.vstack([np.c_[cx + r * np.cos(t + a), cy + r * np.sin(t + a)] for cx, cy, a in ((x1 - r, y1 - r, 0), (x0 + r, y1 - r, np.pi / 2), (x0 + r, y0 + r, np.pi), (x1 - r, y0 + r, 1.5 * np.pi))])
def new(level): S.LEVEL = level; return Part(-PAD, -PAD, W + PAD, H + PAD)
def R(p, x0, y0, x1, y1, c, th=9, cast=.4, r=8, **k): p.lay(p.poly(box(x0, y0, x1, y1, r)), c, th, cast, **k)
def mul(c, k): return tuple(min(255, int(v * k)) for v in c)
def light(o, level, warm=(.12, .06, -.05), cool=(.10, .07, -.03), spots=()):
    if level < 3: return o
    x, y = np.meshgrid(np.linspace(0, 1, o.shape[1]), np.linspace(0, 1, o.shape[0])); a = np.clip(1 - x * .9 - y * .6, 0, 1)[..., None]; b = np.clip(x * .6 + y * .6 - .55, 0, 1)[..., None]; o[..., :3] = o[..., :3] * (1 + a * warm - b * cool)
    yy, xx = np.mgrid[0:o.shape[0], 0:o.shape[1]]
    for sx, sy, r in spots: g = np.exp(-(((xx - sx - PAD) / r) ** 2 + ((yy - sy - PAD) / r) ** 2))[..., None]; o[..., :3] += g * np.array([64, 46, 8], np.float32)
    return o
def save(n, p, level, **k): o = light(p.o, level, **k)[PAD:-PAD, PAD:-PAD, :3]; Image.fromarray(np.clip(o, 0, 255).astype(np.uint8)).save(f'{P}/world/{n}.webp', quality=88, method=6); print(n)
def bench(p, level, top, front, stone=False):
    """작업대: 윗면 · 앞 턱 · 앞판. 단계 2 는 널의 겹, 단계 3 은 결과 수놓은 천"""
    R(p, -PAD, 556, W + PAD, 668, top, 14, .55, 4); n = 5 if level == 2 else 7
    for i in range(1, n): x = i * W / n + (18 if i % 2 else -14); p.lay(p.line([(x - (x - 750) * .06, 562), (x, 646)], 4), mul(top, .84), 3, 0)
    R(p, -PAD, 648, W + PAD, 678, mul(top, 1.1), 9, .5, 5); R(p, -PAD, 676, W + PAD, H + PAD, front, 12, .6, 2)
    m = 6
    for i in range(m): x0 = 24 + i * (W - 48) / m; x1 = x0 + (W - 48) / m - 24; R(p, x0, 712, x1, 940, mul(front, 1.1), 13, .5, 14); R(p, x0 + 22, 738, x1 - 22, 960, mul(front, .96), 9, .25, 10); p.lay(p.poly(ell((x0 + x1) / 2, 726, 10, 10)), (232, 184, 72), 7, .5)
    return level == 3
def window(p, x0, y0, x1, y1, wood, level):
    R(p, x0 - 14, y0 - 14, x1 + 14, y1 + 14, wood, 12, .6, 8); a = Part(p.x0, p.y0, p.x0 + p.w, p.y0 + p.h); lim = p.poly(box(x0, y0, x1, y1, 3)); sky, far, near = ((150, 212, 238), (214, 234, 224), (240, 198, 96)) if level == 2 else ((150, 152, 216), (236, 196, 210), (112, 160, 150)); p.lay(lim, sky, 5, 0)
    for k, c, amp in ((.34, tuple((np.array(sky) * .5 + np.array(far) * .5).astype(int)), 8), (.6, far, 10), (.76, near, 12)): y = y0 + (y1 - y0) * k; q = np.vstack([np.c_[np.linspace(x0 - 9, x1 + 9, 20), y + amp * np.sin(np.linspace(0, 5, 20) + k * 9)], [(x1 + 9, y1 + 9), (x0 - 9, y1 + 9)]]); p.lay(p.poly(q), tuple(int(v) for v in c), 7, .4, (0, -3), 5, only=lim)
    R(p, (x0 + x1) / 2 - 6, y0, (x0 + x1) / 2 + 6, y1, wood, 6, .4, 2); R(p, x0, (y0 + y1) / 2 - 6, x1, (y0 + y1) / 2 + 6, wood, 6, .4, 2); R(p, x0 - 30, y1 + 12, x1 + 30, y1 + 34, mul(wood, 1.1), 8, .6, 5)

def kitchen(level):
    p = new(level); wall, tile, trim, wood = ((206, 226, 208), (246, 238, 218), (226, 146, 108), (170, 108, 62)) if level == 2 else ((214, 204, 236), (232, 224, 238), (150, 96, 160), (122, 76, 120))
    p.lay(np.ones((p.h, p.w), np.float32), wall, 4, 0)
    for i in range(0, 17): x = i * 94 - 30; (p.lay(p.line([(x, -PAD), (x, 360)], 5), mul(wall, .92), 3, 0) if level == 2 else [p.lay(p.poly([(x + (47 if j % 2 else 0) + 8 * np.sin(t), 24 + j * 54 - 8 * np.cos(t)) for t in np.arange(4) * np.pi / 2]), mul(wall, .9), 3, .1) for j in range(7)])
    window(p, 134, 104, 356, 268, wood, level)
    for s, x in ((1, 108), (-1, 382)): p.lay(p.poly(smooth([(x, 82), (x + s * 104, 84), (x + s * 84, 140), (x + s * 40, 196), (x + s * 4, 224)], 10)), trim, 12, .55); p.stitch(smooth([(x + s * 96, 92), (x + s * 74, 140), (x + s * 34, 188)], 8, False), (255, 240, 214), 4)
    p.lay(p.tube((92, 82), (400, 82), 16, 16), wood, 8, .5)
    p.lay(p.tube((1010, 116), (1410, 116), 14, 14), wood, 8, .5)
    for x, r, c, l in ((1070, 44, (222, 134, 74), 72), (1180, 36, (96, 170, 158), 66), (1276, 50, (220, 122, 124), 72), (1356, 22, (196, 132, 64), 96)):
        p.lay(p.line([(x, 116), (x, 116 + l)], 11), mul(c, .8), 5, .5); p.lay(p.poly(ell(x, 116 + l + r * .8, r, r)), c, 13, .6); 
        if r > 30: p.lay(p.poly(ell(x, 116 + l + r * .8, r * .68, r * .68)), mul(c, 1.12), 10, .3)
    R(p, -PAD, 352, W + PAD, 372, mul(tile, .96), 8, .5, 3)
    for j in range(3):
        for i in range(-1, 17): x = i * 94 + (47 if j % 2 else 0); c = tile if (i * 7 + j * 5) % 9 else ((236, 178, 140) if (i + j) % 2 else (160, 208, 196)) if level == 2 else ((206, 170, 214) if (i + j) % 2 else (170, 190, 222)); R(p, x + 4, 378 + j * 60, x + 90, 432 + j * 60, c, 11, .34, 9, round_=.06)
    q = bench(p, level, (222, 166, 104) if level == 2 else (186, 132, 108), (190, 128, 74) if level == 2 else (138, 92, 104))
    if level == 3: runner(p, q, (124, 78, 140))
    save(f'kitchen{level}', p, level)
def runner(p, q, c):
    """작업대 가운데로 늘어뜨린 천. 아래 끝은 둥근 물결 일곱"""
    x0, x1, y = 262, 1238, 700; w = (x1 - x0) / 7; down = np.vstack([np.c_[x1 - w * i - w / 2 + (w / 2) * np.cos(np.linspace(0, np.pi, 12)), y + 34 * np.sin(np.linspace(0, np.pi, 12))] for i in range(7)])
    p.lay(p.poly(np.vstack([[(292, 562), (1208, 562), (x1, 656), (x1, y)], down, [(x0, y), (x0, 656)]])), c, 13, .5); p.lay(p.poly([(x0, 650), (x1, 650), (x1, 672), (x0, 672)]), mul(c, 1.14), 8, .1)
    p.stitch([(312, 576), (1188, 576)], (246, 222, 170), 4, 16, 12); [p.stitch(np.c_[x0 + w * i + w / 2 - (w / 2 - 12) * np.cos(np.linspace(0, np.pi, 12)), y + 22 * np.sin(np.linspace(0, np.pi, 12)) - 2], (246, 222, 170), 4, 12, 9) for i in range(7)]
def market(level):
    p = new(level); sky = ((126, 200, 232), (226, 242, 234)) if level == 2 else ((128, 138, 208), (252, 214, 200)); y = np.clip(np.linspace(0, 1, p.h) / .62, 0, 1)[:, None, None]; p.o[..., :3] = np.array(sky[0], np.float32) * (1 - y) + np.array(sky[1], np.float32) * y + p.fib[..., None] * .5; p.o[..., 3] = 255
    for yy, c in ((250, mul(sky[0], 1.13)), (340, tuple(int(v) for v in np.array(sky[0]) * .35 + np.array(sky[1]) * .65))): p.lay(p.poly(np.vstack([np.c_[X, yy + 18 * np.sin(X / 160 + yy)], [(W + PAD, 600), (-PAD, 600)]])), c, 8, .2, (0, -4), 7)
    A, B, C = ((190, 218, 170), (240, 200, 104), (150, 200, 84)) if level == 2 else ((160, 156, 206), (128, 160, 172), (108, 160, 106))
    hills = ([(-60, 470), (200, 424), (520, 470), (820, 498), (1140, 452), (1400, 420), (1560, 450)], [(-60, 500), (260, 474), (560, 500), (860, 512), (1180, 486), (1560, 500)], [(-60, 540), (400, 500), (750, 482), (1100, 502), (1560, 540)])
    for h_, c in zip(hills[:2], (A, B)): p.lay(p.poly(np.vstack([smooth(h_, 14, False), [(W + PAD, 640), (-PAD, 640)]])), c, 12, .5, (0, -5), 7)
    if level == 2: [p.stitch(smooth(hills[1], 14, False) + (0, 14 * i), (255, 228, 146), 3.4) for i in (1, 2)]
    for x, h_, roof, wall in ((310, 104, (222, 104, 86), (246, 232, 206)), (1220, 124, (78, 146, 150), (244, 228, 204))):
        if level == 3: wall = mul(wall, .95); roof = (142, 92, 160) if x < 700 else (74, 100, 160)
        R(p, x - 60, 530 - h_, x + 60, 560, wall, 11, .5, 4); p.lay(p.poly([(x - 82, 536 - h_), (x, 470 - h_), (x + 82, 536 - h_)]), roof, 12, .6); R(p, x - 16, 492, x + 16, 560, (150, 96, 58), 8, .4, 12); R(p, x - 44, 552 - h_, x - 18, 578 - h_, (255, 224, 120), 6, .4, 4)
        for j in range(3 if level == 3 else 0): p.stitch([(x - 58 + j * 16, 520 - h_ - j * 16), (x + 58 - j * 16, 520 - h_ - j * 16)], (240, 222, 236), 3)
    p.lay(p.poly(np.vstack([smooth(hills[2], 14, False), [(W + PAD, 640), (-PAD, 640)]])), C, 13, .5, (0, -5), 7)
    if level == 3: [p.stitch(smooth(hills[2], 14, False) + (0, 16 * i), (168, 208, 144), 3.4) for i in (1, 2, 3)]
    post = (178, 116, 62) if level == 2 else (116, 76, 110)
    for x in (100, 1400): R(p, x - 15, 100, x + 15, 566, post, 11, .6, 5); [R(p, x - 20, v, x + 20, v + 18, mul(post, 1.18), 7, .4, 4) for v in (170, 520)]
    n = 15; w_ = 1460 / n; red = (226, 98, 84) if level == 2 else (112, 82, 158); cream = (252, 242, 222)
    for i in range(n): x0 = 20 + i * w_; c = red if i % 2 == 0 else cream; q = np.vstack([[(x0 + 1, 10), (x0 + w_ - 1, 10), (x0 + w_ - 1, 116)], np.c_[x0 + w_ / 2 + (w_ / 2 - 1) * np.cos(np.linspace(0, np.pi, 14)), 116 + 44 * np.sin(np.linspace(0, np.pi, 14))], [(x0 + 1, 116)]]); p.lay(p.poly(q), c, 13, .6); p.stitch(np.c_[x0 + w_ / 2 + (w_ / 2 - 12) * np.cos(np.linspace(0, np.pi, 14)), 114 + 32 * np.sin(np.linspace(0, np.pi, 14))], cream if c == red else mul(red, 1.1), 3.4, 10, 8)
    R(p, 6, -20, 1494, 22, mul(red, .86), 10, .6, 6)
    q = bench(p, level, (226, 172, 108) if level == 2 else (190, 138, 112), (196, 130, 72) if level == 2 else (142, 96, 104))
    if level == 3: runner(p, q, (70, 104, 142))
    save(f'market{level}', p, level)
def machine(level):
    p = new(level); wall, board, wood = ((246, 226, 178), (214, 172, 112), (176, 112, 60)) if level == 2 else ((222, 208, 230), (150, 116, 150), (116, 78, 112)); p.lay(np.ones((p.h, p.w), np.float32), wall, 4, 0)
    for i in range(17): x = i * 94 - 20; p.lay(p.line([(x, -PAD), (x, 560)], 5), mul(wall, .93), 3, 0)
    R(p, 150, 26, 1350, 388, wood, 14, .6, 18); R(p, 170, 46, 1330, 368, board, 12, .3, 10)
    for x in range(206, 1310, 46):
        for y in range(76, 350, 46): p.lay(p.poly(ell(x, y, 5, 5, 10)), mul(board, .68), 3, 0)
    if level == 3: p.stitch(box(182, 58, 1318, 356, 8), (246, 222, 170), 4)
    a, b, c = ((224, 122, 80), (96, 170, 176), (222, 118, 124)) if level == 2 else ((226, 146, 96), (108, 150, 206), (190, 116, 176))
    p.lay(p.line([(246, 104), (246, 216)], 18), wood, 8, .6); R(p, 212, 78, 284, 116, a, 12, .6, 8) # 망치
    p.lay(p.line([(330, 100), (330, 218)], 20), b, 8, .6); p.lay(p.poly(ell(330, 88, 28, 28)), b, 11, .6); p.lay(p.poly(ell(330, 80, 11, 13)), board, 5, 0) # 렌치
    p.lay(p.poly([(1130, 86), (1274, 86), (1130, 232)]), c, 12, .6); p.lay(p.poly([(1156, 110), (1216, 110), (1156, 172)]), board, 6, 0) # 자
    R(p, 60, 420, 1440, 444, wood, 11, .7, 6)
    for x in (140, 750, 1360): p.lay(p.poly([(x - 12, 442), (x + 12, 442), (x + 4, 478), (x - 4, 478)]), mul(wood, .86), 8, .5)
    for x0, x1, h_, col in ((108, 202, 58, b), (212, 278, 84, c), (1180, 1292, 52, (240, 200, 92)), (1304, 1380, 82, b)): R(p, x0, 422 - h_, x1, 422, col, 12, .5, 8, round_=.05); R(p, x0 - 6, 414 - h_, x1 + 6, 432 - h_, (252, 246, 230), 8, .5, 5); p.stitch([(x0 + 10, 422 - h_ * .4), (x1 - 10, 422 - h_ * .4)], (252, 246, 230), 3.4, 10, 8)
    if level == 3: # 등 하나
        p.lay(p.line([(750, -PAD), (750, 54)], 8), (74, 56, 86), 4, .5); p.lay(p.poly(smooth([(690, 96), (712, 56), (750, 44), (788, 56), (810, 96)], 10)), (116, 78, 150), 12, .6); p.lay(p.poly(ell(750, 100, 34, 16)), (255, 226, 130), 8, 0)
    q = bench(p, level, (224, 164, 98) if level == 2 else (188, 134, 110), (190, 118, 62) if level == 2 else (136, 88, 98))
    if level == 3: runner(p, q, (92, 82, 150))
    save(f'machine{level}', p, level, spots=((750, 130, 230),))
ONLY = sys.argv[2:]
for f in (kitchen, market, machine): [f(v) for v in (2, 3) if not ONLY or f'{f.__name__}{v}' in ONLY]
