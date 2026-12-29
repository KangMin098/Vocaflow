# 층 그림 묶기: 같은 판에 그린 투명 PNG 여럿 + pins.json → 한 장(webp) + 한 줄(json)
#   python scripts/play-world/layered/pack.py <층 폴더> <이름> <나올 폴더> [--url /kids/papercut/grow/layered-<이름>.webp] [--cell 34]
# 폴더 안: <층 이름>.png (모두 같은 크기) · pins.json {"pins":{점:[x,y]}, "strands":{층:{on,soft,z,with?,hat?,cape?}}, "cloth":[r,g,b]?, "depth":{층:높이}?}
# 층과 점의 이름은 apps/web/src/components/kids/papercut/motion/rig/layered-art.ts. 빠진 것이 있으면 여기서 알려 준다.
import json, math, os, sys
import numpy as np
from PIL import Image
src, name, out = sys.argv[1:4]
opt = lambda k, d: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else d
url, cell = opt('--url', f'/kids/papercut/grow/layered-{name}.webp'), int(opt('--cell', '34'))
meta = json.load(open(os.path.join(src, 'pins.json'), encoding='utf-8'))
arts, size = [], None
for f in sorted(os.listdir(src)):
    if not f.endswith('.png'): continue
    im = Image.open(os.path.join(src, f)).convert('RGBA'); size = size or im.size
    assert im.size == size, f'{f}: 판 크기가 다르다 {im.size} != {size}'
    a = np.array(im)[..., 3] > 6
    if not a.any(): print('빈 층:', f); continue
    ys, xs = np.where(a); x0, x1, y0, y1 = max(0, xs.min() - 3), min(size[0], xs.max() + 4), max(0, ys.min() - 3), min(size[1], ys.max() + 4)
    arts.append((f[:-4], im.crop((x0, y0, x1, y1)), (int(x0), int(y0))))
# 선반에 차례로 놓기
order = sorted(arts, key=lambda t: -t[1].size[1]); area = sum((i.size[0] + 4) * (i.size[1] + 4) for _, i, _ in arts); W = max(256, math.ceil(max(math.sqrt(area) * 1.08, max(i.size[0] for _, i, _ in arts) + 4) / 4) * 4)
spot, x, y, row = {}, 2, 2, 0
for n, im, _ in order:
    if x + im.size[0] + 2 > W: x, y, row = 2, y + row + 4, 0
    spot[n] = (x, y); x += im.size[0] + 4; row = max(row, im.size[1])
sheet = Image.new('RGBA', (W, math.ceil((y + row + 2) / 4) * 4)); layers = {}
for n, im, at in arts:
    sheet.paste(im, spot[n]); w, h = im.size; fine = cell * (0.55 if n.startswith(('eyes', 'brow')) else 0.8 if n in meta['strands'] or n.startswith(('arm', 'leg')) else 1)
    gx, gy = max(2, round(w / fine)), max(2, round(h / fine)); a = np.array(im)[..., 3] > 2
    cells = ''.join('1' if a[int(j * h / gy):max(int(j * h / gy) + 1, math.ceil((j + 1) * h / gy)), int(i * w / gx):max(int(i * w / gx) + 1, math.ceil((i + 1) * w / gx))].any() else '0' for j in range(gy) for i in range(gx))
    layers[n] = {'frame': [*spot[n], w, h], 'at': list(at), 'size': [w, h], 'grid': [gx, gy], 'cells': cells}
head = next(t for t in arts if t[0] == 'head'); a = np.array(head[1])[..., 3] > 128; rows = [np.where(r)[0] for r in a]; good = [i for i, r in enumerate(rows) if len(r)]
mid = float(np.mean([(rows[i].min() + rows[i].max()) / 2 for i in good])); half = [round(float((rows[i].max() - rows[i].min()) / 2), 1) for i in np.linspace(good[0], good[-1], 33).round().astype(int)]
art = {'sheet': url, 'pins': meta['pins'], 'layers': layers, 'skull': {'mid': round(mid + head[2][0], 1), 'top': good[0] + head[2][1], 'bottom': good[-1] + head[2][1], 'half': half}, 'strands': meta['strands']}
for k in ('cloth', 'depth', 'swing'):
    if k in meta: art[k] = meta[k]
need = ['head', 'eyes-open', 'eyes-closed', 'mouth-smile', 'mouth-open', 'body'] + [f'{k}-{s}' for k in ('arm', 'leg', 'hand', 'foot') for s in 'lr']; points = ['neck', 'hip', 'eye-l', 'eye-r', 'eye-edge', 'mouth'] + [f'{k}-{s}' for k in ('shoulder', 'elbow', 'wrist', 'thigh', 'knee', 'ankle', 'sole') for s in 'lr'] + [f'{n}-{e}' for n in meta['strands'] for e in ('root', 'tip')]
for n in need:
    if n not in layers: print('층이 없다:', n)
for n in points:
    if n not in meta['pins']: print('점이 없다:', n)
os.makedirs(out, exist_ok=True); sheet.save(os.path.join(out, f'layered-{name}.webp'), quality=92, method=6, exact=False); json.dump(art, open(os.path.join(out, f'layered-{name}.json'), 'w'), separators=(',', ':'))
print(name, 'sheet', sheet.size, os.path.getsize(os.path.join(out, f'layered-{name}.webp')) // 1024, 'KB', len(layers), 'layers', sum((l['grid'][0] + 1) * (l['grid'][1] + 1) for l in layers.values()), 'points')
