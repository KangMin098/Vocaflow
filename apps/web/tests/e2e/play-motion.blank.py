# apps/web/tests/e2e/play-motion.blank.py
# 녹화(play-motion.video.ts)에서 빈 화면 프레임을 센다 — r5 독립 채점 「전환 빈 화면」 자동 검사.
#   빈 프레임 = (가) 거의 한 색(회색조 표준편차 < 14 · 청록 단색 등) 또는 (나) 화면의 85% 이상이 크림 바탕(꼬리표·깃발만 뜬 화면).
# 실행: python play-motion.blank.py <video 폴더> [결과.md]   (ffmpeg 필요 · 25fps 로 줄여 읽는다)
import os
import subprocess
import sys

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
    lines = ['# 녹화 빈 화면 프레임(play-motion.blank.py)', '', f'- 25fps 로 읽음 · 빈 프레임 = 한 색(표준편차<14) 또는 크림 바탕 85% 이상', '',
             '| 녹화 | 프레임 | 한 색 | 크림 85%+ | 구간 |', '| --- | --- | --- | --- | --- |']
    total = 0
    for n in names:
        solid, cream = [], []
        k = 0
        for k, buf in enumerate(frames(os.path.join(d, n))):
            s, c, _ = judge(buf)
            if s:
                solid.append(k)
            elif c:
                cream.append(k)
        bad = sorted(solid + cream)
        # 첫 프레임부터 이어진 빈 구간은 페이지가 막 뜨는 순간이다(전환 아님) — 표에는 남기고 합계에서 뺀다
        lead = 0
        while lead < len(bad) and bad[lead] == lead:
            lead += 1
        bad_after = bad[lead:]
        total += len(bad_after)
        lines.append(f'| {n} | {k + 1} | {len(solid)} | {len(cream)} | {", ".join(spans(bad)) or "—"} |')
    lines += ['', f'- 전환 빈 프레임(첫 프레임부터 이어진 페이지 뜨는 구간 제외) 합계: {total} · {"PASS" if total == 0 else "FAIL"}', '']
    text = '\n'.join(lines)
    if len(sys.argv) > 2:
        open(sys.argv[2], 'w', encoding='utf-8').write(text)
    sys.stdout.reconfigure(encoding='utf-8')
    print(text)


main()
