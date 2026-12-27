# scripts/play-world/contrast/make_contrast.py
# 섬 4 관계 말의 대조 장면(게시판 §58). 한 묶음은 물건·크기·자리·빛이 같고 재려는 말 하나만 바뀐다(N1) — 묶음마다 함수 하나가 무대를 한 번 놓고 관계만 다르게 그린다.
# 돌리기: python3 make_contrast.py <조각 폴더> <내보낼 폴더>
#   조각: 이야기 원화 boat · duck · fish(art-src/game/story/masters), 낱말 bird · cat(art-src/game/W/words) · bus(W2), 못 stage-pond-island1(F), 섬 4 낱말 lamp · tummy, D1 의 장면 dog-runs-to-tree(강아지 · 나무)
import cv2, numpy as np, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from felt import *
S, OUT = sys.argv[1], sys.argv[2]; os.makedirs(OUT, exist_ok=True)
src = lambda n: load(next(f'{S}/{n}{e}' for e in ('.png', '.webp') if os.path.exists(f'{S}/{n}{e}')))
def canvas(): return np.zeros((1280, 1280), np.float32)
def cutout(im, rect, sure=None, it=6):
    """불투명 원화에서 주인공만 오린다"""
    m = np.full(im.shape[:2], cv2.GC_BGD, np.uint8); x, y, w, h = rect; m[y:y + h, x:x + w] = cv2.GC_PR_FGD
    if sure is not None: sure(m)
    cv2.grabCut(im[..., :3].copy(), m, None, np.zeros((1, 65)), np.zeros((1, 65)), it, cv2.GC_INIT_WITH_MASK); a = ((m == 1) | (m == 3)).astype(np.uint8); n, cc, st, _ = cv2.connectedComponentsWithStats(a); a = (cc == 1 + np.argmax(st[1:, 4])).astype(np.uint8)
    inv = 1 - a; n, cc, st, _ = cv2.connectedComponentsWithStats(inv); 
    for j in range(1, n):
        if st[j, 4] < 700: a[cc == j] = 1
    a = cv2.erode(a, np.ones((3, 3), np.uint8)); return trim(np.dstack([im[..., :3], (cv2.GaussianBlur(a.astype(np.float32), (0, 0), 1.0) * 255).astype(np.uint8)]))
def split(im):
    n, cc, st, _ = cv2.connectedComponentsWithStats((im[..., 3] > 40).astype(np.uint8)); out = []
    for j in sorted(range(1, n), key=lambda j: -st[j, 4]): q = im.copy(); q[cc != j] = 0; out.append((st[j], q))
    return out

def ant():
    """위에서 본 막대와 개미. 개미는 같은 그림을 돌리기만 한다"""
    a = canvas()[:520, :520]; parts = [((260, 398), (62, 88)), ((260, 262), (38, 52)), ((260, 158), (54, 52))]; legs = np.zeros_like(a)
    for m in (-1, 1):
        for y, ex, ey in ((236, 150, 150), (262, 172, 270), (290, 158, 400)): cv2.polylines(legs, [np.int32([(260, y), (260 + m * ex * 0.55, (y + ey) / 2 - 20), (260 + m * ex, ey)])], False, 1, 17, cv2.LINE_AA)
        cv2.polylines(legs, [np.int32([(260 + m * 20, 120), (260 + m * 62, 62), (260 + m * 104, 58)])], False, 1, 13, cv2.LINE_AA); cv2.circle(legs, (260 + m * 104, 58), 11, 1, -1)
    im = np.zeros((520, 520, 4), np.float32); P = [felt(legs, (34, 38, 92), 9, 4)]
    for i, (c, r) in enumerate(parts): e = np.zeros_like(a); cv2.ellipse(e, c, r, 0, 0, 360, 1, -1, cv2.LINE_AA); P.append(felt(e, (44, 52, 168), 44, 11 + i))
    for m in (-1, 1): e = np.zeros_like(a); cv2.circle(e, (260 + m * 27, 140), 10, 1, -1, cv2.LINE_AA); P.append(felt(e, (24, 22, 26), 9, 3, amp=3))
    for p in P: q = p.astype(np.float32); q[..., :3] *= q[..., 3:] / 255; im = q + im * (1 - q[..., 3:] / 255)
    al = im[..., 3:]; im[..., :3] = np.where(al > 1, im[..., :3] * 255 / np.maximum(al, 1), 0); bug = im.clip(0, 255).astype(np.uint8)
    for name in ('along', 'across'):
        s = Stage(); m = canvas(); cv2.rectangle(m, (96, 565), (1184, 715), 1, -1); cv2.ellipse(m, (96, 640), (24, 75), 0, 0, 360, 1, -1); cv2.ellipse(m, (1184, 640), (24, 75), 0, 0, 360, 1, -1); s.soft(m); w = felt(m, (62, 104, 158), 62, 21, amp=20); g = np.sin(np.arange(1280) / 9.0 + np.sin(np.arange(1280) / 41.0) * 2)[:, None] * 9; w[..., :3] = np.clip(w[..., :3] + g[..., None], 0, 255); s.full(w)
        for x in (330, 930): k = canvas(); cv2.ellipse(k, (x, 616), (34, 17), 0, 0, 360, 1, -1, cv2.LINE_AA); s.full(felt(k, (44, 76, 120), 14, 8))
        for x in (1184,): e = canvas(); cv2.ellipse(e, (x, 640), (24, 72), 0, 0, 360, 1, -1, cv2.LINE_AA); s.full(felt(e, (120, 168, 214), 20, 6))
        if name == 'along': s.beads([(60, 176), (580, 176)]); s.put(fit(bug, h=430, rot=-90), 290, 320 + 94)
        else: s.beads([(476, 590), (476, 60)]); s.put(fit(bug, h=430), 290, 320 + 107)
        s.save(f'{OUT}/ant-walks-{name}-stick.webp')

