// docs/csat-learner/method/m3b/criteria-g1.mjs
// M3 기준 v2 · g1(A 축) — 읽기 전용 · 재실행 안전. 모든 숫자·예시 id 를 m1b-matrix.json 에서 다시 센다.
// 실행: node docs/csat-learner/method/m3b/criteria-g1.mjs [--check]
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = join(HERE, '../../../..')
const rd = (p) => JSON.parse(readFileSync(join(ROOT, p), 'utf8'))
const M = rd('scripts/csat/method/m1b/m1b-matrix.json')
const GATE = rd('scripts/csat/method/m1b/gate-m1b-final.result.json')
const ROOTS = rd('docs/csat-learner/method/m2b/roots-final.json').support1.roots

const HOLDOUT = /^(2026|M2706|M2609|2019|M2106)#/
const items = Object.entries(M.items).filter(([id]) => !HOLDOUT.test(id))
const ofType = (t) => items.filter(([, v]) => v.type === t)
const has = (v, axis, g) => (v[axis] || {})[g] > 0
const hasLure = (v, g) => Object.values(v.lures || {}).some((o) => o[g] > 0)
const pct = (a, b) => Math.round((a / b) * 1000) / 10
// 예시 id: 받침 2 를 앞에, 최대 3개
const pick = (list, score) => list.map(([id, v]) => [id, score(v)]).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id]) => id)
const top = (o) => Object.entries(o || {}).sort((a, b) => b[1] - a[1])

