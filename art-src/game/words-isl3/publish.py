# art-src/game/words-isl3/publish.py
"""섬 3 급한 낱말 그림 내보내기 — 판정을 통과한 칸만 앱 자리(phonicsIslandWordArt 규칙)로 옮긴다.

입력: words-isl3/_wip/<생성 시트>.r<k>.png(ChatGPT 4x4 원본) + judge/words-<생성 시트>-r<k>.json(칸마다 pass)
      낱말마다 가장 최근 통과한 시도의 칸을 쓴다(다시 그린 시트는 실패 칸만 새로 통과하면 된다).
출력(이 가지의 편집 범위 안, 앱 경로와 같은 구조):
  apps/web/public/kids/papercut/phonics-island/words-NN.webp  800x800 투명 무손실 · 칸 200 · 그림 상자 180 · 다른 칸은 빈 자리
  apps/web/public/kids/papercut/phonics-island/pics/<낱말>.webp 400x400 투명 무손실 · 그림 상자 360
  art-src/game/words-isl3/record.json — 낱말 → 생성 시트·시도·칸·sha256
앱 경로 /kids/media/phonics-island/ 로 옮기거나 PHONICS_ISLAND_MEDIA 를 바꾸는 일은 앱 세션 몫(이 가지는 lib/play-content 를 고치지 않는다).
사용(art-src/game 에서): python -I words-isl3/publish.py   · 재실행 안전(같은 입력이면 같은 출력)
"""
import hashlib
import json
import os
import re
import subprocess
from collections import deque
from PIL import Image, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
GAME = os.path.dirname(HERE)
OUT = os.path.normpath(os.path.join(GAME, '..', '..', 'apps', 'web', 'public', 'kids', 'papercut', 'phonics-island'))
GRID, CELL, BOX, PIC, PBOX, WHITE = 4, 200, 180, 400, 360, 232


def words_table():
    src = "import('./words-isl3/prompts.mjs').then(m=>console.log(JSON.stringify({W:m.WORDS,B:m.BATCHES})))"
    return json.loads(subprocess.check_output(['node', '-e', src], cwd=GAME, text=True))


def to_alpha(im):
    """가장자리에서 이어진 흰 바탕만 투명으로(그림 속 흰 부분은 남긴다)."""
    im = im.convert('RGBA')
    if im.getextrema()[3][0] < 250:
        return im
    w, h = im.size
    px = im.load()
    seen = bytearray(w * h)
    q = deque([(x, 0) for x in range(w)] + [(x, h - 1) for x in range(w)] + [(0, y) for y in range(h)] + [(w - 1, y) for y in range(h)])
    while q:
        x, y = q.popleft()
        if x < 0 or y < 0 or x >= w or y >= h or seen[y * w + x]:
            continue
        r, g, b, a = px[x, y]
        if not (r > WHITE and g > WHITE and b > WHITE):
            continue
        seen[y * w + x] = 1
        px[x, y] = (r, g, b, 0)
        q.extend([(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)])
    return im


