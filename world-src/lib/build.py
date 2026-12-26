# world-src/lib/build.py
# 조립 자료(JSON) → 조각 → 합침 → 바닥 가운데로 원점 → UV → 512 한 장으로 굽기 → 웹 재질.
import bpy
import math
import os
import random
from mathutils import Euler, Matrix, Vector

from . import prims
from .env import seed_of
from .mats import KINDS, bake_material, color, web_material


def _part_objects(spec, coll, rng):
    objs = []
    jit = spec.get("jitter_deg", 0.6)
    for p in spec["parts"]:
        copies = [p]
        if p.get("mirror") == "x":
            q = dict(p)
            q["at"] = [-p.get("at", [0, 0, 0])[0], p.get("at", [0, 0, 0])[1], p.get("at", [0, 0, 0])[2]]
            r = list(p.get("rot", [0, 0, 0]))
            q["rot"] = [r[0], -r[1], -r[2]]
            q["_mirrored"] = True
            copies.append(q)
        for q in copies:
            fn = prims.PRIMS[q["prim"]]
            args = dict(q.get("args", {}))
            ob = fn(f"{spec['word']}.{q['id']}{'.m' if q.get('_mirrored') else ''}", coll, **args)
            if q.get("_mirrored"):
                # 거울: 지역 X 를 뒤집고 면 방향을 바로잡는다
                ob.data.transform(Matrix.Scale(-1, 4, (1, 0, 0)))
                ob.data.flip_normals()
            if q.get("scale"):
                ob.data.transform(Matrix.Diagonal((*q["scale"], 1.0)))
            rot = [math.radians(a + (rng.uniform(-jit, jit) if q.get("jitter", True) else 0)) for a in q.get("rot", [0, 0, 0])]
            # pivot: 조각 지역 좌표의 이 점을 중심으로 돌리고, 그 점을 at 에 놓는다(경첩·관절)
            piv = Vector(q.get("pivot", [0, 0, 0]))
            if q.get("_mirrored") and q.get("pivot"):
                piv.x = -piv.x
            ob.data.transform(Matrix.Translation(-piv))
            ob.data.transform(Matrix.LocRotScale(Vector(q.get("at", [0, 0, 0])), Euler(rot, "XYZ"), None))
            ob["pc_part"] = q["id"]
            ob["pc_mirrored"] = bool(q.get("_mirrored"))
            ob["pc_bone"] = q.get("bone", "")
            ob["pc_mat"] = q.get("mat", "paper")
            ob["pc_color"] = q.get("color", "cream")
            ob["pc_seams"] = int(q.get("seams", 0))
            ob["pc_stitch"] = q.get("stitch") or ""
            ob["pc_layer25"] = q.get("layer25", "")
            objs.append(ob)
    return objs


def _join(objs, name):
    target = objs[0]
    if len(objs) > 1:
        with bpy.context.temp_override(active_object=target, object=target, selected_objects=objs, selected_editable_objects=objs):
            bpy.ops.object.join()
    target.name = name
    target.data.name = name
    return target


def _to_ground(ob):
    me = ob.data
    xs = [v.co.x for v in me.vertices]
    ys = [v.co.y for v in me.vertices]
    zs = [v.co.z for v in me.vertices]
    off = Vector(((min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2, min(zs)))
    me.transform(Matrix.Translation(-off))
    return off


def _uv(ob):
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)
    with bpy.context.temp_override(active_object=ob, object=ob, selected_objects=[ob], selected_editable_objects=[ob]):
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.01, area_weight=0.0, correct_aspect=True, scale_to_bounds=False)
        bpy.ops.object.mode_set(mode="OBJECT")


