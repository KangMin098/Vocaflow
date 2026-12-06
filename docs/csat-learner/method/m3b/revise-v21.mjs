// docs/csat-learner/method/m3b/revise-v21.mjs
// M3 기준 v2 → v2.1 — M3_VERDICT 「A. 기준 v2 — 고칠 것」 1~9항 반영(10항 도표 결손은 손대지 않는다).
// 입력(읽기 전용): criteria-v2.json · m2b/myths.json · scripts/csat/method/m1b/m1b-matrix.json
// 출력: criteria-v2.1.json · m3b/V21_CHANGES.md (재실행 안전 — 같은 입력이면 같은 출력)
// 실행: node docs/csat-learner/method/m3b/revise-v21.mjs   (검사 실패면 exit 1, 파일을 쓰지 않는다)
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = join(HERE, '../../../..')
const rd = (p) => JSON.parse(readFileSync(join(ROOT, p), 'utf8'))
const V2 = rd('docs/csat-learner/method/criteria-v2.json')
const MY = rd('docs/csat-learner/method/m2b/myths.json')
const M = rd('scripts/csat/method/m1b/m1b-matrix.json')

const HOLDOUT = /(^|[^0-9A-Z])(2026|M2706|M2609|2019|M2106|2023|M2409|2018)#/
const items = Object.entries(M.items).filter(([id]) => !HOLDOUT.test(id))
const typeOf = Object.fromEntries(items.map(([id, v]) => [id, v.type]))
const ofType = (t) => items.filter(([, v]) => v.type === t)
const has = (v, axis, g) => ((v[axis] || {})[g] || 0) > 0
const hasLure = (v, g) => Object.values(v.lures || {}).some((o) => (o[g] || 0) > 0)
const pct = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : 0)
const cnt = (t, pred) => ofType(t).filter(([, v]) => pred(v)).length

const C = structuredClone(V2)
const T = C.types
const log = {} // type → [변경 한 줄]
const note = (t, s) => (log[t] ||= []).push(s)
const errs = []

// ---------- 재계산 확인: 승격·재배치하는 숫자는 m1b-matrix 에서 다시 센다 ----------
const RECOUNT = [
  ['R-TOPIC', 'conditions', 0, (v) => has(v, 'must_do', '관계로 방향 정하기')],
  ['R-CLAIM', 'conditions', 0, (v) => has(v, 'how', '말꼴·구도 바꿔 담기')],
  ['R-IMPLY', 'conditions', 0, (v) => !has(v, 'must_do', '관계로 방향 정하기')],
  ['R-IMPLY', 'conditions', 1, (v) => hasLure(v, '겉모양으로 낚기')],
  ['X-TITLE', 'conditions', 0, (v) => !has(v, 'entry', '화제·축 세우기')],
  ['R-BLANK2', 'conditions', 0, (v) => hasLure(v, '받을 말 없이 잇기')],
]
for (const [t, k, i, pred] of RECOUNT) {
  const n = cnt(t, pred)
  if (n !== V2.types[t][k][i].n) errs.push(`재계산 불일치 ${t} ${k}[${i}]: v2 ${V2.types[t][k][i].n} · matrix ${n}`)
}
for (const [t, o] of Object.entries(V2.types)) {
  const n = ofType(t).length
  if (t !== 'X-BLANK2' && n !== o.n) errs.push(`유형 n 불일치 ${t}: v2 ${o.n} · matrix ${n}`)
}
// 요약: 오답 물음 쪽(방향) 분포
const sumLureGroup = V2.types['R-SUMMARY'].lure_questions[0].group
const sumLureN = cnt('R-SUMMARY', (v) => hasLure(v, sumLureGroup))

