// scripts/csat/method/apply-signal4.mjs
// signal4/<E>.json 의 기준 문장(anchor_k)으로 signal 을 계산해 design/<E>.json 의 evidence.signal 에 적는다(재실행 안전).
// 원자료에 지문이 없는 문항은 signal4 의 기존 라벨을 둔다. 실행: node scripts/csat/method/apply-signal4.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { signalOf, loadItem } from './signal-from-anchor.mjs';

const M = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../apps/web/src/lib/csat/method');
let changed = 0, kept = 0, n = 0;
for (const f of fs.readdirSync(path.join(M, 'signal4'))) {
  const s4 = JSON.parse(fs.readFileSync(path.join(M, 'signal4', f), 'utf8'));
  const dp = path.join(M, 'design', f);
  const d = JSON.parse(fs.readFileSync(dp, 'utf8'));
  for (const [id, a] of Object.entries(s4)) {
    if (!d[id]) continue; n++;
    const it = loadItem(id);
    const sig = (it && signalOf(it, a.anchor_k).signal) || a.signal;
    if (!(it && signalOf(it, a.anchor_k).signal)) kept++;
    if (d[id].evidence.signal !== sig) { d[id].evidence.signal = sig; changed++; }
  }
  // 파일마다 원래 들여쓰기 · 줄바꿈을 지킨다(값 외의 변경을 만들지 않는다).
  const raw = fs.readFileSync(dp, 'utf8');
  const ind = raw.match(/^\{\r?\n( +)/)?.[1].length ?? 1;
  const eol = raw.includes('\r\n') ? '\r\n' : '\n';
  const oneLine = /^\{\r?\n +"[^"]+": \{"/.test(raw); // 문항 하나를 한 줄에 적은 파일
  const body = oneLine
    ? '{\n' + Object.entries(d).map(([k, v]) => `${' '.repeat(ind)}${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n') + '\n}'
    : JSON.stringify(d, null, ind);
  fs.writeFileSync(dp, body.replace(/\n/g, eol) + (raw.endsWith('\n') ? eol : ''));
}
console.log(JSON.stringify({ n, changed, kept_no_text: kept }));
