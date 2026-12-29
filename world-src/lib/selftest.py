# world-src/lib/selftest.py
# 심은 결함마다 검사가 먼저 떨어지는지 본다(스킬 §2). 깨끗한 대조군은 통과해야 한다 —
# 둘 다 맞아야 검사를 믿는다. 결함 하나라도 통과하면 RESULT verdict=FAIL(종료 3).
import bpy
from mathutils import Vector

from . import build as build_mod
from .build import build_thing
from .env import reset_scene
from .export import THING_BUDGET, budget_gate
from .measure import asset_checks, in_camera, overlap_pairs
from .shoot import camera_for

CLEAN = {"word": "fixture", "rev": 1, "parts": [
    {"id": "body", "prim": "lathe", "args": {"profile": [[0.03, 0], [0.034, 0.05]], "seg": 24, "thick": 0.003}, "mat": "felt", "color": "red", "seams": 2},
    {"id": "dot", "prim": "blob", "args": {"size": [0.01, 0.01, 0.01], "seg": 12, "rings": 8}, "at": [0, -0.036, 0.02], "mat": "felt", "color": "yellow"},
]}


def _tmp_png():
    import os
    import tempfile
    return os.path.join(tempfile.gettempdir(), "pc-selftest.png")


def _fresh():
    sc = reset_scene()
    return sc.collection


def case_clean():
    coll = _fresh()
    ob, info = build_thing(CLEAN, coll, 64, _tmp_png())
    c = asset_checks(ob, THING_BUDGET)
    bad = [k for k, v in c.items() if not v["ok"]]
    if not (info["slots"] == info["slots_expected"] and info["faces_ok"]):
        bad.append("color_slots")
    return {"expect": "pass", "caught": bad, "ok": not bad}


def case_tris():
    coll = _fresh()
    spec = {"word": "fixture-tris", "parts": [{"id": "b", "prim": "blob", "args": {"size": [0.05, 0.05, 0.05], "seg": 64, "rings": 40}, "mat": "felt", "color": "red"}]}
    ob, _ = build_thing(spec, coll, 64, _tmp_png())
    c = asset_checks(ob, THING_BUDGET)
    return {"expect": "tris", "ok": not c["tris"]["ok"], "value": c["tris"]["value"]}


def case_flipped():
    coll = _fresh()
    ob, _ = build_thing(CLEAN, coll, 64, _tmp_png())
    ob.data.polygons[5].flip()
    c = asset_checks(ob, THING_BUDGET)
    return {"expect": "winding", "ok": not c["winding"]["ok"], "value": c["winding"]["value"]}


def case_dup():
    coll = _fresh()
    ob, _ = build_thing(CLEAN, coll, 64, _tmp_png())
    me = ob.data
    # 반지름 0 고리가 남긴 결함 재현: 기존 꼭짓점과 같은 자리에 새 꼭짓점을 두고 같은 덩어리의 면으로 잇는다
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(me)
    bm.verts.ensure_lookup_table()
    v = bm.verts[10]
    e = v.link_edges[0]
    a_ = e.other_vert(v)
    b_ = next(x.other_vert(a_) for x in a_.link_edges if x.other_vert(a_) is not v)
    nv = bm.verts.new(v.co.copy())
    bm.faces.new((nv, a_, b_))
    bm.to_mesh(me)
    bm.free()
    c = asset_checks(ob, THING_BUDGET)
    return {"expect": "dup_verts", "ok": not c["dup_verts"]["ok"], "value": c["dup_verts"]["value"]}


def case_floating():
    coll = _fresh()
    ob, _ = build_thing(CLEAN, coll, 64, _tmp_png())
    ob.location.z += 0.01
    bpy.context.view_layer.update()
    c = asset_checks(ob, THING_BUDGET)
    return {"expect": "grounded", "ok": not c["grounded"]["ok"], "value": c["grounded"]["value"]}


def case_camera_tight():
    coll = _fresh()
    ob, _ = build_thing(CLEAN, coll, 64, _tmp_png())
    cam = camera_for(coll, ob, 0, 12, name="cam.t")
    good, _ = in_camera(cam, ob)
    cam.data.ortho_scale *= 0.5
    bad, worst = in_camera(cam, ob)
    return {"expect": "in_camera", "ok": good and not bad, "value": round(worst, 3)}


def case_color_collapse():
    """2026-12-25 실제 결함 재현: 합친 뒤 면의 재질 번호가 0 으로 뭉침 → color_slots 가 걸려야 한다."""
    coll = _fresh()
    orig = build_mod._join

    def broken(objs, name):
        ob = orig(objs, name)
        for p in ob.data.polygons:
            p.material_index = 0
        return ob

    build_mod._join = broken
    try:
        _, info = build_thing(CLEAN, coll, 64, _tmp_png())
    except AssertionError as e:
        return {"expect": "color_slots", "ok": True, "value": f"assert: {e}"}
    finally:
        build_mod._join = orig
    caught = not (info["slots"] == info["slots_expected"] and info["faces_ok"])
    return {"expect": "color_slots", "ok": caught, "value": f"{info['slots']}/{info['slots_expected']} faces_ok={info['faces_ok']}"}


def case_overlap():
    coll = _fresh()
    a = bpy.data.objects.new("a", _cube_mesh("a"))
    b = bpy.data.objects.new("b", _cube_mesh("b"))
    for o in (a, b):
        coll.objects.link(o)
    b.location = Vector((0.01, 0, 0))
    bpy.context.view_layer.update()
    hit = overlap_pairs(a, b)
    b.location = Vector((0.2, 0, 0))
    bpy.context.view_layer.update()
    miss = overlap_pairs(a, b)
    return {"expect": "overlap", "ok": hit > 0 and miss == 0, "value": [hit, miss]}


def _cube_mesh(name):
    import bmesh
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=0.05)
    bm.to_mesh(me)
    bm.free()
    return me


def case_budget_gate():
    over = {"tris": 100, "textures": [[1024, 1024]], "glb_bytes": 400 * 1024, "extensions": ["EXT_meshopt_compression", "KHR_draco_mesh_compression"], "bones": 0}
    fails = budget_gate(over, THING_BUDGET)
    two = budget_gate({"tris": 100, "textures": [[512, 512], [512, 512]], "glb_bytes": 1, "extensions": [], "bones": 0}, THING_BUDGET)
    ok_ = budget_gate({"tris": 100, "textures": [[512, 512]], "glb_bytes": 1, "extensions": ["EXT_meshopt_compression"], "bones": 0}, THING_BUDGET)
    return {"expect": "budget_gate", "ok": len(fails) == 3 and len(two) == 1 and not ok_, "value": fails + two}


CASES = [case_clean, case_tris, case_flipped, case_dup, case_floating, case_camera_tight, case_color_collapse, case_overlap, case_budget_gate]


def run():
    out, bad = {}, []
    for c in CASES:
        name = c.__name__[5:]
        try:
            r = c()
        except Exception as e:  # 고정 장치가 깨진 것도 실패로 센다
            r = {"ok": False, "error": repr(e)}
        out[name] = r
        if not r["ok"]:
            bad.append(name)
    return {"verdict": "FAIL" if bad else "PASS", "failed": bad, "cases": out}
