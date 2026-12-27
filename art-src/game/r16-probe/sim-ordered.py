# art-src/game/r16-probe/sim-ordered.py
# R16 받아들이는 조건: 말을 모르는 가상 아이 넷의 처음 맞힘 비율이 우연 ±5%p.
#   fixed  — 한 자리만 누른다(가장 유리한 자리 · 보기가 적으면 그 수로 나눈 나머지 자리)
#   rotate — 문제마다 한 칸씩 옮겨 누른다(가장 유리한 시작 자리)
#   k-last — 활동마다 외운 자리: 같은 종류 바로 앞 문제에서 맞았던 자리
#   retake — 활동마다 외운 자리: 같은 활동의 지난 시도에서 맞았던 자리
#   coin   — 동전(아무 자리)
# 비율은 시도 번호마다 섞은 판에서 잰 값의 평균(기대 통과율)이다. 섞은 판 하나에서의 가장 나쁜 값도 함께 낸다.
#   python -I sim-ordered.py /tmp/o1.json [/tmp/o2.json]
import json, sys, collections, itertools, random, math

KINDS = ('listen', 'listen-find', 'listen-move', 'listen-order', 'listen-color', 'sound-compare')

def tap(start, k, n):
    return tuple((start + j) % n for j in range(k))

def rates(L, prev_L):
    n = len(L); k = len(L[0][3]); top = max(m for _, _, m, _ in L)
    fixed = {p: sum(tuple(g) == tap(p, k, m) for _, _, m, g in L) / n for p in range(top)}
    rot = {o: sum(tuple(g) == tap(i + o, k, m) for i, (_, _, m, g) in enumerate(L)) / n for o in range(top)}
    last = 0; prev = None
    for _, _, m, g in L:
        last += prev == g; prev = g
    ret = None
    if prev_L is not None:
        by = {aid: g for aid, _, _, g in prev_L}
        ret = sum(by[aid] == g for aid, _, _, g in L) / n
    return fixed, rot, (last / (n - 1) if n > 1 else float("nan")), ret

def main(path):
    d = json.load(open(path, encoding='utf-8'))
    runs = [[x for x in row] for row in d['attempts']]
    T = len(runs)
    print(f"\n# island {d['island']} | attempts {T}")
    print('%-14s %4s %6s | %7s %7s %7s %7s %7s | %8s | %s' % ('kind', 'n', 'chance', 'fixed', 'rotate', 'k-last', 'retake', 'coin', 'worst1', 'pass'))
    ok_all = True
    for kind in KINDS:
        per = [[x for x in row if x[1] == kind] for row in runs]
        L0 = per[0]
        if not L0: continue
        n = len(L0)
        ch = sum(1 / math.perm(m, len(g)) for _, _, m, g in L0) / n
        acc_f = collections.Counter(); acc_r = collections.Counter(); acc_l = 0; acc_t = 0; worst = 0
        for t in range(T):
            f, r, l, ret = rates(per[t], per[t - 1] if t > 0 else None)
            for p, v in f.items(): acc_f[p] += v
            for o, v in r.items(): acc_r[o] += v
            acc_l += l if l == l else 0
            if ret is not None: acc_t += ret
            worst = max(worst, max(f.values()) - ch, max(r.values()) - ch, (l - ch) if l == l else 0, (ret - ch) if ret is not None else 0)
        fixed = max(v / T for v in acc_f.values()); rot = max(v / T for v in acc_r.values())
        last = acc_l / T; ret = acc_t / (T - 1) if T > 1 else float('nan')
        R = random.Random(1)
        coin = sum(tuple(R.sample(range(m), len(g))) == tuple(g) for _ in range(400) for _, _, m, g in L0) / 400 / n
        vals = [fixed, rot, last, ret, coin]
        ok = all(abs(v - ch) <= 0.05 for v in vals if v == v)
        ok_all &= ok
        print('%-14s %4d %6.3f | %7.3f %7.3f %7.3f %7.3f %7.3f | %+8.3f | %s' % (kind, n, ch, fixed, rot, last, ret, coin, worst, 'PASS' if ok else 'FAIL'))
    return ok_all

if __name__ == '__main__':
    results = [main(p) for p in sys.argv[1:]]
    print('\nall', 'PASS' if all(results) else 'FAIL')
    sys.exit(0 if all(results) else 1)
