# 섬 6 상징물 「종이 성」의 조각 서른 — 문 · 다리 · 안뜰 · 탑 · 잔치. 새로 그리는 것은 없다: 이미 있는 성 부품(papercut/castle/castle-atlas)을 자리에 놓고 색만 곱한다.
# 돌리기: python3 make_castle.py <castle-atlas.webp> <castle-atlas.json> → ../cutout/castle/ 에 u1-1.png … u5-6.png(2048² 투명 · 같은 자리에 겹친다) · rig.json · _assembled.png · _progress.png (섬 1~5 와 같은 꼴)
import cv2, json, numpy as np, os, sys
A = cv2.imread(sys.argv[1], -1); F = json.load(open(sys.argv[2]))['frames']; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'cutout', 'castle'); os.makedirs(OUT, exist_ok=True)
G, X = 1840, 1010  # 땅 · 성문 가운데
def bit(name, x, y, sx=1.0, sy=None, ax=.5, ay=1.0, tint=None, rot=0):
    f = F[name]; im = A[f['y']:f['y'] + f['h'], f['x']:f['x'] + f['w']].astype(np.float32); a = im[..., 3] > 6; ys, xs = np.where(a); im = im[ys.min():ys.max() + 1, xs.min():xs.max() + 1]; im[..., :3] *= im[..., 3:] / 255
    if tint is not None: im[..., :3] *= np.array(tint[::-1], np.float32) / 255
    h, w = im.shape[:2]; sy = sy or sx; W, H = w * sx, h * sy; t = np.radians(rot); c, s = np.cos(t), np.sin(t); M = np.float32([[c * sx, -s * sy, x - (c * sx * w * ax - s * sy * h * ay)], [s * sx, c * sy, y - (s * sx * w * ax + c * sy * h * ay)]])
    return cv2.warpAffine(im, M, (2048, 2048), flags=cv2.INTER_AREA if sx < 1 else cv2.INTER_CUBIC)
def pile(*bits):
    o = np.zeros((2048, 2048, 4), np.float32)
    for b in bits: b = np.clip(b, 0, 255); o = b + o * (1 - b[..., 3:] / 255)
    return o
K = 1.5; WT = G - 462 * K; TX = 205 * K  # 성벽 배율 · 윗면 · 탑 자리
GREEN, GOLD, RED, BLUE = (150, 214, 120), (250, 205, 82), (240, 92, 84), (92, 150, 236)
deck = G - 96; px = lambda n: 118 + n * 118
tower = lambda s, i: bit('tower', X + s * TX, WT + 62 - 268 * i, 1.28)
yb = lambda x: WT - 262 + 78 * (1 - (x / 205.0) ** 2)  # 줄이 늘어진 높이
def bunt():
    k = [-205, -123, -41, 41, 123, 205]; cord = [bit('pole', X + a, yb(a), .42, np.hypot(b - a, yb(b) - yb(a)) / 126, ay=1.0, rot=90 + np.degrees(np.arctan2(yb(b) - yb(a), b - a))) for a, b in zip(k, k[1:])]
    flags = [bit('flag', X + x, yb(x) - 2, .72, rot=90, ax=0, ay=.5, tint=c) for x, c in zip((-164, -82, 0, 82, 164), ((255, 120, 110), (150, 225, 160), (255, 224, 120), (255, 170, 90), (255, 120, 110)))]; return pile(*flags, *cord)
