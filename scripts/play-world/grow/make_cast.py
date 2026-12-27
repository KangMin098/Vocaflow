# make_cast.py <public/kids> <motion 폴더> <기준 시트를 둘 폴더> [이름 …] — 무리의 주인공: 관절 조각(grow/cast-<이름>.webp · grow/cast.json)과 기준 시트(cast-<이름>.jpg), 세 무리 한 장(cast-groups.jpg).
# 스물두 조각의 이름과 관절 자리는 핍과 같다. 둘째 · 셋째 무리는 덧조각(extras)이 더 붙고, 저마다 따로 흔들린다.
import sys, json, os, numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont
import stage_art as A, cast_art as K
PUB, MOT, DOC = sys.argv[1:4]; ONLY = sys.argv[4:]; B = json.load(open(f'{MOT}/body/body-atlas.json')); RIG = B['rig']; SH = np.array(Image.open(f'{PUB}/papercut/body/body-atlas.webp').convert('RGBA')); Q = .5; CACHE = '/tmp/cast-cache'; os.makedirs(CACHE, exist_ok=True)
cutf = lambda f: SH[f['y']:f['y'] + f['h'], f['x']:f['x'] + f['w']]; FONT = lambda s, b=True: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf' if b else '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', s)
HEAD = {'gill-l1', 'gill-l2', 'gill-l3', 'gill-r1', 'gill-r2', 'gill-r3', 'head', 'eyes-open', 'eyes-closed', 'beanie'}
Z = {'tail': -5, **{f'leg-{a}-{s}': z for a, z in (('lower', -4.1), ('upper', -4)) for s in 'lr'}, 'body': 0, **{f'arm-{a}-{s}': z for a, z in (('lower', .9), ('upper', 1)) for s in 'lr'}}
ZH = {'head': 0, 'eyes-open': 1, 'eyes-closed': 1, 'beanie': 2, **{f'gill-{s}{i}': -1 for s in 'lr' for i in (1, 2, 3)}}
def over(a, b): x = b[..., 3:].astype(np.float32) / 255; o = a.astype(np.float32); o[..., :3] = o[..., :3] * (1 - x) + b[..., :3] * x; o[..., 3:] = np.maximum(o[..., 3:], b[..., 3:]); return o
def build(who):
    n = K.GROUP[who]; A.LEVEL = n; K.use(who); S = A.SHAPES[n]; P, _ = A.pieces(n, None, lambda b, n_, S_: K.clothes(who, b, n_, S_)); out = {k: dict(im=v[0], x=v[1], y=v[2], z=Z[k], head=False) for k, v in P.items()}; ext = {}
    if n == 1: hd, tail = K.heads(who), None
    else: hd, ext = K.heads2(who); e2, (t, _) = K.extras(who, S); ext.update(e2); hd['tail'] = (t, None); tail = True
    for k, (p, _) in hd.items(): out[k] = dict(im=p.out(), x=p.x0, y=p.y0, z=ZH.get(k, -5), head=k in HEAD)
    if who == 'zig': o = out['body']; im, x, y = o['im'], o['x'], o['y']; s = A.Part(x - 160, y - 60, x + im.shape[1] + 160, y + im.shape[0]); K.shell(s, n, S); big = np.zeros(s.o.shape, np.uint8); big[60:, 160:-160] = im; o.update(im=np.clip(over(s.o, big), 0, 255).astype(np.uint8), x=x - 160, y=y - 60)
    for k, e in ext.items(): root = e['parent']; hd_ = root in HEAD; out[k] = dict(im=e['p'].out(), x=e['p'].x0, y=e['p'].y0, z=e['z'] + (2 if root == 'beanie' else -5 if root.startswith('tail') else 0), head=hd_, extra=dict(parent=root, joint=[float(v) for v in e['joint']], z=e['z'], hang=e['hang']))
    f = cutf(B['frames']['palm']); L = f[..., :3].astype(np.float32) @ np.array([.3, .59, .11], np.float32); L = L / max(1, np.median(L[f[..., 3] > 200])); g = cv2.resize(np.dstack([np.clip(L * c, 0, 255) for c in A.SKIN] + [f[..., 3]]).astype(np.uint8), None, fx=2 * 2.3 / B['scale'], fy=2 * 2.3 / B['scale'], interpolation=cv2.INTER_CUBIC) if False else np.dstack([np.clip(L * c, 0, 255) for c in A.SKIN] + [f[..., 3]]).astype(np.uint8)
    out['palm'] = dict(im=cv2.resize(g, None, fx=2, fy=2, interpolation=cv2.INTER_CUBIC), x=0, y=0, z=0, head=False, hidden=True)
    if n > 1: # 활짝 편 손: 손가락 셋과 엄지가 또렷하다
        q = A.Part(0, 0, 320, 400); [q.lay(q.tube(a_, b_, w1, w2), A.SKIN, 11, .22) for a_, b_, w1, w2 in (((86, 296), (34, 212), 54, 44), ((112, 236), (74, 104), 56, 46), ((162, 226), (164, 66), 58, 48), ((212, 236), (252, 112), 56, 46))]; q.lay(q.tube((160, 300), (160, 366), 96, 84), A.SKIN, 12, 0); q.lay(q.poly(K.ell(160, 276, 88, 80)), A.SKIN, 14, .12); out['palm'].update(im=q.out())
    if n > 2: # 셋째 무리의 손은 말을 한다: 가리킴 · 쥠 · 느슨히 폄. 손목 자리는 활짝 편 손과 같다
        t_ = lambda q, *L: [q.lay(q.tube(a_, b_, w1, w2), A.SKIN, 11, .26) for a_, b_, w1, w2 in L]; base = lambda q: (q.lay(q.tube((160, 300), (160, 366), 90, 78), A.SKIN, 12, 0), q.lay(q.poly(K.ell(160, 268, 78, 76)), A.SKIN, 14, .12))
        q = A.Part(0, 0, 320, 400); t_(q, ((206, 226), (214, 60), 54, 42)); base(q); t_(q, ((100, 236), (96, 196), 52, 48), ((144, 226), (142, 184), 54, 50), ((106, 292), (168, 262), 48, 40)); out['hand-point'] = dict(im=q.out(), x=0, y=0, z=0, head=False, hidden=True)
        q = A.Part(0, 0, 320, 400); base(q); t_(q, ((98, 244), (96, 206), 52, 50), ((140, 236), (140, 192), 54, 52), ((184, 238), (186, 194), 54, 52), ((222, 250), (224, 212), 48, 46), ((92, 296), (178, 272), 52, 42)); out['hand-fist'] = dict(im=q.out(), x=0, y=0, z=0, head=False, hidden=True)
        q = A.Part(0, 0, 320, 400); t_(q, ((92, 290), (44, 236), 50, 40), ((118, 236), (98, 128), 52, 42), ((164, 226), (174, 104), 54, 44), ((208, 238), (238, 146), 52, 42)); base(q); out['hand-soft'] = dict(im=q.out(), x=0, y=0, z=0, head=False, hidden=True)
    K.use(None); A.LEVEL = 2; return out
