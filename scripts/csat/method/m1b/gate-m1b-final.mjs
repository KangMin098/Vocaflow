// scripts/csat/method/m1b/gate-m1b-final.mjs
// 관문 M1b(확정 · INBOX 2026-12-06 14:55 3항) — 두 층으로 본다.
//  ① 굵은 갈래 일치: 두 조의 (주+부) 굵은 갈래 집합이 겹치는가 · 칸마다 유형별 ≥75%
//  ② 잔 낱말 너그러운 일치: 한쪽 주 값이 다른 쪽 주+부에 있는가 · 칸마다 유형별 ≥70%
//  ③ 가르는 힘(굵은 갈래): 한 갈래 >70% 면 미통과 — 「한 꼴」 유형(C 갈래 일치 · 어법 · 안내문 · 지칭 · 도표)은 사유와 함께 통과
//  ④ type_defaults 0
// 표본이 작은 유형은 형제와 합쳐 낸다(빈칸 두 개 → 빈칸 · 도표 → 안내문 · 지칭 → 장문 지칭) — 「표본 n」을 적는다.
// 두 조 합집합 기록(union-m1b.json)과 번호대(난도 축) 분포도 함께 쓴다. 2차 예비(2023 · M2409 · 2018) · 도표 미확인 제외.
// 실행: node gate-m1b-final.mjs [coarse-file=coarse-final.json]  (읽기만 · 재실행 안전)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const D = path.dirname(fileURLToPath(import.meta.url));
const COARSE = JSON.parse(fs.readFileSync(path.join(D, process.argv[2] ?? 'coarse-final.json'), 'utf8'));
const vocab = JSON.parse(fs.readFileSync(path.join(D, 'vocab-m1b-v2.label.json'), 'utf8'));
const TRUE_V = new Set(vocab.fields.lures.true_statement_values);
const HOLD2 = new Set(['2023', 'M2409', '2018']);
const UNV = '도표 미확인';
const MERGE = { 'R-BLANK2': 'R-BLANK', 'R-CHART': 'R-NOTICE', 'R-REFER': 'X-REFER' };
const ONE_FORM = { 'R-FACT': 'C 갈래 일치', 'X-FACT': 'C 갈래 일치', 'R-NOTICE': '안내문·도표', 'R-GRAMMAR': '어법', 'X-REFER': '지칭' };
const BANDS = [[18, 24], [29, 30], [31, 34], [35, 40], [41, 45]];
const band = (n) => { const b = BANDS.find(([a, z]) => n >= a && n <= z); return b ? `${b[0]}~${b[1]}` : '25~28'; };

// 잔 낱말 → 굵은 갈래(칸마다). entry 는 where 낱말로 묶는다.
const G = {};
// 리드 파일은 entry 를 entry.where · entry.settle 로 나눈다 — 관문은 settle 을 entry 로 본다.
if (COARSE['entry.settle'] && !COARSE.entry) COARSE.entry = COARSE['entry.settle'];
for (const [f, groups] of Object.entries(COARSE)) if (!f.startsWith('_')) for (const [g, x] of Object.entries(groups)) for (const w of x.words ?? []) (G[f] ??= {})[w] = g;
// 관문 밖 갈래(참 진술 · 흐름에 남는 고리)는 오답 일치 · 분포에서 뺀다.
const OUTSIDE = new Set(COARSE._meta?.excluded_groups?.lures ?? []);
const cg = (f, w) => (w == null || w === UNV ? null : String(w).startsWith('기타') ? '기타' : G[f]?.[w] ?? `?${w}`);

const meta = {};
for (const f of fs.readdirSync(path.join(D, 'in'))) if (f.endsWith('.json')) for (const it of JSON.parse(fs.readFileSync(path.join(D, 'in', f), 'utf8')).items) meta[it.id] = { type: it.type_id, no: it.no };
const load = (c) => Object.fromEntries(fs.readdirSync(path.join(D, `label2-${c}`)).filter((f) => f.endsWith('.json')).map((f) => [f.slice(0, -5), JSON.parse(fs.readFileSync(path.join(D, `label2-${c}`, f), 'utf8'))]));
const LA = load('A'), LB = load('B');
// A10(M3_VERDICT): 도표 미확인 자리표를 도표 재라벨 두 조(label-chart-A · label-chart-B, holdout 밖 18문항)로 갈아 끼운다.
// 주의: 두 조 모두 원 풀이에 도표 값이 없어 chart-fill 값으로 정답을 직접 판단했다(LABEL_BRIEF 의 「풀이 말에서 라벨」과 다름).
const CHART = {};
for (const [c, L] of [['A', LA], ['B', LB]]) { const p = path.join(D, `label-chart-${c}.json`); if (!fs.existsSync(p)) continue;
  for (const [id, it] of Object.entries(JSON.parse(fs.readFileSync(p, 'utf8')).items)) { const ex = id.split('#')[0]; if (HOLD2.has(ex) || !L[ex]?.items[id]?.chart_unverified) continue; L[ex].items[id] = it; (CHART[id] ??= new Set()).add(c); } }

