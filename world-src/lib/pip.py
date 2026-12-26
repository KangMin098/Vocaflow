# world-src/lib/pip.py
# 핍: 조각(pip.json) → 같은 조립·굽기 길(1024 한 장) → 뼈대(조각마다 뼈 하나, 단단한 묶음) →
# 셰이프 키(입 둘 · 눈 감기) → 동작 열(clips.json, 손으로 쓴 키 + 아가미 흔들림) → 렌더 → glb → 다시 들여와 잰다.
import bpy
import json
import math
import os
import time
from mathutils import Euler, Matrix, Quaternion, Vector

from . import ledger
from .build import build_thing
from .env import BUILD, OUT_WEB, ROOT, RENDER, CheckFailed, build_hash, ensure_dir, file_sha, reset_scene, setup_render, spec_sha
from .export import PIP_BUDGET, budget_gate, export_glb, reimport_measure
from .measure import asset_checks, bbox_world
from .shoot import ANGLES, camera_for, light_rig, render, shadow_catcher
from .mats import color

PIP_DIR = os.path.join(ROOT, "pip")
MOUTH_M = 14  # 입 외곽선 한 변의 점 수


def _load(name):
    with open(os.path.join(PIP_DIR, name), encoding="utf-8") as f:
        return json.load(f)


def _side(name, mirrored):
    if not mirrored:
        return name
    return name.replace(".R", ".L")


# ---------- 입: 같은 점 수의 세 모양 ----------

def _mouth_shapes(w):
    xs = [-w + 2 * w * i / (MOUTH_M - 1) for i in range(MOUTH_M)]
    d, tb = 0.0042, 0.0013
    smile_top = [(x, -d * (1 - (x / w) ** 2) + tb) for x in xs]
    smile_bot = [(x, -d * (1 - (x / w) ** 2) - tb) for x in reversed(xs)]
    smile = smile_top + smile_bot
    rx, ry = w * 0.45, 0.0075
    o_top = [(rx * math.cos(math.pi - math.pi * i / (MOUTH_M - 1)), 0.0012 + ry * math.sin(math.pi - math.pi * i / (MOUTH_M - 1))) for i in range(MOUTH_M)]
    o_bot = [(rx * math.cos(-math.pi * i / (MOUTH_M - 1)), 0.0012 + ry * math.sin(-math.pi * i / (MOUTH_M - 1))) for i in range(MOUTH_M)]
    o = o_top + o_bot
    wd = w * 0.9
    wide_top = [(x * 0.9, 0.0016) for x in xs]
    wide_bot = [(x * 0.9, 0.0016 - 0.0095 * math.sqrt(max(0.0, 1 - (x * 0.9 / wd) ** 2))) for x in reversed(xs)]
    wide = wide_top + wide_bot
    return smile, o, wide


def _make_mouth(coll, spec):
    m = spec["mouth"]
    smile, _, _ = _mouth_shapes(m["width"])
    n = len(smile)
    th = 0.0016
    verts = [(x, y, 0.0) for x, y in smile] + [(x, y, -th) for x, y in smile]
    faces = [tuple(range(n)), tuple(reversed(range(n, 2 * n)))]
    for i in range(n):
        j = (i + 1) % n
        faces.append((i, n + i, n + j, j))
    me = bpy.data.meshes.new("pip.mouth")
    me.from_pydata(verts, [], faces)
    me.validate()
    ob = bpy.data.objects.new("pip.mouth", me)
    coll.objects.link(ob)
    # 앞을 보게 세워 입 자리에(지역 (x,y,z) → 세계 (x, −z, y))
    ob.data.transform(Matrix.LocRotScale(Vector(m["at"]), Euler((math.radians(90), 0, 0)), None))
    at = me.attributes.new("pc_mouth", "INT", "POINT")
    at.data.foreach_set("value", [i + 1 for i in range(2 * n)])
    lp = me.attributes.new("pc_lp", "FLOAT_VECTOR", "POINT")
    lp.data.foreach_set("vector", [0.0] * (6 * n))
    ob["pc_part"] = "mouth"
    ob["pc_mat"] = "felt"
    ob["pc_color"] = m["color"]
    ob["pc_seams"] = 0
    ob["pc_stitch"] = ""
    ob["pc_layer25"] = ""
    ob["pc_mirrored"] = False
    ob["pc_bone"] = m["bone"]
    return ob


# ---------- 조립 ----------

