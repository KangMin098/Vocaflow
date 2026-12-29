# 문장 기차의 칸 여섯과 바퀴 — 새로 그리지 않는다. 무대 부품(stage-atlas 의 car)에 기관차(rail/engine.webp)와 같은 두께와 결을 입히고 색만 바꾼다.
# 돌리기: python3 make_cars.py <stage-atlas.webp> <stage-atlas.json> <engine.webp> <내보낼 폴더>   → cars.webp(3×2 칸, 한 칸 420×330)
import cv2, json, numpy as np, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'scripts', 'play-world', 'contrast'))
from felt import *
at, F, en = load(sys.argv[1]), json.load(open(sys.argv[2]))['frames'], load(sys.argv[3]); f = F['car']; car = trim(at[f['y']:f['y'] + f['h'], f['x']:f['x'] + f['w']]); W, H = 400, int(400 * car.shape[0] / car.shape[1]); car = cv2.resize(car, (W, H), interpolation=cv2.INTER_CUBIC)
wheel = trim(en[:512, 512:1024]); out = np.zeros((660, 1260, 4), np.uint8); a = car[..., 3] > 127; lum = car[..., :3].max(2); base = a & (lum < 140)  # 아래 받침(남색)
def slab(x0, y0, x1, y1, r):
    m = np.zeros((H, W), np.float32); cv2.rectangle(m, (x0 + r, y0), (x1 - r, y1), 1, -1); cv2.rectangle(m, (x0, y0 + r), (x1, y1 - r), 1, -1)
    for c in ((x0 + r, y0 + r), (x1 - r, y0 + r), (x0 + r, y1 - r), (x1 - r, y1 - r)): cv2.circle(m, c, r, 1, -1, cv2.LINE_AA)
    return m
ys, xs = np.where(base); by = ys.min()
for i, c in enumerate([(74, 82, 214), (58, 168, 240), (120, 150, 40), (196, 130, 62), (168, 98, 150), (76, 128, 236)]):
    s = np.zeros((330, 420, 4), np.float32)
    def lay(p, x, y):
        q = p.astype(np.float32); q[..., :3] *= q[..., 3:] / 255; h, w = q.shape[:2]; r = s[y:y + h, x:x + w]; r[:] = q + r * (1 - q[..., 3:] / 255)
    dark = tuple(v * 0.62 for v in c)
    lay(felt(base.astype(np.float32), (88, 62, 34), 10, 3, amp=9), 10, 14); lay(felt(slab(24, 14, W - 25, by + 4, 16), c, 18, 11 + i, amp=13), 10, 14); lay(felt(slab(8, 0, W - 9, 34, 15), dark, 15, 31 + i, amp=12), 10, 14); lay(felt(slab(46, 52, W - 47, by - 16, 14), (206, 236, 250), 9, 51 + i, amp=7), 10, 14)
    for x in (58, W - 59):
        m = np.zeros((H, W), np.float32); cv2.circle(m, (x - (22 if x < 200 else -22), 44), 8, 1, -1, cv2.LINE_AA); lay(felt(m, (70, 190, 240), 8, 5, amp=6), 10, 14)
    for x in (62, 254): lay(cv2.resize(wheel, (104, 104), interpolation=cv2.INTER_AREA), x, 222)
    al = s[..., 3:]; s[..., :3] = np.where(al > .5, s[..., :3] * 255 / np.maximum(al, .5), 0); out[i // 3 * 330:i // 3 * 330 + 330, i % 3 * 420:i % 3 * 420 + 420] = s.clip(0, 255).astype(np.uint8)
cv2.imwrite(os.path.join(sys.argv[4], 'cars.webp'), out, [cv2.IMWRITE_WEBP_QUALITY, 88]); print(out.shape)
