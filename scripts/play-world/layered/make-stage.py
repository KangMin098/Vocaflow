# 뜻 장면 · 놀이의 무대(하늘 1500×900 + 땅 1500×520): 섬의 배경에서 상징물이 덜 드는 쪽을 끌어와 먼 곳을 흐리고 옅게 한다 — 배우는 낱말의 그림보다 뒤가 먼저 읽히지 않게.
#   python make-stage.py <D3 bg 폴더> <public/…/anime/bg>
import sys, cv2, numpy as np
src, out = sys.argv[1:3]
#      왼쪽 끝, 창 너비, 땅이 시작하는 줄, 뒤집기
V = {1: (0, 1240, 880, 0), 2: (0, 1180, 850, 0), 3: (0, 1300, 770, 0), 4: (640, 1300, 800, 0), 5: (0, 1300, 800, 0), 6: (60, 1300, 920, 0)}
for n, (x0, w, g, _) in V.items():
    b = cv2.imread(f'{src}/isl{n}-back.webp').astype(np.float32); m = cv2.imread(f'{src}/isl{n}-mid.webp', cv2.IMREAD_UNCHANGED).astype(np.float32); a = m[..., 3:] / 255; full = b * (1 - a) + m[..., :3] * a
    h = w * .6; y0 = int(np.clip(g - h * .655, 0, 1280 - h)); M = lambda i: cv2.resize(i[y0:int(y0 + h), x0:x0 + w], (1500, 900), interpolation=cv2.INTER_CUBIC); f, al = M(full), M(a)
    edge = (g - y0) / h * 900; yy = np.arange(900)[:, None, None]; far = np.clip((edge + 30 - yy) / 90, 0, 1); soft = cv2.GaussianBlur(f, (0, 0), 6.5); air = soft * .8 + np.array([255, 246, 236], np.float32) * .2; near = cv2.GaussianBlur(f, (0, 0), 1.0); pic = near * (1 - far) + air * far; pic = np.clip(pic, 0, 255).astype(np.uint8)
    cv2.imwrite(f'{out}/stage{n}-sky.webp', pic, [cv2.IMWRITE_WEBP_QUALITY, 84]); lo = pic[380:]; t = np.clip((np.arange(520) - (edge - 380) + 30) / 14, 0, 1); al2 = np.repeat((t * 255).astype(np.uint8)[:, None], 1500, 1); cv2.imwrite(f'{out}/stage{n}-field.webp', np.dstack([lo, al2]), [cv2.IMWRITE_WEBP_QUALITY, 86]); print(n, y0, round(edge))
# 방: 덩굴 베란다(<Codex 의 hero1-motion/bgstudy.jpg>). 마루가 590 줄에서 시작하게 위를 자르고 마루를 앞으로 늘인다. 난간 너머는 옅게
if len(sys.argv) > 3:
    r = cv2.resize(cv2.imread(sys.argv[3]).astype(np.float32), (1500, 938)); e = 724; top = r[e - 590:e]; low = cv2.resize(r[e:], (1500, 310), interpolation=cv2.INTER_CUBIC); r = np.vstack([top, low]); yy = np.arange(900)[:, None, None]; far = np.clip((596 - yy) / 30, 0, 1)
    r = cv2.GaussianBlur(r, (0, 0), 1) * (1 - far) + (cv2.GaussianBlur(r, (0, 0), 6) * .84 + 255 * .16 * np.array([1, .97, .94])) * far; cv2.imwrite(f'{out}/stage-room.webp', np.clip(r, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 84])