// ---- 학생 문장(저자 입력) · 숫자는 아래에서 계산 ----
const SPEC = {
  'R-PURPOSE': {
    essence: '받는 사람에게 바라는 일 하나를 다른 말로 묶어 낸다.',
    entry: '보내는 이와 받는 이를 보고 용건 자리를 정한다.',
    method: [
      ['축 문장 잡기', '요청·안내 문장을 보고 이미 된 일과 바라는 일을 가른다.'],
      ['층위·비유 옮기기', '돌려 말한 부탁을 보고 실제로 시키는 행동을 정한다.'],
    ],
    conditions: [
      { when: '용건 대신 사정 설명이 길게 이어지는 글', pred: (v) => !has(v, 'signal', '용건·당위 잡기'), then: '끝 문장이 사정인지 부탁인지 다시 가른다.' },
      { when: '용건이 여러 문장에 흩어진 글', pred: (v) => has(v, 'must_do', '재진술 대응·합치기'), then: '흩어진 부탁을 한 동사로 합쳐 맞댄다.' },
    ],
    neighbor: { types: ['R-CLAIM'], split: '목적은 받는 사람이 할 일, 주장은 필자의 판단이다.' },
    lures: [
      ['한 성분 바꾸기', '선지 동사를 보고 지문의 부탁 동사와 같은가?'],
      ['지문 밖에서 끌어오기', '선지가 전제한 일을 보고 지문에 실제로 있는가?'],
    ],
    roots: ['R1'],
    v1key: 'R-PURPOSE',
  },
  'R-CLAIM': {
    essence: '필자의 판단 문장을 방향까지 살려 다른 말로 옮긴다.',
    entry: '글의 화제를 보고 필자가 어느 쪽 편인지 정한다.',
    method: [
      ['축 문장 잡기', '판단·당위 문장을 보고 필자 말과 남의 말을 가른다.'],
      ['관계로 방향 정하기', '역접·부정을 보고 필자가 찬성인지 반대인지 정한다.'],
    ],
    conditions: [
      { when: '선지가 지문 말을 구도째 바꿔 쓴 경우', pred: (v) => has(v, 'how', '말꼴·구도 바꿔 담기'), then: '바뀐 말꼴 속 판단 방향만 따로 맞댄다.' },
      { when: '판단이 비유로 감싸인 글', pred: (v) => has(v, 'must_do', '층위·비유 옮기기'), then: '비유를 풀어 필자가 권하는 행동을 정한다.' },
    ],
    neighbor: { types: ['R-PURPOSE', 'R-GIST'], split: '주장 선지는 당위(해야 한다)꼴, 요지 선지는 서술꼴이다.' },
    lures: [
      ['방향·극성 뒤집기', '선지가 권하는 방향을 보고 필자 결론과 방향이 같은가?'],
      ['없는 서술 얹기', '선지 처방을 보고 필자가 지문에서 요구하는가?'],
    ],
    roots: ['R1', 'R2'],
    v1key: 'R-CLAIM',
  },
  'R-GIST': {
    essence: '필자가 되돌아오는 말을 합쳐 한 문장으로 올린다.',
    entry: '거듭 나오는 화제를 보고 축이 될 문장을 정한다.',
    method: [
      ['축 문장 잡기', '결론 쪽 문장을 보고 사례와 요점을 가른다.'],
      ['재진술 대응·합치기', '같은 뜻 다른 말을 보고 한 줄로 묶일지 정한다.'],
      ['관계로 방향 정하기', '역접 뒤 문장을 보고 필자가 기운 쪽을 정한다.'],
    ],
    conditions: [
      { when: '결론이 비유·추상으로 적힌 글', pred: (v) => has(v, 'must_do', '층위·비유 옮기기'), then: '비유를 풀어 선지 말과 같은 층위인지 맞댄다.' },
      { when: '선지가 지문 말을 구도째 바꾼 경우', pred: (v) => has(v, 'how', '말꼴·구도 바꿔 담기'), then: '주체와 방향만 남겨 지문 결론과 맞댄다.' },
    ],
    neighbor: { types: ['R-TOPIC', 'R-CLAIM'], split: '요지는 문장(주장), 주제는 명사구(대상+관점)다.' },
    lures: [
      ['없는 서술 얹기', '선지 서술을 보고 지문 결론이 실제로 말하는가?'],
      ['지문 밖에서 끌어오기', '선지 가치 기준을 보고 지문에 나오는가?'],
    ],
    roots: ['R1', 'R2'],
    v1key: 'R-GIST',
  },
  'R-TOPIC': {
    essence: '되돌아오는 대상과 관점을 명사구 하나로 묶는다.',
    entry: '거듭 나오는 대상을 보고 글의 화제를 정한다.',
    method: [
      ['축 문장 잡기', '결론 문장을 보고 대상과 필자 관점을 가른다.'],
      ['관계로 방향 정하기', '역접·비판을 보고 필자가 기운 쪽을 정한다.'],
    ],
    conditions: [
      { when: '통념을 꺾고 들어가는 글', pred: (v) => has(v, 'must_do', '관계로 방향 정하기'), then: '꺾인 뒤 문장을 기준으로 선지 관점을 맞댄다.', idsPrefer: 'R2' },
      { when: '25~28번 자리에 놓인 주제 문항', pred: (v) => v.band !== '18~24', then: '번호가 달라도 같은 걸음으로 대상·관점을 맞댄다.' },
    ],
    neighbor: { types: ['R-GIST', 'R-TITLE'], split: '주제는 대상+관점, 제목은 그것을 줄이거나 비튼 말이다.' },
    lures: [
      ['지문 밖에서 끌어오기', '선지 범위를 보고 지문이 다루는 범위와 같은가?'],
      ['방향·극성 뒤집기', '선지 관점을 보고 지문 비판 방향과 같은가?'],
    ],
    roots: ['R1', 'R2'],
    v1key: 'R-TOPIC',
  },
  'R-TITLE': {
    essence: '글의 축을 짧게 줄이거나 비튼 말로 담는다.',
    entry: '거듭 나오는 대상을 보고 제목에 들 핵심어를 정한다.',
    method: [
      ['축 문장 잡기', '결론 문장을 보고 제목에 들 대상과 방향을 가른다.'],
      ['관계로 방향 정하기', 'Yet·But 뒤를 보고 필자가 세운 쪽을 정한다.'],
    ],
    conditions: [
      { when: '제목이 비유·의문꼴인 경우', pred: (v) => has(v, 'must_do', '층위·비유 옮기기'), then: '비유를 풀어 그 뜻이 결론과 같은지 맞댄다.' },
      { when: '25~28번 자리에 놓인 제목 문항', pred: (v) => v.band !== '18~24', then: '번호가 달라도 같은 걸음으로 핵심어를 맞댄다.' },
    ],
    neighbor: { types: ['R-TOPIC', 'X-TITLE'], split: '제목 선지는 말꼴을 비틀어 겉말이 지문과 닮는다.' },
    lures: [
      ['없는 서술 얹기', '제목의 행위 주체를 보고 지문에서 그 일을 하는가?'],
      ['겉모양으로 낚기', '지문 낱말이 든 제목을 보고 중심 관계도 같은가?'],
    ],
    roots: ['R1', 'R2'],
    v1key: 'R-TITLE',
  },
  'X-TITLE': {
    essence: '긴 글 전체의 축을 제목 하나로 줄여 담는다.',
    entry: '단락마다 돌아오는 대상을 보고 글 전체 화제를 정한다.',
    method: [
      ['축 문장 잡기', '끝 단락 결론을 보고 앞 단락 사례와 요점을 가른다.'],
      ['층위·비유 옮기기', '비유·추상 제목을 보고 풀어서 결론과 맞댄다.'],
    ],
    conditions: [
      { when: '첫 단락에서 화제가 바로 서지 않는 글', pred: (v) => !has(v, 'entry', '화제·축 세우기'), then: '끝 단락 결론부터 보고 화제를 거꾸로 정한다.' },
      { when: '단락 사이 대조로 방향이 바뀌는 글', pred: (v) => has(v, 'must_do', '관계로 방향 정하기'), then: '바뀐 뒤 쪽 단락을 기준으로 방향을 맞댄다.', idsPrefer: 'R1' },
    ],
    neighbor: { types: ['R-TITLE'], split: '장문 제목은 한 단락만 담은 선지가 많이 섞인다.' },
    lures: [
      ['부분을 전체로 올리기', '제목이 담은 범위를 보고 한 단락뿐인가 전체인가?'],
      ['방향·극성 뒤집기', '제목의 행동을 보고 필자가 결론에서 권하는가?'],
    ],
    roots: ['R1'],
    v1key: 'X-TITLE',
  },
  'R-IMPLY': {
    essence: '밑줄 비유를 걷어 낸 뜻을 다른 말로 옮긴다.',
    entry: '글의 화제를 보고 밑줄이 그 축의 어느 쪽인지 정한다.',
    method: [
      ['층위·비유 옮기기', '밑줄 앞뒤 풀이를 보고 비유가 가리키는 뜻을 정한다.'],
      ['관계로 방향 정하기', '밑줄 둘레 대조를 보고 좋다·나쁘다 방향을 가른다.'],
    ],
    conditions: [
      { when: '밑줄 바로 뒤에 풀이가 없는 글', pred: (v) => !has(v, 'must_do', '관계로 방향 정하기'), then: '글 전체 결론에서 밑줄의 뜻을 찾아 맞댄다.' },
      { when: '선지가 비유를 겉말 그대로 받은 경우', pred: (v) => hasLure(v, '겉모양으로 낚기'), then: '겉말 대신 풀린 뜻이 같은지 맞댄다.' },
    ],
    neighbor: { types: ['R-GIST'], split: '함축은 밑줄 한 말, 요지는 글 전체의 축이다.' },
    lures: [
      ['방향·극성 뒤집기', '선지 방향을 보고 밑줄이 가리키는 쪽과 같은가?'],
      ['없는 서술 얹기', '선지 핵심 행위를 보고 지문에 실제로 나오는가?'],
    ],
    roots: ['R1', 'R2'],
    v1key: 'R-IMPLY',
  },
}

