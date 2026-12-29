# scripts/csat/tools3d/pack.py
"""build.py 가 구운 낱장 → 화면용 스프라이트(webp). 실행: python3 pack.py OUT apps/web/public/csat/tools

면이 평평해 색 수가 적다 — 128색으로 줄여 무손실로 담으면 옆 칸(바로 앞 장면)을 되풀이로 눌러 손실 압축보다 훨씬 작다.
"""
import sys, os
import imagequant   # pip install imagequant
from PIL import Image
src, dst = sys.argv[1:3]; os.makedirs(dst, exist_ok=True)
def sheet(files, cols, w, h, path, colors=128):
    S = Image.new('RGBA', (cols * w, -(-len(files) // cols) * h))
    for i, f in enumerate(files): S.paste(Image.open(f).resize((w, h), Image.LANCZOS), (i % cols * w, i // cols * h))
    S = imagequant.quantize_pil_image(S, dithering_level=0, max_colors=colors).convert('RGBA')
    S.save(path, lossless=True, quality=100, method=6); print(path, S.size, os.path.getsize(path) // 1024, 'KB')
for r in ('R1', 'R2', 'R3', 'R4'):
    fr = [f'{src}/{r}-{i:02d}.png' for i in range(48)]
    sheet(fr, 6, 560, 350, f'{dst}/{r}-l.webp')
    sheet(fr, 6, 280, 175, f'{dst}/{r}-s.webp')
    sheet([f'{src}/{r}-s{b}.png' for b in range(8)], 4, 400, 250, f'{dst}/{r}-build.webp')