def pip(): return {q: dict(im=cv2.resize(cutf(B['frames'][q]), None, fx=1 / RIG['scale'], fy=1 / RIG['scale'], interpolation=cv2.INTER_CUBIC), x=RIG['parts'][q]['center'][0] + RIG['parts'][q]['off'][0] - B['frames'][q]['w'] / RIG['scale'] / 2, y=RIG['parts'][q]['center'][1] + RIG['parts'][q]['off'][1] - B['frames'][q]['h'] / RIG['scale'] / 2, z=ZH.get(q, Z.get(q, 0)), head=q in HEAD) for q in RIG['parts']}
def mouth(kind='mouthSmile', flip=False): m = cutf(B['frames'][kind]); z = (1.75 if kind == 'mouthOpen' else 1.6) / B['scale']; m = cv2.resize(m, None, fx=z, fy=z, interpolation=cv2.INTER_CUBIC); return m[::-1] if flip else m
def figure(ps, n, k=.36, w=620, h=900, face=None, only_head=False, mdy=0):
    S = A.SHAPES[n]; cv = Image.new('RGBA', (w, h)); a = S['a'] if n > 1 else 1; ny = S['neck'] + (18 if n > 1 else 0); ox, oy = (966 - w / 2 / k, 1806 - (h - 12) / k) if not only_head else (966 - w / 2 / k, ny + (720 - 1024) * a - h / 2 / k); f = {'eyes': 'eyes-open', 'mouth': 'mouthSmile', 'flip': False, 'brow': 0, 'tilt': 0, 'size': 1, **(face or {})}
    def put(im, x, y, z=1, rot=0):
        im = Image.fromarray(im); im = im.resize((max(1, round(im.width * k * z)), max(1, round(im.height * k * z))), Image.LANCZOS); X, Y = (x - ox) * k, (y - oy) * k
        if rot: c = (X + im.width / 2, Y + im.height / 2); im = im.rotate(-np.degrees(rot), Image.BICUBIC, expand=True); X, Y = c[0] - im.width / 2, c[1] - im.height / 2
        L = Image.new('RGBA', cv.size); L.paste(im, (round(X), round(Y))); cv.alpha_composite(L)
    eyes = {q for q in ps if q.startswith('eyes')}; ps = {q: v for q, v in ps.items() if not v.get('hidden')}; dy_ = 0; bodyq = sorted((q for q in ps if not ps[q]['head']), key=lambda q: ps[q]['z']); headq = sorted((q for q in ps if ps[q]['head'] and (q not in eyes or q == (f['eyes'] if f['eyes'] in ps else 'eyes-open'))), key=lambda q: ps[q]['z'])
    H = lambda im, x, y, r=0, dy=0, s=1: put(im, 966 + (x - 966) * a - im.shape[1] * a * (s - 1) / 2, ny + (y + dy - 1024) * a - im.shape[0] * a * (s - 1) / 2, a * s, r)
    def heads():
        done = False
        for q in headq:
            p = ps[q]
            if p['z'] > 1 and not done: m = mouth(f['mouth'], f['flip']); H(m, 966 - m.shape[1] / 2, 838 + mdy - m.shape[0] / 2 + (14 if f['mouth'] == 'mouthOpen' else 0)); done = True
            if q.startswith('brow'): d = -1 if q.endswith('l') else 1; H(p['im'], p['x'], p['y'], f['tilt'] * d, f['brow'])
            elif q in eyes: H(p['im'], p['x'], p['y'], 0, 0, f['size'])
            else: H(p['im'], p['x'], p['y'])
        if not done: m = mouth(f['mouth'], f['flip']); H(m, 966 - m.shape[1] / 2, 838 + mdy - m.shape[0] / 2)
    if only_head: 
        for q in [x for x in headq if ps[x]['z'] < 0]: pass
        heads(); return cv
    hz = False
    for q in bodyq:
        if ps[q]['z'] >= 2 and not hz: pass
        put(ps[q]['im'], ps[q]['x'], ps[q]['y'])
    heads(); return cv
