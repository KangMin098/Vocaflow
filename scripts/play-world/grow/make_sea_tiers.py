# make_sea_tiers.py <public/kids> — 섬 사이 바다의 단계 2 · 3 과 방(실내)의 단계 2 · 3. 그림 생성기 없음.
# 바다: sea2-bg · sea3-bg(1500×900, 물끝 400) · sea-far(먼 섬 띠) · sea-near(앞의 바위와 풀) · wave2-1 · wave2-2(1024×148 이어 붙는 물결)
import sys; sys.argv = [sys.argv[0], sys.argv[1]]
import numpy as np, cv2
from PIL import Image
import stage_art as S
from stage_art import Part, smooth
P = f'{sys.argv[1]}/papercut'; W = 1500; PAD = 80; rng = np.random.default_rng(31); X = np.linspace(-PAD, W + PAD, 90)
def save(n, a, q=88): Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).save(f'{P}/world/{n}.webp', quality=q, method=6)
load = lambda n: np.array(Image.open(f'{P}/{n}.webp').convert('RGBA')).astype(np.float32)
crop = lambda p: p.o[:, PAD:-PAD].copy()
def sheet(top, low, H=900): p = Part(-PAD, 0, W + PAD, H); g = np.clip(np.linspace(0, 1, H)[:, None, None] * H / 400, 0, 1); p.o[..., :3] = np.array(top, np.float32) * (1 - g) + np.array(low, np.float32) * g + p.fib[..., None] * .4; p.o[..., 3] = 255; return p
def band(p, Y, c, k=1., th=6, cast=.3): m = p.poly(np.vstack([np.c_[X, Y], [(W + PAD, p.h + 40), (-PAD, p.h + 40)]])) * k; p.lay(m, c, th, cast, (0, -5), 6)
scal = lambda r, ph: r * .42 * np.abs(np.sin((X + ph) * np.pi / (r * 4.2)))
def sea(level, top, low, bands, water, name):
    S.LEVEL = level; p = sheet(top, low)
    for y, a, ph, c, k in bands: band(p, y + a * np.sin(X / 210 + ph) + a * .45 * np.sin(X / 88 + ph * 2), c, k, 5, .16)
    for i, y in enumerate((400, 420, 446, 480, 524, 580, 650, 736, 826)):
        r = 10 + i * 9; k = i / 8; c = np.array(water[0]) * (1 - k) + np.array(water[1]) * k; Xf = np.linspace(-PAD, W + PAD, 900); Y = y - r * .5 * np.abs(np.sin((Xf + i * 37) * np.pi / (r * 5))); p.lay(p.poly(np.vstack([np.c_[Xf, Y], [(W + PAD, 940), (-PAD, 940)]])), tuple(c), 6 + i, .4, (0, -4 - i * .5), 4 + i * .5)
        if level == 3 and i > 1:
            for x0 in np.arange(rng.uniform(0, 90), W, 150 + i * 22): x0 += rng.uniform(-40, 40); L = 16 + i * 5; p.stitch([(x0, y + r * .6 + 8), (x0 + L * 2.4, y + r * .6 + 8)], tuple(np.clip(c * 1.35 + 40, 0, 255)), 2 + i * .35, L * .7, L * .4)
    save(name, crop(p)[..., :3])
sea(2, (112, 188, 230), (252, 232, 204), ((120, 24, .6, (146, 206, 232), .85), (220, 20, 2.4, (190, 224, 230), .85), (310, 14, 4.2, (230, 232, 216), .85)), ((116, 206, 200), (10, 104, 120)), 'sea2-bg')
sea(3, (112, 164, 226), (255, 226, 204), ((96, 26, 1.1, (138, 180, 230), .85), (186, 22, 3., (178, 196, 230), .85), (268, 18, 4.8, (220, 208, 226), .85), (338, 10, 6., (250, 220, 212), .85)), ((130, 200, 210), (22, 78, 124)), 'sea3-bg')

# 먼 섬 띠(물끝에 놓인다. 바닥 = 물끝) — 양 끝이 이어진다
S.LEVEL = 2; T = 1600; p = Part(-T, 0, 2 * T, 170)
for o in (-T, 0, T):
    for x, w, h, c in ((120, 260, 74, (150, 200, 196)), (300, 170, 48, (170, 212, 200)), (760, 340, 96, (146, 192, 200)), (960, 190, 54, (168, 208, 200)), (1330, 280, 80, (152, 198, 198))):
        t = np.linspace(0, np.pi, 20); p.lay(p.poly(np.c_[x + o - w / 2 * np.cos(t), 172 - h * np.sin(t) ** .8 * (1 + .12 * np.sin(t * 5 + x))]), c, 9, .3, (5, 0), 4)
    for x, h, c in ((760, 70, (238, 214, 196)), (1320, 46, (232, 210, 200))): p.lay(p.poly([(x + o - h * .12, 90 if h > 50 else 108), (x + o - h * .09, 90 - h if h > 50 else 108 - h), (x + o + h * .09, 90 - h if h > 50 else 108 - h), (x + o + h * .12, 90 if h > 50 else 108)]), c, 5, .3, (3, 2), 3); y = (90 if h > 50 else 108) - h; p.lay(p.poly([(x + o - h * .16, y), (x + o, y - h * .3), (x + o + h * .16, y)]), (214, 130, 118), 5, .3, (2, 2), 3)
