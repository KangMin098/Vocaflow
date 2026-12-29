# 낱낱의 조각 그림 + 놓는 자리(layout.json) → 같은 판의 PNG 층 + pins.json (그다음 pack.py)
#   python plate.py <조각 폴더> <layout.json> <나올 층 폴더>
# layout: {"scale": 판 1단위의 화소, "size":[w,h], "origin":[발밑이 놓일 자리], "layers":{층:[[조각, x, y, 너비, 높이, 도는 각?, 뒤집기?, 자르기[위,아래]?], …]}, "pins":{…}, "strands":{…}}
# x · y 는 조각의 가운데(두 발 사이 땅이 0, 위가 음수). 차례대로 겹쳐 그린다
import json, math, os, sys
from PIL import Image
src, plan, out = sys.argv[1:4]; L = json.load(open(plan, encoding='utf-8')); K = L['scale']; W, H = (round(v * K) for v in L['size']); OX, OY = L['origin']; os.makedirs(out, exist_ok=True)
for name, parts in L['layers'].items():
    page = Image.new('RGBA', (W, H))
    for p in parts:
        f, x, y, w, h = p[:5]; rot, flip, crop = (p[5:] + [0, False, None][len(p) - 5:])[:3]
        im = Image.open(os.path.join(src, f + '.png')).convert('RGBA')
        if crop: im = im.crop((0, round(im.height * crop[0]), im.width, round(im.height * crop[1])))
        if flip: im = im.transpose(Image.FLIP_LEFT_RIGHT)
        im = im.resize((max(1, round(w * K)), max(1, round(h * K))), Image.LANCZOS)
        if rot: im = im.rotate(-math.degrees(rot), Image.BICUBIC, expand=True)
        at = (round((x + OX) * K - im.width / 2), round((y + OY) * K - im.height / 2)); layer = Image.new('RGBA', (W, H)); layer.paste(im, at); page = Image.alpha_composite(page, layer)
    page.save(os.path.join(out, name + '.png'))
pins = {n: [round((x + OX) * K), round((y + OY) * K)] for n, (x, y) in L['pins'].items()}
json.dump({'pins': pins, 'strands': L['strands'], **{k: L[k] for k in ('cloth', 'depth') if k in L}}, open(os.path.join(out, 'pins.json'), 'w'))
print(len(L['layers']), 'layers', (W, H))