// ---------- 6. two_path 메모 → extra.two_path ----------
for (const [t, o] of Object.entries(T)) {
  const memo = o.lure_questions.filter((q) => q.note === 'two_path')
  if (!memo.length) continue
  o.lure_questions = o.lure_questions.filter((q) => q.note !== 'two_path')
  o.extra ||= {}
  const m = memo[0]
  o.extra.two_path = { n: m.n, ids: m.ids, note: m.text }
  note(t, 'two_path 메모를 오답 물음에서 빼 extra.two_path 로 옮김')
}

// ---------- 1. 행동이 안 바뀌는 번호대 조건 삭제 ----------
const sameStep = /번호만 다르|번호만 다를|번호가 달라도|같은 걸음을 쓰되|^글 전체 재진술을 보고 빈칸 범위를 넓게/
for (const [t, o] of Object.entries(T)) {
  const drop = o.conditions.filter((c) => sameStep.test(c.then))
  if (!drop.length) continue
  o.conditions = o.conditions.filter((c) => !sameStep.test(c.then))
  o.dropped_conditions = drop.map((c) => ({ when: c.when, n: c.n, pct: c.pct, why: '번호대만 다르고 손이 같은 걸음 — 조건 아님(M3_VERDICT A1)' }))
  for (const c of drop) note(t, `조건 삭제(행동 같음): 「${c.when}」 ${c.n}건`)
}

