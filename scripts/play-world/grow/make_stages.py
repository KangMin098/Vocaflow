# make_stages.py <public/kids> <motion 폴더> <옆모습 원본 시트(pip-sheet-walk-jump.r3)> <정본 시트를 둘 폴더>
# 단계 2 · 3 핍 한 벌: 관절 조각(pip-N-atlas.webp · grow/stages.json), 걷기 16칸 · 앉기 · 자세 11(pip-N-*.webp), 정본 시트(pip-stage-N.jpg).
import sys, json, numpy as np, cv2, os
from PIL import Image, ImageDraw, ImageFont
import stage_art as A
from stage_art import SHAPES, Part, SKIN
PUB, MOT, SIDE, DOC = sys.argv[1:5]; OUT = f'{PUB}/papercut/grow'; B = json.load(open(f'{MOT}/body/body-atlas.json')); RIG = B['rig']; SHEET = np.array(Image.open(f'{PUB}/papercut/body/body-atlas.webp').convert('RGBA')); G = json.load(open(f'{MOT}/grow/gear-atlas.json')); GS = np.array(Image.open(f'{OUT}/gear-atlas.webp').convert('RGBA'))
def cutout(sheet, f): return sheet[f['y']:f['y'] + f['h'], f['x']:f['x'] + f['w']]
c = G['pieces']['compass']; COMPASS = cv2.resize(cutout(GS, c), None, fx=1 / G['scale'], fy=1 / G['scale'], interpolation=cv2.INTER_CUBIC)
def place(cv, im, X, k, dim=1, cast=0):
    H, W = cv.shape[:2]; P = X[:2] @ np.array([[0, im.shape[1], 0, im.shape[1]], [0, 0, im.shape[0], im.shape[0]], [1, 1, 1, 1]]); m = int(60 * k) + 6; x0, y0 = np.maximum(0, np.floor(P.min(1)) - m).astype(int); x1, y1 = min(W, int(P[0].max()) + m), min(H, int(P[1].max()) + m)
    if x1 <= x0 or y1 <= y0: return
    M = X[:2].copy(); M[:, 2] -= (x0, y0); z = np.hypot(*X[:2, 0])
    if z < .6: im = cv2.resize(im, None, fx=z * 1.2, fy=z * 1.2, interpolation=cv2.INTER_AREA); M[:, :2] /= z * 1.2
    L = cv2.warpAffine(im, M, (x1 - x0, y1 - y0), flags=cv2.INTER_LINEAR); L[..., :3] *= dim; c = cv[y0:y1, x0:x1]
    if cast: a = cv2.GaussianBlur(cv2.warpAffine(L[..., 3], np.float32([[1, 0, 6 * k], [0, 1, 18 * k]]), (x1 - x0, y1 - y0)), (0, 0), max(.6, 20 * k)) * cast; c[..., :3] *= 1 - a[..., None]
    c[:] = L + c * (1 - L[..., 3:])