def _prepare(spec, bone_names):
    def prep(parts, coll):
        parts = list(parts) + [_make_mouth(coll, spec)]
        if os.environ.get("PC_DEBUG"):
            from .measure import duplicate_verts
            for ob in parts:
                d = duplicate_verts(ob)
                if d:
                    print("DUP", ob.name, d)
        for ob in parts:
            name = _side(ob["pc_bone"], ob["pc_mirrored"])
            if name not in bone_names:
                raise CheckFailed(f"조각 {ob.name} 의 뼈 {name} 가 뼈대에 없다")
            n = len(ob.data.vertices)
            a = ob.data.attributes.new("pc_bonei", "INT", "POINT")
            a.data.foreach_set("value", [bone_names.index(name) + 1] * n)
            e = ob.data.attributes.new("pc_eye", "INT", "POINT")
            side = 0
            if ob["pc_part"] == "eye":
                side = 2 if ob["pc_mirrored"] else 1
            e.data.foreach_set("value", [side] * n)
            if "pc_mouth" not in ob.data.attributes:
                mo = ob.data.attributes.new("pc_mouth", "INT", "POINT")
                mo.data.foreach_set("value", [0] * n)
        return parts
    return prep


def _attr(me, name):
    a = me.attributes[name]
    vals = [0] * len(me.vertices)
    a.data.foreach_get("value", vals)
    return vals


def _armature(coll, bones, offset):
    data = bpy.data.armatures.new("pip.rig")
    arm = bpy.data.objects.new("pip.rig", data)
    coll.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    with bpy.context.temp_override(active_object=arm, object=arm, selected_objects=[arm], selected_editable_objects=[arm]):
        bpy.ops.object.mode_set(mode="EDIT")
        eb = {}
        for name, b in bones.items():
            e = data.edit_bones.new(name)
            e.head = Vector(b["head"]) - offset
            e.tail = Vector(b["tail"]) - offset
            e.roll = 0.0
            e.use_deform = True
            eb[name] = e
        for name, b in bones.items():
            if b.get("parent"):
                eb[name].parent = eb[b["parent"]]
                eb[name].use_connect = False
        bpy.ops.object.mode_set(mode="OBJECT")
    return arm


def _skin(mesh, arm, bone_names):
    me = mesh.data
    bi = _attr(me, "pc_bonei")
    groups = {n: mesh.vertex_groups.new(name=n) for n in bone_names}
    by = {}
    for vi, b in enumerate(bi):
        by.setdefault(b, []).append(vi)
    unassigned = by.get(0, [])
    for b, vs in by.items():
        if b > 0:
            groups[bone_names[b - 1]].add(vs, 1.0, "REPLACE")
    mod = mesh.modifiers.new("rig", "ARMATURE")
    mod.object = arm
    mesh.parent = arm
    return len(unassigned)


def _shape_keys(mesh, spec):
    me = mesh.data
    mouth = _attr(me, "pc_mouth")
    eye = _attr(me, "pc_eye")
    smile, o, wide = _mouth_shapes(spec["mouth"]["width"])
    n = len(smile)
    mesh.shape_key_add(name="Basis", from_mix=False)
    for name, shape in (("mouth_o", o), ("mouth_wide", wide)):
        k = mesh.shape_key_add(name=name, from_mix=False)
        for vi, mi in enumerate(mouth):
            if mi:
                i = (mi - 1) % n
                dx = shape[i][0] - smile[i][0]
                dy = shape[i][1] - smile[i][1]
                # 지역 (dx, dy, 0) → 세계 (dx, 0, dy)
                k.data[vi].co = me.vertices[vi].co + Vector((dx, 0.0, dy))
    k = mesh.shape_key_add(name="blink", from_mix=False)
    for side in (1, 2):
        vs = [vi for vi, e in enumerate(eye) if e == side]
        if not vs:
            continue
        cz = sum(me.vertices[v].co.z for v in vs) / len(vs)
        for v in vs:
            c = me.vertices[v].co
            k.data[v].co = Vector((c.x, c.y, cz - 0.0012 + (c.z - cz) * 0.14))
    return [kb.name for kb in me.shape_keys.key_blocks]


# ---------- 동작 ----------

def _ease(t):
    return t * t * (3 - 2 * t)


