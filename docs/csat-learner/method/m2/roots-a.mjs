// docs/csat-learner/method/m2/roots-a.mjs — M2 뿌리조 A: item-design.json 에서 뿌리 소속을 기계 판정 (node docs/csat-learner/method/m2/roots-a.mjs)
import fs from 'fs';
const d = JSON.parse(fs.readFileSync('apps/web/src/lib/csat/method/item-design.json', 'utf8'));
const EXCL = new Set(['2023', 'M2409', '2018']); // 2차 holdout
const items = Object.entries(d.items).filter(([k]) => !EXCL.has(k.split('#')[0]));
const L = (v) => Object.values(v.lures || {});
const nTrue = (v) => L(v).filter((l) => l.change === '바뀜 없음(참)').length;
const PARA = new Set(['바꿔 말하기', '비유로 압축', '비유 풀기', '감정어로 옮김']);
const CORE = new Set(['주장 문장', '인과의 결과', '대조의 한쪽', '반복된 말', '용건 문장', '비유 대상', '감정 단서', '낱말의 문맥 방향']);
const LINK = new Set(['고리 맞추기', '지시 갈아 끼움', '화제 이탈 삽입']);
const LINE = new Set(['한 성분 비틀기', '그대로 옮김', '수치 계산', '형태 어긋냄', '반대말 넣기', '지시 갈아 끼움', '화제 이탈 삽입']);
const roots = [
  { id: 'A1', statement: '정답은 지문의 중심 진술(주장·결과·대조의 한쪽·용건·감정·비유 대상)을 같은 뜻 다른 말로 다시 쓴 것이다 — 낱말이 아니라 뜻이 겹치는 선지가 답이다.',
    rule: 'answer_make.how ∈ {바꿔 말하기, 비유로 압축, 비유 풀기, 감정어로 옮김} 이고 answer_make.what ∈ {주장 문장, 인과의 결과, 대조의 한쪽, 반복된 말, 용건 문장, 비유 대상, 감정 단서, 낱말의 문맥 방향}',
    test: (v) => PARA.has(v.answer_make.how) && CORE.has(v.answer_make.what) },
  { id: 'A2', statement: '오답은 지문의 낱말·소재를 붙든 채 지문이 하지 않은 말(지문 밖 진술)로 옮겨 간다 — 낱말이 겹친다는 것은 답의 근거가 아니다.',
    rule: 'lures 가운데 keep=지문 낱말·소재 이고 change=지문 밖 진술 인 선지가 2개 이상',
    test: (v) => L(v).filter((l) => l.keep === '지문 낱말·소재' && l.change === '지문 밖 진술').length >= 2 },
  { id: 'A3', statement: '정답과 가장 가까운 오답은 같은 소재에서 방향(긍정↔부정·증가↔감소·찬↔반)만 뒤집는다 — 근거 문장의 방향을 먼저 정해야 가려진다.',
    rule: 'lures 가운데 change=방향 이 1개 이상, 또는 answer_make.how=반대말 넣기, 또는 must_do 에 「방향」이 든 동작',
    test: (v) => L(v).some((l) => l.change === '방향') || v.answer_make.how === '반대말 넣기' || v.must_do.some((m) => m.includes('방향')) },
  { id: 'A4', statement: '문장의 자리는 내용이 아니라 고리(지시어·연결어·되받는 말)가 정한다 — 고리가 끊기거나 엉뚱한 것을 가리키는 곳이 답이다.',
    rule: 'answer_make.how ∈ {고리 맞추기, 지시 갈아 끼움, 화제 이탈 삽입}',
    test: (v) => LINK.has(v.answer_make.how) },
  { id: 'A5', statement: '사실·형태 판정형은 선지마다 지문의 해당 한 줄(한 자리)과 맞대면 되고, 틀린 선지는 그 줄에서 한 성분(수치·시점·범위·대상·형태)만 어긋난다.',
    rule: 'answer_make.how ∈ {한 성분 비틀기, 그대로 옮김, 수치 계산, 형태 어긋냄, 반대말 넣기, 지시 갈아 끼움, 화제 이탈 삽입} 이고 (바뀜 없음(참) 선지 ≥3 또는 must_do 에 「선지를 지문 해당 줄과 하나씩 맞댄다」)',
    test: (v) => LINE.has(v.answer_make.how) && (nTrue(v) >= 3 || v.must_do.includes('선지를 지문 해당 줄과 하나씩 맞댄다')) },
];
const byType = {}; for (const [, v] of items) byType[v.type_id] = (byType[v.type_id] || 0) + 1;
const item_roots = {}; const out = [];
for (const r of roots) {
  const types = {}; const hit = new Set();
  for (const [k, v] of items) if (r.test(v)) { hit.add(k); types[v.type_id] = (types[v.type_id] || 0) + 1; (item_roots[k] ??= []).push(r.id); }
  // 범위 = 그 유형 문항의 50% 이상에서 뿌리가 성립하는 유형
  const scope = Object.keys(types).filter((t) => types[t] / byType[t] >= 0.5);
  const forms = {}; let cn = 0;
  for (const [k, v] of items) if (scope.includes(v.type_id) && !hit.has(k)) {
    cn++; const f = `${v.type_id}: how=${v.answer_make.how} · what=${v.answer_make.what} · lure.change=[${[...new Set(L(v).map((l) => l.change))].join(',')}]`;
    forms[f] = (forms[f] || 0) + 1;
  }
  out.push({ id: r.id, statement: r.statement, rule: r.rule, types, n: hit.size, scope_types: scope,
    counter: { n: cn, forms: Object.entries(forms).sort((a, b) => b[1] - a[1]).map(([f, n]) => `${f} (${n})`) } });
}
const uncovered = items.map(([k]) => k).filter((k) => !item_roots[k]);
const res = { roots: out, item_roots, uncovered, coverage_pct: +(100 * (items.length - uncovered.length) / items.length).toFixed(1), n_items: items.length };
const tcPath = 'docs/csat-learner/method/m2/type-conditions-a.json';
if (fs.existsSync(tcPath)) { const tc = JSON.parse(fs.readFileSync(tcPath, 'utf8')); for (const r of out) r.type_condition = Object.fromEntries(Object.keys(r.types).filter((t) => r.scope_types.includes(t)).map((t) => [t, tc[r.id]?.[t] ?? ''])); }
fs.writeFileSync('docs/csat-learner/method/m2/roots-a.json', JSON.stringify(res, null, 1));
for (const r of out) console.log(r.id, r.n, JSON.stringify(r.types), 'scope', r.scope_types.join(','), 'counter', r.counter.n, '\n  ', r.counter.forms.slice(0, 8).join('\n   '));
console.log('coverage', res.coverage_pct, 'uncovered', uncovered.length, uncovered.join(' '));
const multi = {}; for (const k in item_roots) { const s = item_roots[k].join('+'); multi[s] = (multi[s] || 0) + 1; } console.log(multi);