save('sea-far', p.o[:, T:2 * T])
# 앞의 바위와 바다풀(이어진다)
S.LEVEL = 3; T = 2000; p = Part(-T, 0, 2 * T, 260)
for o in (-T, 0, T):
    for x, w, h, c in ((170, 250, 118, (120, 104, 132)), (330, 160, 76, (146, 124, 146)), (1040, 210, 92, (112, 104, 136)), (1700, 280, 128, (124, 106, 134)), (1530, 150, 66, (150, 128, 146))): t = np.linspace(0, np.pi, 9); p.lay(p.poly(smooth(np.vstack([np.c_[x + o - w / 2 * np.cos(t) * (1 + .06 * np.sin(t * 7 + x)), 262 - h * np.sin(t) ** .7 * (1 + .07 * np.cos(t * 5 + x))], [(x + o + w / 2, 290), (x + o - w / 2, 290)]]), 8)), c, 14, .5, (6, 4), 7)
    for x, k, c in ((60, 1.1, (70, 150, 110)), (252, .9, (88, 168, 116)), (1136, .9, (70, 150, 110)), (944, .8, (92, 170, 118)), (1610, 1.1, (76, 156, 112)), (1836, 1., (92, 170, 118))):
        for a, l in ((-.5, 100), (-.2, 150), (.12, 132), (.44, 92)): p.lay(p.poly(smooth([(x + o - 9 * k, 280), (x + o + l * k * np.sin(a) * .7 - 9 * k, 270 - l * k * .55), (x + o + l * k * np.sin(a) * 1.1, 270 - l * k), (x + o + l * k * np.sin(a) * .7 + 9 * k, 270 - l * k * .5), (x + o + 10 * k, 280)], 8)), c, 8, .45, (4, 4), 5)
save('sea-near', p.o[:, T:2 * T])
# 물결 둘: 종이 두 겹 + 땀
for n, (r, c1, c2) in enumerate(((128, (54, 172, 166), (30, 142, 146)), (256 * 2 / 3, (34, 140, 146), (18, 112, 124))), 1):
    S.LEVEL = 2; T = 1024; per = T / round(T / r); p = Part(-T, 0, 2 * T, 188); x = np.linspace(-T, 2 * T, 2400); f = lambda ph, a: a * (1 - np.abs(np.sin((x + ph) * np.pi / per)))
    p.lay(p.poly(np.vstack([np.c_[x, 4 + f(0, 24)], [(2 * T, 230), (-T, 230)]])), c1, 9, 0); p.stitch(np.c_[x, 16 + f(0, 24)], (190, 236, 224), 3, 13, 12); p.lay(p.poly(np.vstack([np.c_[x, 54 + f(per / 2, 26)], [(2 * T, 230), (-T, 230)]])), c2, 10, .5, (0, -5), 6); save(f'wave2-{n}', p.o[:148, T:2 * T])

