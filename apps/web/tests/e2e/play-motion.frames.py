# apps/web/tests/e2e/play-motion.frames.py
# play-motion.frames.ts 가 받은 합성기 프레임을 센다 — 바다→섬(빈 프레임·넓은 바다로 되돌아감) · 핍 말하기(핍 사라짐·밝기 뜀) · 활동 시작 전환 · 차가운 길 바다→섬(r6).
# 실행: python play-motion.frames.py rows.json frames.md
import json
import os
import sys

from PIL import Image, ImageDraw, ImageStat

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from play_motion_edges import lum_rows, new_edges, vertical_edges  # noqa: E402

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


def plates(paths):
    """곧은 가장자리 판(r7) — 구간 첫·끝 프레임(느슨한 기준)에 없는 길고 곧은 세로 경계가 선 프레임"""
    def rows_of(p):
        im = Image.open(p).convert('RGB').resize((120, 84))
        return lum_rows(list(im.getdata()), 120, 84)
    first, last = rows_of(paths[0]), rows_of(paths[-1])
    refs = [vertical_edges(first, 120, 84, min_run=0.25, pair_run=0), vertical_edges(last, 120, 84, min_run=0.25, pair_run=0)]
    return [i for i, p in enumerate(paths) if new_edges(vertical_edges(rows_of(p), 120, 84), refs)]


def gaps_over(times, ms=100):
    """100ms 넘는 프레임 사이(합성기가 그 사이 새 프레임을 내지 않음 = 멈춤) — 판정에서 감추지 않고 드러낸다"""
    return [round((times[i] - times[i - 1]) * 1000) for i in range(1, len(times)) if (times[i] - times[i - 1]) * 1000 > ms]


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
    return {'frames': len(ims), 'blank': blank, 'flash': flash, 'back_to_wide': back, 'max_gap_ms': max(gaps) if gaps else None, 'plate': plates(paths), 'gaps': gaps_over(times)}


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


def wide_cream(px):
    # r5 그림 채점의 크림 정의(#FDF0DE ±60) — 화면 대부분이 이 색이면 빈 바탕
    r, g, b = px
    return abs(r - 253) <= 60 and abs(g - 240) <= 60 and abs(b - 222) <= 60


def strip_paper(px):
    # 하트 띠 종이(밝은 회백 · 색 기 거의 없음)
    r, g, b = px
    return r > 215 and g > 210 and b > 205 and max(r, g, b) - min(r, g, b) < 28