R = .5 # 그리는 배율(조립 판 → 화소)
def pre(im): im = im.astype(np.float32) / 255; im[..., :3] *= im[..., 3:]; return im
def mat(x=0, y=0, r=0, sx=1, sy=1): c_, s_ = np.cos(r), np.sin(r); return np.array([[c_ * sx, -s_ * sy, x], [s_ * sx, c_ * sy, y], [0, 0, 1]], float)
class Rig:
    """앞모습 관절 핍. pose: 관절 이름 → 라디안"""
    def __init__(s, n, view='front'):
        s.n, s.S, s.view = n, SHAPES[n], view; S = s.S; s.J = {}; s.im = {}; s.parent = {}; s.z = {}; P, T = A.pieces(n, COMPASS); s.hand = T
        if view == 'back': t = A.torso(n, 'back', None); P['body'] = (t.out(), t.x0, t.y0, (963, S['hip']))
        for k, (im, x, y, j) in P.items(): s.J[k] = j; s.im[k] = (pre(cv2.resize(im, None, fx=R, fy=R, interpolation=cv2.INTER_AREA)), (x - j[0], y - j[1]), R)
        s.parent = {'body': None, 'head': 'body', 'tail': 'body', **{f'{q}-{k}': 'body' if q.endswith('upper') else f'{q[:3]}-upper-{k}' for q in ('arm-upper', 'arm-lower', 'leg-upper', 'leg-lower') for k in 'lr'}}
        s.J['head'] = (966, S['neck'] + 18); s.J['tail'] = (1128, S['hip'] + 2); s.a = S['a']
        s.order = ['tail', 'leg-lower-l', 'leg-upper-l', 'leg-lower-r', 'leg-upper-r', 'body', 'arm-lower-l', 'arm-upper-l', 'arm-lower-r', 'arm-upper-r', 'head'] if view == 'front' else ['leg-lower-l', 'leg-upper-l', 'leg-lower-r', 'leg-upper-r', 'arm-lower-l', 'arm-upper-l', 'arm-lower-r', 'arm-upper-r', 'body', 'tail', 'head']
    def world(s, pose):
        W = {}
        def w(k):
            if k in W: return W[k]
            u = s.parent[k]; j = s.J[k]; r = pose.get(k, 0); W[k] = mat(j[0] + pose.get('x', 0), j[1] + pose.get('y', 0), r + pose.get('lean', 0)) if u is None else w(u) @ mat(j[0] - s.J[u][0], j[1] - s.J[u][1], r, 1, pose.get('short', 1) if k.startswith('leg-upper') else 1); return W[k]
        for k in s.parent: w(k)
        return W
    def reach(s, pose, side, x, y, bend=None):
        bend = bend or (-1 if side == 'l' else 1); S0, E, H = (np.array(v, float) for v in (s.J[f'arm-upper-{side}'], s.J[f'arm-lower-{side}'], s.hand[f'hand-{side}'])); a, b = np.hypot(*(E - S0)), np.hypot(*(H - E)); d_ = np.array([x, y], float) - S0; d = min(a + b - .01, max(abs(a - b) + .01, np.hypot(*d_))); at = np.arctan2(d_[1], d_[0]); i1 = np.arccos((a * a + d * d - b * b) / (2 * a * d)); i2 = np.arccos((a * a + b * b - d * d) / (2 * a * b)); u = at + bend * i1; l = u - bend * (np.pi - i2); u0, l0 = np.arctan2(*(E - S0)[::-1]), np.arctan2(*(H - E)[::-1]); pose[f'arm-upper-{side}'] = u - u0; pose[f'arm-lower-{side}'] = (l - l0) - (u - u0)
    def draw(s, pose, w, h, k, ox, oy, eyes='eyes-open', mouth='mouthSmile', open_=(), extra=None):
        """조립 판 (ox, oy) 가 왼쪽 위로 오는 w×h 그림(배율 k)"""
        cv = np.zeros((h * 2, w * 2, 4), np.float32); V = np.array([[2 * k, 0, -ox * 2 * k], [0, 2 * k, -oy * 2 * k], [0, 0, 1]]); W = s.world(pose)
        def put(im, M, off, q, cast=0): 
            place(cv, im, V @ M @ np.array([[1 / q, 0, off[0]], [0, 1 / q, off[1]], [0, 0, 1]]), k, 1, cast)
        def base(name, M, k2=1.0, flip=False):
            d = RIG['parts'][name]; f = cutout(SHEET, B['frames'][name]); f = pre(f if s.view != 'back' or name != 'head' else BACKHEAD); q = RIG['scale']; hj = RIG['parts']['head']['joint']; cx, cy = d['center'][0] + d['off'][0], d['center'][1] + d['off'][1]; put(f, M @ mat(sx=s.a, sy=s.a), (cx - hj[0] - f.shape[1] / 2 / q, cy - hj[1] - f.shape[0] / 2 / q), q, .22 if name == 'beanie' else 0)
        order = list(s.order)
        for q in pose.get('front', ()): order.remove(q); order.append(q)
        for q in pose.get('behind', ()): order.remove(q); order.insert(1, q)
        for q in order:
            if q == 'head':
                for g in ('gill-l1', 'gill-l2', 'gill-l3', 'gill-r1', 'gill-r2', 'gill-r3'):
                    j = RIG['parts'][g]['joint']; hj = RIG['parts']['head']['joint']; r = pose.get('gill', 0) * (1 if '-l' in g else -1); o = np.array([j[0] - hj[0], j[1] - hj[1]]) * s.a; base(g, W['head'] @ mat(*o) @ mat(r=r) @ mat(*-o))
                if s.view == 'back': base('head', W['head']); base('beanie', W['head']); continue
                base('head', W['head']); base(eyes, W['head']); m = pre(cutout(SHEET, B['frames'][mouth])); z = (1.75 if mouth == 'mouthOpen' else 1.6) / B['scale'] * s.a; put(m, W['head'], (0 - m.shape[1] / 2 * z, (838 - 1024 + (14 if mouth == 'mouthOpen' else 0)) * s.a - m.shape[0] / 2 * z), 1 / z); base('beanie', W['head'])
            elif q == 'tail': f = pre(cutout(SHEET, B['frames']['tail'])); z = RIG['scale']; f = f[:, ::-1] if s.view == 'back' else f; put(f, W['tail'] if s.view != 'back' else W['tail'] @ mat(x=-410), ((-52 if s.view != 'back' else 0) - (0 if s.view != 'back' else f.shape[1] / z - 252), -144 - f.shape[0] / 2 / z), z, 0 if s.view != 'back' else .3)
            else:
                im, off, z = s.im[q]
                if q in open_: pass
                put(im, W[q], off, z, .3 if q.startswith('arm') or q == 'body' else 0)
                if q in open_: # 편 손: 지금 조각의 손바닥으로 덮는다
                    kd = q[-1]; p = pre(cutout(SHEET, B['frames']['palm'])); p = p if kd == 'r' else p[:, ::-1]; e = np.array(s.J[q]); hd = np.array(s.hand[f'hand-{kd}']); v = hd - e; z2 = B['scale'] / 1.62; ang = np.arctan2(v[1], v[0]) + np.pi / 2 - (np.pi if False else 0); put(p, W[q] @ mat(*(v * .84), r=ang), (-p.shape[1] / 2 / z2, -p.shape[0] * .86 / z2), z2, .2)
            if extra and q == extra[0]: extra[1](put, W)
        out = cv2.resize(cv, (w, h), interpolation=cv2.INTER_AREA); a = out[..., 3:]; out[..., :3] = np.where(a > 1e-4, out[..., :3] / np.maximum(a, 1e-4), 0); return (np.clip(out, 0, 1) * 255).astype(np.uint8), W
