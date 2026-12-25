# world-src/lib/mats.py
# 재질 넷(paper · card · felt · thread). 절차식 결 → 굽기용 발광 재질 → 512 한 장으로 구운 뒤
# 웹에서 살아남는 재질(Principled 의 Base Color 텍스처 하나 + 거칠기 상수)로 바꾼다.
import bpy
import json
import math
import os

from .env import ROOT

KINDS = {
    #          결 크기(1/m)  결 대비  AO 세기  이음선 진하기  거칠기
    "paper":  dict(scale=160, grain=0.12, ao=0.55, seam=0.30, rough=0.85, detail=6.0, distort=0.3, mottle=0.05),
    "card":   dict(scale=240, grain=0.14, ao=0.55, seam=0.30, rough=0.9, detail=4.0, distort=0.1, mottle=0.05),
    "felt":   dict(scale=380, grain=0.30, ao=0.60, seam=0.34, rough=1.0, detail=12.0, distort=1.2, mottle=0.08),
    "thread": dict(scale=900, grain=0.16, ao=0.35, seam=0.0, rough=0.9, detail=3.0, distort=0.2, mottle=0.0),
}

_PALETTE = None


def palette():
    global _PALETTE
    if _PALETTE is None:
        with open(os.path.join(ROOT, "palette", "island1-dawn.json"), encoding="utf-8") as f:
            _PALETTE = json.load(f)
    return _PALETTE


def srgb_to_linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def color(name):
    hx = palette()["colors"].get(name) if not str(name).startswith("#") else name
    if hx is None:
        raise ValueError(f"팔레트에 없는 색: {name}")
    hx = hx.lstrip("#")
    r, g, b = (int(hx[i:i + 2], 16) / 255 for i in (0, 2, 4))
    return (srgb_to_linear(r), srgb_to_linear(g), srgb_to_linear(b), 1.0)


def _tree(mat):
    if mat.node_tree is None:
        mat.use_nodes = True
    nt = mat.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    return nt


def _math(nt, op, a=None, b=None, val_a=None, val_b=None, clamp=False):
    n = nt.nodes.new("ShaderNodeMath")
    n.operation = op
    n.use_clamp = clamp
    if a is not None:
        nt.links.new(a, n.inputs[0])
    elif val_a is not None:
        n.inputs[0].default_value = val_a
    if b is not None:
        nt.links.new(b, n.inputs[1])
    elif val_b is not None:
        n.inputs[1].default_value = val_b
    return n.outputs[0]


