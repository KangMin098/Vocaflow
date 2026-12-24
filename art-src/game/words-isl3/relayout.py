# art-src/game/words-isl3/relayout.py
"""생성 시트 칸 맞추기(그림은 그대로) — 판정이 grid 만 떨어뜨렸을 때(그림이 칸 경계를 조금 넘음) 쓴다.

흰 바탕이 아닌 덩어리를 찾아(가까운 조각은 한 그림으로 묶음) 중심이 놓인 칸에 배정하고,
칸의 86% 상자에 들어가게 같은 비율로 줄여(늘리지 않음) 칸 가운데에 다시 놓는다. 다시 그리지 않으므로 그림 내용은 r(k-1)과 같다.
결과는 _wip/<시트>.r<k>.png — 다시 판정(judge.mjs <시트> <k>)을 받아야 내보낼 수 있다.
사용(art-src/game 에서): python -I words-isl3/relayout.py <시트 id> <원본 k> <새 k>
"""
import os
import sys
from PIL import Image, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
GRID, FILL, WHITE = 4, 0.86, 235

bid, k0, k1 = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
src = Image.open(os.path.join(HERE, '_wip', f'{bid}.r{k0}.png')).convert('RGB')
W, H = src.size
cw, ch = W / GRID, H / GRID
# 흰 바탕이 아닌 곳(그림자 포함) → 조금 넓혀 가까운 조각을 한 덩어리로
mask = src.point(lambda v: 255 if v < WHITE else 0).convert('L').point(lambda v: 255 if v else 0)
grown = mask.filter(ImageFilter.MaxFilter(25))
px = grown.load()
seen = bytearray(W * H)
blobs = []
for y0 in range(0, H, 3):
    for x0 in range(0, W, 3):
        if px[x0, y0] == 0 or seen[y0 * W + x0]:
            continue
        st = [(x0, y0)]
        seen[y0 * W + x0] = 1
        bx0, by0, bx1, by1, n = x0, y0, x0, y0, 0
        while st:
            x, y = st.pop()
            n += 1
            bx0, by0, bx1, by1 = min(bx0, x), min(by0, y), max(bx1, x), max(by1, y)
            for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                if 0 <= nx < W and 0 <= ny < H and not seen[ny * W + nx] and px[nx, ny]:
                    seen[ny * W + nx] = 1
                    st.append((nx, ny))
        if n > 400:
            blobs.append((bx0, by0, bx1 + 1, by1 + 1))
cells = {}
for b in blobs:
    cx, cy = (b[0] + b[2]) / 2, (b[1] + b[3]) / 2
    i = int(cy // ch) * GRID + int(cx // cw)
    o = cells.get(i)
    cells[i] = b if not o else (min(o[0], b[0]), min(o[1], b[1]), max(o[2], b[2]), max(o[3], b[3]))
out = Image.new('RGB', (W, H), (255, 255, 255))
for i, b in sorted(cells.items()):
    # 원래 마스크로 실제 그림 상자(넓힌 여백 제외)
    bb = mask.crop(b).getbbox()
    b = (b[0] + bb[0], b[1] + bb[1], b[0] + bb[2], b[1] + bb[3])
    piece = src.crop(b)
    s = min(1.0, cw * FILL / piece.width, ch * FILL / piece.height)
    if s < 1:
        piece = piece.resize((round(piece.width * s), round(piece.height * s)), Image.LANCZOS)
    x = int((i % GRID) * cw + (cw - piece.width) / 2)
    y = int((i // GRID) * ch + (ch - piece.height) / 2)
    # 사각형째 붙이면 원본의 거의 흰 바탕이 옅은 상자로 보인다 — 흰 바탕이 아닌 곳만(조금 넓혀) 붙인다
    pm = piece.convert('L').point(lambda v: 255 if v < 250 else 0).filter(ImageFilter.MaxFilter(3))
    out.paste(piece, (x, y), pm)
    print(f'칸 {i + 1}: 상자 {b} · 배율 {s:.3f}')
out.save(os.path.join(HERE, '_wip', f'{bid}.r{k1}.png'))
print(f'칸 {len(cells)} → _wip/{bid}.r{k1}.png')
