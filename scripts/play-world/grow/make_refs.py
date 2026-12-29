# make_refs.py <public/kids> <motion 폴더> <시트를 둘 폴더> [이름 …] — 쪽 그림을 그리는 쪽이 그림 생성기에 넣을 참조 그림(캐릭터마다 넷, 긴 쪽 2048).
#   ref-<이름>-turn   앞 · 반측면 · 옆 · 뒤      ref-<이름>-faces  표정 전부(차례는 make_cast 의 FACES)
#   ref-<이름>-poses  걷기 · 뛰기 · 앉기 · 들기 / 가리키기 · 읽기 · 놀람 · 기쁨      ref-<이름>-parts  손 · 신발 · 소품 가까이와 색 조각
# 그림 안에 글자를 넣지 않는다: 생성기가 따라 그린다. 무엇이 무엇인지는 기준서에 적는다.
import sys, os, json, math, numpy as np, cv2
from PIL import Image
sys.argv, ARGS = [sys.argv[0], *sys.argv[1:4]], sys.argv[4:]
import make_cast as MC, cast_art as K, cast_views as V, stage_art as A
from cast_more import P, O, L
PUB, MOT, DOC = sys.argv[1:4]; ST = json.load(open(f'{MOT}/grow/stages.json')); J1 = MC.RIG['parts']; PAPER = np.array([238, 234, 224], np.float32)
def over(dst, src): a = src[..., 3:].astype(np.float32) / 255; dst[..., :3] = dst[..., :3] * (1 - a) + src[..., :3] * a; dst[..., 3:] = np.maximum(dst[..., 3:], src[..., 3:]); return dst
W, H, OX, OY = 2100, 2420, -80, -440 # 옆모습(cast_views.Sheet)과 같은 판
def rot(x, y, deg): c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg)); return np.array([[c, -s, x - c * x + s * y], [s, c, y - s * x - c * y], [0, 0, 1.]])
def shiftm(dx, dy): return np.array([[1, 0, dx], [0, 1, dy], [0, 0, 1.]])
def stamp(cv, im, M):
    """미리 곱한 알파로 돌려 얹는다. M: 그림 화소 → 판"""
    M = (shiftm(-OX, -OY) @ M)[:2].astype(np.float32); h, w = im.shape[:2]; q = (M @ np.array([[0, w, 0, w], [0, 0, h, h], [1, 1, 1, 1.]])); x0, y0 = np.floor(q.min(1)).astype(int) - 2; x1, y1 = np.ceil(q.max(1)).astype(int) + 2; x0, y0, x1, y1 = max(0, x0), max(0, y0), min(W, x1), min(H, y1)
    if x1 <= x0 or y1 <= y0: return
    M = M.copy(); M[:, 2] -= (x0, y0); a = im[..., 3:].astype(np.float32) / 255; o = cv2.warpAffine(np.dstack([im[..., :3] * a, a * 255]).astype(np.float32), M, (x1 - x0, y1 - y0), flags=cv2.INTER_AREA if abs(np.linalg.det(M[:, :2])) < .8 else cv2.INTER_CUBIC); al = np.clip(o[..., 3:] / 255, 0, 1); d = cv[y0:y1, x0:x1]; d[..., :3] = d[..., :3] * (1 - al) + np.clip(o[..., :3], 0, 255); d[..., 3:] = np.maximum(d[..., 3:], al * 255) # cv 도 미리 곱한 값
def reach(S, side, tx, ty, bend):
    s, e, h = (np.array(v, float) for v in (S['joint'][f'arm-upper-{side}'], S['joint'][f'arm-lower-{side}'], S['hand'][side])); a, b = np.hypot(*(e - s)), np.hypot(*(h - e)); d = min(a + b - .01, max(abs(a - b) + .01, math.hypot(tx - s[0], ty - s[1]))); at = math.atan2(ty - s[1], tx - s[0]); i1 = math.acos((a * a + d * d - b * b) / (2 * a * d)); i2 = math.acos((a * a + b * b - d * d) / (2 * a * b)); u = at + bend * i1; l = u - bend * (math.pi - i2); u0 = math.atan2(*(e - s)[::-1]); l0 = math.atan2(*(h - e)[::-1]); return math.degrees(u - u0), math.degrees((l - l0) - (u - u0))
