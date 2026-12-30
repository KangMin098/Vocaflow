# art-src/game/anime-world/post.py — C: 원본 PNG → 저장소의 webp.
#  배경: 2048×1280(Lanczos) q92 · 가운데/앞 겹은 알파 유지 · 섬 1 은 잿빛 판(gray)을 같은 겹에서 색만 빼서 함께 낸다 · 겹을 쌓은 미리보기 1024 폭 jpg
#  아이템: 알파 경계로 잘라 가장 긴 쪽 1024 · 화면 부품: 알파 경계로 자르고 아홉 조각(9-slice)으로 나눠 slices/ 에 내고 nine-slice.json 에 안쪽 여백을 적는다
# 사용: python post.py [id접두어 ...]  (없으면 전부) · 재실행 안전
import glob, json, os, sys, hashlib
from PIL import Image, ImageEnhance, ImageChops
HERE = os.path.dirname(os.path.abspath(__file__))
RAW = 'D:/workspace/projects/vocaflow/play-raw/d3/anime-world'
OUT_BG = f'{HERE}/bg'; OUT_IT = f'{HERE}/items'; OUT_UI = f'{HERE}/ui'; PREV = f'{HERE}/preview'
for d in (OUT_BG, OUT_IT, OUT_UI, f'{OUT_UI}/slices', PREV):
    os.makedirs(d, exist_ok=True)
METHOD = int(os.environ.get('WEBP_METHOD', '4'))  # 12-29: 6 → 4 (장당 10초+ → 수 초)
only = sys.argv[1:]
sha = lambda p: hashlib.sha256(open(p, 'rb').read()).hexdigest()
man = json.load(open(f'{HERE}/manifest.json', encoding='utf8')) if os.path.exists(f'{HERE}/manifest.json') else {}


def ok(i):
    f = f'{RAW}/{i}.png'
    return f if os.path.exists(f) and os.path.getsize(f) > 1000 else None


def save(im, path, key, **kw):
    im.save(path, 'WEBP', quality=92, method=METHOD, alpha_quality=100, **kw)
    man[key] = {'webp': os.path.relpath(path, HERE).replace('\\', '/'), 'sha256': sha(path), 'w': im.size[0], 'h': im.size[1]}


def gray(im):
    a = im.getchannel('A') if im.mode == 'RGBA' else None
    c = im.convert('RGB'); c = ImageEnhance.Color(c).enhance(0.06); c = ImageEnhance.Contrast(c).enhance(0.82); c = ImageEnhance.Brightness(c).enhance(0.9)
    tint = Image.new('RGB', c.size, (150, 160, 175)); c = Image.blend(c, ImageChops.multiply(c, tint), 0.35)
    if a is not None: c.putalpha(a)
    return c


def load_bg(i):
    f = ok(i)
    if not f: return None
    im = Image.open(f)
    im = im.convert('RGBA' if i.endswith(('-mid', '-front')) else 'RGB')
    return im.resize((2048, 1280), Image.LANCZOS)


# ---- 배경 ----
places = sorted({os.path.basename(f)[3:].rsplit('-', 1)[0] for f in glob.glob(f'{RAW}/bg-*.png')})
for p in places:
    if only and not any(f'bg-{p}'.startswith(o) or o == 'bg' for o in only): continue
    L = {k: load_bg(f'bg-{p}-{k}') for k in ('back', 'mid', 'front')}
    if not all(L.values()): print('incomplete', p, [k for k, v in L.items() if v is None]); continue
    for k, im in L.items(): save(im, f'{OUT_BG}/{p}-{k}.webp', f'bg/{p}-{k}')
    variants = [(p, L)]
    if p == 'isl1': variants.append(('isl1-gray', {k: gray(im) for k, im in L.items()}))
    for name, LL in variants:
        if name != p:
            for k, im in LL.items(): save(im, f'{OUT_BG}/{name}-{k}.webp', f'bg/{name}-{k}')
        c = LL['back'].convert('RGBA'); c.alpha_composite(LL['mid']); c.alpha_composite(LL['front'])
        c.convert('RGB').resize((1024, 640), Image.LANCZOS).save(f'{PREV}/{name}.jpg', quality=85)