# 뒤통수: 볼을 지운 머리
hf = cutout(SHEET, B['frames']['head']).copy(); red = (hf[..., 0] > 235) & (hf[..., 1].astype(int) < 118) & (hf[..., 3] > 200); m = cv2.dilate(red.astype(np.uint8), np.ones((9, 9))); hf[..., :3] = cv2.inpaint(hf[..., :3], m, 9, cv2.INPAINT_TELEA); n_ = np.random.default_rng(1).standard_normal(hf.shape[:2])[..., None] * 3; hf[..., :3] = np.where(m[..., None] > 0, np.clip(hf[..., :3] + n_, 0, 255), hf[..., :3]); BACKHEAD = hf

# ── 옆모습 ──
src = np.array(Image.open(SIDE).convert('RGBA')); sh, sw = src.shape[0] // 4, src.shape[1] // 4; cell = src[3 * sh:, 3 * sw:].copy(); q = sw / 740
line = np.array([(120, 40), (640, 40), (650, 340), (612, 424), (560, 452), (500, 463), (430, 458), (384, 441), (352, 470), (300, 484), (220, 484), (150, 400)]) * q
mk = np.zeros((sh, sw), np.uint8); cv2.fillPoly(mk, [np.round(line * 16).astype(np.int32)], 255, cv2.LINE_AA, 4); al = cv2.erode(cell[..., 3], np.ones((3, 3))); hs = cell.copy(); hs[..., 3] = np.minimum(al, mk)
n_, lb, st, _ = cv2.connectedComponentsWithStats((hs[..., 3] > 30).astype(np.uint8)); hs[..., 3] = np.where(lb == 1 + np.argmax(st[1:, 4]), hs[..., 3], 0)
UP = 3; hs = cv2.resize(pre(hs), None, fx=UP, fy=UP, interpolation=cv2.INTER_CUBIC).clip(0, 1); sharp = hs + .32 * (hs - cv2.GaussianBlur(hs, (0, 0), 3)); hs[..., :3] = np.minimum(sharp[..., :3].clip(0, 1), hs[..., 3:]) # 키운 그림을 또렷하게
HS = 318 * q; HK = 755 / HS # 원본 화소 하나가 조립 판 몇
HJ = (488 * q, 452 * q) # 목이 닿는 자리
class SideRig:
    def __init__(s, n):
        S = s.S = SHAPES[n]; s.n = n; s.a = S['a']; C = 963; s.im = {}; s.J = {}
        def add(k, p, j): s.J[k] = j; s.im[k] = (pre(cv2.resize(p.out(), None, fx=R, fy=R, interpolation=cv2.INTER_AREA)), (p.x0 - j[0], p.y0 - j[1]), R)
        add('body', A.torso(n, 'side', COMPASS), (C, S['hip'])); P, T = A.pieces(n, COMPASS)
        for k in ('near', 'far'):
            for u in ('upper', 'lower'): im, x, y, j = P[f'arm-{u}-l']; s.im[f'arm-{u}-{k}'] = (pre(cv2.resize(im, None, fx=R, fy=R, interpolation=cv2.INTER_AREA)), (x - j[0], y - j[1]), R)
            e0 = np.array(P['arm-lower-l'][3]) - np.array(P['arm-upper-l'][3]); s.lean = float(np.arctan2(-e0[0], e0[1])); s.J[f'arm-upper-{k}'] = (C - 22, S['shoulder'] + 4); s.J[f'arm-lower-{k}'] = (C - 22 + e0[0], S['shoulder'] + 4 + e0[1])
            lx = C - 8; add(f'leg-upper-{k}', A.leg_upper(n, lx, S['hip'], S['knee'], 1, True), (lx, S['hip'])); add(f'leg-lower-{k}', A.leg_lower(n, lx, S['knee'], 1, True), (lx, S['knee']))
        s.J['head'] = (C + 6, S['neck'] + 4)
        s.parent = {'body': None, 'head': 'body', **{f'{q_}-upper-{k}': 'body' for q_ in ('arm', 'leg') for k in ('near', 'far')}, **{f'{q_}-lower-{k}': f'{q_}-upper-{k}' for q_ in ('arm', 'leg') for k in ('near', 'far')}}
    world = Rig.world
    def foot(s, pose): # 가장 낮은 발바닥을 땅에
        W = s.world(pose); S = s.S; L = 1800 - S['knee']; return max((W[f'leg-lower-{k}'] @ np.array([dx, L, 1]))[1] for k in ('near', 'far') for dx in (-50, 120))
    def draw(s, pose, w, h, k, ox, oy, ground=True):
        pose = dict(pose)
        if ground: pose['y'] = pose.get('y', 0) + 1800 - s.foot(pose)
        cv = np.zeros((h * 2, w * 2, 4), np.float32); V = np.array([[2 * k, 0, -ox * 2 * k], [0, 2 * k, -oy * 2 * k], [0, 0, 1]]); W = s.world(pose)
        def put(im, M, off, z, dim=1, cast=.3):
            place(cv, im, V @ M @ np.array([[1 / z, 0, off[0]], [0, 1 / z, off[1]], [0, 0, 1]]), k, dim, cast)
        for q_ in ('arm-lower-far', 'arm-upper-far', 'tail', 'leg-lower-far', 'leg-upper-far', 'leg-lower-near', 'leg-upper-near', 'body', 'arm-lower-near', 'arm-upper-near', 'head'):
            if q_ == 'tail': f = pre(cutout(SHEET, B['frames']['tail']))[:, ::-1]; z = RIG['scale']; put(f, W['body'] @ mat(-96, 6, pose.get('tail', 0)), (-f.shape[1] / z + 52, -144 - f.shape[0] / 2 / z), z)
            elif q_ == 'head': z = UP / HK / s.a; put(hs, W['head'], (-HJ[0] * UP / z, -HJ[1] * UP / z), z, 1, .25)
            else: im, off, z = s.im[q_]; put(im, W[q_], off, z, .86 if q_.endswith('far') else 1)
        out = cv2.resize(cv, (w, h), interpolation=cv2.INTER_AREA); a = out[..., 3:]; out[..., :3] = np.where(a > 1e-4, out[..., :3] / np.maximum(a, 1e-4), 0); return (np.clip(out, 0, 1) * 255).astype(np.uint8), W