# ── 방 ──
def room(level, name, wall, panel, floor_, view):
    S.LEVEL = level; p = Part(-PAD, 0, W + PAD, 940); p.o[..., :3] = np.array(wall, np.float32) + p.fib[..., None] * .5; p.o[..., 3] = 255
    if level == 2:
        for x in np.arange(-60, W + 90, 150): p.lay(p.poly([(x, -20), (x + 146, -20), (x + 146, 400), (x, 400)]), wall, 6, .22, (2, 3), 4)
    else:
        for i, y in enumerate(np.arange(36, 400, 62)):
            for x in np.arange(-40 + (i % 2) * 55, W + 60, 110): q = np.arange(8) * np.pi / 4; R = np.where(np.arange(8) % 2, 3.4, 9); p.lay(p.poly(np.c_[x + R * np.cos(q), y + R * np.sin(q)]), tuple(np.array(wall) * .94), 3, .2, (1, 2), 2)
    p.lay(p.poly([(-90, 392), (W + 90, 392), (W + 90, 960), (-90, 960)]), panel, 8, .4, (0, -4), 5)
    for x in np.arange(-70, W + 90, 190): p.lay(p.poly(smooth([(x + 14, 418), (x + 176, 418), (x + 176, 534), (x + 14, 534)], 4) if level == 3 else [(x + 14, 418), (x + 176, 418), (x + 176, 534), (x + 14, 534)]), tuple(np.array(panel) * .97), 8, .4, (3, 4), 4)
    p.stitch([(-80, 404), (W + 80, 404)], tuple(np.clip(np.array(panel) * 1.08, 0, 255)), 3.4)
    p.lay(p.poly([(-90, 546), (W + 90, 546), (W + 90, 960), (-90, 960)]), (250, 244, 232), 7, .5, (0, -4), 5); p.lay(p.poly([(-90, 572), (W + 90, 572), (W + 90, 960), (-90, 960)]), floor_, 5, .55, (0, 3), 6)
    for i, y in enumerate((572, 610, 662, 732, 822)): # 마루
        y2 = (610, 662, 732, 822, 960)[i]; g = 230 + i * 46
        for x in np.arange(-160 - i * 83 % g, W + 90, g): p.lay(p.poly([(x + 2, y + 2), (x + g - 2, y + 2), (x + g - 2, y2 - 1), (x + 2, y2 - 1)]), tuple(np.array(floor_) * rng.uniform(.95, 1.04)), 5, .25, (1, 2), 3)
    # 창: 섬이 보인다
    wx, wy, ww, wh = 178, 84, 220, 236; f = load(view)[..., :3]; k = 470 / 900; v = cv2.resize(f, None, fx=k, fy=k, interpolation=cv2.INTER_AREA); cx = int(452 * k); x0 = max(0, cx - ww // 2); v = v[330 - wh:330, x0:x0 + ww]; frame = (176, 118, 66) if level == 2 else (118, 84, 128)
    p.lay(p.poly([(wx - 16, wy - 16), (wx + ww + 16, wy - 16), (wx + ww + 16, wy + wh + 16), (wx - 16, wy + wh + 16)]), frame, 9, .5, (5, 8), 7); p.o[wy:wy + v.shape[0], wx + PAD:wx + PAD + v.shape[1], :3] = v * .92 + 20
    for a, b in (((wx + ww / 2, wy), (wx + ww / 2, wy + wh)), ((wx, wy + wh * .5), (wx + ww, wy + wh * .5))): p.lay(p.line([a, b], 9), frame, 5, .5, (3, 4), 3)
    p.lay(p.poly([(wx - 30, wy + wh + 10), (wx + ww + 30, wy + wh + 10), (wx + ww + 24, wy + wh + 30), (wx - 24, wy + wh + 30)]), tuple(np.array(frame) * 1.12), 6, .5, (4, 6), 5)
    if level == 2: # 선반
        p.lay(p.poly([(1130, 268), (1392, 268), (1386, 288), (1136, 288)]), (190, 130, 74), 6, .5, (4, 7), 6)
        for x, h, c in ((1156, 78, (222, 116, 96)), (1184, 92, (96, 154, 168)), (1210, 70, (232, 178, 84)), (1238, 86, (136, 168, 96))): p.lay(p.poly([(x, 268 - h), (x + 24, 268 - h), (x + 24, 268), (x, 268)]), c, 6, .4, (3, 4), 4); p.stitch([(x + 4, 268 - h + 14), (x + 21, 268 - h + 14)], w=2.6, dash=5, gap=3)
        p.lay(p.poly(smooth([(1308, 268), (1300, 226), (1322, 212), (1346, 212), (1368, 226), (1360, 268)], 8)), (238, 222, 196), 9, .4, (3, 4), 4, .05)
    else:
        L = load('world/prop-lamp'); p.paste(L[:int(L.shape[0] * .32)], 1300, 200, .9, .4); Y, Q = np.mgrid[0:940, 0:W + 2 * PAD]; r = np.clip(1 - np.hypot((Q - 1300 - PAD) / 520, (Y - 210) / 420), 0, 1)[..., None] ** 1.6; p.o[..., :3] += r * (40, 24, -6); r = np.clip(1 - np.hypot((Q - 290 - PAD) / 560, (Y - 210) / 460), 0, 1)[..., None] ** 1.6; p.o[..., :3] += r * (-10, 2, 22)
        p.lay(p.poly([(750 + 470 * np.cos(t), 730 + 92 * np.sin(t)) for t in np.linspace(0, 6.28, 60)]), (150, 108, 146), 9, .4, (0, 5), 6); p.stitch([(750 + 440 * np.cos(t), 730 + 80 * np.sin(t)) for t in np.linspace(0, 6.28, 80)], (236, 208, 160), 4)
    save(name, p.o[:900, PAD:-PAD, :3])
room(2, 'room2', (236, 230, 214), (222, 212, 190), (214, 170, 116), 'world/ground4-sky')
room(3, 'room3', (222, 214, 232), (204, 192, 216), (190, 146, 116), 'world/ground6-sky')
