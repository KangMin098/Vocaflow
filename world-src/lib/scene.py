# world-src/lib/scene.py
# 장면 자료(scenes/<id>.json) → 내려놓기로 자리마다 놓일 점을 정하고 → 문장–상태 표가 기하로 참인지 잰 뒤 →
# 한 명령으로 네 산출: ① 실시간 glb 묶음(room.glb + scene.bundle.json) ② 고정 카메라 렌더 1536×1024
# ③ 2.5D 조각 묶음(배경 + 조각 + 깊이 + 자리의 화면 점) ④ 낱말 카드.
# 물건·핍은 내보낸 glb 를 그대로 들여와 쓴다(앱이 받을 것과 같은 것을 잰다).
import bpy
import json
import math
import os
import shutil
import time

import numpy as np
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector
from mathutils.bvhtree import BVHTree

from .build import build_thing
from .env import BUILD, OUT_WEB, ROOT, CheckFailed, ensure_dir, file_sha, reset_scene, setup_render, spec_sha
from .export import export_glb, reimport_measure
from .shoot import light_rig, render

GAP = 0.0005  # 내려놓은 뒤 띄우는 틈(겹침 0 을 확실히)


def _load(*p):
    with open(os.path.join(ROOT, *p), encoding="utf-8") as f:
        return json.load(f)


# ---------- 들여오기 ----------

def _import_glb(path, name):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.data.objects if o not in before]
    rigs = [o for o in new if o.type == "ARMATURE"]
    # glTF 들여오기는 뼈 모양용 메시(원점의 작은 구)를 따로 만든다 — 뼈대가 있으면 그 자식 메시만 몸으로 센다
    meshes = [o for o in new if o.type == "MESH" and (not rigs or o.parent in rigs)]
    for o in new:
        if o.type == "MESH" and o not in meshes:
            o.hide_render = True
    roots = [o for o in new if o.parent is None and (o.type != "MESH" or o in meshes)]
    for o in new:
        o.name = f"{name}.{o.name}"
    return {"roots": roots, "meshes": meshes, "all": new}


def _move(item, xyz, rot_z=0.0):
    for r in item["roots"]:
        r.location = Vector(xyz)
        r.rotation_mode = "XYZ"
        r.rotation_euler = (r.rotation_euler.x, r.rotation_euler.y, math.radians(rot_z))
    bpy.context.view_layer.update()


def _world_tris(objs):
    """평가된(뼈 변형 포함) 세계 좌표 삼각형. (verts, tris, 삼각형마다 주인 이름)."""
    dg = bpy.context.evaluated_depsgraph_get()
    verts, tris, owner = [], [], []
    for name, ob in objs:
        ev = ob.evaluated_get(dg)
        me = ev.to_mesh()
        base = len(verts)
        mw = ob.matrix_world
        verts.extend(mw @ v.co for v in me.vertices)
        me.calc_loop_triangles()
        for t in me.loop_triangles:
            tris.append(tuple(base + i for i in t.vertices))
            owner.append(name)
        ev.to_mesh_clear()
    return verts, tris, owner


def _bvh(verts, tris):
    return BVHTree.FromPolygons(verts, tris, all_triangles=True)


class World:
    """장면의 단단한 것들. 움직이는 물건 하나를 빼고 나머지를 하나의 BVH 로 잰다."""

    def __init__(self):
        self.items = {}  # 이름 → {"meshes": [...], "roots": [...]}

    def add(self, name, item):
        self.items[name] = item

    def static(self, exclude):
        objs = [(n, m) for n, it in self.items.items() if n not in exclude for m in it["meshes"]]
        v, t, o = _world_tris(objs)
        return v, t, o, _bvh(v, t)

    def thing_tris(self, name):
        return _world_tris([(name, m) for m in self.items[name]["meshes"]])


def _bbox(verts):
    a = np.array([tuple(v) for v in verts])
    return Vector(a.min(0)), Vector(a.max(0))


