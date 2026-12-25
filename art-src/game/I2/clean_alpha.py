# art-src/game/I2/clean_alpha.py
"""투명 소품 가장자리 정리(그림은 그대로) — ChatGPT 투명 PNG 의 반투명 가장자리·투명 자리에 남은 자홍·청록 매트 색을 지운다.

  · 거의 불투명(alpha ≥ 240)은 255 로, 거의 투명(≤ 8)은 0 으로 맞춘다(ChatGPT 는 몸통을 253 으로 내보내 살짝 비친다)
  · 반투명 가장자리의 RGB 를 가까운 불투명 색으로 채우고 완전 투명 자리는 검정으로 둔다(알파를 무시하고 보면 드러나던 색 테를 없앤다) — 보이는 모양·알파 경계는 바꾸지 않는다
결과는 _wip/<id>.r<새 k>.png — 다시 판정(judge.mjs <id> <새 k>)을 받아야 쓴다.
사용(art-src/game 에서): python -I I2/clean_alpha.py <id> <원본 k> <새 k>   (PIL 만 쓴다)
"""
import os
import sys
from PIL import Image, ImageChops, ImageFilter, ImageMath

HERE = os.path.dirname(os.path.abspath(__file__))
pid, k0, k1 = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
im = Image.open(os.path.join(HERE, '_wip', f'{pid}.r{k0}.png')).convert('RGBA')
r0, g0, b0, a0 = im.split()
a = a0.point(lambda v: 255 if v >= 240 else (0 if v <= 8 else v))
solid = a.point(lambda v: 255 if v == 255 else 0)
chans = [ImageChops.multiply(c, solid) for c in (r0, g0, b0)]  # 불투명 자리 색만
out = [c.copy() for c in chans]
have = solid.copy()
# 가까운 불투명 색부터: 넓이를 키우며 (색×불투명 흐림)/(불투명 흐림) 으로 아직 빈 자리를 채운다
for rad in (1, 2, 3, 4, 6):  # 반투명 가장자리 폭(몇 px)만 — 멀리 번지면 알파 무시 보기에서 색 안개가 생긴다
    den = solid.filter(ImageFilter.BoxBlur(rad))
    need = ImageChops.multiply(ImageChops.invert(have), den.point(lambda v: 255 if v > 3 else 0))
    if not need.getbbox():
        continue
    for i, c in enumerate(chans):
        num = c.filter(ImageFilter.BoxBlur(rad))
        val = ImageMath.lambda_eval(lambda e: e['convert'](e['min'](e['float'](e['n']) * 255 / e['max'](e['float'](e['d']), 1), 255), 'L'), n=num, d=den)
        out[i] = Image.composite(val, out[i], need)
    have = ImageChops.lighter(have, need)
edge = a.point(lambda v: 255 if v > 0 else 0)  # 완전 투명 자리는 원본처럼 검정
res = Image.merge('RGBA', (*[Image.composite(Image.composite(c, o, solid), Image.new('L', a.size, 0), edge) for c, o in zip((r0, g0, b0), out)], a))
res.save(os.path.join(HERE, '_wip', f'{pid}.r{k1}.png'))
print(f'정리 → _wip/{pid}.r{k1}.png')
