// scripts/csat/method/m4/tally-m4.mjs
// M4 집계: 풀이조(v2 · v1 · ctrl) 출력(out/)을 채점 열쇠(key/ — 정답 · locus.sentence_index)와 대어 유형별 표를 낸다.
// 근거 자리 짚음 = 조의 evidence_k ∪ steps[].k 가 locus.sentence_index 와 하나 이상 겹침. 오답 다 거름 = 고른 답 뺀 네 선지 caught 모두 true.
// 입력 결손(도표 수치 없음 · 삽입 주어진 문장 없음)은 따로 떼어 「새 꼴」 비율 분모에서 뺀다. 출력: m4-result.json · docs/csat-learner/method/M4_HOLDOUT.md. 재실행 안전.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const D = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(D, '../../../..');
const EX = ['2026', 'M2706', 'M2609', '2019', 'M2106'];
const key = {}, input = {};
for (const e of EX) { Object.assign(key, JSON.parse(fs.readFileSync(path.join(D, 'key', `${e}.json`), 'utf8')).items); for (const it of JSON.parse(fs.readFileSync(path.join(D, 'in', `${e}.json`), 'utf8')).items) input[it.id] = it; }
const defect = (id) => { const it = input[id]; if (it.type_id === 'R-CHART') return '도표 수치 없음'; if (/INSERT/.test(it.type_id) && it.sentences.length < 9) return '주어진 문장 없음'; return null; };
const crews = ['v2', 'v21', 'v1', 'ctrl'];
const res = { n: Object.keys(input).length, defects: {}, crews: {} };
for (const id of Object.keys(input)) { const d = defect(id); if (d) res.defects[id] = d; }
for (const c of crews) {
  const T = {}; const fails = [];
  for (const e of EX) {
    const f = path.join(D, 'out', `${c}-${e}.json`); if (!fs.existsSync(f)) continue;
    for (const [id, r] of Object.entries(JSON.parse(fs.readFileSync(f, 'utf8')).items)) {
      const k = key[id]; const t = input[id].type_id; const x = (T[t] ??= { n: 0, defect: 0, correct: 0, evid: 0, allLures: 0, prec: 0, noLoc: 0, fit: {} });
      x.n++; if (res.defects[id]) { x.defect++; continue; }
      if (Number(r.pick) === Number(k.answer)) x.correct++;
      // 열쇠 locus.sentence_index 는 1부터 · 다른 문장 나눔이 섞여 있다(M4B_DIAGNOSIS ⓔ) → locus.quote 를 입력 문장에 대어 0부터 k 로 바꾼다.
      const qs = [k.locus?.quote ?? []].flat().map((q) => String(q).replace(/[“”"…]/g, '').trim().slice(0, 30)).filter((q) => q.length >= 8);
      const loc = [...new Set(qs.flatMap((q) => input[id].sentences.filter((s) => s.text.includes(q)).map((s) => s.k)))];
      if (!loc.length) x.noLoc = (x.noLoc ?? 0) + 1;
      const ev = [...new Set((r.evidence_k ?? []).map(Number))];
      if (loc.some((s) => ev.includes(s))) x.evid++;
      x.prec = (x.prec ?? 0) + (ev.length ? ev.filter((s) => loc.includes(s)).length / ev.length : 0);
      const ls = Object.entries(r.lures ?? {}).filter(([o]) => Number(o) !== Number(r.pick));
      if (ls.length >= 4 && ls.every(([, v]) => v.caught)) x.allLures++;
      if (r.fit) { x.fit[r.fit] = (x.fit[r.fit] ?? 0) + 1; if (r.fit !== '통함') fails.push({ id, type: t, fit: r.fit, why: r.why }); }
    }
  }
  const sum = Object.values(T).reduce((a, x) => { for (const k of ['n', 'defect', 'correct', 'evid', 'allLures', 'prec', 'noLoc']) a[k] += x[k] ?? 0; for (const [f, v] of Object.entries(x.fit)) a.fit[f] = (a.fit[f] ?? 0) + v; return a; }, { n: 0, defect: 0, correct: 0, evid: 0, allLures: 0, prec: 0, noLoc: 0, fit: {} });
  res.crews[c] = { types: T, total: sum, fails };
}
const v2 = res.crews.v2.total; const valid = v2.n - v2.defect;
res.gate = { new_form: v2.fit['새 꼴'] ?? 0, valid, pct: Math.round((1000 * (v2.fit['새 꼴'] ?? 0)) / valid) / 10, pass: (v2.fit['새 꼴'] ?? 0) / valid <= 0.1 };
fs.writeFileSync(path.join(D, 'm4-result.json'), JSON.stringify(res, null, 1) + '\n');

const pc = (a, b) => (b ? `${Math.round((100 * a) / b)}%` : '—');
const L = ['# M4 — 안 본 시험(holdout)으로 검증', '', '> 생성: `node scripts/csat/method/m4/tally-m4.mjs` — 손으로 고치지 않는다. 1차 holdout 5회차 ' + res.n + '문항(2026 은 원천 6문항). 풀이조는 지문 · 발문 · 선지만 받았다(정답 · 분석 없음). 채점은 리드가 열쇠(정답 · 분석 근거 문장)로 했다.', '',
  `## 관문 M4: 「새 꼴」 ${res.gate.new_form}/${res.gate.valid} = ${res.gate.pct}% → **${res.gate.pass ? '통과' : '미통과'}** (기준 10% 이하 · 입력 결손 ${Object.keys(res.defects).length}문항 제외)`, '',
  '## 입력 결손(분모에서 뺌)', '', ...Object.entries(res.defects).map(([id, d]) => `- ${id} — ${d}`), '',
  '> 도표 5문항 재풀이(`out/v2-chart.json` · `out/ctrl-chart.json`, DB `csat_item_chart_data` 값): 조회 때 행의 선지별 참/거짓 칸이 함께 보여 **맹검이 아니다** — 수치 대조 기록으로만 두고 이 표와 관문에 넣지 않는다.', '',
  '## 조별 합계', '', '| 조 | 유효 문항 | 근거 짚음(evidence_k · 인용 대조) | 정밀도 | 오답 넷 다 거름 | 답 일치 | fit |', '|---|---|---|---|---|---|---|'];
for (const c of crews) { const t = res.crews[c].total; const v = t.n - t.defect; L.push(`| ${c} | ${v} | ${pc(t.evid, v)} | ${(t.prec / v).toFixed(2)} | ${pc(t.allLures, v)} | ${pc(t.correct, v)} | ${Object.entries(t.fit).map(([k, n]) => `${k} ${n}`).join(' · ') || '—'} |`); }
L.push('', '> 주의: v1 · 대조조는 오답 물음을 문항마다 따로 적지 않고 같은 문구로 일괄 채웠다 — 「오답 넷 다 거름」과 v1 의 fit 은 비교 근거로 약하다. 비교는 근거 자리 짚음 · 답 일치로 본다. 답 일치는 기준 검증용 내부 수치(학습자 화면 비노출).', '',
  '## 유형별 (유효 문항 기준 · v2 / v1 / ctrl)', '', '| 유형 | 문항 | 근거 짚음 v2/v1/ctrl | 오답 다 거름 v2 | 답 일치 v2/v1/ctrl | v2 fit |', '|---|---|---|---|---|---|');
for (const t of Object.keys(res.crews.v2.types).sort()) {
  const g = (c) => res.crews[c].types[t] ?? { n: 0, defect: 0, evid: 0, correct: 0, allLures: 0, fit: {} }; const a = g('v2'), b = g('v1'), z = g('ctrl'); const v = (x) => x.n - x.defect;
  L.push(`| ${t} | ${a.n}${a.defect ? ` (결손 ${a.defect})` : ''} | ${pc(a.evid, v(a))} / ${pc(b.evid, v(b))} / ${pc(z.evid, v(z))} | ${pc(a.allLures, v(a))} | ${pc(a.correct, v(a))} / ${pc(b.correct, v(b))} / ${pc(z.correct, v(z))} | ${Object.entries(a.fit).map(([k, n]) => `${k} ${n}`).join(' · ')} |`);
}
L.push('', '## v2 가 「통함」이 아닌 문항(결손 제외)', '', '| id | 유형 | fit | 사유 |', '|---|---|---|---|', ...res.crews.v2.fails.filter((f) => !res.defects[f.id]).map((f) => `| ${f.id} | ${f.type} | ${f.fit} | ${String(f.why ?? '').replace(/\|/g, '/').slice(0, 140)} |`), '');
fs.writeFileSync(path.join(ROOT, 'docs/csat-learner/method/M4_HOLDOUT.md'), L.join('\n'));
console.log(JSON.stringify({ gate: res.gate, defects: Object.keys(res.defects).length, totals: Object.fromEntries(crews.map((c) => [c, res.crews[c].total])) }));
