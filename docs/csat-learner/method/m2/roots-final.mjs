// docs/csat-learner/method/m2/roots-final.mjs — M2 최종 뿌리: 뿌리조 A·B 합침 (node docs/csat-learner/method/m2/roots-final.mjs → roots.json)
// 읽기 전용. 입력: item-design.json(573문항, 2차 holdout 2023·M2409·2018 제외) · roots-a.json · roots-b.json(일치율 계산용).
// 소속은 두 겹으로 잰다.
//   type 규칙  = answer_make.how/what · must_do 로만 판정(유형마다 거의 상수 → 덮음 (a) 「유형으로 정해지는 덮음」)
//   evidence 규칙 = 문항마다 달라지는 칸(evidence.signal/span/place · lures.change/keep)이 뿌리 진술과 맞는가 → 덮음 (b)
import fs from 'fs';
const P = 'docs/csat-learner/method/m2/';
const d = JSON.parse(fs.readFileSync('apps/web/src/lib/csat/method/item-design.json', 'utf8'));
const A = JSON.parse(fs.readFileSync(P + 'roots-a.json', 'utf8'));
const B = JSON.parse(fs.readFileSync(P + 'roots-b.json', 'utf8'));
const EXCL = new Set(['2023', 'M2409', '2018']);
const items = Object.entries(d.items).filter(([k]) => !EXCL.has(k.split('#')[0]));
const L = (v) => Object.values(v.lures || {});
const ch = (v, c) => L(v).filter((l) => l.change === c).length;
const nTrue = (v) => ch(v, '바뀜 없음(참)');
const md = (v, arr) => v.must_do.some((m) => arr.includes(m));
const PARA = ['바꿔 말하기', '비유로 압축', '비유 풀기', '감정어로 옮김'];
const CORE_MD = ['주장 문장을 찾는다', '되풀이되는 말로 중심 화제를 세운다', '빈칸 문장을 다시 말하는 문장을 찾는다', '편지의 용건 문장을 사정과 가른다', '앞·뒤 감정 단서를 나눠 찾는다', '요약문 칸마다 지문 근거 구절을 찾는다', '밑줄 비유의 겉뜻과 속뜻을 가른다', '선지의 범위·정도가 글과 같은지 잰다'];
const CORE_WHAT = ['주장 문장', '인과의 결과', '대조의 한쪽', '반복된 말', '용건 문장', '비유 대상', '감정 단서', '낱말의 문맥 방향'];
const LINK = ['고리 맞추기', '지시 갈아 끼움', '화제 이탈 삽입'];
const LINE = ['한 성분 비틀기', '그대로 옮김', '수치 계산', '형태 어긋냄', '반대말 넣기'];
const MEANING_SHIFT = ['지문 밖 진술', '부분을 전체로', '범위·정도', '대상', '주체', '관계·인과', '방향', '화행', '시점'];
const ONE_PART = ['범위·정도', '시점', '대상', '주체', '방향', '관계·인과'];

