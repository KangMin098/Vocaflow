// docs/csat-learner/method/m3/criteria-g4.mjs — M3 기준조 G4: R-FACT · X-FACT · R-NOTICE · R-CHART · R-GRAMMAR 기준 v2 (node docs/csat-learner/method/m3/criteria-g4.mjs)
// 숫자는 item-design.json(573문항: 2차 holdout 2023 · M2409 · 2018 제외)에서 다시 센다. 발문은 허용 회차 bundle-drain input.json 의 stem 만 읽는다.
// 1차 holdout(2026 · M2706 · M2609 · 2019 · M2106)은 어떤 파일도 열지 않는다 — OK 목록에 없다.
import fs from 'fs';

const d = JSON.parse(fs.readFileSync('apps/web/src/lib/csat/method/item-design.json', 'utf8'));
const OK = ['2014A', '2014B', '2015', '2016', '2017', '2020', '2021', '2022', '2024', '2025', 'M1809', 'M2006', 'M2109', 'M2206', 'M2209', 'M2306', 'M2309', 'M2406', 'M2506', 'M2509', 'M2606'];
const RECENT = (e) => /^(202[2-5]|M2[2-5]\d\d)$/.test(e);
const exam = (k) => k.split('#')[0];

const stems = {};
for (const e of OK) {
  let p = `scripts/csat/bundle-drain/${e}/input.json`;
  if (!fs.existsSync(p)) p = `scripts/csat/bundle-drain/${e}/src/input.json`;
  if (!fs.existsSync(p)) continue;
  for (const it of JSON.parse(fs.readFileSync(p, 'utf8')).items) stems[it.id] = it.stem;
}
const polarity = (k) => (stems[k] == null ? 'missing' : stems[k].includes('않') || stems[k].includes('틀린') ? 'NOT' : 'POS');

const pct = (a, b) => Math.round((a / b) * 1000) / 10;
const S = {};
for (const t of ['R-FACT', 'X-FACT', 'R-NOTICE', 'R-CHART', 'R-GRAMMAR']) {
  const its = Object.entries(d.items).filter(([k, v]) => v.type_id === t && OK.includes(exam(k)));
  const s = { n: its.length, recent_n: its.filter(([k]) => RECENT(exam(k))).length, how: {}, span: {}, signal: {}, pol: {}, polHow: {}, lureChangePOS: {}, mustdo: {} };
  for (const [k, v] of its) {
    const inc = (o, key) => (o[key] = (o[key] || 0) + 1);
    inc(s.how, v.answer_make.how); inc(s.span, v.evidence.span); inc(s.signal, v.evidence.signal);
    const p = polarity(k); inc(s.pol, p); inc(s.polHow, `${p}|${v.answer_make.how}`);
    for (const m of v.must_do) inc(s.mustdo, m);
    if (p === 'POS' || (p === 'missing' && v.answer_make.how === '그대로 옮김'))
      for (const l of Object.values(v.lures)) if (l.change !== '바뀜 없음(참)') inc(s.lureChangePOS, l.change);
  }
  S[t] = s;
}

const N = S['R-NOTICE'], C = S['R-CHART'], F = S['R-FACT'], X = S['X-FACT'], G = S['R-GRAMMAR'];
const nPosHow = N.how['그대로 옮김'], nNotHow = N.how['한 성분 비틀기'];
const lc = N.lureChangePOS; const lcTot = Object.values(lc).reduce((a, b) => a + b, 0);
const lcStr = Object.entries(lc).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(' · ');

const FACT_V1 = { core: '선지는 지문 진술의 한 성분을 바꾼다.', method: '주체 · 대상 · 행동 · 때를 하나씩 맞댄다.', but: '낱말이 지문에 그대로 있어도, 주체 · 대상 · 시점이 바뀌었으면 어긋난 진술이다.' };

