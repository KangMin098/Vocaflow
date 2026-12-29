# 섬의 친구 묶기: 투명 PNG 한 장 + 점 → webp + json (rig/buddy-rig.ts 의 BuddyArt)
#   python pack-buddy.py <그림.png> <점.json> <이름> <나올 폴더> [--url …] [--tall 900]
# 점.json: {"pins":{"sole":[x,y],"crown":[x,y],"eye-l":…,"eye-r":…,"eye-edge":…,"mouth":…},"soft":[{"root":[x,y],"tip":[x,y],"wide":폭,"soft":0~1,"wave":true?}],"faces":1|-1?} — 그림의 화소로
import json, math, os, sys
import numpy as np
from PIL import Image
src, dots, name, out = sys.argv[1:5]; opt = lambda k, d: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else d
im = Image.open(src).convert('RGBA'); D = json.load(open(dots, encoding='utf-8')); a = np.array(im)[..., 3] > 6; ys, xs = np.where(a); x0, y0 = max(0, xs.min() - 4), max(0, ys.min() - 4); im = im.crop((x0, y0, xs.max() + 5, ys.max() + 5)); k = min(1, int(opt('--tall', '900')) / im.height); im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
P = lambda p: [round(float((p[0] - x0) * k), 1), round(float((p[1] - y0) * k), 1)]; W, H = im.size; ny = 24; nx = max(8, round(ny * W / H)); a = np.array(im)[..., 3] > 2
cells = ''.join('1' if a[int(j * H / ny):math.ceil((j + 1) * H / ny), int(i * W / nx):math.ceil((i + 1) * W / nx)].any() else '0' for j in range(ny) for i in range(nx))
art = {'sheet': opt('--url', f'/kids/papercut/friends/buddy-{name}.webp'), 'size': [W, H], 'pins': {n: P(p) for n, p in D['pins'].items()}, 'soft': [{**s, 'root': P(s['root']), 'tip': P(s['tip']), 'wide': round(float(s['wide'] * k), 1)} for s in D.get('soft', [])], 'grid': [nx, ny], 'cells': cells, **({'faces': D['faces']} if D.get('faces') else {})}
if 'lid' in D:   # "lid":[반폭, 반높이] — 감은 눈을 따로 받지 못했을 때 눈 둘레를 살빛으로 덮고 잉크로 휜 선을 긋는다
    import cv2
    rx, ry = D['lid'][0] * k, D['lid'][1] * k; b = np.array(im.convert('RGB')); E = [P(D['pins'][n]) for n in ('eye-l', 'eye-r')]; x0_, x1_ = int(min(e[0] for e in E) - rx - 4), int(max(e[0] for e in E) + rx + 4); y0_, y1_ = int(min(e[1] for e in E) - ry - 4), int(max(e[1] for e in E) + ry + 4); pg = np.zeros((H * 2, W * 2, 4), np.uint8)
    for e in E:
        s = b[int(e[1] + ry * 1.12), int(e[0] - 3):int(e[0] + 4)].mean(0); s2 = b[int(max(0, e[1] - ry * 1.12)), int(e[0] - 3):int(e[0] + 4)].mean(0); s = s if s.min() > s2.min() else s2
        yy, xx = np.mgrid[0:H * 2, 0:W * 2]; m = np.clip((1 - np.hypot((xx / 2 - e[0]) / rx, (yy / 2 - e[1]) / ry)) * 9, 0, 1); c = np.zeros((H * 2, W * 2, 3)); c[:] = s; g = np.dstack([c, m * 255]); t = m[..., None] > pg[..., 3:] / 255; pg = np.where(t, g, pg).astype(np.uint8)
        pts = np.array([[(e[0] + rx * .78 * math.cos(a)) * 2, (e[1] + ry * .34 - ry * .42 * math.sin(a)) * 2] for a in np.linspace(math.pi, 0, 24)]).round().astype(np.int32); ln = np.zeros((H * 2, W * 2), np.uint8); cv2.polylines(ln, [pts], False, 255, max(3, round(rx * .3)), cv2.LINE_AA); q = ln[..., None] / 255; pg[..., :3] = pg[..., :3] * (1 - q) + np.array([46, 26, 30]) * q; pg[..., 3] = np.maximum(pg[..., 3], ln)
    lid = Image.fromarray(pg, 'RGBA').resize((W, H), Image.LANCZOS).crop((x0_, y0_, x1_, y1_)); sh = Image.new('RGBA', (max(W, lid.width), H + lid.height + 2)); sh.paste(im, (0, 0)); sh.paste(lid, (0, H + 2)); im = sh; art['lids'] = {'frame': [0, H + 2, lid.width, lid.height], 'at': [x0_, y0_]}
os.makedirs(out, exist_ok=True); im.save(os.path.join(out, f'buddy-{name}.webp'), quality=92, method=6); json.dump(art, open(os.path.join(out, f'buddy-{name}.json'), 'w'), separators=(',', ':')); print(name, im.size, os.path.getsize(os.path.join(out, f'buddy-{name}.webp')) // 1024, 'KB', (nx + 1) * (ny + 1), 'points')
