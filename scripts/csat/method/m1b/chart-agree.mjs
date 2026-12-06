// scripts/csat/method/m1b/chart-agree.mjs
// A10(M3_VERDICT) 도표 재라벨 두 조(label-chart-A · label-chart-B) 일치 — R-CHART 만, holdout 밖.
// 관문 M1b 와 같은 규칙: 굵은 일치(coarse-final 갈래 겹침) · 잔 너그러운 일치(한쪽 주 값이 다른 쪽 주+부에) · 정답 선지 일치(lures 에 없는 번호).
// 주의: 두 조 모두 chart-fill 값으로 정답을 직접 판단했다(원 풀이에 도표 값이 없음) — LABEL_BRIEF 의 「풀이 말에서 라벨」과 다르다.
// 출력: chart-agree.result.json. 읽기만 · 재실행 안전.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const D = path.dirname(fileURLToPath(import.meta.url));
const rd = (f) => JSON.parse(fs.readFileSync(path.join(D, f), 'utf8'));
const C = rd('coarse-final.json'); if (C['entry.settle'] && !C.entry) C.entry = C['entry.settle'];
const G = {}; for (const [f, gs] of Object.entries(C)) if (!f.startsWith('_')) for (const [g, x] of Object.entries(gs)) for (const w of x.words ?? []) (G[f] ??= {})[w] = g;
const cg = (f, w) => (String(w).startsWith('기타') ? '기타' : G[f]?.[w] ?? `?${w}`);
const TRUE_V = new Set(rd('vocab-m1b-v2.label.json').fields.lures.true_statement_values);
const HOLD2 = new Set(['2023', 'M2409', '2018']);
const A = rd('label-chart-A.json').items, B = rd('label-chart-B.json').items;
const mains = (c) => (c == null ? [] : [].concat(c.main ?? []).filter(Boolean));
const alls = (c) => (c == null ? [] : [...mains(c), ...[].concat(c.sub ?? []).filter(Boolean)]);
const fine = (f, c) => (f === 'entry' ? (c?.main?.settle ? [c.main.settle] : []) : alls(c));
const mainOf = (f, c) => (f === 'entry' ? fine(f, c) : mains(c));
const answer = (L) => [1, 2, 3, 4, 5].filter((k) => !L.lures?.[k] || !TRUE_V.has(L.lures[k].main)).join(',');
const KEY = {}; for (const fn of fs.readdirSync(path.join(D, 'in'))) if (fn.endsWith('.json')) for (const it of rd(`in/${fn}`).items) KEY[it.id] = String(it.answer);
const key = { match_A: 0, match_B: 0, n: 0 };
const S = {}; const ans = { same: 0, n: 0, diff: [] }; const unmapped = new Set(); const ids = [];
for (const id of Object.keys(A).sort()) {
  if (HOLD2.has(id.split('#')[0]) || !B[id] || A[id].chart_unverified || B[id].chart_unverified) continue;
  ids.push(id); const a = A[id], b = B[id];
  for (const f of ['entry', 'must_do', 'how', 'signal']) {
    const fx = fine(f, a[f]), fy = fine(f, b[f]); if (!fx.length && !fy.length) continue;
    for (const v of [...fx, ...fy]) if (cg(f, v).startsWith('?')) unmapped.add(`${f}:${v}`);
    const gx = new Set(fx.map((v) => cg(f, v))), gy = new Set(fy.map((v) => cg(f, v)));
    const s = (S[f] ??= { coarse: 0, fine: 0, exact_main: 0, n: 0 }); s.n++;
    s.coarse += [...gx].some((g) => gy.has(g)); s.fine += mainOf(f, a[f]).some((v) => fy.includes(v)) || mainOf(f, b[f]).some((v) => fx.includes(v));
    s.exact_main += JSON.stringify([...mainOf(f, a[f])].sort()) === JSON.stringify([...mainOf(f, b[f])].sort());
  }
  ans.n++; key.n++; key.match_A += answer(a) === KEY[id]; key.match_B += answer(b) === KEY[id]; const xa = answer(a), xb = answer(b); if (xa === xb) ans.same++; else ans.diff.push(`${id} A${xa}/B${xb}`);
}
const pct = (x, n) => (n ? Math.round((1000 * x) / n) / 10 : null);
const res = { items: ids.length, ids, answer_option: { agree: pct(ans.same, ans.n), n: ans.n, diff: ans.diff },
  answer_key_match: key, fields: Object.fromEntries(Object.entries(S).map(([f, s]) => [f, { coarse: pct(s.coarse, s.n), fine_lenient: pct(s.fine, s.n), exact_main: pct(s.exact_main, s.n), n: s.n }])),
  unmapped: [...unmapped], caveat: '두 조 모두 chart-fill 값으로 정답을 직접 판단(원 풀이에 도표 값 없음) — 풀이 말 기반 라벨 아님' };
fs.writeFileSync(path.join(D, 'chart-agree.result.json'), JSON.stringify(res, null, 1) + '\n');
console.log(JSON.stringify(res, null, 1));
