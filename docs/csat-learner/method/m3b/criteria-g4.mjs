// docs/csat-learner/method/m3b/criteria-g4.mjs
// M3 기준 v2 — g4 C 맞댐(R-FACT · X-FACT · R-NOTICE · R-CHART · R-GRAMMAR · R-REFER · X-REFER).
// 읽기만 한다(입력 파일을 고치지 않음) · 재실행 안전 · 출력은 criteria-g4.json 하나.
// 모든 숫자(n · pct · 받침 수 · 예시 id)는 아래 입력에서 다시 센다. 문장만 손으로 쓴다.
// 실행: node docs/csat-learner/method/m3b/criteria-g4.mjs        (생성)
//       node docs/csat-learner/method/m3b/criteria-g4.mjs --check (파일을 다시 만들지 않고 검사만)
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '../../../..')
const rd = (p) => JSON.parse(readFileSync(resolve(ROOT, p), 'utf8'))
const M = rd('scripts/csat/method/m1b/m1b-matrix.json')
const U = rd('scripts/csat/method/m1b/union-m1b.json')
const GATE = rd('scripts/csat/method/m1b/gate-m1b-final.result.json')
const ROOTS = rd('docs/csat-learner/method/m2b/roots-final.json')
const TAKE = readFileSync(resolve(ROOT, 'apps/web/src/lib/csat/takeaway.ts'), 'utf8')
const OUT = resolve(HERE, 'criteria-g4.json')

// 1차 holdout — 문자열을 그대로 적지 않고 조립해 이 파일에도 id 꼴이 남지 않게 한다.
const HOLD = [['20', '26'], ['M27', '06'], ['M26', '09'], ['20', '19'], ['M21', '06']].map(([a, b]) => a + b)
const isHold = (id) => HOLD.some((h) => id.startsWith(h + '#'))

const ITEMS = Object.entries(M.items).filter(([id]) => !isHold(id))
const of = (t) => ITEMS.filter(([, v]) => v.type === t)

// ── 셈 도구 ─────────────────────────────────────────────────
// M2 반례는 roots-final support1.roots.R4.counterexamples.ids 만 쓴다.
// sel: { f:'must_do'|'how'|'signal'|'entry'|'lures', g } 굵은 갈래(matrix 항목)
//      { fine:'must_do'|'signal'|'entry'|'lures', w } 잔 낱말(union 항목)
//      { band:'25~28' } · { two_path:true } · { roots_cx:true }(M2 반례) · { not_band:'25~28' }
const cx = new Set(ROOTS.support1.roots.R4.counterexamples.ids) // M2_ROOTS 표의 받침 1 기준(3문항)
function hit(id, v, s) {
  if (s.f) return s.f === 'lures' ? Object.values(v.lures).some((o) => s.g in o) : s.g in (v[s.f] ?? {})
  if (s.fine) {
    const u = U[id]; if (!u) return false
    return s.fine === 'lures' ? Object.values(u.lures ?? {}).some((o) => s.w in o) : s.w in (u[s.fine] ?? {})
  }
  if (s.band) return v.band === s.band
  if (s.not_band) return v.band !== s.not_band
  if (s.two_path) return v.two_path.length > 0
  if (s.roots_cx) return cx.has(id)
  throw new Error('bad sel ' + JSON.stringify(s))
}
const all = (id, v, sels) => sels.every((s) => hit(id, v, s))
function count(types, sels) {
  const pool = types.flatMap(of)
  const ids = pool.filter(([id, v]) => all(id, v, sels)).map(([id]) => id)
  return { n: ids.length, N: pool.length, ids: ids.slice(0, 3), pct: pool.length ? Math.round((ids.length / pool.length) * 1000) / 10 : 0 }
}
function top(types, f) {
  const c = {}
  for (const [, v] of types.flatMap(of)) for (const g in v[f]) c[g] = (c[g] ?? 0) + 1
  const [g, n] = Object.entries(c).sort((a, b) => b[1] - a[1])[0] ?? ['—', 0]
  return { g, n }
}
function v1(t) {
  const alias = { 'R-FACT': 'FACT', 'X-FACT': 'FACT', 'R-REFER': 'REFER', 'X-REFER': 'REFER' }
  const re = alias[t] ? new RegExp(`const ${alias[t]} = two\\('([^']*)', '([^']*)', '([^']*)'`) : new RegExp(`'${t}': two\\('([^']*)', '([^']*)', '([^']*)'`)
  const m = TAKE.match(re)
  return m ? { core: m[1], method: m[2], but: m[3] } : { core: '—', method: '—', but: '—' }
}
const gateOf = (t) => (GATE.summary.pass.includes(t) ? 'pass' : t in GATE.summary.fail ? 'fail' : 'none')

