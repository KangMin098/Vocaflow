// scripts/csat/method/m1-merge-gate.mjs
// [주의] 이 스크립트가 M1_DISTRIBUTION.md 를 다시 쓰면 강등 표기가 지워진다 — M1b 관문 도구로 대체 예정.
// M1 병합·관문(4회): design/*.json → item-design.json, recheck3-1..3 일치율(signal 은 recheck4-1..3 의 기준 문장에서 계산), 「기타」 비율, M1_DISTRIBUTION.md.
// 1차 holdout 회차 파일은 읽지 않는다(design/ 에 없음). 실행: node scripts/csat/method/m1-merge-gate.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { signalOf, loadItem } from './signal-from-anchor.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const M = path.join(ROOT, 'apps/web/src/lib/csat/method');
const DESIGN = path.join(M, 'design');
const HOLDOUT1 = ['2026', 'M2706', 'M2609', '2019', 'M2106'];
const HOLDOUT2 = ['2023', 'M2409', '2018'];
const read = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const exOf = (id) => id.split('#')[0];
const isRecent = (ex) => /^(202[2-5]|M2[2-5]\d\d)$/.test(ex);

const vocab = read(path.join(M, 'm1-vocab.json'));
const norm = (r) => ({ type_id: r.type_id, answer_make: r.answer_make, evidence: r.evidence, lures: r.lures ?? r.lure_make?.lures ?? r.lure_make ?? {}, must_do: r.must_do ?? [] });

// 1 병합
const items = {};
const files = fs.readdirSync(DESIGN).filter((f) => f.endsWith('.json') && f !== '_vocab60.json').sort();
for (const f of files) for (const [id, r] of Object.entries(read(path.join(DESIGN, f)))) items[id] = norm(r);
let fromVocab60 = 0;
for (const [id, r] of Object.entries(read(path.join(DESIGN, '_vocab60.json')))) if (!items[id]) { items[id] = norm(r); fromVocab60++; }
for (const id of Object.keys(items)) if (HOLDOUT1.includes(exOf(id))) throw new Error(`holdout item in design: ${id}`);
const sorted = Object.fromEntries(Object.keys(items).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).map((k) => [k, items[k]]));
const exams = [...new Set(Object.keys(sorted).map(exOf))];
fs.writeFileSync(path.join(M, 'item-design.json'), JSON.stringify({ version: 1, vocab_version: vocab.version, exams, items: sorted }, null, 1) + '\n');

const filled = Object.values(sorted).filter((r) => r.answer_make?.what && r.answer_make?.how && r.evidence?.span && r.evidence?.place && r.evidence?.signal && Object.keys(r.lures).length && r.must_do.length).length;

// 2 일치율
const COLS = ['answer_make.what', 'answer_make.how', 'evidence.span', 'evidence.place', 'evidence.signal', 'lures.change', 'must_do'];
const get = (r, c) => c.split('.').reduce((o, k) => o?.[k], r);
const agree = {}; // col -> {all:[a,n], byType:{t:[a,n]}, pairs:{"x ⇄ y":n}}
for (const c of COLS) agree[c] = { all: [0, 0], byType: {}, pairs: {} };
const bump = (c, t, ok, a, b) => {
  const s = agree[c]; s.all[1]++; s.all[0] += ok; (s.byType[t] ??= [0, 0])[1]++; s.byType[t][0] += ok;
  if (!ok) { const k = `${a ?? '(없음)'} ⇄ ${b ?? '(없음)'}`; s.pairs[k] = (s.pairs[k] ?? 0) + 1; }
};
let rcN = 0; const seen = new Set();
for (const n of [1, 2, 3]) {
  const its = read(path.join(M, `recheck3-${n}.json`)).items;
  for (const r0 of Array.isArray(its) ? its : Object.entries(its).map(([id, r]) => ({ id, ...r }))) {
    const id = r0.id;
    if (seen.has(id)) continue; seen.add(id);
    const r = norm(r0), base = sorted[id]; if (!base) continue; rcN++;
    const t = base.type_id;
    for (const c of COLS.slice(0, 5)) { const a = get(base, c), b = get(r, c); bump(c, t, a === b ? 1 : 0, a, b); }
    for (const ch of new Set([...Object.keys(base.lures), ...Object.keys(r.lures)])) {
      const a = base.lures[ch]?.change, b = r.lures[ch]?.change; bump('lures.change', t, a === b ? 1 : 0, a, b);
    }
    const A = new Set(base.must_do), B = new Set(r.must_do);
    const inter = [...A].filter((x) => B.has(x)).length, uni = new Set([...A, ...B]).size;
    const ok = uni ? (inter / uni >= 0.5 ? 1 : 0) : 1;
    bump('must_do', t, ok, [...A].join('+'), [...B].join('+'));
  }
}
// 4회(vocab v4): evidence.signal 만 signal_rule 로 다시 쟀다 — recheck4-* 가 있으면 signal 칸은 그것으로 대조한다.
const R4 = [1, 2, 3].map((n) => path.join(M, `recheck4-${n}.json`)).filter((p) => fs.existsSync(p));
let rc4N = 0;
if (R4.length) {
  agree['evidence.signal'] = { all: [0, 0], byType: {}, pairs: {} };
  const seen4 = new Set();
  for (const p of R4) for (const r of read(p).items) {
    if (seen4.has(r.id) || !sorted[r.id]) continue; seen4.add(r.id); rc4N++;
    const it = loadItem(r.id); const a = sorted[r.id].evidence.signal, b = (it && signalOf(it, r.anchor_k).signal) || r.signal;
    bump('evidence.signal', sorted[r.id].type_id, a === b ? 1 : 0, a, b);
  }
}
const pct = ([a, n]) => (n ? (100 * a) / n : 0);