const mains = (c) => (c == null ? [] : [].concat(c.main ?? []).filter(Boolean));
const alls = (c) => (c == null ? [] : [...mains(c), ...[].concat(c.sub ?? []).filter(Boolean)]);
// entry: where(볼 곳)는 v2 에서 유형 형식으로 고정된 칸이라 가르는 힘을 못 본다 — settle(거기서 무엇을 정하고 들어가는가)로 본다.
const entryW = (e) => (e?.main?.settle ? [e.main.settle] : []);
const fineOf = (f, c) => (f === 'entry' ? entryW(c) : alls(c));
const mainOf = (f, c) => (f === 'entry' ? entryW(c) : mains(c));
const FIELDS = ['entry', 'must_do', 'how', 'signal'];

// INBOX 14:55 4항: why 가 다른 482건은 제3 판정(why3-result.json · 둘 다 유효 93.3%)으로 「지우는 길이 둘 이상인 선지」 — 잔 낱말 갈림이 아니라 발견으로 센다.
// 표본에서 무효로 판정된 why 가 든 선지는 빼지 않고 갈림으로 둔다.
const W3 = JSON.parse(fs.readFileSync(path.join(D, 'why3', 'why3-result.json'), 'utf8'));
const BAD = new Set(W3.invalid.map((x) => `${x.item}|${x.option}`));
const TWO = new Set(JSON.parse(fs.readFileSync(path.join(D, 'v3-analysis.json'), 'utf8')).class_c_items.map((c) => `${c.item}|${c.option}`).filter((k) => !BAD.has(k)));
let twoCounted = 0;
const pct = (a, b) => (b ? Math.round((1000 * a) / b) / 10 : null);
const T = {}; const union = {}; const unknown = new Set(); let defaults = 0;
const tally = (t, f, ok1, ok2) => { const s = ((t.agree[f] ??= [0, 0, 0])); s[0] += ok1; s[1] += ok2; s[2]++; };
const bump = (o, k) => { o[k] = (o[k] ?? 0) + 1; };

for (const ex of Object.keys(LA)) {
  if (!LB[ex]) continue;
  for (const [id, a] of Object.entries(LA[ex].items)) {
    const b = LB[ex].items[id]; const m = meta[id]; if (!b || !m) continue;
    if (JSON.stringify(a).includes('type_default') || JSON.stringify(b).includes('type_default')) defaults++;
    // 두 조 합집합 기록(원장 원료) — 2차 예비도 기록은 남긴다(관문 · 분포에서만 뺀다)
    const U = (union[id] = { type: m.type, no: m.no, chart_unverified: Boolean(a.chart_unverified || b.chart_unverified) });
    for (const f of FIELDS) { const w = {}; for (const L of [a, b]) for (const v of new Set(fineOf(f, L[f]))) bump(w, v); U[f] = w; }
    U.lures = {};
    for (const k of new Set([...Object.keys(a.lures ?? {}), ...Object.keys(b.lures ?? {})])) { const w = {}; for (const L of [a, b]) for (const v of new Set(alls(L.lures?.[k]))) bump(w, v); U.lures[k] = w; }
    if (HOLD2.has(ex) || U.chart_unverified) continue;

    const tt = MERGE[m.type] ?? m.type;
    const t = (T[tt] ??= { items: 0, members: {}, agree: {}, dist: {}, band: {} }); t.items++; bump(t.members, m.type);
    const bd = (t.band[band(m.no)] ??= { items: 0, must_do: {}, lures: {}, must_do_fine: {} }); bd.items++;
    const fields = [...FIELDS.map((f) => [f, a[f], b[f], null]), ...Object.keys(U.lures).map((k) => ['lures', a.lures?.[k], b.lures?.[k], k])];
    for (const [f, x, y, k] of fields) {
      if (f === 'lures' && (!x || !y || (TRUE_V.has(x.main) && TRUE_V.has(y.main)) || (OUTSIDE.has(cg('lures', x.main)) && OUTSIDE.has(cg('lures', y.main))))) continue;
      const fx = fineOf(f, x), fy = fineOf(f, y); if (!fx.length && !fy.length) continue;
      for (const v of [...fx, ...fy]) if (!cg(f, v) || String(cg(f, v)).startsWith('?')) unknown.add(`${f}:${v}`);
      const gx = new Set(fx.map((v) => cg(f, v)).filter(Boolean)), gy = new Set(fy.map((v) => cg(f, v)).filter(Boolean));
      const coarseOk = [...gx].some((g) => gy.has(g));
      const mx = mainOf(f, x), my = mainOf(f, y);
      let fineOk = mx.some((v) => fy.includes(v)) || my.some((v) => fx.includes(v));
      if (!fineOk && f === 'lures' && TWO.has(`${id}|${k}`)) { fineOk = true; twoCounted++; t.two = (t.two ?? 0) + 1; }
      tally(t, f, coarseOk, fineOk);
    }
    // 분포(굵은 갈래 · 두 조 주 값)
    for (const L of [a, b]) {
      for (const f of FIELDS) for (const v of mainOf(f, L[f]).slice(0, f === 'must_do' ? 9 : 1)) { const g = cg(f, v); if (!g) continue; const d = (t.dist[f] ??= { n: 0, v: {}, ids: {} }); d.n++; bump(d.v, g); (d.ids[g] ??= new Set()).add(id); if (f === 'must_do') { bump(bd.must_do, g); bump(bd.must_do_fine, v); } }
      for (const x of Object.values(L.lures ?? {})) { if (!x?.main || TRUE_V.has(x.main) || x.main === UNV) continue; const g = cg('lures', x.main); if (OUTSIDE.has(g)) continue; const d = (t.dist.lures ??= { n: 0, v: {}, ids: {} }); d.n++; bump(d.v, g); (d.ids[g] ??= new Set()).add(id); bump(bd.lures, g); }
    }
  }
}