// ---------- 2. 절반 넘는 조건 → 걸음 · 본질 · 들머리 · 오답 물음 ----------
const takeCond = (t, when) => {
  const o = T[t]; const i = o.conditions.findIndex((c) => c.when === when)
  if (i < 0) { errs.push(`조건 없음 ${t}: ${when}`); return { n: 0, pct: 0, ids: [] } }
  return o.conditions.splice(i, 1)[0]
}
{ // 주제: 통념 꺾기 59.1% → 걸음(같은 갈래 걸음을 바꿔 씀)
  const c = takeCond('R-TOPIC', '통념을 꺾고 들어가는 글')
  const s = T['R-TOPIC'].method[1]
  s.step = '통념이 꺾인 뒤 문장으로 필자 관점을 정한다.'
  s.basis = `조건 「통념을 꺾고 들어가는 글」 ${c.n}/${T['R-TOPIC'].n}(${c.pct}%) 승격 — must_do 관계로 방향 정하기`
  s.ids = c.ids
  note('R-TOPIC', `조건 「통념 꺾기」 ${c.pct}% → 걸음 2 「꺾인 뒤 문장으로 관점」`)
}
{ // 함축
  const o = T['R-IMPLY']
  const c0 = takeCond('R-IMPLY', '밑줄 바로 뒤에 풀이가 없는 글')
  const c1 = takeCond('R-IMPLY', '선지가 비유를 겉말 그대로 받은 경우')
  o.method.splice(1, 0, { step: '글 결론 문장에서 밑줄이 가리키는 뜻을 찾는다.', group: '(관계로 방향 정하기 없음)', n: c0.n, ids: c0.ids, basis: `조건 「밑줄 뒤 풀이 없음」 ${c0.n}/${o.n}(${c0.pct}%) 승격` })
  o.lure_questions.unshift({ ask: '선지의 겉말이 아니라 풀린 뜻이 밑줄과 같은가?', group: '겉모양으로 낚기', n: c1.n, ids: c1.ids, basis: `조건 「선지가 겉말을 받음」 ${c1.n}/${o.n}(${c1.pct}%) 승격` })
  note('R-IMPLY', `조건 「풀이 없음」 ${c0.pct}% → 걸음 「글 결론에서 밑줄 뜻」 · 「겉말 받음」 ${c1.pct}% → 오답 물음`)
}
{ // 무관: 같은 소재 다른 측면 60% → 본질
  const o = T['R-IRRELEVANT']
  const c = takeCond('R-IRRELEVANT', '끼운 문장이 같은 소재의 다른 측면인 꼴')
  o.essence.basis = `${o.essence.basis} · 조건 「같은 소재 다른 측면」 ${c.n}/${o.n}(${c.pct}%) 본질로 승격(수치 criteria-g3.mjs)`
  o.essence.ids = c.ids
  note('R-IRRELEVANT', `조건 「같은 소재 다른 측면」 ${c.pct}% → 본질`)
}
{ // 장문 순서: 시간 표지 55% → 첫 걸음
  const o = T['X-ORDER']
  const c = takeCond('X-ORDER', '시간 표지가 결정 단서인 꼴')
  o.method.unshift({ step: '단락 첫 시간 낱말로 단락 사이 앞뒤를 먼저 정한다.', group: '받는 말 잇고 차례 세우기', n: c.n, ids: c.ids, basis: `조건 「시간 표지가 결정 단서」 ${c.n}/${o.n}(${c.pct}%) 첫 걸음으로 승격(수치 criteria-g3.mjs)` })
  note('X-ORDER', `조건 「시간 표지」 ${c.pct}% → 첫 걸음`)
}
{ // 장문 제목: 끝 단락부터 50% → 들머리 후보
  const o = T['X-TITLE']
  const c = takeCond('X-TITLE', '첫 단락에서 화제가 바로 서지 않는 글')
  o.entry.alt = { text: '첫 단락에서 화제가 안 서면 끝 단락 결론부터 본다.', n: c.n, pct: c.pct, ids: c.ids, basis: `entry 화제·축 세우기 없음 ${c.n}/${o.n}(${c.pct}%) — 들머리 후보` }
  note('X-TITLE', `조건 「끝 단락부터」 ${c.pct}% → 들머리 후보 entry.alt`)
}
{ // 주장: 구도째 바꿔 씀 47.1% → 걸음(판정문 명시)
  const o = T['R-CLAIM']
  const c = takeCond('R-CLAIM', '선지가 지문 말을 구도째 바꿔 쓴 경우')
  o.method.push({ step: '선지의 말꼴은 버리고 판단 방향만 지문과 맞댄다.', group: '말꼴·구도 바꿔 담기(how)', n: c.n, ids: c.ids, basis: `조건 「구도째 바꿔 씀」 ${c.n}/${o.n}(${c.pct}%) 승격(M3_VERDICT A2 명시)` })
  note('R-CLAIM', `조건 「구도째 바꿔 씀」 ${c.pct}% → 걸음 「말꼴은 버리고 판단 방향만」`)
}
for (const t of ['R-BLANK2', 'X-BLANK2']) { // 두 칸 쌍 66.7% → 걸음
  const o = T[t]
  const c = takeCond(t, '한 칸만 맞고 다른 칸이 앞 말을 못 받을 때')
  o.method.push({ step: '두 칸 쌍을 넣어 두 칸 모두 앞 말을 받는지 가른다.', group: '(lures 받을 말 없이 잇기)', n: c.n, ids: c.ids, basis: `조건 「한 칸만 맞음」 ${c.n}/${t === 'R-BLANK2' ? o.n : 3}(${c.pct}%) 승격${t === 'X-BLANK2' ? ' — R-BLANK2 형제 차용' : ''}` })
  note(t, `조건 「한 칸만 맞음」 ${c.pct}% → 걸음`)
}
// 남은 50% 초과 조건이 있으면 실패(도표는 10항 조가 다시 묶으므로 예외)
for (const [t, o] of Object.entries(T)) for (const c of o.conditions) if (c.pct > 50 && t !== 'R-CHART') errs.push(`50% 넘는 조건 남음 ${t}: ${c.when}`)

// ---------- 4. 요약: 방향 걸음을 본 걸음으로 ----------
{
  const o = T['R-SUMMARY']
  const old = o.method[1]
  o.method[1] = { step: '칸마다 대응 문장을 찾고 칸 낱말 방향을 지문 평가와 맞춘다.', group: `${old.group} + lures ${sumLureGroup}`, n: sumLureN, ids: o.lure_questions[0].ids, basis: `걸음 「늘림·줄임 방향」 must_do ${old.n}/${o.n} 대신 오답 쪽 「${sumLureGroup}」 ${sumLureN}/${o.n} 분포를 따른다(M3_VERDICT A4)` }
  note('R-SUMMARY', `걸음 2 방향(${old.n}/${o.n}) → 오답 분포(${sumLureN}/${o.n})를 따라 본 걸음으로`)
}