// v1(takeaway.ts) — 나란히 적기만 한다
const V1 = {
  'R-PURPOSE': ['이미 일어난 일은 배경, 시키는 일이 목적.', '선지에서는 동사 하나, 목적어 하나.', '결론 연결어가 사정에도 붙어 있으면, 받는 사람에게 새로 일어날 일인지 묻는다.'],
  'R-CLAIM': ['필자가 판단을 내리는 문장이 주장.', '선지는 그 판단의 방향까지 맞댄다.', '반박할 쪽의 말에도 should 가 쓰이면, 필자가 그 말에 동의하는지 묻는다.'],
  'R-GIST': ['필자가 거듭 돌아오는 말이 요지.', '선지는 주체 · 주장 · 범위, 셋 다 맞아야.', '판단 바로 앞에 결론을 닮은 경향 진단이 있으면, 정의 · 인용 · 사례 밖에서 두 번 확인되는 말만 남긴다.'],
  'R-TOPIC': ['필자가 거듭 돌아오는 말이 주제.', '선지는 대상 · 관점 · 범위를 다 맞댄다.', '판단 바로 앞에 결론을 닮은 경향 진단이 있으면, 정의 · 인용 · 사례 밖에서 두 번 확인되는 말만 남긴다.'],
  'R-TITLE': ['제목은 필자가 거듭 돌아오는 말을 줄인 것.', '비유 제목은 풀어서 주장과 맞댄다.', '제목이 의문형 · 비유면, 그 답이나 뜻이 글의 결론과 같은지 묻는다.'],
  'X-TITLE': ['제목은 필자가 거듭 돌아오는 말을 줄인 것.', '비유 제목은 풀어서 주장과 맞댄다.', '장문은 단락마다 화제가 바뀌어 보여도, 끝 단락의 결론과 맞대 본다.'],
  'R-IMPLY': ['밑줄은 글의 핵심을 비유로 바꾼 말.', '비유를 걷어 낸 뜻과 같은 선지.', '밑줄 바로 뒤에 풀이가 없으면, 앞쪽이나 글 전체의 대조에서 찾는다.'],
}

