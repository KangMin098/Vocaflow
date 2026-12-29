# 둘째 자세 묶음(atlas-2: run-a · run-b · look-back · page-turn · surprise · think · carry · sleepy)을 이미 올린 한 벌에 더하고, 서 있는 자세의 두 발을 한 자리에 모은다.
#   python pack-second.py <heroes 폴더> <public/…/anime/hero> <rig/heroes.json> <rig/wear.json> [벌…]
# - 두 묶음을 빈 데 없이 다시 앉혀 한 장으로 만든다(주인공은 한 벌만 올라가므로 장을 나누지 않는다). 다시 돌려도 결과가 같다.
# - 발 모으기: 서 있는 자세마다 바닥에 닿은 신발의 가운데가 발 기준점(272)에 오게 그림 · 머리 · 손 · 가방의 점을 함께 옮긴다. 자세가 바뀔 때 발이 미끄러져 보이지 않는다.
import json, os, sys
import numpy as np
from PIL import Image
from rectpack import newPacker, PackingMode, PackingBin, MaxRectsBssf, SORT_LSIDE
src, pub, js, wj = sys.argv[1:5]; only = sys.argv[5:]; J = json.load(open(js)); WR = json.load(open(wj)); NEW = ['run-a', 'run-b', 'look-back', 'page-turn', 'surprise', 'think', 'carry', 'sleepy']
MOVE = {'walk-a', 'walk-b', 'run-a', 'run-b', 'air', 'prepare', 'land', 'sit'}
def ink(p):
    p = p.astype(int); on = p[..., 3] > 120; sk = np.median(p[on][:, :3], axis=0); k = on & (np.abs(p[..., :3] - sk).max(2) > 70); ys, xs = np.where(k if k.sum() > 12 else on); return (xs.min() + xs.max()) / 2, (ys.min() + ys.max()) / 2
for kit, a in J.items():
    if only and kit not in only: continue
    old = Image.open(f'{pub}/{kit}.webp').convert('RGBA'); f2 = f'{src}/{kit}/atlas-2'; B = json.load(open(f2 + '.json'))['frames']; im2 = Image.open(f2 + '.webp').convert('RGBA'); cells = {}
    def take(im, x, y, w, h, X, Y):
        c = im.crop((round(x), round(y), round(x + w), round(y + h))); b = c.getchannel('A').point(lambda v: 255 if v > 3 else 0).getbbox() or (0, 0, 1, 1); return c.crop(b), X + b[0], Y + b[1]
    for n, v in a['poses'].items():
        if n not in NEW: cells[n] = take(old, *v[:6])
    for n, v in a['patches'].items():
        if not any(n.startswith(q + '-') for q in NEW): cells[n] = take(old, *v[:6])
    for n, f in B.items(): q, s = f['frame'], f['spriteSourceSize']; cells[n] = take(im2, q['x'], q['y'], q['w'], q['h'], s['x'], s['y'])
    gap = a['gap']; front = a['poses']['front']; eye0 = ink(np.asarray(cells['front-blink'][0])); fe = (cells['front-blink'][1] + eye0[0], cells['front-blink'][2] + eye0[1]); skin = None
    c, X, Y = cells['front']; px = np.asarray(c).astype(int); y0, x0 = int(fe[1] - Y + gap * .35), int(fe[0] - X); skin = np.median(px[y0:y0 + int(gap * .35) + 1, x0 - 8:x0 + 8, :3].reshape(-1, 3), axis=0)
    for n in NEW:
        c, X, Y = cells[n]; bi = cells[n + '-blink']; b = ink(np.asarray(bi[0])); e = (bi[1] + b[0], bi[2] + b[1]); mi = cells[n + '-smile']; m = ink(np.asarray(mi[0])); mo = (mi[1] + m[0], mi[2] + m[1]); p = np.asarray(c).astype(int)
        import cv2
        sk = ((np.abs(p[..., :3] - skin).max(2) < 46) & (p[..., 3] > 200)).astype(np.uint8); sk = cv2.morphologyEx(sk, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)); yy, xx = np.mgrid[0:p.shape[0], 0:p.shape[1]]; sk[np.hypot(xx + X - e[0], (yy + Y - e[1] - gap * .3) * 1.05) < gap * 1.6] = 0; sk[yy + Y > 500 if kit.endswith('-1') else yy + Y > 440] = 0
        k, lab, st, cen = cv2.connectedComponentsWithStats(sk); L = sorted([i for i in range(1, k) if st[i, 4] > 60], key=lambda i: -st[i, 4])[:3]; L.sort(key=lambda i: cen[i][0]); hs = [0, 0, 0, 0]
        if L: hs[0:2] = [round(cen[L[0]][0] + X), round(cen[L[0]][1] + Y)]
        if len(L) > 1: hs[2:4] = [round(cen[L[-1]][0] + X), round(cen[L[-1]][1] + Y)]
        loose = [v for v in a['poses']['curious'][13:]]; a['poses'][n] = [0] * 6 + [round(e[0]), round(e[1] - gap * 1.05)] + hs + [int(n in ('surprise',))] + loose
        for q in ('blink', 'smile', 'round', 'open'): a['patches'][f'{n}-{q}'] = [0] * 6
    # 발 모으기
    for n in a['poses']:
        if n in MOVE: continue
        c, X, Y = cells[n]; al = np.asarray(c)[..., 3] > 120; band = al[max(0, 600 - Y):]; xs = np.where(band.any(0))[0]
        if not len(xs): continue
        d = round(272 - (X + (xs.min() + xs.max()) / 2)); 
        if not d: continue
        cells[n] = (c, X + d, Y); v = a['poses'][n]; v[6] += d
        for i in (8, 10):
            if v[i] or v[i + 1]: v[i] += d
        for i in range(13, len(v), 2): v[i] += d
        for q in ('blink', 'smile', 'round', 'open'): cc = cells[f'{n}-{q}']; cells[f'{n}-{q}'] = (cc[0], cc[1] + d, cc[2])
        w = WR.get(kit, {}).get(n)
        if w: w[0] += d; w[2] += d; w[5] += d if w[8] else 0
    best = None
    for W in (1536, 1792, 2048):
        pk = newPacker(mode=PackingMode.Offline, bin_algo=PackingBin.BBF, pack_algo=MaxRectsBssf, sort_algo=SORT_LSIDE, rotation=False); pk.add_bin(W, 4096)
        for n, (c, *_) in cells.items(): pk.add_rect(c.width + 4, c.height + 4, n)
        pk.pack(); R = pk.rect_list()
        if len(R) < len(cells): continue
        h = max(r[2] + r[4] for r in R); h += -h % 4
        if best is None or W * h < best[0]: best = (W * h, W, h, R)
    _, W, H, R = best; S = Image.new('RGBA', (W, H))
    for _, x, y, w, h, n in R:
        c, X, Y = cells[n]; S.paste(c, (x + 2, y + 2)); t = [x + 2, y + 2, c.width, c.height, round(X), round(Y)]
        if n in a['poses']: a['poses'][n][:6] = t
        else: a['patches'][n] = t
    S.save(f'{pub}/{kit}.webp', quality=90, method=4); print(kit, old.size, '->', S.size, round(W * H * 4 / 1e6, 1), 'MB', os.path.getsize(f'{pub}/{kit}.webp') // 1024, 'KB', flush=True)
json.dump(J, open(js, 'w'), separators=(',', ':'), default=float); json.dump(WR, open(wj, 'w'), separators=(',', ':'))