const ROOTS = [
  { id: 'R1', branch: 'A', ab: [['A1'], ['B1', 'B5']],
    statement: '대의·빈칸·요약·심경·함의형에서 정답은 지문의 중심 진술 하나(주장·용건·결과·대조의 한쪽·감정 단서)를 같은 뜻 다른 말로 옮긴 것이다 — 단, 정답이 지문 말을 그대로 옮긴 문항(4)과 사건 차례를 비유로 압축한 제목(1)에서는 「뜻이 겹치는 선지」를 찾는 동작이 깨진다.',
    rule: 'type: how ∈ {바꿔 말하기, 비유로 압축, 비유 풀기, 감정어로 옮김} ∧ (what ∈ 중심 진술 8종 ∨ must_do ∋ 중심 문장 동작 8종) · evidence: signal ≠ 없음(근거 문장에 표지가 보임) ∧ 뜻을 바꾼 오답(change ∈ 지문 밖 진술·범위·대상·주체·관계·방향·화행·시점·부분을 전체로) ≥ 2',
    type: (v) => PARA.includes(v.answer_make.how) && (CORE_WHAT.includes(v.answer_make.what) || md(v, CORE_MD)),
    ev: (v) => v.evidence.signal !== '없음' && L(v).filter((l) => MEANING_SHIFT.includes(l.change)).length >= 2 },
  { id: 'R2', branch: 'A', ab: [['A3'], ['B4']],
    statement: '빈칸·어휘·심경·요약형에서 정답 자리의 말은 글 흐름이 요구하는 방향(긍정/부정·증감·찬반)으로 정해지고 가장 가까운 오답은 그 방향만 뒤집는다 — 단, 대의형(요지·주제·제목·목적)에서는 방향 오답이 소수이고, 어휘형에서는 방향이 정답 쪽에만 있다.',
    rule: 'type: must_do ∋ {빈칸의 긍정·부정 방향을 정한다, 밑줄 낱말을 문맥 방향과 맞댄다} ∨ how = 반대말 넣기 ∨ (how ∈ 재진술 ∧ what ∈ {감정 단서, 낱말의 문맥 방향}) · evidence: 오답 change=방향 ≥ 1 ∨ signal ∈ {부정어, 대조·전환}',
    type: (v) => md(v, ['빈칸의 긍정·부정 방향을 정한다', '밑줄 낱말을 문맥 방향과 맞댄다']) || v.answer_make.how === '반대말 넣기' || (PARA.includes(v.answer_make.how) && ['감정 단서', '낱말의 문맥 방향'].includes(v.answer_make.what)) || md(v, ['앞·뒤 감정 단서를 나눠 찾는다', '요약문 칸마다 지문 근거 구절을 찾는다']),
    ev: (v) => ch(v, '방향') >= 1 || ['부정어', '대조·전환'].includes(v.evidence.signal) },
  { id: 'R3', branch: 'B', ab: [['A4'], ['B2']],
    statement: '순서·삽입·무관·지칭·연결어형에서 문장의 자리는 고리(지시어·연결어·대조 표지·되받는 말)가 정한다 — 단, 근거 문장에 표지가 보이지 않는 문항(약 1/6)에서는 고리가 표지가 아니라 내용 논리(일반→예시·문제→해결·시간 차례)로 이어진다.',
    rule: 'type: how ∈ {고리 맞추기, 지시 갈아 끼움, 화제 이탈 삽입} · evidence: signal ∈ {지시어, 연결어, 대조·전환, 되풀이}',
    type: (v) => LINK.includes(v.answer_make.how),
    ev: (v) => ['지시어', '연결어', '대조·전환', '되풀이'].includes(v.evidence.signal) },
  { id: 'R4', branch: 'C', ab: [['A5'], ['B3']],
    statement: '안내·도표·일치·어휘·어법형에서 선지 하나는 지문의 한 줄(한 자리)에 대응하고 틀린 선지는 그 줄에서 한 성분(수치·시점·범위·대상·방향·형태)만 어긋난다 — 단, 「일치하는 것」 발문에서는 참·거짓이 뒤집히고, 성분 하나가 아니라 관계 전체가 바뀐 선지는 이 맞댐으로 다 걸러지지 않는다.',
    rule: 'type: how ∈ {한 성분 비틀기, 그대로 옮김, 수치 계산, 형태 어긋냄, 반대말 넣기} ∧ (참 선지 ≥ 3 ∨ must_do ∋ {선지를 지문 해당 줄과 하나씩 맞댄다, 수치를 읽어 차이·순위를 계산한다}) · evidence: span ∈ {한 문장 안, 도표·안내 항목} ∧ 참이 아닌 오답이 모두 한 성분 변경',
    type: (v) => LINE.includes(v.answer_make.how) && (nTrue(v) >= 3 || md(v, ['선지를 지문 해당 줄과 하나씩 맞댄다', '수치를 읽어 차이·순위를 계산한다'])),
    ev: (v) => ['한 문장 안', '도표·안내 항목'].includes(v.evidence.span) && L(v).every((l) => l.change === '바뀜 없음(참)' || ONE_PART.includes(l.change)) },
  { id: 'R5', branch: 'A', ab: [['A2'], null],
    statement: '목적·요지·주제·제목·주장·빈칸·함의형에서 오답의 주된 꼴은 지문 낱말·소재를 붙든 채 지문이 하지 않은 말로 옮겨 가는 것이다 — 단, 요약·심경형과 빈칸의 약 4할에서는 오답이 지문 안의 말을 방향·관계만 비틀어 만들어져(R2) 「지문에 없는 말 지우기」가 통하지 않는다.',
    rule: 'type: how ∈ 재진술 4종 ∧ type_id ∈ 대의·빈칸·함의 9유형(A2 범위) · evidence: keep=지문 낱말·소재 ∧ change=지문 밖 진술 인 오답 ≥ 2',
    type: (v) => PARA.includes(v.answer_make.how) && ['R-PURPOSE', 'R-GIST', 'R-TOPIC', 'R-TITLE', 'R-BLANK', 'X-TITLE', 'X-BLANK', 'R-CLAIM', 'R-IMPLY'].includes(v.type_id),
    ev: (v) => L(v).filter((l) => l.keep === '지문 낱말·소재' && l.change === '지문 밖 진술').length >= 2 },
];

