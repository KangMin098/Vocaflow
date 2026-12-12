// scripts/csat/method/m1b/coarse-finalize.mjs
// coarse-lead.json(리드 묶음) → coarse-final.json. INBOX 14:55 2항 출발 제안대로 이음 오답 한 갈래를 셋(받을 말 없음 · 차례 거꾸로 · 덩이 가름)으로 나누고,
// 무관 유형의 「남은 고리 유지 확인」은 오답이 아니므로 관문 밖 갈래로 둔다. 리드 ↔ 독립(coarse-indep.json) 대조값을 함께 적는다. 재실행 안전.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const D = path.dirname(fileURLToPath(import.meta.url));
const L = JSON.parse(fs.readFileSync(path.join(D, 'coarse-lead.json'), 'utf8'));
const I = JSON.parse(fs.readFileSync(path.join(D, 'coarse-indep.json'), 'utf8'));
const link = L.lures['고리 끊고 차례 어긋내기'].words;
const ORDER = ['앞뒤 자리 맞바꿈', '논리 순서 거꾸로', '응답이 질문보다 앞', '전환·결론이 너무 이름', '이미 지나간 단계에 늦게 옴', '시간 표지 어긋남', '연대·생애 단계 거꾸로', '계기보다 반응이 앞', '진행 단계 거꾸로'];
const CHUNK = ['도입·중간 덩이 건너뜀', '이어질 덩이가 갈라짐', '내용 덩이를 가름'];
const out = structuredClone(L);
delete out.lures['고리 끊고 차례 어긋내기'];
out.lures['받을 말 없이 잇기'] = { def: '지시어 · 한정 명사구 · 대명사 · 연결사 · 짝 구문이 받을 말이 그 자리 앞에 없거나 방향이 어긋나게 이었다', words: link.filter((w) => !ORDER.includes(w) && !CHUNK.includes(w)) };
out.lures['차례 거꾸로 놓기'] = { def: '시간 · 단계 · 논리 · 문답 차례를 거꾸로 놓았다', words: link.filter((w) => ORDER.includes(w)) };
out.lures['덩이 가르기'] = { def: '이어져야 할 내용 덩이를 가르거나 건너뛰었다', words: link.filter((w) => CHUNK.includes(w)) };
const keep = out.lures['남은 고리 유지 확인하기']; delete out.lures['남은 고리 유지 확인하기'];
out.lures['흐름에 남는 고리(관문 밖)'] = { ...keep, def: '무관 유형에서 흐름에 남는 문장의 고리 — 오답 방식이 아니다(관문 밖)' };
// 검사: 모든 이음 낱말이 정확히 한 번
const all = Object.values(out.lures).flatMap((x) => x.words); const dup = all.filter((w, i) => all.indexOf(w) !== i);
if (dup.length || all.length !== Object.values(L.lures).flatMap((x) => x.words).length) throw new Error('lures 매핑 오류');
// 리드 ↔ 독립 대조(쌍 단위): 같은 판단 비율 · 리드가 한데 묶은 쌍을 독립도 묶은 비율
const map = (o) => Object.fromEntries(Object.entries(o).flatMap(([g, x]) => x.words.map((w) => [w, g])));
const cmp = {};
for (const f of ['must_do', 'how', 'lures', 'signal']) { const A = map(out[f]), B = map(I[f]); const ws = Object.keys(A).filter((w) => B[w]); let ag = 0, n = 0, t = 0, tb = 0;
  for (let i = 0; i < ws.length; i++) for (let j = i + 1; j < ws.length; j++) { const x = A[ws[i]] === A[ws[j]], y = B[ws[i]] === B[ws[j]]; n++; if (x === y) ag++; if (x) { t++; if (y) tb++; } }
  cmp[f] = { pair_agree: Math.round((1000 * ag) / n) / 10, lead_together_also_indep: Math.round((1000 * tb) / t) / 10, groups: Object.keys(out[f]).length, indep_groups: Object.keys(I[f]).length }; }
out._meta = { from: 'coarse-lead.json', changes: ['lures 이음 한 갈래 → 받을 말 없이 잇기 · 차례 거꾸로 놓기 · 덩이 가르기(INBOX 14:55 2항)', '남은 고리 유지 확인 → 관문 밖'], excluded_groups: { lures: ['참 진술(관문 밖)', '흐름에 남는 고리(관문 밖)'] }, lead_vs_indep: cmp };
fs.writeFileSync(path.join(D, 'coarse-final.json'), JSON.stringify(out, null, 1) + '\n');
console.log(JSON.stringify(cmp));
