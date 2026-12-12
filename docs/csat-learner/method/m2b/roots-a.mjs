// docs/csat-learner/method/m2b/roots-a.mjs — M2 뿌리조 A(독립). 읽기 전용: m1b-matrix.json 분포만으로 뿌리 규칙을 재고 roots-a.json 을 쓴다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../../../..');
const M = JSON.parse(fs.readFileSync(path.join(root, 'scripts/csat/method/m1b/m1b-matrix.json'), 'utf8'));
const MIN = Number(process.env.MIN_SUPPORT || 1); // 1 = 한 조 이상, 2 = 두 조 다
const HOLDOUT = ['2026', 'M2706', 'M2609', '2019', 'M2106', '2023', 'M2409', '2018'];
const items = Object.entries(M.items).filter(([id]) => !HOLDOUT.includes(id.split('#')[0]));
const has = (it, field, groups, min = MIN) => groups.some((g) => (it[field]?.[g] || 0) >= min);
const lureCount = (it, groups, min = MIN) => Object.values(it.lures || {}).filter((o) => groups.some((g) => (o[g] || 0) >= min)).length;

const ROOTS = [
  {
    id: 'A1', branch: 'A 뜻을 옮김',
    statement: '글의 축(주제·결론·심경·재진술)을 잡아 그 뜻을 다른 말로 합치거나 옮긴 선지를 고르고, 지문 밖·없는 서술·부분을 전체로 올린 선지를 거른다.',
    rule: 'must_do ∋ {축 문장 잡기|재진술 대응·합치기|층위·비유 옮기기|감정 단서 읽기} AND how ∋ {합치고 올려 한 말로 만들기|같은 뜻으로 옮기기|말꼴·구도 바꿔 담기} AND 오답 2개 이상이 {지문 밖에서 끌어오기|없는 서술 얹기|부분을 전체로 올리기|겉모양으로 낚기|방향·극성 뒤집기}',
    test: (it) => has(it, 'must_do', ['축 문장 잡기', '재진술 대응·합치기', '층위·비유 옮기기', '감정 단서 읽기'])
      && has(it, 'how', ['합치고 올려 한 말로 만들기', '같은 뜻으로 옮기기', '말꼴·구도 바꿔 담기'])
      && lureCount(it, ['지문 밖에서 끌어오기', '없는 서술 얹기', '부분을 전체로 올리기', '겉모양으로 낚기', '방향·극성 뒤집기']) >= 2,
  },
  {
    id: 'D1', branch: 'D 관계',
    statement: '대조·인과·부정·연결사로 두 진술의 관계를 먼저 정해 답의 방향(극성)을 세우고, 방향을 뒤집은 선지를 거른다.',
    rule: 'must_do ∋ 관계로 방향 정하기 AND (오답 1개 이상이 방향·극성 뒤집기 OR how ∋ 낱말 극성 뒤집기)',
    test: (it) => has(it, 'must_do', ['관계로 방향 정하기']) && (lureCount(it, ['방향·극성 뒤집기']) >= 1 || has(it, 'how', ['낱말 극성 뒤집기'])),
  },
  {
    id: 'B1', branch: 'B 이음을 맞춤',
    statement: '받는 말(지시어·연결사·짝 구문)을 받을 말에 이어 고리를 세우고, 받을 말이 없거나 차례가 거꾸로 된 배치를 거른다.',
    rule: 'must_do ∋ {받는 말 잇고 차례 세우기|끊긴 자리·딴 문장 가려내기} AND 오답 1개 이상이 {받을 말 없이 잇기|차례 거꾸로 놓기|덩이 가르기}',
    test: (it) => has(it, 'must_do', ['받는 말 잇고 차례 세우기', '끊긴 자리·딴 문장 가려내기'])
      && lureCount(it, ['받을 말 없이 잇기', '차례 거꾸로 놓기', '덩이 가르기']) >= 1,
  },
  {
    id: 'C1', branch: 'C 하나씩 맞댐',
    statement: '선지·밑줄을 성분(사실 값·문법 자리·가리킬 대상)으로 쪼개 지문 그 자리에 하나씩 대고, 한 성분만 바꾼 것을 가려낸다.',
    rule: 'must_do ∋ {성분 쪼개 원문과 맞대기|밑줄 자리 규칙·역할로 판정하기} AND how ∋ {사실 성분 바꾸기|어법·지칭 형태 바꾸기|낱말 극성 뒤집기|같은 뜻으로 옮기기}',
    test: (it) => has(it, 'must_do', ['성분 쪼개 원문과 맞대기', '밑줄 자리 규칙·역할로 판정하기'])
      && has(it, 'how', ['사실 성분 바꾸기', '어법·지칭 형태 바꾸기', '낱말 극성 뒤집기', '같은 뜻으로 옮기기']),
  },
];

