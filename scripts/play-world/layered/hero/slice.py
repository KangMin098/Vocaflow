# 한 장으로 그린 앞모습을 층으로 나눈다(시험용 — 진짜 층 그림이 오기 전까지).
#   python slice.py <spec.json> <앞모습.png> <얼굴 조각 폴더> <나올 층 폴더>
# spec: {"order":[뒤→앞], "poly":{층:[[x,y]…]}, "pins":{…}, "strands":{…}, "face":{…}}  좌표는 앞모습 그림의 화소
# 다각형은 어림이다. 이웃한 층의 경계는 물길 셈(watershed)으로 잉크 선에 맞추고, 선은 두 층이 나눠 갖는다. 앞 층에 가린 곳은 둘레 색으로 메운다.
import cv2, json, os, sys
import numpy as np
from PIL import Image
spec, src, bits, out = json.load(open(sys.argv[1])), sys.argv[2], sys.argv[3], sys.argv[4]; os.makedirs(out, exist_ok=True)
for f in os.listdir(out): os.remove(os.path.join(out, f))
im = np.asarray(Image.open(src).convert('RGBA')); H, W = im.shape[:2]; rgb, al = im[..., :3].copy(), im[..., 3]; order = spec['order']; P = spec['poly']; u = H / 800
def fill(p):
    m = np.zeros((H, W), np.uint8); cv2.fillPoly(m, [np.round(np.array(p) ).astype(np.int32)], 1); return m
masks = {n: fill(P[n]) & (al > 8) for n in order}
top = np.zeros((H, W), np.int32)
for i, n in enumerate(order): top[masks[n] > 0] = i + 1
mark = np.zeros((H, W), np.int32); r = max(2, round(4.5 * u)); ker = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1))
for i, n in enumerate(order): mark[cv2.erode((top == i + 1).astype(np.uint8), ker) > 0] = i + 2
mark[al < 9] = 1; flat = np.where(al[..., None] > 8, rgb, 255).astype(np.uint8); ws = cv2.watershed(cv2.cvtColor(cv2.bilateralFilter(flat, 5, 30, 5), cv2.COLOR_RGB2BGR), mark.copy())
own = {n: (ws == i + 2).astype(np.uint8) for i, n in enumerate(order)}; dark = rgb.max(2) < 105; k3 = np.ones((3, 3), np.uint8); alpha = {}
for n in order:
    m = own[n]; room = cv2.dilate(fill(P[n]), ker)                                          # 제 다각형 가까이까지만
    for _ in range(max(2, round(5 * u))): m = m | (cv2.dilate(m, k3) & dark & (al > 8) & (room > 0))      # 잉크 선까지 번진다
    if n[:3] in ('arm', 'leg'): m = m | (cv2.dilate(m, ker, iterations=2) & own[{'arm': 'hand', 'leg': 'foot'}[n[:3]] + n[3:]])   # 손목 · 발목은 겹쳐 둔다
    k_, lab, st, _ = cv2.connectedComponentsWithStats(cv2.morphologyEx(m, cv2.MORPH_OPEN, k3), connectivity=4); m = (lab == 1 + st[1:, 4].argmax()).astype(np.uint8)   # 가는 선 꼬리를 뗀다
    alpha[n] = m
def save(name, col, a): Image.fromarray(np.dstack([col, np.clip(a, 0, 255).astype(np.uint8)]), 'RGBA').save(os.path.join(out, name + '.png'))
soft = lambda m: cv2.GaussianBlur(m.astype(np.float32), (0, 0), 0.7)
for i, n in enumerate(order):
    if n in ('eyes', 'mouth'): continue
    want = alpha[n] | (fill(spec['under'][n]) if n in spec.get('under', {}) else 0); hidden = want & (1 - alpha[n]); col = rgb.copy()
    if hidden.any():
        good = cv2.erode(own[n], k3, iterations=max(1, round(2 * u))) if spec.get('deep', {}).get(n) else own[n]; miss = ((want > 0) & (good == 0) & (hidden > 0)).astype(np.uint8); near = cv2.dilate(miss, k3, iterations=3)
        base = rgb.copy(); d, idx = cv2.distanceTransformWithLabels((good == 0).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); light = (good > 0) & ~dark
        d, idx = cv2.distanceTransformWithLabels((~light).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); at = np.zeros((idx.max() + 1, 2), int); ys, xs = np.where(light); at[idx[ys, xs]] = np.c_[ys, xs]; q = at[idx]; base[miss > 0] = rgb[q[..., 0], q[..., 1]][miss > 0]
        if n in spec.get('hide', {}): base[miss > 0] = spec['hide'][n]
        blur = cv2.GaussianBlur(base, (0, 0), 6 * u); base[miss > 0] = blur[miss > 0]; col = base
    a = soft(want) * 255; a = np.minimum(a, np.where(hidden > 0, 255, al)); 
    if n == 'head':                                                                        # 눈과 입을 걷고 살빛으로
        for p in spec['face']['wipe']: m = cv2.GaussianBlur(fill(p).astype(np.float32), (0, 0), 1.5 * u)[..., None]; col = (col * (1 - m) + np.array(spec['skin'], np.float32) * m).astype(np.uint8)
    if n[:3] in ('arm', 'leg', 'han', 'bag', 'coa') and n != 'coat-in':                                       # 잘린 자리에는 잉크 선을 그어 준다
        w = max(2, round(2.6 * u)); ring = (want > 0) & (cv2.erode(want, k3, iterations=w) == 0); yy, xx = np.mgrid[0:H, 0:W]
        for q, rad in ((f'wrist-{n[-1]}', 30), (f'shoulder-{n[-1]}', 24), (f'ankle-{n[-1]}', 40), (f'{n}-root', 34)):
            if q in spec['pins'] and not (n[:3] == 'coa' and q[:2] == 'wr'): ring &= np.hypot(xx - spec['pins'][q][0], yy - spec['pins'][q][1]) > rad * u
        t = cv2.GaussianBlur(ring.astype(np.float32), (0, 0), .6)[..., None]; col = (col * (1 - t) + np.array([38, 22, 26], np.float32) * t).astype(np.uint8)
    for g in spec.get('fade', {}).get(n, []): a = a * np.clip((g[1] - np.arange(H)) / (g[1] - g[0]), 0, 1)[:, None]
    save(n, col, a)