def _drop(world, thing, xy, z0):
    """물건을 (xy, z0) 에서 곧장 내린다. 물건 꼭짓점→아래 광선, 아래 것 꼭짓점→위 광선 중 가장 짧은 거리.
    반환 (놓인 z, 받친 것의 이름)."""
    _move(world.items[thing], (xy[0], xy[1], z0))
    sv, st, so, sb = world.static({thing})
    tv, tt, _ = world.thing_tris(thing)
    tb = _bvh(tv, tt)
    lo, hi = _bbox(tv)
    best, who = None, None
    down = Vector((0, 0, -1))
    for v in tv:
        hit = sb.ray_cast(v, down)
        if hit[0] is not None and (best is None or hit[3] < best):
            best, who = hit[3], so[hit[2]]
    tri_owner_of_vert = {}
    for ti, tri in enumerate(st):
        for vi in tri:
            tri_owner_of_vert.setdefault(vi, so[ti])
    up = Vector((0, 0, 1))
    for vi, s in enumerate(sv):
        if lo.x - 1e-4 <= s.x <= hi.x + 1e-4 and lo.y - 1e-4 <= s.y <= hi.y + 1e-4 and s.z <= hi.z:
            hit = tb.ray_cast(s, up)
            if hit[0] is not None and (best is None or hit[3] < best):
                best, who = hit[3], tri_owner_of_vert.get(vi)
    if best is None:
        raise CheckFailed(f"{thing}: {xy} 아래에 받칠 것이 없다")
    z = z0 - best + GAP
    _move(world.items[thing], (xy[0], xy[1], z))
    return z, who


def _overlaps(world, thing):
    sv, st, so, sb = world.static({thing})
    tv, tt, _ = world.thing_tris(thing)
    pairs = _bvh(tv, tt).overlap(sb)
    names = sorted({so[j] for _, j in pairs})
    return len(pairs), names


def _support(world, thing):
    """지금 자리에서 2mm 안에 받치는 것(없으면 None)."""
    sv, st, so, sb = world.static({thing})
    tv, tt, _ = world.thing_tris(thing)
    best, who = None, None
    for v in tv:
        hit = sb.ray_cast(v, Vector((0, 0, -1)), 0.002)
        if hit[0] is not None and (best is None or hit[3] < best):
            best, who = hit[3], so[hit[2]]
    return who


def _above(world, thing):
    """물건 윗면 가운데에서 위로 쏜 광선이 처음 닿는 것."""
    sv, st, so, sb = world.static({thing})
    tv, tt, _ = world.thing_tris(thing)
    lo, hi = _bbox(tv)
    c = Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, hi.z + 1e-4))
    hit = sb.ray_cast(c, Vector((0, 0, 1)), 1.0)
    return so[hit[2]] if hit[0] is not None else None


# ---------- 자리 ----------

def _host_box(world, host, set_hosts):
    if host in set_hosts:
        h = set_hosts[host]
        lo = Vector((h["xy"][0] - h["size"][0] / 2, h["xy"][1] - h["size"][1] / 2, h["top"] - 0.012))
        hi = Vector((h["xy"][0] + h["size"][0] / 2, h["xy"][1] + h["size"][1] / 2, h["top"]))
        return lo, hi
    v, _, _ = world.thing_tris(host)
    return _bbox(v)


def _host_name(host, set_hosts):
    return "set" if host in set_hosts else host


def _hands(world):
    rig = next(o for o in world.items["pip"]["all"] if o.type == "ARMATURE")
    pts = []
    for side in ("R", "L"):
        pb = rig.pose.bones[f"hand.{side}"]
        pts.append(rig.matrix_world @ pb.tail)
    return pts


def _pose_pip(world, clip, frame=None):
    rig = next(o for o in world.items["pip"]["all"] if o.type == "ARMATURE")
    if rig.animation_data is None:
        rig.animation_data_create()
    act = next((a for a in bpy.data.actions if a.name == clip or a.name.startswith(clip + "_") or a.name.startswith(clip + ".")), None)
    if act is None:
        raise CheckFailed(f"핍 동작 {clip} 를 glb 에서 못 찾았다: {[a.name for a in bpy.data.actions]}")
    rig.animation_data.action = act
    if hasattr(rig.animation_data, "action_slot") and act.slots:
        rig.animation_data.action_slot = act.slots[0]
    f = frame if frame is not None else int(act.frame_range[1])
    bpy.context.scene.frame_set(f)
    bpy.context.view_layer.update()
    return act.name