def bake(ob, slots, tex_size, out_png, ao_dist):
    """slots = [(mat_name, kind, color, seams, stitch)] 차례 = 재질 칸. 결과 이미지를 out_png 로 저장."""
    img = bpy.data.images.new(os.path.basename(out_png).rsplit(".", 1)[0], tex_size, tex_size, alpha=False)
    img.colorspace_settings.name = "sRGB"
    # materials.clear() 는 면의 재질 번호를 0 으로 되돌린다 — 칸을 비우지 않고 제자리에서 바꾼다
    assert len(ob.data.materials) == len(slots), "재질 칸 수가 굽기 묶음 수와 다르다"
    bake_mats = []
    for i, (name, kind, col, seams, stitch) in enumerate(slots):
        m = bake_material(name, kind, color(col), seams=seams, stitch=stitch, ao_dist=ao_dist, image=img)
        ob.data.materials[i] = m
        bake_mats.append(m)
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = 32
    sc.cycles.use_denoising = False
    sc.render.bake.margin = 6
    sc.render.bake.use_clear = True
    sc.render.bake.target = "IMAGE_TEXTURES"
    bpy.context.view_layer.objects.active = ob
    for o in bpy.context.view_layer.objects:
        o.select_set(o == ob)
    with bpy.context.temp_override(active_object=ob, object=ob, selected_objects=[ob], selected_editable_objects=[ob]):
        bpy.ops.object.bake(type="EMIT", margin=6, use_clear=True)
    img.filepath_raw = out_png
    img.file_format = "PNG"
    img.save()
    return img, bake_mats


def build_thing(spec, coll, tex_size, png_path, prepare=None):
    """조립 → 굽기 → 웹 재질. 반환 (객체, 정보). prepare(parts, coll) 는 합치기 전 조각 목록을 받아
    조각을 더하거나 꼭짓점 속성을 단다(핍: 뼈 번호 · 입 · 눈)."""
    rng = random.Random(seed_of(spec))
    parts = _part_objects(spec, coll, rng)
    if prepare:
        parts = prepare(parts, coll) or parts
    # 재질 칸: (kind, color, seams, stitch) 묶음마다 하나
    # 빈 칸(None)은 합칠 때 하나로 뭉쳐 면의 재질 번호가 사라진다 → 묶음마다 이름 붙은 자리표 재질을 단다
    keys, holder, expect_faces = [], {}, {}
    for ob in parts:
        key = (ob["pc_mat"], ob["pc_color"], ob["pc_seams"], ob["pc_stitch"])
        if key not in holder:
            m = bpy.data.materials.new(f"{spec['word']}.ph.{len(keys)}")
            m["pc_key"] = len(keys)
            holder[key] = m
            keys.append(key)
        ob.data.materials.clear()
        ob.data.materials.append(holder[key])
        expect_faces[keys.index(key)] = expect_faces.get(keys.index(key), 0) + len(ob.data.polygons)
        for poly in ob.data.polygons:
            poly.material_index = 0
        # 2.5D 앞 층 표시를 면 속성으로
        at = ob.data.attributes.new("pc_front", "BOOLEAN", "FACE")
        at.data.foreach_set("value", [ob["pc_layer25"] == "front"] * len(ob.data.polygons))
        # 색 칸 번호를 면 속성으로(원화 입히기가 칸마다 색을 맞출 때 쓴다)
        sl = ob.data.attributes.new("pc_slot", "INT", "FACE")
        sl.data.foreach_set("value", [keys.index(key)] * len(ob.data.polygons))
    thing = _join(parts, spec["word"])
    offset = _to_ground(thing)
    _uv(thing)
    dims = thing.dimensions
    ao_dist = max(0.004, 0.12 * max(dims))
    # 합친 뒤 칸 차례대로 굽기 재질을 만든다(칸 i 의 자리표가 어느 묶음인지 pc_key 로 안다)
    holder_by_mat = [int(m["pc_key"]) for m in thing.data.materials]
    order = [keys[i] for i in holder_by_mat]
    slots = [(f"{spec['word']}.bake.{i}", k[0], k[1], k[2], k[3] or None) for i, k in enumerate(order)]
    keys = order
    img, bake_mats = bake(thing, slots, tex_size, png_path, ao_dist)
    # 굽는 순간 면이 제 색 칸에 있었는가: 칸마다 면 수 = 조립 자료의 그 묶음 면 수
    got = {}
    for p in thing.data.polygons:
        k = int(holder_by_mat[p.material_index])
        got[k] = got.get(k, 0) + 1
    faces_ok = got == expect_faces
    rough = sum(KINDS[k[0]]["rough"] for k in keys) / len(keys)
    for poly in thing.data.polygons:
        poly.material_index = 0
    while len(thing.data.materials) > 1:
        thing.data.materials.pop(index=len(thing.data.materials) - 1)
    thing.data.materials[0] = web_material(f"{spec['word']}.mat", img, rough=rough)
    for m in bake_mats + list(holder.values()):
        bpy.data.materials.remove(m)
    return thing, {"slots": len(keys), "slots_expected": len(holder), "faces_ok": faces_ok, "offset": tuple(offset), "parts": len(spec["parts"])}
