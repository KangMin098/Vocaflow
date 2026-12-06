// scripts/csat/method/m5/tally-fit.mjs
// M5 적합도 전수 집계: fit/<회차>.json 을 합쳐 유형별 · 회차별 분포를 내고, 다시 볼 문항(도표 값 없음 · 삽입 주어진 문장 의심 · 조원 표시 경계)을 표시한다.
// 출력: fit-all.json · docs/csat-learner/method/M5_FIT.md. 읽기만 · 재실행 안전.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const D = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(D, '../../../..');
const CF = new Set(fs.readdirSync(path.join(D, '../m4/chart-fill')).filter((f) => f.endsWith('.json')).map((f) => f.replace('.json', '').replace('_', '#')));
const REVIEW = { 'M2209#38': '주어진 문장 미확인 추정', 'M2209#39': '주어진 문장 미확인 추정', 'M2109#30': '기준 조건 예시인데 통함 판정', 'M2006#34': '조건/통함 경계' };
const all = {}; const byType = {}; const byExam = {}; const recheck = [];
for (const f of fs.readdirSync(path.join(D, 'fit')).filter((x) => x.endsWith('.json')).sort()) {
  const j = JSON.parse(fs.readFileSync(path.join(D, 'fit', f), 'utf8')); const ex = j.exam;
  for (const [id, r] of Object.entries(j.items)) {
    all[id] = r; const t = r.type;
    ((byType[t] ??= {})[r.fit] = (byType[t][r.fit] ?? 0) + 1); ((byExam[ex] ??= {})[r.fit] = (byExam[ex][r.fit] ?? 0) + 1);
    if (t === 'R-CHART' && !CF.has(id)) recheck.push({ id, why: '도표 값 없음 — 판정 보류' });
    if (REVIEW[id]) recheck.push({ id, why: REVIEW[id] });
    if (r.fit !== '통함' && !r.lecture_note) recheck.push({ id, why: 'lecture_note 비어 있음' });
  }
}
const tot = Object.values(all).reduce((a, r) => ((a[r.fit] = (a[r.fit] ?? 0) + 1), a), {});
const res = { n: Object.keys(all).length, target: 802, total: tot, byType, byExam, recheck, note: 'steps_k 는 일부 조가 정답 근거 문장을 걸음 수대로 나눠 넣었다 — 걸음별 짚기 근거로 쓰지 않는다.', items: all };
fs.writeFileSync(path.join(D, 'fit-all.json'), JSON.stringify(res, null, 1) + '\n');
const row = (o) => ['통함', '조건 밖', '안 통함'].map((k) => o[k] ?? 0).join(' / ');
const L = ['# M5 적합도 전수 — 기준 v2.1', '', `> 생성: \`node scripts/csat/method/m5/tally-fit.mjs\`. 판정 ${res.n}문항(목표 802 — 입력 자료에 있는 문항 전부 · 차이 ${802 - res.n}는 원천 입력 미보유). 통함 / 조건 밖 / 안 통함 = **${row(tot)}**.`, '', '> 한계: 조 8개가 회차를 나눠 한 번씩 판정(독립 재판정 없음). `steps_k` 는 걸음별 짚기 근거로 쓰지 않는다. 일부 조는 조건 칸 예시 id 로 「조건 밖」을 매겼을 수 있다.', '',
  '## 다시 볼 문항', '', ...recheck.map((r) => `- ${r.id} — ${r.why}`), '', '## 유형별 (통함 / 조건 밖 / 안 통함)', '', '| 유형 | 분포 |', '|---|---|', ...Object.entries(byType).sort().map(([t, o]) => `| ${t} | ${row(o)} |`), '', '## 회차별', '', '| 회차 | 분포 |', '|---|---|', ...Object.entries(byExam).sort().map(([e, o]) => `| ${e} | ${row(o)} |`), ''];
fs.writeFileSync(path.join(ROOT, 'docs/csat-learner/method/M5_FIT.md'), L.join('\n'));
console.log(JSON.stringify({ n: res.n, tot, recheck: recheck.length }));
