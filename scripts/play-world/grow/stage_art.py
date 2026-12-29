# stage_art.py — 세 무리의 몸을 펠트로 짓는 틀(그림 생성기 없음): 옷 · 팔 · 다리 · 손 · 신발. 머리와 덧조각은 cast_art.py.
# 좌표는 관절 핍의 조립 판(2006 너비, 땅 1800). 자세한 비례는 SHAPES 한 곳에만 있다. make_skeleton.py 가 불러 쓴다.
import numpy as np, cv2, json
SKIN, SKIN2, GOLD, NAVY, GREEN, CREAM, CORD, DARK = (250, 148, 160), (247, 103, 122), (247, 176, 22), (38, 51, 90), (46, 122, 70), (250, 236, 208), (226, 150, 18), (24, 32, 58)
# a = 머리 배율, 머리(모자 꼭대기~턱 755) : 몸(턱~땅) = 1:1.52 / 1:2.4
SHAPES = {
    1: dict(a=1.0, ratio=1.07, torso=384, sx=(768, 1158), sy=16, arm=306, leg=(800, 1128), aw=(98, 84), lw=(124, 110), tall=1.0),
    2: dict(a=.93, ratio=1.52, torso=446, sx=(790, 1136), sy=54, arm=414, leg=(830, 1096), aw=(92, 72), lw=(122, 92), tall=1.05),
    # 셋째는 옷이 아니라 몸이 자란 것이다: 머리가 작고 어깨가 넓고 팔다리가 길다(12-28)
    3: dict(a=.76, ratio=2.4, torso=528, sx=(778, 1148), sy=50, arm=600, leg=(842, 1084), aw=(98, 74), lw=(132, 100), tall=1.17),
}
for s in SHAPES.values(): s['chin'] = 1800 - 755 * s['a'] * s['ratio']; s['neck'] = s['chin'] + 16; s['hip'] = s['neck'] + s['torso']; s['shoulder'] = s['neck'] + s['sy']; s['knee'] = s['hip'] + (1800 - s['hip']) * .5
SHAPES[1].update(chin=990, neck=1024, hip=1408, shoulder=1040, knee=1576)
rng = np.random.default_rng(23)
# 무리의 수준: 1 평면 색과 큰 덩어리(바느질 · 주머니 · 손가락 없음) · 2 옷과 소품, 그림자 한 겹 · 3 재질과 무늬, 빛 두 겹
LEVEL = 2
def smooth(P, n=14, closed=True):
    P = np.array(P, float); N = len(P); out = []
    for i in range(N if closed else N - 1):
        p0, p1, p2, p3 = (P[(i + k) % N] if closed else P[min(N - 1, max(0, i + k))] for k in (-1, 0, 1, 2))
        for t in np.linspace(0, 1, n, endpoint=False): out.append(.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
    return np.array(out)
class Part:
    """조각 하나. 조립 판 좌표로 그리고 k 배 크기로 남긴다"""
    K = 1.0
    def __init__(s, x0, y0, x1, y1): s.x0, s.y0 = int(x0), int(y0); s.w, s.h = int(x1 - x0), int(y1 - y0); s.o = np.zeros((s.h, s.w, 4), np.float32); n = rng.standard_normal((s.h, s.w)).astype(np.float32); s.fib = cv2.GaussianBlur(n, (0, 0), 3.4, sigmaY=.9) * 23 + cv2.GaussianBlur(n[::-1], (0, 0), .9, sigmaY=3.4) * 23 + n * 3.4 + cv2.GaussianBlur(n[:, ::-1], (0, 0), 16) * 60
    def poly(s, P, soft=0): m = np.zeros((s.h * 2, s.w * 2), np.uint8); cv2.fillPoly(m, [np.round((np.array(P) - (s.x0, s.y0)) * 2 * 16).astype(np.int32)], 255, cv2.LINE_AA, 4); return cv2.resize(m, (s.w, s.h), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
    def line(s, P, w): m = np.zeros((s.h * 2, s.w * 2), np.uint8); cv2.polylines(m, [np.round((np.array(P) - (s.x0, s.y0)) * 2 * 16).astype(np.int32)], False, 255, max(1, round(w * 2)), cv2.LINE_AA, 4); return cv2.resize(m, (s.w, s.h), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
    def tube(s, a, b, wa, wb): a, b = np.array(a, float), np.array(b, float); u = (b - a) / np.hypot(*(b - a)); n = np.array([-u[1], u[0]]); t = np.linspace(0, np.pi, 24); A = [a + wa / 2 * (n * np.cos(q) - u * np.sin(q)) for q in t]; B = [b - wb / 2 * (n * np.cos(q) - u * np.sin(q)) for q in t]; return s.poly(A + B)
    def lay(s, m, c, th=9, cast=.34, off=(3, 7), blur=8, round_=0, only=None):
        if only is not None: m = m * only
        have = s.o[..., 3:] / 255
        if cast: q = cv2.GaussianBlur(cv2.warpAffine(m, np.float32([[1, 0, off[0]], [0, 1, off[1]]]), (s.w, s.h)), (0, 0), blur) * (1 - m) * cast; s.o[..., :3] *= 1 - q[..., None] * (have > 0)
        d = cv2.distanceTransform((np.pad(m, 1) > .5).astype(np.uint8), cv2.DIST_L2, 5)[1:-1, 1:-1]; g = cv2.GaussianBlur(np.sqrt(np.minimum(d, th) / th) * th, (0, 0), 1.8); gy, gx = cv2.Sobel(g, cv2.CV_32F, 0, 1) / 8, cv2.Sobel(g, cv2.CV_32F, 1, 0) / 8
        vol = cv2.GaussianBlur(d, (0, 0), 9); vy, vx = cv2.Sobel(vol, cv2.CV_32F, 0, 1) / 8, cv2.Sobel(vol, cv2.CV_32F, 1, 0) / 8
        lum = 1 + np.clip(gy * .085 + gx * .05, -.12, .06) + round_ * np.clip(vy * .6 + vx * .8, -1, 1); base = np.array(c, np.float32); amp = .62 if sum(c) > 260 else .5
        if LEVEL == 1: lum = 1 + (lum - 1) * .75; amp *= .8
        if LEVEL == 2 and th > 6:
            one = np.clip(m - cv2.warpAffine(m, np.float32([[1, 0, -min(15, .3 * d.max())], [0, 1, -min(13, .26 * d.max())]]), (s.w, s.h)), 0, 1); lum = lum * (1 - .15 * cv2.GaussianBlur(one, (0, 0), 1.2)); cast *= 1.25
        tone = 0
        if LEVEL == 3:
            ys = np.where(m.max(1) > .3)[0]; yy = (np.arange(s.h) - (ys[0] if len(ys) else 0)) / max(1, (np.ptp(ys) if len(ys) else 1)); lum = lum * (1.09 - .2 * np.clip(yy, 0, 1))[:, None]
            if th > 6:
                g1 = min(26, .42 * d.max()); shift = lambda k: cv2.warpAffine(m, np.float32([[1, 0, k], [0, 1, k * .8]]), (s.w, s.h)); low = cv2.GaussianBlur(np.clip(m - shift(-g1), 0, 1), (0, 0), max(1.2, g1 * .3)); key = cv2.GaussianBlur(np.clip(m - shift(min(6.5, g1 * .5)), 0, 1), (0, 0), 1.); back = cv2.GaussianBlur(np.clip(m - shift(-min(4.5, g1 * .4)), 0, 1), (0, 0), .9)
                lum = lum * (1 - .24 * low); tone = key[..., None] * np.array([46, 38, 20], np.float32) + back[..., None] * np.array([10, 24, 48], np.float32); cast *= 1.3
        col = base * lum[..., None] + s.fib[..., None] * amp + tone; s.o[..., :3] = s.o[..., :3] * (1 - m[..., None]) + col * m[..., None]; s.o[..., 3] = np.maximum(s.o[..., 3], m * 255)
    def stitch(s, P, c=CREAM, w=4.5, dash=15, gap=12):
        if LEVEL == 1: return
        P = np.array(P, float); d = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]; at = 6
        while at + dash < d[-1]: q = [[np.interp(v, d, P[:, 0]), np.interp(v, d, P[:, 1])] for v in np.linspace(at, at + dash, 4)]; s.lay(s.line(q, w), c, 3, .4, (1, 2), 2); at += dash + gap
    def paste(s, im, cx, cy, k=1, cast=.4):
        im = cv2.resize(im, None, fx=k, fy=k, interpolation=cv2.INTER_AREA if k < 1 else cv2.INTER_CUBIC).astype(np.float32); x, y = int(cx - im.shape[1] / 2 - s.x0), int(cy - im.shape[0] / 2 - s.y0); L = np.zeros_like(s.o); L[y:y + im.shape[0], x:x + im.shape[1]] = im; a = np.clip(L[..., 3:] / 255, 0, 1)
        q = cv2.GaussianBlur(cv2.warpAffine(a[..., 0], np.float32([[1, 0, 4], [0, 1, 9]]), (s.w, s.h)), (0, 0), 9) * cast; s.o[..., :3] *= (1 - q * (1 - a[..., 0]))[..., None]; s.o[..., :3] = s.o[..., :3] * (1 - a) + L[..., :3] * a; s.o[..., 3] = np.maximum(s.o[..., 3], a[..., 0] * 255)
    def out(s): return np.clip(s.o, 0, 255).astype(np.uint8)

def mirror(P): return [(1926 - x, y) for x, y in P]
def hand(p, x, y, side, w, k=1.0):
    """아래로 늘어뜨린 손: 손바닥, 손가락 셋, 엄지. side -1 = 화면 왼쪽 손(엄지가 몸 쪽)"""
    t = -side
    if LEVEL == 1: p.lay(p.tube((x + t * w * .3, y - 10 * k), (x + t * w * .56, y + 20 * k), 36 * k, 32 * k), SKIN, 8, .15); p.lay(p.poly(smooth([(x - w * .52, y - 34 * k), (x, y - 44 * k), (x + w * .52, y - 34 * k), (x + w * .6, y + 10 * k), (x + w * .34, y + 44 * k), (x - w * .34, y + 44 * k), (x - w * .6, y + 10 * k)])), SKIN, 11, .1); return
    if LEVEL == 3: # 다 자란 손: 손바닥이 갸름하고 손가락이 하나씩 떨어져 느슨하게 굽는다. 검지가 가장 곧다
        p.lay(p.tube((x + t * w * .3, y - 20 * k), (x + t * w * .74, y + 24 * k), 32 * k, 28 * k), SKIN, 8, .24); p.lay(p.tube((x + t * w * .74, y + 24 * k), (x + t * w * .66, y + 52 * k), 28 * k, 22 * k), SKIN, 8, .1)
        for dx, L, c in ((-t * .46, 58, .1), (-t * .16, 74, .06), (t * .16, 82, .0)): a, b, e = (x + dx * w * .8, y + 6 * k), (x + dx * w * 1.02, y + (L * .62) * k), (x + dx * w * 1.02 + t * c * w, y + L * k); p.lay(p.tube(a, b, 28 * k, 25 * k), SKIN, 8, .34, (2, 3), 4); p.lay(p.tube(b, e, 25 * k, 20 * k), SKIN, 8, .1, (2, 3), 3)
        p.lay(p.poly(smooth([(x - w * .46, y - 40 * k), (x, y - 50 * k), (x + w * .46, y - 40 * k), (x + w * .54, y + 2 * k), (x + w * .44, y + 24 * k), (x, y + 32 * k), (x - w * .44, y + 24 * k), (x - w * .54, y + 2 * k)])), SKIN, 10, .16, (1, 3), 5, .05); return
    long = LEVEL >= 2; p.lay(p.tube((x + t * w * .34, y - 16 * k), (x + t * w * (.72 if long else .56), y + (32 if long else 26) * k), 32 * k, 26 * k), SKIN, 8, .2)
    for i, (dx, L) in enumerate(((-.4, 60), (.0, 72), (.38, 62)) if long else ((-.36, 52), (.0, 62), (.34, 54))): p.lay(p.tube((x + dx * w * .82, y + 8 * k), (x + dx * w * (1.3 if long else .98), y + L * k), (28 if long else 33) * k, (24 if long else 29) * k), SKIN, 8, .3, (2, 3), 4)
    p.lay(p.poly(smooth([(x - w * .52, y - 34 * k), (x, y - 44 * k), (x + w * .52, y - 34 * k), (x + w * .6, y + 6 * k), (x + w * .5, y + 30 * k), (x, y + 38 * k), (x - w * .5, y + 30 * k), (x - w * .6, y + 6 * k)])), SKIN, 10, .16, (1, 3), 5, .05)
def shoe(p, x, y, d, w, side_view=False):
    """d = 코가 향하는 쪽(-1 왼쪽 · 1 오른쪽). y = 땅"""
    L = 1.5 if side_view else 1.12; q = lambda u, v: (x + d * u * w * L, y + v)
    p.lay(p.poly(smooth([q(-.46, -92), q(.06, -100), q(.3, -66), q(.72, -58), q(.94, -30), q(.9, -6), q(-.46, -6), q(-.56, -40)])), GREEN, 11, .3)
    p.lay(p.poly(smooth([q(-.56, -26), q(.2, -24), q(.96, -26), q(1.0, -10), q(.92, 0), q(-.5, 0), q(-.6, -10)], 8)), CREAM, 7, .35, (1, 3), 4)
    for v in (.16, .34): p.lay(p.line([q(v - .1, -78 + v * 34), q(v + .1, -70 + v * 34)], 8), CREAM, 4, .4, (1, 3), 3)
def cuff(p, x, y, w, h, c, cast=.45): p.lay(p.poly(smooth([(x - w / 2, y), (x, y + 5), (x + w / 2, y), (x + w / 2 + 3, y + h / 2), (x + w / 2, y + h), (x, y + h + 6), (x - w / 2, y + h), (x - w / 2 - 3, y + h / 2)], 6)), c, 10, cast, (1, 7), 7)

def pieces(n, compass, emblem=None):
    """단계 n 의 앞모습 조각 {이름: (그림, 왼쪽 위 x, y, 관절)}"""
    S = SHAPES[n]; neck, hip, sh, knee = S['neck'], S['hip'], S['shoulder'], S['knee']; out = {}; T = {}
    def done(name, p, joint): out[name] = (p.out(), p.x0, p.y0, joint)
    b = torso(n, 'front', compass)
    if emblem: emblem(b, n, S)
    done('body', b, (963, hip))
    for s, i, d in (('l', 0, -1), ('r', 1, 1)):
        x, (wa, wb) = S['sx'][i], S['aw']; e = (x + d * S['arm'] * .16, sh + S['arm'] * .52) if n > 1 else (736 if d < 0 else 1190, 1208); h = (x + d * S['arm'] * .27, sh + S['arm']) if n > 1 else (714 if d < 0 else 1214, 1345); T[f'hand-{s}'] = h
        p = Part(min(x, e[0]) - 90, sh - 80, max(x, e[0]) + 90, e[1] + 90); mid = lambda k: (x + (e[0] - x) * k, sh + (e[1] - sh) * k)
        if n <= 2:
            p.lay(p.tube((x, sh), e, wa * .88, wa * .84), SKIN, 11); p.lay(p.tube((x, sh), mid(.42), wa * 1.16, wa * 1.24), GOLD, 11, .45); a, b = mid(.62), mid(.8); u = np.array([e[1] - sh, -(e[0] - x)]) / np.hypot(e[0] - x, e[1] - sh)
            lim = p.poly([np.array(mid(-.6)) + u * 200, np.array(mid(-.6)) - u * 200, np.array(mid(.64)) - u * 200, np.array(mid(.64)) + u * 200]); q = Part(p.x0, p.y0, p.x0 + p.w, p.y0 + p.h); q.lay(q.tube((x, sh), e, wa * .88, wa * .84), SKIN, 11); q.lay(q.tube((x, sh), mid(.95), wa * 1.1, wa * 1.3), GOLD, 7, .5, only=lim); p = q
            q.lay(q.line([np.array(mid(.6)) + u * wa * .64, np.array(mid(.6)) - u * wa * .64], 20 if n == 1 else 34), CREAM, 7, .45, (1, 6), 6)
            if n == 2: q.stitch([np.array(mid(.6)) + u * wa * .56, np.array(mid(.6)) - u * wa * .56], (170, 130, 90), 3.4, 11, 9); q.lay(q.line([np.array(mid(.5)) + u * wa * .6, np.array(mid(.5)) - u * wa * .6], 9), tuple(int(v * .8) for v in GOLD), 4, .2)
        else:
            p.lay(p.tube((x, sh), e, wa * 1.12, wa * 1.04), GOLD, 11); [band(p, (x, sh), e, k, wa * 1.1, w_) for k, w_ in ((.62, 15), (.72, 6))]
        done(f'arm-upper-{s}', p, (x, sh))
        p = Part(min(e[0], h[0]) - 90, e[1] - 80, max(e[0], h[0]) + 90, h[1] + 100); p.lay(p.tube(e, (h[0], h[1] - 24), wa * .84, wb * .86), SKIN, 11); hand(p, h[0], h[1], d, wb, {1: 1.0, 2: 1.2, 3: 1.3}[n])
        if n == 3: k = .44; m = (e[0] + (h[0] - e[0]) * k, e[1] + (h[1] - e[1]) * k); p.lay(p.tube(e, m, wa * 1.04, wa * 1.0), GOLD, 11, .5); u = np.array([h[1] - e[1], -(h[0] - e[0])]) / np.hypot(h[0] - e[0], h[1] - e[1]); v = np.array([-u[1], u[0]]); c = np.array(m) + v * wa * .3; p.lay(p.line([c + u * wa * .56, c - u * wa * .56], 30), GOLD, 9, .5, (1, 6), 6); p.stitch([c + u * wa * .5, c - u * wa * .5], w=3.4, dash=10, gap=8)
        done(f'arm-lower-{s}', p, e)
        lx, (wu, wl) = S['leg'][i], S['lw']; done(f'leg-upper-{s}', leg_upper(n, lx, hip, knee, d), (lx, hip)); done(f'leg-lower-{s}', leg_lower(n, lx, knee, d), (lx, knee))
    return out, T
def band(p, a, b, k, w, h):
    """마디를 가로지르는 수놓은 띠"""
    a, b = np.array(a, float), np.array(b, float); u = (b - a) / np.hypot(*(b - a)); v = np.array([-u[1], u[0]]); c = a + (b - a) * k; p.lay(p.line(smooth([c - v * w * .5, c + u * 9, c + v * w * .5], 8, False), h), CREAM, 5, .3, (1, 3), 3)
def leg_upper(n, x, hip, knee, d, side=False):
    S = SHAPES[n]; wu, wl = S['lw']; p = Part(x - 130, hip - 90, x + 130, knee + 110)
    if n <= 2: p.lay(p.tube((x, hip), (x, knee), wl * .92, wl * .9), SKIN, 11); p.lay(p.poly([(x - wu * .56, hip - 60), (x + wu * .56, hip - 60), (x + wu * .66, knee - 34), (x - wu * .66, knee - 34)]), NAVY, 12, .4); cuff(p, x, knee - 62, wu * 1.42, 46, NAVY)
    if n == 2: dk = tuple(int(v * .8) for v in NAVY); cuff(p, x, knee - 30, wu * 1.3, 26, dk, .35); w_ = x + (0 if side else d * wu * .3); p.lay(p.poly(smooth([(w_ - 34, knee - 176), (w_ + 34, knee - 176), (w_ + 36, knee - 96), (w_ - 36, knee - 96)], 6)), dk, 8, .4); p.lay(p.poly(smooth([(w_ - 38, knee - 186), (w_ + 38, knee - 186), (w_ + 36, knee - 152), (w_, knee - 140), (w_ - 36, knee - 152)], 6)), NAVY, 7, .45); p.lay(p.poly(smooth([(w_ - 7, knee - 164), (w_, knee - 171), (w_ + 7, knee - 164), (w_, knee - 157)], 6)), CREAM, 4, .3); return p
    else: p.lay(p.tube((x, hip), (x, knee), wu * 1.12, wu * 1.0), NAVY, 12)
    if n == 3: X_ = x + (wu * .3 if side else d * wu * .36); p.lay(p.line([(X_ - d * 4, hip + 40), (X_, knee + 60)], 13), CREAM, 5, .25); p.lay(p.line([(X_ - d * 4, hip + 40), (X_, knee + 60)], 4), GOLD, 2, 0); return p
    lx = x + (0 if side else d * wu * .28); y0 = hip + (knee - hip) * (.2 if n == 2 else .28)
    if LEVEL == 1: return p
    p.lay(p.line([(lx, y0), (lx, y0 + 60)], 4), CREAM, 3, .4, (1, 2), 2)
    for v in (10, 54): p.lay(p.line([(lx - 13, y0 + v), (lx + 13, y0 + v)], 13), (232, 200, 150), 5, .45, (1, 3), 3)
    return p
def leg_lower(n, x, knee, d, side=False):
    S = SHAPES[n]; wu, wl = S['lw']; p = Part(x - 170, knee - 90, x + 170, 1806)
    if n == 1: p.lay(p.tube((x, knee), (x, 1724), wl * .9, wl * .92), SKIN, 11); p.lay(p.poly(smooth([(x - d * wl * .46, 1712), (x + d * wl * .3, 1704), (x + d * wl * .92, 1730), (x + d * wl * 1.0, 1776), (x + d * wl * .8, 1800), (x - d * wl * .42, 1800), (x - d * wl * .56, 1764)])), SKIN, 12, .12)
    elif n == 2: p.lay(p.tube((x, knee), (x, 1740), wl * .9, wl * .82), SKIN, 11); cuff(p, x, 1590, wl * .98, 72, CREAM, .3); [p.lay(p.line([(x + u * wl, 1600), (x + u * wl, 1652)], 4), tuple(int(v * .82) for v in CREAM), 2, 0) for u in (-.3, -.1, .1, .3)]; dk = tuple(int(v * .78) for v in GREEN); p.lay(p.poly(smooth([(x - wl * .56, 1650), (x + wl * .56, 1650), (x + wl * .6, 1744), (x, 1752), (x - wl * .6, 1744)], 8)), GREEN, 11, .35, (1, 5), 6); cuff(p, x, 1636, wl * 1.24, 30, dk, .4); shoe(p, x, 1800, d, wl, side); [p.lay(p.line([(x + d * wl * (.02 + .04 * i) - 20, 1672 + i * 26), (x + d * wl * (.02 + .04 * i) + 22, 1682 + i * 26)], 8), CREAM, 4, .4, (1, 3), 3) for i in range(3)]
    else:
        t = knee + 86; dk = tuple(int(v * .74) for v in GREEN); p.lay(p.tube((x, knee), (x, t + 40), wu, wl * 1.02), NAVY, 12); shoe(p, x, 1800, d, wl, side)
        p.lay(p.poly(smooth([(x - wl * .56, t), (x + wl * .56, t), (x + wl * .52, t + 90), (x + wl * .5, 1732), (x, 1742), (x - wl * .5, 1732), (x - wl * .52, t + 90)], 8)), GREEN, 13, .35, (1, 6), 7); p.lay(p.poly(smooth([(x - wl * .64, t - 14), (x, t - 2), (x + wl * .64, t - 14), (x + wl * .68, t + 34), (x + wl * .2, t + 44), (x, t + 62), (x - wl * .2, t + 44), (x - wl * .68, t + 34)], 8)), dk, 11, .5, (1, 7), 7); p.stitch(smooth([(x - wl * .58, t + 24), (x - wl * .2, t + 32), (x, t + 48), (x + wl * .2, t + 32), (x + wl * .58, t + 24)], 8, False), CREAM, 3.6, 10, 8)
        for y in (1650, 1700): p.lay(p.line([(x - wl * .5, y), (x, y + 6), (x + wl * .5, y)], 14), dk, 6, .4, (1, 4), 4); p.lay(p.poly(smooth([(x + d * wl * .2 - 12, y - 10), (x + d * wl * .2 + 12, y - 10), (x + d * wl * .2 + 12, y + 14), (x + d * wl * .2 - 12, y + 14)], 5)), CREAM, 5, .4, (1, 3), 3)
    return p
def torso(n, view, compass):
    S = SHAPES[n]; neck, hip = S['neck'], S['hip']; p = Part(640, neck - 110, 1290, hip + 170); C = 963; w = 1.0 if view != 'side' else .74; X = lambda v: C + v * w; hem = hip - (58 if n <= 2 else 78)
    p.lay(p.tube((C, neck - 60), (C, neck + 60), 104 * S['a'], 118 * S['a']), SKIN, 10)
    # 바지 허리
    leg = 200 if n <= 2 else 196
    p.lay(p.poly(smooth([(X(-168), hem - 40), (X(0), hem - 46), (X(168), hem - 40), (X(leg - 6), hip + 20), (X(leg), hip + 66), (X(118), hip + 84), (X(22), hip + 74), (X(0), hip + 52), (X(-22), hip + 74), (X(-118), hip + 84), (X(-leg), hip + 66), (X(-leg + 6), hip + 20)], 10)), NAVY, 13, .3)
    if view == 'front': p.lay(p.line([(C, hem + 30), (C + 2, hip + 46)], 4), DARK, 3, 0)
    if view != 'side':
        for q in (-1, 1) if LEVEL > 1 else (): p.lay(p.line(smooth([(C + q * 172, hem + 44), (C + q * 128, hem + 66), (C + q * 104, hem + 40)], 10, False), 4), DARK, 3, 0); p.stitch(smooth([(C + q * 174, hem + 54), (C + q * 126, hem + 78), (C + q * 94, hem + 42)], 10, False), (150, 164, 206), 3, 9, 8)
    # 노란 옷
    top = neck + 6; A = [(-76, top - 2), (-150, top + 8), (-206, top + 62), (-184, top + 130), (-186, top + 230), (-206, hem + 4), (-110, hem + 18), (0, hem + 22), (110, hem + 18), (206, hem + 4), (186, top + 230), (184, top + 130), (206, top + 62), (150, top + 8), (76, top - 2), (0, top + 34)] if n <= 2 else [(-78, top - 2), (-150, top + 8), (-208, top + 66), (-184, top + 150), (-172, top + 290), (-184, hem + 4), (-100, hem + 16), (0, hem + 20), (100, hem + 16), (184, hem + 4), (172, top + 290), (184, top + 150), (208, top + 66), (150, top + 8), (78, top - 2), (0, top + 38)]
    if view != 'front': A = [(x, y) if x else (x, top - 4 if y < neck + 90 else y) for x, y in A]
    p.lay(p.poly(smooth([(X(x), y) for x, y in A], 12)), GOLD, 13, .5, (2, 10), 10)
    p.stitch(smooth([(X(-196), hem - 12), (X(-100), hem + 2), (X(0), hem + 5), (X(100), hem + 2), (X(196), hem - 12)], 14, False) if n <= 2 else smooth([(X(-172), hem - 12), (X(-90), hem), (X(0), hem + 3), (X(90), hem), (X(172), hem - 12)], 14, False), w=4)
    if n == 2: # 옷이 겹친다: 비어져 나온 속옷 단과 허리띠
        under = tuple(int(v * .9) for v in CREAM); [p.lay(p.poly(smooth([(X(u - 26), hem + 8), (X(u + 26), hem + 8), (X(u + 20), hem + 34), (X(u), hem + 40), (X(u - 20), hem + 34)], 6)), under, 7, .4) for u in ((-150, -96, 96, 150) if view != 'side' else (-120, 0, 120))]; belt = (112, 76, 52)
        p.lay(p.line(smooth([(X(-190), hem + 34), (C, hem + 48), (X(190), hem + 34)], 14, False), 30), belt, 9, .45, (1, 6), 6); p.stitch(smooth([(X(-184), hem + 26), (C, hem + 40), (X(184), hem + 26)], 14, False), (214, 170, 112), 3, 10, 9)
        if view == 'front': p.lay(p.poly(smooth([(C - 28, hem + 28), (C + 28, hem + 28), (C + 28, hem + 70), (C - 28, hem + 70)], 5)), (232, 190, 92), 8, .5); p.lay(p.poly(smooth([(C - 13, hem + 40), (C + 13, hem + 40), (C + 13, hem + 58), (C - 13, hem + 58)], 5)), belt, 4, .2)
    dip = top + (36 if view == 'front' else 8); p.lay(p.line(smooth([(X(-66), top + 2), (X(-40), (top + dip) / 2 + 8), (C, dip + 6), (X(40), (top + dip) / 2 + 8), (X(66), top + 2)], 10, False), 22), CREAM, 8, .4, (1, 5), 5)
    if n == 3 and view != 'side': # 허리띠와 주머니
        p.lay(p.line(smooth([(C - 178, hem + 22), (C, hem + 40), (C + 178, hem + 22)], 14, False), 26), (150, 92, 48), 8, .4, (1, 5), 5)
        if view == 'front': p.lay(p.poly([(C - 30, hem + 20), (C + 30, hem + 20), (C + 30, hem + 58), (C - 30, hem + 58)]), (250, 200, 70), 8, .45, (1, 4), 4); p.lay(p.poly([(C - 15, hem + 31), (C + 15, hem + 31), (C + 15, hem + 47), (C - 15, hem + 47)]), (150, 92, 48), 4, .2)
    if view == 'front' and n <= 2 and compass is not None: p.lay(p.poly(smooth([(C - 22, hem + 44), (C, hem + 22), (C + 22, hem + 44), (C, hem + 66)], 10)), GOLD, 8, .45, (1, 4), 4)
    if n == 3 and view == 'front' and compass is not None: y = top + 236; p.lay(p.poly(smooth([(C + 66, y), (C + 140, y - 3), (C + 138, y + 62), (C + 102, y + 80), (C + 68, y + 64)], 7)), (240, 160, 10), 7, .35, (1, 4), 4); p.stitch([(C + 72, y + 15), (C + 136, y + 13)], w=3.4, dash=10, gap=8)
    cy = top + (182 if n <= 2 else 176)
    if compass is None and view != 'back': return p
    if view == 'front':
        for q in (-1, 1): p.lay(p.line([(C + q * 84, top + 2), (C + q * 12, cy - 66)], 19), CORD, 7, .45, (2, 6), 6)
        p.paste(compass, C, cy, 1.0)
    elif view == 'back': p.lay(p.line(smooth([(C - 82, top - 2), (C, top + 16), (C + 82, top - 2)], 12, False), 15), CORD, 6, .4, (1, 4), 4)
    else: p.lay(p.line([(X(10), top - 4), (X(150), cy - 40)], 17), CORD, 7, .45, (2, 5), 5); im = cv2.resize(compass, None, fx=.52, fy=1, interpolation=cv2.INTER_AREA); p.paste(im, X(176), cy + 8, .94)
    return p
