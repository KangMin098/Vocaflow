# world-src/lib/shoot.py
# 빛(책상 위 스탠드 하나 + 부드러운 창빛) · 그림자 받이 · 정해진 각도의 정사영 카메라 · 렌더.
import bpy
import math
from mathutils import Vector

from .mats import color, palette
from .measure import bbox_world, in_camera

# 방위(도, 0 = 앞에서 봄) · 고도(도)
ANGLES = {
    "front": (0, 12),
    "side": (90, 12),
    "top": (30, 52),
    "back": (180, 12),
}
CARD = (28, 22)


def light_rig(coll, center=Vector((0, 0, 0)), span=1.0):
    pal = palette()["light"]
    w = bpy.context.scene.world or bpy.data.worlds.new("world")
    bpy.context.scene.world = w
    if w.node_tree is None:
        w.use_nodes = True
    bg = w.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = color(pal["world"])
    bg.inputs["Strength"].default_value = pal["world_strength"]

    win = bpy.data.lights.new("window", "AREA")
    win.shape = "DISK"
    win.size = pal["window"]["size"] * span
    win.energy = pal["window"]["energy"] * span * span
    win.color = color(pal["window"]["color"])[:3]
    ow = bpy.data.objects.new("window", win)
    coll.objects.link(ow)
    ow.location = center + Vector((-1.6, -1.8, 2.2)) * span
    ow.rotation_euler = (Vector((0, 0, 0)) - Vector((-1.6, -1.8, 2.2))).to_track_quat("-Z", "Y").to_euler()

    lamp = bpy.data.lights.new("lamp", "AREA")
    lamp.shape = "DISK"
    lamp.size = 0.35 * span
    lamp.energy = pal["lamp"]["energy"] * span * span
    lamp.color = color(pal["lamp"]["color"])[:3]
    ol = bpy.data.objects.new("lamp", lamp)
    coll.objects.link(ol)
    ol.location = center + Vector((1.2, -0.6, 1.5)) * span
    ol.rotation_euler = (Vector((0, 0, 0)) - Vector((1.2, -0.6, 1.5))).to_track_quat("-Z", "Y").to_euler()
    return ow, ol


def shadow_catcher(coll, size=4.0):
    me = bpy.data.meshes.new("catcher")
    s = size / 2
    me.from_pydata([(-s, -s, 0), (s, -s, 0), (s, s, 0), (-s, s, 0)], [], [(0, 1, 2, 3)])
    ob = bpy.data.objects.new("catcher", me)
    coll.objects.link(ob)
    ob.is_shadow_catcher = True
    return ob


def camera_for(coll, target, az, el, margin=1.18, name="cam"):
    lo, hi = bbox_world(target)
    center = (lo + hi) / 2
    radius = (hi - lo).length / 2
    a, e = math.radians(az), math.radians(el)
    # 앞 = -Y 쪽에서 +Y 를 봄
    d = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
    cam = bpy.data.cameras.new(name)
    cam.type = "ORTHO"
    cam.clip_start = 0.001
    cam.clip_end = 100
    oc = bpy.data.objects.new(name, cam)
    coll.objects.link(oc)
    oc.location = center + d * (radius * 6 + 0.5)
    oc.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
    # 화면에 경계 상자 8점이 다 들도록 ortho_scale 을 키운다
    cam.ortho_scale = radius * 2 * margin
    bpy.context.scene.camera = oc
    for _ in range(12):
        bpy.context.view_layer.update()
        ok, worst = in_camera(oc, target, margin=0.04)
        if ok:
            break
        cam.ortho_scale *= 1.08
    return oc


def render(path):
    sc = bpy.context.scene
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    return path