def side_pose(near, far, arm_near, arm_far, lean=0, head=0, tail=0, y=0):
    """near · far = (엉덩이, 무릎) — 앞으로 드는 쪽이 +. 팔도 같다. 몸이 화면 오른쪽을 본다"""
    p = {'lean': lean, 'head': head - lean * .6, 'tail': tail, 'y': y}
    for k, (u, l), (au, al_) in (('near', near, arm_near), ('far', far, arm_far)): p[f'leg-upper-{k}'] = -u - lean; p[f'leg-lower-{k}'] = l; p[f'arm-upper-{k}'] = -au - .28; p[f'arm-lower-{k}'] = -al_ + .1
    return p
def cells():
    out = []
    for i in range(8): # 걷기 한 바퀴. 디딘 다리는 펴지고, 옮기는 다리는 무릎이 접힌다
        t = i / 8 * 2 * np.pi; hip = lambda q_: .62 * np.cos(q_); knee = lambda q_: .1 + .95 * max(0, np.sin(q_ - np.pi - .25)) ; a = .62 * np.cos(t)
        out.append(side_pose((hip(t), knee(t)), (hip(t + np.pi), knee(t + np.pi)), (-a, .5), (a, .5), .05, .02 * np.cos(2 * t), .1 * np.sin(t)))
    out += [side_pose((.85, 1.7), (.6, 1.6), (-.8, .3), (-.6, .3), .42, -.06, -.12), side_pose((-.5, .35), (-.2, .5), (1.2, .5), (1.0, .5), .24, -.08, .2, -150), side_pose((-.45, .5), (.1, .9), (2.2, .5), (2.5, .4), .2, -.1, .3, -260), side_pose((.7, 1.3), (1.0, 1.4), (2.3, .4), (2.6, .4), .02, -.06, .1, -230), side_pose((.3, .3), (.05, .25), (.9, .4), (1.2, .4), .06, 0, .2, -70), side_pose((.8, 1.55), (.55, 1.45), (.7, .7), (.9, .7), .34, -.04, -.1), side_pose((.3, .5), (.1, .35), (.3, .4), (.5, .4), .1, .02, 0), side_pose((.04, .04), (-.04, .04), (.04, .12), (.12, .12))]
    return out