const out = {}
for (const [t, s] of Object.entries(SPEC)) {
  const list = ofType(t)
  const n = list.length
  const mx = M.matrix[t]
  if (mx.items !== n) throw new Error(`${t}: matrix ${mx.items} != items ${n}`)
  const cnt = (pred) => list.filter(([, v]) => pred(v)).length
  const [howTop, howN] = top(mx.how)[0]
  const [entTop, entN] = top(mx.entry)[0]
  const ce = Object.entries(ROOTS).flatMap(([r, o]) => o.counterexamples.ids.filter((id) => M.items[id]?.type === t).map((id) => [r, id]))
  const method = s.method.map(([g, step]) => {
    const sub = list.filter(([, v]) => has(v, 'must_do', g))
    return { step, group: g, n: sub.length, ids: pick(sub, (v) => v.must_do[g]) }
  })
  const conditions = s.conditions.map((c) => {
    const sub = list.filter(([, v]) => c.pred(v))
    let ids = pick(sub, () => 0)
    if (c.idsPrefer) { const pref = ce.filter(([r, id]) => r === c.idsPrefer && sub.some(([x]) => x === id)).map(([, id]) => id); ids = [...new Set([...pref, ...ids])].slice(0, 3) }
    return { when: c.when, n: sub.length, pct: pct(sub.length, n), then: c.then, ids }
  })
  const twoN = cnt((v) => v.two_path.length > 0)
  const twoOpt = list.reduce((a, [, v]) => a + v.two_path.length, 0)
  const lure_questions = s.lures.map(([g, ask]) => {
    const sub = list.filter(([, v]) => hasLure(v, g))
    return { ask, group: g, n: sub.length, ids: pick(sub, (v) => Math.max(...Object.values(v.lures).map((o) => o[g] || 0))) }
  })
  lure_questions.push({ note: 'two_path', text: `한 오답을 두 물음으로 거를 수 있다 — two_path 선지 ${twoOpt}개가 ${twoN}/${n}문항에 있다.`, n: twoN, ids: pick(list.filter(([, v]) => v.two_path.length), (v) => v.two_path.length) })
  const fail = GATE.summary.fail[t]
  const relN = mx.must_do['관계로 방향 정하기'] || 0
  const weak = []
  if (fail) weak.push(`관문 M1b 미통과: ${fail.join(' · ')}`)
  if (n < 20) weak.push(`표본 ${n}<20`)
  if (entN / n < 0.8) weak.push(`entry 받침 ${entN}/${n} — 나머지 문항은 들머리 갈래 미일치`)
  if (ce.length) weak.push(`M2 반례 ${ce.length}건(${ce.map(([r, id]) => `${r}:${id}`).join(' ')})`)
  const [v1c, v1m, v1b] = V1[s.v1key]
  out[t] = {
    n,
    essence: { text: s.essence, basis: `how ${howTop} ${howN}/${n}` },
    entry: { text: s.entry, basis: `entry ${entTop} ${entN}/${n} (${pct(entN, n)}%)` },
    method,
    conditions,
    neighbor: s.neighbor,
    lure_questions,
    roots: s.roots,
    branch: 'A',
    v1: { core: v1c, method: v1m, but: v1b },
    why_changed: `v1 은 정답 꼴 서술, v2 는 보고 가르는 동작 — 최다 must_do ${top(mx.must_do)[0][0]} ${top(mx.must_do)[0][1]}/${n}, 관계로 방향 정하기 ${relN}/${n}, 최다 lures ${top(mx.lures)[0][0]} ${top(mx.lures)[0][1]}/${n}`,
    weak: weak.length ? weak.join(' / ') : '없음',
  }
}