def _sample(keys, f, field, bone, rest):
    """f 에서의 값(선형 + 부드러운 이음). 키에 없으면 앞 키 값을 이어 쓴다."""
    seq = []
    last = rest
    for k in keys:
        v = k.get(field, {}).get(bone)
        if v is not None:
            last = v if isinstance(v, list) else [v]
        seq.append((k["f"], last))
    if f <= seq[0][0]:
        return seq[0][1]
    for (f0, v0), (f1, v1) in zip(seq, seq[1:]):
        if f0 <= f <= f1:
            t = 0 if f1 == f0 else _ease((f - f0) / (f1 - f0))
            return [a + (b - a) * t for a, b in zip(v0, v1)]
    return seq[-1][1]


def _clips(arm, mesh, clips, bone_names):
    fps = clips["fps"]
    bpy.context.scene.render.fps = fps
    sec = clips["secondary"]
    made = []
    for ci, (name, clip) in enumerate(clips["clips"].items()):
        act = bpy.data.actions.new(name)
        act.use_fake_user = True
        arm.animation_data_create()
        arm.animation_data.action = act
        n = clip["frames"]
        for pb in arm.pose.bones:
            pb.rotation_mode = "QUATERNION"
        for f in range(0, n + 1, 2 if n > 24 else 1):
            for pb in arm.pose.bones:
                b = arm.data.bones[pb.name]
                bq = b.matrix_local.to_quaternion()
                e = _sample(clip["keys"], f, "rot", pb.name, [0, 0, 0])
                e = list(e)
                if pb.name in sec["bones"]:
                    i = sec["bones"].index(pb.name)
                    wob = sec["deg"] * math.sin(2 * math.pi * f / sec["period_frames"] + i * sec["phase_step"] * 2 * math.pi)
                    e[1] += wob if ".R" in pb.name or pb.name.startswith("tail") else -wob
                rw = Euler([math.radians(a) for a in e], "XYZ").to_quaternion()
                pb.rotation_quaternion = bq.inverted() @ rw @ bq
                loc = _sample(clip["keys"], f, "loc", pb.name, [0, 0, 0])
                pb.location = bq.inverted() @ Vector(loc)
                pb.keyframe_insert("rotation_quaternion", frame=f, group=pb.name)
                pb.keyframe_insert("location", frame=f, group=pb.name)
        sk = mesh.data.shape_keys
        shape_names = [kb.name for kb in sk.key_blocks][1:]
        uses_shape = any("shape" in k for k in clip["keys"])
        if uses_shape:
            sk.animation_data_create()
            sact = bpy.data.actions.new(name)
            sact.use_fake_user = True
            sk.animation_data.action = sact
            for f in range(0, n + 1):
                for sn in shape_names:
                    v = _sample(clip["keys"], f, "shape", sn, [0.0])
                    v = v[0] if isinstance(v, list) else v
                    sk.key_blocks[sn].value = v
                    sk.key_blocks[sn].keyframe_insert("value", frame=f)
            sk.animation_data.action = None
        made.append({"name": name, "frames": n, "loop": clip["loop"], "shape": uses_shape})
        arm.animation_data.action = None
    return made


def _pose(arm, mesh, clip_name, frame):
    act = bpy.data.actions.get(clip_name)
    arm.animation_data.action = act
    sk = mesh.data.shape_keys
    sact = [a for a in bpy.data.actions if a.name.startswith(clip_name) and a != act]
    if sk.animation_data:
        sk.animation_data.action = sact[0] if sact else None
        if not sact:
            for kb in sk.key_blocks[1:]:
                kb.value = 0.0
    bpy.context.scene.frame_set(frame)


def _stash_for_export(arm, mesh, made):
    """exporter ACTIONS 모드가 모두 내보내도록 NLA 트랙에 넣는다(소리 끔, 활성 동작 없음)."""
    ad = arm.animation_data
    ad.action = None
    for m in made:
        tr = ad.nla_tracks.new()
        tr.name = m["name"]
        tr.strips.new(m["name"], 0, bpy.data.actions[m["name"]])
        tr.mute = True
    sk = mesh.data.shape_keys
    if sk.animation_data:
        sk.animation_data.action = None
        for m in made:
            if m["shape"]:
                acts = [a for a in bpy.data.actions if a.name != m["name"] and a.name.startswith(m["name"])]
                if acts:
                    tr = sk.animation_data.nla_tracks.new()
                    tr.name = m["name"]
                    tr.strips.new(m["name"], 0, acts[0])
                    tr.mute = True
        for kb in sk.key_blocks[1:]:
            kb.value = 0.0


