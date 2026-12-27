# scripts/play-world/grow/make_poses.py <구운 그림 폴더> <apps/web/public>
# 활동 · 홈 · 지도 · 마침 화면의 DOM 핍(PipFigure 자세 열넷)을 나머지 열한 주인공으로. 관절 주인공을 자세마다 투명 바탕에 구운 PNG(<이름>-<자세>.png · 1500×1600 · 발 = (750,1400))를
# 같은 3:4 틀에 앉혀 webp 로 적는다(쓰는 곳: motion/cast/hero-pose.ts). 그림 생성기를 쓰지 않는다.
import os, sys
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
SRC, PUB = sys.argv[1:3]
WHO = 'tug fen zig bix rok kol jot ren lum vox wim'.split()
POSE = 'idle mouth-a mouth-e mouth-o point wave cheer nope think listen walk-a walk-b sleepy read'.split()
W, H, FX, FY, STAND = 480, 640, 750, 1400, .95
OUT = f'{PUB}/kids/papercut/hero'; os.makedirs(OUT, exist_ok=True)

def one(w):
    idle = Image.open(f'{SRC}/{w}-idle.png').getbbox(); base = min(H * STAND / (FY - idle[1]), W / (idle[2] - idle[0])); small = 1
    for p in POSE:
        im = Image.open(f'{SRC}/{w}-{p}.png').convert('RGBA'); x0, y0, x1, y1 = im.getbbox(); assert y1 < im.height and x0 > 0 and x1 < im.width and y0 > 0, (w, p)
        low = max(y1, FY + 6); z = min(base, W / (x1 - x0), H / (low - y0)); small = min(small, z / base)
        cut = im.crop((x0, y0, x1, y1)).resize((max(1, round((x1 - x0) * z)), max(1, round((y1 - y0) * z))), Image.LANCZOS)
        left = max(0, min(W - cut.width, round(W / 2 - (FX - x0) * z))); top = max(0, min(H - cut.height, round(H - (low - y0) * z)))
        page = Image.new('RGBA', (W, H)); page.paste(cut, (left, top)); page.save(f'{OUT}/{w}-{p}.webp', quality=84, method=5, alpha_quality=90)
    return w, round(small, 2)

with ThreadPoolExecutor(2) as ex:
    for w, s in ex.map(one, WHO): print(w, '가장 줄인 자세', s)
print(sum(os.path.getsize(f'{OUT}/{f}') for f in os.listdir(OUT)) // 1024, 'KB', len(os.listdir(OUT)))
