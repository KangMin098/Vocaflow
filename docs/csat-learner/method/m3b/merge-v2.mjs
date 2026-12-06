// docs/csat-learner/method/m3b/merge-v2.mjs
// 기준조 g1~g5(criteria-g*.json)를 criteria-v2.json 하나로 합친다. 칸 이름 통일: 꼴 밖 칸(two_path · note 등)은 extra 아래로 옮긴다.
// 검사: 26유형 · holdout 회차 id 0건. 읽기만(입력) · 재실행 안전. 실행: node docs/csat-learner/method/m3b/merge-v2.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const D = path.dirname(fileURLToPath(import.meta.url));
const KEYS = ['n', 'essence', 'entry', 'method', 'conditions', 'neighbor', 'lure_questions', 'roots', 'branch', 'v1', 'why_changed', 'weak'];
const HOLD = ['2026', 'M2706', 'M2609', '2019', 'M2106', '2023', 'M2409', '2018'];
const out = { _meta: { source: [], keys: KEYS, note: '꼴 밖 칸은 extra 에 둔다' }, types: {} };
for (const g of ['g1', 'g2', 'g3', 'g4', 'g5']) {
  const f = `criteria-${g}.json`; const j = JSON.parse(fs.readFileSync(path.join(D, f), 'utf8')); out._meta.source.push(f);
  const types = j.types ?? j;
  for (const [t, v] of Object.entries(types)) {
    if (t.startsWith('_')) continue;
    if (out.types[t]) throw new Error(`중복 유형 ${t}`);
    const rec = { group: g }; const extra = {};
    for (const [k, x] of Object.entries(v)) (KEYS.includes(k) ? (rec[k] = x) : (extra[k] = x));
    for (const k of KEYS) if (!(k in rec)) throw new Error(`${t} 에 ${k} 없음`);
    if (Object.keys(extra).length) rec.extra = extra;
    out.types[t] = rec;
  }
}
const n = Object.keys(out.types).length;
if (n !== 26) throw new Error(`유형 수 ${n} ≠ 26`);
const s = JSON.stringify(out);
const leak = HOLD.filter((h) => new RegExp(`"${h}#`).test(s) || s.includes(`"${h}#`) || s.includes(` ${h}#`) || s.includes(`(${h}#`));
if (leak.length) throw new Error(`holdout id 발견: ${leak}`);
fs.writeFileSync(path.join(D, '..', 'criteria-v2.json'), JSON.stringify(out, null, 1) + '\n');
console.log(JSON.stringify({ types: n, extra: Object.entries(out.types).filter(([, v]) => v.extra).map(([t]) => t) }));
