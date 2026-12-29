# 굿즈를 얹는 기준점 — 자세마다 정수리 · 목 · 가방의 자리와 기울기를 그림에서 잰다. python pack-wear.py <anime/hero> <heroes.json> <motion/rig/wear.json> [확인 그림.jpg]
# 머리와 목: 감은 눈 조각과 웃는 입 조각의 가운데를 이은 줄이 얼굴의 기울기다. 가방: 정면 그림의 가방을 본으로 다른 자세에서 가장 닮은 곳을 찾는다(크기 셋 · 기울기 다섯). 닮지 않으면(가려짐) 0 을 적어 달지 않는다.
# wear.json: {벌: {자세: [머리 x, y, 목 x, y, 얼굴 기울기(도), 가방 x, y, 가방 기울기(도), 가방이 보임 0|1]}}
import json, sys
import cv2, numpy as np
from PIL import Image, ImageDraw
src, js, out = sys.argv[1:4]; J = json.load(open(js)); R = {}; MISS = 'miss' in sys.argv; only = [a for a in sys.argv[5:] if a != 'miss']  # 끝에 벌 이름을 적으면 그 벌만 다시 잰다. miss 를 적으면 wear.json 에 아직 없는 자세만 잰다(둘째 묶음)
HAVE = json.load(open(out)) if MISS else {}
# 정면 그림의 가방 가운데와 반지름(판의 화소). 눈으로 찍는다
BAG = json.load(open(__file__.replace('pack-wear.py', 'bags.json')))
def cell(px, c): I = np.zeros((632, 544, 4), np.uint8); x, y, w, h, ox, oy = [int(round(v)) for v in c[:6]]; h = min(h, 632 - oy); w = min(w, 544 - ox); I[oy:oy + h, ox:ox + w] = px[y:y + h, x:x + w]; return I
def ink(px, c):
    x, y, w, h, ox, oy = [int(round(v)) for v in c[:6]]; p = px[y:y + h, x:x + w].astype(int); on = p[..., 3] > 120; sk = np.median(p[on][:, :3], axis=0); k = on & (np.abs(p[..., :3] - sk).max(2) > 70); ys, xs = np.where(k if k.sum() > 12 else on); return ox + (xs.min() + xs.max()) / 2, oy + (ys.min() + ys.max()) / 2
for kit, a in J.items():
    if only and kit not in only: continue
    px = np.asarray(Image.open(f'{src}/{kit}.webp').convert('RGBA')); gap = a['gap']; R[kit] = {}; f = cell(px, a['poses']['front']); bx, by, br = BAG.get(kit, [0, 0, 0]); bx = HAVE[kit]['front'][5] if MISS and kit in HAVE and br else bx; T = f[int(by - br):int(by + br), int(bx - br):int(bx + br)] if br else None
    fe, fm = ink(px, a['patches']['front-blink']), ink(px, a['patches']['front-smile']); top0 = a['top']
    for n, c in a['poses'].items():
        if n in HAVE.get(kit, {}): continue
        e, m = ink(px, a['patches'][f'{n}-blink']), ink(px, a['patches'][f'{n}-smile']); v = np.array([m[0] - e[0], m[1] - e[1]]); ang = np.degrees(np.arctan2(-v[0], v[1])); ang = float(np.clip(ang * .6, -22, 22)); r = np.radians(ang); down = np.array([-np.sin(r), np.cos(r)])
        I = cell(px, c); crown = np.array(e) - down * (fe[1] - top0) * .86; neck = np.array(m) + down * gap * .72; hh = I[max(0, int(e[1] - gap)):int(e[1]), :, 3] > 60; neck[0] = .5 * neck[0] + .5 * np.argwhere(hh)[:, 1].mean(); row = [*crown, *neck, ang, 0, 0, 0, 0]
        if T is not None:
            best = (-1,); g = cv2.cvtColor(I[..., :3], cv2.COLOR_RGB2BGR).astype(np.float32); g[I[..., 3] < 60] = 128
            for s in (.92, 1, 1.08):
                for d in (-24, -12, 0, 12, 24):
                    z = int(br * 2 * s); M = cv2.getRotationMatrix2D((br, br), -d, s); M[:, 2] += z / 2 - br; t = cv2.warpAffine(cv2.cvtColor(T[..., :3], cv2.COLOR_RGB2BGR), M, (z, z)).astype(np.float32); k = np.zeros((z, z), np.float32); cv2.circle(k, (z // 2, z // 2), int(z * .44), 1, -1); q = cv2.matchTemplate(g, t, cv2.TM_CCOEFF_NORMED, mask=k); q[~np.isfinite(q)] = -1
                    yy, xx = np.mgrid[0:q.shape[0], 0:q.shape[1]]; ey = by + (e[1] - fe[1]) * .5; q = q - .0012 * np.maximum(0, np.hypot(xx + z / 2 - bx, yy + z / 2 - ey) - 40); y, x = np.unravel_index(q.argmax(), q.shape)
                    if q[y, x] > best[0]: best = (float(q[y, x]), x + z / 2, y + z / 2, d)
            row[5:9] = [best[1], best[2], best[3], int(best[0] > .42)]; row.append(round(best[0], 2))
        R[kit][n] = [round(float(v)) for v in row[:9]] + row[9:]
# 눈으로 고친 가방(닮은 곳을 잘못 짚은 자세). 0 은 가려져 달지 않는 자세
for k, f in json.load(open(__file__.replace('pack-wear.py', 'bag-fix.json'))).items():
    for n, v in f.items():
        if k in R and n in R[k]: R[k][n][5:9] = [*v, 1] if v else [0, 0, 0, 0]
if len(sys.argv) > 4:
    S = Image.new('RGB', (16 * 150, 176 * len(R)), (150, 190, 210))
    for r, (kit, P) in enumerate(R.items()):
        px = np.asarray(Image.open(f'{src}/{kit}.webp').convert('RGBA'))
        for i, (n, v) in enumerate(P.items()):
            c = Image.fromarray(cell(px, J[kit]['poses'][n])); d = ImageDraw.Draw(c)
            for (x, y, t), col in zip(((v[0], v[1], v[4]), (v[2], v[3], v[4])) + (((v[5], v[6], v[7]),) if v[8] else ()), ('red', 'blue', 'magenta')): q = np.radians(t); d.ellipse((x - 10, y - 10, x + 10, y + 10), fill=col); d.line((x - 40 * np.cos(q), y - 40 * np.sin(q), x + 40 * np.cos(q), y + 40 * np.sin(q)), fill=col, width=8)
            c = c.resize((150, 174)); S.paste(c, (i * 150, r * 176), c)
        ImageDraw.Draw(S).text((2, r * 176 + 2), kit, fill='black')
    S.save(sys.argv[4])
had = json.load(open(out)) if only or MISS else {}
json.dump(had | {k: (had.get(k, {}) if MISS else {}) | {n: v[:9] for n, v in p.items()} for k, p in R.items()}, open(out, 'w'), separators=(',', ':')); print({k: sum(v[8] for v in p.values()) for k, p in R.items()}); print({k: {n: v[9] for n, v in p.items() if len(v) > 9 and v[9] < .5} for k, p in R.items()})
