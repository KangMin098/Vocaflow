# world-src/lib/project.py
# 원화 입히기: 정본 2D 낱말 원화(story/masters)에서 오려 낸 물건 그림을, 실루엣을 맞춘 정사영 카메라로 3D 표면에 투영해
# 구운 512 텍스처에 섞는다. 보이는 면은 원화의 손맛(펠트 결·바느질·그림자)을 그대로 받고,
# 안 보이는 면은 같은 색 칸의 원화 평균색으로 맞춘다(뒷면·옆면이 앞과 다른 물건처럼 보이지 않게).
#
# 입력: world-src/build/masters-cut/<낱말>.png (RGBA, review/segment.mjs 가 만든다). 없으면 아무것도 하지 않는다.
# 결정적: 같은 메시·같은 오려 낸 그림 → 같은 텍스처(난수 없음).
import bpy
import math
import os

import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

from .env import BUILD

CUT_DIR = os.path.join(BUILD, "masters-cut")
AZ = list(range(-50, 51, 10))
EL = [0, 10, 20, 30]


def cut_path(word):
    p = os.path.join(CUT_DIR, f"{word}.png")
    return p if os.path.exists(p) else None


def _load_rgba(path):
    img = bpy.data.images.load(path, check_existing=False)
    w, h = img.size
    a = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(a)
    bpy.data.images.remove(img)
    return a.reshape(h, w, 4)[::-1].copy()  # 위가 0 행


def _basis(az, el):
    a, e = math.radians(az), math.radians(el)
    c = np.array([math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)])  # 물건 → 카메라
    f = -c
    r = np.cross(f, [0.0, 0.0, 1.0])
    r /= np.linalg.norm(r)
    u = np.cross(r, f)
    return c, r, u


def _texels(ob, size):
    """UV 공간에서 삼각형을 칠해 텍셀마다 3D 점·면 법선·색 칸 번호를 얻는다."""
    me = ob.data
    me.calc_loop_triangles()
    uv = me.uv_layers.active.data
    co = np.array([v.co[:] for v in me.vertices])
    slot_attr = me.attributes.get("pc_slot")
    slots_f = None
    if slot_attr is not None:
        slots_f = np.zeros(len(me.polygons), dtype=np.int32)
        slot_attr.data.foreach_get("value", slots_f)
    pos = np.zeros((size, size, 3), np.float32)
    nrm = np.zeros((size, size, 3), np.float32)
    slot = np.full((size, size), -1, np.int32)
    cov = np.zeros((size, size), bool)
    for lt in me.loop_triangles:
        t = np.array([uv[l].uv[:] for l in lt.loops]) * size - 0.5  # 텍셀 중심 기준
        P = co[list(lt.vertices)]
        x0, y0 = np.floor(t.min(0)).astype(int)
        x1, y1 = np.ceil(t.max(0)).astype(int)
        x0, y0 = max(x0, 0), max(y0, 0)
        x1, y1 = min(x1, size - 1), min(y1, size - 1)
        if x1 < x0 or y1 < y0:
            continue
        xs, ys = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1))
        (ax, ay), (bx, by), (cx, cy) = t
        den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
        if abs(den) < 1e-12:
            continue
        l1 = ((by - cy) * (xs - cx) + (cx - bx) * (ys - cy)) / den
        l2 = ((cy - ay) * (xs - cx) + (ax - cx) * (ys - cy)) / den
        l3 = 1 - l1 - l2
        eps = -0.02
        m = (l1 >= eps) & (l2 >= eps) & (l3 >= eps)
        if not m.any():
            continue
        p = l1[m, None] * P[0] + l2[m, None] * P[1] + l3[m, None] * P[2]
        yy, xx = ys[m], xs[m]
        pos[yy, xx] = p
        nrm[yy, xx] = lt.normal[:]
        slot[yy, xx] = slots_f[lt.polygon_index] if slots_f is not None else 0
        cov[yy, xx] = True
    return pos, nrm, slot, cov


def _splat(pts2, grid_w, grid_h):
    g = np.zeros((grid_h, grid_w), bool)
    xi = np.clip(pts2[:, 0].astype(int), 0, grid_w - 1)
    yi = np.clip(pts2[:, 1].astype(int), 0, grid_h - 1)
    g[yi, xi] = True
    for _ in range(2):  # 구멍 메우기
        g = g | np.roll(g, 1, 0) | np.roll(g, -1, 0) | np.roll(g, 1, 1) | np.roll(g, -1, 1)
    return g