const out = {
  'R-FACT': {
    n: F.n, recent_n: F.recent_n,
    essence: { text: '인물 글의 한 줄에서 한 성분만 바꿔 답으로 둔다.', basis: `how=한 성분 비틀기 ${F.how['한 성분 비틀기']}/${F.n} · span=한 문장 안 ${F.span['한 문장 안']}/${F.n} · 발문 「일치하지 않는」 ${F.pol.NOT}/${F.n}(발문 없음 ${F.pol.missing || 0})` },
    method: ['선지를 주체 · 때 · 수치 · 행동으로 끊는다.', '끊은 조각마다 지문의 그 줄을 찾아 댄다.', '한 조각이라도 어긋나면 그 선지를 고른다.'],
    conditions: [
      { when: '선지에 연도 · 나이 · 횟수가 있을 때', n: F.mustdo['수치를 읽어 차이·순위를 계산한다'] || 0, pct: pct(F.mustdo['수치를 읽어 차이·순위를 계산한다'] || 0, F.n), then: '그 수를 지문 숫자로 직접 셈해 본다.' },
    ],
    neighbor: { types: ['X-FACT', 'R-NOTICE'], split: 'R-FACT 는 한 단락 인물 글, X-FACT 는 장문 뒤 문항, R-NOTICE 는 항목표다.' },
    lure_questions: ['그 일을 한 사람이 지문과 같은가?', '그 일이 일어난 때가 지문과 같은가?', '지문의 not · never 가 선지에서 빠졌는가?'],
    roots: ['R4'], branch: 'C',
    v1: FACT_V1,
    why_changed: `핵심은 유지(한 성분 비틀기 ${F.how['한 성분 비틀기']}/${F.n}). 방법을 「성분으로 끊기 → 그 줄에 대기」 손 동작 두 걸음으로 쪼갰고, 오답 물음을 바뀐 성분(주체·때·부정)으로 바꿨다(§5.3 C 「건너뛰기 쉬운 자리」).`,
    weak: `「일치하지 않는」 발문이라 오답 4개는 모두 참으로 기록돼(바뀜 없음(참) 100%) 정답에서 어느 성분이 바뀌었는지는 item-design 칸이 없다 — 주체·때·부정 물음은 v1 과 R-NOTICE 의 성분 분포를 빌린 것이다. 수치 조건은 ${F.mustdo['수치를 읽어 차이·순위를 계산한다'] || 0}문항뿐.`,
  },
  'X-FACT': {
    n: X.n, recent_n: X.recent_n,
    essence: { text: '긴 이야기 속 한 줄에서 한 성분만 바꿔 답으로 둔다.', basis: `how=한 성분 비틀기 ${X.how['한 성분 비틀기']}/${X.n} · span=한 문장 안 ${X.span['한 문장 안']}/${X.n} · 2~3문장 ${X.span['2~3문장'] || 0}/${X.n}` },
    method: ['선지에서 인물 이름과 행동을 끊어 짚는다.', '그 인물이 나오는 줄을 찾아 하나씩 댄다.', '어긋난 조각이 있는 선지를 고른다.'],
    conditions: [
      { when: '근거가 두세 줄에 걸쳐 있을 때', n: X.span['2~3문장'] || 0, pct: pct(X.span['2~3문장'] || 0, X.n), then: '앞뒤 줄까지 이어 읽고 나서 댄다.' },
      { when: '근거 줄에 but · not 같은 말이 있을 때', n: (X.signal['대조·전환'] || 0) + (X.signal['부정어'] || 0), pct: pct((X.signal['대조·전환'] || 0) + (X.signal['부정어'] || 0), X.n), then: '그 말 뒤의 뜻으로 선지를 맞춘다.' },
    ],
    neighbor: { types: ['R-FACT'], split: '등장인물이 여럿이라 「누가」 를 바꾼 선지가 섞인다.' },
    lure_questions: ['이 행동을 한 인물이 지문과 같은가?', '그 일의 앞뒤 순서가 지문과 같은가?', '근거 줄의 but · not 를 건너뛰지 않았는가?'],
    roots: ['R4'], branch: 'C',
    v1: FACT_V1,
    why_changed: `v1 은 R-FACT 와 한 문장(FACT)을 나눠 썼다. 근거가 두세 줄에 걸친 ${X.span['2~3문장'] || 0}/${X.n}과 대조·부정 신호 ${(X.signal['대조·전환'] || 0) + (X.signal['부정어'] || 0)}/${X.n}이 R-FACT(신호 ${(F.signal['대조·전환'] || 0)}/${F.n})보다 많아 조건으로 따로 세웠다.`,
    weak: `M2 R4 반례 「X-FACT · 근거 칸 불일치」 6문항이 바로 2~3문장 근거다 — 한 줄 맞댐이 다 맞지 않는 곳. 정답에서 바뀐 성분 칸은 R-FACT 처럼 기록이 없다.`,
  },
  'R-NOTICE': {
    n: N.n, recent_n: N.recent_n,
    essence: { text: '안내 항목 하나를 그대로 옮기거나 한 성분만 바꾼다.', basis: `how=그대로 옮김 ${nPosHow}/${N.n} · 한 성분 비틀기 ${nNotHow}/${N.n} · span=도표·안내 항목 ${N.span['도표·안내 항목']}/${N.n}` },
    method: ['발문에서 「일치하는」 인지 「않는」 인지 먼저 표시한다.', '선지마다 안내문의 같은 항목 줄을 찾아 댄다.', '날짜 · 금액 · 대상 칸을 하나씩 같음 · 다름으로 적는다.'],
    conditions: [
      { when: '발문이 「일치하는 것」일 때', n: nPosHow, pct: pct(nPosHow, N.n), then: '네 선지가 틀리니, 다 맞는 하나를 찾는다.' },
      { when: '발문이 「일치하지 않는 것」일 때', n: nNotHow, pct: pct(nNotHow, N.n), then: '네 선지가 맞으니, 어긋난 하나를 찾는다.' },
    ],
    neighbor: { types: ['R-CHART', 'R-FACT'], split: '도표는 셈을 해야 하고, 안내문은 항목 줄만 찾으면 된다.' },
    lure_questions: ['대상 나이 · 인원 범위가 안내와 같은가?', '가능 · 불가가 뒤집히지 않았는가?', '날짜 · 마감 시점이 안내와 같은가?'],
    roots: ['R4'], branch: 'C',
    v1: { core: '안내문은 대상 · 조건 · 숫자로 이뤄진다.', method: '선지 항목을 안내문 항목에 하나씩 맞댄다.', but: '숫자가 맞아도, 대상이나 조건이 바뀌었으면 어긋난 진술이다.' },
    why_changed: `v1 은 발문 방향을 나누지 않았다. 발문 실측 POS ${N.pol.POS} · NOT ${N.pol.NOT} · 발문 없음 ${N.pol.missing}(발문 있는 문항에서 POS=그대로 옮김, NOT=한 성분 비틀기가 모두 일치 → how 로 ${nPosHow}/${nNotHow} 셈). 「일치하는」 문항의 틀린 선지 성분: ${lcStr}(계 ${lcTot}) — 범위 · 방향(가능/불가) · 시점 순이라 물음 순서를 이것으로 정했다.`,
    weak: `발문 텍스트가 없는 ${N.pol.missing}문항은 how 로 방향을 추정했다. 「일치하지 않는」 문항은 정답의 바뀐 성분 칸이 없어 성분 분포는 「일치하는」 쪽 선지에서만 왔다.`,
  },
  'R-CHART': {
    n: C.n, recent_n: C.recent_n,
    essence: { text: '도표 값을 셈한 비교 하나를 틀리게 적어 둔다.', basis: `how=수치 계산 ${C.how['수치 계산']}/${C.n} · 한 성분 비틀기 ${C.how['한 성분 비틀기']}/${C.n} · 발문 「일치하지 않는」 ${C.pol.NOT}/${C.n}` },
    method: ['선지의 범주 · 연도 칸을 도표에서 손으로 짚는다.', '두 값의 차 · 배수 · 순위를 직접 셈한다.', '셈한 값과 선지의 말이 다르면 고른다.'],
    conditions: [
      { when: '선지가 차 · 배수 · 순위를 말할 때', n: C.how['수치 계산'], pct: pct(C.how['수치 계산'], C.n), then: '두 값을 적고 직접 셈한 뒤 댄다.' },
      { when: '선지가 값 하나만 말할 때', n: C.how['한 성분 비틀기'], pct: pct(C.how['한 성분 비틀기'], C.n), then: '범주 · 연도 이름이 바뀌었는지 본다.' },
    ],
    neighbor: { types: ['R-NOTICE'], split: '안내문은 항목만 찾으면 되지만 도표는 셈을 해야 갈린다.' },
    lure_questions: ['셈한 차 · 배수가 선지의 수와 같은가?', '「가장 높다」 의 범주가 정말 1위인가?', '연도 · 집단 이름이 서로 바뀌지 않았는가?'],
    roots: ['R4'], branch: 'C',
    v1: { core: '선지는 도표 값을 비교 · 순위로 말한다.', method: '범주와 단위를 확인하고 직접 계산한다.', but: '원본 도표를 확인할 수 없으면, 값을 정하지 않고 방법만 남긴다.' },
    why_changed: `핵심 유지. 수치 계산 ${C.how['수치 계산']}/${C.n}(${pct(C.how['수치 계산'], C.n)}%) 대 한 성분 비틀기 ${C.how['한 성분 비틀기']}/${C.n}로 갈라 조건 둘을 세웠다 — 셈이 필요 없는 소수형은 이름 바꿈만 본다.`,
    weak: `must_do 가 「계산」 ${C.mustdo['수치를 읽어 차이·순위를 계산한다']} · 「맞댄다」 ${C.mustdo['선지를 지문 해당 줄과 하나씩 맞댄다']} 로 모든 문항에 둘 다 붙어 있어 조건을 how 로만 갈랐다. 차 · 배수 · 순위 중 무엇인지는 칸이 없다.`,
  },
  'R-GRAMMAR': {
    n: G.n, recent_n: G.recent_n,
    essence: { text: '밑줄 하나의 형태를 문장 구조와 어긋나게 둔다.', basis: `how=형태 어긋냄 ${G.how['형태 어긋냄']}/${G.n} · span=한 문장 안 ${G.span['한 문장 안']}/${G.n} · signal=없음 ${G.signal['없음']}/${G.n}` },
    method: ['밑줄이 든 절의 주어와 동사를 짚는다.', '밑줄 자리에 와야 할 형태를 먼저 정한다.', '정한 형태와 밑줄이 다르면 고른다.'],
    conditions: [],
    neighbor: { types: ['R-VOCAB'], split: '어휘는 뜻의 방향이, 어법은 자리의 형태가 어긋난다.' },
    lure_questions: ['밑줄을 지워도 그 절에 빈 자리가 남는가?', '주어의 수와 동사 꼴이 맞는가?', '우리말 뜻이 통해서 넘긴 밑줄이 있는가?'],
    roots: ['R4'], branch: 'C',
    v1: { core: '밑줄 자리가 요구하는 형태를 먼저 정한다.', method: '뜻이 아니라 구조로 맞댄다.', but: '우리말로 옮겨 뜻이 통해 버리면, 밑줄을 지우고 그 절에 빈 자리가 있는지 센다.' },
    why_changed: `유지(형태 어긋냄 ${G.how['형태 어긋냄']}/${G.n} · must_do 「밑줄 자리의 문법 조건」 ${G.mustdo['밑줄 자리의 문법 조건을 판정한다']}/${G.n}). 걸음만 「절 구조 짚기 → 자리 형태 정하기」 손 동작으로 쪼갰다.`,
    weak: `R4 소속은 뿌리조 A(A5: 형태 어긋냄 + 참 선지 ≥3)만 넣었고 B 는 뿌리 없이 두었다. 「선지 하나 = 한 자리, 틀린 것은 한 성분」 이라는 꼴은 맞지만, 대는 상대가 지문의 다른 줄이 아니라 그 문장의 구조라서 C 갈래 「지문 그 자리에 대기」 와는 손 동작이 다르다. 소수 방식이 없어(모든 칸 100%) 조건을 세우지 못했고, 문법 항목(수 일치 · 관계사 등) 칸이 없어 물음 순서는 분포 근거가 없다.`,
  },
};

fs.writeFileSync('docs/csat-learner/method/m3/criteria-g4.json', JSON.stringify(out, null, 1) + '\n');
console.log(JSON.stringify({ n: Object.fromEntries(Object.entries(S).map(([t, s]) => [t, [s.n, s.recent_n, s.pol]])), noticeLurePOS: lc }));