def draw(who, ps, rots={}, face=None, turn=0., root=0., up=0., front=(), props=(), drop=()):
    """관절을 돌려 한 장(앱의 관절과 같은 이름 · 같은 부모). turn 은 반측면(0 앞 ~ 1)"""
    n = K.GROUP[who]; S = ST[str(n)]; f = {'eyes': 'eyes-open', 'mouth': 'mouthSmile', 'flip': False, 'brow': 0, 'tilt': 0, 'size': 1, **(face or {})}; ex = {k: v['extra'] for k, v in ps.items() if 'extra' in v}; nz, a = S['neck'] + 18, S['head']
    HB = np.array([[a, 0, 966 - 966 * a], [0, a, nz - 1024 * a], [0, 0, 1.]]) # 머리 판 → 몸 판
    par = lambda k: ex[k]['parent'] if k in ex else {'arm-lower-l': 'arm-upper-l', 'arm-lower-r': 'arm-upper-r', 'leg-lower-l': 'leg-upper-l', 'leg-lower-r': 'leg-upper-r', 'body': None}.get(k, 'head' if k in MC.HEAD and k != 'head' else 'body')
    ishead = lambda k: ps[k]['head'] if k in ps else k == 'head'
    def joint(k): return ex[k]['joint'] if k in ex else (J1[k]['joint'] if k in MC.HEAD and k != 'head' else (966, 1024) if k == 'head' else S['joint'][k])
    def mat(k): # 부모부터 차례로
        up_ = par(k); base = mat(up_) if up_ else shiftm(0, -up) @ rot(963, S['hip'], root); r = rots.get(k, 0)
        if k == 'head': return base @ HB @ rot(966, 1024, r)
        x, y = joint(k); return base @ rot(x, y, r)
    eyes = {q for q in ps if q.startswith('eyes')}; use = f['eyes'] if f['eyes'] in ps else 'eyes-open'; items = []
    for k, p in ps.items():
        if p.get('hidden') or k in drop or (k in eyes and k != use): continue
        items.append((60 + p['z'] if p['head'] else p['z'] + (50 if any(k.endswith(x) or k.startswith(x) for x in front) else 0), k))
    items.sort(key=lambda t: t[0]); back, bod, hb, hf, far, near, low = (np.zeros((H, W, 4), np.float32) for _ in range(7)); dy = K.MOUTH_DY.get(who, 0); done = False; m = MC.mouth(f['mouth'], f['flip'])
    def put_mouth(): stamp(hf, m, mat('head') @ shiftm(966 - m.shape[1] / 2, 838 + dy - m.shape[0] / 2 + (14 if f['mouth'] == 'mouthOpen' else 0)))
    held = list(props)
    for z, k in items:
        if held and z >= 40: [stamp(bod, im, mat('body') @ at_) for im, at_ in held]; held = [] # 든 것은 옷 위, 팔 아래
        p = ps[k]; M = mat(k) @ shiftm(p['x'], p['y'])
        if p['head']:
            if p['z'] > 1 and not done: put_mouth(); done = True
            if k.startswith('brow'): d = -1 if k.endswith('l') else 1; x, y = joint(k); M = mat('head') @ shiftm(0, f['brow']) @ rot(x, y, math.degrees(f['tilt'] * d)) @ shiftm(p['x'], p['y'])
            if k in eyes: s = f['size']; M = mat('head') @ np.array([[s, 0, 966 * (1 - s)], [0, s, 738 * (1 - s)], [0, 0, 1.]]) @ shiftm(p['x'], p['y'])
            stamp(hb if p['z'] < 0 else hf, p['im'], M)
        else:
            q = back if p['z'] < -4.5 else bod
            if k.startswith('leg'): q, M = low, shiftm((-34 if k.endswith('r') else 26) * turn, (-7 if k.endswith('r') else 0) * turn) @ M
            elif k.startswith('arm') and turn: q, M = (far if k.endswith('r') and not front else near), shiftm((-40 if k.endswith('r') else 30) * turn, 0) @ M
            stamp(q, p['im'], M)
    if not done: put_mouth()
    if turn: # 반측면: 얼굴과 몸통의 무늬는 가는 쪽으로 밀려 먼 쪽이 좁아지고, 윤곽은 그대로다. 팔다리는 겹치는 쪽으로 옮긴다
        def slide(L_, cx, r, d): x = np.arange(W, dtype=np.float32); u = np.clip((x + OX - cx) / r, -1, 1); src = x - d * np.maximum(0, np.cos(u * np.pi / 2)) ** 1.2; return cv2.remap(L_, np.repeat(src[None].astype(np.float32), H, 0), np.repeat(np.arange(H, dtype=np.float32)[:, None], W, 1), cv2.INTER_CUBIC, borderValue=0)
        hf = slide(hf, 966, 372 * a, 78 * turn); bod = slide(bod, 963, 210, 52 * turn); hb = cv2.warpAffine(hb, np.float32([[.97, 0, (966 - OX) * .03 - 16 * turn], [0, 1, 0]]), (W, H)); back = cv2.warpAffine(back, np.float32([[1, 0, -46 * turn], [0, 1, 0]]), (W, H))
    out = np.zeros((H, W, 4), np.float32)
    for L_ in (back, far, low, bod, near, hb, hf): L_ = np.clip(L_, 0, 255); al = L_[..., 3:] / 255; out[..., :3] = out[..., :3] * (1 - al) + L_[..., :3]; out[..., 3:] = np.maximum(out[..., 3:], L_[..., 3:])
    al = out[..., 3:] / 255; return np.dstack([out[..., :3] / np.maximum(al, 1e-3), out[..., 3:]]).clip(0, 255).astype(np.uint8)
