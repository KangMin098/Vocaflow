// scripts/csat/method/m1b/export-solve-input.mjs
// M1b 풀이조 입력 — 지문 · 발문 · 선지 · 정답만 남긴다(분석 · locus · design_intent · choice_analysis · takeaway · 유형 기본값 없음).
// 대상: item-design.json 의 657문항(1차 holdout 없음). 출력: scripts/csat/method/m1b/in/<회차>.json. 재실행 안전(덮어씀).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadItem } from '../signal-from-anchor.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const design = JSON.parse(fs.readFileSync(path.join(ROOT, 'apps/web/src/lib/csat/method/item-design.json'), 'utf8')).items;
const OUT = path.join(ROOT, 'scripts/csat/method/m1b/in');
fs.mkdirSync(OUT, { recursive: true });
const by = {}, missing = [];
for (const [id, d] of Object.entries(design)) {
  const it = loadItem(id);
  if (!it) { missing.push(id); continue; }
  const no = Number(id.split('#')[1]);
  (by[id.split('#')[0]] ??= []).push({ id, no, type_id: d.type_id, stem: it.stem ?? '', sentences: it.sentences.map((s) => ({ k: s.k, text: s.text })), choices: it.choices, answer: it.answer });
}
for (const [ex, items] of Object.entries(by)) fs.writeFileSync(path.join(OUT, `${ex}.json`), JSON.stringify({ exam: ex, items: items.sort((a, b) => a.no - b.no) }, null, 1) + '\n');
console.log(JSON.stringify({ exams: Object.keys(by).length, items: Object.values(by).flat().length, missing }));