// ── 손으로 쓰는 문장 · 셈 선택자 ────────────────────────────
// 문장 안 {n} {N} {pct} 는 셈 결과로 채운다.
const SPEC = {
  'R-FACT': {
    pool: ['R-FACT'],
    essence: ['지문 사실의 한 성분을 바꿔 어긋난 선지를 만든다.', { f: 'how', g: '사실 성분 바꾸기' }, 'how 사실 성분 바꾸기 {n}/{N}'],
    entry: ['선지마다 때·곳·행동 중 대 볼 항목을 먼저 고른다.', 'entry 맞댈 항목 고르기 {n}/{N}'],
    method: [
      ['선지를 때·곳·행동으로 쪼개 원문 자리에 대고 같은지 가른다.', '성분 쪼개 원문과 맞대기', [{ f: 'must_do', g: '성분 쪼개 원문과 맞대기' }]],
      ['반대말 짝이나 부정 표지를 보고 방향이 같은지 먼저 가른다.', '관계로 방향 정하기(R2 걸음)', [{ f: 'must_do', g: '관계로 방향 정하기' }]],
    ],
    conditions: [
      ['선지가 반대말로 바뀐 꼴이면', [{ f: 'how', g: '낱말 극성 뒤집기' }], '겹친 낱말보다 긍정·부정 방향을 먼저 대 본다. 단, 성분 대기도 남긴다.'],
      ['선지에 때·차례 말이 들어 있으면', [{ fine: 'signal', w: '시간·순서 표현' }], '원문 사건을 시간 줄로 세우고 앞뒤를 가른다.'],
      ['25~28번 밖에 놓인 해이면', [{ not_band: '25~28' }], '번호만 다르고 같은 맞대기로 가른다. 단, 표본이 적다.'],
      ['M2 반례: 방향만으로 풀린 문항이면', [{ roots_cx: true }], '성분보다 낱말 극성을 보고 가른다.'],
    ],
    neighbor: [['R-NOTICE', 'X-FACT'], '인물 삶의 사건인지, 안내 항목 값인지, 장문 이야기 사건인지에서 갈린다.'],
    lure: [
      ['바뀐 성분 하나를 원문 같은 자리에 대면 같은가?', 'lures 굵은 갈래 거의 비어 있음 → how 사실 성분 바꾸기', [{ f: 'how', g: '사실 성분 바꾸기' }]],
      ["선지의 'the ~'가 원문에서 먼저 소개된 것을 받는가?", '받을 말 없이 잇기', [{ f: 'lures', g: '받을 말 없이 잇기' }]],
    ],
    roots: ['R4', 'R2'],
    why: '옛 판은 「주체·대상·행동·때」를 고르게 쪼갰다. 이번 판은 사실 성분 바꾸기({how}) 위에 극성 뒤집기({pol}) 걸음을 따로 세웠다.',
  },
  'X-FACT': {
    pool: ['X-FACT'],
    essence: ['장문 이야기 사건의 한 성분을 바꿔 어긋난 선지를 만든다.', { f: 'how', g: '사실 성분 바꾸기' }, 'how 사실 성분 바꾸기 {n}/{N}'],
    entry: ['선지마다 누가·무엇을 했는지 대 볼 항목을 고른다.', 'entry 맞댈 항목 고르기 {n}/{N}'],
    method: [
      ['선지의 행위자·행동을 원문 장면에 대고 같은지 가른다.', '성분 쪼개 원문과 맞대기', [{ f: 'must_do', g: '성분 쪼개 원문과 맞대기' }]],
      ["'않았다·못했다' 표지를 보고 원문과 같은 쪽인지 가른다.", '성분 쪼개 원문과 맞대기 › 잔: 부정 표지 유무 맞대기', [{ fine: 'must_do', w: '부정 표지 유무 맞대기' }]],
      ['반대말 짝을 보고 선지 방향이 원문과 같은지 가른다.', '관계로 방향 정하기(R2 걸음)', [{ f: 'must_do', g: '관계로 방향 정하기' }]],
    ],
    conditions: [
      ['선지가 바람·생각을 실제 일처럼 말하면', [{ fine: 'must_do', w: '실제 일과 바람·생각·겉모습 가르기' }], '원문에서 실제로 한 일인지 마음속 일인지 가른다.'],
      ['M2 반례: 방향만으로 풀린 문항이면', [{ roots_cx: true }], '성분보다 낱말 극성을 보고 가른다.'],
    ],
    neighbor: [['R-FACT', 'X-REFER'], '같은 장문 안에서 사건 값을 대는지, 밑줄 인물을 대는지에서 갈린다.'],
    lure: [
      ['바뀐 행위자나 행동을 원문 장면에 대면 같은가?', 'lures 굵은 갈래 거의 비어 있음 → how 사실 성분 바꾸기', [{ f: 'how', g: '사실 성분 바꾸기' }]],
      ['선지가 가리키는 대상이 원문에 먼저 나왔는가?', '받을 말 없이 잇기', [{ f: 'lures', g: '받을 말 없이 잇기' }]],
    ],
    roots: ['R4', 'R2'],
    why: '옛 판은 R-FACT 와 한 문장을 나눴다. 장문은 부정 표지({neg})와 실제/바람 가르기({wish})가 따로 받쳐 걸음을 나눴다.',
  },
  'R-NOTICE': {
    pool: ['R-NOTICE'],
    essence: ['안내 항목 값 하나를 바꾸거나 뒤집어 선지를 만든다.', { f: 'how', g: '사실 성분 바꾸기' }, 'how 사실 성분 바꾸기 {n}/{N} · 같은 뜻으로 옮기기 {para}/{N}'],
    entry: ['선지 머리말을 보고 안내문 어느 항목인지 고른다.', 'entry 맞댈 항목 고르기 {n}/{N}'],
    method: [
      ['선지 값을 안내문 같은 항목 값에 대고 같은지 가른다.', '성분 쪼개 원문과 맞대기', [{ f: 'must_do', g: '성분 쪼개 원문과 맞대기' }]],
      ["'불가·없음' 표지를 보고 허용인지 금지인지 가른다.", '성분 쪼개 원문과 맞대기 › 잔: 부정 표지 유무 맞대기', [{ fine: 'must_do', w: '부정 표지 유무 맞대기' }]],
      ['날짜·횟수·기간 숫자를 보고 그 항목 값과 같은지 가른다.', '성분 쪼개 원문과 맞대기 › 잔: 수량·횟수·기간 맞대기', [{ fine: 'must_do', w: '수량·횟수·기간 맞대기' }]],
    ],
    conditions: [
      ['선지가 다른 말로 옮겨졌으면', [{ f: 'how', g: '같은 뜻으로 옮기기' }], '낱말 대신 뜻이 같은지 대 본다.'],
      ['선지가 절차 차례를 말하면', [{ f: 'lures', g: '차례 거꾸로 놓기' }], '안내문 절차를 차례로 세우고 앞뒤를 가른다.'],
      ['29~34번에 놓인 해이면', [{ not_band: '25~28' }], '번호만 다르고 같은 맞대기로 가른다. 단, 표본이 적다.'],
    ],
    neighbor: [['R-FACT', 'R-CHART'], '항목 값을 글에서 대는지, 사건을 대는지, 수치를 계산하는지에서 갈린다.'],
    lure: [
      ['선지 값을 옆 항목이 아닌 그 항목 값에 댔는가?', '한 성분 바꾸기', [{ f: 'lures', g: '한 성분 바꾸기' }]],
      ['선지의 허용·금지가 안내문과 같은 쪽에 있는가?', '방향·극성 뒤집기', [{ f: 'lures', g: '방향·극성 뒤집기' }]],
    ],
    two_path: true,
    roots: ['R4'],
    why: '옛 판은 「숫자가 맞아도 대상·조건」만 짚었다. 이번 판은 허용·금지 뒤집기({flip})를 별도 물음으로 세웠다.',
  },
  'R-CHART': {
    pool: ['R-CHART'],
    essence: ['도표 값의 크기·순위 관계를 틀리게 말한 선지를 둔다.', { f: 'how', g: '사실 성분 바꾸기' }, 'how 사실 성분 바꾸기 {n}/{N}'],
    entry: ['선지가 말하는 범주와 해를 도표에서 먼저 고른다.', 'entry 맞댈 항목 고르기 {n}/{N}'],
    method: [
      ['선지가 비교한 두 값을 도표에서 찾아 크기를 가른다.', '성분 쪼개 원문과 맞대기 › 잔: 도표 값 대소 비교', [{ fine: 'must_do', w: '도표 값 대소 비교' }]],
      ['묶어 말한 진술을 대상별로 쪼개 하나씩 가른다.', '성분 쪼개 원문과 맞대기 › 잔: 묶음 진술 대상별 쪼개 확인', [{ fine: 'must_do', w: '묶음 진술 대상별 쪼개 확인' }]],
    ],
    conditions: [
      ['도표가 글로 풀린 표로 주어지면', [{ fine: 'must_do', w: '평문 표 행·열 다시 짝짓기' }], '행과 열을 다시 짝지어 값을 찾은 뒤 가른다.'],
      ['선지가 순위 변화를 말하면', [{ fine: 'must_do', w: '순위 변화와 값 변화 가르기' }], '순위가 바뀐 것과 값이 바뀐 것을 따로 가른다.'],
    ],
    neighbor: [['R-NOTICE'], '글 속 값을 그대로 대는지, 값을 비교·계산하는지에서 갈린다.'],
    lure: [
      ["선지의 '~배·가장' 말이 실제 값 계산과 맞는가?", 'lures 굵은 갈래 없음 → how 사실 성분 바꾸기', [{ f: 'how', g: '사실 성분 바꾸기' }]],
    ],
    roots: ['R4'],
    why: '옛 판과 방법은 같다(범주·단위 확인 후 계산). 이번 판은 묶음 진술 쪼개기를 걸음으로 더했다.',
  },
  'R-GRAMMAR': {
    pool: ['R-GRAMMAR'],
    essence: ['밑줄 하나를 그 자리 구조와 맞지 않는 꼴로 둔다.', { f: 'how', g: '어법·지칭 형태 바꾸기' }, 'how 어법·지칭 형태 바꾸기 {n}/{N}'],
    entry: ['밑줄 앞뒤를 보고 그 자리가 맡은 역할을 먼저 정한다.', 'entry 판정 기준 세우기 {n}/{N}'],
    method: [
      ['밑줄 앞뒤 구조를 보고 그 자리에 올 꼴을 가른다.', '밑줄 자리 규칙·역할로 판정하기', [{ f: 'must_do', g: '밑줄 자리 규칙·역할로 판정하기' }]],
      ['관계사·접속사 뒤 절을 보고 빈 자리가 있는지 가른다.', '밑줄 자리 규칙·역할로 판정하기 › 잔: 접속사·관계사 뒤 절 완전성 재기', [{ fine: 'must_do', w: '접속사·관계사 뒤 절 완전성 재기' }]],
      ['문장의 본동사를 찾아 밑줄이 동사 자리인지 가른다.', '밑줄 자리 규칙·역할로 판정하기 › 잔: 본동사 찾아 자리 판정', [{ fine: 'must_do', w: '본동사 찾아 자리 판정' }]],
    ],
    conditions: [
      ['밑줄이 동사 수에 걸리면', [{ fine: 'must_do', w: '주어 찾아 수 일치 대기' }], '떨어진 주어를 찾아 단수·복수를 대 본다.'],
      ['밑줄이 짝 구문의 한쪽이면', [{ fine: 'must_do', w: '구문 짝 틀 맞추기' }], '짝의 다른 쪽을 찾아 틀이 맞는지 가른다.'],
      ['25~28번에 놓인 해이면', [{ band: '25~28' }], '번호만 다르고 같은 자리 판정으로 가른다.'],
    ],
    neighbor: [['R-VOCAB', 'R-REFER'], '밑줄을 구조로 판정하는지, 뜻 방향이나 인물로 판정하는지에서 갈린다.'],
    lure: [
      ['나머지 밑줄도 그 자리 규칙에 맞는지 하나씩 확인했는가?', 'lures 굵은 갈래 적음 → must_do 잔: 나머지 밑줄 적법 확인', [{ fine: 'must_do', w: '나머지 밑줄 적법 확인' }]],
      ['밑줄 대명사가 받을 앞말과 수·성이 맞는가?', '받을 말 없이 잇기', [{ f: 'lures', g: '받을 말 없이 잇기' }]],
    ],
    roots: ['R4'],
    why: '옛 판은 「구조로 맞댄다」 한 줄이었다. 이번 판은 절 완전성({cl})·본동사({vb}) 걸음으로 나눴다.',
  },
  'R-REFER': {
    pool: ['R-REFER'],
    essence: ['다섯 밑줄 중 하나가 다른 인물을 가리키게 둔다.', { f: 'how', g: '어법·지칭 형태 바꾸기' }, 'how 어법·지칭 형태 바꾸기 {n}/{N}'],
    entry: ['등장인물을 보고 밑줄이 가리킬 후보 둘을 먼저 정한다.', 'entry 인물 후보 세우기 {n}/{N}'],
    method: [
      ['밑줄 앞뒤 행동을 보고 그 행동의 주인을 가른다.', '밑줄 자리 규칙·역할로 판정하기', [{ f: 'must_do', g: '밑줄 자리 규칙·역할로 판정하기' }]],
      ['나머지 밑줄을 한 인물로 묶고 어긋난 하나를 가른다.', '밑줄 자리 규칙·역할로 판정하기 › 잔: 나머지 지칭 한 인물로 묶기', [{ fine: 'must_do', w: '나머지 지칭 한 인물로 묶기' }]],
    ],
    conditions: [
      ['밑줄이 대사 안에 있으면', [{ fine: 'must_do', w: '인용 화자·청자 따라가기' }], '말하는 이와 듣는 이를 따라 누구인지 가른다.'],
      ['25~28번에 놓인 해이면', [{ band: '25~28' }], '번호만 다르고 같은 인물 판정으로 가른다. 단, 1문항이다.'],
    ],
    neighbor: [['X-REFER'], '짧은 지문 한 장면인지, 장문 여러 장면인지에서 갈린다.'],
    lure: [
      ['이 밑줄을 다른 밑줄과 같은 인물로 묶을 수 있는가?', 'lures 굵은 갈래 없음 → must_do 잔: 나머지 지칭 한 인물로 묶기', [{ fine: 'must_do', w: '나머지 지칭 한 인물로 묶기' }]],
    ],
    roots: ['R4'],
    why: '옛 판은 「행동의 주인」을 따랐다. 분포도 같은 쪽이며(행위·역할 {act}), 인용 화자 따라가기를 조건으로 더했다.',
  },
  'X-REFER': {
    pool: ['X-REFER'],
    essence: ['장문 다섯 밑줄 중 하나가 다른 인물을 가리키게 둔다.', { f: 'how', g: '어법·지칭 형태 바꾸기' }, 'how 어법·지칭 형태 바꾸기 {n}/{N}'],
    entry: ['장면마다 나오는 인물을 보고 후보 둘을 먼저 정한다.', 'entry 인물 후보 세우기 {n}/{N}'],
    method: [
      ['밑줄 앞뒤 행동을 보고 그 행동의 주인을 가른다.', '밑줄 자리 규칙·역할로 판정하기', [{ f: 'must_do', g: '밑줄 자리 규칙·역할로 판정하기' }]],
      ['나머지 밑줄을 한 인물로 묶고 어긋난 하나를 가른다.', '밑줄 자리 규칙·역할로 판정하기 › 잔: 나머지 지칭 한 인물로 묶기', [{ fine: 'must_do', w: '나머지 지칭 한 인물로 묶기' }]],
      ['대사 따옴표를 보고 말하는 이와 듣는 이를 가른다.', '밑줄 자리 규칙·역할로 판정하기 › 잔: 인용 화자·청자 따라가기', [{ fine: 'must_do', w: '인용 화자·청자 따라가기' }]],
    ],
    conditions: [
      ['밑줄이 감정·장면 서술 속에 있으면', [{ f: 'signal', g: '감정·장면 읽기' }], '그 감정을 낳은 앞 사건의 주인을 찾아 가른다.'],
      ['밑줄이 바로 앞 문장 인물을 받으면', [{ fine: 'must_do', w: '직전 문장 인물 받기' }], '직전 문장 주어부터 대 보고 가른다. 단, 장면이 바뀌면 다시 본다.'],
    ],
    neighbor: [['R-REFER', 'X-FACT'], '같은 장문에서 밑줄 인물을 대는지, 사건 값을 대는지에서 갈린다.'],
    lure: [
      ['밑줄이 받을 인물이 그 앞에 이미 나왔는가?', '받을 말 없이 잇기', [{ f: 'lures', g: '받을 말 없이 잇기' }]],
      ['이 밑줄에 원문에 없는 행동이 얹혀 있지 않은가?', '없는 서술 얹기', [{ f: 'lures', g: '없는 서술 얹기' }]],
    ],
    roots: ['R4'],
    why: '옛 판은 R-REFER 와 한 문장을 나눴다. 장문은 대사 화자 따라가기({quote})가 많아 걸음으로 올렸다.',
  },
}

