# apps/web/tests/e2e/play-motion.blank.py
# 녹화(play-motion.video.ts)에서 빈 화면 프레임을 센다 — r5 독립 채점 「전환 빈 화면」 자동 검사.
#   빈 프레임 = (가) 거의 한 색(회색조 표준편차 < 14 · 청록 단색 등) 또는 (나) 화면의 85% 이상이 크림 바탕(꼬리표·깃발만 뜬 화면).
#   r7: (다) 곧은 가장자리 판 — 화면 안쪽의 길고 곧은 세로 경계가 1초 앞뒤 프레임에는 없는 것(가림 없이 커지는 네모 섬 판 · r6 그림 채점).
# 실행: python play-motion.blank.py <video 폴더> [결과.md]   (ffmpeg 필요 · 25fps 로 줄여 읽는다)
import os
import subprocess
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from play_motion_edges import new_edges, vertical_edges  # noqa: E402

W, H, FPS = 120, 84, 25


def frames(path):
    cmd = ['ffmpeg', '-v', 'error', '-i', path, '-vf', f'fps={FPS},scale={W}:{H}', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']
    raw = subprocess.run(cmd, capture_output=True, check=True).stdout
    n = W * H * 3
    for i in range(len(raw) // n):
        yield raw[i * n:(i + 1) * n]


def judge(buf):
    px = [(buf[i], buf[i + 1], buf[i + 2]) for i in range(0, len(buf), 3)]
    lum = [0.299 * r + 0.587 * g + 0.114 * b for r, g, b in px]
    rows = [lum[y * W:(y + 1) * W] for y in range(H)]
    judge.edges = vertical_edges(rows, W, H)
    # 기준(앞뒤 1초) 쪽은 느슨하게 — 장면 고유 경계(책 가운데 골)가 문턱 근처에서 들쭉날쭉해 오탐이 났다
    judge.loose = vertical_edges(rows, W, H, min_run=0.25, pair_run=0)
    m = sum(lum) / len(lum)
    sd = (sum((v - m) ** 2 for v in lum) / len(lum)) ** 0.5
    cream = sum(1 for r, g, b in px if r > 236 and g > 214 and b > 180 and r - b < 70 and abs(r - g) < 34) / len(px)
    return sd < 14, cream >= 0.85, round(cream, 3)


def spans(idx):
    out = []
    for i in idx:
        if out and i == out[-1][1] + 1:
            out[-1][1] = i
        else:
            out.append([i, i])
    return [f'{a / FPS:.2f}–{(b + 1) / FPS:.2f}s' for a, b in out]


def main():
    d = sys.argv[1]
    names = sorted(n for n in os.listdir(d) if n.endswith('.webm'))
    lines = ['# 녹화 빈 화면 프레임(play-motion.blank.py)', '', f'- 25fps 로 읽음 · 빈 프레임 = 한 색(표준편차<14) 또는 크림 바탕 85% 이상 · 곧은 가장자리 판 = 1초 앞뒤에 없는 길고 곧은 세로 경계', '',
             '| 녹화 | 프레임 | 한 색 | 크림 85%+ | 곧은 가장자리 판 | 구간 |', '| --- | --- | --- | --- | --- | --- |']
    total = 0
    for n in names:
        solid, cream, edges, loose = [], [], [], []
        k = 0
        for k, buf in enumerate(frames(os.path.join(d, n))):
            s, c, _ = judge(buf)
            edges.append(judge.edges)
            loose.append(judge.loose)
            if s:
                solid.append(k)
            elif c:
                cream.append(k)
        # 곧은 가장자리 판: 1초(25프레임) 앞뒤 프레임에 없는 세로 경계 — 장면 고유의 곧은 경계(책 가운데 등)는 늘 있어 빠진다
        plate = [i for i, e in enumerate(edges) if new_edges(e, [loose[j] for j in (i - FPS, i + FPS) if 0 <= j < len(loose)])]
        bad = sorted(set(solid + cream + plate))
        # 페이지가 막 뜨는 순간(녹화 시작 1초 안, 3프레임 이하 틈으로 이어진 빈 구간)은 전환이 아니다 — 표에는 남기고 합계에서 뺀다
        lead = 0
        while lead < len(bad) and bad[lead] < FPS and bad[lead] - (bad[lead - 1] if lead else -1) <= 4:
            lead += 1
        bad_after = bad[lead:]
        total += len(bad_after)
        lines.append(f'| {n} | {k + 1} | {len(solid)} | {len(cream)} | {len(plate)} | {", ".join(spans(bad)) or "—"} |')
    lines += ['', f'- 전환 빈 프레임(녹화 시작 1초 안 페이지 뜨는 구간 제외) 합계: {total} · {"PASS" if total == 0 else "FAIL"}', '']
    text = '\n'.join(lines)
    if len(sys.argv) > 2:
        open(sys.argv[2], 'w', encoding='utf-8').write(text)
    sys.stdout.reconfigure(encoding='utf-8')
    print(text)


main()
