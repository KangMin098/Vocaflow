# world-src/lib/measure.py
# 재서 확인하기(스킬 §2). 모두 평가된 세계 좌표로 잰다. 각 함수는 (ok, 값) 을 돌려준다.
import bpy
import bmesh
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree


def tris(ob):
    me = ob.data
    me.calc_loop_triangles()
    return len(me.loop_triangles)


def bbox_world(ob):
    pts = [ob.matrix_world @ Vector(c) for c in ob.bound_box]
    lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    return lo, hi


def winding_errors(ob):
    """이웃한 두 면이 공유 모서리를 같은 방향으로 돌면 한쪽이 뒤집힌 것. 개수를 센다."""
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bad = 0
    for e in bm.edges:
        if len(e.link_loops) == 2:
            l1, l2 = e.link_loops
            if l1.vert == l2.vert:
                bad += 1
    bm.free()
    return bad


def negative_scale(ob):
    s = ob.matrix_world.to_scale()
    return s.x * s.y * s.z < 0


def duplicate_verts(ob, eps=1e-5):
    """같은 조각(pc_lp 가 같은 섬) 안의 겹친 꼭짓점. 조각 경계는 연결 성분으로 본다."""
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bm.verts.ensure_lookup_table()
    # 연결 성분 번호
    comp = [-1] * len(bm.verts)
    c = 0
    for v in bm.verts:
        if comp[v.index] >= 0:
            continue
        stack = [v]
        comp[v.index] = c
        while stack:
            x = stack.pop()
            for e in x.link_edges:
                o = e.other_vert(x)
                if comp[o.index] < 0:
                    comp[o.index] = c
                    stack.append(o)
        c += 1
    kd = KDTree(len(bm.verts))
    for v in bm.verts:
        kd.insert(v.co, v.index)
    kd.balance()
    dup = 0
    for v in bm.verts:
        for co, idx, dist in kd.find_range(v.co, eps):
            if idx > v.index and comp[idx] == comp[v.index]:
                dup += 1
    bm.free()
    return dup


def bvh_world(ob):
    dg = bpy.context.evaluated_depsgraph_get()
    ev = ob.evaluated_get(dg)
    me = ev.to_mesh()
    verts = [ob.matrix_world @ v.co for v in me.vertices]
    me.calc_loop_triangles()
    polys = [tuple(t.vertices) for t in me.loop_triangles]
    ev.to_mesh_clear()
    return BVHTree.FromPolygons(verts, polys, all_triangles=True)


def overlap_pairs(a, b):
    return len(bvh_world(a).overlap(bvh_world(b)))


def in_camera(cam, ob, margin=0.04):
    sc = bpy.context.scene
    lo, hi = bbox_world(ob)
    corners = [Vector((x, y, z)) for x in (lo.x, hi.x) for y in (lo.y, hi.y) for z in (lo.z, hi.z)]
    worst = 1.0
    for p in corners:
        co = world_to_camera_view(sc, cam, p)
        worst = min(worst, co.x - margin, 1 - margin - co.x, co.y - margin, 1 - margin - co.y)
    return worst >= 0, worst


def asset_checks(ob, budget):
    """물건 하나의 기하 검사. 반환 dict(검사 → {ok, value})."""
    r = {}
    t = tris(ob)
    r["tris"] = {"ok": t <= budget["tris"], "value": t, "limit": budget["tris"]}
    w = winding_errors(ob)
    r["winding"] = {"ok": w == 0, "value": w}
    r["neg_scale"] = {"ok": not negative_scale(ob), "value": negative_scale(ob)}
    d = duplicate_verts(ob)
    r["dup_verts"] = {"ok": d == 0, "value": d}
    lo, hi = bbox_world(ob)
    r["grounded"] = {"ok": abs(lo.z) <= 0.001, "value": round(lo.z, 5)}
    return r