// ---------- 3. 받침 25% 미만 걸음 → 조건 ----------
const DEMOTE = {
  "'불가·없음' 표지를 보고 허용인지 금지인지 가른다.": { when: "선지나 항목에 '불가·없음' 표지가 있으면", then: '허용인지 금지인지 먼저 가른다.' },
  '날짜·횟수·기간 숫자를 보고 그 항목 값과 같은지 가른다.': { when: '선지에 날짜·횟수·기간 숫자가 있으면', then: '그 숫자를 같은 항목 값에 대고 같은지 가른다.' },
  'R-FACT': { when: '선지에 반대말 짝이나 부정 표지가 있으면', then: '겹친 낱말보다 긍정·부정 방향을 먼저 대 본다.' },
  'X-FACT': { when: '선지에 반대말 짝이 보이면', then: '선지 방향이 원문과 같은 쪽인지 먼저 가른다.' },
  'R-BLANK2': { when: '칸 뒤 문장이 예시나 결론으로 이어질 때', then: '그 문장이 예시인지 결론인지 보고 칸의 층을 가른다.' },
}
for (const [t, o] of Object.entries(T)) {
  if (t === 'X-BLANK2') continue // 표본 0 — 형제 차용 걸음, 잠정
  const keep = []
  for (const s of o.method) {
    if (s.n / o.n >= 0.25) { keep.push(s); continue }
    const d = DEMOTE[s.step] || DEMOTE[t]
    if (!d) { errs.push(`25% 미만 걸음 처리 규칙 없음 ${t}: ${s.step}`); keep.push(s); continue }
    o.conditions.push({ when: d.when, n: s.n, pct: pct(s.n, o.n), then: d.then, ids: s.ids, basis: `걸음 「${s.step}」 ${s.n}/${o.n} — 받침 25% 미만이라 조건으로 내림(M3_VERDICT A3)` })
    note(t, `걸음 「${s.step}」 ${s.n}/${o.n} → 조건`)
  }
  o.method = keep
}
// 내용 일치: 내린 조건이 기존 「반대말」 조건과 같은 손이면 하나로 합친다
{
  const o = T['R-FACT']
  const a = o.conditions.findIndex((c) => c.when === '선지가 반대말로 바뀐 꼴이면')
  const b = o.conditions.findIndex((c) => c.when === DEMOTE['R-FACT'].when)
  if (a >= 0 && b >= 0) {
    o.conditions[a].basis = `${o.conditions[b].basis} — 같은 손이라 조건 「선지가 반대말로 바뀐 꼴」과 합침`
    o.conditions[a].then = '겹친 낱말보다 긍정·부정 방향을 먼저 대 보고, 성분 대기도 한다.'
    o.conditions.splice(b, 1)
  }
}

T['R-IRRELEVANT'].method.forEach((x) => { x.step = x.step.replace(/^번호 문장마다/, '표시된 문장마다') })

// ---------- 5. 주장–요지 문장 ----------
T['R-GIST'].neighbor.split = '요지는 필자 판단을 서술한 한 문장, 주제는 명사구(대상+관점)다.'
T['R-CLAIM'].neighbor.split = '주장은 필자가 요구하는 행동·처방(당위꼴), 요지는 필자 판단을 서술꼴 한 문장으로 담는다.'
note('R-GIST', '옆 유형 문장 「요지는 문장(주장)」 → 「필자 판단을 서술한 한 문장」')
note('R-CLAIM', '옆 유형 문장을 「당위 처방 vs 서술꼴 판단」으로 맞춤')