def pack(who, ps, out):
    q = []
    for k, p in ps.items(): im = cv2.resize(p['im'], None, fx=Q, fy=Q, interpolation=cv2.INTER_AREA); ys, xs = np.where(im[..., 3] > 8); x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1; q.append((k, im[y0:y1, x0:x1], p['x'] + (x0 + x1) / 2 / Q, p['y'] + (y0 + y1) / 2 / Q))
    q.sort(key=lambda t: -t[1].shape[0]); W = 1400 if K.GROUP[who] > 1 else 1100; X = Y = row = 0; fr = {}; pl = []
    for k, im, cx, cy in q:
        if X + im.shape[1] > W: X, Y, row = 0, Y + row + 4, 0
        pl.append((im, X, Y)); fr[k] = {'x': X, 'y': Y, 'w': int(im.shape[1]), 'h': int(im.shape[0]), 'cx': round(float(cx), 1), 'cy': round(float(cy), 1), **({'extra': ps[k]['extra']} if 'extra' in ps[k] else {})}; X += im.shape[1] + 4; row = max(row, im.shape[0])
    S = np.zeros((Y + row, W, 4), np.uint8)
    for im, X, Y in pl: S[Y:Y + im.shape[0], X:X + im.shape[1]] = im
    S[S[..., 3] < 3] = 0; Image.fromarray(S).save(f'{PUB}/papercut/grow/cast-{who}.webp', quality=88, method=3); out[who] = {'group': K.GROUP[who], 'mouth': K.MOUTH_DY.get(who, 0), 'top': list(K.PAL[who]['GOLD']), 'frames': fr}; print(who, 'pieces', len(ps) + 2, S.shape)
