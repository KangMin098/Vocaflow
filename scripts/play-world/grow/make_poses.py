# scripts/play-world/grow/make_poses.py <구운 그림 폴더> <apps/web/public> <motion 폴더>
# 활동 · 홈 · 지도 · 마침 화면의 DOM 핍(PipFigure 자세 열넷)을 나머지 열한 주인공으로. bake-poses 가 자세마다 투명 바탕에 구운 PNG(<이름>-<자세>[-<마친 섬 수>].png · 1500×1600 · 키 900 · 발 = (750,1400))를
# 같은 3:4 틀에 앉혀 webp 로 적는다(쓰는 곳: motion/cast/hero-pose.ts). 앉힌 자리는 cast/hero-fit.json 에 적어, 지닌 것을 입힌 그림을 이 기기에서 구울 때(grow/lead-picture) 똑같은 자리에 놓는다.
# 자리는 지닌 것이 가장 큰 때(섬 4 · 6 을 마친 뒤)까지 틀 안에 들게 잡는다. 그림 생성기를 쓰지 않는다.
import json, os, sys
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
SRC, PUB, MOT = sys.argv[1:4]
WHO = 'tug fen zig bix rok kol jot ren lum vox wim'.split()
POSE = 'idle mouth-a mouth-e mouth-o point wave cheer nope think listen walk-a walk-b sleepy read blink'.split()
W, H, FX, FY, STAND, FULL = 480, 640, 750, 1400, .97, 900
OUT = f'{PUB}/kids/papercut/hero'; os.makedirs(OUT, exist_ok=True)

def boxes(w, p):
    out = [Image.open(f'{SRC}/{w}-{p}{n}.png').getbbox() for n in ('', '-4', '-6')]
    return out[0], (min(b[0] for b in out), min(b[1] for b in out), max(b[2] for b in out), max(b[3] for b in out))
def one(w):
    _, I = boxes(w, 'idle'); base = min(H * STAND / (FY - I[1]), W / (I[2] - I[0])); fit = {}; small = 1
    for p in POSE:
        b, (x0, y0, x1, y1) = boxes(w, 'idle' if p.startswith('mouth') or p == 'blink' else p); assert y0 > 0 and x0 > 0 and x1 < 1500 and y1 < 1600, (w, p)
        low = max(y1, FY + 6); z = min(base, W / (x1 - x0), H / (low - y0)); small = min(small, z / base)
        fx = max((FX - x0) * z, min(W - (x1 - FX) * z, W / 2)); fy = H - (low - FY) * z # 발이 놓이는 자리
        im = Image.open(f'{SRC}/{w}-{p}.png').convert('RGBA')
        big = im.resize((round(im.width * z), round(im.height * z)), Image.LANCZOS); page = Image.new('RGBA', (W, H)); page.paste(big, (round(fx - FX * z), round(fy - FY * z))); page.save(f'{OUT}/{w}-{p}.webp', quality=84, method=5, alpha_quality=90)
        fit[p] = [round(z * FULL, 1), round(fx, 1), round(fy, 1)]
    return w, round(small, 2), fit

table = {}
with ThreadPoolExecutor(2) as ex:
    for w, s, f in ex.map(one, WHO): print(w, '가장 줄인 자세', s); table[w] = f
json.dump(table, open(f'{MOT}/cast/hero-fit.json', 'w'), separators=(',', ':'))
print(sum(os.path.getsize(f'{OUT}/{f}') for f in os.listdir(OUT)) // 1024, 'KB', len(os.listdir(OUT)))