def crop(im, pad=10): ys, xs = np.where(im[..., 3] > 10); return im[max(0, ys.min() - pad):ys.max() + pad, max(0, xs.min() - pad):xs.max() + pad]
def lay(page, im, cx, base, k, shade=True):
    """발을 base 에 맞춰 얹는다. im 은 판 크기 그대로"""
    ys, xs = np.where(im[..., 3] > 10); im = im[ys.min():ys.max() + 1, xs.min():xs.max() + 1]; foot = (ys.max() + OY); im = cv2.resize(im, None, fx=k, fy=k, interpolation=cv2.INTER_AREA); x, y = round(cx - im.shape[1] / 2), round(base - (1806 - foot) * k - im.shape[0])
    if shade: s = np.zeros(page.shape[:2], np.float32); cv2.ellipse(s, (round(cx), round(base)), (round(250 * k), round(30 * k)), 0, 0, 360, 1., -1); page *= (1 - .16 * cv2.GaussianBlur(s, (0, 0), 6))[..., None]
    x0, y0 = max(0, x), max(0, y); q = im[y0 - y:, x0 - x:]; h, w = min(q.shape[0], page.shape[0] - y0), min(q.shape[1], page.shape[1] - x0); a = q[:h, :w, 3:].astype(np.float32) / 255; page[y0:y0 + h, x0:x0 + w] = page[y0:y0 + h, x0:x0 + w] * (1 - a) + q[:h, :w, :3] * a
def paper(w, h): return np.tile(PAPER, (h, w, 1)).astype(np.float32)
def save(page, name): Image.fromarray(np.clip(page, 0, 255).astype(np.uint8)).save(f'{DOC}/{name}.jpg', quality=93); print(name, page.shape[1], page.shape[0])
def crate():
    p = A.Part(0, 0, 420, 330); w, d = (206, 156, 96), (170, 120, 70); [p.lay(p.poly([(16, y), (404, y), (404, y + 84), (16, y + 84)]), w if i % 2 else (216, 168, 106), 12, .4) for i, y in enumerate((30, 116, 202))]; [p.lay(p.poly([(x, 22), (x + 52, 22), (x + 52, 296), (x, 296)]), d, 12, .5) for x in (12, 356)]; [O(p, x, y, 8, 8, (240, 214, 160), 4, .3) for x in (38, 382) for y in (72, 158, 244)]; return p.out()