# ── 앞모습 자세(지금 앱이 쓰는 이름 그대로) ──
def fronts(r):
    S = r.S; n, h, sh_, chin, hd = S['neck'], S['hip'], S['shoulder'], S['chin'], S['arm']; at = {}
    def P(**k): return {'gill': 0, **{a.replace('_', '-'): v for a, v in k.items()}}
    p = P(head=.03); at['idle'] = (p, {})
    p = P(head=-.03, y=-110, tail=.3, gill=-.12, leg_upper_l=.62, leg_lower_l=.5, leg_upper_r=-.35, leg_lower_r=-.75); r.reach(p, 'l', 963 - 470, chin - 190); r.reach(p, 'r', 963 + 470, chin - 190); p['front'] = ('arm-lower-l', 'arm-upper-l', 'arm-lower-r', 'arm-upper-r'); at['cheer'] = (p, dict(mouth='mouthOpen', open_=('arm-lower-l', 'arm-lower-r')))
    p = P(head=.12, body=.03, gill=.1); r.reach(p, 'r', 963 + 372, chin - 150); p['front'] = ('arm-lower-r', 'arm-upper-r'); at['listen'] = (p, dict(open_=('arm-lower-r',)))
    p = P(head=-.09); r.reach(p, 'l', 963 - 70, sh_ + hd * .5, 1); r.reach(p, 'r', 963 + 90, sh_ + hd * .58, -1); p['front'] = ('arm-lower-l', 'arm-upper-l', 'arm-lower-r', 'arm-upper-r'); at['nope'] = (p, {})
    p = P(head=.05, body=.02); r.reach(p, 'r', 963 + 640, sh_ - 20); at['point'] = (p, dict(mouth='mouthOpen'))
    p = P(head=.04); r.reach(p, 'l', 963 - 100, sh_ + hd * .62, 1); r.reach(p, 'r', 963 + 100, sh_ + hd * .62, -1); p['front'] = ('arm-lower-l', 'arm-upper-l', 'arm-lower-r', 'arm-upper-r'); at['read'] = (p, {})
    p = P(head=.17, body=.02, gill=-.16); r.reach(p, 'r', 963 + 120, chin + 30, -1); p['front'] = ('arm-lower-r', 'arm-upper-r'); at['sleepy'] = (p, dict(eyes='eyes-closed', mouth='mouthChew'))
    p = P(head=-.1); r.reach(p, 'r', 963 + 96, chin + 30, -1); p['front'] = ('arm-lower-r', 'arm-upper-r'); at['think'] = (p, dict(mouth='mouthChew'))
    p = P(head=.03, body=.02, leg_upper_l=.42, leg_upper_r=-.3, leg_lower_l=.1, leg_lower_r=.1, arm_upper_l=.5, arm_lower_l=-.5, arm_upper_r=-.4, arm_lower_r=-.3, y=26); at['walk-a'] = (p, {})
    p = P(head=-.03, body=-.02, leg_upper_l=.3, leg_upper_r=-.42, leg_lower_l=-.1, leg_lower_r=-.1, arm_upper_l=.4, arm_lower_l=.3, arm_upper_r=-.5, arm_lower_r=.5, y=26); at['walk-b'] = (p, {})
    p = P(head=-.07); r.reach(p, 'r', 963 + 480, chin - 150); p['front'] = ('arm-lower-r', 'arm-upper-r'); at['wave'] = (p, dict(mouth='mouthOpen', open_=('arm-lower-r',)))
    return at
