# world-src/lib/prims.py
# 종이 공예 기본 조각. 조각마다 (verts, faces) 를 만들고 모디파이어(두께 · 모서리 굴림 · 부드럽게)를 적용해
# 메시 객체 하나로 돌려준다. 조각의 지역 좌표는 attribute "pc_lp"(지역 위치, 크기로 나눔)로 남겨
# 재질이 이음선·실밥을 지역 좌표로 그릴 수 있게 한다(합친 뒤에도 남는다).
import bmesh
import bpy
import math
from mathutils import Vector


# ---------- 2D 외곽선 ----------

def _circle(n, r=1.0, start=0.0):
    return [(r * math.cos(start + 2 * math.pi * i / n), r * math.sin(start + 2 * math.pi * i / n)) for i in range(n)]


def outline(shape, **k):
    """이름 붙은 2D 외곽선(반시계). 크기는 대략 지름 2(−1..1)."""
    if shape == "circle":
        return _circle(k.get("n", 32))
    if shape == "star":
        pts, r2 = k.get("points", 5), k.get("inner", 0.45)
        out = []
        for i in range(pts * 2):
            r = 1.0 if i % 2 == 0 else r2
            a = math.pi / 2 + math.pi * i / pts
            out.append((r * math.cos(a), r * math.sin(a)))
        return out
    if shape == "sunburst":  # 끝이 둥근 햇살 (톱니 대신 혹)
        rays, r_in, n = k.get("rays", 12), k.get("inner", 0.72), k.get("n", 96)
        out = []
        for i in range(n):
            a = 2 * math.pi * i / n
            bump = max(0.0, math.cos(a * rays)) ** 0.6
            r = r_in + (1 - r_in) * bump
            out.append((r * math.cos(a), r * math.sin(a)))
        return out
    if shape == "crescent":
        n, off, r2 = k.get("n", 28), k.get("offset", 0.42), k.get("inner", 0.82)
        outer = [(math.cos(a), math.sin(a)) for a in [math.radians(-140 + 280 * i / (n - 1)) for i in range(n)]]
        # 안쪽 원(오른쪽으로 비킨) 위의 점을 거꾸로
        inner = []
        for i in range(n):
            a = math.radians(140 - 280 * i / (n - 1))
            inner.append((off + r2 * math.cos(a), r2 * math.sin(a)))
        pts = outer + inner
        # 안쪽 원이 바깥 원을 벗어나는 점은 바깥 원 안으로 당긴다
        res = []
        for x, y in pts:
            d = math.hypot(x, y)
            if d > 1.0:
                x, y = x / d, y / d
            res.append((x, y))
        # 오른쪽을 비운 초승달이 되도록 x 를 뒤집는다(열린 쪽이 오른쪽)
        return [(-x, y) for x, y in res][::-1]
    if shape == "drop":  # 물방울: 아래 둥글고 위 뾰족
        n = k.get("n", 32)
        out = []
        for i in range(n):
            t = 2 * math.pi * i / n
            x = math.sin(t) * (1 - math.cos(t)) * 0.5 * 1.3
            y = -math.cos(t)
            out.append((x * 0.9, y))
        return out
    if shape == "rounded_rect":
        w, h, r, n = k.get("w", 1.0), k.get("h", 1.0), k.get("r", 0.2), k.get("n", 5)
        out = []
        for cx, cy, a0 in ((w - r, h - r, 0), (-w + r, h - r, 90), (-w + r, -h + r, 180), (w - r, -h + r, 270)):
            for j in range(n + 1):
                a = math.radians(a0 + 90 * j / n)
                out.append((cx + r * math.cos(a), cy + r * math.sin(a)))
        return out
    if shape == "arch":  # 문: 아래 네모, 위 반원
        w, h, n = k.get("w", 0.6), k.get("h", 1.0), k.get("n", 16)
        out = [(w, -h), (w, h - w)]
        for j in range(1, n):
            a = math.pi * j / n
            out.append((w * math.cos(a), h - w + w * math.sin(a)))
        out += [(-w, h - w), (-w, -h)]
        return out
    if shape == "frond":  # 아가미 깃: 줄기 양옆으로 둥근 혹 lobes 쌍
        lobes, n = k.get("lobes", 6), k.get("n", 10)
        L, wmax = 1.0, k.get("width", 0.42)
        top, bot = [], []
        for i in range(lobes * n + 1):
            t = i / (lobes * n)
            env = wmax * (0.35 + 0.65 * math.sin(math.pi * min(1.0, t * 1.05)) ** 0.7)
            wave = abs(math.sin(math.pi * t * lobes))
            scal = 0.5 + 0.5 * (wave ** 0.45 if k.get("round") else wave)
            x = -L + 2 * L * t
            top.append((x, 0.08 + env * scal))
            bot.append((x, -0.08 - env * scal))
        return top + bot[::-1]
    if shape == "leaf":
        n = k.get("n", 24)
        out = []
        for i in range(n):
            t = 2 * math.pi * i / n
            out.append((math.cos(t), 0.5 * math.sin(t) * (1 - 0.2 * math.cos(t))))
        return out
    if shape == "fan":  # 조개 · 부채
        ribs, n = k.get("ribs", 7), k.get("n", 70)
        out = [(0.0, -0.25)]
        for i in range(n + 1):
            a = math.radians(15 + 150 * i / n)
            r = 0.85 + 0.15 * abs(math.cos(math.pi * ribs * i / n))
            out.append((r * math.cos(a), r * math.sin(a) - 0.25))
        return out
    if shape == "tail":  # 지느러미·꼬리: 부채꼴 두 갈래
        return [(0, 0.25), (0.8, 0.95), (1.0, 0.6), (0.75, 0.05), (1.0, -0.6), (0.8, -0.95), (0, -0.25)]
    if shape == "points":
        return [tuple(p) for p in k["pts"]]
    raise ValueError(f"모르는 외곽선 {shape}")


