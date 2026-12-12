// scripts/csat/method/m4b/tally-m4b.mjs
// M4b 집계(2차 holdout 2023 · M2409 · 2018): out/<조>-<회차>.json 을 열쇠(key/ — 정답 · locus.quote)와 대어 세 잣대로 잰다.
//  ① 짚음@3 = evidence_k(최대 3) 중 하나가 근거 문장 ② 첫 근거 = evidence_k[0] 이 근거 문장 ③ 정밀도 = evidence_k 중 근거 문장 비율.
// 근거 문장 k 는 locus.quote 를 입력 문장에 대어 낸다(sentence_index 는 1부터 · 문장 나눔 다름 — M4B_DIAGNOSIS ⓔ). 도표(값 없음)는 결손으로 뺀다.
// 출력: m4b-result.json · docs/csat-learner/method/M4B_HOLDOUT2.md. 읽기만 · 재실행 안전.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const D = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(D, '../../../..');
const EX = ['2023', 'M2409', '2018'];
const A_MAIN = ['R-PURPOSE', 'R-CLAIM', 'R-GIST', 'R-TOPIC', 'R-TITLE', 'X-TITLE', 'R-IMPLY', 'R-BLANK', 'X-BLANK', 'R-SUMMARY', 'R-MOOD'];
const key = {}, input = {};
for (const e of EX) { Object.assign(key, JSON.parse(fs.readFileSync(path.join(D, 'key', `${e}.json`), 'utf8')).items); for (const it of JSON.parse(fs.readFileSync(path.join(D, 'in', `${e}.json`), 'utf8')).items) input[it.id] = it; }
const locOf = (id) => {
  const qs = [key[id].locus?.quote ?? []].flat().map((q) => String(q).replace(/[“”"…]/g, '').trim().slice(0, 30)).filter((q) => q.length >= 8);
  return [...new Set(qs.flatMap((q) => input[id].sentences.filter((s) => s.text.includes(q)).map((s) => s.k)))];
};
const defect = (id) => (input[id].type_id === 'R-CHART' ? '도표 값 없음' : /INSERT/.test(input[id].type_id) && input[id].sentences.length < 9 ? '주어진 문장 없음' : null);
const res = { defects: {}, noLoc: [], crews: {} };
for (const id of Object.keys(input)) { const d = defect(id); if (d) res.defects[id] = d; else if (!locOf(id).length) res.noLoc.push(id); }
for (const c of ['v22', 'ctrl']) {
  const T = {}; const add = (t, k, v) => { const x = (T[t] ??= { n: 0, hit3: 0, first: 0, prec: 0, correct: 0, fit: {} }); x[k] += v; };
  for (const e of EX) {
    const f = path.join(D, 'out', `${c}-${e}.json`); if (!fs.existsSync(f)) continue;
    for (const [id, r] of Object.entries(JSON.parse(fs.readFileSync(f, 'utf8')).items)) {
      if (res.defects[id] || res.noLoc.includes(id)) continue;
      const t = input[id].type_id; const loc = locOf(id); const ev = (r.evidence_k ?? []).map(Number).slice(0, 3);
      add(t, 'n', 1); add(t, 'correct', Number(r.pick) === Number(key[id].answer) ? 1 : 0);
      add(t, 'hit3', ev.some((k) => loc.includes(k)) ? 1 : 0); add(t, 'first', loc.includes(ev[0]) ? 1 : 0);
      add(t, 'prec', ev.length ? ev.filter((k) => loc.includes(k)).length / ev.length : 0);
      if (r.fit) T[t].fit[r.fit] = (T[t].fit[r.fit] ?? 0) + 1;
    }
  }
  const sum = (ts) => ts.reduce((a, x) => { for (const k of ['n', 'hit3', 'first', 'prec', 'correct']) a[k] += x[k]; for (const [f, v] of Object.entries(x.fit)) a.fit[f] = (a.fit[f] ?? 0) + v; return a; }, { n: 0, hit3: 0, first: 0, prec: 0, correct: 0, fit: {} });
  res.crews[c] = { types: T, total: sum(Object.values(T)), a_main: sum(A_MAIN.map((t) => T[t]).filter(Boolean)) };
}
const p = (a, b) => (b ? Math.round((1000 * a) / b) / 10 : null);
const v = res.crews.v22?.total, z = res.crews.ctrl?.total;
if (v && z && v.n && z.n) {
  const out = v.fit['조건 밖'] ?? 0;
  res.gate = { hit3: p(v.hit3, v.n), first: p(v.first, v.n), prec: p(v.prec, v.n), ctrl_hit3: p(z.hit3, z.n), ctrl_first: p(z.first, z.n), ctrl_prec: p(z.prec, z.n), out_pct: p(out, v.n),
    a_main_low: Object.entries(res.crews.v22.types).filter(([t, x]) => A_MAIN.includes(t) && x.n >= 4 && x.first / x.n < 0.6).map(([t, x]) => `${t} ${p(x.first, x.n)}%`) };
}
fs.writeFileSync(path.join(D, 'm4b-result.json'), JSON.stringify(res, null, 1) + '\n');
const row = (c, x) => `| ${c} | ${x.n} | ${p(x.hit3, x.n)}% | ${p(x.first, x.n)}% | ${(x.prec / x.n).toFixed(2)} | ${p(x.correct, x.n)}% | ${Object.entries(x.fit).map(([k, n]) => `${k} ${n}`).join(' · ') || '—'} |`;
const L = ['# M4b — 2차 holdout(2023 · M2409 · 2018) · 기준 v2.2', '', '> 생성: `node scripts/csat/method/m4b/tally-m4b.mjs`. 풀이조는 지문 · 발문 · 선지만 받았다. 근거 문장은 열쇠 인용문을 입력 문장에 대어 매겼다. 잣대 셋을 모두 적는다 — 어느 것을 관문으로 쓸지는 검수 판정.', '',
  `결손 제외: ${Object.entries(res.defects).map(([id, d]) => `${id}(${d})`).join(' · ') || '없음'} · 인용 대조 실패: ${res.noLoc.join(' · ') || '없음'}`, '',
  '## 합계', '', '| 조 | 문항 | 짚음@3 | 첫 근거 | 정밀도 | 답 일치 | fit |', '|---|---|---|---|---|---|---|'];
for (const [c, x] of Object.entries(res.crews)) if (x.total.n) L.push(row(c, x.total));
L.push('', '## A 갈래 본 유형 합', '', '| 조 | 문항 | 짚음@3 | 첫 근거 | 정밀도 | 답 일치 | fit |', '|---|---|---|---|---|---|---|');
for (const [c, x] of Object.entries(res.crews)) if (x.a_main.n) L.push(row(c, x.a_main));
L.push('', '## 유형별 (v22 / ctrl · 첫 근거)', '', '| 유형 | 문항 | 첫 근거 v22 | 첫 근거 ctrl | v22 fit |', '|---|---|---|---|---|');
for (const t of Object.keys(res.crews.v22?.types ?? {}).sort()) { const a = res.crews.v22.types[t], b = res.crews.ctrl?.types[t]; L.push(`| ${t} | ${a.n} | ${p(a.first, a.n)}% | ${b ? `${p(b.first, b.n)}%` : '—'} | ${Object.entries(a.fit).map(([k, n]) => `${k} ${n}`).join(' · ')} |`); }
L.push('', `관문 M4b 수치(판정은 검수): ${JSON.stringify(res.gate ?? {})}`, '');
fs.writeFileSync(path.join(ROOT, 'docs/csat-learner/method/M4B_HOLDOUT2.md'), L.join('\n'));
console.log(JSON.stringify({ gate: res.gate, defects: Object.keys(res.defects).length, noLoc: res.noLoc.length }));
