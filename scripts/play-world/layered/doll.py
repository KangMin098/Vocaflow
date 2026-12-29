# 연습 인형: 사람 주인공의 그림이 오기 전에 비례 · 머리카락 · 옷자락을 시험하는 꼭두각시. 캐릭터가 아니다(앱에 싣지 않는다).
#   python doll.py <등신> <나올 층 폴더>     그다음 pack.py
# 그림을 낼 때의 본보기이기도 하다: 어느 층에 무엇이 들어가고 점을 어디에 찍는지 그대로 보면 된다. 단위는 머리 높이 = 100
import cairocffi as C, json, math, os, sys
N, out = float(sys.argv[1]), sys.argv[2]; os.makedirs(out, exist_ok=True)
K, W, H = 3.0 if N < 4 else 2.4, 420, int(N * 100 + 90); OX, OY = W / 2, H - 20
t = (N - 2.5) / 2.5                                   # 0 = 2.5등신 · 1 = 5등신
mix = lambda a, b: a + (b - a) * t
body = (N - 1) * 100; neck = -body - 2; hip = -body * mix(.42, .53); sh, hw = mix(33, 43), mix(20, 19); armL, armW, legW = mix(70, 172), mix(15, 17), mix(21, 21)
skin, skin2, hair, hair2, top, top2, low, line = (1, .86, .74), (.93, .7, .62), (.33, .42, .62), (.23, .29, .47), (.97, .97, .95), (.78, .84, .92), (.36, .62, .66), (.2, .17, .28)
pins, strands = {}, {}
def pin(n, x, y): pins[n] = [round((x + OX) * K), round((y + OY) * K)]
class Page:
    def __init__(s, name): s.name = name; s.f = C.ImageSurface(C.FORMAT_ARGB32, round(W * K), round(H * K)); s.c = C.Context(s.f); s.c.scale(K, K); s.c.translate(OX, OY); s.c.set_line_join(C.LINE_JOIN_ROUND); s.c.set_line_cap(C.LINE_CAP_ROUND)
    def __enter__(s): return s
    def __exit__(s, *a): s.f.write_to_png(os.path.join(out, s.name + '.png'))
    def path(s, pts, closed=True):
        n = len(pts); g = lambda i: pts[i % n] if closed else pts[max(0, min(n - 1, i))]; s.c.new_path(); s.c.move_to(*pts[0][:2])
        for i in range(n if closed else n - 1):
            p, a, b, q = g(i - 1), g(i), g(i + 1), g(i + 2); u = a if len(a) > 2 else (a[0] + (b[0] - p[0]) / 6, a[1] + (b[1] - p[1]) / 6); v = b if len(b) > 2 else (b[0] - (q[0] - a[0]) / 6, b[1] - (q[1] - a[1]) / 6); s.c.curve_to(u[0], u[1], v[0], v[1], b[0], b[1])
        if closed: s.c.close_path()
    def shape(s, pts, col, shade=None, lw=2.2):
        s.path(pts); s.c.set_source_rgb(*line); s.c.set_line_width(lw * 2); s.c.stroke_preserve(); s.c.set_source_rgb(*col); s.c.fill()
        if shade: s.path(pts); s.c.save(); s.c.clip(); s.path(shade[0]); s.c.set_source_rgb(*shade[1]); s.c.fill(); s.c.restore()
    def oval(s, x, y, a, b, col, lw=0): s.c.save(); s.c.translate(x, y); s.c.scale(a, b); s.c.new_path(); s.c.arc(0, 0, 1, 0, 7); s.c.restore(); (s.c.set_source_rgb(*line), s.c.set_line_width(lw * 2), s.c.stroke_preserve()) if lw else None; s.c.set_source_rgb(*col); s.c.fill()
    def stroke(s, pts, w, col=line): s.path(pts, False); s.c.set_source_rgb(*col); s.c.set_line_width(w); s.c.stroke()