// ---------- 6. 오답 물음 물음꼴 ----------
const ASK = {
  'R-BLANK': ['선지를 넣어 읽으면 지문 방향과 같은 쪽인가?', '선지 화제가 지문에 나온 화제인가?'],
  'R-BLANK2': ['선지 쌍의 둘째 칸도 그 칸 관계에 맞는가?', '연결 말 뒤 문장이 앞 말을 받는가?'],
  'X-BLANK2': ['선지 쌍의 둘째 칸도 그 칸 관계에 맞는가?'],
  'X-BLANK': ['선지를 넣어 읽으면 결론 방향과 같은 쪽인가?', '선지 성분 하나하나가 지문 말과 같은가?'],
  'R-SUMMARY': ['칸 낱말의 좋고 나쁨이 지문 평가와 같은 쪽인가?', '칸 낱말이 대응 문장 말과 같은 뜻인가?'],
  'R-MOOD': ['선지 두 감정의 좋고 나쁨이 지문 방향과 같은 쪽인가?', '선지 감정 순서가 지문 처음·끝 차례와 같은가?'],
  'R-ORDER': ['단락 첫 지시어가 받는 대상이 바로 앞 단락에 있는가?', '두 단락을 맞바꾸면 소개보다 설명이 먼저 오는가?'],
  'R-INSERT': ['주어진 문장의 지시어가 받는 대상이 이 자리 앞에 있는가?', '이 자리 앞뒤 문장이 이미 끊김 없이 이어지는가?'],
  'R-IRRELEVANT': ['이 문장의 지시어·연결사가 앞 문장 말을 받는가?', '이 문장의 평가 방향이 축과 같은 쪽인가?'],
  'X-ORDER': ['두 단락을 맞바꾸면 반응이 계기보다 먼저 오는가?', '단락 첫 인물·물건이 앞에서 소개됐는가?'],
}
for (const [t, asks] of Object.entries(ASK)) {
  T[t].lure_questions.forEach((q, i) => { if (asks[i]) q.ask = asks[i] })
  note(t, '오답 물음을 「…?」꼴로 통일')
}

// ---------- 7. 학습자 칸에서 근거 말 빼기 ----------
const REWHEN = {
  'R-BLANK': [['대조 신호 없이 같은 방향으로만 이어질 때(M2 R2 반례)', '대조 신호 없이 같은 방향으로만 이어질 때', 'M2 R2(관계) 반례 — roots-final counterexamples']],
  'X-BLANK': [['뜻 옮기기보다 관계가 답을 정할 때(M2 R1 반례)', '뜻 옮기기보다 앞뒤 관계가 답을 정할 때', 'M2 R1(재진술) 반례 — roots-final counterexamples']],
  'R-FACT': [['M2 반례: 방향만으로 풀린 문항이면', '방향만으로 풀리는 선지면', 'M2 반례 문항']],
  'X-FACT': [['M2 반례: 방향만으로 풀린 문항이면', '방향만으로 풀리는 선지면', 'M2 반례 문항']],
  'R-IRRELEVANT': [['M2 반례: 오답이 이음 갈래가 아닌 꼴(R3 반례)', '축만 보고는 벗어난 문장이 가려지지 않을 때', 'M2 R3(이음) 반례 — 오답이 이음 갈래가 아닌 꼴']],
  'R-VOCAB': [['오답이 방향 뒤집기가 아닌 M2 반례 문항이면', '오답이 방향 뒤집기로 보이지 않을 때', 'M2 반례 문항']],
  'X-VOCAB': [['방향 뒤집기 오답이 드러나지 않는 M2 반례면', '방향 뒤집기 오답이 드러나지 않을 때', 'M2 반례 문항']],
  'R-ORDER': [['지시어·인물 표지가 결정 단서가 아닌 문항', '지시어·인물 표지가 결정 단서가 아닐 때', null]],
}
for (const [t, list] of Object.entries(REWHEN)) {
  for (const [from, to, why] of list) {
    const c = T[t].conditions.find((x) => x.when === from)
    if (!c) { errs.push(`조건 문장 없음 ${t}: ${from}`); continue }
    c.when = to
    if (why) c.note = [c.note, `근거: ${why}`].filter(Boolean).join(' · ')
  }
  note(t, '조건 칸의 근거 말(반례 · 문항 등)을 note 로 옮김')
}
{ // 순서: 번호대 조건 — 손은 다르므로 남기되 학습자 말로
  const c = T['R-ORDER'].conditions.find((x) => /^번호대 차이/.test(x.when))
  if (c) {
    c.note = [c.note, `근거: ${c.when}(37번 쪽 관계로 방향 정하기)`].filter(Boolean).join(' · ')
    c.when = '짝으로 나온 순서 두 문제의 뒤 문제일 때'
    c.then = '단락 머리 연결사 방향을 한 번 더 따진다.'
    note('R-ORDER', '번호대 조건을 학습자 말로 바꾸고 번호를 note 로')
  }
}
for (const t of ['R-FACT', 'R-NOTICE']) { // 「단, 표본이 적다」 류 꼬리
  for (const c of T[t].conditions) if (/단, 표본이 적다/.test(c.then)) { c.then = c.then.replace(/\s*단, 표본이 적다\.?/, ''); c.note = '표본이 적다' }
}