def _fit(samples, mask, box):
    """정사영 방향(az, el, 좌우 뒤집기)을 고른다: 모델 실루엣을 원화 물건 상자에 맞춰 놓고 겹침(IoU)이 가장 큰 것."""
    H, W = mask.shape
    gw = 192
    s = gw / W
    gh = max(8, int(round(H * s)))
    small = mask[(np.arange(gh) / s).astype(int)[:, None], (np.arange(gw) / s).astype(int)[None, :]]
    bx, by, bw, bh = box
    best = None
    for az in AZ:
        for el in EL:
            c, r, u = _basis(az, el)
            x = samples @ r
            y = samples @ u
            lo_x, hi_x, lo_y, hi_y = x.min(), x.max(), y.min(), y.max()
            for flip in (False, True):
                xx = (hi_x - x) if flip else (x - lo_x)
                px = bx + xx / max(hi_x - lo_x, 1e-9) * bw
                py = by + (hi_y - y) / max(hi_y - lo_y, 1e-9) * bh
                g = _splat(np.stack([px * s, py * s], 1), gw, gh)
                inter = (g & small).sum()
                uni = (g | small).sum()
                iou = inter / max(uni, 1)
                asp = math.log(max((hi_x - lo_x) / max(hi_y - lo_y, 1e-9), 1e-6) / max(bw / max(bh, 1), 1e-6))
                score = iou - 0.25 * abs(asp)
                if best is None or score > best["score"]:
                    best = dict(az=az, el=el, flip=flip, iou=float(iou), score=float(score), lo_x=float(lo_x), hi_x=float(hi_x), lo_y=float(lo_y), hi_y=float(hi_y))
    return best


def _box_mask(shape, box):
    m = np.zeros(shape, bool)
    x, y, w, h = (int(round(v)) for v in box)
    m[max(y, 0):y + h, max(x, 0):x + w] = True
    return m


def _dilate(img, filled, n=6):
    img = img.copy()
    filled = filled.copy()
    for _ in range(n):
        acc = np.zeros_like(img)
        cnt = np.zeros(filled.shape, np.float32)
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            sf = np.roll(filled, (dy, dx), (0, 1))
            si = np.roll(img, (dy, dx), (0, 1))
            acc += si * sf[..., None]
            cnt += sf
        grow = (~filled) & (cnt > 0)
        img[grow] = acc[grow] / cnt[grow, None]
        filled = filled | grow
    return img


