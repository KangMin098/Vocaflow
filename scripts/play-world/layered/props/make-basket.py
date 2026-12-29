# 선실 바구니의 앞면: 엮은 결을 둥근 가닥으로 다시 그린다(900×130, 투명 배경). 쓰는 법: python3 make-basket.py <나가는 파일>
import sys, numpy as np
from PIL import Image, ImageDraw, ImageFilter
K = 3; W, H = 900 * K, 130 * K; A, B = np.array([255, 205, 118.]), np.array([150, 84, 40.])
im = Image.new('RGBA', (W, H)); body = Image.new('L', (W, H)); ImageDraw.Draw(body).rounded_rectangle([10 * K, 14 * K, W - 10 * K, H + 30 * K], 26 * K, fill=255)
y, x = np.mgrid[0:H, 0:W] / K; row = np.floor(y / 15); u = (x + (row % 2) * 17) % 34 / 34; v = (y % 15) / 15
lit = np.clip(np.sin(np.pi * v) ** 0.6 * (0.45 + 0.55 * np.sin(np.pi * u) ** 0.7), 0, 1) * (1 - 0.35 * y / 130) * (0.86 + 0.14 * np.sin(np.pi * x / 900)); c = B + (A - B) * lit[..., None]
c[lit < 0.2] = [104, 52, 30]; im = Image.fromarray(np.dstack([c, np.asarray(body)]).astype(np.uint8), 'RGBA')
rim = np.clip(np.sin(np.pi * np.clip(y / 24, 0, 1)) ** 0.7, 0, 1) * (0.62 + 0.38 * np.abs(np.sin(np.pi * (x / 30 + y / 26)))); r = np.array([128, 66, 34.]) + (np.array([255, 224, 142.]) - np.array([128, 66, 34.])) * rim[..., None]
m = Image.new('L', (W, H)); ImageDraw.Draw(m).rounded_rectangle([0, 0, W - 1, 24 * K], 12 * K, fill=255); im.paste(Image.fromarray(r.astype(np.uint8), 'RGB'), (0, 0), m)
a = im.getchannel('A'); edge = Image.new('RGBA', (W, H), (74, 38, 26, 255)); inner = a.filter(ImageFilter.MinFilter(9)); out = edge.copy(); out.putalpha(a); out.paste(im, (0, 0), inner)
top = Image.new('RGBA', (900, 130)); top.paste(out.resize((900, 130), Image.LANCZOS), (0, 32)); top.save(sys.argv[1], quality=90)
