# scripts/play-world/contrast/felt.py
# 있는 조각을 오리고, 납작한 조각에 두께와 양털 결을 입히고, 구슬 줄 화살표를 놓는 연장. 그림 생성기를 쓰지 않는다. 같은 입력이면 늘 같은 그림이다.
import cv2, numpy as np
LIGHT = np.array([-0.5, -0.62, 0.6]); LIGHT /= np.linalg.norm(LIGHT)

def load(p):
    im = cv2.imread(p, -1)
    if im.shape[2] == 3: im = np.dstack([im, np.full(im.shape[:2], 255, np.uint8)])
    return im
def trim(im, t=12):
    ys, xs = np.where(im[..., 3] > t); return im[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
def fibre(h, w, seed=7, n=None):
    """짧은 털 가닥을 여러 방향으로 겹친 결. 평균 0"""
    r = np.random.RandomState(seed); g = np.zeros((h, w), np.float32); n = n or h * w // 70
    x, y, a, l, v = r.rand(n) * w, r.rand(n) * h, r.rand(n) * np.pi, 5 + r.rand(n) * 11, r.rand(n) * 2 - 1
    for i in range(n): cv2.line(g, (int(x[i]), int(y[i])), (int(x[i] + l[i] * np.cos(a[i])), int(y[i] + l[i] * np.sin(a[i]))), float(v[i]), 1, cv2.LINE_AA)
    return cv2.GaussianBlur(g, (0, 0), 0.7)
def felt(mask, color, r=26, seed=7, dome=1.0, amp=15, tex=None):
    """mask(0~1)를 두께 r 의 양털 덩이로. color = BGR 또는 같은 크기의 그림"""
    h, w = mask.shape; m = (mask > 0.5).astype(np.uint8); d = cv2.distanceTransform(m, cv2.DIST_L2, 5); k = np.clip(d / r, 0, 1); z = (np.sqrt(np.clip(1 - (1 - k) ** 2, 0, 1)) * r * dome).astype(np.float32)
    z = cv2.GaussianBlur(z, (0, 0), max(1.2, r * 0.09)); gx, gy = cv2.Sobel(z, cv2.CV_32F, 1, 0, scale=1 / 8), cv2.Sobel(z, cv2.CV_32F, 0, 1, scale=1 / 8); nz = 1 / np.sqrt(gx ** 2 + gy ** 2 + 1)
    lam = (-gx * LIGHT[0] - gy * LIGHT[1] + LIGHT[2]) * nz; f = fibre(h, w, seed); shade = 0.52 + 0.66 * np.clip(lam, 0, 1.2) / LIGHT[2] * 0.72
    base = np.full((h, w, 3), color, np.float32) if not hasattr(color, 'shape') or np.ndim(color) == 1 else color.astype(np.float32)
    out = base * shade[..., None] + f[..., None] * amp + np.clip(lam - 0.86, 0, 1)[..., None] * 60
    fuzz = cv2.GaussianBlur(mask.astype(np.float32), (0, 0), 1.1) + cv2.GaussianBlur(f, (0, 0), 0.6) * 0.16 * (cv2.dilate(m, np.ones((5, 5), np.uint8)) - cv2.erode(m, np.ones((5, 5), np.uint8)))
    return np.dstack([np.clip(out, 0, 255), np.clip(fuzz, 0, 1) * 255]).astype(np.uint8)
def refelt(im, r=30, seed=3, amp=12):
    """납작한 그림: 색 덩이마다 두께를 준다"""
    a = im[..., 3] > 127; q = cv2.bilateralFilter(im[..., :3], 9, 40, 9); lab = q[a].astype(np.float32); _, lb, c = cv2.kmeans(lab, 8, None, (3, 20, 1.0), 3, cv2.KMEANS_PP_CENTERS)
    L = np.full(a.shape, -1, np.int32); L[a] = lb[:, 0]; out = felt(a.astype(np.float32), q, r, seed, amp=amp)
    for i in range(8):
        n, cc, st, _ = cv2.connectedComponentsWithStats((L == i).astype(np.uint8))
        for j in range(1, n):
            if st[j, 4] < 900: continue
            m = cv2.GaussianBlur((cc == j).astype(np.float32), (0, 0), 2) > 0.5; rr = min(r, max(6, 0.3 * min(st[j, 2], st[j, 3]))); p = felt(m.astype(np.float32), c[i], rr, seed + i, amp=amp); al = p[..., 3:] / 255.0; out[..., :3] = (out[..., :3] * (1 - al) + p[..., :3] * al).astype(np.uint8)
    return out
def fit(im, w=None, h=None, rot=0, flip=False):
    im = trim(im); im = im[:, ::-1] if flip else im; k = (w / im.shape[1]) if w else h / im.shape[0]; p = im.astype(np.float32); p[..., :3] *= p[..., 3:] / 255
    p = cv2.resize(p, None, fx=k, fy=k, interpolation=cv2.INTER_AREA if k < 1 else cv2.INTER_CUBIC)
    if rot:
        H, W = p.shape[:2]; c, s = abs(np.cos(np.radians(rot))), abs(np.sin(np.radians(rot))); NW, NH = int(W * c + H * s) + 2, int(H * c + W * s) + 2; M = cv2.getRotationMatrix2D((W / 2, H / 2), rot, 1); M[0, 2] += NW / 2 - W / 2; M[1, 2] += NH / 2 - H / 2; p = cv2.warpAffine(p, M, (NW, NH), flags=cv2.INTER_CUBIC)
    return p  # 미리 곱한 색
class Stage:
    """1280² 투명 판. 자리는 640 단위로 적는다"""
    K = 2
    def __init__(s): s.c = np.zeros((1280, 1280, 4), np.float32)
    def put(s, p, cx, by, shadow=0.0, over=None):
        """cx = 가운데, by = 바닥(640 단위). shadow = 바닥 그늘. over = 이 가림판이 1 인 곳만 보인다"""
        H, W = p.shape[:2]; x, y = int(round(cx * s.K - W / 2)), int(round(by * s.K - H))
        if shadow: s.shade(cx, by, W / s.K * 0.42, shadow)
        lay = np.zeros_like(s.c); x0, y0, x1, y1 = max(0, x), max(0, y), min(1280, x + W), min(1280, y + H); lay[y0:y1, x0:x1] = p[y0 - y:y1 - y, x0 - x:x1 - x]
        if over is not None: lay *= over[..., None]
        s.lay(lay)
    def lay(s, l): l = np.clip(l, 0, 255); s.c = l + s.c * (1 - l[..., 3:] / 255)
    def full(s, im): p = im.astype(np.float32); p[..., :3] *= p[..., 3:] / 255; s.lay(p)
    def shade(s, cx, y, rx, a=0.3):
        m = np.zeros((1280, 1280), np.float32); cv2.ellipse(m, (int(cx * 2), int(y * 2 - 4)), (int(rx * 2), max(8, int(rx * 0.3))), 0, 0, 360, 1, -1, cv2.LINE_AA); m = cv2.GaussianBlur(m, (0, 0), 9) * a * 255; s.lay(np.dstack([m * 0.18, m * 0.14, m * 0.14, m]))
    def beads(s, pts, arrow=True, r=6.5, gap=17):
        """흰 양털 구슬 줄과 화살촉. pts = 640 단위 길"""
        p = np.array(pts, np.float32) * 2; seg = np.linalg.norm(np.diff(p, axis=0), axis=1); L = np.r_[0, np.cumsum(seg)]; end = L[-1] - (34 if arrow else 0); t = np.arange(0, end, gap * 2); X, Y = np.interp(t, L, p[:, 0]), np.interp(t, L, p[:, 1]); m = np.zeros((1280, 1280), np.float32)
        for x, y in zip(X, Y): cv2.circle(m, (int(x), int(y)), int(r * 2), 1, -1, cv2.LINE_AA)
        s.soft(m); s.full(felt(m, (238, 243, 246), r * 2, 5, amp=9))
        if arrow:
            d = p[-1] - np.array([np.interp(L[-1] - 40, L, p[:, 0]), np.interp(L[-1] - 40, L, p[:, 1])]); d /= np.linalg.norm(d); n = np.array([-d[1], d[0]]); tip = p[-1]; a = np.zeros((1280, 1280), np.float32); cv2.fillPoly(a, [np.int32([tip, tip - d * 52 + n * 32, tip - d * 40, tip - d * 52 - n * 32])], 1, cv2.LINE_AA); a = (cv2.GaussianBlur(a, (0, 0), 4) > 0.42).astype(np.float32); s.soft(a); s.full(felt(a, (238, 243, 246), 16, 9, amp=9))
    def soft(s, m): q = cv2.GaussianBlur(np.roll(np.roll(m, 5, 0), 3, 1), (0, 0), 5) * 0.34 * 255; s.lay(np.dstack([q * 0.2, q * 0.17, q * 0.15, q]))
    def save(s, path):
        q = cv2.resize(s.c, (640, 640), interpolation=cv2.INTER_AREA); a = q[..., 3:]; q[..., :3] = np.where(a > 0.5, q[..., :3] * 255 / np.maximum(a, 0.5), 0); cv2.imwrite(path, np.clip(q, 0, 255).round().astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 90])
