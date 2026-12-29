# art-src/game/words-isl6/rebuild_sheets_multi.py
"""섬 5·6 묶음 시트(words-NN.webp 800², 칸 200, 그림 186)를 낱말 그림에서 만든다(54차).
words-isl4/rebuild_sheets.py 와 같은 칸 · 크기. 그 섬 pics/ 에 없는 낱말(앞 섬 낱말)은 뒤에 준 폴더 차례로 찾는다. 어디에도 없으면 빈 칸.
사용: python rebuild_sheets_multi.py <order.txt(낱말| 한 줄씩 · 생성기 ART_ORDER 차례)> <쓸 폴더> <pics 폴더> [<더 찾을 pics 폴더> ...]"""
import os, sys
import cv2
import numpy as np

order = [l.split('|')[0] for l in open(sys.argv[1], encoding='utf8') if '|' in l]
out, dirs = sys.argv[2], sys.argv[3:]


def fit(p, box, size):
    if p.shape[2] == 3:
        p = np.dstack([p, np.full(p.shape[:2], 255, np.uint8)])
    k = min(box / p.shape[0], box / p.shape[1])
    q = p.astype(np.float32)
    q[..., :3] *= q[..., 3:] / 255
    q = cv2.resize(q, None, fx=k, fy=k, interpolation=cv2.INTER_AREA)
    a = np.clip(q[..., 3:], 0, 255)
    q[..., :3] = np.where(a > 0, q[..., :3] / np.maximum(a / 255, 1e-3), 0)
    o = np.zeros((size, size, 4), np.uint8)
    y, x = (size - q.shape[0]) // 2, (size - q.shape[1]) // 2
    o[y:y + q.shape[0], x:x + q.shape[1]] = np.clip(q, 0, 255)
    return o


have, own, blank = 0, 0, []
for n in range(0, len(order), 16):
    o = np.zeros((800, 800, 4), np.uint8)
    for i, w in enumerate(order[n:n + 16]):
        f = next((f'{d}/{w}.webp' for d in dirs if os.path.exists(f'{d}/{w}.webp')), None)
        if not f:
            blank.append(w)
            continue
        y, x = i // 4 * 200, i % 4 * 200
        o[y:y + 200, x:x + 200] = fit(cv2.imread(f, -1), 186, 200)
        have += 1
        own += f.startswith(dirs[0] + '/')
    cv2.imwrite(f'{out}/words-{n // 16 + 1:02d}.webp', o, [cv2.IMWRITE_WEBP_QUALITY, 92])
print('낱말', have, '/', len(order), '· 그 섬 그림', own, '· 빈 칸', len(blank), ' '.join(blank))