# ---------- 메시 만들기 ----------

def _mesh_obj(name, verts, faces, coll):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], [tuple(f) for f in faces])
    me.validate(clean_customdata=False)
    me.update()
    ob = bpy.data.objects.new(name, me)
    coll.objects.link(ob)
    return ob


def _apply_mods(ob):
    dg = bpy.context.evaluated_depsgraph_get()
    ev = ob.evaluated_get(dg)
    me = bpy.data.meshes.new_from_object(ev)
    old = ob.data
    ob.modifiers.clear()
    ob.data = me
    me.name = ob.name
    bpy.data.meshes.remove(old)


def _finish(ob, thick=0.0, bevel=0.0, bevel_seg=1, subsurf=0, smooth=False, solid_offset=-1.0, bevel_angle=40):
    if thick > 0:
        m = ob.modifiers.new("thick", "SOLIDIFY")
        m.thickness = thick
        m.offset = solid_offset
        m.use_even_offset = True
        m.use_quality_normals = True
    if subsurf > 0:
        m = ob.modifiers.new("soft", "SUBSURF")
        m.levels = subsurf
        m.render_levels = subsurf
    if bevel > 0:
        m = ob.modifiers.new("round", "BEVEL")
        m.width = bevel
        m.segments = bevel_seg
        m.limit_method = "ANGLE"
        m.angle_limit = math.radians(bevel_angle)
        m.harden_normals = False
        m.use_clamp_overlap = True
    _apply_mods(ob)
    if bevel > 0:
        # 짧은 외곽선 변에서 굴림이 겹치면 같은 자리에 꼭짓점이 둘 생긴다 → 굴림이 만든 것만 합친다
        bm = bmesh.new()
        bm.from_mesh(ob.data)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
        bm.to_mesh(ob.data)
        bm.free()
    for p in ob.data.polygons:
        p.use_smooth = smooth
    return ob


def _record_local(ob):
    """지역 위치를 크기로 나눠 pc_lp 로 남긴다: x,y ∈ 약 −1..1, z ∈ 0..1."""
    me = ob.data
    if not me.vertices:
        return
    xs = [v.co.x for v in me.vertices]
    ys = [v.co.y for v in me.vertices]
    zs = [v.co.z for v in me.vertices]
    rx = max(1e-6, max(abs(min(xs)), abs(max(xs))))
    ry = max(1e-6, max(abs(min(ys)), abs(max(ys))))
    z0, z1 = min(zs), max(zs)
    h = max(1e-6, z1 - z0)
    at = me.attributes.new("pc_lp", "FLOAT_VECTOR", "POINT")
    at.data.foreach_set("vector", [c for v in me.vertices for c in (v.co.x / rx, v.co.y / ry, (v.co.z - z0) / h)])