def sit_pose(r): p = {'short': .62, 'leg-upper-l': 1.0, 'leg-lower-l': -.1, 'leg-upper-r': -1.0, 'leg-lower-r': .1, 'head': .02, 'front': ('leg-lower-l', 'leg-upper-l', 'leg-lower-r', 'leg-upper-r', 'arm-lower-l', 'arm-upper-l', 'arm-lower-r', 'arm-upper-r')}; r.reach(p, 'l', 963 - 96, r.S['hip'] + 30); r.reach(p, 'r', 963 + 96, r.S['hip'] + 30); return p
BOOK = np.array(Image.open(f'{PUB}/papercut/prop-openbook.webp').convert('RGBA'))
def save(im, name): im = im.copy(); im[im[..., 3] < 3] = 0; Image.fromarray(im).save(f'{OUT}/{name}', quality=88, method=3)
def anchor(W, r, k, ox, oy, side):
    S = r.S; f = lambda q: [round(float((q[0] - ox) * k), 1), round(float((q[1] - oy) * k), 1)]
    if side: hc = W['head'] @ np.array([(376 * q - HJ[0]) * HK * r.a, (208 * q - HJ[1]) * HK * r.a, 1]); hr = -.25
    else: hc = W['head'] @ np.array([4 * r.a, (440 - 1024) * r.a, 1]); hr = 0
    bc = W['body'] @ np.array([130 if side else 0, S['neck'] + (188 if r.n == 2 else 182) - S['hip'], 1]); ang = lambda M: float(np.arctan2(M[1, 0], M[0, 0]))
    return {'head': [*f(hc), round(k * r.a, 4), round(ang(W['head']) + hr, 3)], 'body': [*f(bc), round(k, 4), round(ang(W['body']), 3)], **({'side': 1} if side else {})}
