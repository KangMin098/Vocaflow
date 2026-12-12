// scripts/csat/method/m1b/why3/make-sample.mjs
// INBOX 14:55 4항: 두 조 why 가 다른 482건(v3-analysis class_c_items)에서 무작위 120건을 뽑아 제3 판정조 청크(20건씩)로 낸다.
// 판정조는 조 이름을 모르게 두 why 를 X/Y 로 섞는다. 고정 씨앗이라 재실행해도 같은 표본(재실행 안전).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const D = path.dirname(fileURLToPath(import.meta.url));
const all = JSON.parse(fs.readFileSync(path.join(D, '../v3-analysis.json'), 'utf8')).class_c_items;
let s = 20261206; const rnd = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
const idx = all.map((_, i) => i); for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
const pick = idx.slice(0, 120).map((i) => all[i]);
const key = [];
pick.forEach((c, n) => { const swap = rnd() < 0.5; key.push({ n, item: c.item, option: c.option, X: swap ? 'B' : 'A', Y: swap ? 'A' : 'B' });
  c._q = { n, item: c.item, type: c.type, option: c.option, why_X: swap ? c.why_B : c.why_A, why_Y: swap ? c.why_A : c.why_B }; });
for (let k = 0; k < 6; k++) fs.writeFileSync(path.join(D, `chunk-${k + 1}.json`), JSON.stringify(pick.slice(k * 20, k * 20 + 20).map((c) => c._q), null, 1) + '\n');
fs.writeFileSync(path.join(D, 'key.json'), JSON.stringify(key, null, 1) + '\n');
console.log(JSON.stringify({ pool: all.length, sample: pick.length, by_type: pick.reduce((m, c) => ((m[c.type] = (m[c.type] ?? 0) + 1), m), {}) }));