def bird():
    b = trim(src('bird')); H, W = b.shape[:2]; hsv = cv2.cvtColor(b[..., :3], cv2.COLOR_BGR2HSV); y = np.arange(H)[:, None]; hue = hsv[..., 0]
    branch = (y > H * 0.70) & ((hue < 45) | (hue > 160)) & ~((hue > 8) & (hue < 28) & (hsv[..., 1] > 190) & (hsv[..., 2] > 185)) & (hsv[..., 1] > 60) | (y > H * 0.885); b[branch] = 0; b = split(b)[0][1]
    tree = split(src('dog-runs-to-tree'))[0][1]
    for name in ('above', 'below'):
        s = Stage(); s.put(fit(tree, h=860), 360, 626, 0.22); wing = lambda q: q
        if name == 'above': s.put(fit(b, h=300), 360, 168)
        else: s.put(fit(b, h=300), 246, 628, 0.3)
        s.save(f'{OUT}/bird-{name}-tree.webp')

def bus():
    raw = trim(src('bus')); p = refelt(cv2.resize(raw, None, fx=1.0, fy=1.0), 34, 5); H, W = p.shape[:2]; c = trim(src('cat')); head = c[:int(c.shape[0] * 0.56)]
    glass = cv2.inRange(cv2.bilateralFilter(raw[..., :3], 9, 40, 9), (225, 165, 90), (255, 215, 150)); n, cc, st, _ = cv2.connectedComponentsWithStats(cv2.morphologyEx(glass, cv2.MORPH_OPEN, np.ones((9, 9), np.uint8))); win = sorted([j for j in range(1, n) if st[j, 4] > 4000], key=lambda j: st[j, 0]); assert len(win) == 4, len(win)
    k = 1200 / W; X0, Y0 = 40, 1100 - H * k
    for name, j in (('front', win[0]), ('back', win[-1])):
        s = Stage(); s.put(fit(p, w=1200), 320, 550, 0.3); m = cv2.warpAffine((cc == j).astype(np.float32), np.float32([[k, 0, X0], [0, k, Y0]]), (1280, 1280)); x, y, w, h, _ = st[j]
        cx = X0 + (x + w * (0.56 if name == 'front' else 0.5)) * k; s.put(fit(head, w=236), cx / 2, (Y0 + (y + h) * k) / 2 + 2, over=cv2.GaussianBlur(m, (0, 0), 1.2)); s.save(f'{OUT}/cat-{name}-bus.webp')

def lamp():
    """기둥에서 팔이 뻗은 등 하나. 고양이만 자리를 옮긴다"""
    L = trim(src('lamp')); H = L.shape[0]; shade = trim(L[:int(H * 0.485)]); base = trim(L[int(H * 0.83):]); c = src('cat')
    for name in ('near', 'under'):
        s = Stage(); s.put(fit(base, w=230), 176, 606, 0.3); m = canvas(); pts = [(352, 1180), (352, 330)] + [(352 + 262 - 262 * np.cos(t), 330 - 210 * np.sin(t)) for t in np.linspace(0, np.pi, 40)] ; cv2.polylines(m, [np.int32(pts)], False, 1, 30, cv2.LINE_AA); s.soft(m); s.full(felt(m, (52, 104, 176), 15, 12, amp=16)); s.put(fit(base, w=230), 176, 606)
        glow = np.zeros((1280, 1280), np.float32); cv2.fillPoly(glow, [np.int32([(760, 560), (992, 560), (1130, 1196), (622, 1196)])], 1); glow = cv2.GaussianBlur(glow, (0, 0), 26) * np.linspace(1.3, 0.35, 1280)[:, None].clip(0, 1) * 96; s.lay(np.dstack([glow * 0.62, glow * 0.9, glow, glow]))
        s.put(fit(shade, w=330), 438, 290); s.put(fit(c, h=430), 438 if name == 'under' else 68 + 20, 604, 0.3) if name == 'under' else s.put(fit(c, h=430), 96, 604, 0.3)
        s.save(f'{OUT}/cat-sits-{name}-lamp.webp')

