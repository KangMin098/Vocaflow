# 놀이의 뒤(1536×1024)를 새 세계로 다시 짠다. 놓을 자리 · 간판 · 아래 받침의 자리는 옛 그림과 같다(놀이의 규칙과 누를 곳을 건드리지 않는다).
#   python make-play.py <D3 bg 폴더> <D3 ui 폴더> <옛 그림 폴더(public/kids/papercut)> <public/…/anime/play>
import os, sys, cv2, numpy as np
bg, ui, old, out = sys.argv[1:5]; os.makedirs(out, exist_ok=True); R = lambda p, f=-1: cv2.imread(p, f).astype(np.float32)
def scene(n, x0, y0, w, h, blur=5, air=.14):  # 뒤 + 가운데를 w×h 창에: x0 y0 는 원래 그림의 왼쪽 위, 창 너비는 w0
    b, m = R(f'{bg}/{n}-back.webp', 1), R(f'{bg}/{n}-mid.webp'); a = m[..., 3:] / 255; f = b * (1 - a) + m[..., :3] * a; return f
def window(f, x0, y0, w0, W, H, blur, air):
    h0 = int(w0 * H / W); c = cv2.resize(f[y0:y0 + h0, x0:x0 + w0], (W, H), interpolation=cv2.INTER_CUBIC); c = cv2.GaussianBlur(c, (0, 0), blur) if blur else c; return c * (1 - air) + np.array([255, 246, 236], np.float32) * air
def over(dst, src, x, y, k=1.):
    h, w = src.shape[:2]; a = src[..., 3:] / 255 * k; dst[y:y + h, x:x + w] = dst[y:y + h, x:x + w] * (1 - a) + src[..., :3] * a
def nine(name, W, H, edge, inset):
    s = R(f'{ui}/{name}.webp'); al = np.argwhere(s[..., 3] > 40); s = s[al[:, 0].min():al[:, 0].max() + 1, al[:, 1].min():al[:, 1].max() + 1]; h, w = s.shape[:2]; o = np.zeros((H, W, 4), np.float32); i = inset; X, Y = [(0, i, 0, edge), (i, w - i, edge, W - edge), (w - i, w, W - edge, W)], [(0, i, 0, edge), (i, h - i, edge, H - edge), (h - i, h, H - edge, H)]
    for a, b, c, d in Y:
        for e, f, g, j in X: o[c:d, g:j] = cv2.resize(s[a:b, e:f], (j - g, d - c), interpolation=cv2.INTER_AREA)
    return o
def soft(dst, x0, y0, x1, y1, k=.3, r=14):
    m = np.zeros(dst.shape[:2], np.float32); m[y0:y1, x0:x1] = k; m = cv2.GaussianBlur(m, (0, 0), r)[..., None]; dst[:] = dst * (1 - m) + np.array([40, 24, 40], np.float32) * m
def sign(dst, x, y, w, h, edge=34):
    for rx in (x + int(w * .16), x + int(w * .84)): cv2.line(dst, (rx, 0), (rx, y + 12), (52, 98, 150), 9, cv2.LINE_AA); cv2.line(dst, (rx - 2, 0), (rx - 2, y + 12), (120, 176, 220), 3, cv2.LINE_AA)
    soft(dst, x + 6, y + 14, x + w + 6, y + h + 14); over(dst, nine('ui-panel-parchment', w, h, edge, 110), x, y)
def desk(dst, y):  # 누를 것이 놓이는 아래 받침
    H, W = dst.shape[:2]; soft(dst, 0, y - 6, W, y + 4, .5, 10); over(dst, nine('ui-panel-night', W + 40, H - y + 40, 44, 120)[:H - y, 20:W + 20], 0, y); t = np.linspace(0, 1, H - y)[:, None, None]; k = np.zeros((H - y, W, 1), np.float32); k[30:] = 1; k = cv2.GaussianBlur(k, (0, 0), 8)[..., None]; dst[y:] = dst[y:] * (1 - .86 * k) + (np.array([128, 104, 24], np.float32) * (1 - t) + np.array([92, 58, 20], np.float32) * t) * .86 * k