def _place_hands(world, thing, offset_xy):
    """핍이 받는 자세(receive 끝)에서 두 손 사이에 물건을 둔다. 앞(−Y)·위아래로 찾아 겹치지 않으면서
    두 손에서 가장 가까운 점(손까지 거리의 큰 쪽이 가장 작은 점)을 고른다. 차례가 정해져 있어 결정적."""
    h = _hands(world)
    mid = (h[0] + h[1]) / 2
    _move(world.items[thing], (0.0, 0.0, 0.0))
    tv0, tt, _ = world.thing_tris(thing)
    lo, hi = _bbox(tv0)
    cx, cy, cz = (lo.x + hi.x) / 2, (lo.y + hi.y) / 2, (lo.z + hi.z) / 2
    _move(world.items[thing], (5.0, 5.0, 0.0))
    sv, st, so, sb = world.static({thing})
    best = None
    for iy in range(0, 26):
        for iz in range(-8, 9):
            off = Vector((mid.x - cx, mid.y - cy - 0.003 * iy, mid.z - cz + 0.004 * iz))
            tv = [v + off for v in tv0]
            tb = _bvh(tv, tt)
            if tb.overlap(sb):
                continue
            d = max(tb.find_nearest(p)[3] for p in h)
            if best is None or d < best[0] - 1e-9:
                best = (d, off.copy())
    if best is None:
        raise CheckFailed(f"{thing}: 핍 손 앞에 겹치지 않는 자리를 못 찾았다")
    _move(world.items[thing], best[1])
    return best[1], h


def _resolve(world, scene, set_hosts, floor_z, thing, slot_name):
    s = scene["slots"][slot_name]
    host = s["host"]
    if s["rel"] == "with":
        _pose_pip(world, s.get("clip", "receive"))
        p, _ = _place_hands(world, thing, s["xy"])
        _pose_pip(world, scene["pip"].get("clip", "idle"), 0)
        return p
    if host == "pip":
        base = world.items["pip"]["roots"][0].location
    elif host in set_hosts:
        base = Vector((*set_hosts[host]["xy"], 0))
    else:
        base = world.items[host]["roots"][0].location
    xy = (base.x + s["xy"][0], base.y + s["xy"][1])
    lo, hi = _host_box(world, host, set_hosts)
    if s["rel"] == "under":
        z0 = floor_z + 0.003
    else:
        z0 = hi.z + 0.02
    z, _ = _drop(world, thing, xy, z0)
    return Vector((xy[0], xy[1], z))


def _truth(world, scene, set_hosts, thing, slot_name, pip_h):
    """자리의 관계가 기하로 참인가. 이유 문자열과 함께."""
    s = scene["slots"][slot_name]
    host, rel = s["host"], s["rel"]
    n, who = _overlaps(world, thing)
    if n:
        return False, f"겹침 {n} ({who})"
    tv, _, _ = world.thing_tris(thing)
    lo, hi = _bbox(tv)
    c = (lo + hi) / 2
    if rel == "with":
        h = _hands(world)
        tb = _bvh(*world.thing_tris(thing)[:2])
        d = [tb.find_nearest(p)[3] for p in h]
        ok = max(d) < 0.03
        return ok, f"두 손에서 물건까지 {[round(x, 4) for x in d]} m"
    sup = _support(world, thing)
    hlo, hhi = _host_box(world, host, set_hosts)
    inside_xy = hlo.x <= c.x <= hhi.x and hlo.y <= c.y <= hhi.y
    hh = hhi.z - hlo.z
    if rel == "under":
        above = _above(world, thing)
        ok = above == host and sup == "set" and inside_xy
        return ok, f"위={above} 받침={sup} 안쪽={inside_xy}"
    if rel == "in":
        ok = sup == host and inside_xy and lo.z < hlo.z + 0.3 * hh
        return ok, f"받침={sup} 안쪽={inside_xy} 바닥 {lo.z:.4f} < {hlo.z + 0.3 * hh:.4f}"
    if rel == "on":
        if host == "pip":
            ok = sup == "pip" and lo.z > pip_h[0] + 0.7 * (pip_h[1] - pip_h[0])
            return ok, f"받침={sup} 바닥 {lo.z:.4f}"
        if host in set_hosts:
            ok = sup == "set" and inside_xy and abs(lo.z - set_hosts[host]["top"]) < 0.003
            return ok, f"받침={sup} 안쪽={inside_xy} 바닥 {lo.z:.4f} 윗면 {set_hosts[host]['top']}"
        ok = sup == host and inside_xy and lo.z > hlo.z + 0.4 * hh
        return ok, f"받침={sup} 안쪽={inside_xy} 바닥 {lo.z:.4f} > {hlo.z + 0.4 * hh:.4f}"
    return False, f"모르는 관계 {rel}"


# ---------- 카메라 · 조각 ----------

