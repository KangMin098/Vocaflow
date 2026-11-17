// scripts/csat/work-f/__tests__/a2-edit-ops.test.mjs
//
// 2026-11-17 독립 검수가 찾은 도구 결함 두 가지의 회귀 — 합성 분석만 쓴다.
//   ① 검수자 제안(current = 메모 한 문장 · proposed = 칸 나머지를 다시 쓴 글)을 글자 그대로 바꿔 넣어 같은 문장이 두 번 남았다
//   ② 잘린 인용을 늘리다 정답이 아닌 선지 표지(①)가 인용에 들어갔다
import assert from 'node:assert/strict'
import test from 'node:test'

import { answerMarkerQuote, applyOp, duplicateSentences, duplicatesIn, quoteHasForeignMarker } from '../a2-edit-ops.mjs'

const MEMO = '선지 데이터는 밑줄 뒤 지문 조각으로 저장돼 있어 units 의 원문자 위치로 판정했다.'
const REST = '③ 만 엄마이고 나머지 넷은 Serene 이다. ④ 는 her mother 의 소유격 her 라서 her mother 전체(엄마)로 읽으면 틀린다.'

test('① 제안이 칸 나머지를 다시 쓴 글이면 두 번 넣지 않는다(지우기로 바꾼다)', () => {
  const a = { design_intent: `${MEMO} ${REST}` }
  const r = applyOp(a, { op: 'replace', field: 'design_intent', find: MEMO, text: REST })
  assert.equal(r.applied, true)
  assert.equal(r.mode, 'replace_as_delete')
  assert.equal(a.design_intent, REST)
  assert.deepEqual(duplicatesIn(a), [])
})

test('① 제안이 새 내용이면 그대로 바꿔 넣는다', () => {
  const a = { design_intent: `${MEMO} ${REST}` }
  applyOp(a, { op: 'replace', field: 'design_intent', find: MEMO, text: '밑줄 다섯 가운데 하나만 엄마를 가리키도록 설계했다.' })
  assert.match(a.design_intent, /^밑줄 다섯 가운데/)
  assert.deepEqual(duplicatesIn(a), [])
})

test('① 겹침 검사는 「인용 + 대응」 뒤의 「A↔B」 정리 문장을 같은 문장으로 보지 않는다', () => {
  const t = "[u4]의 'switched off its interest in the streets around us' 가 선지 'our awareness of our physical environment fades' 와 대응한다. interest↔awareness, streets around us↔physical environment, switched off↔fades."
  assert.deepEqual(duplicateSentences(t), [])
  assert.equal(duplicateSentences(`${REST} ${REST}`).length > 0, true)
})

test('② 밑줄이 선지인 유형에서 인용 속 표지가 정답 것이 아니면 잡고, 정답 표지 문장으로 바꿀 문장을 고른다', () => {
  const units = [
    { n: 1, text: 'Allowing people to influence each other reduces the ①precision of a group’s estimate.' },
    { n: 6, text: 'Witnesses who exchange their experiences will tend to make similar errors, ④ improving the value.' },
  ]
  assert.equal(quoteHasForeignMarker(units[0].text, [4], 'R-VOCAB'), true)
  assert.equal(quoteHasForeignMarker(units[1].text, [4], 'R-VOCAB'), false)
  // 장문 제목(41)은 지문의 (a)~(e) 가 다른 문항(42)의 표지라 해당하지 않는다
  assert.equal(quoteHasForeignMarker('rather than providing freedom, it actually (c) constrains our decisions.', [2], 'X-TITLE'), false)
  assert.deepEqual(answerMarkerQuote({ units, answers: [4] }), { quote: units[1].text, unit: 6 })
  const p = 'It rose. The system was thus very ④ limited. People stayed home.'
  assert.equal(answerMarkerQuote({ passage: p, answers: [4] }).quote, 'The system was thus very ④ limited.')
})
