// docs/csat-learner/method/m2b/roots-final.mjs
// M2 최종(M1b 기준): 뿌리조 A(roots-a.mjs · 분포 조합)와 B(roots-b.mjs · 손 순서)의 소속 규칙을 같은 자료(m1b-matrix.json)에 다시 대어
// 문항 단위로 대조하고, 갈래 §5.1(A 뜻 · B 이음 · C 맞댐 · D 관계)에 맞춘 최종 뿌리 4개의 덮음 · 겹침 · 반례 · 번호대를 낸다.
// 최종 규칙 = A 조 규칙(문항마다 정확히 판정됨) · B 조 규칙은 대조용. 받침 1(한 조 이상) 기준 + 받침 2(두 조 다) 참고.
// 출력: roots-final.json. 읽기만 · 재실행 안전. 실행: node docs/csat-learner/method/m2b/roots-final.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const D = path.dirname(fileURLToPath(import.meta.url));
const M = JSON.parse(fs.readFileSync(path.resolve(D, '../../../../scripts/csat/method/m1b/m1b-matrix.json'), 'utf8'));
const items = Object.entries(M.items);
const has = (it, f, gs, min) => gs.some((g) => (it[f]?.[g] ?? 0) >= min);
const lureN = (it, gs, min) => Object.values(it.lures ?? {}).filter((o) => gs.some((g) => (o[g] ?? 0) >= min)).length;

const A_AXIS = ['축 문장 잡기', '재진술 대응·합치기', '층위·비유 옮기기', '감정 단서 읽기'];
const ROOTS = [
  { id: 'R1', branch: 'A 뜻을 옮김', statement: '글의 축(주제 · 결론 · 심경 · 재진술)을 먼저 잡고, 그 뜻을 다른 말로 옮기거나 합친 선지를 고른다 — 지문 밖 · 없는 서술 · 부분을 전체로 올린 선지를 거른다.',
    test: (it, m) => has(it, 'must_do', A_AXIS, m) && has(it, 'how', ['합치고 올려 한 말로 만들기', '같은 뜻으로 옮기기', '말꼴·구도 바꿔 담기'], m) && lureN(it, ['지문 밖에서 끌어오기', '없는 서술 얹기', '부분을 전체로 올리기', '겉모양으로 낚기', '방향·극성 뒤집기'], m) >= 2,
    b: (it, m) => has(it, 'must_do', ['축 문장 잡기', '재진술 대응·합치기', '층위·비유 옮기기'], m) && (has(it, 'entry', ['화제·축 세우기', '처음 장면·심경 세우기'], m) || has(it, 'how', ['같은 뜻으로 옮기기', '합치고 올려 한 말로 만들기', '말꼴·구도 바꿔 담기'], m)) },
  { id: 'R2', branch: 'D 관계', statement: '대조 · 인과 · 부정 · 연결사로 판단의 방향(그렇다/아니다 · 늘림/줄임)을 먼저 정하고, 그 방향과 어긋난 선지를 거른다.',
    test: (it, m) => has(it, 'must_do', ['관계로 방향 정하기'], m) && (lureN(it, ['방향·극성 뒤집기'], m) >= 1 || has(it, 'how', ['낱말 극성 뒤집기'], m)),
    b: (it, m) => has(it, 'must_do', ['관계로 방향 정하기', '감정 단서 읽기'], m) && (has(it, 'entry', ['빈칸 조건 세우기', '처음 장면·심경 세우기'], m) || has(it, 'how', ['낱말 극성 뒤집기'], m)) },
  { id: 'R3', branch: 'B 이음을 맞춤', statement: '받는 말(지시어 · 정관사 · 연결사 · 짝 구문)을 짚고 받을 말까지 고리를 이어 차례를 세운다 — 낱말만 겹치고 고리가 끊긴 자리를 거른다.',
    test: (it, m) => has(it, 'must_do', ['받는 말 잇고 차례 세우기', '끊긴 자리·딴 문장 가려내기'], m) && lureN(it, ['받을 말 없이 잇기', '차례 거꾸로 놓기', '덩이 가르기'], m) >= 1,
    b: (it, m) => has(it, 'must_do', ['받는 말 잇고 차례 세우기', '끊긴 자리·딴 문장 가려내기'], m) && (has(it, 'entry', ['받을 말·열 말 정하기', '인물 후보 세우기'], m) || has(it, 'how', ['고리 따라 배열하기', '빠진 고리 메우기', '흐름 밖 문장 만들기'], m)) },
  { id: 'R4', branch: 'C 하나씩 맞댐', statement: '선지(또는 밑줄)를 성분으로 쪼개 원문 그 자리에 하나씩 대어 같음/어긋남을 가린다 — 밑줄은 앞뒤가 요구하는 역할과 맞댄다.',
    test: (it, m) => has(it, 'must_do', ['성분 쪼개 원문과 맞대기', '밑줄 자리 규칙·역할로 판정하기'], m) && has(it, 'how', ['사실 성분 바꾸기', '어법·지칭 형태 바꾸기', '낱말 극성 뒤집기', '같은 뜻으로 옮기기'], m),
    b: (it, m) => (has(it, 'must_do', ['성분 쪼개 원문과 맞대기'], m) && (has(it, 'entry', ['맞댈 항목 고르기'], m) || has(it, 'how', ['사실 성분 바꾸기'], m))) || (has(it, 'must_do', ['밑줄 자리 규칙·역할로 판정하기'], m) && (has(it, 'entry', ['판정 기준 세우기', '인물 후보 세우기'], m) || has(it, 'how', ['어법·지칭 형태 바꾸기', '낱말 극성 뒤집기'], m))) },
];

