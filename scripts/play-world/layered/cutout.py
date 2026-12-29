# 흰 종이에 그린 시트에서 한 사람 오려내기: 바깥과 이어진 밝은 바탕 · 바닥 그늘을 걷고, 잉크 선의 흰 테를 뺀다
#   from cutout import cut;  cut('시트.jpg', (x0, y0, x1, y1), 2, holes=[(x, y)…]) → RGBA. holes = 다리 사이처럼 갇힌 바탕의 점(시트의 화소)
import cv2, numpy as np
from PIL import Image
def cut(src, box, scale=2, holes=(), lo=200, main=True):
    im = Image.open(src).convert('RGB').crop(box); W, H = im.size; im = im.resize((W * scale, H * scale), Image.LANCZOS); a = np.asarray(im).astype(np.int16)
    mx, mn = a.max(2), a.min(2); paper = (mn > lo) & (mx - mn < 26); shade = (mn > 118) & (mx - mn < 62) & (a[..., 0] >= a[..., 1]) & (a[..., 2] >= a[..., 1] - 2)
    low = np.zeros_like(paper); low[int(H * scale * .86):] = True; bg = (paper | (shade & low)).astype(np.uint8)
    n, lab = cv2.connectedComponents(bg, connectivity=4); edge = set(np.unique(np.r_[lab[0], lab[-1], lab[:, 0], lab[:, -1]])); edge |= {lab[int((y - box[1]) * scale), int((x - box[0]) * scale)] for x, y in holes}; edge.discard(0)
    out = np.isin(lab, list(edge)); keep = (~out).astype(np.uint8)
    if main:
        n, lab, st, _ = cv2.connectedComponentsWithStats(keep, connectivity=4); keep = (lab == 1 + st[1:, 4].argmax()).astype(np.uint8)
    # 가장자리: 잉크는 어둡고 종이는 밝다. 테두리 두 겹의 밝기로 투명도를 셈하고 색은 안쪽 잉크에서 가져온다
    rim = keep & (1 - cv2.erode(keep, np.ones((3, 3), np.uint8), iterations=scale)); L = a.mean(2); al = keep.astype(np.float32); al[rim > 0] = np.clip((252 - L[rim > 0]) / 110, 0, 1)
    core = (cv2.erode(keep, np.ones((3, 3), np.uint8), iterations=scale) > 0) | ((rim > 0) & (L < 135)); rgb = a.astype(np.uint8)
    d, idx = cv2.distanceTransformWithLabels((~core).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); at = np.zeros((idx.max() + 1, 2), int); ys, xs = np.where(core); at[idx[ys, xs]] = np.c_[ys, xs]; near = at[idx]; fill = rgb[near[..., 0], near[..., 1]]
    rgb = np.where((~core)[..., None], fill, rgb); return Image.fromarray(np.dstack([rgb, (al * 255).astype(np.uint8)]), 'RGBA')