def paint_from_master(ob, word, image, strength=1.0):
    """image(구운 텍스처, sRGB 바이트)를 원화 투영으로 고친다. 반환 정보 dict 또는 None."""
    cp = cut_path(word)
    if not cp:
        return None
    size = image.size[0]
    cut = _load_rgba(cp)
    H, W = cut.shape[:2]
    alpha = cut[..., 3]
    mask = alpha > 0.5
    ys, xs = np.nonzero(mask)
    if len(xs) < 50:
        return {"skipped": "mask too small"}
    box = (float(xs.min()), float(ys.min()), float(xs.max() - xs.min() + 1), float(ys.max() - ys.min() + 1))
    # 물건 상자는 Gemini 가 준 것을 쓴다(오려 낸 영역에는 바닥 그림자가 붙어 상자를 넓힌다)
    meta = cp[:-4] + ".json"
    if os.path.exists(meta):
        import json
        with open(meta, encoding="utf-8") as f:
            bp = json.load(f).get("box_px")
        if bp and bp[2] > 8 and bp[3] > 8:
            box = tuple(float(v) for v in bp)
            mask = mask & _box_mask(mask.shape, box)

    pos, nrm, slot, cov = _texels(ob, size)
    pts = pos[cov]
    step = max(1, len(pts) // 30000)
    fit = _fit(pts[::step].astype(np.float64), mask, box)
    c, r, u = _basis(fit["az"], fit["el"])
    bx, by, bw, bh = box

    # 텍셀 → 원화 화소
    x = pts @ r
    y = pts @ u
    xx = (fit["hi_x"] - x) if fit["flip"] else (x - fit["lo_x"])
    px = bx + xx / max(fit["hi_x"] - fit["lo_x"], 1e-9) * bw
    py = by + (fit["hi_y"] - y) / max(fit["hi_y"] - fit["lo_y"], 1e-9) * bh
    pxi = np.clip(np.round(px).astype(int), 0, W - 1)
    pyi = np.clip(np.round(py).astype(int), 0, H - 1)
    col = cut[pyi, pxi, :3]
    a = alpha[pyi, pxi]

    # 보이는가: 텍셀에서 카메라 쪽으로 광선 — 다른 면에 막히면 안 보임
    me = ob.data
    bvh = BVHTree.FromPolygons([v.co[:] for v in me.vertices], [p.vertices[:] for p in me.polygons], epsilon=0.0)
    n = nrm[cov]
    cv = Vector(c.tolist())
    span = float(max(ob.dimensions)) * 3
    vis = np.zeros(len(pts), bool)
    # 면 방향(법선 부호)은 조각마다 뒤집혀 있을 수 있다(두께 있는 회전체 등) — 절댓값으로 보고, 보임은 광선으로만 정한다
    facing = np.abs(n @ c)
    eps = 3e-4 * float(max(ob.dimensions)) / 0.1
    for i in np.nonzero(facing > 0.05)[0]:
        o = Vector(pts[i].tolist()) + cv * eps
        hit = bvh.ray_cast(o, cv, span)
        vis[i] = hit[0] is None
    # 섞는 무게: 보임 × 원화 알파 × 정면도(비스듬한 면은 늘어난 그림이라 약하게)
    wf = np.clip((facing - 0.15) / 0.45, 0, 1)
    wf = wf * wf * (3 - 2 * wf)
    # 실루엣이 잘 안 맞으면(원화와 각도·자세가 다름) 그림을 옮기지 않고 칸 색 맞춤만 한다 — 어긋난 얼굴·무늬가 겹쳐 그려진다
    if fit["iou"] < 0.8:
        strength = 0.0
    w = (vis * a * wf * strength).astype(np.float32)

    # 구운 색 읽기 — Blender 화소 차례 그대로(0 행 = 아래 = UV v 0). _texels 도 v 를 그대로 행으로 쓴다.
    base = np.empty(size * size * 4, np.float32)
    image.pixels.foreach_get(base)
    base = base.reshape(size, size, 4).copy()
    B = base[..., :3][cov]

    # 색 칸마다 원화 평균색으로 옮기기(안 보이는 면까지) — 비율로 곱해 결·AO 는 살린다
    S = slot[cov]
    # 맞춤이 조금 어긋나면 옆 부분 색(침대 기둥에 담요 파랑)이 번진다 —
    # 칸의 설계 색과 색도(밝기 뺀 색)가 크게 다르거나 아주 어두운 원화 화소는 칠하지 않는다
    def _chroma(x):
        return x / np.maximum(x.sum(-1, keepdims=True), 1e-3)
    for k in np.unique(S):
        sel = S == k
        ref = B[sel].mean(0)
        d = np.linalg.norm(_chroma(col[sel]) - _chroma(ref[None, :]), axis=-1)
        keep = np.clip((0.10 - d) / 0.05, 0, 1)
        lum = col[sel].mean(-1) / max(float(ref.mean()), 1e-3)
        keep = keep * np.clip((lum - 0.62) / 0.15, 0, 1) * np.clip((2.0 - lum) / 0.3, 0, 1)
        w[sel] = w[sel] * keep
    newB = B.copy()
    moved = {}
    for k in np.unique(S):
        sel = S == k
        good = sel & (w > 0.5)
        if good.sum() < 40:
            continue
        ratio = col[good].mean(0) / np.maximum(B[good].mean(0), 1e-3)
        ratio = np.clip(ratio, 0.4, 2.5)
        newB[sel] = np.clip(B[sel] * ratio, 0, 1)
        moved[int(k)] = [round(float(v), 3) for v in ratio]
    out = newB * (1 - w[:, None]) + col * w[:, None]

    # 눈 확인용 지도: R = 보임, G = 원화 알파, B = 최종 무게 (build/things/<낱말>/paint-debug.png)
    dbg = np.zeros((size, size, 4), np.float32)
    dbg[..., 3] = 1
    dd = np.zeros((len(pts), 3), np.float32)
    dd[:, 0] = vis
    dd[:, 1] = a
    dd[:, 2] = w
    dbg[..., :3][cov] = dd
    di = bpy.data.images.new("paint-debug", size, size, alpha=True)
    di.pixels.foreach_set(dbg.ravel())
    di.filepath_raw = os.path.join(os.path.dirname(bpy.path.abspath(image.filepath_raw)), "paint-debug.png")
    di.file_format = "PNG"
    di.save()
    bpy.data.images.remove(di)
    res = base[..., :3].copy()
    res[cov] = out
    res = _dilate(res, cov, n=8)
    base[..., :3] = res
    image.pixels.foreach_set(base.ravel())
    image.update()
    image.save()
    return {
        "az": fit["az"], "el": fit["el"], "flip": fit["flip"], "iou": round(fit["iou"], 3),
        "painted": round(float((w > 0.5).mean()), 3), "slots_matched": len(moved), "cut": os.path.basename(cp),
    }