# ---- 이야기 장면의 넓은 배경(12-30): story-<섬>-<겹> 2:1 → 2048x1024 · story-sea-all-<겹> 16:10 → 2048x1280 (가운데/앞 겹은 알파) ----
for f in sorted(glob.glob(f'{RAW}/story-*.png')):
    i = os.path.basename(f)[:-4]
    if not (i.startswith('story-isl') or i.startswith('story-sea-all')): continue  # story-ship* 은 옛 묶음 것이라 건드리지 않는다
    if only and not any(i.startswith(o) for o in only): continue
    a = i.endswith(('-mid', '-front')); im = Image.open(f).convert('RGBA' if a else 'RGB')
    wide = not i.startswith('story-sea-'); im = im.resize((2048, 1024 if wide else 1280), Image.LANCZOS)
    save(im, f'{OUT_BG}/{i}.webp', f'bg/{i}')
# ---- 한 장짜리(게시판 §110) · 2048x1280 · 450KB 안(품질을 낮춰 가며 맞춘다) ----
OUT_FL = f'{HERE}/flat'; os.makedirs(OUT_FL, exist_ok=True)
for f in sorted(glob.glob(f'{RAW}/flat-*.png')):
    i = os.path.basename(f)[:-4]
    if only and not any(i.startswith(o) or o == 'flat' for o in only): continue
    alpha = i == 'flat-sea-water'
    im = Image.open(f).convert('RGBA' if alpha else 'RGB').resize((2048, 1280), Image.LANCZOS)
    for q in (90, 86, 82, 78, 74, 70, 66, 62):
        im.save(f'{OUT_FL}/{i}.webp', 'WEBP', quality=q, method=METHOD, alpha_quality=80)
        if os.path.getsize(f'{OUT_FL}/{i}.webp') <= 450 * 1024: break
    man[f'flat/{i}'] = {'webp': f'flat/{i}.webp', 'sha256': sha(f'{OUT_FL}/{i}.webp'), 'w': 2048, 'h': 1280, 'q': q, 'bytes': os.path.getsize(f'{OUT_FL}/{i}.webp')}
# ---- 아이템 ----
for f in sorted(glob.glob(f'{RAW}/item-*.png') + glob.glob(f'{RAW}/prop-*.png') + glob.glob(f'{RAW}/deco-*.png') + glob.glob(f'{RAW}/shopdeco-*.png') + glob.glob(f'{RAW}/carry-*.png') + glob.glob(f'{RAW}/word-*.png') + glob.glob(f'{RAW}/thing-*.png')):
    i = os.path.basename(f)[:-4]
    if only and not any(i.startswith(o) for o in only): continue
    im = Image.open(f).convert('RGBA'); bb = im.getchannel('A').getbbox()
    if not bb: print('empty alpha', i); continue
    m = 12; bb = (max(0, bb[0] - m), max(0, bb[1] - m), min(im.size[0], bb[2] + m), min(im.size[1], bb[3] + m)); im = im.crop(bb)
    s = 1024 / max(im.size)
    if s < 1: im = im.resize((round(im.size[0] * s), round(im.size[1] * s)), Image.LANCZOS)
    save(im, f'{OUT_IT}/{i}.webp', f'items/{i}')
# ---- 화면 부품 ----
NS = json.load(open(f'{OUT_UI}/nine-slice.json', encoding='utf8')) if os.path.exists(f'{OUT_UI}/nine-slice.json') else {}
for f in sorted(glob.glob(f'{RAW}/ui-*.png')):
    i = os.path.basename(f)[:-4]
    if only and not any(i.startswith(o) for o in only): continue
    im = Image.open(f).convert('RGBA'); bb = im.getchannel('A').getbbox()
    if not bb: print('empty alpha', i); continue
    im = im.crop(bb); w, h = im.size
    c = round(min(w, h) * (0.30 if 'button' in i or 'ribbon' in i else 0.24))
    save(im, f'{OUT_UI}/{i}.webp', f'ui/{i}')
    xs = [0, c, w - c, w]; ys = [0, c, h - c, h]; names = ['t', 'm', 'b']; cols = ['l', 'c', 'r']
    for r in range(3):
        for q in range(3):
            piece = im.crop((xs[q], ys[r], xs[q + 1], ys[r + 1]))
            piece.save(f'{OUT_UI}/slices/{i}-{names[r]}{cols[q]}.webp', 'WEBP', quality=92, method=METHOD, alpha_quality=100)
    NS[i] = {'w': w, 'h': h, 'inset_px': c, 'css_border_image_slice': f'{c} {c} {c} {c} fill', 'slices': [f'slices/{i}-{names[r]}{cols[q]}.webp' for r in range(3) for q in range(3)]}
json.dump(NS, open(f'{OUT_UI}/nine-slice.json', 'w', encoding='utf8'), ensure_ascii=False, indent=1)
json.dump(man, open(f'{HERE}/manifest.json', 'w', encoding='utf8'), ensure_ascii=False, indent=1)
print(len(man), 'entries')
