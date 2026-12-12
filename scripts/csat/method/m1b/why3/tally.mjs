// scripts/csat/method/m1b/why3/tally.mjs
// why 갈림 120건 제3 판정 집계(INBOX 14:55 4항): 둘 다 유효 비율 · 무효 why 를 조(A/B)로 되돌려 적는다(key.json). 재실행 안전.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const D = path.dirname(fileURLToPath(import.meta.url));
const key = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(D, 'key.json'), 'utf8')).map((k) => [k.n, k]));
const q = Object.fromEntries([1, 2, 3, 4, 5, 6].flatMap((c) => JSON.parse(fs.readFileSync(path.join(D, `chunk-${c}.json`), 'utf8'))).map((x) => [x.n, x]));
const rows = [1, 2, 3, 4, 5, 6].flatMap((c) => JSON.parse(fs.readFileSync(path.join(D, `chunk-${c}.out.json`), 'utf8')));
let both = 0; const invalid = []; const byType = {};
for (const r of rows) {
  const t = q[r.n].type; const s = (byType[t] ??= { n: 0, both: 0 }); s.n++;
  const ok = r.X === 'valid' && r.Y === 'valid'; if (ok) { both++; s.both++; }
  for (const side of ['X', 'Y']) if (r[side] !== 'valid') invalid.push({ n: r.n, item: r.item, option: r.option, type: t, crew: key[r.n][side], reason: r[`${side}_reason`] });
}
const pct = Math.round((1000 * both) / rows.length) / 10;
const res = { sample: rows.length, both_valid: both, both_valid_pct: pct, threshold: 85, verdict: pct >= 85 ? '482건 전체를 「지우는 길이 둘 이상인 선지」로 싣는다 · 무효 why 는 그 조 기록에서 지운다' : '무효가 몰린 유형에 풀이조 한 조 추가', by_type: byType, invalid, asks: rows.map((r) => ({ n: r.n, item: r.item, option: r.option, ask: r.ask })) };
fs.writeFileSync(path.join(D, 'why3-result.json'), JSON.stringify(res, null, 1) + '\n');
console.log(JSON.stringify({ sample: res.sample, both_valid: both, pct, verdict: res.verdict, invalid: invalid.map((i) => `${i.item}/${i.option} ${i.crew}`) }));