def plate(name, coll, shape="circle", size=(1, 1), thick=0.004, bevel=0.0015, **k):
    """두께 있는 판: 외곽선을 XY 에 놓고 Z 로 두께. size = (가로 반지름, 세로 반지름)."""
    pts = outline(shape, **k)
    sx, sy = size
    verts = [(x * sx, y * sy, 0.0) for x, y in pts]
    ob = _mesh_obj(name, verts, [list(range(len(verts)))], coll)
    _finish(ob, thick=thick, bevel=bevel, bevel_seg=k.get("bevel_seg", 1), solid_offset=1.0, bevel_angle=k.get("bevel_angle", 30))
    _record_local(ob)
    return ob


def lathe(name, coll, profile, seg=24, thick=0.0, bevel=0.0, smooth=True, cap_bottom=True, cap_top=False, subsurf=0):
    """회전체: profile = [(반지름, 높이)…] 아래에서 위로. thick>0 이면 껍질(열린 위)."""
    verts, faces = [], []
    rings = len(profile)
    # 반지름 0 인 고리는 꼭짓점 하나(극)로 모은다 — 겹친 꼭짓점을 만들지 않는다
    idx = []
    for j, (r, z) in enumerate(profile):
        if r <= 1e-7:
            idx.append([len(verts)] * seg)
            verts.append((0.0, 0.0, z))
        else:
            row = []
            for i in range(seg):
                a = 2 * math.pi * i / seg
                row.append(len(verts))
                verts.append((r * math.cos(a), r * math.sin(a), z))
            idx.append(row)
    for j in range(rings - 1):
        for i in range(seg):
            q = [idx[j][i], idx[j][(i + 1) % seg], idx[j + 1][(i + 1) % seg], idx[j + 1][i]]
            f = []
            for v in q:
                if v not in f:
                    f.append(v)
            if len(f) >= 3:
                faces.append(tuple(f))
    if cap_bottom and profile[0][0] > 1e-6:
        faces.append(tuple(reversed(idx[0])))
    if cap_top and profile[-1][0] > 1e-6:
        faces.append(tuple(idx[-1]))
    ob = _mesh_obj(name, verts, faces, coll)
    _finish(ob, thick=thick, bevel=bevel, subsurf=subsurf, smooth=smooth, solid_offset=-1.0)
    _record_local(ob)
    return ob


def cylinder(name, coll, r=0.05, r_top=None, h=0.1, seg=24, thick=0.0, bevel=0.002, open_top=False, smooth=True):
    """원기둥·원뿔대. thick>0 + open_top 이면 컵·모자 같은 껍질."""
    rt = r if r_top is None else r_top
    return lathe(name, coll, [(r, 0.0), (rt, h)], seg=seg, thick=thick, bevel=bevel, smooth=smooth,
                 cap_bottom=True, cap_top=not open_top)


def cone(name, coll, r=0.05, h=0.1, seg=24, bevel=0.0, smooth=True):
    return lathe(name, coll, [(r, 0.0), (0.0, h)], seg=seg, bevel=bevel, smooth=smooth, cap_bottom=True, cap_top=False)


