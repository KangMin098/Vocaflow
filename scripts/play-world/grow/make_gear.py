# make_gear.py <public/kids 폴더> <motion 폴더> — 핍이 섬마다 건네받는 것 여섯을 이미 통과한 조각에서 오려 한 장(gear-atlas)으로 모은다.
#   소라 = prop-conch · 연필 = 섬 3 낱말 그림 short 의 긴 연필 · 종 = 핍 부품 종 · 가방 = 우편 다람쥐의 가방 · 모자 = 차장 펭귄의 모자 · 망토 = 없는 조각이라 천 결을 코드로 짠다
#   끈 셋(목걸이 줄 · 가방끈 · 종 고리)도 코드로 짠다. 조개 장식(pom)과 나침반(compass)은 핍 그림에서 다시 오려 위에 얹는다: 새 물건이 핍의 표시를 가리지 않게.
# 좌표는 핍 조립 판(2006×2006). 한 장의 배율은 S(판 1 = S 화소).
import json, sys, math, numpy as np
from PIL import Image, ImageDraw, ImageFilter
PUB, MOT = sys.argv[1], sys.argv[2]; S = 0.72; rng = np.random.default_rng(5)
load = lambda p: Image.open(f'{PUB}/{p}').convert('RGBA')
def trim(im, t=24):
    a = np.array(im)[..., 3]; ys, xs = np.where(a > t); return im.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
def fit(im, w): k = w * S / im.width; return im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS)
def felt(h, w, grain=9):
    """짧은 털이 엉킨 결: 여러 방향으로 번진 잡음"""
    n = np.zeros((h, w), np.float32)
    for a in (20, 75, 130, 165):
        z = Image.fromarray((rng.random((h, w)) * 255).astype(np.uint8)); r = z.rotate(a, resample=Image.BILINEAR, expand=True).filter(ImageFilter.BoxBlur(0)); q = np.array(r, np.float32); q = (q + np.roll(q, 1, 1) + np.roll(q, 2, 1) + np.roll(q, 3, 1) + np.roll(q, 4, 1)) / 5
        b = Image.fromarray(q.clip(0, 255).astype(np.uint8)).rotate(-a, resample=Image.BILINEAR); cx, cy = b.width // 2, b.height // 2; n += np.array(b.crop((cx - w // 2, cy - h // 2, cx - w // 2 + w, cy - h // 2 + h)), np.float32) - 127
    return n / 4 / 127 * grain
def paint(mask, color, light, grain=10):
    """mask(0..1) 위에 color 를 light(곱) 로 칠한 천"""
    h, w = mask.shape; c = np.array(color, np.float32)[None, None] * light[..., None] + felt(h, w, grain)[..., None] * 2.2; return Image.fromarray(np.dstack([c.clip(0, 255), mask * 255]).astype(np.uint8), 'RGBA')
