# world-src/lib/env.py
# 판 고정 · 빈 장면 · 결정적 렌더 설정. 정본 렌더는 Cycles CPU(스킬 §1).
import bpy
import hashlib
import json
import os
import sys

PINNED_VERSION = "5.3.1"
PINNED_HASH = "6dba84d904e6"

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # world-src
REPO = os.path.dirname(ROOT)
OUT_WEB = os.path.join(REPO, "apps", "web", "public", "kids", "world")
BUILD = os.path.join(ROOT, "build")  # 렌더·중간본(커밋 안 함, 견본만 옮겨 커밋)

EXIT_OK, EXIT_ERR, EXIT_ENV, EXIT_CHECK = 0, 1, 2, 3


class CheckFailed(Exception):
    """검사 불통과 — 종료 3."""


def build_hash():
    h = bpy.app.build_hash
    return h.decode() if isinstance(h, bytes) else str(h)


def check_pinned():
    if bpy.app.version_string != PINNED_VERSION or build_hash() != PINNED_HASH:
        print(f"ENV 거부: 판 {bpy.app.version_string} {build_hash()} ≠ 고정 {PINNED_VERSION} {PINNED_HASH}", file=sys.stderr)
        sys.exit(EXIT_ENV)


def canon_json(obj):
    return json.dumps(obj, sort_keys=True, ensure_ascii=False, separators=(",", ":"))


def spec_sha(obj):
    return hashlib.sha256(canon_json(obj).encode("utf-8")).hexdigest()


def seed_of(obj):
    return int(spec_sha(obj)[:8], 16)


def file_sha(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def reset_scene():
    """공장 초기 장면을 비운다(데이터 API)."""
    for coll in (bpy.data.objects, bpy.data.meshes, bpy.data.materials, bpy.data.images, bpy.data.cameras,
                 bpy.data.lights, bpy.data.curves, bpy.data.armatures, bpy.data.actions, bpy.data.node_groups):
        for item in list(coll):
            coll.remove(item)
    sc = bpy.context.scene
    for c in list(sc.collection.children):
        bpy.data.collections.remove(c)
    return sc


RENDER = {"engine": "CYCLES", "device": "CPU", "samples": 48, "seed": 7, "threads": 8}


def setup_render(res_x, res_y, transparent=True, samples=None):
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    cy = sc.cycles
    cy.device = "CPU"
    cy.samples = samples or RENDER["samples"]
    cy.use_adaptive_sampling = False
    cy.seed = RENDER["seed"]
    cy.use_animated_seed = False
    cy.use_denoising = False
    cy.max_bounces = 4
    cy.diffuse_bounces = 2
    cy.glossy_bounces = 1
    cy.transmission_bounces = 1
    cy.transparent_max_bounces = 4
    cy.caustics_reflective = False
    cy.caustics_refractive = False
    cy.filter_width = 1.5
    sc.render.threads_mode = "FIXED"
    sc.render.threads = RENDER["threads"]
    sc.render.resolution_x = res_x
    sc.render.resolution_y = res_y
    sc.render.resolution_percentage = 100
    sc.render.film_transparent = transparent
    sc.view_settings.view_transform = "Standard"
    sc.view_settings.look = "None"
    sc.view_settings.exposure = 0.0
    sc.view_settings.gamma = 1.0
    sc.display_settings.display_device = "sRGB"
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA" if transparent else "RGB"
    sc.render.image_settings.color_depth = "8"
    sc.render.image_settings.compression = 90
    return sc


def ensure_dir(p):
    os.makedirs(p, exist_ok=True)
    return p