// why 안 {key} 값
const WHYKEYS = {
  how: [['R-FACT'], [{ f: 'how', g: '사실 성분 바꾸기' }]],
  pol: [['R-FACT'], [{ f: 'how', g: '낱말 극성 뒤집기' }]],
  neg: [['X-FACT'], [{ fine: 'must_do', w: '부정 표지 유무 맞대기' }]],
  wish: [['X-FACT'], [{ fine: 'must_do', w: '실제 일과 바람·생각·겉모습 가르기' }]],
  flip: [['R-NOTICE'], [{ f: 'lures', g: '방향·극성 뒤집기' }]],
  cl: [['R-GRAMMAR'], [{ fine: 'must_do', w: '접속사·관계사 뒤 절 완전성 재기' }]],
  vb: [['R-GRAMMAR'], [{ fine: 'must_do', w: '본동사 찾아 자리 판정' }]],
  act: [['R-REFER'], [{ fine: 'must_do', w: '행위·역할로 인물 가리기' }]],
  quote: [['X-REFER'], [{ fine: 'must_do', w: '인용 화자·청자 따라가기' }]],
}
const fill = (s, c, extra = {}) => s.replace(/\{(\w+)\}/g, (_, k) => (k in c ? c[k] : k in extra ? extra[k] : `{${k}}`))
const fillWhy = (s, t) => s.replace(/\{(\w+)\}/g, (_, k) => { const [ty, sel] = WHYKEYS[k]; const r = count(ty, sel); return `${r.n}/${r.N}` })

