// scripts/csat/method/m4/export-holdout.mjs
// M4 입력: 1차 holdout 5회차(2026 · M2706 · M2609 · 2019 · M2106)를 풀이조용(지문 · 발문 · 선지 · 유형만, 정답 · 분석 없음)과
// 채점 열쇠(정답 · locus · choice_analysis — 리드 대조 전용, 풀이조에 주지 않음)로 나눈다. 재실행 안전(덮어씀). 내용은 출력하지 않는다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const D = path.dirname(fileURLToPath(import.meta.url));
const DRAIN = path.resolve(D, '../../bundle-drain');
const EX = ['2026', 'M2706', 'M2609', '2019', 'M2106'];
fs.mkdirSync(path.join(D, 'in'), { recursive: true }); fs.mkdirSync(path.join(D, 'key'), { recursive: true });
const sum = {};
for (const ex of EX) {
  const seen = new Map();
  for (const p of [path.join(DRAIN, ex, 'input.json'), path.join(DRAIN, ex, 'crew-a', 'input.json'), path.join(DRAIN, ex, 'crew-s', 'input.json'), path.join(DRAIN, 'fast', ex, 'input.json')]) {
    if (!fs.existsSync(p)) continue;
    for (const it of JSON.parse(fs.readFileSync(p, 'utf8')).items ?? []) if (it?.sentences?.length && !seen.has(it.id)) seen.set(it.id, it);
  }
  const items = [...seen.values()].sort((a, b) => Number(a.id.split('#')[1]) - Number(b.id.split('#')[1]));
  fs.writeFileSync(path.join(D, 'in', `${ex}.json`), JSON.stringify({ exam: ex, items: items.map((it) => ({ id: it.id, no: Number(it.id.split('#')[1]), type_id: it.type_id, stem: it.stem ?? '', sentences: it.sentences.map((s) => ({ k: s.k, text: s.text })), choices: it.choices })) }, null, 1) + '\n');
  fs.writeFileSync(path.join(D, 'key', `${ex}.json`), JSON.stringify({ exam: ex, items: Object.fromEntries(items.map((it) => [it.id, { type_id: it.type_id, answer: it.answer, locus: it.locus ?? null, choice_analysis: it.choice_analysis ?? null }])) }, null, 1) + '\n');
  sum[ex] = items.length;
}
console.log(JSON.stringify(sum));