save = lambda n, i: (cv2.imwrite(f'{out}/{n}.webp', np.clip(i, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 86]), print(n, os.path.getsize(f'{out}/{n}.webp') // 1024, 'KB'))
# 철길: 섬 4 의 마을을 지나는 길. 철길 한 줄은 옛 그림의 것을 그대로 쓴다
v = np.zeros((1024, 1536, 3), np.float32); f = scene('isl4', 0, 0, 0, 0); v[:640] = window(f, 330, 175, 1560, 1536, 640, 3.2, .1); o = R(f'{old}/rail/valley.webp', 1); g = np.clip((np.arange(520, 665) - 548) / 34, 0, 1)[:, None, None]
grass = window(R(f'{bg}/isl3-mid.webp')[..., :3], 0, 560, 700, 1536, 700, 1.5, 0); rail = o[520:665].copy(); v[520:665] = v[520:665] * (1 - g) + rail * g; desk(v, 640); sign(v, 560, 26, 412, 142); save('valley', v)
# 우체국: 나무 틀과 받침은 그대로, 내다보이는 곳만 섬 4 의 마을
p = R(f'{old}/post/postoffice.webp', 1); w = window(f, 420, 330, 1300, 1000, 420, 4, .16); hsv = cv2.cvtColor(p.astype(np.uint8), cv2.COLOR_BGR2HSV); m = np.zeros((1024, 1536), np.uint8); cv2.ellipse(m, (768, 505), (432, 290), 0, 180, 360, 255, -1); m[505:556, 336:1200] = 255
leaf = (hsv[..., 0] > 28) & (hsv[..., 0] < 58) & (hsv[..., 1] > 120) & (np.arange(1024)[:, None] < 400); leaf = cv2.morphologyEx(leaf.astype(np.uint8), cv2.MORPH_OPEN, np.ones((5, 5), np.uint8)); m[leaf > 0] = 0; k = cv2.GaussianBlur(cv2.erode(m, np.ones((5, 5), np.uint8)), (0, 0), 2.2).astype(np.float32)[..., None] / 255; full = p.copy(); full[150:570, 268:1268] = w; p = p * (1 - k) + full * k; sign(p, 236, 18, 1064, 216, 44); save('post', p)
# 그림자 극장: 섬 6 의 이야기 성 앞마당. 휘장과 등은 옛 그림에서 오린다
t = np.zeros((1024, 1536, 3), np.float32); f6 = scene('isl6', 0, 0, 0, 0); t[:720] = window(f6, 120, 150, 1560, 1536, 720, 6, .04) * np.array([.86, .72, .7], np.float32); q = R(f'{old}/castle-room/tower.webp', 1); hq = cv2.cvtColor(q.astype(np.uint8), cv2.COLOR_BGR2HSV); red = (((hq[..., 0] < 7) | (hq[..., 0] > 165)) & (hq[..., 1] > 130)).astype(np.uint8); xx = np.arange(1536)[None]; red[:, 180:1356] = 0; red[640:] = 0; red = cv2.morphologyEx(red, cv2.MORPH_CLOSE, np.ones((31, 31), np.uint8)); red = cv2.morphologyEx(red, cv2.MORPH_OPEN, np.ones((9, 9), np.uint8)); n, lab, st, _ = cv2.connectedComponentsWithStats(red); red[np.isin(lab, [i for i in range(1, n) if st[i, 4] < 4000])] = 0
for cx in (90, 1446): cv2.ellipse(red, (cx - 45 if cx < 700 else cx + 45, 215), (46, 92), 0, 0, 360, 1, -1)
k = cv2.GaussianBlur(red.astype(np.float32), (0, 0), 1.6)[..., None]; t = t * (1 - k) + q * k; desk(t, 712); sign(t, 300, 26, 936, 150, 40); save('theatre', t)