def tube(pts, width, color, flat=False, stitch=None):
    """점들을 지나는 끈. 조립 판 좌표 → (그림, 가운데). flat = 납작한 가죽끈(가장자리만 어둡다)"""
    P = np.array(pts, float); t = np.linspace(0, 1, 260); n = len(P) - 1; from math import comb
    c = sum(comb(n, i) * ((1 - t) ** (n - i) * t ** i)[:, None] * P[i] for i in range(n + 1)); pad = width; x0, y0 = c.min(0) - pad; x1, y1 = c.max(0) + pad; k = S * 2; W, H = int((x1 - x0) * k), int((y1 - y0) * k); yy, xx = np.mgrid[0:H, 0:W]; best = np.full((H, W), 1e9, np.float32); side = np.zeros((H, W), np.float32); along = np.zeros((H, W), np.float32); L = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(c, axis=0).T))])
    for i in range(len(c) - 1):
        a, b = (c[i] - [x0, y0]) * k, (c[i + 1] - [x0, y0]) * k; d = b - a; q = ((xx - a[0]) * d[0] + (yy - a[1]) * d[1]) / max(1e-6, d @ d); q = q.clip(0, 1); dx, dy = xx - a[0] - q * d[0], yy - a[1] - q * d[1]; r = np.hypot(dx, dy); m = r < best; best[m] = r[m]; side[m] = (np.sign(d[0] * dy - d[1] * dx) * r)[m]; along[m] = (L[i] + q * (L[i + 1] - L[i]))[m]
    R = width * k / 2; u = (side / R).clip(-1, 1); mask = (R - best + .8).clip(0, 1); light = (1.0 - .16 * np.abs(u) ** 6 - .05 * u) if flat else (1.12 - .5 * u ** 2 - .16 * u); im = paint(mask, color, light, 9)
    if stitch:
        a = np.array(im).astype(np.float32); s = ((np.abs(np.abs(u) - .66) < .12) & ((along % 26) < 15) & (mask > .9)).astype(np.float32); s = np.array(Image.fromarray((s * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(.7)), np.float32)[..., None] / 255; a[..., :3] = a[..., :3] * (1 - s) + np.array(stitch, np.float32) * s; im = Image.fromarray(a.clip(0, 255).astype(np.uint8), 'RGBA')
    return im.resize((W // 2, H // 2), Image.LANCZOS), ((x0 + x1) / 2, (y0 + y1) / 2)
pieces = {}
def put(name, im, center, joint, z): pieces[name] = {'im': im, 'c': [round(center[0], 1), round(center[1], 1)], 'joint': joint, 'z': z}

A = json.load(open(f'{MOT}/body/body-atlas.json')); body = load('papercut/body/body-atlas.webp'); F = json.load(open(f'{MOT}/rig/friends.json'))
cut = lambda im, f: im.crop((f['x'], f['y'], f['x'] + f['w'], f['y'] + f['h']))
fr = lambda who, n: cut(load(f'papercut/friends/{who}-atlas.webp'), F[who]['frames'][n])
# 1 소라 목걸이
cord, c = tube([(846, 1012), (838, 1080), (806, 1120), (806, 1196)], 17, (246, 226, 186)); put('cordL', cord, c, 'body', .3)
cord, c = tube([(1076, 1010), (1010, 1100), (890, 1160), (810, 1198)], 17, (246, 226, 186)); put('cordR', cord, c, 'body', .3)
put('conch', fit(trim(load('papercut/prop-conch.webp'), 200), 226), (806, 1290), 'body', 1.6)
# 2 연필
s = load('media/phonics-island/reviewed-r58/short.webp'); pencil = trim(s.crop((s.width // 2 + 10, 0, s.width, s.height))); p = fit(pencil, 112).rotate(-24, resample=Image.BICUBIC, expand=True); put('pencil', trim(p, 8), (1300, 300), 'head', .5)
# 3 종
loop, c = tube([(812, 1372), (772, 1392), (780, 1436), (812, 1440)], 18, (214, 156, 92), stitch=None); put('loop', loop, c, 'body', .3)
b = A['frames']['bell']; bell = trim(cut(body, b)); put('bell', fit(bell, 146), (806, 1492), 'body', .55)
# 4 우편 가방
strap, c = tube([(822, 1016), (900, 1140), (1090, 1250), (1176, 1436)], 40, (112, 68, 46), flat=True, stitch=(226, 178, 120)); put('strap', strap, c, 'body', .2)
yg, xg = np.mgrid[0:strap.height, 0:strap.width]; hole = np.array(strap).astype(np.float32); hole[..., 3] *= (np.hypot(xg / S + c[0] - strap.width / 2 / S - 963, yg / S + c[1] - strap.height / 2 / S - 1240) * S - 106 * S + .5).clip(0, 1); put('strapCut', Image.fromarray(hole.astype(np.uint8), 'RGBA'), c, 'body', .2)  # 한 장짜리 핍: 나침반 자리를 비운 끈
g = fr('squirrel', 'bag'); a = np.array(g); a[:int(g.height * .47), :int(g.width * .36)] = 0; g = Image.fromarray(a); a = np.array(g); a[:int(g.height * .56), :int(g.width * .475)] = 0; a[:, :int(g.width * .33)] = 0; yg, xg = np.mgrid[0:g.height, 0:g.width]; a[(xg / g.width < .43) & (yg / g.height < .56 + (.43 - xg / g.width) * .5)] = 0; put('bag', fit(trim(Image.fromarray(a)), 262), (1186, 1506), 'body', .6)
# 5 차장 모자 + 조개 장식
put('cap', fit(trim(fr('penguin', 'cap')), 850), (966, 440), 'beanie', 1)
f = A['frames']['beanie']; hat = cut(body, f); pad = f['pad']; h = np.array(hat); H = h.shape[0]; pom = Image.fromarray(h[:int(H * .345)]); pq = np.array(pom); r, gg, bb = pq[..., 0].astype(int), pq[..., 1].astype(int), pq[..., 2].astype(int); pq[(gg > r - 6)] = 0; pom = trim(Image.fromarray(pq), 120); put('pom', fit(pom, 268), (966, 212), 'beanie', 2)
# 6 이야기 망토: 어깨에서 퍼지는 천. 주름은 위에서 모이고 아래로 벌어진다
k = S * 2; x0, y0, x1, y1 = 400, 985, 1526, 1700; W, Hh = int((x1 - x0) * k), int((y1 - y0) * k); yy, xx = np.mgrid[0:Hh, 0:W].astype(np.float32); X, Y = xx / k + x0, yy / k + y0; v = (Y - 1000) / 590; half = 178 + 330 * np.clip(v, 0, 1.2) ** .78; u = (X - 963) / half; fold = np.cos(u * math.pi * 6.0 + .5 * np.sin(v * 3)); hem = 1604 + 20 * np.cos(u * math.pi * 6.0) - 34 * u ** 2
top = 1003 + 26 * u ** 2; inside = np.minimum(np.minimum((1 - np.abs(u)) * half, hem - Y), Y - top) * k; mask = (inside + .5).clip(0, 1); light = 1.0 + .20 * fold * np.clip(v * 1.6, .25, 1) - .16 * np.abs(u) ** 3 - .12 * np.clip(.25 - v, 0, .25) * 4; cape = np.array(paint(mask, (92, 66, 158), light, 11)).astype(np.float32)
trimband = ((inside < 34 * k) & (inside > 0) & (Y > top + 40)).astype(np.float32); trimband = np.array(Image.fromarray((trimband * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2)), np.float32)[..., None] / 255; gold = np.array([246, 190, 62], np.float32) * (light * (1 - .1 * np.abs((inside / k - 17) / 17)))[..., None] + felt(Hh, W, 9)[..., None] * 2; cape[..., :3] = cape[..., :3] * (1 - trimband) + gold * trimband
def star(cx, cy, r, rot=0):
    im = Image.new('L', (W, Hh), 0); pts = [((cx - x0) * k + (r if i % 2 == 0 else r * .46) * k * math.sin(rot + i * math.pi / 5), (cy - y0) * k - (r if i % 2 == 0 else r * .46) * k * math.cos(rot + i * math.pi / 5)) for i in range(10)]; ImageDraw.Draw(im).polygon(pts, fill=255); return np.array(im.filter(ImageFilter.GaussianBlur(2.2)), np.float32)[..., None] / 255
for cx, cy, r, q in ((604, 1440, 32, .3), (1322, 1440, 32, -.2), (640, 1290, 20, 0), (1286, 1290, 20, .5), (690, 1530, 20, .2), (1236, 1530, 20, -.4), (963, 1450, 30, 0)):
    m = star(cx, cy, r, q); cape[..., :3] = cape[..., :3] * (1 - m) + (np.array([255, 224, 140], np.float32) * light[..., None] + felt(Hh, W, 8)[..., None] * 2) * m
put('cape', Image.fromarray(cape.clip(0, 255).astype(np.uint8), 'RGBA').resize((W // 2, Hh // 2), Image.LANCZOS), ((x0 + x1) / 2, (y0 + y1) / 2), 'body', -9)
col, c = tube([(808, 1022), (870, 1092), (1056, 1092), (1118, 1022)], 46, (108, 80, 178)); put('collar', col, c, 'body', .7)
im = Image.new('L', (300, 300), 0); ImageDraw.Draw(im).polygon([(150 + (128 if i % 2 == 0 else 62) * math.sin(i * math.pi / 5), 158 - (128 if i % 2 == 0 else 62) * math.cos(i * math.pi / 5)) for i in range(10)], fill=255); m = np.array(im.filter(ImageFilter.GaussianBlur(7)), np.float32) / 255; edge = np.array(im.filter(ImageFilter.GaussianBlur(16)), np.float32) / 255; yy, xx = np.mgrid[0:300, 0:300]; put('clasp', fit(trim(paint(((m - .4) / .2).clip(0, 1), (250, 196, 66), .72 + .42 * edge + .12 * (150 - yy) / 150, 8)), 104), (963, 1080), 'body', .8)
# 나침반을 다시 위에
f = A['frames']['body']; rig = A['rig']['parts']['body']; q = A['rig']['scale']; bim = cut(body, f); cx = f['w'] / 2 + (963 - rig['center'][0] - rig['off'][0]) * q; cy = f['h'] / 2 + (1238 - rig['center'][1] - rig['off'][1]) * q; R = 112 * q; comp = bim.crop((int(cx - R), int(cy - R), int(cx + R), int(cy + R))); n = comp.width; yy, xx = np.mgrid[0:n, 0:comp.height]; m = np.array(comp).astype(np.float32); d = np.hypot(xx - (n - 1) / 2, yy - (comp.height - 1) / 2).T if False else np.hypot(*np.meshgrid(np.arange(n) - (n - 1) / 2, np.arange(comp.height) - (comp.height - 1) / 2)); m[..., 3] *= ((101 * q - d) + .5).clip(0, 1); put('compass', Image.fromarray(m.astype(np.uint8), 'RGBA').resize((round(224 * S),) * 2, Image.LANCZOS), (963, 1238), 'body', .4)

# 한 장으로
PAD = 4; W = 1024; x = y = row = 0; order = sorted(pieces, key=lambda n: -pieces[n]['im'].height); at = {}
for n in order:
    w, h = pieces[n]['im'].size
    if x + w + 2 * PAD > W: x, y, row = 0, y + row, 0
    at[n] = (x + PAD, y + PAD); x += w + 2 * PAD; row = max(row, h + 2 * PAD)
sheet = Image.new('RGBA', (W, y + row)); [sheet.paste(pieces[n]['im'], at[n]) for n in order]
import os; os.makedirs(f'{PUB}/papercut/grow', exist_ok=True); os.makedirs(f'{MOT}/grow', exist_ok=True); sheet.save(f'{PUB}/papercut/grow/gear-atlas.webp', quality=92, method=6)
json.dump({'scale': S, 'size': list(sheet.size), 'pieces': {n: {'x': at[n][0], 'y': at[n][1], 'w': pieces[n]['im'].width, 'h': pieces[n]['im'].height, 'c': pieces[n]['c'], 'joint': pieces[n]['joint'], 'z': pieces[n]['z']} for n in pieces}}, open(f'{MOT}/grow/gear-atlas.json', 'w'), separators=(',', ':'))
print(sheet.size, {n: pieces[n]['im'].size for n in pieces})
