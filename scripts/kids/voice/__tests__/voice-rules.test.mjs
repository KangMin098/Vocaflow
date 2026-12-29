// scripts/kids/voice/__tests__/voice-rules.test.mjs
// §17 확인 결정(2026-12-16)이 소리 도구에 적용됐는지.
import test from 'node:test'
import assert from 'node:assert/strict'
import { questionKind, questionStyle, riseApplies, speedApplies, countingLine, countClip, numberConcatError, narratorConsistent, CONTENT_STYLES, CHECK_RULES } from '../voice-rules.mjs'
import { buildPlan, judge } from '../tts-checks.mjs'

test('질문 종류: wh 와 예/아니오', () => {
  assert.equal(questionKind('How do you sleep, bird?'), 'wh')
  assert.equal(questionKind('Where is a cone?'), 'wh')
  assert.equal(questionKind('Can we count our cats?'), 'yesno')
  assert.equal(questionKind('Is it a cat?'), 'yesno')
  assert.equal(questionKind('Goodnight!'), 'exclaim')
  assert.equal(questionKind('I fly.'), 'statement')
})

test('wh-질문 말투에는 상승 요구가 없고 예/아니오만 상승', () => {
  assert.ok(!/rise/i.test(questionStyle('Why is it red?').replace('does not need to rise', '')))
  assert.match(questionStyle('Is it red?'), /rise at the end/)
  assert.equal(questionStyle('It is red.'), null)
  assert.equal(riseApplies('How do you eat?'), false)
  assert.equal(riseApplies('Do you eat?'), true)
  // 시범 책 계획의 wh-질문 말투도 바뀌었다
  const q = buildPlan().find(c => c.id === 'story-p01s1')
  assert.ok(q.style.includes(CONTENT_STYLES.question_wh))
})

test('한 낱말 클립은 속도 판정에서 빠진다', () => {
  assert.equal(speedApplies('Goodnight!'), false)
  assert.equal(speedApplies('Sleep tight'), true)
  assert.equal(CHECK_RULES.speed_excludes_single_word, true)
})

test('수는 한 클립으로 이어 센다 · 낱개 이어 붙이기 막기', () => {
  assert.equal(countingLine(3), 'One, two, three.')
  assert.equal(countingLine(12, 10), 'Ten, eleven, twelve.')
  assert.throws(() => countingLine(21))
  assert.deepEqual(countClip(5), { id: 'count/1-5', kind: 'number_count', text: 'One, two, three, four, five.', style: CONTENT_STYLES.number_count })
  assert.match(numberConcatError(['word/one', 'word/two']), /이어 세지 않는다/)
  assert.equal(numberConcatError(['word/one', 'word/cat', 'count/1-5']), null)
})

test('같은 낭독자: 대조 +0.5반음 이내', () => {
  assert.equal(narratorConsistent({ pitchStd: 2.37, plainPitchStd: 2.17, loudnessStd: 1.27 }), true)
  assert.equal(narratorConsistent({ pitchStd: 2.8, plainPitchStd: 2.17, loudnessStd: 1.27 }), false)
  assert.equal(narratorConsistent({ pitchStd: 1, plainPitchStd: 1, loudnessStd: 2.5 }), false)
})

test('판정: wh-질문만 있으면 7은 해당 없음, 한 낱말 또렷한 클립은 8 범위 밖으로 세지 않는다', () => {
  const base = { match: true, loudnessDb: -16, pitchHz: 200, rise: -2 }
  const res = [
    { ...base, id: 'story-p01s1', check: 'base', set: 'story', page: 1, question: true, speaker: 'narrator', text: 'How do you sleep, bird?' },
    { ...base, id: 'clear-p11s2', check: 'base', set: 'clear', page: 11, text: 'Goodnight!', seconds: 1.39 },
    { ...base, id: 'clear-p01s2', check: 'base', set: 'clear', page: 1, text: 'I fly in my sleep.', seconds: 2.5 },
  ]
  const out = judge(res)
  assert.equal(out[7].status, 'NOT_APPLICABLE')
  assert.equal(out[7].whExcluded, 1)
  assert.equal(out[8].status, 'PASS')
  assert.deepEqual(out[8].singleWordExcluded, ['clear-p11s2'])
})

test('낱말 목록(한 낱말 문장 여럿)은 빠르기 판정에서 뺀다 — 29차', async () => {
  const { speedApplies, isWordList } = await import('../voice-rules.mjs')
  assert.equal(isWordList('afraid. way.'), true)
  assert.equal(speedApplies('afraid. way.'), false)
  assert.equal(speedApplies('base. game.'), false)
  assert.equal(isWordList('I see a cat.'), false)
  assert.equal(speedApplies('I see a cat. It is big.'), true)
  assert.equal(speedApplies('Look!'), false)
})
