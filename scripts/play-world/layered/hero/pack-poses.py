# 자세 그림을 넘기는 길의 묶음(rig/pose-body.ts 의 PoseArt). 첫 모습은 Codex 의 자세 묶음(atlas.webp · atlas.json · control.json)을 그대로 쓰고 점만 더한다.
# 둘째 · 셋째 모습은 자세 묶음이 아직 없어 시트의 다섯 자세를 오려 쓴다(시험용).
#   python pack-poses.py <hero1-motion 폴더> <오린 그림 폴더> <층 폴더 머리(L)> <spec 폴더> <나올 폴더>
import json, os, sys
import numpy as np
from PIL import Image, ImageFilter
mo, cuts, lay, spec, out = sys.argv[1:6]; os.makedirs(out, exist_ok=True)
A, C = json.load(open(f'{mo}/atlas.json'))['frames'], json.load(open(f'{mo}/control.json')); V = 2560 / 1700
HAND = {'read': ((68, 226), (180, 225)), 'listen': ((283, 158), (332, 285)), 'walk-a': ((447, 250), (623, 185)), 'wave': ((676, 258), (850, 130)), 'point': ((968, 215), (1105, 148)), 'front': ((1167, 262), (1292, 265)), 'greet': ((1373, 265), (1513, 235)), 'talk': ((42, 655), (215, 572)), 'joy': ((293, 530), (452, 522)), 'walk-b': ((508, 640), (652, 592)), 'idle': ((750, 657), (868, 662)), 'air': ((1115, 545), (1340, 540)), 'prepare': ((1385, 595), None), 'sit': ((85, 1040), (142, 1035)), 'land': ((350, 1075), (462, 938))}
OPEN = {'wave', 'point', 'talk', 'joy', 'air', 'land'}
def cell(f): r, s = f['frame'], f['spriteSourceSize']; return {'frame': [r['x'], r['y'], r['w'], r['h']], 'at': [s['x'], s['y']]}
poses, patches = {}, {}
for n, f in A.items():
    if n not in C: patches[n] = cell(f); continue
    p = cell(f); p['head'] = [round(v, 1) for v in C[n]['head']]; p['loose'] = [[round(v) for v in C[n]['bag']]]
    if n in HAND: p['hands'] = {s: [round(h[0] * V - p['frame'][0] + p['at'][0]), round(h[1] * V - p['frame'][1] + p['at'][1])] for s, h in zip('lr', HAND[n]) if h}
    if n in OPEN: p['open'] = True
    poses[n] = p
S = json.load(open(f'{spec}/spec-1.json')); json.dump({'sheet': '/poses-hero1-1.webp', 'pins': {k: [v[0] + 108, v[1] + 20] for k, v in S['pins'].items()}, 'skull': {'top': 88, 'bottom': 284}, 'foot': [272, 614], 'poses': poses, 'patches': patches}, open(f'{out}/poses-hero1-1.json', 'w'), separators=(',', ':'))
Image.open(f'{mo}/atlas.webp').save(f'{out}/poses-hero1-1.webp', quality=92, method=4)
T = {'2': {'front': ((335, 0), (426, 389), (427, 100), (370, 250), (485, 250)), 'wave': ((155, 632), (245, 1003), (265, 732), (183, 842), (342, 717)), 'joy': ((465, 630), (575, 962), (588, 712), (492, 688), (660, 720)), 'point': ((790, 640), (925, 1003), (925, 737), (878, 825), (1050, 758)), 'read': ((1170, 632), (1265, 1003), (1275, 740), (1232, 835), (1325, 820))},
     '3': {'front': ((240, 0), (385, 392), (384, 88), (322, 245), (448, 245)), 'wave': ((95, 640), (235, 1002), (225, 717), (138, 857), (300, 700)), 'joy': ((410, 628), (570, 950), (573, 712), (497, 697), (637, 703)), 'point': ((790, 640), (935, 1002), (918, 722), (883, 808), (1045, 728)), 'read': ((1170, 634), (1307, 1002), (1300, 720), (1283, 815), (1358, 808))}}
for g, t in T.items():
    ims, foot = [], (450, 860); poses = {}; patches = {}
    for n, (b, f, h, l, r) in t.items():
        k = 1 if n == 'front' else 1.05; im = Image.open(f'{cuts}/h{g}-{n}.png'); im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS); bb = im.getbbox(); im = im.crop(bb); q = lambda p: [round(foot[0] + (p[0] - f[0]) * 2 * k), round(foot[1] + (p[1] - f[1]) * 2 * k)]
        a = q(b); ims.append((n, im)); poses[n] = {'at': [a[0] + bb[0], a[1] + bb[1]], 'head': q(h), 'hands': {'l': q(l), 'r': q(r)}, **({'open': True} if n in ('wave', 'joy', 'point') or (n == 'front' and g == '2') else {})}
    s = json.load(open(f'{spec}/spec-{g}.json')); o = poses['front']['at']; f0 = (foot[0] - (t['front'][1][0] - t['front'][0][0]) * 2, foot[1] - (t['front'][1][1] - t['front'][0][1]) * 2); L = lambda n: Image.open(f'{lay}{g}/{n}.png'); base = L('head')
    def patch(name, ink, boxes):
        m = np.zeros((base.height, base.width), np.float32); yy, xx = np.mgrid[0:base.height, 0:base.width]
        for x, y, a, b in boxes: m = np.maximum(m, np.clip((1 - np.hypot((xx - x) / a, (yy - y) / b)) * 4, 0, 1))
        c = np.array(base); c[..., 3] = (m * 255).astype(np.uint8); p = Image.fromarray(c, 'RGBA'); p.alpha_composite(L(ink)); bb = p.getbbox(); p = p.crop(bb); ims.append((name, p)); patches[name] = {'at': [f0[0] + bb[0], f0[1] + bb[1]]}
    P = s['pins']; e = 26 if g == '2' else 24
    patch('front-blink', 'eyes-closed', [(*P['eye-l'], e, e), (*P['eye-r'], e, e)])
    for n, i in (('smile', 'mouth-smile'), ('open', 'mouth-open'), ('round', 'mouth-small')): patch(f'front-{n}', i, [(P['mouth'][0], P['mouth'][1], 30 if g == '2' else 24, 21 if g == '2' else 13)])
    W, x, y, row, spot = 2048, 2, 2, 0, {}
    for n, i in sorted(ims, key=lambda v: -v[1].height):
        if x + i.width + 2 > W: x, y, row = 2, y + row + 4, 0
        spot[n] = (x, y); x += i.width + 4; row = max(row, i.height)
    sh = Image.new('RGBA', (W, (y + row + 5) // 4 * 4))
    for n, i in ims: sh.paste(i, spot[n]); (poses.get(n) or patches[n])['frame'] = [*spot[n], i.width, i.height]
    sh.save(f'{out}/poses-hero1-{g}.webp', quality=92, method=4)
    json.dump({'sheet': f'/poses-hero1-{g}.webp', 'pins': {k: [v[0] + f0[0], v[1] + f0[1]] for k, v in P.items()}, 'skull': {'top': P['crown'][1] + f0[1], 'bottom': P['chin'][1] + f0[1]}, 'foot': foot, 'poses': poses, 'patches': patches}, open(f'{out}/poses-hero1-{g}.json', 'w'), separators=(',', ':')); print(g, sh.size, os.path.getsize(f'{out}/poses-hero1-{g}.webp') // 1024, 'KB')
