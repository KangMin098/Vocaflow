// scripts/csat/method/m1b/m1b-matrix.mjs
// M2 공통 입력(INBOX 14:55 5항): 두 조 합집합(union-m1b.json)을 굵은 갈래(coarse-final.json)로 올려
//  ① 유형 × 굵은 갈래 문항 수(칸마다 · 받침 2 = 두 조 · 1 = 한 조) ② 번호대(난도 축)별 분포 ③ 문항별 굵은 갈래 기록을 낸다.
// 2차 예비(2023 · M2409 · 2018) · 도표 미확인 제외. 출력: m1b-matrix.json · docs/csat-learner/method/M1B_DISTRIBUTION.md. 읽기만 · 재실행 안전.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const D = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(D, '../../../..');
const U = JSON.parse(fs.readFileSync(path.join(D, 'union-m1b.json'), 'utf8'));
const C = JSON.parse(fs.readFileSync(path.join(D, 'coarse-final.json'), 'utf8'));
if (C['entry.settle'] && !C.entry) C.entry = C['entry.settle'];
const OUT = new Set(C._meta?.excluded_groups?.lures ?? []);
const W3 = JSON.parse(fs.readFileSync(path.join(D, 'why3', 'why3-result.json'), 'utf8'));
const BAD = new Set(W3.invalid.map((x) => `${x.item}|${x.option}`));
const TWO = new Set(JSON.parse(fs.readFileSync(path.join(D, 'v3-analysis.json'), 'utf8')).class_c_items.map((c) => `${c.item}|${c.option}`).filter((k) => !BAD.has(k)));
const HOLD2 = new Set(['2023', 'M2409', '2018']);
const G = {};
for (const [f, gs] of Object.entries(C)) if (!f.startsWith('_')) for (const [g, x] of Object.entries(gs)) for (const w of x.words ?? []) (G[f] ??= {})[w] = g;
const cg = (f, w) => (String(w).startsWith('기타') ? '기타' : G[f]?.[w] ?? null);
const BANDS = [[18, 24], [29, 30], [31, 34], [35, 40], [41, 45]];
const band = (n) => { const b = BANDS.find(([a, z]) => n >= a && n <= z); return b ? `${b[0]}~${b[1]}` : '25~28'; };
const FIELDS = ['entry', 'must_do', 'how', 'signal'];

const items = {}; const M = {}; const B = {}; const groupItems = {};
const inc = (o, k, v = 1) => { o[k] = (o[k] ?? 0) + v; };
for (const [id, u] of Object.entries(U)) {
  if (HOLD2.has(id.split('#')[0]) || u.chart_unverified) continue;
  const rec = { type: u.type, no: u.no, band: band(u.no) };
  for (const f of FIELDS) { const g = {}; for (const [w, n] of Object.entries(u[f] ?? {})) { const k = cg(f, w); if (k) g[k] = Math.max(g[k] ?? 0, n); } rec[f] = g; }
  rec.lures = {}; rec.two_path = [];
  for (const [k, ws] of Object.entries(u.lures ?? {})) { const g = {}; for (const [w, n] of Object.entries(ws)) { const x = cg('lures', w); if (x && !OUT.has(x)) g[x] = Math.max(g[x] ?? 0, n); } if (Object.keys(g).length) rec.lures[k] = g; if (TWO.has(`${id}|${k}`)) rec.two_path.push(k); }
  items[id] = rec;
  const t = (M[u.type] ??= { items: 0 }); t.items++;
  const bt = ((B[u.type] ??= {})[rec.band] ??= { items: 0 }); bt.items++;
  for (const f of [...FIELDS, 'lures']) {
    const gs = f === 'lures' ? new Set(Object.values(rec.lures).flatMap(Object.keys)) : new Set(Object.keys(rec[f]));
    for (const g of gs) { inc((t[f] ??= {}), g); inc((bt[f] ??= {}), g); ((groupItems[f] ??= {})[g] ??= []).push(id); }
  }
}
// 굵은 갈래마다 걸친 유형 수 · 문항 수 — 뿌리 후보(여러 유형에 걸친 갈래)
const spread = {};
for (const [f, gs] of Object.entries(groupItems)) for (const [g, ids] of Object.entries(gs)) {
  const types = {}; for (const id of ids) inc(types, items[id].type);
  (spread[f] ??= {})[g] = { items: ids.length, types: Object.keys(types).length, by_type: types };
}
const res = { source: ['union-m1b.json', 'coarse-final.json', 'why3/why3-result.json'], items_n: Object.keys(items).length, excluded: [...HOLD2, '도표 미확인'], matrix: M, band: B, spread, items };
fs.writeFileSync(path.join(D, 'm1b-matrix.json'), JSON.stringify(res, null, 1) + '\n');

// 사람이 읽는 분포 표(난도 축 포함)
const top = (o, n = 3) => Object.entries(o ?? {}).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${k} ${v}`).join(' · ');
const L = ['# M1b 분포 — 유형 × 굵은 갈래 · 난도 축', '', `> 생성: \`node scripts/csat/method/m1b/m1b-matrix.mjs\` — 손으로 고치지 않는다. 자료: 두 조 합집합(받침 1·2 모두) ${res.items_n}문항 · 2차 예비(2023 · M2409 · 2018) · 도표 미확인 제외 · 1차 holdout 미열람. 문항 수는 「그 갈래가 한 조 이상 기록에 나온 문항」이라 칸 합이 문항 수를 넘는다.`, '', '## 굵은 갈래가 걸친 유형(뿌리 후보)', ''];
for (const [f, gs] of Object.entries(spread)) { L.push(`### ${f}`, '', '| 갈래 | 문항 | 유형 수 | 상위 유형 |', '|---|---|---|---|'); for (const [g, x] of Object.entries(gs).sort((a, b) => b[1].items - a[1].items)) L.push(`| ${g} | ${x.items} | ${x.types} | ${top(x.by_type)} |`); L.push(''); }
L.push('## 유형별 · 번호대별 (must_do · lures 상위 3)', '', '| 유형 | 번호대 | 문항 | must_do | lures |', '|---|---|---|---|---|');
for (const [t, bs] of Object.entries(B).sort()) for (const [b, x] of Object.entries(bs).sort()) L.push(`| ${t} | ${b} | ${x.items} | ${top(x.must_do)} | ${top(x.lures)} |`);
L.push('');
fs.writeFileSync(path.join(ROOT, 'docs/csat-learner/method/M1B_DISTRIBUTION.md'), L.join('\n'));
console.log(JSON.stringify({ items: res.items_n, types: Object.keys(M).length, spread: Object.fromEntries(Object.entries(spread).map(([f, gs]) => [f, Object.fromEntries(Object.entries(gs).map(([g, x]) => [g, `${x.items}/${x.types}`]))])) }));