def make_pip(args):
    t0 = time.time()
    spec = _load("pip.json")
    clips = _load("clips.json")
    bones = spec["bones"]
    bone_names = list(bones.keys())
    sc = reset_scene()
    coll = sc.collection
    bdir = ensure_dir(os.path.join(BUILD, "pip"))
    mesh, info = build_thing(spec, coll, PIP_BUDGET["tex"], os.path.join(bdir, "pip.tex.png"), prepare=_prepare(spec, bone_names))
    budget = dict(PIP_BUDGET)
    checks = asset_checks(mesh, budget)
    checks["color_slots"] = {"ok": info["slots"] == info["slots_expected"] and info["faces_ok"], "value": f"{info['slots']}/{info['slots_expected']}"}
    arm = _armature(coll, bones, Vector(info["offset"]))
    unassigned = _skin(mesh, arm, bone_names)
    checks["unweighted_verts"] = {"ok": unassigned == 0, "value": unassigned}
    keys = _shape_keys(mesh, spec)
    made = _clips(arm, mesh, clips, bone_names)

    shots = {}
    quick = "--quick" in args
    lo, hi = bbox_world(mesh)
    span = max(0.5, (hi - lo).length * 2.2)
    light_rig(coll, span=span)
    shadow_catcher(coll, size=span * 4)
    arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.rotation_quaternion = Quaternion()
        pb.location = Vector()
    sc.frame_set(0)
    views = {"ref": (14, 6)} if quick else dict(ANGLES, ref=(14, 6))
    setup_render(560 if quick else 1024, 560 if quick else 1024, transparent=True, samples=16 if quick else None)
    for name, (az, el) in views.items():
        camera_for(coll, mesh, az, el, name=f"cam.{name}", margin=1.12)
        p = render(os.path.join(bdir, f"{'q-' if quick else ''}{name}.png"))
        shots[name] = file_sha(p)
    if not quick:
        setup_render(560, 560, transparent=True, samples=32)
        cam = camera_for(coll, mesh, 20, 10, name="cam.pose", margin=1.45)
        for m in made:
            _pose(arm, mesh, m["name"], clips["clips"][m["name"]].get("pose_frame", m["frames"]))
            p = render(os.path.join(bdir, f"pose-{m['name']}.png"))
            shots[f"pose-{m['name']}"] = file_sha(p)
    _stash_for_export(arm, mesh, made)
    sc.frame_set(0)

    glb = os.path.join(ensure_dir(os.path.join(OUT_WEB, "pip")), "pip.glb")
    export_glb([mesh, arm], glb, export_apply=False, export_animation_mode="NLA_TRACKS", export_skins=True,
               export_morph=True, export_morph_animation=True, export_force_sampling=True, export_def_bones=True)
    m = reimport_measure(glb)
    fails = budget_gate(m, budget)
    fails += [f"{k}: {v['value']}" for k, v in checks.items() if not v["ok"] and k != "tris"]
    want = [c["name"] for c in made]
    missing = [w for w in want if w not in m["animations"]]
    if missing:
        fails.append(f"glb 에 없는 동작: {missing}")
    if m["shape_keys"] < 3:
        fails.append(f"셰이프 키 {m['shape_keys']} < 3")
    row = {
        "id": "pip", "kind": "character", "word": "pip", "rev": spec.get("rev", 1),
        "spec_sha": spec_sha(spec), "clips_sha": spec_sha(clips), "blender": bpy.app.version_string, "build_hash": build_hash(),
        "engine": RENDER["engine"], "device": RENDER["device"], "samples": RENDER["samples"], "seed": RENDER["seed"],
        "tris": m["tris"], "tex": m["textures"], "glb_bytes": m["glb_bytes"], "glb_sha": m["glb_sha"], "bones": m["bones"],
        "shape_keys": keys[1:], "animations": m["animations"], "extensions": m["extensions"], "renders": shots,
        "bbox_m": [round(v, 4) for v in (hi - lo)], "parts": info["parts"],
        "checks": {k: v["value"] for k, v in checks.items()}, "secs": round(time.time() - t0, 1),
        "verdict": "FAIL" if fails else "PASS", "fails": fails,
    }
    if not quick:
        ledger.put(row)
    return {"verdict": row["verdict"], "fails": fails, "tris": m["tris"], "bones": m["bones"], "glb": m["glb_bytes"], "animations": m["animations"], "shape_keys": m["shape_keys"], "secs": row["secs"]}