// ---------- 8. 본질 목소리 ----------
const ESS = {
  'R-PURPOSE': '출제자는 받는 사람에게 바라는 일 하나를 다른 말로 묶어 선지를 만든다.',
  'R-CLAIM': '출제자는 필자의 판단 문장을 방향까지 살려 다른 말로 옮겨 만든다.',
  'R-GIST': '출제자는 필자가 되풀이하는 말을 합쳐 판단 한 문장으로 올려 만든다.',
  'R-TOPIC': '출제자는 되풀이되는 대상과 관점을 명사구 하나로 묶어 만든다.',
  'R-TITLE': '출제자는 글의 축을 짧게 줄이거나 비튼 말로 담아 만든다.',
  'X-TITLE': '출제자는 긴 글 전체의 축을 제목 하나로 줄여 만든다.',
  'R-IMPLY': '출제자는 밑줄 비유를 걷어 낸 뜻을 다른 말로 옮겨 만든다.',
  'R-BLANK': '출제자는 지문 여러 곳의 말을 한 말로 합쳐 빈칸에 비워 만든다.',
  'R-BLANK2': '출제자는 두 빈칸에 서로 다른 관계 말을 비워 만든다.',
  'X-BLANK': '출제자는 긴 글의 결론을 한 말로 합쳐 빈칸에 비워 만든다.',
  'X-BLANK2': '출제자는 장문 두 빈칸에 서로 다른 관계 말을 비워 만든다.',
  'R-SUMMARY': '출제자는 결론 두 성분을 다른 낱말로 바꿔 요약문 칸에 비워 만든다.',
  'R-MOOD': '출제자는 인물의 처음과 끝 감정을 감정 낱말 둘로 바꿔 만든다.',
  'R-ORDER': '출제자는 단락 머리가 받을 말을 앞 단락 끝에 숨겨서 만든다.',
  'R-INSERT': '출제자는 한 문장을 빼서 앞뒤 고리에 틈을 남겨 만든다.',
  'R-IRRELEVANT': '출제자는 같은 소재의 다른 측면을 말하는 문장을 끼워 만든다.',
  'X-ORDER': '출제자는 사건 단락을 섞어 일이 일어난 차례를 감춰 만든다.',
  'R-FACT': '출제자는 지문 사실의 한 성분을 바꿔 어긋난 선지를 만든다.',
  'X-FACT': '출제자는 장문 이야기 사건의 한 성분을 바꿔 어긋난 선지를 만든다.',
  'R-NOTICE': '출제자는 안내 항목 값 하나를 바꾸거나 뒤집어 선지를 만든다.',
  'R-CHART': '출제자는 도표 값의 크기·순위 관계를 틀리게 말해 선지를 만든다.',
  'R-GRAMMAR': '출제자는 밑줄 하나를 그 자리 구조와 맞지 않는 꼴로 바꿔 만든다.',
  'R-REFER': '출제자는 다섯 밑줄 중 하나가 다른 인물을 가리키게 해서 만든다.',
  'X-REFER': '출제자는 장문 다섯 밑줄 중 하나가 다른 인물을 가리키게 해서 만든다.',
  'R-VOCAB': '출제자는 문맥과 거꾸로 가는 낱말 하나를 심어서 만든다.',
  'X-VOCAB': '출제자는 긴 글 속 낱말 하나를 반대 방향으로 바꿔서 만든다.',
}
for (const [t, o] of Object.entries(T)) {
  if (!ESS[t]) { errs.push(`본질 문장 없음 ${t}`); continue }
  if (o.essence.text !== ESS[t]) { o.essence.v2 = o.essence.text; o.essence.text = ESS[t]; note(t, '본질을 「출제자는 … 만든다」 목소리로') }
}

