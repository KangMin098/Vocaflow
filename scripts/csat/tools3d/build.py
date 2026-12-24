# scripts/csat/tools3d/build.py
"""네 가지 푸는 손(뿌리 R1~R4)을 Blender 로 빚어 화면용 낱장을 굽는다.

실행:  pip install bpy==5.3.1   (Python 3.13)
       python3 build.py --out OUT [--roots R1,R2] [--frames 0,16,32,47] [--stills] [--blend]
그다음 pack.py 가 낱장을 스프라이트로 묶는다. 설계: docs/csat-learner/TOOLS3D_DESIGN.md

그림체는 승인된 v5 장면(얇은 보라 윤곽 · 평면 파스텔 입체 도해)과 같다 — 빛 없이 면의 방향만으로 세 단 색을 준다.
색의 뜻은 각인 층과 같다: 남색 = 근거 · 회색/크림 = 놓인 말 · 주황 = 바뀐 곳(R4 하나뿐, 장식으로 쓰지 않는다).
t = 0..3 — 걸음 셋(원장 act 를 자른 세 마디, tool-scene.ts)이 1 씩 차지한다.
"""
import argparse, math, os, sys
import bpy
from mathutils import Vector

FRAMES = 48          # 걸음마다 16장
W, H = 1120, 700     # 2배로 굽고 pack.py 가 줄인다
LINE = (0.063, 0.030, 0.235)

def hx(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4) for x in c)

# (윗면, 앞면, 옆면)
PAL = {
    'lav': ('D9CCFF', 'B8A3F5', '9C84E8'), 'mint': ('A9E5C6', '7FCFA8', '62B58E'),
    'cream': ('FFF7E6', 'FBE9CC', 'EBD3AE'), 'pink': ('FFC2DA', 'F79BBF', 'E27FA8'),
    'ask': ('6F66E8', '4A40D4', '3429AE'), 'twist': ('FF9A5C', 'F0702A', 'CF5716'),
    'yellow': ('FFE9A3', 'FFD25E', 'EDB93A'), 'white': ('FFFFFF', 'FFFFFF', 'FFFFFF'),
    'grey': ('EDECF3', 'D9D7E4', 'C3C0D3'), 'hole': ('8F7BDD', '7F69D2', '6F59C2'),
}
_m = {}
def mat(name):
    if name in _m: return _m[name]
    m = bpy.data.materials.new(name); m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    n.clear()
    out = n.new('ShaderNodeOutputMaterial'); em = n.new('ShaderNodeEmission')
    geo = n.new('ShaderNodeNewGeometry'); sep = n.new('ShaderNodeSeparateXYZ')
    l.new(geo.outputs['True Normal'], sep.inputs[0])
    def gt(sock, v):
        x = n.new('ShaderNodeMath'); x.operation = 'GREATER_THAN'; x.inputs[1].default_value = v; l.new(sock, x.inputs[0]); return x.outputs[0]
    def mix(f, a, b):
        x = n.new('ShaderNodeMix'); x.data_type = 'RGBA'; l.new(f, x.inputs[0])
        for i, v in ((6, a), (7, b)):
            if isinstance(v, tuple): x.inputs[i].default_value = (*v, 1)
            else: l.new(v, x.inputs[i])
        return x.outputs[2]
    top, front, side = (hx(c) for c in PAL[name])
    col = mix(gt(sep.outputs[2], .55), mix(gt(sep.outputs[0], .55), front, side), top)
    l.new(col, em.inputs[0]); l.new(em.outputs[0], out.inputs[0])
    _m[name] = m
    return m