const memberOf = (src, ids) => new Set(Object.entries(src.item_roots).filter(([, r]) => r.some((x) => ids.includes(x))).map(([k]) => k));
const jacc = (a, b) => { const u = new Set([...a, ...b]); let i = 0; for (const x of a) if (b.has(x)) i++; return { a: a.size, b: b.size, both: i, jaccard: +(i / u.size).toFixed(3) }; };
const typeAll = {}; for (const [, v] of items) typeAll[v.type_id] = (typeAll[v.type_id] || 0) + 1;
const item_roots = {}, item_ev = {}, out = [];
for (const r of ROOTS) {
  const types = {}, hit = new Set(); let evHit = 0;
  for (const [k, v] of items) if (r.type(v)) {
    hit.add(k); types[v.type_id] = (types[v.type_id] || 0) + 1; (item_roots[k] ??= []).push(r.id);
    if (r.ev(v)) { evHit++; (item_ev[k] ??= []).push(r.id); }
  }
  const scope = Object.keys(types).filter((t) => types[t] / typeAll[t] >= 0.5);
  const forms = {}, ex = {}; let cn = 0;
  for (const [k, v] of items) {
    if (!scope.includes(v.type_id)) continue;
    const inT = hit.has(k); if (inT && r.ev(v)) continue;
    cn++;
    const f = inT ? `${v.type_id} · 근거 칸 불일치: signal=${v.evidence.signal} · span=${v.evidence.span} · change=[${[...new Set(L(v).map((l) => l.change))].join(',')}]`
      : `${v.type_id} · 유형 규칙 밖: how=${v.answer_make.how} · what=${v.answer_make.what}`;
    const key = inT ? `${v.type_id} · 근거 칸 불일치` : f;
    forms[key] = (forms[key] || 0) + 1; (ex[key] ??= []).length < 3 && ex[key].push(k);
  }
  const ag = r.ab[1] ? jacc(memberOf(A, r.ab[0]), memberOf(B, r.ab[1])) : { a: memberOf(A, r.ab[0]).size, b: null, both: null, jaccard: null, note: 'A 만 찾음(B 는 B1 오답 꼴로만 서술)' };
  out.push({ id: r.id, statement: r.statement, branch: r.branch, rule: r.rule, types, n: hit.size, scope_types: scope,
    from: { A: r.ab[0], B: r.ab[1] }, agreement_ab: ag,
    item_evidence: { n_match: evHit, share: +(evHit / hit.size).toFixed(3) },
    counter: { n: cn, forms: Object.entries(forms).sort((a, b) => b[1] - a[1]).map(([f, n]) => `${f} (${n})`), examples: Object.fromEntries(Object.entries(ex)) } });
}
const N = items.length;
const uncovered = items.map(([k]) => k).filter((k) => !item_roots[k]);
const unEv = items.map(([k]) => k).filter((k) => !item_ev[k]);
const unEvByType = {}; for (const k of unEv) { const t = d.items[k].type_id; unEvByType[t] = (unEvByType[t] || 0) + 1; }
const res = {
  n_items: N, excluded: [...EXCL], roots: out, item_roots, uncovered,
  coverage: {
    type_determined: { covered: N - uncovered.length, share: +((N - uncovered.length) / N).toFixed(3), gate_085: (N - uncovered.length) / N >= 0.85 },
    item_evidence: { covered: N - unEv.length, share: +((N - unEv.length) / N).toFixed(3), gate_085: (N - unEv.length) / N >= 0.85, uncovered_by_type: unEvByType, uncovered: unEv },
  },
};
fs.writeFileSync(P + 'roots.json', JSON.stringify(res, null, 1));
for (const r of out) console.log(r.id, r.branch, 'n', r.n, 'ev', r.item_evidence.share, 'AB', JSON.stringify(r.agreement_ab), 'counter', r.counter.n, '\n  types', JSON.stringify(r.types), '\n  scope', r.scope_types.join(','), '\n  ', r.counter.forms.slice(0, 10).join('\n   '), '\n  ', JSON.stringify(r.counter.examples).slice(0, 600));
console.log('coverage', JSON.stringify({ ...res.coverage, item_evidence: { ...res.coverage.item_evidence, uncovered: unEv.length } }), '\nuncovered(type)', uncovered.join(' '));
const multi = {}; for (const k in item_roots) { const s = item_roots[k].join('+'); multi[s] = (multi[s] || 0) + 1; } console.log(multi);
