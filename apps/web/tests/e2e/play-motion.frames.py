# apps/web/tests/e2e/play-motion.frames.py
# play-motion.frames.ts 가 받은 합성기 프레임을 센다 — 바다→섬(빈 프레임·넓은 바다로 되돌아감) · 핍 말하기(핍 사라짐·밝기 뜀).
# 실행: python play-motion.frames.py rows.json frames.md
import json
import os
import sys

from PIL import Image, ImageStat

rows = json.load(open(sys.argv[1], encoding='utf-8'))
out = sys.argv[2]


def frames(d):
    names = sorted(n for n in os.listdir(d) if n.endswith('.jpg'))
    times = json.load(open(os.path.join(d, 'times.json')))
    # 화면 캡처 프레임은 도착 순서가 뒤섞일 수 있다(재 보니 655ms 프레임이 910ms 뒤에 왔다) — 프레임 시각 순으로 줄 세운다
    order = sorted(range(len(names)), key=lambda i: times[i])
    return [os.path.join(d, names[i]) for i in order], [times[i] for i in order]


def small(p):
    return Image.open(p).convert('RGB').resize((160, 112))


def diff(a, b):
    pa, pb = a.getdata(), b.getdata()
    return sum(abs(x[0] - y[0]) + abs(x[1] - y[1]) + abs(x[2] - y[2]) for x, y in zip(pa, pb)) / (3 * len(pa))


def dive(row):
    paths, times = frames(row['dir'])
    ims = [small(p) for p in paths]
    blank, flash = [], []
    for i, im in enumerate(ims):
        st = ImageStat.Stat(im.convert('L'))
        if st.stddev[0] < 12:
            blank.append(i)
    d = [0.0] + [diff(ims[i], ims[i - 1]) for i in range(1, len(ims))]
    for i in range(1, len(ims) - 1):
        if d[i] > 25 and diff(ims[i + 1], ims[i - 1]) < d[i] * 0.4:
            flash.append(i)
    # 넓은 바다로 되돌아감: 움직임이 시작된 뒤 첫 프레임(누르기 전 넓은 바다)과 다시 닮아지는 프레임
    base = ims[0]
    moved = next((i for i in range(1, len(ims)) if diff(ims[i], base) > 20), None)
    back = []
    if moved is not None:
        far = max(diff(ims[i], base) for i in range(moved, len(ims)))
        for i in range(moved + 2, len(ims)):
            if diff(ims[i], base) < min(8, far * 0.25):
                back.append(i)
    gaps = [round((times[i] - times[i - 1]) * 1000, 1) for i in range(1, len(times))]
    return {'frames': len(ims), 'blank': blank, 'flash': flash, 'back_to_wide': back, 'max_gap_ms': max(gaps) if gaps else None}


def pink(px):
    r, g, b = px
    return r > 190 and 80 < g < 180 and b > 120 and r - g > 45


def pip(row):
    paths, times = frames(row['dir'])
    x, y, w, h = row['box']
    vals, lum = [], []
    for p in paths:
        im = Image.open(p).convert('RGB')
        sx, sy = im.width / 1194, im.height / 834
        crop = im.crop((int(x * sx), int(y * sy), int((x + w) * sx), int((y + h) * sy))).resize((60, 80))
        data = list(crop.getdata())
        vals.append(sum(1 for q in data if pink(q)) / len(data))
        lum.append(ImageStat.Stat(crop.convert('L')).mean[0])
    med = sorted(vals)[len(vals) // 2] if vals else 0
    gone = [i for i, v in enumerate(vals) if med > 0 and v < med * 0.4]
    jumps = [i for i in range(1, len(lum)) if abs(lum[i] - lum[i - 1]) > 12]
    span = (times[-1] - times[0]) if len(times) > 1 else 0
    return {'frames': len(vals), 'seconds': round(span, 2), 'pink_median': round(med, 3), 'pip_gone': gone, 'brightness_jumps': jumps}


def cream(px):
    r, g, b = px
    return r > 238 and g > 222 and b > 190 and abs(r - g) < 30


def camera(row):
    # 장면 층(Pixi)만 당겨지고 DOM 층이 제자리면 섬 그림이 밀려나 크림 빈 바탕이 넓게 드러난다(r4 모션 채점: 화면 약 40%).
    # 프레임마다 크림 비율 — 첫 프레임(카메라 쉼)보다 0.08 넘게 늘어난 프레임 = 빈 바탕 드러남
    paths, times = frames(row['dir'])
    vals = []
    for p in paths:
        data = list(small(p).getdata())
        vals.append(sum(1 for q in data if cream(q)) / len(data))
    base = vals[0] if vals else 0
    bare = [i for i, v in enumerate(vals) if v > base + 0.08]
    return {'frames': len(vals), 'base': round(base, 3), 'max': round(max(vals), 3) if vals else None, 'bare': bare}


lines = ['# 합성기 프레임 — 녹화 전용인가, 실제 크롬 창에서도인가', '',
         '- 프레임: CDP Page.startScreencast(동영상 인코딩 없음) · 1194×834 · 고정 화면(DB·로그인 없음)',
         '- headless = 녹화·측정에 쓰던 화면 없는 크롬 · headed = 화면에 뜬 실제 크롬 창', '',
         '| 방식 | 구간 | 프레임 | 빈(한 색) 프레임 | 튀었다 돌아온 프레임 | 넓은 바다로 되돌아감 | 핍 사라짐 | 핍 밝기 뜀 | 비고 |',
         '| --- | --- | --- | --- | --- | --- | --- | --- | --- |']
for row in rows:
    if row['seg'] == 'dive':
        r = dive(row)
        lines.append(f"| {row['mode']} | 바다→섬 | {r['frames']} | {len(r['blank'])} {r['blank'][:6]} | {len(r['flash'])} {r['flash'][:6]} | {len(r['back_to_wide'])} {r['back_to_wide'][:6]} | — | — | 가장 긴 프레임 사이 {r['max_gap_ms']} ms |")
    elif row['seg'] == 'island-camera':
        r = camera(row)
        lines.append(f"| {row['mode']} | 섬 카메라(꽃 피기 7초) | {r['frames']} | 크림 드러남 {len(r['bare'])} {r['bare'][:6]} | — | — | — | — | 크림 비율 처음 {r['base']} · 최대 {r['max']} · {row.get('note', '')} |")
    elif row['seg'] == 'pip-react':
        r = pip(row)
        lines.append(f"| {row['mode']} | 고르기 틀림→맞음 핍 | {r['frames']} ({r['seconds']}s) | — | — | — | {len(r['pip_gone'])} {r['pip_gone'][:6]} | {len(r['brightness_jumps'])} {r['brightness_jumps'][:6]} | 자세 {row.get('note', '')} · 분홍 비율 중앙값 {r['pink_median']} |")
    else:
        r = pip(row)
        lines.append(f"| {row['mode']} | 고르기 핍 말하기 | {r['frames']} ({r['seconds']}s) | — | — | — | {len(r['pip_gone'])} {r['pip_gone'][:6]} | {len(r['brightness_jumps'])} {r['brightness_jumps'][:6]} | 분홍 비율 중앙값 {r['pink_median']} |")
lines.append('')
open(out, 'w', encoding='utf-8').write('\n'.join(lines))
sys.stdout.reconfigure(encoding='utf-8')
print('\n'.join(lines))
