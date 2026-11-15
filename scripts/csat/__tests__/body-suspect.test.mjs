// scripts/csat/__tests__/body-suspect.test.mjs
//
// 지문 의심 판정(lib-body-suspect) 회귀. 학평 원문은 커밋하지 않으므로 합성 지문으로 모양만 재현한다.
import assert from 'node:assert/strict'
import test from 'node:test'
import { hasLoneDot, suspectBody } from '../lib-body-suspect.mjs'

const SUMMARY_HAKPYEONG = 'People trust stories more than numbers. They remember them longer. Stories are (A) to recall because they are (B) with emotion.'

test('학평 요약문: ______ 가 지워져도 (A)·(B) 자리가 있으면 의심하지 않는다', () => {
  assert.equal(suspectBody(SUMMARY_HAKPYEONG, 'R-SUMMARY'), false)
})

test('요약문: (A)·(B) 중 하나라도 없고 빈칸 표시도 없으면 여전히 의심한다', () => {
  assert.equal(suspectBody('Stories are (A) to recall because they carry emotion.', 'R-SUMMARY'), true)
  assert.equal(suspectBody('Stories are easy to recall because they carry emotion.', 'R-SUMMARY'), true)
})

test('수능·모평 요약문처럼 ______ 가 남아 있으면 그대로 통과한다', () => {
  assert.equal(suspectBody('Stories are (A) ______ to recall because they are (B) ______ with emotion.', 'R-SUMMARY'), false)
})

test('빈칸 추론은 (A)·(B) 예외를 받지 않는다 — 빈칸 위치가 곧 정답 근거다', () => {
  assert.equal(suspectBody('Stories are (A) to recall because they are (B) with emotion.', 'R-BLANK'), true)
})

test('요약문이라도 다른 의심 신호(홀로 선 마침표)는 그대로 잡는다', () => {
  assert.equal(suspectBody('People trust stories . I more than numbers. Stories are (A) to recall and (B) with emotion.', 'R-SUMMARY'), true)
})

// ── ② 홀로 선 마침표의 예외(S17) — 빈칸 뒤 · 요약문 자리 뒤의 마침표는 조판의 띄어쓰기일 뿐이다 ──
test('빈칸 뒤 마침표: 문장 끝에 빈칸이 오는 꼴은 의심하지 않는다', () => {
  const p = 'At times we miss the point, but that is only because ______ . The most common reason is simple.'
  assert.equal(suspectBody(p, 'R-BLANK'), false)
  assert.equal(suspectBody(p, 'R-BLANK', { legacyLoneDot: true }), true) // 고치기 전 규칙은 걸렸다
  assert.equal(suspectBody('We miss the changes that ______ .', 'R-BLANK'), false) // 지문이 빈칸 문장으로 끝나도
  assert.equal(suspectBody('In the long passage the writer argues that ______ . Then the story goes on.', 'X-BLANK'), false)
})

test('요약문 자리 뒤 마침표: (A) · (B) 글자 뒤의 마침표는 의심하지 않는다', () => {
  const p = 'Stories are (A) to recall because they are (B) . People remember them longer.'
  assert.equal(suspectBody(p, 'R-SUMMARY'), false)
  assert.equal(suspectBody(p, 'R-SUMMARY', { legacyLoneDot: true }), true)
  assert.equal(suspectBody('Stories are (A) . They are also (B) with emotion.', 'R-SUMMARY'), false)
})

test('줄임표( . . . )는 예외가 아니다 — 그대로 의심한다', () => {
  assert.equal(suspectBody('Success didn’t make the difference . . . knowing why did.', 'R-ORDER'), true)
  assert.equal(hasLoneDot('difference . . . knowing'), true)
})

test('실제 결함: 옆 단 조각이 끼어든 홀로 선 마침표는 빈칸이 있는 지문에서도 잡는다', () => {
  assert.equal(suspectBody('It is not that . I that the realities of ______ matter here.', 'R-BLANK'), true)
  assert.equal(suspectBody('Experiences (B) frequent / rare . No matter what, they return.', 'R-VOCAB'), true) // 선택형 낱말 뒤 — 자리 글자 바로 뒤가 아니다
  assert.equal(suspectBody('Why? Because everything is . Consider the case.', 'X-TITLE'), true) // 낱말이 빠진 자리
  assert.equal(hasLoneDot('a clean sentence. Another one.'), false)
})