def refs(who):
    n = K.GROUP[who]; S = ST[str(n)]; ps = np.load(f'{MC.CACHE}/{who}.npy', allow_pickle=True).item(); F = dict(MC.FACES); side, back = V.VIEWS[who]; k = .47 if n == 3 else .52; nk, hp = S['neck'], S['hip']
    page = paper(2048, 1240); view = {'side': side(), 'walk': side('walk'), 'run': side('run'), 'back': back()}
    for i, im in enumerate((draw(who, ps), draw(who, ps, turn=1.), view['side'], view['back'])): lay(page, im, 270 + i * 503, 1180, k)
    save(page, f'ref-{who}-turn')
    A.LEVEL = n; box = crate(); book = np.array(Image.open(f'{PUB}/papercut/prop-openbook.webp').convert('RGBA')); bk = 560 / book.shape[1]; two = lambda l, r: {'arm-upper-l': l[0], 'arm-lower-l': l[1], 'arm-upper-r': r[0], 'arm-lower-r': r[1]}; C = 963; mid = nk + (hp - nk) * .55
    legs = lambda u, l: {'leg-upper-l': u, 'leg-upper-r': -u, 'leg-lower-l': -l, 'leg-lower-r': l}
    low_ = {q: ({**v, 'im': cv2.resize(v['im'], None, fx=1, fy=.6, interpolation=cv2.INTER_AREA)} if q == 'cloak' else v) for q, v in ps.items()} # 앉으면 망토가 접힌다
    sit = draw(who, low_, {**legs(74, 8), **two(reach(S, 'l', C - 130, hp + 16, 1), reach(S, 'r', C + 130, hp + 16, -1)), 'tail': 12}, up=-(1800 - hp - 130))
    carry = draw(who, ps, {**two(reach(S, 'l', C - 176, mid + 74, 1), reach(S, 'r', C + 176, mid + 74, -1)), 'head': -2}, F['happy'], front=('arm-',), props=[(box, shiftm(C - 210, mid - 170))])
    point = draw(who, ps, {'arm-upper-r': -84, 'arm-lower-r': -6, 'head': 4}, F['oh'], turn=.5, front=('arm-upper-r', 'arm-lower-r')); read = draw(who, ps, {**two(reach(S, 'l', C - 196, mid + 60, 1), reach(S, 'r', C + 196, mid + 60, -1)), 'head': 3}, F['smile'], front=('arm-',), props=[(book, shiftm(C - 280, mid - book.shape[0] * bk * .55) @ np.diag([bk, bk, 1.]))])
    wow = draw(who, ps, {'arm-upper-l': 58, 'arm-lower-l': 74, 'arm-upper-r': -58, 'arm-lower-r': -74, **legs(7, -4)}, F['surprised'], front=('arm-',)); joy = draw(who, ps, {'arm-upper-l': 122, 'arm-lower-l': 16, 'arm-upper-r': -122, 'arm-lower-r': -16, **legs(20, 34), 'head': -4, 'tail': -16}, F['laugh'], up=170, front=('arm-',))
    page = paper(2048, 2048); k = .385 if n == 3 else .42
    for i, im in enumerate((view['walk'], view['run'], sit, carry, point, read, wow, joy)): lay(page, im, 270 + i % 4 * 503, 985 + i // 4 * 1010, k)
    save(page, f'ref-{who}-poses')
    names = MC.FACES[:4 * n]; cols = 4; cell = 512; page = paper(cols * cell, len(names) // cols * 470); hk = .5
    for i, (_, f) in enumerate(names):
        im = draw(who, {q: v for q, v in ps.items() if v['head']}, face=f); im = im[:, :]; ys = np.where(im[..., 3] > 10)[0]; c = crop(im, 0); kk = min(470 / c.shape[1], 440 / c.shape[0]); c = cv2.resize(c, None, fx=kk, fy=kk, interpolation=cv2.INTER_AREA); x, y = i % cols * cell + (cell - c.shape[1]) // 2, i // cols * 470 + (470 - c.shape[0]) // 2; a = c[..., 3:] / 255.; page[y:y + c.shape[0], x:x + c.shape[1]] = page[y:y + c.shape[0], x:x + c.shape[1]] * (1 - a) + c[..., :3] * a
    save(page, f'ref-{who}-faces')
    K.use(who); E = {q: v['im'] for q, v in ps.items()}; sheet = side(); arm = cv2.flip(E['arm-lower-r'], 1); own = {'bix': ['glass', 'scarf', 'maps', 'snout'], 'ren': ['tale', 'quill', 'sash-1', 'clasp', 'cape-l', 'tail-3']}[who]; list_ = [E['arm-lower-l'], E['palm'], E['leg-lower-r'], E['beanie'], *[E[o] for o in own]]; page = paper(2048, 1440)
    for i, im in enumerate(list_): c = crop(im, 2); kk = min(450 / c.shape[1], 420 / c.shape[0]); c = cv2.resize(c, None, fx=kk, fy=kk, interpolation=cv2.INTER_AREA if kk < 1 else cv2.INTER_CUBIC); cw = 2048 // 5 if len(list_) > 8 else 512; x, y = i % (2048 // cw) * cw + (cw - c.shape[1]) // 2, i // (2048 // cw) * 480 + (480 - c.shape[0]) // 2 + 10; x = max(0, x); c = c[:, :2048 - x]; a = c[..., 3:] / 255.; page[y:y + c.shape[0], x:x + c.shape[1]] = page[y:y + c.shape[0], x:x + c.shape[1]] * (1 - a) + c[..., :3] * a
    cols_ = [K.PAL[who][q] for q in ('SKIN', 'SKIN2', 'GOLD', 'NAVY', 'GREEN', 'CREAM')] + {'bix': [(112, 126, 76), (222, 110, 54), (64, 132, 132), (226, 178, 84)], 'ren': [(62, 58, 112), (92, 82, 112), (36, 126, 120), (240, 200, 104)]}[who]
    for i, c in enumerate(cols_): x = 40 + i * 198; cv2.rectangle(page, (x, 1090), (x + 178, 1400), c, -1)
    save(page, f'ref-{who}-parts'); K.use(None); return cols_
if __name__ == '__main__':
    for w in ARGS or ['bix', 'ren']: print(w, ' '.join('#%02X%02X%02X' % tuple(c) for c in refs(w)))
