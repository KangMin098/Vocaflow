# make_tricks.py <public/kids> <motion 폴더> — 재주에 쓰는 물건 다섯을 이미 통과한 그림에서 모은다: 공(football) · 상자(box) · 칫솔(이 코드로 만든 펠트) · 펼친 책(prop-openbook) · 문(door)
# 물(water)은 이 코드로 만든 펠트 물결이다
import json, sys, numpy as np
from PIL import Image
PUB, MOT = sys.argv[1:3]
def trim(im, t=24): a = np.array(im)[..., 3]; ys, xs = np.where(a > t); return im.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
R = f'{PUB}/media/phonics-island/reviewed-r58'; o = lambda p: Image.open(p).convert('RGBA'); import cv2
def toothbrush(w=240, h=84):
    S = 4; W, H = w * S, h * S; rng = np.random.default_rng(3); fib = cv2.GaussianBlur(rng.standard_normal((H, W)).astype(np.float32), (0, 0), 5, sigmaY=1.6) * 46; out = np.zeros((H, W, 4), np.float32)
    def lay(m, c):
        d = cv2.distanceTransform((m > 127).astype(np.uint8), cv2.DIST_L2, 5); a = cv2.GaussianBlur(m, (0, 0), 1.4).astype(np.float32) / 255; up = cv2.Sobel(cv2.GaussianBlur(np.minimum(d, 26), (0, 0), 5), cv2.CV_32F, 0, 1); col = np.stack([np.full((H, W), v, np.float32) + fib + np.clip(up * 5, -46, 34) for v in c], -1)
        out[..., :3] = out[..., :3] * (1 - a)[..., None] + col * a[..., None]; out[..., 3] = np.maximum(out[..., 3], a * 255)
    for i in range(7): m = np.zeros((H, W), np.uint8); x = (12 + i * 9) * S; cv2.line(m, (x, 14 * S), (x + (i - 3) * 2, 46 * S), 255, 9 * S); lay(m, (250, 246, 236) if i % 2 else (170, 222, 232))
    m = np.zeros((H, W), np.uint8); cv2.line(m, (12 * S, 54 * S), (100 * S, 54 * S), 255, 17 * S); cv2.line(m, (96 * S, 54 * S), (226 * S, 62 * S), 255, 21 * S); lay(m, (240, 132, 60)); m = np.zeros((H, W), np.uint8); cv2.line(m, (150 * S, 57 * S), (212 * S, 61 * S), 255, 7 * S); lay(m, (252, 196, 92))
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).resize((w, h), Image.LANCZOS)
items = {'ball': (trim(o(f'{R}/football.webp')), 210), 'box': (trim(o(f'{PUB}/papercut/words/box.webp')), 300), 'brush': (toothbrush(), 240), 'book': (trim(o(f'{PUB}/papercut/prop-openbook.webp')), 330), 'door': (trim(o(f'{PUB}/papercut/words/door.webp')), 420)}
def water(w=560, h=190):
    S = 2; W, H = w * S, h * S; X, Y = np.meshgrid(np.arange(W), np.arange(H)); rng = np.random.default_rng(5); out = np.zeros((H, W, 4), np.float32)
    fib = sum(cv2.GaussianBlur(rng.standard_normal((H, W)).astype(np.float32), (0, 0), sx, sigmaY=sy) * g for sx, sy, g in ((5, 1.1, 34), (1.1, 5, 34), (14, 14, 60)))
    for i, (c, top, ph) in enumerate((((92, 170, 205), 26, 0.0), ((66, 146, 190), 74, 1.7), ((44, 118, 168), 124, 3.1))):
        edge = (top + 11 * np.cos(X / W * np.pi * 14 + ph) + 5 * np.cos(X / W * np.pi * 6 + ph)) * S; side = 34 * S; lx = np.minimum(X, W - 1 - X); d = np.minimum(Y - edge, np.minimum(H - 4 - Y, lx - 4) + 0.0); cor = np.hypot(np.maximum(side - lx, 0), np.maximum(side - (H - 4 - Y), 0)); d = np.minimum(d, side - cor)
        a = np.clip(d / 2 + 0.5, 0, 1); sh = np.clip(1 - np.abs(d + 10) / 16, 0, 1) * (d < 0) * 0.32 * (out[..., 3] / 255); out[..., :3] *= (1 - sh)[..., None]
        lit = 26 * np.exp(-np.clip(d, 0, None) / 7) - 14 * np.exp(-((d - 16) / 7) ** 2); st = ((np.abs(d - 15) < 2.6) & ((X // 13) % 2 == 0) & (Y < H * .8)) * 34.0
        col = np.stack([np.full((H, W), v, np.float32) + fib + lit + st for v in c], -1); out[..., :3] = out[..., :3] * (1 - a)[..., None] + col * a[..., None]; out[..., 3] = np.maximum(out[..., 3], a * 255)
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).resize((w, h), Image.LANCZOS)
items['water'] = (water(), 560)
x = 0; at = {}; H = max(v.height * w // v.width for v, w in items.values()) + 2; sheet = Image.new('RGBA', (sum(w for _, w in items.values()) + 12 * len(items), H + 8))
for k, (im, w) in items.items(): im = im.resize((w, im.height * w // im.width), Image.LANCZOS); sheet.paste(im, (x + 4, 4)); at[k] = {'x': x + 4, 'y': 4, 'w': im.width, 'h': im.height}; x += w + 12
sheet.save(f'{PUB}/papercut/grow/trick-atlas.webp', quality=90, method=6); json.dump({'frames': at}, open(f'{MOT}/grow/trick-atlas.json', 'w'), separators=(',', ':')); print(sheet.size, at)