class Kit:
    """한 도구의 부품 — part: base(한 줄을 채움) · move(혼자 써 봄) · lamp(다시 떠올림)"""
    def __init__(s): s.parts = {'base': [], 'move': [], 'lamp': []}; s.part = 'base'
    def _add(s, ob, color):
        ob.data.materials.clear(); ob.data.materials.append(mat(color)); ob['color'] = color
        s.parts[s.part].append(ob); return ob
    def poly(s, outline, h, loc, color, holes=(), plane='XY', parent=None):
        """윤곽을 h 만큼 세운다. XY = 바닥에서 위로 · XZ = 앞을 보고 뒤로"""
        cu = bpy.data.curves.new('p', 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'; cu.extrude = h / 2
        for pts in (outline, *holes):
            sp = cu.splines.new('POLY'); sp.points.add(len(pts) - 1); sp.use_cyclic_u = True
            for p, (x, y) in zip(sp.points, pts): p.co = (x, y, 0, 1)
        tmp = bpy.data.objects.new('t', cu); bpy.context.collection.objects.link(tmp)
        me = bpy.data.meshes.new_from_object(tmp.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        bpy.data.objects.remove(tmp)
        import bmesh
        bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
        bmesh.ops.dissolve_limit(bm, angle_limit=.01, verts=bm.verts, edges=bm.edges)
        for v in bm.verts:
            if plane == 'XY': v.co.z += h / 2
            else: v.co = Vector((v.co.x, -v.co.z, v.co.y))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(me); bm.free()
        ob = bpy.data.objects.new('p', me); bpy.context.collection.objects.link(ob)
        ob.location = loc
        if parent: ob.parent = parent
        return s._add(ob, color)
    def box(s, size, loc, color, r=0, **k):
        x, y, z = size
        return s.poly(rrect(x, y, r), z, loc, color, **k)
    def cyl(s, r, h, loc, color, **k): return s.poly(ngon(36, r), h, loc, color, **k)
    def ball(s, r, loc, color):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=r, segments=48, ring_count=24, location=loc)
        ob = bpy.context.object; bpy.ops.object.shade_smooth(); return s._add(ob, color)
    def text(s, t, size, loc, color, plane='XZ', parent=None):
        cu = bpy.data.curves.new('t', 'FONT'); cu.body = t; cu.size = size; cu.extrude = .03; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'
        tmp = bpy.data.objects.new('t', cu); bpy.context.collection.objects.link(tmp)
        me = bpy.data.meshes.new_from_object(tmp.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(tmp)
        ob = bpy.data.objects.new('t', me); bpy.context.collection.objects.link(ob); ob.location = loc
        if plane == 'XZ': ob.rotation_euler.x = math.pi / 2
        if parent: ob.parent = parent
        return s._add(ob, color)

def ngon(n, r, a0=0.0): return [(r * math.cos(a0 + 2 * math.pi * i / n), r * math.sin(a0 + 2 * math.pi * i / n)) for i in range(n)]
def star(r, k=.46): return [((r if i % 2 == 0 else r * k) * math.cos(math.pi / 2 + math.pi * i / 5), (r if i % 2 == 0 else r * k) * math.sin(math.pi / 2 + math.pi * i / 5)) for i in range(10)]
def rrect(x, y, r=0):
    if not r: return [(-x / 2, -y / 2), (x / 2, -y / 2), (x / 2, y / 2), (-x / 2, y / 2)]
    out = []
    for cx, cy, a in ((x / 2 - r, -y / 2 + r, -90), (x / 2 - r, y / 2 - r, 0), (-x / 2 + r, y / 2 - r, 90), (-x / 2 + r, -y / 2 + r, 180)):
        out += [(cx + r * math.cos(math.radians(a + d)), cy + r * math.sin(math.radians(a + d))) for d in range(0, 91, 15)]
    return out
def arch(w, h, r, foot=0): # 아치 문 앞모습(가운데 굴)
    hole = [(-r, 0)] + [(r * math.cos(math.pi - a), h - w / 2 - .1 + r * math.sin(a)) for a in [math.pi * i / 18 for i in range(19)]] + [(r, 0)]
    out = [(-w / 2, 0), *reversed(hole[:0]), *hole, (w / 2, 0)] + [(w / 2 * math.cos(a), h - w / 2 + w / 2 * math.sin(a)) for a in [math.pi * i / 18 for i in range(19)]]
    return out

def clamp(x, a=0.0, b=1.0): return max(a, min(b, x))
def ease(x): x = clamp(x); return x * x * (3 - 2 * x)
def seg(t, a, b): return ease((t - a) / (b - a))
def lerp(a, b, k): return a + (b - a) * k
def back(x): # 살짝 넘쳤다 앉는다
    x = clamp(x); return 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2

def lamp(k, x, y, z0):
    k.part = 'lamp'
    k.cyl(.30, .12, (x, y, z0), 'lav'); k.cyl(.07, 1.75, (x, y, z0 + .12), 'lav')
    k.cyl(.26, .10, (x, y, z0 + 1.8), 'pink'); k.ball(.36, (x, y, z0 + 2.2), 'yellow')
    k.part = 'base'

def base(k, x0, x1, y=2.4, tray='mint'):
    c = (x0 + x1) / 2; w = x1 - x0
    k.box((w, y, .34), (c, 0, 0), 'lav', r=.28)
    k.box((w - .5, y - .5, .12), (c, 0, .34), tray, r=.18)
    return .46

def R1():
    """옮기는 다리 — 흩어진 조각이 한 덩이로(축) → 문을 지나 겉이 바뀜(다른 말) → 같은 별이 난 자리에 꽂힘(선지)"""
    k = Kit(); z = base(k, -5.2, 5.5, y=2.7)
    # 문 — 굴은 x 방향으로 뚫린다
    A = k.poly(arch(2.3, 2.75, .82), 1.9, (-.55, 0, z), 'lav', plane='XZ'); A.rotation_euler.z = math.pi / 2
    k.cyl(.16, .22, (-.55, -.55, z + 2.42), 'pink'); k.cyl(.16, .22, (-.55, .55, z + 2.42), 'pink')
    sock = []
    for x, sh in ((2.25, ngon(3, .42, math.pi / 2)), (3.55, star(.44)), (4.85, rrect(.62, .62))):
        k.box((1.1, 1.5, .34), (x, 0, z), 'cream', r=.12)
        k.cyl(.44, .02, (x, .12, z + .34), 'hole')
        p = k.poly(sh, .06, (x, -.75, z + .17), 'grey', plane='XZ'); p.scale = (.36, 1, .36); sock.append(p)
    lamp(k, -4.75, .95, z)
    k.part = 'move'
    bricks = [k.box((.82, .82, .36), (0, 0, 0), c, r=.08) for c in ('cream', 'yellow', 'cream')]
    pip = k.poly(star(.27), .07, (0, 0, 0), 'ask')
    drum = k.cyl(.40, 1.06, (0, 0, 0), 'ask'); pip2 = k.poly(star(.27), .07, (0, 0, 0), 'cream')
    def pose(t):
        g, m, s = seg(t, .1, .9), seg(t, 1.0, 1.95), seg(t, 2.05, 2.8)
        x = lerp(-3.75, 1.05, m); inside = x > -.55
        for i, b in enumerate(bricks):
            home = (-4.75, -3.75, -2.75)[i]; lev = (2, 0, 1)[i]
            b.location = (lerp(home, -3.75, g) + (x + 3.75), 0, z + lev * .36 * g + (math.sin(math.pi * g) * .5 if i != 1 else 0)); b.hide_render = inside
        pip.location = (x, 0, z + 1.08); pip.hide_render = inside or g < .97
        dx, dz = lerp(x, 3.55, s), z + math.sin(math.pi * s) * 1.9 + (.02 if s else 0)
        dz = lerp(dz, z - .32, seg(t, 2.7, 2.95)) if t > 2.7 else dz
        drum.location = (dx, .12 * s, dz); pip2.location = (dx, .12 * s, dz + 1.06)
        drum.hide_render = pip2.hide_render = not inside
        sock[1].data.materials[0] = mat('ask' if t > 2.85 else 'grey')
    return k, pose, (0.1, 0, 1.0), 11.7

def R2():
    """방향 전환기 — 신호가 서고(뒤집는 말) → 바늘이 돌아 길이 정해지고 → 공은 그 길로, 반대 길은 닫힌다"""
    k = Kit(); k.box((11, 5.6, .34), (0, 0, 0), 'lav', r=.4); z = .34
    def road(p, q, w=.95, c='mint'):
        d = Vector(q) - Vector(p); L = d.length; m = (Vector(p) + Vector(q)) / 2
        o = k.box((L, w, .12), (m.x, m.y, z), c); o.rotation_euler.z = math.atan2(d.y, d.x); return o
    road((-5.1, 0), (-.9, 0)); road((.75, .55), (3.2, 1.55)); road((.75, -.55), (3.2, -1.55))
    for y, c in ((1.65, 'cream'), (-1.65, 'cream')):
        tray = k.box((1.75, 1.75, .30), (4.1, y, z), c, r=.2); k.cyl(.55, .02, (4.1, y, z + .30), 'hole')
    k.cyl(1.2, .22, (0, 0, z), 'pink')
    # 신호대
    k.box((.8, .5, .3), (-2.6, 1.75, z), 'lav', r=.08); k.cyl(.08, 1.6, (-2.6, 1.75, z + .3), 'lav')
    # 닫힘 막대 기둥
    for y in (-2.05, -.75): k.box((.22, .22, .95), (2.55, y - (.0), z), 'lav')
    lamp(k, -4.9, 2.2, z)
    k.part = 'move'
    flag = k.poly([(0, -.36), (1.15, -.36), (1.5, 0), (1.15, .36), (0, .36)], .10, (-2.6, 1.68, z + 1.5), 'grey', plane='XZ')
    ar = k.poly([(-.95, -.17), (.2, -.17), (.2, -.46), (1.0, 0), (.2, .46), (.2, .17), (-.95, .17)], .2, (0, 0, z + .22), 'ask')
    bar = k.box((.16, 1.5, .26), (2.55, -1.4, z), 'cream'); ball = k.ball(.40, (0, 0, 0), 'ask')
    a = math.atan2(1.0, 2.45)
    P = [(-4.6, 0), (-1.75, 0), (0, 0), (3.2, 1.45), (4.1, 1.65)]
    def along(u):
        ls = [math.dist(P[i], P[i + 1]) for i in range(4)]; d = u * sum(ls)
        for i, L in enumerate(ls):
            if d <= L or i == 3: f = min(1, d / L); return lerp(P[i][0], P[i + 1][0], f), lerp(P[i][1], P[i + 1][1], f)
            d -= L
    u1 = 2.85 / sum(math.dist(P[i], P[i + 1]) for i in range(4))
    def pose(t):
        s = back((t - .15) / .7) if t > .15 else 0
        flag.rotation_euler.y = lerp(math.radians(78), 0, s); flag.data.materials[0] = mat('ask' if t > .5 else 'grey')
        w = seg(t, 1.05, 1.85); over = math.sin(clamp((t - 1.7) / .3) * math.pi) * .10
        ar.rotation_euler.z = lerp(-a, a, w) + over
        tray.data.materials[0] = mat('grey' if t > 2.3 else 'cream')   # 닫힌 길의 도착판
        bar.location.z = z + lerp(1.35, .30, seg(t, 2.0, 2.35))
        u = lerp(0, u1, seg(t, .0, .95)); u = lerp(u, 1, seg(t, 2.1, 2.95)) if t > 2.1 else u
        x, y = along(u); d = math.hypot(x, y)
        up = .45 * clamp((1.45 - d) / .35) if d < 1.45 else 0
        ball.location = (x, y, z + .52 + up - .0 + (.18 if x > 3.5 else .18 * clamp((x - 3.0) / .5)))
    return k, pose, (0.05, 0, 1.15), 12.9

def R3():
    """고리 열차 — 받는 말 고리가 서고(짚고) → 받을 말까지 줄이 이어지고 → 그 차가 바로 뒤에 붙는다(차례)"""
    k = Kit(); k.box((12.6, 2.1, .3), (.1, 0, 0), 'lav', r=.28); z = .3
    for y in (-.5, .5): k.box((12.0, .14, .12), (.1, y, z), 'mint')
    for i in range(12): k.box((.16, 1.5, .05), (-5.4 + i, 0, z), 'mint')
    lamp(k, 5.8, .74, z); z += .12
    def car(letter, color, hook=True, ring=True):
        e = bpy.data.objects.new('car', None); bpy.context.collection.objects.link(e)
        k.box((1.75, 1.35, .95), (0, 0, .34), color, r=.12, parent=e)
        for x in (-.5, .5):
            for y in (-.60,):
                w = k.poly(ngon(28, .27), .16, (x, y - .02, .27), 'pink', plane='XZ', parent=e)
        if letter: k.box((.9, .06, .62), (0, -.70, .5), 'white', parent=e); k.text(letter, .56, (0, -.745, .81), 'ask', parent=e)
        else:
            for i in range(3): k.box((1.2 - .3 * (i == 2), .05, .08), (-.15 * (i == 2), -.70, 1.02 - .2 * i), 'ask', parent=e)
        if ring: k.poly(ngon(28, .27), .16, (1.08, 0, .62), 'yellow', holes=[ngon(28, .13)], plane='XZ', parent=e)
        h = None
        if hook: h = k.poly([(0, -.12), (-.42, -.12), (-.42, .22), (-.24, .22), (-.24, .08), (0, .08)], .16, (-.875, 0, .60), 'grey', plane='XZ', parent=e)
        return e, h
    given, _ = car('', 'cream', hook=False); given_ring = next(o for o in given.children if o['color'] == 'yellow')
    k.part = 'move'
    A, hA = car('A', 'mint'); B, hB = car('B', 'lav'); C, hC = car('C', 'mint', ring=False)
    cu = bpy.data.curves.new('wire', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = .075; cu.bevel_resolution = 3; cu.use_fill_caps = True
    wire = bpy.data.objects.new('wire', cu); bpy.context.collection.objects.link(wire); k._add(wire, 'ask')
    X = [-4.75, -1.95, 1.05, 3.85]; X1 = [-4.75, -2.45, -.15, 2.15]
    mk = k.poly([(-.26, .5), (.26, .5), (0, .1)], .14, (0, 0, 0), 'ask', plane='XZ')
    def pose(t):
        lift = seg(t, 2.05, 2.35) * (1 - seg(t, 2.65, 2.95)); mv = seg(t, 2.15, 2.8)
        given.location = (X[0], 0, z)
        bx, bz = lerp(X[2], X1[1], mv), z + lift * 1.75
        B.location = (bx, 0, bz); A.location = (lerp(X[1], X1[2], seg(t, 2.2, 2.75)), 0, z); C.location = (lerp(X[3], X1[3], seg(t, 2.3, 2.9)), 0, z)
        p = back((t - .15) / .7) if t > .15 else 0
        hB.data.materials[0] = mat('ask' if t > .35 else 'grey'); s = 1 + .55 * p * (1 - .8 * seg(t, 2.5, 2.9)); hB.scale = (s if t < 2 else lerp(s, 1, mv), 1, s if t < 2 else lerp(s, 1, mv))
        mk.location = (bx - 1.2, 0, bz + 1.45 + .12 * math.sin(t * 9) * (t < 1)); mk.scale = (max(p, .01),) * 3; mk.hide_render = p < .05 or t > 1.0
        g = seg(t, 1.02, 1.85); wire.hide_render = g < .02 or t > 2.93
        a = Vector((bx - 1.18, 0, bz + .85)); b = Vector((X[0] + 1.08, 0, z + .92)); top = 2.6 * (1 - .75 * mv)
        cu.splines.clear(); n = 40; cnt = max(2, int(n * g) + 1); sp = cu.splines.new('POLY'); sp.points.add(cnt - 1)
        for i in range(cnt):
            f = i / n if g < 1 else i / (cnt - 1); q = a.lerp(b, f); sp.points[i].co = (q.x, -.0, q.z + math.sin(math.pi * f) * top, 1)
        given_ring.data.materials[0] = mat('ask' if t > 1.8 else 'yellow')   # 받을 말에 줄이 닿으면 남색
    return k, pose, (.0, 0, 1.45), 13.6

def R4():
    """맞대는 판 — 선지가 세 토막으로 갈리고 → 저마다 원문 자리 위로 내려가고 → 맞는 둘은 들어가고 하나만 걸린다(주황)"""
    k = Kit(); k.box((9.6, 3.1, 1.0), (0, 0, 0), 'lav', r=.3); k.box((9.0, 2.5, .10), (0, 0, 1.0), 'cream', r=.2); z = 1.10
    SH = [ngon(36, .74), rrect(1.34, 1.34, .06), [(-.86, -.62), (.86, -.62), (0, .80)]]; X = [-3.0, 0, 3.0]
    for s, x in zip(SH, X): k.poly([(a * 1.08, b * 1.08) for a, b in s], .02, (x, 0, z), 'hole')
    for x in (-4.45, 4.45):
        k.box((.4, .5, 3.7), (x, 1.75, 0), 'lav'); 
    k.box((9.3, .34, .30), (0, 1.75, 3.7), 'mint')
    lamp(k, 4.95, .9, 0)
    k.part = 'move'
    bad = [((1.02 if i % 2 == 0 else .74) * math.cos(math.pi * i / 6), (1.02 if i % 2 == 0 else .74) * math.sin(math.pi * i / 6)) for i in range(12)]
    P = [k.poly(s, .8, (0, 0, 0), 'ask') for s in (SH[0], bad, SH[2])]
    hold = [k.box((2.0, .5, .2), (0, 0, 0), 'pink', r=.08) for _ in P]; rod = [k.cyl(.09, 1.0, (0, 0, 0), 'mint') for _ in P]
    def pose(t):
        sp = seg(t, .1, .85); dn = [seg(t, 1.0 + .22 * i, 1.45 + .22 * i) for i in range(3)]
        fin = seg(t, 2.0, 2.45)
        for i in range(3):
            x = lerp((-1.95, 0, 1.95)[i], X[i], sp); hi = 3.05
            zz = lerp(hi, z + .06, dn[i])
            if i != 1: zz = lerp(zz, z - .62, fin)
            else: zz += abs(math.sin(clamp((t - 2.05) / .7) * math.pi * 2)) * .22 * (1 - clamp((t - 2.05) / .7))
            P[i].location = (x, 0, zz); 
            hz = max(zz + .8, 0); up = seg(t, 1.5 + .22 * i, 1.95 + .15 * i)
            hz = lerp(zz + .8, 3.35, up) if t > 1.5 + .22 * i else zz + .8
            hold[i].location = (x, .55, hz); rod[i].location = (x, .62, hz + .2); rod[i].scale.z = max(.05, 3.75 - hz)
        P[1].data.materials[0] = mat('twist' if t > 2.2 else 'ask')
    return k, pose, (0.1, .3, 2.05), 12.2

ROOTS = {'R1': R1, 'R2': R2, 'R3': R3, 'R4': R4}

def lineset(vl, name, coll, color, thick):
    fs = vl.freestyle_settings; ls = fs.linesets.new(name); ls.select_by_collection = True; ls.collection = coll
    ls.select_silhouette = ls.select_border = ls.select_crease = True; ls.select_contour = False
    st = ls.linestyle or bpy.data.linestyles.new(name); ls.linestyle = st
    st.color = color; st.thickness = thick; st.thickness_position = 'CENTER'

def setup(center, width):
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 6; sc.cycles.use_denoising = False
    sc.render.resolution_x, sc.render.resolution_y = W, H; sc.render.film_transparent = True
    sc.view_settings.view_transform = 'Standard'; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
    sc.render.use_freestyle = True; sc.render.line_thickness_mode = 'ABSOLUTE'; sc.cycles.max_bounces = 0
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = width
    co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co
    az, el = math.radians(24), math.radians(33)
    d = Vector((math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el)))
    co.location = Vector(center) + d * 40; co.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
    vl = bpy.context.view_layer; vl.freestyle_settings.crease_angle = math.radians(140)
    for l in list(vl.freestyle_settings.linesets): vl.freestyle_settings.linesets.remove(l)
    solid = bpy.data.collections.new('solid'); ghost = bpy.data.collections.new('ghost')
    sc.collection.children.link(solid); sc.collection.children.link(ghost)
    lineset(vl, 'solid', solid, LINE, 2.6); lineset(vl, 'ghost', ghost, hx('A79DD6'), 2.6)
    return solid, ghost

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--out', required=True); ap.add_argument('--roots', default='R1,R2,R3,R4')
    ap.add_argument('--frames', default=''); ap.add_argument('--stills', action='store_true'); ap.add_argument('--blend', action='store_true')
    a = ap.parse_args(); os.makedirs(a.out, exist_ok=True)
    for r in a.roots.split(','):
        bpy.ops.wm.read_factory_settings(use_empty=True); _m.clear()
        k, pose, c, w = ROOTS[r](); solid, ghost = setup(c, w); sc = bpy.context.scene
        def put(part, on):
            for o in k.parts[part]:
                for col in (solid, ghost):
                    if o.name in col.objects: col.objects.unlink(o)
                (solid if on else ghost).objects.link(o)
        def shoot(path):
            bpy.context.view_layer.update(); sc.render.filepath = os.path.abspath(path); bpy.ops.render.render(write_still=True)
        put('base', True); put('move', True); put('lamp', True)
        for o in k.parts['lamp']: o.hide_render = True
        for f in ([int(x) for x in a.frames.split(',')] if a.frames else range(FRAMES)):
            pose(3 * f / (FRAMES - 1)); shoot(f'{a.out}/{r}-{f:02d}.png')
        if a.blend: bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(f'{a.out}/{r}.blend'))
        if a.stills:   # 여덟 상태 — 비트 1 받침(한 줄) · 2 움직임(혼자 씀) · 4 등(다시 떠올림). 없는 부품은 흰 밑그림
            for o in k.parts['lamp']: o.hide_render = False
            for bits in range(8):
                for i, p in enumerate(('base', 'move', 'lamp')): put(p, bool(bits >> i & 1))
                pose(3.0 if bits & 2 else 0.0)
                for i, p in enumerate(('base', 'move', 'lamp')):
                    if not bits >> i & 1:
                        for o in k.parts[p]:
                            for s in o.material_slots: s.material = mat('white')
                shoot(f'{a.out}/{r}-s{bits}.png')
                for p in k.parts.values():
                    for o in p:
                        for s in o.material_slots: s.material = mat(o['color'])
main()
