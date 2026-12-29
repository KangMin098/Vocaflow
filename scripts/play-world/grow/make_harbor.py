# make_harbor.py <public/kids> — 열린 바다의 항구(단계 3): 배의 몸 · 돛 · 돛대, 나루, 책장. 주제 하나가 배 하나, 단계 하나가 책장 한 칸이다.
# 글자와 수를 굽지 않는다. 단계는 칸 왼쪽의 물결 수(1~4)로만 보인다(앱의 들머리 책장과 같은 약속). 배의 몸은 옅은 회색이라 장면이 주제마다 물들인다.
import sys, numpy as np
from PIL import Image
import stage_art as S
from stage_art import Part, smooth
P = f'{sys.argv[1]}/papercut/world'; S.LEVEL = 3
def save(n, p, q=90): Image.fromarray(p.out()).save(f'{P}/{n}.webp', quality=q, method=6); print(n, p.w, p.h)
def box(x0, y0, x1, y1, r=8): t = np.linspace(0, np.pi / 2, 5); return np.vstack([np.c_[cx + r * np.cos(t + a), cy + r * np.sin(t + a)] for cx, cy, a in ((x1 - r, y1 - r, 0), (x0 + r, y1 - r, np.pi / 2), (x0 + r, y0 + r, np.pi), (x1 - r, y0 + r, 1.5 * np.pi))])
CREAM, WOOD, WOOD2, GOLD = (252, 240, 216), (172, 112, 72), (128, 80, 62), (240, 196, 96)
# 배의 몸 360×150 (물에 잠기는 선은 y 120)
p = Part(0, 0, 360, 150); p.lay(p.poly(smooth([(14, 26), (90, 40), (180, 44), (270, 40), (346, 22), (322, 84), (276, 128), (180, 140), (84, 128), (38, 84)], 10)), (232, 230, 228), 16, .4, round_=.06); p.lay(p.line(smooth([(20, 32), (90, 47), (180, 51), (270, 47), (340, 28)], 10, False), 15), CREAM, 8, .5); p.stitch(smooth([(40, 84), (100, 104), (180, 110), (260, 104), (318, 84)], 12, False), CREAM, 5, 16, 12); save('harbor-hull', p)
# 돛대와 돛 300×330: 가운데 둥근 자리에 주제의 그림이 온다
p = Part(0, 0, 300, 330); p.lay(p.tube((150, 16), (150, 322), 15, 18), WOOD, 8, .4); p.lay(p.poly(smooth([(34, 52), (150, 30), (266, 52), (282, 160), (264, 268), (150, 288), (36, 268), (18, 160)], 12)), CREAM, 16, .5, round_=.05); q = smooth([(50, 68), (150, 48), (250, 68), (264, 160), (248, 252), (150, 270), (52, 252), (36, 160)], 14); p.stitch(np.vstack([q, q[:1]]), (232, 200, 150), 4, 14, 12); p.lay(p.poly(smooth([(150, 4), (206, 14), (188, 26), (204, 40), (150, 34)], 6)), (222, 98, 84), 7, .4); save('harbor-sail', p)
# 나루 1500×260: 윗면 y 60~150
p = Part(0, 0, 1500, 260)
for x in range(70, 1500, 226): p.lay(p.tube((x, 120), (x, 250), 40, 36), WOOD2, 13, .4); p.lay(p.poly([(x + 24 * np.cos(t), 40 + 14 * np.sin(t)) for t in np.linspace(0, 6.28, 20)[:-1]]), GOLD, 7, .4); p.lay(p.tube((x, 44), (x, 80), 34, 36), WOOD2, 11, .4)
p.lay(p.poly(box(-20, 66, 1520, 158, 6)), WOOD, 14, .5)
for x in range(0, 1500, 96): p.lay(p.line([(x + (x - 750) * -.05, 70), (x, 138)], 5), (140, 88, 60), 3, 0)
p.lay(p.poly(box(-20, 138, 1520, 172, 5)), (190, 128, 84), 10, .5); p.stitch([(0, 154), (1500, 154)], CREAM, 4, 18, 16); save('harbor-pier', p)
# 책장 1180×680: 칸 넷. 칸의 안쪽 x 150~1150, 바닥 y 158 · 318 · 478 · 638
p = Part(0, 0, 1180, 680); p.lay(p.poly(box(8, 8, 1172, 672, 30)), WOOD2, 18, .3); p.lay(p.poly(box(34, 32, 1146, 650, 16)), (92, 62, 72), 10, 0)
for i in range(4):
    y = 158 + i * 160; p.lay(p.poly(box(38, y - 122, 1142, y, 8)), (118, 82, 88), 9, 0); p.lay(p.poly(box(26, y - 4, 1154, y + 22, 7)), WOOD, 11, .7); p.stitch([(150, y + 9), (1136, y + 9)], (226, 176, 120), 3.4, 14, 14)
    p.lay(p.poly(box(44, y - 112, 136, y - 12, 16)), ((126, 202, 208), (92, 176, 200), (72, 146, 188), (74, 110, 172))[i], 13, .5)
    for j in range(i + 1): yy = y - 62 + (j - i / 2) * 22; p.lay(p.line(smooth([(58, yy), (74, yy - 9), (90, yy), (106, yy + 9), (122, yy)], 8, False), 9), CREAM, 4, .3)
save('harbor-shelf', p)