// 3 기타 · 목록 밖
const lists = {
  'answer_make.what': Object.keys(vocab.fields.answer_make.what), 'answer_make.how': Object.keys(vocab.fields.answer_make.how),
  'evidence.span': Object.keys(vocab.fields.evidence.span), 'evidence.place': Object.keys(vocab.fields.evidence.place),
  'evidence.signal': Object.keys(vocab.fields.evidence.signal), 'lures.keep': Object.keys(vocab.fields.lure_make.keep),
  'lures.change': Object.keys(vocab.fields.lure_make.change), must_do: vocab.fields.must_do.map((x) => x.label),
};
let labels = 0, other = 0, offList = 0; const otherByCol = {}, offByCol = {};
const count = (col, v) => {
  labels++;
  if (String(v).startsWith('기타')) { other++; otherByCol[col] = (otherByCol[col] ?? 0) + 1; }
  else if (!lists[col].includes(v)) { offList++; offByCol[col] = (offByCol[col] ?? 0) + 1; }
};
for (const r of Object.values(sorted)) {
  for (const c of COLS.slice(0, 5)) count(c, get(r, c));
  for (const l of Object.values(r.lures)) { count('lures.keep', l.keep); count('lures.change', l.change); }
  for (const m of r.must_do) count('must_do', m);
}
const otherPct = (100 * other) / labels;