top_, chin = -N * 100, -body; hy = lambda v: top_ + 100 * v; ey = hy(mix(.62, .56)); ex = mix(19, 16)
with Page('head') as p: p.shape([(0, hy(.02)), (34, hy(.1)), (46, hy(.4)), (44, hy(.66)), (28, hy(.88)), (0, hy(1)), (-28, hy(.88)), (-44, hy(.66)), (-46, hy(.4)), (-34, hy(.1))], skin, ([(14, hy(0)), (34, hy(.5)), (22, hy(.86)), (-10, hy(1)), (20, hy(1.1)), (70, hy(.6)), (60, hy(0))], skin2))
with Page('bangs') as p: p.shape([(0, hy(-.07)), (38, hy(.03)), (53, hy(.34)), (49, hy(.56), 1), (38, hy(.34)), (27, hy(.5), 1), (14, hy(.3)), (3, hy(.52), 1), (-11, hy(.3)), (-25, hy(.52), 1), (-36, hy(.33)), (-49, hy(.57), 1), (-53, hy(.34)), (-38, hy(.03))], hair, ([(20, hy(-.1)), (34, hy(.3)), (60, hy(.7)), (90, hy(.2))], hair2))
er = mix(1, .8)
with Page('eyes-open') as p:
    for i in (-1, 1): p.oval(ex * i, ey, 10.5 * er, 13 * er, (1, 1, 1), 1.2); p.oval(ex * i, ey + 1, 7.4 * er, 10 * er, (.25, .5, .75)); p.oval(ex * i, ey + 1, 3.6 * er, 5.4 * er, (.1, .13, .25)); p.oval(ex * i - 2.6 * er, ey - 4 * er, 2.8 * er, 3.4 * er, (1, 1, 1)); p.stroke([(ex * i - 11 * er, ey - 5 * er), (ex * i, ey - 14 * er), (ex * i + 11 * er, ey - 5 * er)], 3.4)
with Page('eyes-closed') as p: [p.stroke([(ex * i - 10 * er, ey + 2), (ex * i, ey + 7), (ex * i + 10 * er, ey + 2)], 3) for i in (-1, 1)]
with Page('eyes-happy') as p: [p.stroke([(ex * i - 10 * er, ey + 5), (ex * i, ey - 4), (ex * i + 10 * er, ey + 5)], 3) for i in (-1, 1)]
for s, i in (('l', -1), ('r', 1)):
    with Page(f'brow-{s}') as p: p.stroke([(ex * i - 8, ey - 19 * er), (ex * i, ey - 22 * er), (ex * i + 8, ey - 19 * er)], 2.6, hair2)
my = hy(.85)
with Page('mouth-smile') as p: p.stroke([(-8, my - 2), (0, my + 2), (8, my - 2)], 2.2)
with Page('mouth-open') as p: p.shape([(-9, my - 4, 1), (0, my - 2), (9, my - 4, 1), (6, my + 6), (0, my + 9), (-6, my + 6)], (.7, .2, .28), lw=1.3)
with Page('mouth-small') as p: p.oval(0, my, 3.6, 4.6, (.7, .2, .28), 1.2)
with Page('nose') as p: p.stroke([(-1.5, hy(.735)), (1.5, hy(.75))], 1.8, skin2)
with Page('body') as p:
    p.shape([(-8, neck - 12), (8, neck - 12), (9, neck + 14), (-9, neck + 14)], skin2); p.shape([(-hw * 1.15, hip - 10), (hw * 1.15, hip - 10), (hw * 1.25, hip + 12), (0, hip + 9), (-hw * 1.25, hip + 12)], low)
    a = neck + 6; p.shape([(-12, a), (12, a), (sh + 3, a + 7), (sh + 2, a + 24), (hw * 1.12, hip - 26), (hw * 1.2, hip + 2), (0, hip + 5), (-hw * 1.2, hip + 2), (-hw * 1.12, hip - 26), (-sh - 2, a + 24), (-sh - 3, a + 7)], top, ([(6, a - 10), (8, hip + 20), (90, hip + 20), (90, a - 10)], top2))
def limb(name, x0, y0, x1, y1, w0, w1, col, cuff=None):
    with Page(name) as p:
        d = math.hypot(x1 - x0, y1 - y0); u = ((x1 - x0) / d, (y1 - y0) / d); n = (-u[1], u[0]); q = lambda s, o: (x0 + u[0] * d * s + n[0] * o, y0 + u[1] * d * s + n[1] * o)
        p.shape([q(-.06, w0 * .4), q(.05, w0 * .55), q(.5, w0 * .5), q(1.02, w1 * .5), q(1.02, -w1 * .5), q(.5, -w0 * .5), q(.05, -w0 * .55), q(-.06, -w0 * .4)], col)
        if cuff: p.shape([q(-.08, w0 * .5), q(.04, w0 * .72), q(cuff[0], w0 * .78), q(cuff[0], -w0 * .78), q(.04, -w0 * .72), q(-.08, -w0 * .5)], cuff[1])