F = spec['face']; e = np.zeros((H, W), np.float32)
for p in F['eyes']: e = np.maximum(e, cv2.GaussianBlur(fill(p).astype(np.float32), (0, 0), 1.6 * u))
save('eyes-open', rgb, e * 255)
# 감은 눈 · 입: 살빛과 다른 만큼만 떠낸다
def ink(path, box, to, scale, rot=0.0):
    b = np.asarray(Image.open(path).convert('RGBA').crop(box)).astype(np.float32); c = b[..., :3]; sk = np.median(c[(b[..., 3] > 250) & (c.min(2) > 120)], axis=0); d = np.abs(c - sk).max(2); a = np.clip((d - 34) / 60, 0, 1) * (b[..., 3] / 255); a = a * 255
    t = Image.fromarray(np.dstack([c, a]).astype(np.uint8), 'RGBA'); t = t.resize((max(1, round(t.width * scale)), max(1, round(t.height * scale))), Image.LANCZOS).rotate(rot, expand=True, resample=Image.BICUBIC); page = Image.new('RGBA', (W, H)); page.alpha_composite(t, (round(to[0] - t.width / 2), round(to[1] - t.height / 2))); return page
for name, parts in F['ink'].items():
    page = Image.new('RGBA', (W, H))
    for f, box, to, sc in parts: page.alpha_composite(ink(os.path.join(bits, f), box, to, sc))
    page.save(os.path.join(out, name + '.png'))
# 활짝 편 손: 흔드는 그림에서 떠서 팔뚝 방향에 맞춰 놓는다
for name, (f, poly, wrist, tip, to, ang, sc) in F.get('hands', {}).items():
    g = np.asarray(Image.open(os.path.join(bits, f)).convert('RGBA')).copy(); m = np.zeros(g.shape[:2], np.uint8); cv2.fillPoly(m, [np.array(poly, np.int32)], 1); k_, lab, st, _ = cv2.connectedComponentsWithStats((m & (g[..., 3] > 60)).astype(np.uint8)); m = (lab == 1 + st[1:, 4].argmax()).astype(np.uint8); g[..., 3] = (g[..., 3] * soft(m)).astype(np.uint8)
    a0 = np.arctan2(tip[1] - wrist[1], tip[0] - wrist[0]); t = np.radians(ang) - a0; flip = -1 if name.endswith('-l') else 1; c, s = np.cos(t) * sc, np.sin(t) * sc
    if flip < 0: a0 = np.arctan2(tip[1] - wrist[1], -(tip[0] - wrist[0])); t = np.radians(ang) - a0; c, s = np.cos(t) * sc, np.sin(t) * sc
    M = np.array([[c * flip, -s, 0], [s * flip, c, 0]], np.float32); M[:, 2] = np.array(to) - M[:, :2] @ np.array(wrist); pm = g.astype(np.float32); pm[..., :3] *= pm[..., 3:] / 255; w = cv2.warpAffine(pm, M, (W, H), flags=cv2.INTER_AREA); w[..., :3] = np.where(w[..., 3:] > 0, w[..., :3] / np.maximum(w[..., 3:], 1) * 255, 0); Image.fromarray(np.clip(w, 0, 255).astype(np.uint8), 'RGBA').save(os.path.join(out, name + '.png'))
json.dump({'pins': spec['pins'], 'strands': spec['strands'], **{k: spec[k] for k in ('cloth', 'depth', 'swing') if k in spec}}, open(os.path.join(out, 'pins.json'), 'w'))