// 4 분포 문서
const types = [...new Set(Object.values(sorted).map((r) => r.type_id))].sort();
const inRatio = Object.entries(sorted).filter(([id]) => !HOLDOUT2.includes(exOf(id)));
const h2n = Object.keys(sorted).length - inRatio.length;
const f1 = (x) => x.toFixed(1);
const DCOLS = ['answer_make.what', 'answer_make.how', 'evidence.span', 'evidence.place', 'evidence.signal', 'lures.keep', 'lures.change', 'must_do'];
const vals = (r, c) => (c === 'lures.keep' || c === 'lures.change' ? Object.values(r.lures).map((l) => l[c.split('.')[1]]) : c === 'must_do' ? r.must_do : [get(r, c)]);
const out = [];
out.push('# M1 출제 방식 분포 — 24회차', '', `> 생성: \`node scripts/csat/method/m1-merge-gate.mjs\` — 손으로 고치지 않는다. 원자료 \`apps/web/src/lib/csat/method/item-design.json\` (vocab v${vocab.version}).`, '');
const allPass = filled >= 640 && COLS.every((c) => pct(agree[c].all) >= 80) && otherPct <= 5;
out.push('## 관문 M1 (4회)', '', '| 조건 | 기준 | 실측 | 판정 |', '|---|---|---|---|');
out.push(`| 네 칸 채움 | 660± | ${filled}/${Object.keys(sorted).length}문항 (${exams.length}회차) | ${filled >= 640 ? '통과' : '미달'} |`);
for (const c of COLS) out.push(`| 일치 ${c} | ≥80% | ${f1(pct(agree[c].all))}% (${agree[c].all[0]}/${agree[c].all[1]}) | ${pct(agree[c].all) >= 80 ? '통과' : '미달'} |`);
out.push(`| 「기타」 | ≤5% | ${f1(otherPct)}% (${other}/${labels} 낱말) | ${otherPct <= 5 ? '통과' : '미달'} |`);
out.push('', `**판정: ${allPass ? '통과' : '미달'}** · 목록 밖(기타 표기 없이 목록에 없는 낱말) ${offList}개${offList ? ' — ' + Object.entries(offByCol).map(([k, v]) => `${k} ${v}`).join(' · ') : ''}.`, '');
out.push('## 1회 관문 (vocab v1 · recheck-1..3 · 281문항)', '', '네 칸 채움 657/657 · what 85.8 · how 78.3 · span 69.8 · place 61.6 · signal 64.8 · lures.change 85.8 · must_do 72.6 · 「기타」 0.0% — **미달**(5칸 80% 아래). 이후 vocab v2 로 정의를 좁혀 설계표를 재라벨하고 2회 재분류(recheck2-*)를 했다.', '');
out.push('## 2회 관문 (vocab v2 · recheck2-1..3 · 279문항)', '', '네 칸 채움 657/657 · what 85.7 · how 98.6 · span 85.3 · place 86.7 · signal 81.0 · lures.change 75.7 · must_do 100.0 · 「기타」 0.0% — **미달**(lures.change 80% 아래). 이후 vocab v3 로 오답 change 정의를 좁혀 lures 를 재라벨하고 3회 재분류(recheck3-*)를 했다.', '');
out.push('## 3회 관문 (vocab v3 · recheck3-1..3 · 279문항)', '', '네 칸 채움 657/657 · what 87.8 · how 96.4 · span 83.9 · place 89.2 · signal 76.0 · lures.change 61.0 → 84.1(recheck3-3 이 lure_make.lures 로 감싸 저장해 312선지가 「없음」으로 셈 — 대조 정규화 고침 b4ba8e40f) · must_do 100.0 · 「기타」 0.0% — **미달**(signal). 이후 vocab v4: signal 은 사람 판단을 기준 문장 번호 하나로 줄이고 표지는 `scripts/csat/method/signal-from-anchor.mjs` 가 계산한다(signal4/ 재라벨 657 · recheck4-1..3 독립 기준 문장 278).', '');
out.push(`4회 signal 대조: recheck4 ${rc4N}문항. 유형 고정(R-CHART·R-NOTICE·R-REFER·X-REFER·R-GRAMMAR) 제외 일치율 · 두 조가 같은 기준 문장을 고른 비율은 signal-from-anchor.mjs 직접 실행 출력(2026-12-06: 제외 79.5% · 같은 기준 문장 74.1%).`, '');
out.push('## 독립 재분류 일치율 (3회 · signal 만 4회)', '', `recheck3-1..3 의 ${rcN}문항을 병합본(첫 분류)과 칸마다 대조. 오답은 선지별 change, 필수 동작은 Jaccard ≥0.5 를 일치로 센다.`, '');
out.push(`| 유형 | n | ${COLS.join(' | ')} |`, `|---|---|${COLS.map(() => '---').join('|')}|`);
out.push(`| **전체** | ${rcN} | ${COLS.map((c) => f1(pct(agree[c].all))).join(' | ')} |`);
for (const t of types) { const n = agree['answer_make.what'].byType[t]?.[1]; if (n) out.push(`| ${t} | ${n} | ${COLS.map((c) => f1(pct(agree[c].byType[t] ?? [0, 0]))).join(' | ')} |`); }
const low = COLS.filter((c) => pct(agree[c].all) < 80);
out.push('');
if (low.length) {
  out.push('### 80% 아래 칸 — 어긋난 낱말 쌍 (첫 분류 ⇄ 재분류, 상위 12)', '');
  for (const c of low) {
    out.push(`- **${c}** ${f1(pct(agree[c].all))}%`);
    for (const [k, v] of Object.entries(agree[c].pairs).sort((a, b) => b[1] - a[1]).slice(0, 12)) out.push(`  - ${k} — ${v}`);
  }
  out.push('');
}
out.push('## 「기타」', '', `전체 낱말 ${labels}개 중 ${other}개 (${f1(otherPct)}%).${other ? ' 칸별: ' + Object.entries(otherByCol).map(([k, v]) => `${k} ${v}`).join(' · ') : ''}`, '');
out.push('## 유형별 분포', '', `비율표는 2차 holdout 후보(${HOLDOUT2.join(' · ')}) ${h2n}문항을 뺀 ${inRatio.length}문항. 「최근5」= 2022–2025 · M22xx–M25xx 문항 안에서의 비율. 오답 칸은 선지 단위, 필수 동작은 동작 단위로 센다.`, '');
out.push(`2차 후보 따로: ${HOLDOUT2.map((e) => `${e} ${Object.keys(sorted).filter((id) => exOf(id) === e).length}문항`).join(' · ')} — M2 · M3 분포에 쓰지 않는다.`, '');
for (const t of types) {
  const rs = inRatio.filter(([, r]) => r.type_id === t), rec = rs.filter(([id]) => isRecent(exOf(id)));
  out.push(`### ${t} — ${rs.length}문항 (최근5 ${rec.length})`, '');
  for (const c of DCOLS) {
    const cnt = {}, cr = {}; let tot = 0, totR = 0;
    for (const [id, r] of rs) for (const v of vals(r, c)) { cnt[v] = (cnt[v] ?? 0) + 1; tot++; if (isRecent(exOf(id))) { cr[v] = (cr[v] ?? 0) + 1; totR++; } }
    const row = Object.entries(cnt).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v} (${f1((100 * v) / tot)}% · 최근5 ${totR ? f1((100 * (cr[k] ?? 0)) / totR) : '-'}%)`);
    out.push(`- **${c}**: ${row.join(' · ')}`);
  }
  out.push('');
}
fs.writeFileSync(path.join(ROOT, 'docs/csat-learner/method/M1_DISTRIBUTION.md'), out.join('\n'));
console.log(JSON.stringify({ n: Object.keys(sorted).length, exams: exams.length, fromVocab60, filled, rcN, other: +f1(otherPct), offList, agree: Object.fromEntries(COLS.map((c) => [c, +f1(pct(agree[c].all))])), pass: allPass }));
