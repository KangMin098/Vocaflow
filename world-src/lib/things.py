# world-src/lib/things.py
# 낱말 물건 하나: 조립 자료 → 조립·굽기 → 기하 검사 → 네 각도 렌더 + 낱말 카드 → glb → 다시 들여와 예산 → 장부.
import bpy
import json
import os
import time

from . import ledger
from .build import build_thing
from .env import BUILD, OUT_WEB, ROOT, RENDER, CheckFailed, build_hash, ensure_dir, file_sha, reset_scene, setup_render, spec_sha
from .export import THING_BUDGET, budget_gate, export_glb, reimport_measure
from .measure import asset_checks, bbox_world
from .project import paint_from_master
from .shoot import ANGLES, CARD, camera_for, light_rig, render, shadow_catcher

THINGS_DIR = os.path.join(ROOT, "things")


def load_spec(word):
    with open(os.path.join(THINGS_DIR, f"{word}.json"), encoding="utf-8") as f:
        return json.load(f)


def all_words():
    return sorted(f[:-5] for f in os.listdir(THINGS_DIR) if f.endswith(".json"))


def make_thing(word, renders=True, budget=THING_BUDGET):
    t0 = time.time()
    spec = load_spec(word)
    sc = reset_scene()
    coll = sc.collection
    bdir = ensure_dir(os.path.join(BUILD, "things", word))
    tex_png = os.path.join(bdir, f"{word}.tex.png")
    thing, info = build_thing(spec, coll, budget["tex"], tex_png)
    # 원화 입히기(오려 낸 원화가 있고 조립 자료가 끄지 않았으면)
    paint = None
    if spec.get("paint", True):
        img = next(n.image for n in thing.data.materials[0].node_tree.nodes if n.type == "TEX_IMAGE")
        paint = paint_from_master(thing, word, img)
    checks = asset_checks(thing, budget)
    # 색 칸이 합치는 동안 뭉치지 않았는가(2026-12-25 실제로 겪은 결함: 모든 색이 첫 칸 색으로 구워짐)
    checks["color_slots"] = {"ok": info["slots"] == info["slots_expected"] and info["faces_ok"], "value": f"{info['slots']}/{info['slots_expected']} faces_ok={info['faces_ok']}"}
    lo, hi = bbox_world(thing)

    shots = {}
    if renders == "quick":  # 고치는 동안: 앞·위 두 장, 적은 샘플(장부·glb 는 그대로 만든다)
        setup_render(420, 420, transparent=True, samples=16)
        span = max(0.3, (hi - lo).length * 2.2)
        light_rig(coll, span=span)
        shadow_catcher(coll, size=span * 4)
        for name in ("front", "top"):
            az, el = ANGLES[name]
            camera_for(coll, thing, az, el, name=f"cam.{name}")
            render(os.path.join(bdir, f"q-{name}.png"))
    elif renders:
        setup_render(640, 640, transparent=True)
        span = max(0.3, (hi - lo).length * 2.2)
        light_rig(coll, span=span)
        shadow_catcher(coll, size=span * 4)
        for name, (az, el) in ANGLES.items():
            camera_for(coll, thing, az, el, name=f"cam.{name}")
            p = render(os.path.join(bdir, f"{name}.png"))
            shots[name] = file_sha(p)
        setup_render(1024, 1024, transparent=True)
        camera_for(coll, thing, CARD[0], CARD[1], margin=1.1, name="cam.card")
        card = render(os.path.join(ensure_dir(os.path.join(OUT_WEB, "cards")), f"{word}.png"))
        shots["card"] = file_sha(card)

    glb = os.path.join(ensure_dir(os.path.join(OUT_WEB, "things")), f"{word}.glb")
    export_glb([thing], glb)
    m = reimport_measure(glb)
    fails = budget_gate(m, budget)
    fails += [f"{k}: {v['value']}" for k, v in checks.items() if not v["ok"]]
    row = {
        "id": f"thing.{word}", "kind": "thing", "word": word, "rev": spec.get("rev", 1),
        "spec_sha": spec_sha(spec), "blender": bpy.app.version_string, "build_hash": build_hash(),
        "engine": RENDER["engine"], "device": RENDER["device"], "samples": RENDER["samples"], "seed": RENDER["seed"],
        "tris": m["tris"], "tex": m["textures"], "glb_bytes": m["glb_bytes"], "glb_sha": m["glb_sha"],
        "extensions": m["extensions"], "renders": shots,
        "bbox_m": [round(v, 4) for v in (hi - lo)], "paint": paint, "parts": info["parts"], "mat_slots": info["slots"],
        "checks": {k: v["value"] for k, v in checks.items()},
        "secs": round(time.time() - t0, 1),
        "verdict": "FAIL" if fails else "PASS", "fails": fails,
    }
    ledger.put(row)
    if fails:
        raise CheckFailed(f"{word}: " + "; ".join(fails))
    return row
