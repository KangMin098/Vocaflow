# D3 의 배경 세 겹(뒤 · 가운데 · 앞, 2048×1280)을 앱에 올린다: 보이지 않는 줄을 잘라 메모리를 줄이고, 앞 겹은 화면 아래로 내린다(그림이 가로 중간에서 끊겨 있다).
#   python pack-places.py <bg 폴더> <public/…/anime/bg> <motion/world/places.json>
import glob, json, os, sys
import numpy as np
from PIL import Image
src, out, js = sys.argv[1:4]; os.makedirs(out, exist_ok=True); J = {}; mb = kb = 0
for f in sorted(glob.glob(f'{src}/*-mid.webp')):
    n = os.path.basename(f)[:-9]
    if n.endswith('-gray'): continue
    L = {k: Image.open(f'{src}/{n}-{k}.webp').convert('RGBA' if k != 'back' else 'RGB') for k in ('back', 'mid', 'front')}; H = L['mid'].height
    a = np.asarray(L['mid'])[..., 3]; full = (a > 250).mean(1) > .995; low = H
    while low > 0 and full[low - 1]: low -= 1
    m0 = int(np.where((a > 8).any(1))[0][0]); fa = np.asarray(L['front'])[..., 3]; fy = np.where((fa > 8).any(1))[0]; f0, f1 = int(fy[0]), int(fy[-1]) + 1
    cut = {'back': (0, min(H, low + 8) if low < H - 40 else H), 'mid': (m0, H), 'front': (f0, f1)}; J[n] = {}
    for k, (y0, y1) in cut.items():
        i = L[k].crop((0, y0, 2048, y1)); p = f'{out}/{n}-{k}.webp'; i.save(p, quality=86, method=4); kb += os.path.getsize(p) / 1024; J[n][k] = [y0 + (H - f1 if k == 'front' else 0), y1 - y0]; mb += 2048 * (y1 - y0) * 4 / 1e6
json.dump(J, open(js, 'w'), separators=(',', ':')); print(len(J), 'places', round(kb), 'KB', round(mb / len(J), 1), 'MB each')