const out = {};
for (const [t, s] of Object.entries(T).sort()) {
  const fails = [], notes = []; const agree = {}; const top = {};
  for (const [f, [c, l, n]] of Object.entries(s.agree)) {
    agree[f] = { coarse: pct(c, n), fine_lenient: pct(l, n), n };
    if (pct(c, n) < 75) fails.push(`굵은 일치 ${f} ${pct(c, n)}`);
    if (pct(l, n) < 70) fails.push(`잔 너그러운 일치 ${f} ${pct(l, n)}`);
  }
  for (const [f, d] of Object.entries(s.dist)) {
    const [g, c] = Object.entries(d.v).sort((x, y) => y[1] - x[1])[0] ?? [null, 0];
    const share = pct(c, d.n); top[f] = { group: g, share, groups: Object.keys(d.v).length };
    // INBOX 14:55 3-③: 한 갈래 >70% 면 근거 문항 12개를 적거나 「이 유형은 한 꼴」 — 잔 낱말이 그 안에서 문항을 가르는지(종 수)도 적는다.
    if (share > 70) { const ids = [...(d.ids?.[g] ?? [])]; const fine = new Set(); for (const [id2, u] of Object.entries(union)) if (ids.includes(id2)) for (const w of Object.keys(f === 'lures' ? Object.assign({}, ...Object.values(u.lures)) : u[f] ?? {})) if (cg(f, w) === g) fine.add(w);
      if (ONE_FORM[t]) notes.push(`${f} 한 갈래 ${share}% — 한 꼴(${ONE_FORM[t]})`);
      else if (ids.length >= 12) { notes.push(`${f} 한 갈래 「${g}」 ${share}% — 한 꼴 · 근거 ${ids.length}문항 · 그 안 잔 낱말 ${fine.size}종`); top[f].one_form_ids = ids.slice(0, 12); }
      else fails.push(`${f} 한 갈래 ${share}>70 · 근거 ${ids.length}<12`); }
  }
  out[t] = { items: s.items, sample_note: Object.keys(s.members).length > 1 ? `표본 n=${s.items} (${Object.entries(s.members).map(([k, v]) => `${k} ${v}`).join(' · ')})` : undefined, agree, two_path_lures: s.two ?? 0, top, notes, fails,
    band: Object.fromEntries(Object.entries(s.band).sort().map(([b, x]) => [b, { items: x.items, must_do: Object.entries(x.must_do).sort((p, q) => q[1] - p[1]).slice(0, 4), must_do_fine: Object.entries(x.must_do_fine).sort((p, q) => q[1] - p[1]).slice(0, 4), lures: Object.entries(x.lures).sort((p, q) => q[1] - p[1]).slice(0, 4) }])) };
}
const pass = Object.entries(out).filter(([, v]) => !v.fails.length).map(([t]) => t);
const res = { chart_relabel: { items: Object.values(CHART).filter((x) => x.size === 2).length, crews: ['label-chart-A.json', 'label-chart-B.json'] }, coarse_file: process.argv[2] ?? 'coarse-final.json', type_defaults: defaults, two_path_counted: twoCounted, why3_both_valid_pct: W3.both_valid_pct, unmapped: [...unknown], excluded_holdout2: [...HOLD2], merged: MERGE, summary: { types: Object.keys(out).length, pass, fail: Object.fromEntries(Object.entries(out).filter(([, v]) => v.fails.length).map(([t, v]) => [t, v.fails])) }, by_type: out };
fs.writeFileSync(path.join(D, 'gate-m1b-final.result.json'), JSON.stringify(res, null, 1) + '\n');
fs.writeFileSync(path.join(D, 'union-m1b.json'), JSON.stringify(union, null, 1) + '\n');
console.log(JSON.stringify({ type_defaults: defaults, unmapped: res.unmapped.slice(0, 20), unmapped_n: res.unmapped.length, summary: res.summary }, null, 1));