def _camera(scene_cfg, coll, room_lo, room_hi, w, h):
    az, el = math.radians(scene_cfg["az"]), math.radians(scene_cfg["el"])
    d = Vector((math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el)))
    center = Vector(((room_lo.x + room_hi.x) / 2, (room_lo.y + room_hi.y) / 2, 0.12))
    cam = bpy.data.cameras.new("scene.cam")
    cam.type = "ORTHO"
    cam.clip_start = 0.01
    cam.clip_end = 50
    oc = bpy.data.objects.new("scene.cam", cam)
    coll.objects.link(oc)
    oc.location = center + d * 6
    oc.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.camera = oc
    sc = bpy.context.scene
    sc.render.resolution_x, sc.render.resolution_y = w, h
    cam.sensor_fit = "HORIZONTAL"
    cam.ortho_scale = (room_hi.x - room_lo.x) * 1.04
    bpy.context.view_layer.update()
    return oc, d


def _screen(cam, p, w, h):
    co = world_to_camera_view(bpy.context.scene, cam, p)
    return [round(co.x * w, 2), round((1 - co.y) * h, 2)], co.z


def _crop_save(src, dst):
    img = bpy.data.images.load(src)
    w, h = img.size
    a = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)
    ys, xs = np.nonzero(a[:, :, 3] > 0.004)
    if len(xs) == 0:
        bpy.data.images.remove(img)
        raise CheckFailed(f"빈 조각 {src}")
    x0, x1, y0, y1 = int(xs.min()), int(xs.max()) + 1, int(ys.min()), int(ys.max()) + 1
    crop = a[y0:y1, x0:x1, :].copy()
    out = bpy.data.images.new(os.path.basename(dst), x1 - x0, y1 - y0, alpha=True)
    out.pixels.foreach_set(crop.ravel())
    out.filepath_raw = dst
    out.file_format = "PNG"
    out.save()
    bpy.data.images.remove(out)
    bpy.data.images.remove(img)
    # 화면 px(위가 0): 아래에서 센 y0..y1 을 뒤집는다
    return {"x": x0, "y": h - y1, "w": x1 - x0, "h": y1 - y0}


def _solo(objs_visible):
    keep = set(objs_visible)
    for o in bpy.context.scene.objects:
        if o.type in ("MESH",):
            o.hide_render = o not in keep


def _split_front(item, cut, name, coll):
    """주인의 앞 벽(면 가운데가 앞쪽 cut 비율 안)을 떼어 2.5D 앞 층 조각으로 만든다(장면 안에서만)."""
    ob = item["meshes"][0]
    me = ob.data
    ys = [v.co.y for v in me.vertices]
    # glTF 들여오기 후 메시 축은 Blender 와 같다(Z 위)
    y0, y1 = min(ys), max(ys)
    lim = y0 + (y1 - y0) * cut
    front = bpy.data.meshes.new(name)
    vs = [v.co.copy() for v in me.vertices]
    fs = [tuple(p.vertices) for p in me.polygons if sum(vs[i].y for i in p.vertices) / len(p.vertices) < lim]
    front.from_pydata(vs, [], fs)
    front.materials.append(me.materials[0])
    uv_src = me.uv_layers.active
    if uv_src:
        uv = front.uv_layers.new(name=uv_src.name)
        src_polys = [p for p in me.polygons if sum(vs[i].y for i in p.vertices) / len(p.vertices) < lim]
        k = 0
        for p in src_polys:
            for li in p.loop_indices:
                uv.data[k].uv = uv_src.data[li].uv
                k += 1
    fo = bpy.data.objects.new(name, front)
    coll.objects.link(fo)
    fo.matrix_world = ob.matrix_world.copy()
    return fo, len(fs)


# ---------- 본체 ----------

