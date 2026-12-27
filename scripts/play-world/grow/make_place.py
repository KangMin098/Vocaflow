# make_place.py <public/kids> — 핍의 자리(낱말 그림이 놓이는 집)의 지붕 · 한 층 · 바닥과 물건 걸이. 지붕은 house-room.webp 의 지붕에서 떼고, 벽과 나무와 물건 걸이(peg-rail)는 이 코드로 만든 펠트와 골판지다.
import sys, numpy as np, cv2
from PIL import Image
PUB = sys.argv[1]; P = f'{PUB}/papercut'; rng = np.random.default_rng(11)
def fib(h, w, g=1.0): n = rng.standard_normal((h, w)).astype(np.float32); return (cv2.GaussianBlur(n, (0, 0), 4, sigmaY=.9) * 20 + cv2.GaussianBlur(n, (0, 0), .9, sigmaY=4) * 20 + cv2.GaussianBlur(rng.standard_normal((h, w)).astype(np.float32), (0, 0), 22) * 90) * g
def rr(h, w, x0, y0, x1, y1, r):
    Y, X = np.mgrid[0:h, 0:w].astype(np.float32); qx = np.abs(X - (x0 + x1) / 2) - (x1 - x0) / 2 + r; qy = np.abs(Y - (y0 + y1) / 2) - (y1 - y0) / 2 + r; return r - np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) - np.minimum(np.maximum(qx, qy), 0)
class Sheet:
    def __init__(s, w, h): s.w, s.h = w, h; s.o = np.zeros((h, w, 4), np.float32)
    def lay(s, d, c, thick=9, shadow=0.0, off=6, tex=None):
        a = np.clip(d + .5, 0, 1); g = cv2.GaussianBlur(np.minimum(np.clip(d, 0, None), thick), (0, 0), 2.2); gy = cv2.Sobel(g, cv2.CV_32F, 0, 1) / 8; gx = cv2.Sobel(g, cv2.CV_32F, 1, 0) / 8
        if shadow: m = cv2.GaussianBlur(np.roll(a, off, 0), (0, 0), 9) * shadow * (1 - a); s.o[..., :3] *= (1 - m * (s.o[..., 3] > 0))[..., None]
        tex = fib(s.h, s.w, .8) if tex is None else tex; col = np.stack([v + tex + 34 * gy + 14 * gx for v in c], -1)
        s.o[..., :3] = s.o[..., :3] * (1 - a)[..., None] + col * a[..., None]; s.o[..., 3] = np.maximum(s.o[..., 3], a * 255)
    def shade(s, m): s.o[..., :3] *= (1 - m)[..., None]
    def save(s, p, **k): Image.fromarray(np.clip(s.o, 0, 255).astype(np.uint8)).save(p, quality=90, method=6)
# 지붕
r = np.array(Image.open(f'{P}/house-room.webp').convert('RGBA')); rgb = r[..., :3].astype(int); blue = ((rgb[..., 2] > rgb[..., 0] + 18) & (r[..., 3] > 40)).astype(np.uint8); n, l, st, _ = cv2.connectedComponentsWithStats(blue); k = 1 + int(np.argmax(st[1:, 4])); m = cv2.morphologyEx((l == k).astype(np.uint8), cv2.MORPH_CLOSE, np.ones((9, 9))); cs, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE); m = cv2.drawContours(np.zeros_like(m), cs, -1, 1, -1)
al = cv2.GaussianBlur(cv2.erode(m, np.ones((3, 3))).astype(np.float32), (0, 0), .8); r[..., 3] = (np.minimum(al, r[..., 3] / 255) * 255).astype(np.uint8); ys, xs = np.where(r[..., 3] > 20); roof = Image.fromarray(r[ys.min():ys.max() + 1, xs.min():xs.max() + 1]); roof = roof.resize((1000, roof.height * 1000 // roof.width), Image.LANCZOS); roof.save(f'{P}/grow/place-roof.webp', quality=90, method=6); print('roof', roof.size)
# 한 층: 살구 펠트 벽(집과 같은 색) 안에 어두운 칸, 아래 골판지 선반
W, H = 880, 200; s = Sheet(W, H); Y, X = np.mgrid[0:H, 0:W].astype(np.float32); s.lay(rr(H, W, 0, -60, W, H + 60, 4), (240, 164, 132), 12)
niche = rr(H, W, 34, 8, W - 34, H + 40, 30); s.lay(niche, (255, 226, 190), 5); s.shade(np.clip(niche + .5, 0, 1) * (.30 * np.exp(-np.clip(Y - 8, 0, None) / 26) + .16 * np.exp(-np.clip(X - 34, 0, None) / 24) + .10 * np.exp(-np.clip(W - 34 - X, 0, None) / 24)))
top = rr(H, W, 16, H - 34, W - 16, H - 18, 7); wave = np.sin(X / 11) * 5; shelf = rr(H, W, 16, H - 30, W - 16, H - 2, 6); s.lay(shelf, (176, 122, 72), 6, .5, 8); ink = np.clip(1.6 - np.abs(Y - (H - 11) - wave), 0, 1) * (shelf > 3); s.shade(ink * .5); s.lay(top, (222, 172, 112), 6)
s.save(f'{P}/grow/place-floor.webp')
# 지붕 아래 벽
s = Sheet(880, 180); s.lay(rr(180, 880, 0, -60, 880, 240, 4), (240, 164, 132), 12); s.save(f'{P}/grow/place-gable.webp')
# 바닥 디딤
s = Sheet(960, 60); s.lay(rr(60, 960, 4, 4, 956, 52, 22), (222, 176, 120), 12); Y, X = np.mgrid[0:60, 0:960].astype(np.float32); s.shade(np.clip(1.8 - np.abs(Y - 36 - np.sin(X / 11) * 6), 0, 1) * (rr(60, 960, 4, 4, 956, 52, 22) > 5) * .45); s.save(f'{P}/grow/place-base.webp')
# 물건 걸이: 나무 막대와 못 넷
W, H = 560, 120; s = Sheet(W, H); grain = cv2.GaussianBlur(rng.standard_normal((H, W)).astype(np.float32), (0, 0), 26, sigmaY=1.2) * 80; s.lay(rr(H, W, 6, 14, W - 6, 62, 22), (190, 130, 76), 14, tex=grain)
for i in range(4): x = 86 + i * 129; s.lay(rr(H, W, x - 10, 34, x + 10, 84, 10), (232, 184, 122), 8, .5, 6, tex=grain * .6); s.lay(rr(H, W, x - 15, 70, x + 15, 98, 14), (246, 204, 146), 10, .4, 4, tex=grain * .5)
s.save(f'{P}/grow/peg-rail.webp')