def cell_crop(sheet, i):
    w, h = sheet.size
    cw, ch = w / GRID, h / GRID
    x0, y0 = int((i % GRID) * cw), int((i // GRID) * ch)
    cell = sheet.crop((x0, y0, int(x0 + cw), int(y0 + ch)))
    a = cell.split()[3].point(lambda v: 255 if v > 16 else 0)
    # 옆 칸 그림이 칸 경계를 살짝 넘어온 조각을 버린다: 줄인 마스크에서 덩어리를 나누고,
    # 칸 가장자리에 닿은 작은 덩어리(가장 큰 덩어리의 15% 미만)는 지운다
    S = 4
    sm = a.resize((max(1, a.width // S), max(1, a.height // S)), Image.BOX).point(lambda v: 255 if v > 0 else 0).filter(ImageFilter.MaxFilter(5))
    w, h = sm.size
    px = sm.load()
    seen = bytearray(w * h)
    comps = []
    for sy in range(h):
        for sx in range(w):
            if not px[sx, sy] or seen[sy * w + sx]:
                continue
            st, pts = [(sx, sy)], []
            seen[sy * w + sx] = 1
            while st:
                x, y = st.pop()
                pts.append((x, y))
                for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                    if 0 <= nx < w and 0 <= ny < h and not seen[ny * w + nx] and px[nx, ny]:
                        seen[ny * w + nx] = 1
                        st.append((nx, ny))
            comps.append(pts)
    if not comps:
        raise SystemExit(f'빈 칸 {i + 1}')
    big = max(len(c) for c in comps)
    drop = Image.new('L', a.size, 0)
    dpx = drop.load()
    for c in comps:
        edge = any(x == 0 or y == 0 or x == w - 1 or y == h - 1 for x, y in c)
        if edge and len(c) < big * 0.15:
            for x, y in c:
                # 줄인 칸 하나가 원래 몇 px 인지는 칸 크기에 따라 4 를 조금 넘는다 — 비율로 되짚어 끝 열까지 지운다
                for yy in range(y * a.height // h, min(a.height, -(-(y + 1) * a.height // h))):
                    for xx in range(x * a.width // w, min(a.width, -(-(x + 1) * a.width // w))):
                        dpx[xx, yy] = 255
    if drop.getbbox():
        cell.putalpha(Image.composite(Image.new('L', a.size, 0), cell.split()[3], drop))
        a = cell.split()[3].point(lambda v: 255 if v > 16 else 0)
    bb = a.getbbox()
    return cell.crop(bb)


def fit(c, box):
    s = min(box / c.width, box / c.height)
    return c.resize((max(1, round(c.width * s)), max(1, round(c.height * s))), Image.LANCZOS)


def sha(p):
    return hashlib.sha256(open(p, 'rb').read()).hexdigest()


def main():
    t = words_table()
    jdir = os.path.join(GAME, 'judge')
    pick = {}  # 낱말 -> (생성 시트, k, 칸)
    for b in t['B']:
        ks = sorted(int(m.group(1)) for f in os.listdir(jdir) if (m := re.match(rf"words-{b['id']}-r(\d+)\.json$", f)))
        for k in ks:
            j = json.load(open(os.path.join(jdir, f"words-{b['id']}-r{k}.json"), encoding='utf-8'))
            for wd in j.get('pass_words', []):
                pick[wd] = (b['id'], k, b['words'].index(wd))
    os.makedirs(os.path.join(OUT, 'pics'), exist_ok=True)
    sheets = {}
    record = {'generated': 'ChatGPT 웹(그림 생성) · 판정 Codex CLI(ai_review, 만들지 않은 세션)', 'rule': 'phonicsIslandWordArt: i → words-{floor(i/16)+1}.webp (x=i%4, y=floor(i%16/4)) · pics/<낱말>.webp', 'words': {}}
    cache = {}
    for word, n, x, y, i, scene in t['W']:
        if word not in pick:
            print(f'아직 없음 {word}')
            continue
        bid, k, ci = pick[word]
        src = os.path.join(HERE, '_wip', f'{bid}.r{k}.png')
        if src not in cache:
            cache[src] = to_alpha(Image.open(src))
        c = cell_crop(cache[src], ci)
        sh = sheets.setdefault(n, Image.new('RGBA', (CELL * GRID, CELL * GRID), (0, 0, 0, 0)))
        f = fit(c, BOX)
        sh.alpha_composite(f, (x * CELL + (CELL - f.width) // 2, y * CELL + (CELL - f.height) // 2))
        p = Image.new('RGBA', (PIC, PIC), (0, 0, 0, 0))
        g = fit(c, PBOX)
        p.alpha_composite(g, ((PIC - g.width) // 2, (PIC - g.height) // 2))
        pp = os.path.join(OUT, 'pics', f'{word}.webp')
        p.save(pp, 'WEBP', lossless=True)
        # 커밋할 원본: 통과한 생성 시트 png 를 words-isl3/ 로
        keep = os.path.join(HERE, f'{bid}.r{k}.png')
        if not os.path.exists(keep) or sha(keep) != sha(src):
            open(keep, 'wb').write(open(src, 'rb').read())
        record['words'][word] = {'order_index': i, 'sheet': f'words-{n:02d}.webp', 'x': x, 'y': y, 'from': f'art-src/game/words-isl3/{bid}.r{k}.png', 'cell': ci, 'judge': f'art-src/game/judge/words-{bid}-r{k}.json', 'pic_sha256': sha(pp)}
    for n, sh in sorted(sheets.items()):
        sp = os.path.join(OUT, f'words-{n:02d}.webp')
        sh.save(sp, 'WEBP', lossless=True)
        record.setdefault('sheets', {})[f'words-{n:02d}.webp'] = sha(sp)
    json.dump(record, open(os.path.join(HERE, 'record.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
    print(f"내보냄 낱말 {len(record['words'])}/{len(t['W'])} · 시트 {len(sheets)}")


main()