// ── 조립 ────────────────────────────────────────────────────
function build() {
  const out = {
    _meta: {
      crew: 'g4', branch_group: 'C 맞댐', brief: 'docs/csat-learner/method/m3b/BRIEF.md',
      sources: ['scripts/csat/method/m1b/m1b-matrix.json', 'scripts/csat/method/m1b/union-m1b.json', 'scripts/csat/method/m1b/gate-m1b-final.result.json', 'docs/csat-learner/method/m2b/roots-final.json', 'apps/web/src/lib/csat/takeaway.ts'],
      script: 'docs/csat-learner/method/m3b/criteria-g4.mjs',
      note: '받침 n 은 m1b-matrix 굵은 갈래(두 조 중 하나라도 단 문항) 또는 union 잔 낱말을 단 문항 수다. 학습 효과 주장 아님.',
    },
  }
  for (const [t, s] of Object.entries(SPEC)) {
    const N = s.pool.flatMap(of).length
    const ess = count(s.pool, [s.essence[1]])
    const para = count(s.pool, [{ f: 'how', g: '같은 뜻으로 옮기기' }]).n
    const en = top(s.pool, 'entry')
    const two = count(s.pool, [{ two_path: true }])
    const gate = gateOf(t)
    const smallN = N < 12
    const weak = []
    if (smallN) weak.push(`표본 ${N}문항(12 미만)`)
    if (gate === 'fail') weak.push(`관문 M1b 미통과: ${GATE.summary.fail[t].join(' · ')}`)
    if (gate === 'none') weak.push('관문 M1b 판정 대상 밖(유형 표본 적음)')
    const lureCoarse = count(s.pool, [{ f: 'lures', g: '받을 말 없이 잇기' }]).n + count(s.pool, [{ f: 'lures', g: '한 성분 바꾸기' }]).n
    if (s.lure.some(([, g]) => g.startsWith('lures 굵은 갈래'))) weak.push('오답 굵은 갈래가 거의 비어(정답 외 선지 대부분 참 진술·맞는 꼴) 물음 일부를 how·잔 낱말로 받쳤다')
    const cxn = count(s.pool, [{ roots_cx: true }])
    if (cxn.n) weak.push(`M2 반례 ${cxn.n}문항(${cxn.ids.join(' · ')})은 R4 밖 방향 판정으로 풀렸다`)
    out[t] = {
      n: N,
      essence: { text: s.essence[0], basis: fill(s.essence[2], { n: ess.n, N, para }) },
      entry: { text: s.entry[0], basis: fill(s.entry[1], { n: en.n, N }) + ` (${en.g} 최빈 · ${Math.round((en.n / N) * 1000) / 10}%)` },
      method: s.method.map(([step, group, sel]) => { const r = count(s.pool, sel); return { step, group, n: r.n, ids: r.ids } }),
      conditions: s.conditions.map(([when, sel, then]) => { const r = count(s.pool, sel); return { when, n: r.n, pct: r.pct, then, ids: r.ids } }),
      neighbor: { types: s.neighbor[0], split: s.neighbor[1] },
      lure_questions: s.lure.map(([ask, group, sel]) => { const r = count(s.pool, sel); return { ask, group, n: r.n, ids: r.ids } }),
      ...(s.two_path ? { two_path: { n: two.n, ids: two.ids, memo: `two_path 선지가 있는 문항 ${two.n}/${N}: 한 오답을 두 물음(그 항목 값 · 허용/금지 방향)으로 거를 수 있다.` } } : {}),
      roots: s.roots,
      branch: 'C',
      v1: v1(t),
      why_changed: fillWhy(s.why, t),
      weak: weak.length ? weak.join(' · ') : '없음',
      _gate: gate,
      _lure_coarse_items: lureCoarse,
    }
  }
  return out
}

