# 앱 화면의 멈춘 그림 열여섯(cast/hero-pose 의 이름 + sit) — 자세 묶음에서 바로 오려 480×640 한 장으로. python make-stills.py <anime/hero> <heroes.json> <anime/still> [벌…]
import json, os, sys
from PIL import Image
src, js, out = sys.argv[1:4]; J = json.load(open(js)); os.makedirs(out, exist_ok=True); n = kb = 0
MAP = {'idle': ('front', None), 'mouth-a': ('front', 'open'), 'mouth-e': ('front', 'smile'), 'mouth-o': ('front', 'round'), 'blink': ('front', 'blink'), 'point': ('point', None), 'wave': ('wave', None), 'cheer': ('joy', None), 'nope': ('curious', 'round'), 'think': ('curious', None), 'listen': ('listen', None), 'walk-a': ('walk-a', None), 'walk-b': ('walk-b', None), 'sleepy': ('sit', 'blink'), 'sit': ('sit', None), 'read': ('read', None)}
for k, a in J.items():
    if len(sys.argv) > 4 and k not in sys.argv[4:]: continue
    sheet = Image.open(f'{src}/{k}.webp').convert('RGBA')
    for name, (pose, face) in MAP.items():
        S = Image.new('RGBA', (544, 660))
        for v in [a['poses'][pose]] + ([a['patches'][f'{pose}-{face}']] if face else []):
            x, y, w, h, X, Y = [int(round(q)) for q in v[:6]]; c = sheet.crop((x, y, x + w, y + h)); L = Image.new('RGBA', S.size); L.paste(c, (X, Y)); S.alpha_composite(L)
        p = f'{out}/{k}-{name}.webp'; S.crop((32, -20, 512, 620)).save(p, quality=86, method=4); n += 1; kb += os.path.getsize(p) / 1024
print(n, 'stills', round(kb), 'KB')