const byType = {}; for (const [, it] of items) byType[it.type] = (byType[it.type] ?? 0) + 1;
function run(min) {
  const cover = {}; const roots = {};
  for (const r of ROOTS) {
    const hit = items.filter(([, it]) => r.test(it, min)).map(([id]) => id); const hitB = new Set(items.filter(([, it]) => r.b(it, min)).map(([id]) => id));
    hit.forEach((id) => (cover[id] = [...(cover[id] ?? []), r.id]));
    const types = {}; hit.forEach((id) => { const t = M.items[id].type; types[t] = (types[t] ?? 0) + 1; });
    const home = Object.keys(types).filter((t) => types[t] / byType[t] >= 0.5);
    const counter = items.filter(([, it]) => home.includes(it.type) && !r.test(it, min)).map(([id]) => id);
    const outside = hit.filter((id) => !home.includes(M.items[id].type));
    const both = hit.filter((id) => hitB.has(id)).length;
    const bands = {}; hit.forEach((id) => { const b = M.items[id].band; bands[b] = (bands[b] ?? 0) + 1; });
    roots[r.id] = { branch: r.branch, statement: r.statement, items: hit.length, types, home_types: home, outside_home_items: outside.length, outside_ids: outside,
      counterexamples: { count: counter.length, ids: counter }, crew_b_agree: { a: hit.length, b: hitB.size, both, jaccard: Math.round((1000 * both) / (hit.length + hitB.size - both)) / 10 }, bands };
  }
  const uncovered = items.filter(([id]) => !cover[id]).map(([id]) => id);
  const overlap = {}; for (const ids of Object.values(cover)) if (ids.length > 1) { const k = ids.join('+'); overlap[k] = (overlap[k] ?? 0) + 1; }
  const bandCov = {}; for (const [id, it] of items) { const x = (bandCov[it.band] ??= { n: 0, covered: 0, roots: {} }); x.n++; if (cover[id]) x.covered++; for (const r of cover[id] ?? []) x.roots[r] = (x.roots[r] ?? 0) + 1; }
  return { min_support: min, n: items.length, covered: items.length - uncovered.length, coverage: Math.round((1000 * (items.length - uncovered.length)) / items.length) / 10, roots, overlap, uncovered: uncovered.map((id) => ({ id, type: M.items[id].type })), band: bandCov };
}
const res = { source: 'scripts/csat/method/m1b/m1b-matrix.json', crews: ['roots-a.mjs', 'roots-b.mjs'], support1: run(1), support2: run(2) };
fs.writeFileSync(path.join(D, 'roots-final.json'), JSON.stringify(res, null, 1) + '\n');
const brief = (r) => ({ coverage: r.coverage, covered: r.covered, uncovered: r.uncovered.length, roots: Object.fromEntries(Object.entries(r.roots).map(([k, v]) => [k, `${v.items} · 반례 ${v.counterexamples.count} · 본 유형 밖 ${v.outside_home_items} · A∩B jaccard ${v.crew_b_agree.jaccard}`])), overlap: r.overlap });
console.log(JSON.stringify({ s1: brief(res.support1), s2: brief(res.support2) }, null, 1));