for s, i in (('l', -1), ('r', 1)):
    x, y, X, Y = sh * i, neck + 16, (sh + armL * .2) * i, neck + 16 + armL; limb(f'arm-{s}', x, y, X, Y, armW, armW * .74, skin, (.36, top if i < 0 else top2)); pin(f'shoulder-{s}', x, y); pin(f'elbow-{s}', (x + X) / 2, (y + Y) / 2); pin(f'wrist-{s}', X, Y)
    for n, fs in (('hand', ((-3, 13), (3, 14))), ('hand-open', ((-9, 13), (-3, 18), (4, 18), (10, 13)))):
        with Page(f'{n}-{s}') as p:
            for f in [(-9 * i, 5)] + [(a, b) for a, b in fs]: p.stroke([(X, Y + 5), (X + f[0], Y + f[1])], 8.4)
            p.oval(X, Y + 5, 8, 8, skin, 1.8); [p.stroke([(X, Y + 5), (X + f[0], Y + f[1])], 5, skin) for f in [(-9 * i, 5)] + list(fs)]
    x = hw * .66 * i; ank = -11; limb(f'leg-{s}', x, hip, x, ank, legW, legW * .66, skin, (mix(.42, .36), low)); pin(f'thigh-{s}', x, hip); pin(f'knee-{s}', x, (hip + ank) / 2); pin(f'ankle-{s}', x, ank); pin(f'sole-{s}', x, 0); pin(f'eye-{s}', ex * i, ey)
    with Page(f'foot-{s}') as p: p.shape([(x - 9, ank - 8), (x + 9, ank - 8), (x + 10 + 6 * (i > 0), -3), (x + 10 + 8 * (i > 0), 0), (x - 10 - 8 * (i < 0), 0), (x - 10 - 6 * (i < 0), -3)], (.9, .45, .38))
pin('eye-edge', ex + 12 * er, ey); pin('neck', 0, neck); pin('hip', 0, hip); pin('mouth', 0, my); pin('crown', 0, top_); pin('chin', 0, chin)
def strand(n, root, tip, w, col, **o):
    with Page(n) as p:
        d = math.hypot(tip[0] - root[0], tip[1] - root[1]); u = ((tip[0] - root[0]) / d, (tip[1] - root[1]) / d); m = (-u[1], u[0]); q = lambda s, k: (root[0] + u[0] * d * s + m[0] * k * w, root[1] + u[1] * d * s + m[1] * k * w); p.shape([q(-.05, .5), q(.35, .62), q(.75, .4), (*q(1, 0), 1), q(.75, -.42), q(.35, -.6), q(-.05, -.5)], col)
    pin(n + '-root', *root); pin(n + '-tip', *tip); strands[n] = o
L = mix(70, 190)
for s, i in (('l', -1), ('r', 1)):
    strand(f'lock-{s}', (47 * i, hy(.42)), (52 * i, hy(.42) + mix(46, 78)), 15, hair, on='head', soft=.6, z=1.62, hang=.7, joints=4); strand(f'hair-long-{s}', (30 * i, hy(.6)), (38 * i, hy(.6) + L), 34, hair2, on='head', soft=.75, z=-4.6, hang=.8, joints=5, behind=True)
    strand(f'coat-{s}', (hw * .8 * i, hip - 14), (hw * 1.7 * i, hip + body * .26), 22, top if i < 0 else top2, on='body', soft=.65, z=.4, hang=.6, joints=3)
with Page('hair-cap') as p: p.shape([(0, hy(-.08)), (44, hy(.04)), (57, hy(.42)), (52, hy(.8)), (0, hy(.94)), (-52, hy(.8)), (-57, hy(.42)), (-44, hy(.04))], hair2)
pin('hair-cap-root', 0, hy(.2)); pin('hair-cap-tip', 0, hy(.9)); strands['hair-cap'] = dict(on='head', soft=.05, z=-4.5, behind=True)
strand('hair-long-m', (0, hy(.6)), (0, hy(.6) + L * 1.08), 44, hair2, on='head', soft=.75, z=-4.7, hang=.8, joints=5, behind=True); strand('tuft', (4, hy(-.02)), (20, hy(-.24)), 11, hair, on='head', soft=.6, z=1.9, hat=True)
json.dump({'pins': pins, 'strands': strands, 'cloth': [247, 247, 242], 'depth': {'nose': .1}}, open(os.path.join(out, 'pins.json'), 'w')); print('doll', N, (round(W * K), round(H * K)))
