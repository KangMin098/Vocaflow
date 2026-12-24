# art-src/game/words-isl2/compose.py
"""섬 2 낱말 그림 칸 시트 합성 — ChatGPT 4x4 시트 -> 800x800 투명 무손실 webp(칸 200px).

글자 섬 시트(scripts/kids/letter-island/compose-word-sheet.py)와 같은 칸 규격(칸 200 · 그림 상자 180)이다.
다른 점 하나: 수 칸(별 n개)은 칸마다 따로 키우지 않고 **모든 수 칸에 같은 배율**을 쓴다 —
칸마다 상자에 맞추면 별 하나 칸은 크게, 별 다섯 칸은 작게 보여 「같은 사물 n개」가 흐려진다(r1 합성에서 확인).
색 칸은 칸마다 180 상자에 맞춘다.
사용: python -I compose.py <input.png> <output.webp> <칸 종류 문자열>   예: cccccccccnnnnnnn (c=색 · n=수 · 칸 수만큼)
      수 배율은 --nscale <값>(시트 둘이 같은 배율을 쓰게 — 시트 A 실행이 출력한 값을 시트 B 에 넘긴다)
칸 경계를 넘는 그림(경계 줄 불투명 비율 >1%)이 있으면 실패한다 — 다시 생성한다.
"""
import sys
from PIL import Image

GRID, CELL, BOX, WHITE = 4, 200, 180, 232


def alpha_of(im):
    im = im.convert('RGBA')
    if im.getextrema()[3][0] < 250:
        return im  # 이미 투명 바탕
    px = im.load()
    w, h = im.size
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if r > WHITE and g > WHITE and b > WHITE:
                px[x, y] = (r, g, b, 0)
    return im


def fill_holes(c):
    """테두리로 닫힌 투명 안쪽(흰 덩어리의 속)을 흰색으로 채운다 — 바깥에서 닿는 투명은 그대로."""
    from collections import deque
    w, h = c.size
    px = c.load()
    seen = bytearray(w * h)
    q = deque()
    for x in range(w):
        q += [(x, 0), (x, h - 1)]
    for y in range(h):
        q += [(0, y), (w - 1, y)]
    while q:
        x, y = q.popleft()
        if x < 0 or y < 0 or x >= w or y >= h or seen[y * w + x] or px[x, y][3] > 128:
            continue
        seen[y * w + x] = 1
        q += [(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)]
    for y in range(h):
        for x in range(w):
            if not seen[y * w + x] and px[x, y][3] <= 128:
                r, g, b, a = px[x, y]
                px[x, y] = (255, 255, 255, 255) if a < 8 else (r, g, b, 255)
    return c


def main():
    src, out, kinds = sys.argv[1], sys.argv[2], sys.argv[3]
    nscale = float(sys.argv[sys.argv.index('--nscale') + 1]) if '--nscale' in sys.argv else None
    im = alpha_of(Image.open(src))
    w, h = im.size
    cw, ch = w / GRID, h / GRID
    a = im.split()[3]
    # 칸 경계 줄 검사
    bad = 0
    tot = 0
    for i in range(1, GRID):
        for t in range(w):
            for p in ((int(i * cw), t), (t, int(i * ch))):
                if p[1] < h:
                    tot += 1
                    bad += a.getpixel(p) > 32
    if bad / max(tot, 1) > 0.01:
        sys.exit(f'칸 경계를 넘는 그림 {bad / tot:.3f}')
    crops = []
    for i, k in enumerate(kinds):
        x0, y0 = int((i % GRID) * cw), int((i // GRID) * ch)
        cell = im.crop((x0, y0, int(x0 + cw), int(y0 + ch)))
        bb = cell.split()[3].point(lambda v: 255 if v > 16 else 0).getbbox()
        if not bb:
            sys.exit(f'빈 칸 {i + 1}')
        crops.append((k, fill_holes(cell.crop(bb))))
    nums = [c for k, c in crops if k == 'n']
    if nums and nscale is None:
        nscale = min(min(BOX / c.width, BOX / c.height) for c in nums)
    sheet = Image.new('RGBA', (CELL * GRID, CELL * GRID), (0, 0, 0, 0))
    for i, (k, c) in enumerate(crops):
        s = nscale if k == 'n' else min(BOX / c.width, BOX / c.height)
        c = c.resize((max(1, round(c.width * s)), max(1, round(c.height * s))), Image.LANCZOS)
        x, y = (i % GRID) * CELL, (i // GRID) * CELL
        sheet.alpha_composite(c, (x + (CELL - c.width) // 2, y + (CELL - c.height) // 2))
    sheet.save(out, 'WEBP', lossless=True)
    # 판정용 미리보기(흰 바탕 png) — 판정자는 실제로 내보낼 합성 시트를 본다
    prev = Image.new('RGB', sheet.size, (255, 255, 255))
    prev.paste(sheet, mask=sheet.split()[3])
    prev.save(out[:-5] + '.sheet.png')
    print(f'{out} cells={len(crops)} nscale={nscale}')


main()