def sheet(paths, times, out, step=0.08, scale=0.2):
    picked, want = [], times[0]
    for p, t in zip(paths, times):
        if t >= want - 1e-6:
            picked.append((p, t - times[0]))
            want = t + step
    if not picked:
        return
    tiles = [Image.open(p).convert('RGB') for p, _ in picked]
    w, h = int(tiles[0].width * scale), int(tiles[0].height * scale)
    cols = 6
    rows_n = (len(tiles) + cols - 1) // cols
    canvas = Image.new('RGB', (w * cols, h * rows_n), (40, 40, 40))
    for i, (im, (_, t)) in enumerate(zip(tiles, picked)):
        im = im.resize((w, h))
        ImageDraw.Draw(im).text((4, 2), f'{t:.2f}s', fill=(255, 255, 0))
        canvas.paste(im, ((i % cols) * w, (i // cols) * h))
    canvas.save(out)


def blank_frame(im, data):
    return sum(1 for q in data if wide_cream(q)) / len(data) >= 0.5 or ImageStat.Stat(im.convert('L')).stddev[0] < 12


def start(row):
    # 활동 시작 전환: 빈(크림 덮음 ≥0.5 또는 한 색) · 핍(화면 전체 분홍 화소)이 중앙값의 40% 밑 · 하트 띠 자리의 종이 화소가 누르기 전의 50% 밑
    paths, times = frames(row['dir'])
    blank, strip, pinks, papers = [], [], [], []
    for i, p in enumerate(paths):
        im = small(p)
        data = list(im.getdata())
        if blank_frame(im, data):
            blank.append(i)
        full = Image.open(p).convert('RGB')
        sx, sy = full.width / 1194, full.height / 834
        if row.get('pip'):
            px, py, pw, ph = row['pip']
            pc = list(full.crop((int(px * sx), int(py * sy), int((px + pw) * sx), int((py + ph) * sy))).resize((60, 60)).getdata())
            pinks.append(sum(1 for q in pc if pink(q)) / len(pc))
        else:
            pinks.append(sum(1 for q in data if pink(q)) / len(data))
        if row.get('box'):
            x, y, w, h = row['box']
            c = list(full.crop((int(x * sx), int(y * sy), int((x + w) * sx), int((y + h) * sy))).resize((80, 12)).getdata())
            papers.append(sum(1 for q in c if strip_paper(q)) / len(c))
    med = sorted(pinks)[len(pinks) // 2] if pinks else 0
    gone = [i for i, v in enumerate(pinks) if med > 0 and v < med * 0.4]
    if papers and papers[0] > 0.05:
        strip = [i for i, v in enumerate(papers) if v < papers[0] * 0.5]
    sheet(paths, times, row['dir'] + '.png', step=0.06)
    return {'frames': len(paths), 'blank': blank, 'gone': gone, 'strip': strip, 'pink_median': round(med, 3), 'paper0': round(papers[0], 3) if papers else None}


def cold(row):
    # 차가운 길 바다→섬: 마지막 프레임(섬 다 그려짐)보다 좁은 크림 비율이 0.08 넘게 큰 프레임 = 그림 없는 크림 섬 판 · 크림 덮음 ≥0.5·한 색 = 빈 화면
    paths, times = frames(row['dir'])
    vals, blank = [], []
    for i, p in enumerate(paths):
        im = small(p)
        data = list(im.getdata())
        vals.append(sum(1 for q in data if cream(q)) / len(data))
        if blank_frame(im, data):
            blank.append(i)
    end = vals[-1] if vals else 0
    bare = [i for i, v in enumerate(vals) if v > end + 0.08]
    sheet(paths, times, row['dir'] + '.png', step=0.1)
    return {'frames': len(paths), 'blank': blank, 'bare': bare, 'end': round(end, 3), 'max': round(max(vals), 3) if vals else None, 'plate': plates(paths), 'gaps': gaps_over(times)}


def deep_pink(px):
    r, g, b = px
    return r > 200 and g < 150 and b > 110 and r - g > 80


def complete_enter(row):
    # 하루 마침 들어가기(r7): 핍 상자(앞 핍 ∪ 새 핍) 안 분홍 화소의 세로 범위 = 보이는 핍 높이. 한 프레임 변화가 전체 변화의 60% 를 넘으면 순간 이동(뜀)
    paths, times = frames(row['dir'])
    hs, blank = [], []
    for i, p in enumerate(paths):
        im = small(p)
        if blank_frame(im, list(im.getdata())):
            blank.append(i)
        full = Image.open(p).convert('RGB')
        sx, sy = full.width / 1194, full.height / 834
        if not row.get('pip'):
            hs.append(None)
            continue
        px, py, pw, ph = row['pip']
        c = full.crop((int(px * sx), int(py * sy), int((px + pw) * sx), int((py + ph) * sy))).resize((80, 100))
        d = list(c.getdata())
        # 마침 화면 하늘도 분홍이다 — 진한 핍 분홍(아가미·몸)만 센다
        ys = [k // 80 for k, q in enumerate(d) if deep_pink(q)]
        hs.append((max(ys) - min(ys) + 1) if len(ys) > 20 else 0)
    valid = [h for h in hs if h is not None]
    total = abs(valid[0] - valid[-1]) if len(valid) > 1 else 0
    steps = [abs(hs[i] - hs[i - 1]) for i in range(1, len(hs)) if hs[i] is not None and hs[i - 1] is not None]
    big = max(steps) if steps else 0
    share = round(big / total, 2) if total else 0
    moving = sum(1 for x in steps if x >= 1)
    sheet(paths, times, row['dir'] + '.png', step=0.05)
    return {'frames': len(paths), 'blank': blank, 'gone': [i for i, h in enumerate(hs) if h == 0], 'share': share, 'moving': moving, 'h0': valid[0] if valid else None, 'h1': valid[-1] if valid else None, 'gaps': gaps_over(times)}


lines = ['# 합성기 프레임 — 녹화 전용인가, 실제 크롬 창에서도인가', '',
         '- 프레임: CDP Page.startScreencast(동영상 인코딩 없음) · 1194×834 · 고정 화면(DB·로그인 없음)',
         '- headless = 녹화·측정에 쓰던 화면 없는 크롬 · headed = 화면에 뜬 실제 크롬 창', '',
         '- 곧은 가장자리 판 = 구간 첫·끝 프레임에 없는 길고 곧은 세로 경계(play_motion_edges.py) · 100ms+ 멈춤 = 합성기가 그 사이 새 프레임을 내지 않음(판정 보류로 드러낸다)', '',
         '| 방식 | 구간 | 프레임 | 빈(한 색) 프레임 | 튀었다 돌아온 프레임 | 넓은 바다로 되돌아감 | 핍 사라짐 | 핍 밝기 뜀 | 곧은 가장자리 판 | 100ms+ 멈춤 | 비고 |',
         '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |']
for row in rows:
    if row['seg'] == 'dive':
        r = dive(row)
        lines.append(f"| {row['mode']} | 바다→섬 | {r['frames']} | {len(r['blank'])} {r['blank'][:6]} | {len(r['flash'])} {r['flash'][:6]} | {len(r['back_to_wide'])} {r['back_to_wide'][:6]} | — | — | {len(r['plate'])} {r['plate'][:6]} | {len(r['gaps'])} {r['gaps'][:6]} | 가장 긴 프레임 사이 {r['max_gap_ms']} ms |")
    elif row['seg'] == 'island-camera':
        r = camera(row)
        lines.append(f"| {row['mode']} | 섬 카메라(꽃 피기 7초) | {r['frames']} | 크림 드러남 {len(r['bare'])} {r['bare'][:6]} | — | — | — | — | — | — | 크림 비율 처음 {r['base']} · 최대 {r['max']} · {row.get('note', '')} |")
    elif row['seg'] == 'pip-react':
        r = pip(row)
        lines.append(f"| {row['mode']} | 고르기 틀림→맞음 핍 | {r['frames']} ({r['seconds']}s) | — | — | — | {len(r['pip_gone'])} {r['pip_gone'][:6]} | {len(r['brightness_jumps'])} {r['brightness_jumps'][:6]} | — | — | 자세 {row.get('note', '')} · 분홍 비율 중앙값 {r['pink_median']} |")
    elif row['seg'] == 'start':
        r = start(row)
        name = os.path.basename(row['dir'])
        lines.append(f"| {row['mode']} | 활동 시작 전환 2초 | {r['frames']} | {len(r['blank'])} {r['blank'][:6]} | — | — | {len(r['gone'])} {r['gone'][:6]} | — | — | — | {row.get('note', '')} · 핍 {'상자 안' if row.get('pip') else '화면 전체'} 분홍 · 하트 띠 가려짐 {len(r['strip'])} {r['strip'][:6]} (띠 종이 비율 처음 {r['paper0']}) · 분홍 중앙값 {r['pink_median']} · 시트 {name}.png |")
    elif row['seg'] == 'complete-enter':
        r = complete_enter(row)
        # r9: 판정선 0.6 → 0.4(r8 모션 채점) · 창 안에 마침 화면이 서지 않았거나 핍 높이가 안 바뀌었으면 판정 불가(PASS 가 아니다)
        if not row.get('changed') or not r['h0'] or not r['h1'] or abs(r['h0'] - r['h1']) < 3:
            verdict = '판정 불가(장면이 안 바뀜)'
        else:
            verdict = 'PASS' if r['share'] <= 0.4 else 'FAIL(뜀)'
        label = '하루 마침 들어가기 3초(느린 그림)' if row.get('slow') else '하루 마침 들어가기 3초'
        lines.append(f"| {row['mode']} | {label} | {r['frames']} | {len(r['blank'])} {r['blank'][:6]} | — | — | {len(r['gone'])} {r['gone'][:6]} | — | — | {len(r['gaps'])} {r['gaps'][:6]} | 보이는 핍 높이 {r['h0']}→{r['h1']}(100칸 기준) · 한 프레임 최대 변화 몫 {r['share']} {verdict} · 높이가 바뀐 프레임 {r['moving']} · {row.get('note', '')} · 시트 {os.path.basename(row['dir'])}.png |")
    elif row['seg'] == 'failed':
        lines.append(f"| {row['mode']} | 측정 실패 | — | — | — | — | — | — | — | — | {row.get('note', '')} (판정 없음 · PASS 아님) |")
    elif row['seg'] == 'cold-dive':
        r = cold(row)
        name = os.path.basename(row['dir'])
        lines.append(f"| {row['mode']} | 차가운 길 바다→섬 3.5초 | {r['frames']} | {len(r['blank'])} {r['blank'][:6]} | — | — | — | — | {len(r['plate'])} {r['plate'][:6]} | {len(r['gaps'])} {r['gaps'][:6]} | 크림 섬 판 {len(r['bare'])} {r['bare'][:6]} (크림 비율 끝 {r['end']} · 최대 {r['max']}) · {row.get('note', '')} · 시트 {name}.png |")
    else:
        r = pip(row)
        lines.append(f"| {row['mode']} | 고르기 핍 말하기 | {r['frames']} ({r['seconds']}s) | — | — | — | {len(r['pip_gone'])} {r['pip_gone'][:6]} | {len(r['brightness_jumps'])} {r['brightness_jumps'][:6]} | — | — | 분홍 비율 중앙값 {r['pink_median']} |")
lines.append('')
open(out, 'w', encoding='utf-8').write('\n'.join(lines))
sys.stdout.reconfigure(encoding='utf-8')
print('\n'.join(lines))
