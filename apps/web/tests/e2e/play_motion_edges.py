# apps/web/tests/e2e/play_motion_edges.py
# 「곧은 가장자리 판」 탐지(r6 그림 채점 상위 1) — 종이 공예 화면에는 길고 곧은 세로 경계가 거의 없다.
# 섬 판이 가림 없이 네모로 커지면 화면 안쪽에 길고 곧은 세로 경계(판의 왼·오른 변)가 생긴다.
#   세로 경계 = 한 열에서 좌우 밝기 차이가 큰 행이 이어진 길이(사이 1행 빔 허용)가 화면 높이의 min_run 이상이고 옆 열도 pair_run 이상.
#   화면 끝 6% 안쪽 열만 본다(화면 테두리 제외). 앞뒤 프레임(기준)에도 있는 경계(±2열)는 장면 고유 경계로 뺀다.
# numpy 없이(순수 파이썬) — 120×84 정도로 줄인 회색조에서 쓴다.


def lum_rows(data, w, h):
    """RGB 튜플 목록 → 행별 밝기 목록"""
    return [[0.299 * r + 0.587 * g + 0.114 * b for (r, g, b) in data[y * w:(y + 1) * w]] for y in range(h)]


def vertical_edges(rows, w, h, thr=26.0, min_run=0.40, pair_run=0.35):
    """곧은 세로 경계 열. 보정(r7 · 120×84): 네모 섬 판 변은 이어진 길이 34~51행(0.40H+)이고 바로 옆 열도 0.35H+ 로 함께 선다
    (판 변은 화소 두 칸에 걸친다). 움직이는 줄기·막대·핍 같은 오탐은 31행 이하이거나 옆 열이 짧았다."""
    lo, hi = max(2, int(w * 0.06)), min(w - 3, int(w * 0.94))
    runs = {}
    for x in range(lo - 1, hi + 1):
        run = best = gap = 0
        for y in range(h):
            if abs(rows[y][x + 1] - rows[y][x - 1]) > thr:
                run += 1 + gap
                gap = 0
            elif run and gap == 0:
                gap = 1
            else:
                run = gap = 0
            best = max(best, run)
        runs[x] = best
    need, pair = h * min_run, h * pair_run
    return [x for x in range(lo, hi) if runs[x] >= need and max(runs.get(x - 1, 0), runs.get(x + 1, 0)) >= pair]


def new_edges(edges, refs, tol=2):
    """기준 프레임들 어디에도(±tol 열) 없는 경계만"""
    return [x for x in edges if not any(abs(x - r) <= tol for ref in refs for r in ref)]
