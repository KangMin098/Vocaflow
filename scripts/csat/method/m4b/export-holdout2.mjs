// scripts/csat/method/m4b/export-holdout2.mjs
// M4b 입력: 2차 holdout(2023 · M2409 · 2018)을 풀이조용(지문 · 발문 · 선지 · 유형, 정답 없음)과 열쇠(정답 · locus — 리드 전용)로 나눈다.
// 원천: m1b/in(지문 · 정답) + bundle-drain input(locus). 내용은 출력하지 않는다. 재실행 안전.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const D = path.dirname(fileURLToPath(import.meta.url));
const IN = path.resolve(D, '../m1b/in');
const DRAIN = path.resolve(D, '../../bundle-drain');
const EX = ['2023', 'M2409', '2018'];
fs.mkdirSync(path.join(D, 'in'), { recursive: true }); fs.mkdirSync(path.join(D, 'key'), { recursive: true });
const sum = {};
for (const ex of EX) {
  const src = JSON.parse(fs.readFileSync(path.join(IN, `${ex}.json`), 'utf8')).items;
  const loc = {};
  for (const p of [path.join(DRAIN, ex, 'input.json'), path.join(DRAIN, ex, 'src', 'input.json'), path.join(DRAIN, 'fast', ex, 'input.json')]) {
    if (!fs.existsSync(p)) continue;
    for (const it of JSON.parse(fs.readFileSync(p, 'utf8')).items ?? []) if (it.locus && !loc[it.id]) loc[it.id] = it.locus;
  }
  fs.writeFileSync(path.join(D, 'in', `${ex}.json`), JSON.stringify({ exam: ex, items: src.map(({ answer, ...r }) => r) }, null, 1) + '\n');
  fs.writeFileSync(path.join(D, 'key', `${ex}.json`), JSON.stringify({ exam: ex, items: Object.fromEntries(src.map((it) => [it.id, { type_id: it.type_id, answer: it.answer, locus: loc[it.id] ?? null }])) }, null, 1) + '\n');
  sum[ex] = { items: src.length, locus: src.filter((it) => loc[it.id]).length };
}
console.log(JSON.stringify(sum));