def make_scene(scene_id, args):
    t0 = time.time()
    quick = "--quick" in args
    scene = _load("scenes", f"{scene_id}.json")
    setspec = _load("sets", f"{scene['set']}.json")
    set_hosts = setspec.get("hosts", {})
    sc = reset_scene()
    coll = sc.collection
    out = ensure_dir(os.path.join(OUT_WEB, "scenes", scene_id))
    bdir = ensure_dir(os.path.join(BUILD, "scenes", scene_id))

    # 세트: 같은 조립·굽기 길, 원래 좌표로 되돌려 둔다
    room, info = build_thing(setspec, coll, 1024, os.path.join(bdir, "room.tex.png"))
    room.location = Vector(info["offset"])
    room_glb = os.path.join(out, "room.glb")
    export_glb([room], room_glb)
    room_m = reimport_measure(room_glb)
    world = World()
    world.add("set", {"meshes": [room], "roots": [room], "all": [room]})
    floor_z = setspec["floor_z"]
    hit = _bvh(*world.thing_tris("set")[:2]).ray_cast(Vector((0.0, -0.3, 1.0)), Vector((0, 0, -1)))
    if hit[0] is None or abs(hit[0].z - floor_z) > 1e-3:
        raise CheckFailed(f"바닥 윗면이 floor_z={floor_z} 가 아니다: {hit[0]}")

    glbs = {}
    for t in scene["things"]:
        p = os.path.join(OUT_WEB, "things", f"{t['word']}.glb")
        if not os.path.exists(p):
            raise CheckFailed(f"{t['word']}.glb 가 없다 — 먼저 thing {t['word']}")
        world.add(t["id"], _import_glb(p, t["id"]))
        glbs[t["id"]] = p
    pip_glb = os.path.join(OUT_WEB, "pip", "pip.glb")
    world.add("pip", _import_glb(pip_glb, "pip"))
    _pose_pip(world, scene["pip"].get("clip", "idle"), 0)

    # 고정 물건과 핍을 곳에 놓는다(바닥으로 내린다)
    places = scene["places"]
    movable = [t["id"] for t in scene["things"] if not t.get("fixed")]
    # 놓기 전에는 모두 방 밖에(원점에 겹쳐 있으면 서로 받쳐 떠 버린다 — 2026-12-25 침대가 상자 위에 3cm 떴다)
    park = {k: (2.0 + i * 0.6, 2.0, 0.0) for i, k in enumerate([t["id"] for t in scene["things"]] + ["pip"])}
    for k, p in park.items():
        _move(world.items[k], p)
    for t in scene["things"]:
        if t.get("fixed"):
            xy = places[t["at"]]["xy"]
            _drop(world, t["id"], xy, floor_z + 0.05)
    pp = places[scene["pip"]["at"]]["xy"]
    _drop(world, "pip", pp, floor_z + 0.05)
    for t in scene["things"]:
        if t.get("fixed"):
            lo, _ = _bbox(world.thing_tris(t["id"])[0])
            if not (floor_z - 1e-4 <= lo.z <= floor_z + 0.004):  # 바닥 또는 깔개(두께 2mm) 위
                raise CheckFailed(f"{t['id']} 가 바닥에 닿지 않았다: 바닥 z {lo.z:.4f}")
    pv, _, _ = world.thing_tris("pip")
    plo, phi = _bbox(pv)
    pip_h = (plo.z, phi.z)

    # 자리마다 · 받는 물건마다 놓일 점(다른 움직이는 물건은 방 밖)
    resolved, truth = {}, []
    for name, s in scene["slots"].items():
        resolved[name] = {}
        for th in s["accepts"]:
            p = _resolve(world, scene, set_hosts, floor_z, th, name)
            if s["rel"] == "with":
                _pose_pip(world, s.get("clip", "receive"))
            _move(world.items[th], p)
            ok, why = _truth(world, scene, set_hosts, th, name, pip_h)
            if s["rel"] == "with":
                _pose_pip(world, scene["pip"].get("clip", "idle"), 0)
            resolved[name][th] = {"pos": [round(v, 5) for v in p], "true_here": ok, "why": why}
            _move(world.items[th], park[th])

    # 문장–상태 표: 목표 자리에서 참 + 다른 자리에서는 그 문장이 거짓(문장이 자리를 하나로 고른다)
    for task in scene["tasks"]:
        (th, slot), = task["goal"].items()
        here = resolved[slot][th]["true_here"]
        others = []
        for other, s2 in scene["slots"].items():
            if other == slot or th not in s2["accepts"]:
                continue
            if s2["rel"] == "with":
                _pose_pip(world, s2.get("clip", "receive"))
            _move(world.items[th], resolved[other][th]["pos"])
            ok2, _ = _truth(world, scene, set_hosts, th, slot, pip_h)
            if s2["rel"] == "with":
                _pose_pip(world, scene["pip"].get("clip", "idle"), 0)
            _move(world.items[th], park[th])
            if ok2:
                others.append(other)
        truth.append({"say": task["say"], "thing": th, "slot": slot, "ok": here and not others,
                      "why": resolved[slot][th]["why"], "also_true_at": others})
    # 심은 결함: 표를 일부러 틀리게(cup → box.on 대신 box.in 의 문장을 bed.on 자리로) 하면 검사가 떨어져야 한다
    _move(world.items["cup"], resolved["bed.on"]["cup"]["pos"])
    planted_ok, planted_why = _truth(world, scene, set_hosts, "cup", "box.in", pip_h)
    _move(world.items["cup"], park["cup"])
    planted = {"claim": "cup@bed.on 을 box.in 이라 적은 표", "caught": not planted_ok, "why": planted_why}

    # 처음 상태로
    start = {}
    for t in scene["things"]:
        if t.get("fixed"):
            continue
        if t["at"] in scene["slots"]:
            p = resolved[t["at"]][t["id"]]["pos"]
        else:
            xy = places[t["at"]]["xy"]
            z, _ = _drop(world, t["id"], xy, floor_z + 0.05)
            p = [xy[0], xy[1], z]
        _move(world.items[t["id"]], p)
        start[t["id"]] = [round(v, 5) for v in p]

    # ---- ② 고정 카메라 렌더 ----
    W, H = scene["camera"]["render"]
    rlo, rhi = _bbox(world.thing_tris("set")[0])
    cam, view_d = _camera(scene["camera"], coll, rlo, rhi, W, H)
    light_rig(coll, center=Vector((0, 0, 0.1)), span=1.4)
    setup_render(W // 2 if quick else W, H // 2 if quick else H, transparent=False, samples=16 if quick else None)
    sc.render.resolution_x, sc.render.resolution_y = (W // 2, H // 2) if quick else (W, H)
    shots = {}
    _solo([o for it in world.items.values() for o in it["meshes"]])
    p = render(os.path.join(out, "render.png"))
    shots["render"] = file_sha(p)
    # 배경 = 세트만, 불투명(방 밖 하늘색까지 같은 렌더 — 투명으로 찍으면 합성에서 흰 빈칸이 된다)
    ensure_dir(os.path.join(out, "pieces"))
    _solo(world.items["set"]["meshes"])
    bg = render(os.path.join(out, "pieces", "background.png"))

    # ---- ③ 2.5D 조각 ----(투명 RGBA 로 다시 — 고정 렌더가 RGB 로 바꿔 두었다)
    setup_render(W // 2 if quick else W, H // 2 if quick else H, transparent=True, samples=16 if quick else None)
    pieces, depth = {}, {}
    box = world.items["box"]
    front_cut = next(t for t in scene["things"] if t["id"] == "box").get("front_cut", 0.3)
    box_front, nfront = _split_front(box, front_cut, "box.front", coll)
    box_front.hide_render = True
    ensure_dir(os.path.join(out, "pieces"))
    rw, rh = sc.render.resolution_x, sc.render.resolution_y

    def piece(key, objs):
        _solo(objs)
        tmp = os.path.join(bdir, f"piece-{key}.png")
        render(tmp)
        rect = _crop_save(tmp, os.path.join(out, "pieces", f"{key}.png"))
        return rect

    for key in ("bed", "pip"):
        pieces[key] = {"rect": piece(key, world.items[key]["meshes"])}
    pieces["box"] = {"rect": piece("box", box["meshes"])}
    pieces["box.front"] = {"rect": piece("box.front", [box_front])}
    _pose_pip(world, scene["slots"]["pip.hands"].get("clip", "receive"))
    pieces["pip.receive"] = {"rect": piece("pip.receive", world.items["pip"]["meshes"])}
    _pose_pip(world, scene["pip"].get("clip", "idle"), 0)
    for m in movable:
        pieces[m] = {"rect": piece(m, world.items[m]["meshes"])}

    def ground_anchor(name):
        v, _, _ = world.thing_tris(name)
        lo, hi = _bbox(v)
        return Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z))

    for key in ("bed", "box", "pip") + tuple(movable):
        a = ground_anchor(key)
        scr, dist = _screen(cam, a, rw, rh)
        pieces[key]["anchor"] = scr
        pieces[key]["depth"] = round(-dist, 5)
    pieces["box.front"]["anchor"] = pieces["box"]["anchor"]
    pieces["box.front"]["depth"] = round(pieces["box"]["depth"] + 0.004, 5)
    pieces["pip.receive"]["anchor"] = pieces["pip"]["anchor"]
    pieces["pip.receive"]["depth"] = pieces["pip"]["depth"]
    # 움직이는 물건의 조각 기준점은 지금(처음) 자리에서 잰 것 — 정사영이라 어디로 옮겨도 같은 차이

    # 자리의 화면 점과 깊이
    for name, s in scene["slots"].items():
        for th, r in resolved[name].items():
            p = Vector(r["pos"])
            v, _, _ = world.thing_tris(th)
            # 물건의 지금 바닥 가운데 → 놓일 점으로 옮긴 만큼
            cur = ground_anchor(th)
            loc = world.items[th]["roots"][0].location
            target = p + (cur - loc)
            scr, dist = _screen(cam, target, rw, rh)
            r["screen"] = scr
            hostd = pieces["pip" if s["host"] == "pip" else s["host"]]["depth"] if s["host"] in ("pip", "bed", "box") else None
            if s["rel"] == "under":
                r["depth"] = round(hostd - 0.002, 5)
            elif s["rel"] == "in":
                r["depth"] = round(hostd + 0.002, 5)
            elif hostd is not None:
                r["depth"] = round(hostd + 0.006, 5)
            else:
                r["depth"] = round(-dist, 5)
    for name, s in scene["slots"].items():
        for th, r in resolved[name].items():
            r["pick"] = [r["pos"][0], r["pos"][1]]
    start_screen = {}
    for m in movable:
        start_screen[m] = {"screen": pieces[m]["anchor"], "depth": pieces[m]["depth"]}

    # 2.5D 합성이 고정 렌더와 같은 그림인지(조각 자르기·기준점 검산): 처음 상태로 합성해 차이를 잰다
    comp = _composite(out, pieces, start_screen, scene, rw, rh)
    diff = _diff(os.path.join(out, "render.png"), comp)

    # ---- ④ 낱말 카드 ----
    cards = {}
    ensure_dir(os.path.join(out, "cards"))
    for t in scene["things"]:
        src = os.path.join(OUT_WEB, "cards", f"{t['word']}.png")
        if os.path.exists(src):
            shutil.copyfile(src, os.path.join(out, "cards", f"{t['word']}.png"))
            cards[t["word"]] = f"cards/{t['word']}.png"

    # 목표 상태 렌더(검수용 작은 그림)
    setup_render(768, 512, transparent=False, samples=16)
    sc.render.film_transparent = False
    _solo([o for it in world.items.values() for o in it["meshes"]])
    goal_shots = []
    if not quick:
        for i, task in enumerate(scene["tasks"]):
            (th, slot), = task["goal"].items()
            for m in movable:
                _move(world.items[m], start[m])
            if scene["slots"][slot]["rel"] == "with":
                _pose_pip(world, scene["slots"][slot].get("clip", "receive"))
            _move(world.items[th], resolved[slot][th]["pos"])
            gp = render(os.path.join(bdir, f"goal-{i + 1}.png"))
            goal_shots.append(gp)
            _pose_pip(world, scene["pip"].get("clip", "idle"), 0)

    # ---- ① 묶음 ----
    def to_gltf(p):
        return [round(p[0], 5), round(p[2], 5), round(-p[1], 5)]

    fixed_pos = {}
    for t in scene["things"]:
        if t.get("fixed"):
            fixed_pos[t["id"]] = [round(v, 5) for v in world.items[t["id"]]["roots"][0].location]
    fixed_pos["pip"] = [round(v, 5) for v in world.items["pip"]["roots"][0].location]
    proj = _projection(cam, rw, rh)
    bundle = {
        "scene": scene, "scene_sha": spec_sha(scene), "set_sha": spec_sha(setspec),
        "units": "m", "axes": "blender Z-up; gltf = (x, z, -y)",
        "room": {"glb": "room.glb", "tris": room_m["tris"], "bytes": room_m["glb_bytes"]},
        "glb": {t["id"]: f"../../things/{t['word']}.glb" for t in scene["things"]} | {"pip": "../../pip/pip.glb"},
        "fixed": fixed_pos, "start": start, "floor_z": floor_z,
        "resolved": resolved, "truth": truth, "planted": planted,
        "camera": {"az": scene["camera"]["az"], "el": scene["camera"]["el"], "fov_deg": scene["camera"]["fov_deg"],
                   "ortho_scale": cam.data.ortho_scale, "size": [rw, rh], "location": list(cam.location), "projection": proj},
        "background": "pieces/background.png",
        "pieces": {k: {**v, "png": f"pieces/{k}.png"} for k, v in pieces.items()},
        "start_screen": start_screen,
        "pick_radius": {"world_m": 0.07, "screen_px": round(0.07 / cam.data.ortho_scale * rw, 1)},
        "cards": cards, "render": "render.png",
        "composite_vs_render": diff,
    }
    with open(os.path.join(out, "scene.bundle.json"), "w", encoding="utf-8") as f:
        json.dump(bundle, f, ensure_ascii=False, indent=1)

    fails = [f"표 거짓: {r['say']} — {r['why']} 또 참: {r['also_true_at']}" for r in truth if not r["ok"]]
    fails += [f"놓일 점에서 관계 거짓: {n}/{th} — {r['why']}" for n, rr in resolved.items() for th, r in rr.items() if not r["true_here"]]
    if not planted["caught"]:
        fails.append("심은 표 결함을 못 잡았다")
    if diff["mean_abs"] > 0.06:
        fails.append(f"2.5D 합성과 렌더 차이 {diff['mean_abs']}")
    return {"verdict": "FAIL" if fails else "PASS", "fails": fails, "truth": [(r["say"], r["ok"]) for r in truth],
            "planted_caught": planted["caught"], "front_faces": nfront, "room_tris": room_m["tris"],
            "composite_diff": diff, "goal_renders": len(goal_shots), "secs": round(time.time() - t0, 1)}


def _projection(cam, w, h):
    """세계(Blender) 점 → 화면 px 의 1차 변환(정사영이라 정확): [[ax, ay, az, b] 두 줄]."""
    rows = []
    o = _screen(cam, Vector((0, 0, 0)), w, h)[0]
    ex = _screen(cam, Vector((1, 0, 0)), w, h)[0]
    ey = _screen(cam, Vector((0, 1, 0)), w, h)[0]
    ez = _screen(cam, Vector((0, 0, 1)), w, h)[0]
    for i in range(2):
        rows.append([round(ex[i] - o[i], 4), round(ey[i] - o[i], 4), round(ez[i] - o[i], 4), round(o[i], 4)])
    return rows


def _composite(out, pieces, start_screen, scene, w, h):
    """처음 상태를 조각으로 합성(웹 2.5D 와 같은 규칙) → PNG. 깊이 작은 것부터."""
    canvas = np.zeros((h, w, 4), dtype=np.float32)

    def load(key):
        img = bpy.data.images.load(os.path.join(out, "pieces", f"{key}.png"))
        iw, ih = img.size
        a = np.array(img.pixels[:], dtype=np.float32).reshape(ih, iw, 4)[::-1]  # 위가 0
        bpy.data.images.remove(img)
        return a

    bgimg = bpy.data.images.load(os.path.join(out, "pieces", "background.png"))
    canvas[:] = np.array(bgimg.pixels[:], dtype=np.float32).reshape(h, w, 4)[::-1]
    bpy.data.images.remove(bgimg)
    order = []
    for key in ("bed", "box", "box.front", "pip"):
        order.append((pieces[key]["depth"], key, pieces[key]["rect"]["x"], pieces[key]["rect"]["y"]))
    for m, s in start_screen.items():
        r = pieces[m]["rect"]
        ax, ay = pieces[m]["anchor"]
        order.append((s["depth"], m, r["x"] + (s["screen"][0] - ax), r["y"] + (s["screen"][1] - ay)))
    for _, key, x, y in sorted(order):
        a = load(key)
        x, y = int(round(x)), int(round(y))
        ph, pw = a.shape[:2]
        x0, y0, x1, y1 = max(0, x), max(0, y), min(w, x + pw), min(h, y + ph)
        if x1 <= x0 or y1 <= y0:
            continue
        src = a[y0 - y:y1 - y, x0 - x:x1 - x]
        al = src[:, :, 3:4]
        canvas[y0:y1, x0:x1, :3] = src[:, :, :3] * al + canvas[y0:y1, x0:x1, :3] * (1 - al)
        canvas[y0:y1, x0:x1, 3:4] = np.maximum(canvas[y0:y1, x0:x1, 3:4], al)
    path = os.path.join(out, "composite-start.png")
    img = bpy.data.images.new("composite", w, h, alpha=True)
    img.pixels.foreach_set(canvas[::-1].ravel())
    img.filepath_raw = path
    img.file_format = "PNG"
    img.save()
    bpy.data.images.remove(img)
    return path


def _diff(a_path, b_path):
    a = bpy.data.images.load(a_path)
    b = bpy.data.images.load(b_path)
    A = np.array(a.pixels[:], dtype=np.float32).reshape(a.size[1], a.size[0], 4)[:, :, :3]
    B = np.array(b.pixels[:], dtype=np.float32).reshape(b.size[1], b.size[0], 4)[:, :, :3]
    bpy.data.images.remove(a)
    bpy.data.images.remove(b)
    d = np.abs(A - B)
    return {"mean_abs": round(float(d.mean()), 4), "p99": round(float(np.percentile(d.max(2), 99)), 4)}
