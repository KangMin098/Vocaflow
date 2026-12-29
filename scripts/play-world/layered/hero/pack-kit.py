# Codex 의 자세 묶음 한 벌(atlas.json · atlas.webp: 자세 열여섯 × 눈 · 입 조각, 544×632, 발 272,614)을 앱에 올린다. 점은 그림에서 스스로 잰다.
#   python pack-kit.py <벌 폴더> <이름> <모습 1|2|3> <spec 폴더(spec-hero1.py 가 지은 것)> <public/…/anime/hero> <motion/rig/heroes.json>
# 한 벌을 heroes.json 의 한 줄로 더하거나 바꾼다. 자세 사이의 잇기는 rig/pose-body.ts 가 한다.
import json, os, sys
import cv2, numpy as np
from PIL import Image
kit, name, stage, spec, pub, js = sys.argv[1:7]; stage = int(stage); raw = json.load(open(f'{kit}/atlas.json')); A = raw['frames']; im = Image.open(f'{kit}/atlas.webp').convert('RGBA'); px = np.asarray(im)
cell = lambda n: [A[n]['frame'][k] for k in 'xywh'] + [A[n]['spriteSourceSize'][k] for k in 'xy']
names = [n for n in A if not n.endswith(('-blink', '-smile', '-round', '-open'))]
def mid(n):  # 눈 · 입 조각에서 살빛과 다른 잉크의 가운데와 폭
    x, y, w, h, ox, oy = cell(n); p = px[y:y + h, x:x + w].astype(int); on = p[..., 3] > 120; sk = np.median(p[on][:, :3], axis=0); ink = on & (np.abs(p[..., :3] - sk).max(2) > 70); ys, xs = np.where(ink if ink.sum() > 12 else on); return ox + (xs.min() + xs.max()) / 2, oy + (ys.min() + ys.max()) / 2, xs.min() + ox, xs.max() + ox
E = mid('front-blink'); M = mid('front-smile'); gap = max(18, M[1] - E[1]); x, y, w, h, ox, oy = cell('front'); top = oy
S = json.load(open(f'{spec}/spec-{stage}.json'))['pins']; ns, ss = S['neck'][1], (S['sole-l'][1] + S['sole-r'][1]) / 2; neck = M[1] + gap * .66; sole = 612; k = (sole - neck) / (ss - ns); mx = 272 if abs(E[0] - 272) > 60 else (E[0] + 272) / 2
P = {n: [round(mx + (v[0] - S['hip'][0]) * k, 1), round(neck + (v[1] - ns) * k, 1)] for n, v in S.items() if n.split('-')[0] in ('neck', 'hip', 'shoulder', 'elbow', 'wrist', 'thigh', 'knee', 'ankle', 'sole')}
ew = (E[3] - E[2]); P['eye-l'] = [round(E[2] + ew * .17, 1), round(E[1] - 3, 1)]; P['eye-r'] = [round(E[3] - ew * .17, 1), round(E[1] - 3, 1)]; P['eye-edge'] = [round(E[3], 1), P['eye-r'][1]]; P['mouth'] = [round(M[0], 1), round(M[1], 1)]
# 정수리: 한 가닥 솟은 머리는 키에서 뺀다(너비가 머리 폭의 3할을 넘는 첫 줄)
al = px[y:y + h, x:x + w, 3] > 60; wide = al.sum(1); lim = .42 * wide[: int((M[1] - oy))].max(); P['crown'] = [272, int(oy + np.argmax(wide > lim))]; P['chin'] = [round(M[0], 1), round(neck + 2, 1)]
# 손: 첫 벌에서 잰 자리를 이 벌의 키로 옮긴 뒤, 가까운 살빛 덩이의 끝(어깨에서 가장 먼 곳)으로 붙인다
V = 2560 / 1700; H1 = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'hands-1.json'))); eye1, gap1 = 212, 42; skin = np.median(px[int(y + E[1] - oy + gap * .35):int(y + E[1] - oy + gap * .7), int(x + E[0] - ox - 8):int(x + E[0] - ox + 8), :3].reshape(-1, 3), axis=0)
OPEN = {'wave', 'point', 'talk', 'joy', 'air', 'land'}; out = {}
for n in names:
    c = cell(n); b = mid(n + '-blink'); mo = mid(n + '-smile'); head = [round(b[0]), round(b[1] - gap * 1.05)]; row = c + head; X, Y, w_, h_, ox_, oy_ = c; hs = []
    q = px[Y:Y + h_, X:X + w_].astype(int); sk = ((np.abs(q[..., :3] - skin).max(2) < 46) & (q[..., 3] > 200)).astype(np.uint8); sk = cv2.morphologyEx(sk, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)); yy, xx = np.mgrid[0:h_, 0:w_]; face = np.hypot(xx + ox_ - b[0], (yy + oy_ - b[1] - gap * .3) * 1.05) < gap * 1.55; sk[face] = 0; kn, lab, st, cen = cv2.connectedComponentsWithStats(sk)
    f1 = H1[n]; r = (614 - b[1]) / (614 - f1['eye'][1])
    for s in 'lr':
        h0 = f1['hands'].get(s)
        if not h0: hs += [0, 0]; continue
        ex, ey = 272 + (h0[0] - 272) * r ** .5, 614 - (614 - h0[1]) * r; best = None; sh = P['shoulder-' + s]; shx, shy = b[0] + (sh[0] - E[0]) , b[1] + (sh[1] - E[1])
        for i in range(1, kn):
            if st[i, 4] < 70: continue
            ys, xs = np.where(lab == i); d = np.hypot(xs + ox_ - ex, ys + oy_ - ey)
            if d.min() < 70 and (best is None or d.min() < best[0]): far = np.hypot(xs + ox_ - shx, ys + oy_ - shy).argsort()[-max(30, len(xs) // 5):]; best = (d.min(), xs[far].mean() + ox_, ys[far].mean() + oy_)
        hs += [round(best[1]), round(best[2])] if best else [round(ex), round(ey)]
    loose = [[272 + (f1['bag'][0] - 272) * r ** .5, 614 - (614 - f1['bag'][1]) * r]]
    if stage == 3: hx = head[0]; loose += [[c[4] + c[2] * .12, 614 - (614 - b[1]) * .3], [c[4] + c[2] * .88, 614 - (614 - b[1]) * .3]]
    op = mid(n + '-open'); y0 = c[1] + round(op[1] - c[5]); x0 = c[0] + round(op[0] - c[4]); m_ = px[max(0, y0 - 9):y0 + 10, max(0, x0 - 10):x0 + 11, :3].astype(int); red = ((m_[..., 0] - m_[..., 1] > 70) & (m_[..., 1] < 120)).mean()   # 그려 둔 입이 벌어졌나
    out[n] = row + hs + [int(red > .12)] + [round(v) for p in loose for v in p]
pt = {n: cell(n) for n in A if n not in out}
J = json.load(open(js)) if os.path.exists(js) else {}; J[f'{name}-{stage}'] = {'pins': P, 'top': P['crown'][1], 'gap': round(gap, 1), 'poses': out, 'patches': pt}
os.makedirs(pub, exist_ok=True); im.save(f'{pub}/{name}-{stage}.webp', quality=90, method=4)
json.dump(dict(sorted(J.items())), open(js, 'w'), separators=(',', ':'), default=float); print(name, stage, im.size, os.path.getsize(f'{pub}/{name}-{stage}.webp') // 1024, 'KB', 'gap', round(gap), 'neck', round(neck), 'crown', P['crown'][1], 'json', os.path.getsize(js))
