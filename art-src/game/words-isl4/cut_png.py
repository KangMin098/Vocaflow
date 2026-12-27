# art-src/game/words-isl4/cut_png.py
"""섬 4~6 낱말 그림 · 대조 장면: 내려받은 원본 PNG(투명 바탕 3x3 시트)를 칸마다 오려 앱 규격으로 만든다.
cut_felt.py(스크린샷 석 장 방식)의 후속 — 원본 알파를 그대로 쓴다.
사용: python -I cut_png.py <시트.png> <낱말,낱말,...(9칸 차례, 빈 칸은 -)> <out> [--contrast]
출력: <out>/pics/<낱말>.webp 480² (그림 452) · --contrast 면 <out>/contrast/<장면>.webp 640² (그림 608)
검사: 빈 칸 · 두 칸이 붙음 · 작은 그림 · 시트 크기. 글자·사람 얼굴·뜻은 다른 모델이 본다."""
import os, sys
import cv2
import numpy as np

src, words, out = sys.argv[1], sys.argv[2].split(','), sys.argv[3]
contrast = '--contrast' in sys.argv
im = cv2.imread(src, cv2.IMREAD_UNCHANGED)
bad = []
if im is None or im.ndim != 3 or im.shape[2] != 4:
    sys.exit('알파 채널 있는 PNG 가 아니다')
h, w = im.shape[:2]
if abs(h - w) > 4:
    bad.append(f'정사각 아님 {w}x{h}')
s = min(h, w); c = s / 3
alpha = im[:s, :s, 3]
solid = (alpha > int(os.environ.get("THR", 90))).astype(np.uint8)
n, lab, st, cen = cv2.connectedComponentsWithStats(solid, connectivity=8)
own = {j: int(min(2, cen[j][1] // c)) * 3 + int(min(2, cen[j][0] // c)) for j in range(1, n) if st[j][4] > 90}
for j in own:
    if st[j][2] > c * 1.12 or st[j][3] > c * 1.12:
        bad.append(f'두 칸이 붙었다 {own[j]}')
box, size, sub = (608, 640, 'contrast') if contrast else (452, 480, 'pics')
os.makedirs(f'{out}/{sub}', exist_ok=True)


def fit(p, bx, sz):
    k = min(bx / p.shape[0], bx / p.shape[1])
    q = p.astype(np.float32)
    q[..., :3] *= q[..., 3:] / 255
    q = cv2.resize(q, None, fx=k, fy=k, interpolation=cv2.INTER_AREA if k < 1 else cv2.INTER_CUBIC)
    a = np.clip(q[..., 3:], 0, 255)
    q[..., :3] = np.where(a > 0, q[..., :3] / np.maximum(a / 255, 1e-3), 0)
    o = np.zeros((sz, sz, 4), np.uint8)
    y, x = (sz - q.shape[0]) // 2, (sz - q.shape[1]) // 2
    o[y:y + q.shape[0], x:x + q.shape[1]] = np.clip(q, 0, 255)
    return o


done = 0
for i, wd in enumerate(words[:9]):
    if wd == '-':
        continue
    ids = [j for j in own if own[j] == i]
    if not ids or sum(st[j][4] for j in ids) < c * c * .08:
        bad.append(f'{wd}: 비었거나 작다'); continue
    keep = cv2.dilate(np.isin(lab, ids).astype(np.uint8), np.ones((9, 9), np.uint8))
    a = alpha * keep
    ys, xs = np.where(a > 8)
    y0, y1, x0, x1 = max(ys.min() - 2, 0), min(ys.max() + 3, s), max(xs.min() - 2, 0), min(xs.max() + 3, s)
    p = im[y0:y1, x0:x1].copy()
    p[..., 3] = a[y0:y1, x0:x1]
    cv2.imwrite(f'{out}/{sub}/{wd}.webp', fit(p, box, size), [cv2.IMWRITE_WEBP_QUALITY, 90])
    done += 1
print('오림', done, '/', len([x for x in words[:9] if x != '-']), '검사', bad or '통과')