// ---- 검증 ----
const ACT = /(을|를|에서)\s*보고.*(가른다|정한다|맞댄다|거른다|묻는다|고른다|찾아)/
const ASK = /(을|를)\s*보고.*(같은가|있는가|하는가|나오는가|말하는가|요구하는가|권하는가|전체인가)\?$/
const errs = []
for (const [t, o] of Object.entries(out)) {
  for (const m of o.method) if (!ACT.test(m.step)) errs.push(`${t} step: ${m.step}`)
  if (!ACT.test(o.entry.text)) errs.push(`${t} entry: ${o.entry.text}`)
  for (const q of o.lure_questions) if (q.ask && !ASK.test(q.ask)) errs.push(`${t} ask: ${q.ask}`)
  for (const c of o.conditions) if (!/(가른다|정한다|맞댄다)\.$/.test(c.then)) errs.push(`${t} then: ${c.then}`)
  for (const x of [...o.method, ...o.conditions, ...o.lure_questions]) if (!x.ids.length || x.ids.length > 3) errs.push(`${t} ids: ${JSON.stringify(x)}`)
}
const text = JSON.stringify({ source: ['scripts/csat/method/m1b/m1b-matrix.json', 'scripts/csat/method/m1b/gate-m1b-final.result.json', 'docs/csat-learner/method/m2b/roots-final.json', 'apps/web/src/lib/csat/takeaway.ts'], crew: 'g1', types: out }, null, 2) + '\n'
if (/(2026|M2706|M2609|2019|M2106)#/.test(text)) errs.push('holdout id present')
if (errs.length) { console.error(errs.join('\n')); process.exit(1) }
const dest = join(HERE, 'criteria-g1.json')
if (process.argv.includes('--check')) {
  const cur = readFileSync(dest, 'utf8').replace(/\r\n/g, '\n')
  if (cur !== text) { console.error('criteria-g1.json differs from recomputation'); process.exit(1) }
  console.log('check OK — all numbers recomputed, steps/asks are actions, no holdout id')
} else { writeFileSync(dest, text); console.log('wrote', dest) }
