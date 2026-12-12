// scripts/csat/method/m4c/tally-m4c.mjs
// M4c 약한 풀이자(Haiku) 대리 측정: crit(기준 v2.2 받음) / plain(안 받음) 출력을 열쇠와 대어 유형별 답 일치 · 첫 근거 짚음 · 오답 이유가 기준 물음과 같은 비율을 낸다.
// 1차 holdout(2026 · M2706 · M2609 · 2019 · M2106) = 주, 2차(2023 · M2409 · 2018) = 참고(오염 · HOLDOUT.md). 도표 · 주어진 문장 없는 삽입은 결손으로 뺀다.
// 관문(16:05): crit 의 답 일치가 plain 보다 낮아진 유형(1차 기준) → 그 유형 기준을 다시 본다. 출력: m4c-result.json · docs/csat-learner/method/M4C_WEAK_SOLVER.md. 읽기만 · 재실행 안전.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const D = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(D, '../../../..');
const SETS = { primary: { ex: ['2026', 'M2706', 'M2609', '2019', 'M2106'], dir: '../m4' }, reference: { ex: ['2023', 'M2409', '2018'], dir: '../m4b' } };
const C = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/csat-learner/method/criteria-v2.2.json'), 'utf8'));
const CT = C.types ?? C; const SIB = { 'R-BLANK2': 'R-BLANK', 'R-CHART': 'R-NOTICE', 'R-REFER': 'X-REFER' };
const asks = (t) => { const x = CT[t] ?? CT[SIB[t]]; return (x?.lure_questions ?? []).map((q) => String(q.ask).replace(/\s/g, '').slice(0, 12)); };
const res = { sets: {} };
for (const [name, s] of Object.entries(SETS)) {
  const key = {}, input = {};
  for (const e of s.ex) { Object.assign(key, JSON.parse(fs.readFileSync(path.join(D, s.dir, 'key', `${e}.json`), 'utf8')).items); for (const it of JSON.parse(fs.readFileSync(path.join(D, s.dir, 'in', `${e}.json`), 'utf8')).items) input[it.id] = it; }
  const locOf = (id) => { const qs = [key[id].locus?.quote ?? []].flat().map((q) => String(q).replace(/[“”"…]/g, '').trim().slice(0, 30)).filter((q) => q.length >= 8); return [...new Set(qs.flatMap((q) => input[id].sentences.filter((x) => x.text.includes(q)).map((x) => x.k)))]; };
  const bad = (id) => input[id].type_id === 'R-CHART' || (/INSERT/.test(input[id].type_id) && input[id].sentences.length < 9);
  const T = {};
  for (const c of ['crit', 'plain']) for (const e of s.ex) {
    const f = path.join(D, 'out', `${c}-${e}.json`); if (!fs.existsSync(f)) continue;
    for (const [id, r] of Object.entries(JSON.parse(fs.readFileSync(f, 'utf8')).items)) {
      if (!input[id] || bad(id)) continue; const t = input[id].type_id; const loc = locOf(id);
      const x = ((T[t] ??= {})[c] ??= { n: 0, correct: 0, first: 0, locN: 0, askSame: 0, lures: 0 });
      x.n++; if (Number(r.pick) === Number(key[id].answer)) x.correct++;
      if (loc.length) { x.locN++; if (loc.includes(Number((r.evidence_k ?? [])[0]))) x.first++; }
      const A = asks(t);
      for (const [o, why] of Object.entries(r.lures ?? {})) { if (Number(o) === Number(r.pick)) continue; x.lures++; const w = String(why).replace(/\s/g, ''); if (A.some((a) => a && w.includes(a))) x.askSame++; }
    }
  }
  res.sets[name] = T;
}
const p = (a, b) => (b ? Math.round((1000 * a) / b) / 10 : null);
const P = res.sets.primary; res.gate_flag = Object.entries(P).filter(([, v]) => v.crit && v.plain && v.crit.correct / v.crit.n < v.plain.correct / v.plain.n).map(([t, v]) => ({ type: t, crit: p(v.crit.correct, v.crit.n), plain: p(v.plain.correct, v.plain.n), n: v.crit.n }));
fs.writeFileSync(path.join(D, 'm4c-result.json'), JSON.stringify(res, null, 1) + '\n');
const tot = (T, c) => Object.values(T).reduce((a, v) => { const x = v[c]; if (x) for (const k of Object.keys(a)) a[k] += x[k]; return a; }, { n: 0, correct: 0, first: 0, locN: 0, askSame: 0, lures: 0 });
const L = ['# M4c — 약한 풀이자(Haiku 5.5) 대리 측정 · 기준 v2.2', '', '> 생성: `node scripts/csat/method/m4c/tally-m4c.mjs`. **학습 효과 측정이 아니다** — 「덜 읽는 풀이자에게 기준이 방향을 주는가」의 대리 신호다. crit = 기준 v2.2 를 받은 조 · plain = 안 받은 조. 1차 holdout 이 주 자료, 2차는 오염(HOLDOUT.md)이라 참고. 도표 · 주어진 문장 없는 삽입 제외. 「물음 같음」 = 오답 이유가 그 유형 기준 물음(lure_questions)과 같은 말로 시작하는 비율(crit 은 기준을 받았으니 높은 게 당연 — plain 에서 저절로 같은 물음이 나오는지를 본다).', ''];
for (const [name, T] of Object.entries(res.sets)) {
  L.push(`## ${name === 'primary' ? '1차 holdout (주)' : '2차 holdout (참고)'}`, '', '| 조 | 문항 | 답 일치 | 첫 근거 | 물음 같음 |', '|---|---|---|---|---|');
  for (const c of ['crit', 'plain']) { const x = tot(T, c); L.push(`| ${c} | ${x.n} | ${p(x.correct, x.n)}% | ${p(x.first, x.locN)}% | ${p(x.askSame, x.lures)}% |`); }
  L.push('', '| 유형 | 문항 | 답 일치 crit / plain | 첫 근거 crit / plain |', '|---|---|---|---|');
  for (const [t, v] of Object.entries(T).sort()) L.push(`| ${t} | ${v.crit?.n ?? 0} | ${p(v.crit?.correct ?? 0, v.crit?.n)}% / ${p(v.plain?.correct ?? 0, v.plain?.n)}% | ${p(v.crit?.first ?? 0, v.crit?.locN)}% / ${p(v.plain?.first ?? 0, v.plain?.locN)}% |`);
  L.push('');
}
L.push('## 관문 — 기준을 받은 조의 답 일치가 낮아진 유형(1차)', '', ...(res.gate_flag.length ? res.gate_flag.map((g) => `- ${g.type}: crit ${g.crit}% < plain ${g.plain}% (n ${g.n}) → 기준 다시 본다`) : ['- 없음']), '');
fs.writeFileSync(path.join(ROOT, 'docs/csat-learner/method/M4C_WEAK_SOLVER.md'), L.join('\n'));
console.log(JSON.stringify({ flag: res.gate_flag, p_crit: tot(P, 'crit'), p_plain: tot(P, 'plain') }));