FACES = [('smile', {}), ('happy', dict(mouth='mouthOpen')), ('sleepy', dict(eyes='eyes-closed', mouth='mouthChew')), ('oh', dict(mouth='mouthChew')), ('surprised', dict(mouth='mouthOpen', brow=-46, size=1.26)), ('laugh', dict(eyes='eyes-happy', mouth='mouthOpen', brow=-22)), ('sad', dict(flip=True, tilt=.5, brow=2, size=.94)), ('think', dict(eyes='eyes-half', mouth='mouthChew', tilt=.16, brow=-16)), ('proud', dict(eyes='eyes-happy', brow=-10)), ('brave', dict(tilt=-.34, brow=8)), ('calm', dict(eyes='eyes-half')), ('whisper', dict(mouth='mouthChew', brow=-18, tilt=.14))]
INFO = {'tug': ('Tug', 'brave', 'cool', ['two curled horns', 'one red feather', 'thick brows', 'cream muzzle'], 'Tug / Bam / Zap', 'jumps big, tries first', 'ram'), 'fen': ('Fen', 'calm', 'cool', ['branch antlers', 'two-leaf sprout', 'half lids', 'three brow spots'], 'Fen / Sol / Nib', 'looks first, moves small', 'deer'), 'zig': ('Zig', 'playful', 'cute', ['ringed shell and tail', 'pinwheel', 'big round eyes', 'pointed ears'], 'Zig / Jig / Bop', 'spins, ends with a joke', 'armadillo'), 'bix': ('Bix', 'curious', 'cute', ['long soft snout', 'goggles on the brow', 'pale cheek patches', 'cream-edged ears'], 'Bix / Tam / Dob', 'sniffs, leans in, points', 'tapir'), 'ren': ('Ren', 'calm', 'cool', ['rosette spots', 'star on the brow band', 'teal almond eyes', 'three-part ringed tail'], 'Ren / Lux / Vel', 'tells with the whole body', 'snow leopard')}
INFO.update(K.M.INFO)
def sheet(who, ps):
    t, n = INFO[who], K.GROUP[who]; W, H = 1980, 1160; im = Image.new('RGB', (W, H), (246, 240, 226)); d = ImageDraw.Draw(im); gy = 1010; k = .39 if who == 'wim' else .44; S = A.SHAPES[n]; Y = lambda y: gy - (1800 - y) * k
    dome, chin = (235, 990) if n == 1 else (S['chin'] - 755 * S['a'], S['chin'])
    for y, s in ((dome, 'head top'), (chin, 'chin'), (S['hip'], 'hip'), (S['knee'], 'knee'), (1800, 'ground')): d.line([(30, Y(y)), (840, Y(y))], fill=(206, 190, 160), width=2); d.text((34, Y(y) - 22), s, font=FONT(15), fill=(150, 128, 94))
    d.ellipse([270, gy - 14, 590, gy + 16], fill=(224, 212, 188)); g = figure(ps, n, k=k, w=800, h=1010, mdy=K.MOUTH_DY.get(who, 0)); im.paste(g, (30, gy - 998), g); d.text((330, gy + 40), f'group {n}   head : body = 1 : {[0, "1", "1.52", "2.4"][n]}   pieces {len(ps) + 2}', font=FONT(19), fill=(70, 56, 40))
    s = figure(ps, n, k=.2, w=420, h=470); im.paste(Image.new('RGBA', s.size, (52, 40, 34, 255)), (800, 560), s.split()[3]); d.text((950, 1050), 'silhouette', font=FONT(17), fill=(70, 56, 40))
    for i, (nm, f) in enumerate(FACES[:4 * n]): g = figure(ps, n, k=.17 if n > 1 else .125 if who == 'tug' else .15, w=190, h=170, face=f, only_head=True, mdy=K.MOUTH_DY.get(who, 0)); x, y = 860 + (i % 4) * 172, 40 + i // 4 * 178; im.paste(g, (x - 10, y), g); d.text((x + 60, y + 156), nm, font=FONT(13, False), fill=(110, 90, 64))
    X = 1590; d.text((X, 34), t[0], font=FONT(50), fill=(70, 56, 40)); d.text((X, 100), f'{t[6]} - {t[1]} - {t[2]}\n{t[5]}\nnames: {t[4]}', font=FONT(18, False), fill=(70, 56, 40), spacing=8); d.text((X, 196), 'anchors (never change)', font=FONT(19), fill=(200, 80, 70)); d.text((X, 226), '\n'.join('- ' + s for s in t[3]), font=FONT(18, False), fill=(70, 56, 40), spacing=8); P = K.PAL[who]
    for i, (a_, b_) in enumerate((('body', 'SKIN'), ('body dark', 'SKIN2'), ('top', 'GOLD'), ('trousers', 'NAVY'), ('shoes', 'GREEN'), ('trim', 'CREAM'))[:4 if n == 1 else 6]): y = 356 + i * 44; d.rounded_rectangle([X, y, X + 50, y + 34], 9, fill=P[b_], outline=(150, 130, 100)); d.text((X + 62, y + 7), f'{a_}  #%02X%02X%02X' % P[b_], font=FONT(16, False), fill=(70, 56, 40))
    ext = [q for q in ps if 'extra' in ps[q]]
    if ext: d.text((1290, 640), 'extra pieces that move by themselves' , font=FONT(17), fill=(70, 56, 40)); [d.text((1290 + (i % 3) * 220, 674 + i // 3 * 28), '- ' + q, font=FONT(16, False), fill=(70, 56, 40)) for i, q in enumerate(ext)]
    im.save(f'{DOC}/cast-{who}.jpg', quality=90)
WD = {'pip': 450, 'tug': 550, 'fen': 440, 'zig': 460, 'bix': 390, 'ren': 420, 'rok': 430, 'kol': 520, 'jot': 520, 'lum': 560, 'vox': 560, 'wim': 560}
def main():
    path = f'{MOT}/grow/cast.json'; out = json.load(open(path)) if ONLY and os.path.exists(path) else {}; al = {'pip': (pip(), 1)}
    for who in K.GROUP:
        f = f'{CACHE}/{who}.npy'
        if ONLY and who not in ONLY and os.path.exists(f): ps = np.load(f, allow_pickle=True).item()
        else: ps = build(who); np.save(f, ps, allow_pickle=True); pack(who, ps, out); sheet(who, ps)
        al[who] = (ps, K.GROUP[who])
    out = {k: v for k, v in out.items() if k in K.GROUP}; json.dump(out, open(path, 'w'), separators=(',', ':'))
    rows = [[w for w in al if al[w][1] == g] for g in (1, 2, 3)]; RW = max(sum(WD.get(w, 400) for w in r) for r in rows) + 60; RH = (760, 800, 900); im = Image.new('RGB', (RW, sum(RH)), (220, 235, 200)); d = ImageDraw.Draw(im); y0 = 0 # 무리마다 한 줄, 아래로 갈수록 높은 수준
    for g, r in enumerate(rows):
        y0 += RH[g]; x = (RW - sum(WD.get(w, 400) for w in r)) // 2
        for w in r: ps, n = al[w]; f = figure(ps, n, k=.33, w=800, h=880, mdy=K.MOUTH_DY.get(w, 0)); c = x + WD.get(w, 400) // 2; d.ellipse([c - 120, y0 - 82, c + 120, y0 - 58], fill=(188, 208, 164)); im.paste(f, (c - 400, y0 - 934), f); d.text((c - 24, y0 - 48), 'Pip' if w == 'pip' else INFO[w][0], font=FONT(26), fill=(70, 56, 40)); x += WD.get(w, 400)
    im.save(f'{DOC}/cast-groups.jpg', quality=90)
if __name__ == '__main__': main()
# 끝으로 표(cast.json)와 그림이 맞는지 본다. 둘을 따로 돌리면 어긋날 수 있다
import json as _j; from PIL import Image as _I
for _k, _v in _j.load(open(f'{sys.argv[2]}/grow/cast.json')).items():
    _a = np.pad(np.array(_I.open(f'{sys.argv[1]}/papercut/grow/cast-{_k}.webp').convert('RGBA'))[..., 3], 1)
    for _n, _f in _v['frames'].items():
        x, y, w, h = _f['x'], _f['y'], _f['w'], _f['h']; edge = [_a[y + 1:y + h + 1, x], _a[y + 1:y + h + 1, x + w + 1], _a[y, x + 1:x + w + 1], _a[y + h + 1, x + 1:x + w + 1]]
        if max(int(e.max()) for e in edge) > 60: sys.exit(f'{_k}/{_n}: cast.json 과 그림이 어긋났다. {_k} 를 다시 짓는다')
