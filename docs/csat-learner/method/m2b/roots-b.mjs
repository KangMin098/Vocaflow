// docs/csat-learner/method/m2b/roots-b.mjs — M2 뿌리조 B(학습자의 손: entry settle → must_do → how). 읽기 전용.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const here = dirname(fileURLToPath(import.meta.url));
const M = JSON.parse(readFileSync(join(here, '../../../../scripts/csat/method/m1b/m1b-matrix.json'), 'utf8'));
const HOLD = ['2026', 'M2706', 'M2609', '2019', 'M2106', '2023', 'M2409', '2018'];
const items = Object.entries(M.items).filter(([id]) => !HOLD.includes(id.split('#')[0]));
// 뿌리: 손이 먼저 세우는 것(settle) · 반드시 하는 것(must) · 마지막 맞대는 꼴(how). 받침 ≥ minSup.
const ROOTS = [
  { id: 'B1', name: '축 문장을 잡고, 선지를 그 축의 옮긴 말로 맞댄다',
    settle: ['화제·축 세우기', '처음 장면·심경 세우기'],
    must: ['축 문장 잡기', '재진술 대응·합치기', '층위·비유 옮기기'],
    how: ['같은 뜻으로 옮기기', '합치고 올려 한 말로 만들기', '말꼴·구도 바꿔 담기'] },
  { id: 'B2', name: '빈자리·판단의 방향(극성·관계)을 먼저 정하고 선지의 방향과 맞댄다',
    settle: ['빈칸 조건 세우기', '처음 장면·심경 세우기'],
    must: ['관계로 방향 정하기', '감정 단서 읽기'],
    how: ['낱말 극성 뒤집기'] },
  { id: 'B3', name: '받는 말(지시어·연결사·관사)을 짚고 받을 말까지 고리를 잇는다',
    settle: ['받을 말·열 말 정하기', '인물 후보 세우기'],
    must: ['받는 말 잇고 차례 세우기', '끊긴 자리·딴 문장 가려내기'],
    how: ['고리 따라 배열하기', '빠진 고리 메우기', '흐름 밖 문장 만들기'] },
  { id: 'B4', name: '선지를 성분으로 쪼개 원문 그 자리에 하나씩 댄다',
    settle: ['맞댈 항목 고르기'], must: ['성분 쪼개 원문과 맞대기'], how: ['사실 성분 바꾸기'] },
  { id: 'B5', name: '밑줄 자리의 역할(문법 기능·낱말 방향)을 앞뒤가 요구하는 것과 맞댄다',
    settle: ['판정 기준 세우기', '인물 후보 세우기'], must: ['밑줄 자리 규칙·역할로 판정하기'],
    how: ['어법·지칭 형태 바꾸기', '낱말 극성 뒤집기'] },
];
const has = (o, ks, s) => ks.some((k) => (o?.[k] ?? 0) >= s);
// 소속 규칙: must 받침≥s 이고 (settle 또는 how 가 받침≥1) — 손의 처음과 끝 중 하나가 같이 맞아야 한다.
function member(it, r, s) {
  const m = has(it.must_do, r.must, s);
  const tail = has(it.entry, r.settle, 1) || has(it.how, r.how, 1);
  return { in: m && tail, mustOnly: m && !tail, typeOnly: !m && has(it.entry, r.settle, 1) };
}
function run(s) {
  const out = { min_support: s, n: items.length, roots: {}, uncovered: [], overlap: {}, band: {} };
  const cov = new Map(items.map(([id]) => [id, []]));
  for (const r of ROOTS) {
    const by = {}, typeN = {}, ce = [], mustOnly = []; let tOnly = 0;
    for (const [id, it] of items) {
      const x = member(it, r, s);
      if (x.in) { by[it.type] = (by[it.type] ?? 0) + 1; cov.get(id).push(r.id); }
      if (x.mustOnly) mustOnly.push(id);
      if (x.typeOnly) tOnly++;
    }
    const span = Object.keys(by).filter((t) => by[t] >= 2);
    for (const [id, it] of items) if (span.includes(it.type)) {
      typeN[it.type] = (typeN[it.type] ?? 0) + 1;
      if (!cov.get(id).includes(r.id)) {
        const md = Object.keys(it.must_do).join('+') || '(must 없음)';
        ce.push({ id, type: it.type, form: has(it.must_do, r.must, 1) ? 'must 있음·꼬리(settle/how) 없음' : 'must 다른 갈래: ' + md });
      }
    }
    const members = Object.values(by).reduce((a, b) => a + b, 0);
    // 유형만으로 오는 몫: 이 유형 소속이라는 사실(entry settle 이 유형마다 고정)만 있고 must 가 없는 문항 수
    const forms = {}; for (const c of ce) forms[c.form] = (forms[c.form] ?? 0) + 1;
    out.roots[r.id] = { name: r.name, rule: { must: r.must, settle: r.settle, how: r.how, min_support: s },
      members, by_type: by, spanned_types: span.length,
      type_n: typeN, counter_n: ce.length, counter_forms: forms, counter_ids: ce.map((c) => c.id),
      entry_only_not_member: tOnly,
      type_only_share: +(tOnly / (members + tOnly || 1)).toFixed(3) };
  }
  for (const [id, it] of items) {
    const rs = cov.get(id);
    if (!rs.length) out.uncovered.push({ id, type: it.type, must_do: Object.keys(it.must_do) });
    if (rs.length > 1) { const k = rs.join('+'); out.overlap[k] = (out.overlap[k] ?? 0) + 1; }
    const b = (out.band[it.band] ??= { n: 0, covered: 0, roots: {} }); b.n++;
    if (rs.length) b.covered++; for (const r of rs) b.roots[r] = (b.roots[r] ?? 0) + 1;
  }
  out.covered = items.length - out.uncovered.length;
  out.coverage = +(out.covered / items.length).toFixed(3);
  return out;
}
const res = { source: 'scripts/csat/method/m1b/m1b-matrix.json', holdout_excluded: HOLD, strict: run(2), lenient: run(1) };
writeFileSync(join(here, 'roots-b.json'), JSON.stringify(res, null, 2));
for (const k of ['lenient', 'strict']) {
  const r = res[k]; console.log(k, r.covered + '/' + r.n, r.coverage);
  for (const [id, x] of Object.entries(r.roots)) console.log(' ', id, x.members, JSON.stringify(x.by_type), 'ce', x.counter_n, JSON.stringify(x.counter_forms), 'typeOnly', x.entry_only_not_member, x.type_only_share);
  console.log(' overlap', JSON.stringify(r.overlap)); console.log(' band', JSON.stringify(r.band));
  console.log(' uncovered', JSON.stringify(r.uncovered.map((u) => u.id + ':' + u.type + ':' + u.must_do.join('+'))));
}
