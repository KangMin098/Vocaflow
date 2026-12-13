# scripts/kids/split-icon-sheet.py
"""ChatGPT 4x4 그림 시트 -> 칸마다 개별 투명 webp(아이콘·섬 친구 등).

배경 제거·여백 찾기는 scripts/kids/letter-island/compose-word-sheet.py 와 같은 규칙을 쓴다
(가장자리 흰색 flood-fill -> 행 여백 -> 행마다 열 여백). 칸의 불투명 bbox 를 잘라
SIZE x SIZE 정사각 캔버스 가운데에 (SIZE - 2*PAD) 상자로 맞춰 무손실 webp 로 저장한다.
사용: python -I split-icon-sheet.py <input.png> <outdir> <name1,name2,...> [--size 256] [--pad 8] [--cols C --rows R]
이름 수 = 채울 칸 수(왼쪽 위부터). 4x4 는 여백을 찾아 나누고, 깨끗한 여백이 없으면(경계 불투명 비율 >1%) 실패한다.
--cols/--rows 를 주면 고르게 나눈 칸을 쓰되, 칸 가장자리에 그림이 닿으면(이웃 칸 침범) 실패한다.
"""
import importlib.util
import os
import sys
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('compose', os.path.join(HERE, 'letter-island', 'compose-word-sheet.py'))
compose = importlib.util.module_from_spec(spec)
spec.loader.exec_module(compose)


def opt(name, default):
    return int(sys.argv[sys.argv.index(name) + 1]) if name in sys.argv else default


def main():
    src, outdir, names = sys.argv[1], sys.argv[2], sys.argv[3].split(',')
    size, pad = opt('--size', 256), opt('--pad', 8)
    if not 1 <= len(names) <= compose.GRID * compose.GRID:
        sys.exit('1..16 names')
    im = compose.to_alpha(Image.open(src))
    cols, rows = opt('--cols', 0), opt('--rows', 0)
    if cols and rows:
        if len(names) > cols * rows:
            sys.exit(f'max {cols * rows} names')
        ys = [round(im.height * r / rows) for r in range(rows + 1)]
        xs = [[round(im.width * c / cols) for c in range(cols + 1)] for _ in range(rows)]
        alpha = im.getchannel('A')
        edge = 0
        for r in range(rows):
            for c in range(cols):
                x0, x1, y0, y1 = xs[r][c], xs[r][c + 1] - 1, ys[r], ys[r + 1] - 1
                edge += sum(1 for x in range(x0, x1 + 1) for y in (y0, y1) if alpha.getpixel((x, y)) > 16)
                edge += sum(1 for y in range(y0, y1 + 1) for x in (x0, x1) if alpha.getpixel((x, y)) > 16)
        ratio = edge / (2 * (im.width * rows + im.height * cols))
    else:
        xs, ys, ratio = compose.split(im)
    if ratio > 0.01:
        sys.exit(f'no clean gutter ({ratio:.3f}) — regenerate')
    os.makedirs(outdir, exist_ok=True)
    box = size - 2 * pad
    for i, name in enumerate(names):
        r, c = divmod(i, cols or compose.GRID)
        tile = im.crop((xs[r][c], ys[r], xs[r][c + 1], ys[r + 1]))
        bb = tile.getchannel('A').point(lambda v: 255 if v > 16 else 0).getbbox()
        if not bb:
            sys.exit(f'cell {i + 1} ({name}) empty')
        tile = tile.crop(bb)
        scale = min(box / tile.width, box / tile.height)
        tile = tile.resize((max(1, round(tile.width * scale)), max(1, round(tile.height * scale))), Image.LANCZOS)
        out = Image.new('RGBA', (size, size), (0, 0, 0, 0))
        out.alpha_composite(tile, ((size - tile.width) // 2, (size - tile.height) // 2))
        path = os.path.join(outdir, f'{name}.webp')
        out.save(path, 'WEBP', lossless=True, method=6)
        print(path)
    print(f'boundary={ratio:.4f}')


if __name__ == '__main__':
    main()