def box(name, coll, size=(0.1, 0.1, 0.1), thick=0.0, open_top=False, bevel=0.002):
    """상자. thick>0 + open_top 이면 뚜껑 없는 골판지 상자(벽 두께)."""
    x, y, z = size[0] / 2, size[1] / 2, size[2]
    verts = [(-x, -y, 0), (x, -y, 0), (x, y, 0), (-x, y, 0), (-x, -y, z), (x, -y, z), (x, y, z), (-x, y, z)]
    faces = [(0, 3, 2, 1), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    if not open_top:
        faces.append((4, 5, 6, 7))
    ob = _mesh_obj(name, verts, faces, coll)
    _finish(ob, thick=thick, bevel=bevel, bevel_seg=2, solid_offset=-1.0, smooth=False)
    _record_local(ob)
    return ob


def blob(name, coll, size=(0.05, 0.05, 0.05), seg=16, rings=10, squash=0.0, smooth=True, subsurf=0):
    """펠트 덩어리: 낮은 면 구를 축별 크기로. squash>0 이면 아래를 납작하게(바닥에 앉음)."""
    sx, sy, sz = size
    verts, faces = [], []
    for j in range(1, rings):
        th = math.pi * j / rings
        for i in range(seg):
            ph = 2 * math.pi * i / seg
            x, y, z = math.sin(th) * math.cos(ph), math.sin(th) * math.sin(ph), -math.cos(th)
            if squash > 0 and z < 0:
                z *= (1 - squash)
            verts.append((x * sx, y * sy, (z + 1) * sz))
    bot = len(verts)
    verts.append((0, 0, sz * squash if squash > 0 else 0.0))
    top = len(verts)
    verts.append((0, 0, 2 * sz))
    for j in range(rings - 2):
        for i in range(seg):
            a, b = j * seg + i, j * seg + (i + 1) % seg
            c, d = (j + 1) * seg + (i + 1) % seg, (j + 1) * seg + i
            faces.append((a, b, c, d))
    for i in range(seg):
        faces.append((bot, (i + 1) % seg, i))
        faces.append((top, (rings - 2) * seg + i, (rings - 2) * seg + (i + 1) % seg))
    ob = _mesh_obj(name, verts, faces, coll)
    _finish(ob, subsurf=subsurf, smooth=smooth)
    _record_local(ob)
    return ob


def ring(name, coll, r=0.03, tube=0.008, seg=20, tseg=8, arc=360.0, smooth=True):
    """고리(손잡이). arc<360 이면 열린 고리. XZ 평면에 선다."""
    verts, faces = [], []
    n = seg if arc >= 360 else seg + 1
    for i in range(n):
        a = math.radians(arc) * i / seg
        cx, cz = r * math.cos(a), r * math.sin(a)
        for j in range(tseg):
            b = 2 * math.pi * j / tseg
            rr = r + tube * math.cos(b)
            verts.append((rr * math.cos(a), tube * math.sin(b), rr * math.sin(a)))
    rows = n if arc >= 360 else n - 1
    for i in range(rows):
        for j in range(tseg):
            a = i * tseg + j
            b = i * tseg + (j + 1) % tseg
            c = ((i + 1) % n) * tseg + (j + 1) % tseg
            d = ((i + 1) % n) * tseg + j
            faces.append((a, b, c, d))
    if arc < 360:
        faces.append(tuple(range(tseg))[::-1])
        faces.append(tuple((n - 1) * tseg + j for j in range(tseg)))
    ob = _mesh_obj(name, verts, faces, coll)
    _finish(ob, smooth=smooth)
    _record_local(ob)
    return ob


def thread(name, coll, pts, radius=0.0015, tseg=6, smooth=True):
    """실: 점들을 잇는 가는 관(곡선 → 메시)."""
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = radius
    cu.bevel_resolution = max(0, (tseg - 4) // 2)
    cu.resolution_u = 4
    cu.use_fill_caps = True
    sp = cu.splines.new("POLY" if len(pts) < 3 else "BEZIER")
    if sp.type == "BEZIER":
        sp.bezier_points.add(len(pts) - 1)
        for bp, p in zip(sp.bezier_points, pts):
            bp.co = Vector(p)
            bp.handle_left_type = bp.handle_right_type = "AUTO"
    else:
        sp.points.add(len(pts) - 1)
        for pp, p in zip(sp.points, pts):
            pp.co = (*p, 1.0)
    ob = bpy.data.objects.new(name, cu)
    coll.objects.link(ob)
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    mo = bpy.data.objects.new(name, me)
    coll.objects.link(mo)
    bpy.data.objects.remove(ob)
    bpy.data.curves.remove(cu)
    for p in mo.data.polygons:
        p.use_smooth = smooth
    _record_local(mo)
    return mo


def strip(name, coll, length=0.1, width=0.02, folds=4, depth=0.01, thick=0.0015):
    """접힌 띠(아코디언): X 를 따라 folds 번 지그재그로 접힌 종이 띠."""
    verts, faces = [], []
    n = folds + 1
    for i in range(n + 1):
        x = -length / 2 + length * i / n
        z = depth if i % 2 else 0.0
        verts += [(x, -width / 2, z), (x, width / 2, z)]
    for i in range(n):
        faces.append((2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1))
    ob = _mesh_obj(name, verts, faces, coll)
    _finish(ob, thick=thick, solid_offset=0.0)
    _record_local(ob)
    return ob


PRIMS = {
    "plate": plate, "lathe": lathe, "cylinder": cylinder, "cone": cone, "box": box,
    "blob": blob, "ring": ring, "thread": thread, "strip": strip,
}