def bake_material(name, kind, col, seams=0, stitch=None, stitch_color="cream", ao_dist=0.02, image=None):
    """굽기용 재질: 발광 = 색 × 결 × AO × 이음선(+ 실밥). image 노드를 활성으로 둔다."""
    k = KINDS[kind]
    mat = bpy.data.materials.new(name)
    nt = _tree(mat)
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    emi = nt.nodes.new("ShaderNodeEmission")
    nt.links.new(emi.outputs[0], out.inputs["Surface"])

    tc = nt.nodes.new("ShaderNodeTexCoord")
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = k["scale"]
    noise.inputs["Detail"].default_value = k["detail"]
    noise.inputs["Distortion"].default_value = k["distort"]
    nt.links.new(tc.outputs["Object"], noise.inputs["Vector"])
    # 고운 결(보풀) 한 겹 더: 큰 결 × 고운 결
    fine = nt.nodes.new("ShaderNodeTexNoise")
    fine.inputs["Scale"].default_value = k["scale"] * 3.1
    fine.inputs["Detail"].default_value = 2.0
    nt.links.new(tc.outputs["Object"], fine.inputs["Vector"])
    nf = _math(nt, "ADD", _math(nt, "MULTIPLY", noise.outputs["Fac"], val_b=0.6), _math(nt, "MULTIPLY", fine.outputs["Fac"], val_b=0.4))
    # 결: 1 + grain*(noise-0.5)*2
    g = _math(nt, "SUBTRACT", nf, val_b=0.5)
    g = _math(nt, "MULTIPLY", g, val_b=2 * k["grain"])
    grain = _math(nt, "ADD", g, val_b=1.0)

    ao = nt.nodes.new("ShaderNodeAmbientOcclusion")
    ao.samples = 16
    ao.inputs["Distance"].default_value = ao_dist
    # aof = 1 - ao_strength*(1-AO)
    a1 = _math(nt, "SUBTRACT", val_a=1.0, b=ao.outputs["AO"])
    a2 = _math(nt, "MULTIPLY", a1, val_b=k["ao"])
    aof = _math(nt, "SUBTRACT", val_a=1.0, b=a2)

    shade = _math(nt, "MULTIPLY", grain, aof)

    # 큰 얼룩결(≈4mm): 고운 결은 카드 크기에서 사라지므로, 섬유가 짙고 옅게 뭉친 자리를 한 겹 더 — 1 + mottle*(n-0.5)*2
    if k.get("mottle", 0) > 0:
        mo = nt.nodes.new("ShaderNodeTexNoise")
        mo.inputs["Scale"].default_value = 26.0
        mo.inputs["Detail"].default_value = 3.0
        mo.inputs["Distortion"].default_value = 0.6
        nt.links.new(tc.outputs["Object"], mo.inputs["Vector"])
        m = _math(nt, "SUBTRACT", mo.outputs["Fac"], val_b=0.5)
        m = _math(nt, "MULTIPLY", m, val_b=2 * k["mottle"])
        m = _math(nt, "ADD", m, val_b=1.0)
        shade = _math(nt, "MULTIPLY", shade, m)
    # 위가 조금 밝은 은은한 명암(원화의 위쪽 빛) — 1 + 0.07*Nz
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    sn = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(geo.outputs["Normal"], sn.inputs[0])
    tl = _math(nt, "MULTIPLY", sn.outputs["Z"], val_b=0.07)
    tl = _math(nt, "ADD", tl, val_b=1.0)
    shade = _math(nt, "MULTIPLY", shade, tl)

    attr = nt.nodes.new("ShaderNodeAttribute")
    attr.attribute_type = "GEOMETRY"
    attr.attribute_name = "pc_lp"
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(attr.outputs["Vector"], sep.inputs[0])

    if seams and k["seam"] > 0:
        u = _math(nt, "ARCTAN2", sep.outputs["Y"], sep.outputs["X"])
        u = _math(nt, "MULTIPLY", u, val_b=seams / (2 * math.pi))
        f = _math(nt, "FRACT", u)
        f2 = _math(nt, "SUBTRACT", val_a=1.0, b=f)
        d = _math(nt, "MINIMUM", f, f2)
        s = _math(nt, "DIVIDE", d, val_b=0.022, clamp=True)  # 0 = 이음선 위
        s = _math(nt, "SUBTRACT", val_a=1.0, b=s)
        s = _math(nt, "MULTIPLY", s, val_b=k["seam"])
        sf = _math(nt, "SUBTRACT", val_a=1.0, b=s)
        shade = _math(nt, "MULTIPLY", shade, sf)

    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.blend_type = "MULTIPLY"
    mix.inputs["Factor"].default_value = 1.0
    mix.inputs[6].default_value = col  # A
    comb = nt.nodes.new("ShaderNodeCombineXYZ")
    for i in range(3):
        nt.links.new(shade, comb.inputs[i])
    nt.links.new(comb.outputs[0], mix.inputs[7])  # B
    last = mix.outputs[2]

    if stitch:
        # 실밥: 가장자리 띠(v 가 위/아래 끝) 안에서 둘레를 따라 끊긴 선
        v = sep.outputs["Z"]
        bands = []
        if stitch in ("top", "both"):
            bands.append(_math(nt, "MULTIPLY", _math(nt, "GREATER_THAN", v, val_b=0.86), _math(nt, "LESS_THAN", v, val_b=0.91)))
        if stitch in ("bottom", "both"):
            bands.append(_math(nt, "MULTIPLY", _math(nt, "GREATER_THAN", v, val_b=0.09), _math(nt, "LESS_THAN", v, val_b=0.14)))
        if stitch == "edge":  # 판의 외곽 안쪽: 반지름 0.84~0.9
            rr = _math(nt, "SQRT", _math(nt, "ADD", _math(nt, "MULTIPLY", sep.outputs["X"], sep.outputs["X"]), _math(nt, "MULTIPLY", sep.outputs["Y"], sep.outputs["Y"])))
            bands.append(_math(nt, "MULTIPLY", _math(nt, "GREATER_THAN", rr, val_b=0.80), _math(nt, "LESS_THAN", rr, val_b=0.86)))
        band = bands[0]
        for b in bands[1:]:
            band = _math(nt, "MAXIMUM", band, b)
        u = _math(nt, "ARCTAN2", sep.outputs["Y"], sep.outputs["X"])
        dash = _math(nt, "FRACT", _math(nt, "MULTIPLY", u, val_b=48 / (2 * math.pi)))
        dash = _math(nt, "LESS_THAN", dash, val_b=0.55)
        fac = _math(nt, "MULTIPLY", band, dash)
        m2 = nt.nodes.new("ShaderNodeMix")
        m2.data_type = "RGBA"
        nt.links.new(fac, m2.inputs["Factor"])
        nt.links.new(last, m2.inputs[6])
        m2.inputs[7].default_value = color(stitch_color)
        last = m2.outputs[2]

    nt.links.new(last, emi.inputs["Color"])
    emi.inputs["Strength"].default_value = 1.0

    if image is not None:
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.image = image
        nt.nodes.active = tex
    return mat


def web_material(name, image, rough=0.9):
    """웹에서 살아남는 재질: Base Color 텍스처 하나 + 거칠기 상수."""
    mat = bpy.data.materials.new(name)
    nt = _tree(mat)
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = image
    tex.interpolation = "Linear"
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = 0.0
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.25
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat
