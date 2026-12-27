# art-src/game/words-isl4/rebuild_sheets.py
"""섬 4 묶음 시트(words-NN.webp 800², 칸 200, 그림 186)를 pics/<낱말>.webp 전부에서 다시 만든다.
cut_felt.py 는 이번에 오린 낱말만으로 시트를 덮어쓰므로, 낱말을 나중에 더 오린 뒤에는 이것으로 시트를 맞춘다.
사용: python rebuild_sheets.py <scenes.txt> <word-island 폴더(pics/ 와 words-NN.webp 가 있는 곳)>"""
import os, sys
import cv2
import numpy as np

order = [l.split('|')[0] for l in open(sys.argv[1], encoding='utf8') if '|' in l]
root = sys.argv[2]


def fit(p, box, size):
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


have = 0
for n in range(0, len(order), 16):
    o = np.zeros((800, 800, 4), np.uint8)
    for i, w in enumerate(order[n:n + 16]):
        f = f'{root}/pics/{w}.webp'
        if os.path.exists(f):
            y, x = i // 4 * 200, i % 4 * 200
            o[y:y + 200, x:x + 200] = fit(cv2.imread(f, -1), 186, 200)
            have += 1
    if o.any():
        cv2.imwrite(f'{root}/words-{n // 16 + 1:02d}.webp', o, [cv2.IMWRITE_WEBP_QUALITY, 92])
print('낱말', have, '/', len(order))