FONT = lambda s, b=True: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf' if b else '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', s)
def main():
    J = {}
    for n in (2, 3):
        S = SHAPES[n]; r, b, s = Rig(n), Rig(n, 'back'), SideRig(n); top = S['neck'] + 18 - (1024 - 74) * S['a'] - 14
        # 관절 조각 한 장
        P, T = A.pieces(n, COMPASS); q_ = RIG['scale']; items = sorted(((k, cv2.resize(v[0], None, fx=q_, fy=q_, interpolation=cv2.INTER_AREA), v) for k, v in P.items()), key=lambda t: -t[1].shape[0]); x = y = row = 0; fr = {}; W_ = 1000; places = []
        for k, im, v in items:
            ys, xs = np.where(im[..., 3] > 8); x0, x1, y0, y1 = max(0, xs.min() - 1), xs.max() + 2, max(0, ys.min() - 1), ys.max() + 2; im = im[y0:y1, x0:x1]
            if x + im.shape[1] > W_: x, y, row = 0, y + row + 4, 0
            places.append((im, x, y)); fr[k] = {'x': x, 'y': y, 'w': im.shape[1], 'h': im.shape[0], 'cx': round(float(v[1] + (x0 + im.shape[1] / 2) / q_), 1), 'cy': round(float(v[2] + (y0 + im.shape[0] / 2) / q_), 1)}; x += im.shape[1] + 4; row = max(row, im.shape[0])
        sheet = np.zeros((y + row, W_, 4), np.uint8)
        for im, x, y in places: sheet[y:y + im.shape[0], x:x + im.shape[1]] = im
        save(sheet, f'pip-{n}-atlas.webp')
        J[n] = {'head': S['a'], 'tall': S['tall'], 'top': round(top, 1), 'neck': S['neck'], 'hip': S['hip'], 'shoulder': S['shoulder'], 'compass': S['neck'] + (188 if n == 2 else 182), 'chin': round(S['chin'], 1), 'joint': {**{k: [round(float(v), 1) for v in p[3]] for k, p in P.items()}, 'head': [966, S['neck'] + 18], 'tail': [1128, S['hip'] + 2]}, 'hand': {k[-1]: [round(float(v), 1) for v in t] for k, t in T.items()}, 'frames': fr, 'poses': {}}
        # 걷기 16칸: 키가 294 인 지금 칸과 같은 눈금에 자란 만큼 크게
        k = .245; cw, ch = 470, 580; ox, oy = 963 - cw / 2 / k, 1800 - 552 / k; grid = np.zeros((ch * 4, cw * 4, 4), np.uint8)
        for i, p in enumerate(cells()):
            im, W = s.draw(p, cw, ch, k, ox, oy, True); grid[i // 4 * ch:(i // 4 + 1) * ch, i % 4 * cw:(i % 4 + 1) * cw] = im; J[n]['poses'][f'cell-{i}'] = {'size': [cw, ch], **anchor(W, r if False else s, k, ox, oy, True)}
        save(grid, f'pip-{n}-walk.webp'); J[n]['cell'] = {'k': k, 'ground': 552 / ch}
        k = .4; w, h = 760, 1000; ox, oy = 963 - w / 2 / k, 1800 - 976 / k
        for name, (p, o) in fronts(r).items():
            ex = ('arm-upper-r', lambda put, W: put(pre(BOOK), W['body'], (-235, S['shoulder'] + S['arm'] * .34 - S['hip']), BOOK.shape[1] / 470, .3)) if name == 'read' else None; im, W = r.draw(p, w, h, k, ox, oy, extra=ex, **o); save(im, f'pip-{n}-{name}.webp'); J[n]['poses'][f'pip-pose-{name}'] = {'size': [w, h], **anchor(W, r, k, ox, oy, False)}
        w, h = 760, 760; ox, oy = 963 - w / 2 / k, S['hip'] + (212 if n == 2 else 262) - 740 / k; im, W = r.draw(sit_pose(r), w, h, k, ox, oy); save(im, f'pip-{n}-sit.webp'); J[n]['poses']['pip-sit'] = {'size': [w, h], **anchor(W, r, k, ox, oy, False)}; J[n]['still'] = {'k': k, 'ground': 976 / 1000, 'sit': 740 / 760}
        model_sheet(n, r, s, b, top)
    json.dump(J, open(f'{MOT}/grow/stages.json', 'w'), separators=(',', ':')); print({n: (round(j['neck']), round(j['hip'])) for n, j in J.items()})
ANCHOR = [('body', A.SKIN), ('gill / tail', A.SKIN2), ('cheek', (247, 98, 98)), ('eye', (52, 38, 34)), ('hat', A.GREEN), ('shell', A.GOLD), ('band', A.CREAM), ('top', A.GOLD), ('trousers', A.NAVY)]
def model_sheet(n, r, s, b, top):
    S = r.S; k = .36; W, H = 1980, 1080; im = Image.new('RGB', (W, H), (246, 240, 226)); d = ImageDraw.Draw(im); gy = 880; Y = lambda y: gy - (1800 - y) * k
    dome = S['chin'] - 755 * S['a']
    for y, t in ((dome, 'head top'), (S['chin'], 'chin'), (S['hip'], 'hip'), (S['knee'], 'knee'), (1800, 'ground')): d.line([(40, Y(y)), (W - 330, Y(y))], fill=(196, 180, 150), width=2); d.text((44, Y(y) - 24), t, font=FONT(17), fill=(140, 118, 84))
    for i, (fig, pose, name) in enumerate(((r, {}, 'front'), (s, cells()[15], 'side'), (b, {}, 'back'))):
        w, h = 600, 950; ox, oy = 963 - w / 2 / k, 1800 - 900 / k; g, _ = fig.draw(pose, w, h, k, ox, oy); g = Image.fromarray(g); x = 90 + i * 510; d.ellipse([x + 185, gy - 12, x + 415, gy + 14], fill=(224, 212, 188)); im.paste(g, (x, gy - 900), g); d.text((x + 270, gy + 34), name, font=FONT(24), fill=(70, 56, 40))
    x = 118; u = 755 * S['a'] * k; d.line([(x, Y(dome)), (x, Y(S['chin']))], fill=(220, 90, 80), width=7); d.line([(x, Y(S['chin'])), (x, Y(1800))], fill=(60, 110, 180), width=7); d.text((x + 12, Y(S['chin']) - u / 2 - 14), '1', font=FONT(30), fill=(220, 90, 80)); d.text((x + 12, Y(1500)), str(S['ratio']), font=FONT(30), fill=(60, 110, 180))
    X = W - 300; d.text((X, 60), f'PIP  stage {n}', font=FONT(32), fill=(70, 56, 40)); d.text((X, 104), f'head : body = 1 : {S["ratio"]}', font=FONT(19), fill=(70, 56, 40)); d.text((X, 150), 'anchors (never change)', font=FONT(19), fill=(200, 80, 70))
    for i, (t, c_) in enumerate(ANCHOR): y = 186 + i * 50 + (34 if i > 6 else 0); d.rounded_rectangle([X, y, X + 52, y + 38], 9, fill=c_, outline=(150, 130, 100)); d.text((X + 64, y + 9), f'{t}  #%02X%02X%02X' % c_, font=FONT(17, False), fill=(70, 56, 40))
    d.text((X, 186 + 7 * 50 + 4), 'clothes (this stage)', font=FONT(19), fill=(90, 90, 90)); d.text((X, 700), 'eye gap = 0.34 x face width\n3 gills each side\nshell + 2 bands on the hat\ncompass on the chest', font=FONT(17, False), fill=(70, 56, 40), spacing=9)
    # 눈 · 볼 · 조개에 닻 표시
    f = lambda px, py: (90 + 300 + (px - 966) * S['a'] * k, gy - (1800 - (S['neck'] + 18 + (py - 1024) * S['a'])) * k)
    for p in ((832, 735), (1100, 735), (966, 160), (966, 838)): c_ = f(*p); d.ellipse([c_[0] - 24, c_[1] - 24, c_[0] + 24, c_[1] + 24], outline=(220, 70, 60), width=4)
    im.save(f'{DOC}/pip-stage-{n}.jpg', quality=90)
if __name__ == '__main__': main()