// ---------- 잠정 ----------
for (const t of ['R-BLANK2', 'X-BLANK2', 'R-REFER']) { T[t].extra ||= {}; T[t].extra.provisional = true; note(t, 'extra.provisional=true (M4 에서 형제 유형과 함께 본다)') }

// ---------- 9. 통념 반박 myths[] ----------
// 유형 붙이기: myths.json 의 받침·반대 id 를 m1b-matrix 유형으로 다시 나눠 세고, 그 유형에서 판정된 문항이 3 이상이면 붙인다.
const MIN = 3
for (const [t, o] of Object.entries(T)) o.myths = []
for (const y of MY.myths) {
  const per = {}
  const add = (ids, k) => { for (const id of ids || []) { const t = typeOf[id]; if (!t) continue; (per[t] ||= { support: 0, against: 0, mixed: 0 })[k]++ } }
  add(y.support, 'support'); add(y.against, 'against'); add(y.mixed, 'mixed')
  for (const [t, c] of Object.entries(per)) {
    if (!T[t] || c.support + c.against < MIN) continue
    if (y.types && !y.types.includes(t)) continue
    let verdict = y.verdict === '반박' ? '반박' : '조건부'
    let local = ''
    if (y.verdict === '반박' && c.support > c.against) { verdict = '조건부'; local = ' · 이 유형에서는 받침이 반대보다 많다' }
    if (y.verdict === '조건부') local = c.support > c.against ? ' · 이 유형에서는 받침 쪽' : ' · 이 유형에서는 반대 쪽'
    T[t].myths.push({
      myth: y.myth,
      verdict,
      numbers: { id: y.id, type_support: c.support, type_against: c.against, ...(c.mixed ? { type_mixed: c.mixed } : {}), all_support: y.n_support, all_against: y.n_against },
      note: `${y.verdict_note}${local} (m2b/myths.json ${y.id} · 유형 수는 m1b-matrix 유형으로 다시 셈)`,
    })
  }
}
for (const [t, o] of Object.entries(T)) {
  o.myths.sort((a, b) => (b.numbers.type_support + b.numbers.type_against) - (a.numbers.type_support + a.numbers.type_against))
  note(t, `myths ${o.myths.length}개 붙임${o.myths.length ? ` (${o.myths.map((m) => `${m.numbers.id} ${m.numbers.type_support}:${m.numbers.type_against} ${m.verdict}`).join(' · ')})` : ''}`)
}

// ---------- 메타 ----------
C._meta = {
  ...V2._meta,
  version: '2.1',
  from: 'criteria-v2.json',
  script: 'docs/csat-learner/method/m3b/revise-v21.mjs',
  applied: 'M3_VERDICT A1~A9 (A10 도표 결손 미반영 — 다른 조)',
  keys: [...V2._meta.keys, 'myths'],
  learner_fields: ['essence.text', 'entry.text', 'entry.alt.text', 'method[].step', 'conditions[].when', 'conditions[].then', 'lure_questions[].ask'],
}

