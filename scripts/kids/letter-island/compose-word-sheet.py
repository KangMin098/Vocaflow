# scripts/kids/letter-island/compose-word-sheet.py
"""ChatGPT 4x4 낱말 그림 시트 -> 글자 섬 투명 webp 시트(800x800, 칸 200px).

절차(scripts/kids/play-art-image-prompts.json postprocess 와 같은 계열):
  1) 가장자리의 흰색(>232)에서 flood-fill 해 배경을 투명으로
  2) 빈 열·행(여백)으로 4x4 칸을 찾아 각 칸의 불투명 bbox 를 잘라 냄
  3) 각 그림을 180px 상자에 맞춰 200px 칸 가운데 재배치 -> 무손실 webp
사용: python -I compose-word-sheet.py <input.png> <output.webp> [--cells N]
깨끗한 여백이 없으면(경계의 불투명 픽셀 비율 >1%) 실패한다 — 다시 생성한다.
"""
import sys
from collections import deque
from PIL import Image

GRID = 4
CELL = 200
BOX = 180
WHITE = 232


def near_white(p):
    return p[0] > WHITE and p[1] > WHITE and p[2] > WHITE


def to_alpha(im):
    im = im.convert('RGBA')
    w, h = im.size
    px = im.load()
    seen = bytearray(w * h)
    q = deque()
    seeds = []
    for x in range(w):
        seeds += [(x, 0), (x, h - 1)]
    for y in range(h):
        seeds += [(0, y), (w - 1, y)]
    for s in seeds:
        if near_white(px[s]) and not seen[s[1] * w + s[0]]:
            seen[s[1] * w + s[0]] = 1
            q.append(s)
    while q:
        x, y = q.popleft()
        px[x, y] = (255, 255, 255, 0)
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= nx < w and 0 <= ny < h and not seen[ny * w + nx] and near_white(px[nx, ny]):
                seen[ny * w + nx] = 1
                q.append((nx, ny))
    return im


def gutters(profile, size):
    """각 경계 k 의 예상 위치 +-12% 안에서 불투명 픽셀이 가장 적은 열(행) 구간의 가운데."""
    cuts = [0]
    for k in range(1, GRID):
        lo, hi = round(size * (k / GRID - 0.12)), round(size * (k / GRID + 0.12))
        best = min(profile[lo:hi])
        run = [i for i in range(lo, hi) if profile[i] == best]
        # 최솟값 구간 중 예상 위치에 가장 가까운 연속 구간의 가운데
        groups, cur = [], [run[0]]
        for i in run[1:]:
            if i == cur[-1] + 1:
                cur.append(i)
            else:
                groups.append(cur)
                cur = [i]
        groups.append(cur)
        g = max(groups, key=lambda g: (len(g), -abs((g[0] + g[-1]) / 2 - size * k / GRID)))
        cuts.append((g[0] + g[-1]) // 2)
    cuts.append(size)
    return cuts


def split(im):
    """행 여백을 먼저 찾고, 각 행 안에서 열 여백을 따로 찾는다(행마다 열 위치가 조금씩 다르다)."""
    w, h = im.size
    a = im.getchannel('A').point(lambda v: 1 if v > 16 else 0)
    data = a.load()
    rowp = [sum(data[x, y] for x in range(w)) for y in range(h)]
    ys = gutters(rowp, h)
    worst = max(rowp[y] / w for y in ys[1:-1])
    xs_by_row = []
    for r in range(GRID):
        y0, y1 = ys[r], ys[r + 1]
        colp = [sum(data[x, y] for y in range(y0, y1)) for x in range(w)]
        xs = gutters(colp, w)
        worst = max([worst] + [colp[x] / (y1 - y0) for x in xs[1:-1]])
        xs_by_row.append(xs)
    return xs_by_row, ys, worst


def main():
    src, out = sys.argv[1], sys.argv[2]
    cells = GRID * GRID
    if '--cells' in sys.argv:
        cells = int(sys.argv[sys.argv.index('--cells') + 1])
    im = to_alpha(Image.open(src))
    xs, ys, ratio = split(im)
    if ratio > 0.01:
        sys.exit(f'no clean gutter ({ratio:.3f}) — regenerate')
    sheet = Image.new('RGBA', (CELL * GRID, CELL * GRID), (0, 0, 0, 0))
    for i in range(cells):
        r, c = divmod(i, GRID)
        box = (xs[r][c], ys[r], xs[r][c + 1], ys[r + 1])
        tile = im.crop(box)
        bb = tile.getchannel('A').point(lambda v: 255 if v > 16 else 0).getbbox()
        if not bb:
            sys.exit(f'cell {i + 1} empty')
        tile = tile.crop(bb)
        scale = min(BOX / tile.width, BOX / tile.height)
        tile = tile.resize((max(1, round(tile.width * scale)), max(1, round(tile.height * scale))), Image.LANCZOS)
        sheet.alpha_composite(tile, (c * CELL + (CELL - tile.width) // 2, r * CELL + (CELL - tile.height) // 2))
    sheet.save(out, 'WEBP', lossless=True, method=6)
    print(out, f'boundary={ratio:.4f}')


if __name__ == '__main__':
    main()