const byType = {}; for (const [, it] of items) byType[it.type] = (byType[it.type] || 0) + 1;
const res = {}; const cover = {};
for (const r of ROOTS) {
  const hit = items.filter(([, it]) => r.test(it)).map(([id]) => id);
  hit.forEach((id) => (cover[id] = (cover[id] || []).concat(r.id)));
  const types = {}; hit.forEach((id) => { const t = M.items[id].type; types[t] = (types[t] || 0) + 1; });
  // 뿌리의 본 유형 = 그 유형 문항의 50% 이상이 규칙을 만족. 반례 = 본 유형인데 규칙을 못 맞춘 문항.
  const home = Object.keys(types).filter((t) => types[t] / byType[t] >= 0.5);
  const counter = items.filter(([, it]) => home.includes(it.type) && !r.test(it)).map(([id]) => id);
  const outside = hit.filter((id) => !home.includes(M.items[id].type));
  const bands = {}; for (const [id, it] of items) { const b = (bands[it.band] ||= { items: 0, hit: 0 }); b.items++; if (r.test(it)) b.hit++; }
  const counterForm = {}; for (const id of counter) { const it = M.items[id];
    const k = `must_do=${Object.keys(it.must_do || {}).join('+') || '-'} / how=${Object.keys(it.how || {}).join('+') || '-'}`; counterForm[k] = (counterForm[k] || 0) + 1; }
  res[r.id] = { branch: r.branch, statement: r.statement, rule: r.rule, items: hit.length, types, type_rate: Object.fromEntries(Object.keys(types).map((t) => [t, +(types[t] / byType[t]).toFixed(2)])),
    home_types: home, outside_home_items: outside.length, counterexamples: { count: counter.length, forms: Object.entries(counterForm).sort((a, b) => b[1] - a[1]).slice(0, 8), ids: counter }, bands };
}
const uncovered = items.filter(([id]) => !cover[id]).map(([id]) => id);
const overlap = {}; for (const ids of Object.values(cover)) if (ids.length > 1) { const k = ids.join('+'); overlap[k] = (overlap[k] || 0) + 1; }
const bandCov = {}; for (const [id, it] of items) { const b = (bandCov[it.band] ||= { items: 0, covered: 0 }); b.items++; if (cover[id]) b.covered++; }
const uncByType = {}; uncovered.forEach((id) => { const t = M.items[id].type; uncByType[t] = (uncByType[t] || 0) + 1; });
const out = { source: 'scripts/csat/method/m1b/m1b-matrix.json', min_support: MIN, items_n: items.length, coverage: +(1 - uncovered.length / items.length).toFixed(4),
  roots: res, overlap, band_coverage: bandCov, uncovered: { count: uncovered.length, by_type: uncByType, ids: uncovered } };
const file = MIN === 1 ? 'roots-a.json' : `roots-a.s${MIN}.json`;
fs.writeFileSync(path.join(here, file), JSON.stringify(out, null, 2));
console.log(JSON.stringify({ min: MIN, n: items.length, coverage: out.coverage, roots: Object.fromEntries(Object.entries(res).map(([k, v]) => [k, { n: v.items, home: v.home_types, out: v.outside_home_items, counter: v.counterexamples.count, types: v.types }])), overlap, uncByType, bandCov }, null, 1));