// ---------- 검사 ----------
const BAD = /반례|R[1-4](?![0-9])|M[0-9]b?(?![0-9])|표본|관문|번호|\d+\s*~\s*\d+|문항|two_path|받침|%|갈래|홀드아웃|holdout/
const keys = Object.keys(T)
if (keys.length !== 26) errs.push(`유형 수 ${keys.length} ≠ 26`)
for (const [t, o] of Object.entries(T)) {
  const fields = [['essence.text', o.essence.text], ['entry.text', o.entry.text], ...(o.entry.alt ? [['entry.alt.text', o.entry.alt.text]] : []),
    ...o.method.map((s, i) => [`method[${i}].step`, s.step]),
    ...o.conditions.flatMap((c, i) => [[`conditions[${i}].when`, c.when], [`conditions[${i}].then`, c.then]]),
    ...o.lure_questions.map((q, i) => [`lure_questions[${i}].ask`, q.ask])]
  for (const [k, s] of fields) {
    if (typeof s !== 'string' || !s.trim()) errs.push(`${t} ${k} 빈 칸`)
    else if (BAD.test(s)) errs.push(`${t} ${k} 금지 낱말: ${s}`)
  }
  for (const q of o.lure_questions) if (typeof q.ask !== 'string' || !/\?$/.test(q.ask)) errs.push(`${t} ask 물음꼴 아님: ${JSON.stringify(q)}`)
  if (!/^출제자는 .+만든다\.$/.test(o.essence.text)) errs.push(`${t} 본질 목소리: ${o.essence.text}`)
  if (!Array.isArray(o.myths)) errs.push(`${t} myths 없음`)
  for (const m of o.myths) if (!['반박', '조건부'].includes(m.verdict)) errs.push(`${t} myth verdict ${m.verdict}`)
  if (!o.method.length) errs.push(`${t} 걸음 0`)
}
const out = JSON.stringify(C, null, 2) + '\n'
const hold = out.match(new RegExp(HOLDOUT.source, 'g'))
if (hold) errs.push(`holdout id ${hold.length}건: ${[...new Set(hold)].slice(0, 5).join(' ')}`)

if (errs.length) { console.error('검사 실패:\n' + errs.join('\n')); process.exit(1) }

// ---------- 쓰기 ----------
writeFileSync(join(ROOT, 'docs/csat-learner/method/criteria-v2.1.json'), out)
const md = ['# 기준 v2 → v2.1 바뀐 점', '',
  '재현: `node docs/csat-learner/method/m3b/revise-v21.mjs` (읽기 전용 입력 · criteria-v2.json 은 덮지 않음). 반영 M3_VERDICT A1~A9, A10 도표 결손은 다른 조.',
  '숫자 재계산: 승격한 조건 6개(주제·주장·함축 둘·장문 제목·빈칸 두 개)와 요약 오답 분포는 m1b-matrix 에서 다시 세어 v2 값과 맞는지 스크립트가 확인한다(무관·장문 순서 승격 수치는 잔 라벨 기반 criteria-g3.mjs 값). myths 유형 수는 myths.json id 를 m1b-matrix 유형으로 나눠 다시 셈(판정 3문항 이상인 유형만).',
  '모든 유형 공통: 본질 「출제자는 … 만든다」 · 오답 물음 「…?」 · two_path 메모 → extra.two_path · 학습자 칸 금지 낱말 0 · holdout id 0.', '',
  '| 유형 | 바뀐 점 |', '|---|---|',
  ...keys.map((t) => `| ${t} | ${(log[t] || []).filter((s) => !/본질을|물음꼴로 통일|extra\.two_path 로/.test(s)).join(' · ') || '공통 변경만'} |`), '']
writeFileSync(join(HERE, 'V21_CHANGES.md'), md.join('\n'))
console.log(`OK 26유형 · criteria-v2.1.json · V21_CHANGES.md 작성`)