def dog():
    d = split(src('dog-runs-to-tree')); pup = next(q for st, q in d if st[0] < 200 and st[4] > 5000); otter = src('tummy')
    for name in ('away', 'back'):
        s = Stage(); s.put(fit(otter, h=560), 156, 560, 0.3); s.put(fit(pup, w=460, flip=name == 'back'), 470, 556, 0.26); s.beads([(330, 270), (600, 270)] if name == 'away' else [(600, 270), (330, 270)]); s.save(f'{OUT}/dog-runs-{name}.webp')

def water(top, bottom, step=74):
    """겹친 종이 물결. 위는 밝고 아래는 짙다"""
    s = np.zeros((1280, 1280, 3), np.float32); s[:] = (214, 196, 78); rows = list(range(top, bottom, step)); x = np.arange(1280)
    for i, y in enumerate(rows):
        t = i / max(1, len(rows) - 1); m = canvas(); e = y + 15 * np.sin((x + i * 97) / 47.0); m[np.arange(1280)[:, None] > e[None]] = 1; m[y + 190:] = 0; c = np.array([214, 196, 78]) * (1 - t) + np.array([166, 122, 22]) * t
        q = cv2.GaussianBlur(np.roll(m, -7, 0), (0, 0), 6)[..., None] * 0.30; s = s * (1 - q); p = felt(m, c, 12, 40 + i, amp=9); al = p[..., 3:] / 255.0; s = s * (1 - al) + p[..., :3] * al
    z = min(1279, rows[-1] + 140); s[z:] = s[z]; return s
def duck():
    im = src('duck'); d = cutout(im, (420, 10, 860, 890)); hsv = cv2.cvtColor(d[..., :3], cv2.COLOR_BGR2HSV); d[(hsv[..., 0] > 60) & (hsv[..., 0] < 125)] = 0; d = split(d)[0][1]
    for name in ('across', 'along'):
        s = Stage(); e = canvas(); cv2.ellipse(e, (640, 660), (600, 420), 0, 0, 360, 1, -1, cv2.LINE_AA); s.soft(e); s.full(felt(e, (70, 150, 104), 46, 31, amp=22)); e = canvas(); cv2.ellipse(e, (640, 660), (528, 352), 0, 0, 360, 1, -1, cv2.LINE_AA); w = water(290, 1040); p = np.dstack([w, (e * 255).astype(np.uint8)]); inner = cv2.GaussianBlur(e, (0, 0), 16); p[..., :3] = np.clip(p[..., :3] * (0.62 + 0.38 * np.clip((inner - 0.5) * 2.4, 0, 1))[..., None], 0, 255); s.full(p)
        if name == 'across': s.beads([(78, 330), (566, 330)]); s.put(fit(d, h=300, flip=True), 300, 372)
        else: s.beads([(320 + 238 * np.cos(t), 330 + 150 * np.sin(t)) for t in np.linspace(np.pi * 0.98, np.pi * 0.06, 60)]); s.put(fit(d, h=300, flip=True), 300, 500)
        s.save(f'{OUT}/duck-swims-{name}-pond.webp')

def fish():
    b = cutout(src('boat'), (290, 30, 960, 880)); hsv = cv2.cvtColor(b[..., :3], cv2.COLOR_BGR2HSV); b[(hsv[..., 0] > 78) & (hsv[..., 0] < 110) & (hsv[..., 1] > 90)] = 0; b = split(b)[0][1]; f = cutout(src('fish'), (40, 60, 1330, 790)); hf = cv2.cvtColor(f[..., :3], cv2.COLOR_BGR2HSV); f[(hf[..., 0] > 78) & (hf[..., 0] < 112) & (hf[..., 1] > 90)] = 0; f = split(f)[0][1]
    for name in ('below', 'above'):
        s = Stage(); s.put(fit(b, h=460), 330, 392); m = canvas(); top = [(x, 744 + 12 * np.sin(x / 52)) for x in range(40, 1241, 8)]; cv2.fillPoly(m, [np.int32(top + [(1240, 1190), (1190, 1240), (90, 1240), (40, 1190)])], 1, cv2.LINE_AA); w = felt(m, water(800, 1240), 24, 14, amp=6); s.full(w); line = canvas(); cv2.polylines(line, [np.int32(top)], False, 1, 16, cv2.LINE_AA); s.full(felt(line, (250, 244, 226), 8, 4, amp=8))
        s.put(fit(f, w=360), 330, 560 if name == 'below' else 128); s.save(f'{OUT}/fish-{name}-boat.webp')

for f in (ant, bird, bus, lamp, dog, duck, fish): f(); print(f.__name__, 'ok')
