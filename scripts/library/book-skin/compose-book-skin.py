# scripts/library/book-skin/compose-book-skin.py
"""Turn ChatGPT-generated book-skin sources into the web assets used by IllustratedBookSpread.

usage: python scripts/library/book-skin/compose-book-skin.py <kind> <source.png>
  leather     -> apps/web/public/library/book-skin/leather.webp   (512px seamless tile)
  leaf-shade  -> apps/web/public/library/book-skin/leaf-shade.webp (white = no shade, multiply overlay)
  desk-mat    -> apps/web/public/library/book-skin/desk-mat.webp  (512px seamless tile under the CSS grid)
Re-running overwrites the output; prompts and hashes live in prompts.json beside this file.
"""
import hashlib
import sys
from pathlib import Path

from PIL import Image, ImageChops, ImageEnhance, ImageFilter, ImageOps

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / 'apps/web/public/library/book-skin'


def seamless(img: Image.Image, blend: int) -> Image.Image:
    """Offset by half and feather the seams so the tile repeats without visible edges."""
    w, h = img.size
    shifted = ImageChops.offset(img, w // 2, h // 2)
    mask = Image.new('L', (w, h), 0)
    px = mask.load()
    for y in range(h):
        for x in range(w):
            dx = min(abs(x - w // 2), blend) / blend
            dy = min(abs(y - h // 2), blend) / blend
            px[x, y] = int(255 * (1 - min(1, (1 - dx) + (1 - dy))))
    # Where the shifted copy has its seam (the centre cross), show the original instead.
    return Image.composite(shifted, img, mask)


def main() -> None:
    kind, src = sys.argv[1], Path(sys.argv[2])
    img = Image.open(src).convert('RGB')
    OUT.mkdir(parents=True, exist_ok=True)
    if kind == 'leather':
        side = min(img.size)
        img = ImageOps.fit(img, (side, side)).resize((512, 512), Image.LANCZOS)
        img = seamless(img, 96)
        out, quality = OUT / 'leather.webp', 82
    elif kind == 'leaf-shade':
        img = ImageOps.fit(img, (1536, 1024)).convert('L').filter(ImageFilter.GaussianBlur(2))
        img = ImageOps.autocontrast(img, cutoff=1)
        out, quality = OUT / 'leaf-shade.webp', 70
    elif kind == 'desk-mat':
        side = min(img.size)
        img = ImageOps.fit(img, (side, side)).resize((512, 512), Image.LANCZOS)
        img = seamless(img, 96)
        # The generated mat is a saturated craft green; calm it toward a desk-lamp mat tone.
        img = ImageEnhance.Brightness(ImageEnhance.Color(img).enhance(.7)).enhance(.86)
        out, quality = OUT / 'desk-mat.webp', 80
    else:
        raise SystemExit(f'unknown kind: {kind}')
    img.save(out, 'WEBP', quality=quality, method=6)
    digest = lambda p: hashlib.sha256(p.read_bytes()).hexdigest()
    print(f'{kind}: {out.relative_to(ROOT)} {out.stat().st_size} bytes source={digest(src)} output={digest(out)}')


if __name__ == '__main__':
    main()