P = [
  ('성벽', lambda: bit('wall', X, G, K)), ('왼 문', lambda: bit('gateL', X - 112 * K, G - 6, K, ax=0)), ('오른 문', lambda: bit('gateR', X + 112 * K, G - 6, K, ax=1)), ('왼 등', lambda: bit('lanternOn', X - 172 * K, G, 1.25)), ('오른 등', lambda: bit('lanternOn', X + 172 * K, G, 1.25)), ('디딤돌', lambda: bit('block', 640, G, .62, .92, tint=(255, 236, 206))),
  ('다리 기둥 하나', lambda: bit('pier', px(.5), G, 1.0, .3)), ('다리 기둥 둘', lambda: bit('pier', px(3.1), G, 1.0, .3)), *[(f'널빤지 {n + 1}', (lambda n: lambda: bit('plank', px(n) - 30, deck - 60, .98, 1.1, ax=0, ay=0))(n)) for n in range(4)],
  ('왼 창', lambda: bit('windowOff', X - 192 * K, G - 218 * K, 1.35)), ('오른 창', lambda: bit('windowOff', X + 192 * K, G - 218 * K, 1.35)), ('울타리 하나', lambda: bit('block', 1530, G, .74, .8, tint=GREEN)), ('울타리 둘', lambda: bit('block', 1810, G, .74, .8, tint=GREEN)), ('정자', lambda: bit('ledge', 1690, G - 78, 1.14)), ('안뜰 등', lambda: bit('lanternOn', 1930, G, 1.25)),
  ('왼 탑 아래', lambda: tower(-1, 0)), ('오른 탑 아래', lambda: tower(1, 0)), ('왼 탑 위', lambda: tower(-1, 1)), ('오른 탑 위', lambda: tower(1, 1)), ('왼 지붕', lambda: bit('roof', X - TX, WT - 462, 1.36)), ('오른 지붕', lambda: bit('roof', X + TX, WT - 462, 1.36)),
  *[(n, (lambda s: lambda: pile(bit('pole', X + s * TX, WT - 730, 1.2), bit('flag', X + s * TX + 4, WT - 850, 1.0, ax=0, ay=.5, tint=(255, 150, 130) if s < 0 else None)))(s)) for n, s in (('왼 깃발', -1), ('오른 깃발', 1))],
  *[(n, (lambda x, y, k, c: lambda: pile(bit('boxBody', x, y, k, tint=c), bit('boxLid', x, y - 132 * k, k, tint=c)))(x, y, k, c)) for n, x, y, k, c in (('금빛 상자', 1610, G - 186, .74, GOLD), ('빨간 상자', 1772, G - 186, .66, RED), ('파란 상자', 1690, G, .86, BLUE))],
  ('깃발 줄', bunt)]
assert len(P) == 30
order, pieces, acc, shots = [], {}, np.zeros((2048, 2048, 4), np.float32), []
def png(o): a = o[..., 3:]; q = o.copy(); q[..., :3] = np.where(a > .5, q[..., :3] * 255 / np.maximum(a, .5), 0); return np.clip(q, 0, 255).round().astype(np.uint8)
for i, (name, f) in enumerate(P):
    o = np.clip(f(), 0, 255); fn = f'u{i // 6 + 1}-{i % 6 + 1}.png'; q = png(o); ys, xs = np.where(q[..., 3] > 6); assert xs.min() > 0 and xs.max() < 2047, name; cv2.imwrite(f'{OUT}/{fn}', q); order.append(fn); pieces[fn] = dict(level=i // 6 + 1, unit=i % 6 + 1, box=[int(xs.min()), int(ys.min()), int(xs.max() - xs.min() + 1), int(ys.max() - ys.min() + 1)]); acc = o + acc * (1 - o[..., 3:] / 255)
    if i % 6 == 5: shots.append(cv2.resize(png(acc), (400, 400), interpolation=cv2.INTER_AREA))
cv2.imwrite(f'{OUT}/_assembled.png', png(acc)); cv2.imwrite(f'{OUT}/_progress.png', np.hstack(shots))
json.dump(dict(symbol='castle', design='섬 6 「종이 성」: 레벨 1 문(성벽 · 문 두 짝 · 등 둘 · 디딤돌) · 레벨 2 다리(기둥 둘 · 널빤지 넷) · 레벨 3 안뜰(창 둘 · 울타리 둘 · 정자 · 등) · 레벨 4 탑(아래 둘 · 위 둘 · 지붕 둘) · 레벨 5 잔치(깃발 둘 · 선물 상자 셋 · 깃발 줄)', canvas=[2048, 2048], how='마친 유닛 수 n → order 의 앞 n 장을 같은 자리(0,0)에 겹친다', order=order, pieces=pieces), open(f'{OUT}/rig.json', 'w'), ensure_ascii=False, indent=1)
print('조각', len(order))
