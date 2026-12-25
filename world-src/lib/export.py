# world-src/lib/export.py
# glb 내보내기(Blender 내장 exporter 하나 · meshopt + WebP · Draco 끔) → 다시 들여와 재기 → 예산 관문.
import bpy
import json
import os
import struct

from .env import file_sha

GLB_OPTS = dict(
    export_format="GLB",
    use_selection=True,
    export_apply=True,
    export_yup=True,
    export_texcoords=True,
    export_normals=True,
    export_materials="EXPORT",
    export_image_format="WEBP",
    export_image_quality=88,
    export_meshopt_compression_enable=True,
    export_meshopt_extension="EXT_meshopt_compression",
    export_draco_mesh_compression_enable=False,
    export_extras=True,
    export_cameras=False,
    export_lights=False,
)

THING_BUDGET = {"tris": 3000, "tex": 512, "glb_bytes": 300 * 1024}
PIP_BUDGET = {"tris": 12000, "tex": 1024, "glb_bytes": 1500 * 1024, "bones": 40}


def export_glb(objs, path, **extra):
    for o in bpy.context.view_layer.objects:
        o.select_set(o in objs)
    bpy.context.view_layer.objects.active = objs[0]
    opts = dict(GLB_OPTS)
    opts.update(extra)
    with bpy.context.temp_override(active_object=objs[0], selected_objects=objs):
        bpy.ops.export_scene.gltf(filepath=path, **opts)
    return path


def glb_json(path):
    with open(path, "rb") as f:
        b = f.read()
    magic, ver, length = struct.unpack("<4sII", b[:12])
    assert magic == b"glTF" and ver == 2, "glb 머리가 이상하다"
    clen, ctype = struct.unpack("<II", b[12:20])
    assert ctype == 0x4E4F534A
    return json.loads(b[20:20 + clen])


def reimport_measure(path):
    """내보낸 glb 를 새 장면에 들여와 삼각형·텍스처·뼈·클립을 잰다(Blender 장면 값은 믿지 않는다)."""
    j = glb_json(path)
    # 배경 모드에는 창이 없다 — 지금 장면에 들여오고 잰 뒤 바로 지운다
    before_imgs = set(bpy.data.images)
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.data.objects if o not in before]
    tris = 0
    for o in new:
        if o.type == "MESH":
            o.data.calc_loop_triangles()
            tris += len(o.data.loop_triangles)
    imgs = [im for im in bpy.data.images if im not in before_imgs]
    tex = [list(im.size) for im in imgs]
    bones = sum(len(o.data.bones) for o in new if o.type == "ARMATURE")
    shape_keys = sum(len(o.data.shape_keys.key_blocks) - 1 for o in new if o.type == "MESH" and o.data.shape_keys)
    for o in new:
        bpy.data.objects.remove(o, do_unlink=True)
    for im in imgs:
        bpy.data.images.remove(im)
    return {
        "tris": tris,
        "textures": tex,
        "bones": bones,
        "shape_keys": shape_keys,
        "animations": [a.get("name") for a in j.get("animations", [])],
        "extensions": j.get("extensionsUsed", []),
        "draw_primitives": sum(len(m.get("primitives", [])) for m in j.get("meshes", [])),
        "glb_bytes": os.path.getsize(path),
        "glb_sha": file_sha(path),
    }


def budget_gate(m, budget):
    fails = []
    if m["tris"] > budget["tris"]:
        fails.append(f"삼각형 {m['tris']} > {budget['tris']}")
    if len(m["textures"]) > 1:
        fails.append(f"텍스처 {len(m['textures'])}장 > 1")
    for w, h in m["textures"]:
        if max(w, h) > budget["tex"]:
            fails.append(f"텍스처 {w}×{h} > {budget['tex']}")
    if m["glb_bytes"] > budget["glb_bytes"]:
        fails.append(f"glb {m['glb_bytes']}B > {budget['glb_bytes']}B")
    if "bones" in budget and m["bones"] > budget["bones"]:
        fails.append(f"뼈 {m['bones']} > {budget['bones']}")
    if "KHR_draco_mesh_compression" in m["extensions"] and "EXT_meshopt_compression" in m["extensions"]:
        fails.append("압축 섞임(Draco + meshopt)")
    return fails