// ── 검사 ────────────────────────────────────────────────────
function check(json) {
  const errs = []
  const fresh = build()
  if (JSON.stringify(fresh) !== JSON.stringify(json)) errs.push('파일 숫자가 다시 센 값과 다르다(재생성 필요)')
  const OBJ = /(을|를|이|가|에|과|와|로)\s/ // 대상 표지
  const JUDGE = /(가른다|정한다|고른다|대 본다|확인했는가|같은가|맞는가|나왔는가|받는가|댔는가|있는가|않은가|있는지|수 있는가)/
  for (const [t, v] of Object.entries(json)) {
    if (t.startsWith('_')) continue
    const texts = [['step', v.method.map((m) => m.step)], ['ask', v.lure_questions.map((q) => q.ask)], ['then', v.conditions.map((c) => c.then)]]
    for (const [k, arr] of texts) for (const s of arr) {
      if (!OBJ.test(s)) errs.push(`${t} ${k} 대상 없음: ${s}`)
      if (!JUDGE.test(s)) errs.push(`${t} ${k} 판단 없음: ${s}`)
      if (s.replace(/\s/g, '').length > 48) errs.push(`${t} ${k} 너무 김: ${s}`)
    }
    if (k2(v.method.length, 2, 3)) errs.push(`${t} method 걸음 수 ${v.method.length}`)
    if (k2(v.lure_questions.length, 1, 2)) errs.push(`${t} lure 수 ${v.lure_questions.length}`)
    for (const x of [...v.method, ...v.conditions, ...v.lure_questions]) if (x.n > 0 && !(x.ids.length >= 1 && x.ids.length <= 3)) errs.push(`${t} ids 수`)
  }
  const raw = JSON.stringify(json) + readFileSync(fileURLToPath(import.meta.url), 'utf8')
  for (const h of HOLD) if (raw.includes(h + '#') || raw.includes(`"${h}"`)) errs.push('holdout id 발견: ' + h)
  return errs
}
const k2 = (n, a, b) => n < a || n > b

if (process.argv.includes('--check')) {
  const errs = check(JSON.parse(readFileSync(OUT, 'utf8')))
  console.log(errs.length ? errs.join('\n') : 'OK — 숫자 재계산 일치 · 동작(대상+판단) · holdout 0')
  process.exit(errs.length ? 1 : 0)
} else {
  const j = build()
  writeFileSync(OUT, JSON.stringify(j, null, 2) + '\n')
  const errs = check(j)
  console.log(errs.length ? errs.join('\n') : 'written · OK')
}
